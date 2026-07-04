// Auth: intentionally omitted for demo — production would use NextAuth/JWT middleware here.
import { NextResponse } from 'next/server';
import { sendAppealSubmission } from '@/lib/sqs';
import { putAppeal, type Appeal } from '@/lib/cases';

// case_ref_id is generated server-side; clients must not send it.
type AppealInput = Omit<Appeal, 'case_ref_id' | 'status' | 'submitted_at' | 'workflow_stage'> & {
  simulate_sla?: boolean;
};

const MAX_TEXT_LENGTH = 5000;
const MAX_SHORT_FIELD_LENGTH = 200;
// Singapore UEN: 9-10 alphanumeric characters (local company, foreign, or LLP formats).
const UEN_RE = /^[0-9A-Z]{9,10}$/;

const REQUIRED_STRINGS: (keyof AppealInput)[] = [
  'uen',
  'entity_name',
  'reason_for_appeal',
  'ssic',
  'ssic_description',
];

function parseAppealInput(body: unknown): { ok: true; value: AppealInput } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') return { ok: false, error: 'Body must be a JSON object' };
  const b = body as Record<string, unknown>;

  for (const key of REQUIRED_STRINGS) {
    const v = b[key];
    if (typeof v !== 'string' || v.trim() === '') {
      return { ok: false, error: `${key} is required` };
    }
  }
  if (b.priority_tier !== 'high' && b.priority_tier !== 'normal') {
    return { ok: false, error: 'priority_tier must be "high" or "normal"' };
  }

  const uen = (b.uen as string).trim().toUpperCase();
  if (!UEN_RE.test(uen)) {
    return { ok: false, error: 'uen must be a valid Singapore UEN (9-10 alphanumeric characters)' };
  }

  const entity_name = (b.entity_name as string).trim();
  if (entity_name.length > MAX_SHORT_FIELD_LENGTH) {
    return { ok: false, error: `entity_name must be at most ${MAX_SHORT_FIELD_LENGTH} characters` };
  }

  const reason_for_appeal = (b.reason_for_appeal as string).trim();
  if (reason_for_appeal.length > MAX_TEXT_LENGTH) {
    return { ok: false, error: `reason_for_appeal must be at most ${MAX_TEXT_LENGTH} characters` };
  }

  const ssic_description = (b.ssic_description as string).trim();
  if (ssic_description.length > MAX_SHORT_FIELD_LENGTH) {
    return { ok: false, error: `ssic_description must be at most ${MAX_SHORT_FIELD_LENGTH} characters` };
  }

  const num_employees = Number(b.num_employees);
  if (!Number.isFinite(num_employees) || num_employees < 0 || num_employees > 1_000_000) {
    return { ok: false, error: 'num_employees must be a number between 0 and 1,000,000' };
  }
  const requested_quantity = Number(b.requested_quantity);
  if (!Number.isFinite(requested_quantity) || requested_quantity < 0 || requested_quantity > 10_000_000) {
    return { ok: false, error: 'requested_quantity must be a number between 0 and 10,000,000' };
  }
  const contracted_agency =
    typeof b.contracted_agency === 'string' && b.contracted_agency.trim() !== ''
      ? b.contracted_agency.trim()
      : undefined;

  return {
    ok: true,
    value: {
      uen,
      entity_name,
      contracted_agency,
      num_employees,
      priority_tier: b.priority_tier,
      reason_for_appeal,
      ssic: (b.ssic as string).trim(),
      ssic_description,
      requested_quantity,
      simulate_sla: b.simulate_sla === true,
    },
  };
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = parseAppealInput(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const { simulate_sla, ...appealFields } = parsed.value;
  const submittedAt = simulate_sla
    ? new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString()
    : new Date().toISOString();

  // Generate the ID server-side to avoid client-driven collisions and ensure
  // the format is consistent regardless of client implementation.
  const case_ref_id = `APL-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

  const appeal: Appeal = {
    ...appealFields,
    case_ref_id,
    status: 'submitted',
    workflow_stage: 'reviewing_officer',
    submitted_at: submittedAt,
  };

  try {
    await putAppeal(appeal);
  } catch (err) {
    const isConflict =
      err instanceof Error && 'name' in err && (err as { name: string }).name === 'ConditionalCheckFailedException';
    if (isConflict) {
      return NextResponse.json(
        { error: `case_ref_id "${appeal.case_ref_id}" already exists` },
        { status: 409 }
      );
    }
    console.error('DDB put failed:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'DDB put failed' },
      { status: 500 }
    );
  }

  try {
    const messageId = await sendAppealSubmission(appeal.case_ref_id, appeal.priority_tier);
    return NextResponse.json({
      ok: true,
      messageId,
      case_ref_id: appeal.case_ref_id,
      priority: appeal.priority_tier,
    });
  } catch (err) {
    console.error('SQS send failed:', err);
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : 'SQS send failed',
        case_ref_id: appeal.case_ref_id,
        note: 'Appeal was persisted to DDB but the SQS notification failed.',
      },
      { status: 500 }
    );
  }
}
