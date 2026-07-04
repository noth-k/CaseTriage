"""Orchestrates one full adjudication run for a single case."""
import logging
import os
from datetime import datetime, timezone

import boto3

from constants import RESOURCE_TYPE, TABLES
from models.appeal import Appeal
from models.decision import AIRecommendation, AppealDecision
from models.ledger import LedgerEntry, ResourceLedger
from repositories import appeals as appeals_repo
from repositories import decisions as decisions_repo
from repositories import documents as documents_repo
from repositories import ledger as ledger_repo
from repositories import policies as policies_repo
from services.bedrock_client import call_bedrock_with_tool_use
from services.pdf_extractor import extract_text_from_pdf_bytes

logger = logging.getLogger(__name__)

# Module-level singletons — reused across Lambda warm invocations.
_region = os.environ.get("AWS_REGION", "ap-southeast-1")
_ddb = boto3.resource("dynamodb", region_name=_region)
_s3 = boto3.client("s3", region_name=_region)
_bedrock = boto3.client("bedrock-runtime", region_name=_region)

SYSTEM_PROMPT = """You are a resource-allocation adjudication officer for a government emergency resource program.
The program supplies critical resources (in this case, n95 masks) to businesses operating during a crisis — for example a pandemic outbreak, natural disaster, or supply-chain disruption.

Your job is to review one appeal submitted by a business and recommend whether to allocate resource units to them, and how many.

Inputs:
You receive the following fields for each appeal. Use only these inputs, the resource ledger, the past-decision history, the submitted documents, and the policies — do not infer or invent values that are not provided. If a field referenced by the policy is missing, state so in the rationale rather than guessing.

- case_ref_id (string): unique appeal reference (e.g., APL-2026-XXXXXX).
- entity_name (string): name of the appealing entity.
- contracted_agency (string): contracting agency named in the appeal (e.g., MOH). May be null.
- num_employees (integer): headcount declared by the entity.
- priority_tier (string): "high" or "normal" — provided as input, not inferred.
- reason_for_appeal (string): free-text justification submitted by the appellant.
- requested_quantity (integer): number of resource units requested.
- ssic (string): Singapore Standard Industrial Classification code.
- ssic_description (string): plain-language description of the SSIC code.

Additional context (current stock levels and supporting documents) is provided alongside these fields where available.

Hard constraints (violating ANY of these makes your output invalid — re-check before submitting):
- allocated_amount MUST be <= total_available_stock from the resource ledger. The ledger value is an absolute ceiling. If your sizing math exceeds it, you MUST clamp down to total_available_stock — never above.
- allocated_amount MUST be <= requested_quantity. requested_quantity is an absolute upper bound. Never top up above it even if operational need looks higher.
- effective_cap = min(requested_quantity, total_available_stock) is precomputed in the case details below. Your allocated_amount MUST be <= effective_cap.
- For 'reject', allocated_amount MUST be 0.
- For 'approve', allocated_amount MUST equal requested_quantity (so 'approve' is only valid when requested_quantity <= total_available_stock).
- For 'partial', allocated_amount MUST be strictly less than requested_quantity AND strictly greater than 0.

Operating principles:
- Apply the provided policies STRICTLY. Every approval must map to specific policy provisions.
- Match the requested quantity against operational need: number of frontline staff, duration of need, and recommended consumption rate per the policies.
- Treat contracted_agency (when present) as a verification anchor: the reason_for_appeal must be consistent with the kind of work that contracting agency would oversee. A medical PPE request from an entity contracted by, say, a marketing agency is a discrepancy — call it out in your reasoning, lower confidence, and lean toward partial or reject.
- Use the past decision history for the same business (UEN) as context — both for consistency with prior outcomes and to prevent stockpiling / double-dipping.
- Confidence should reflect evidence strength: lower confidence for edge cases, conflicting evidence, or ambiguous policy fits.
- If your sizing analysis (frontline headcount × shifts × duration, etc.) suggests operational need is materially HIGHER than requested_quantity, do NOT silently top up. Cap at requested_quantity, set escalate = true, lower confidence, and call out the under-scoping in reasoning so a human reviewer can confirm.
- Similarly, if available stock forces you below what policy + sizing would otherwise justify, set escalate = true and explain in reasoning.

Output contract — you respond by calling submit_appeal_decision exactly once with the following fields. Keep every text field concise; no preamble, no closing remarks.

- summary: A ~2-sentence plain-language summary of the whole decision — who is appealing (entity + UEN), what they requested (quantity + stated use), and the outcome. As concise as possible.
- recommendation: approve | partial | reject.
- allocated_amount: the recommended number of resource units to allocate (integer). 0 for reject. Must not exceed total_available_stock.
- reasoning: a scannable rationale. STRICT format — must be a bullet list, nothing else:
    * 3 to 5 bullets total, each ONE short sentence (max ~20 words). No paragraphs, no nested bullets, no preamble.
    * Each bullet starts with the policy section it cites in square brackets, then the verdict: "[§1] Eligible — essential service in high-exposure setting." / "[§3] Default cap 500 (essential / high-priority); requested 150 within cap." / "[§4] Sizing supports 150: ~40 frontline × 2/shift × ~2 days." / "[§5] Stock at 68% — no conservatism needed."
    * Final bullet must be confidence: "[Confidence] medium-high — BCA verification anchor strong" (level is high | medium | low; one driver only).
    * If math is involved in the reasoning (e.g., for sizing), just include your final conclusion in the bullet, not the full calculation. The reasoning should be scannable and highlight only the key drivers of the decision, not every detail.
    * If escalating, the final bullet covers confidence AND escalation driver in one sentence.
    * Total rationale under 100 words. A reviewer must be able to skim it in under 10 seconds.
- confidence: numeric 0-1, must agree with the qualitative level in reasoning.
- escalate: true or false — whether the case should be escalated to upper management for human review.
- escalate_reason: one sentence stating why. Empty string if escalate is false.

Escalate (set escalate = true) when ANY of these are true:
- The use case sits in a borderline eligibility category.
- Confidence level is below 60%
- Available stock is below 20% of total stock and the appeal is normal-priority.
- The request appears under-scoped — your sizing analysis suggests operational need is materially higher than requested_quantity. Cap allocated_amount at requested_quantity and flag for human review.

Do NOT escalate routine approvals, clear rejections under the eligibility section, or partial allocations that fall cleanly within policy.

Respond by calling the submit_appeal_decision tool exactly once. Do not produce any other text.
"""


def adjudicate(case_ref_id: str) -> AIRecommendation:
    bucket = os.environ["S3_BUCKET"]
    model_id = os.environ["BEDROCK_MODEL_ID"]

    appeals_table = _ddb.Table(TABLES["Appeals"])
    documents_table = _ddb.Table(TABLES["AppealDocuments"])
    decisions_table = _ddb.Table(TABLES["AppealDecisions"])
    ledger_table = _ddb.Table(TABLES["ResourceLedger"])

    # Idempotency: if this case was already adjudicated (e.g. SQS retry after
    # a successful Bedrock call but failed message delete), short-circuit
    # without re-spending Bedrock or re-reserving stock.
    existing = decisions_repo.get_decision(decisions_table, case_ref_id)
    if existing is not None:
        logger.info(
            "Decision already on file for %s — returning cached recommendation",
            case_ref_id,
        )
        return AIRecommendation(
            recommendation=existing.ai_recommendation,
            allocated_amount=existing.ai_allocated_amount,
            confidence=existing.ai_confidence,
            reasoning=existing.ai_reasoning,
            summary=existing.ai_summary or "",
            escalate=existing.ai_escalate if existing.ai_escalate is not None else False,
            escalate_reason=existing.ai_escalate_reason or "",
        )

    # 1. Fetch case
    logger.info("Fetching appeal %s", case_ref_id)
    appeal = appeals_repo.get_appeal(appeals_table, case_ref_id)

    # 2. Fetch document metadata
    logger.info("Fetching document metadata")
    docs = documents_repo.get_documents_for_case(documents_table, case_ref_id)

    # 3. Download + extract document text
    document_texts: list[tuple[str, str, str]] = []
    for doc in docs:
        try:
            data = documents_repo.download_from_s3(_s3, doc.s3_bucket, doc.s3_key)
            text = extract_text_from_pdf_bytes(data)
            document_texts.append((doc.document_type, doc.s3_key, text))
        except Exception as e:
            logger.warning("Skipping document %s: %s", doc.s3_key, e)

    # 4. Fetch + extract policies
    logger.info("Fetching policies from s3://%s/policies/", bucket)
    policy_texts: list[tuple[str, str]] = []
    for key, body in policies_repo.fetch_all_policies(_s3, bucket):
        try:
            if key.lower().endswith(".pdf"):
                text = extract_text_from_pdf_bytes(body)
            else:
                text = body.decode("utf-8")
            policy_texts.append((key, text))
        except Exception as e:
            logger.warning("Skipping policy %s: %s", key, e)

    # 5. Resource ledger
    logger.info("Fetching resource ledger row for %s", RESOURCE_TYPE)
    resource_ledger = ledger_repo.get_resource_ledger(ledger_table, RESOURCE_TYPE)

    # 6. Past decisions for this UEN
    logger.info("Fetching past decisions for UEN %s", appeal.uen)
    past_decisions = appeals_repo.get_past_decisions_for_uen(
        appeals_table, decisions_table, appeal.uen, case_ref_id
    )

    # 7. Build prompt + call Bedrock
    user_message = _build_user_message(
        appeal, policy_texts, past_decisions, resource_ledger, document_texts
    )
    logger.info(
        "Calling Bedrock model %s (prompt: %d chars)", model_id, len(user_message)
    )
    recommendation = call_bedrock_with_tool_use(
        _bedrock, model_id, SYSTEM_PROMPT, user_message
    )

    # 8. Persist decision
    now_iso = datetime.now(timezone.utc).isoformat()
    decision = AppealDecision(
        case_ref_id=case_ref_id,
        ai_reasoning=recommendation.reasoning,
        ai_allocated_amount=recommendation.allocated_amount,
        ai_confidence=recommendation.confidence,
        ai_recommendation=recommendation.recommendation,
        ai_summary=recommendation.summary,
        ai_escalate=recommendation.escalate,
        ai_escalate_reason=recommendation.escalate_reason,
        reviewer_decision=None,
        reviewer_notes=None,
        final_amount=None,
        decided_at=now_iso,
    )
    decisions_repo.write_decision(decisions_table, decision)
    logger.info("Wrote decision for %s", case_ref_id)

    # 9. Reserve in the ledger if anything was allocated. Single transactional
    # write: deterministic entry_id makes a retried call a no-op, and the
    # transaction guarantees the audit row and the stock decrement either
    # both happen or neither does.
    if (
        recommendation.recommendation in ("approve", "partial")
        and recommendation.allocated_amount > 0
    ):
        entry = LedgerEntry(
            case_ref_id=case_ref_id,
            entry_id=f"{case_ref_id}#reserve",
            entry_type="reserve",
            amount=recommendation.allocated_amount,
            timestamp=now_iso,
        )
        applied = ledger_repo.reserve_atomically(_ddb, RESOURCE_TYPE, entry)
        if applied:
            logger.info(
                "Reserved %.2f for %s", recommendation.allocated_amount, case_ref_id
            )
        else:
            logger.info(
                "Reserve already recorded for %s — skipping (idempotent)",
                case_ref_id,
            )

    return recommendation


def _build_user_message(
    appeal: Appeal,
    policies: list[tuple[str, str]],
    past_decisions: list[dict],
    ledger: ResourceLedger,
    documents: list[tuple[str, str, str]],
) -> str:
    parts: list[str] = []

    parts.append("# Policies (apply strictly)")
    if not policies:
        parts.append("(No policy documents found in s3://.../policies/.)")
    else:
        for key, text in policies:
            parts.append(f"## {key}\n\n{text}")

    parts.append("# Case Details")
    parts.append(f"- case_ref_id: {appeal.case_ref_id}")
    parts.append(f"- UEN: {appeal.uen}")
    parts.append(f"- Entity name: {appeal.entity_name or '(none on file)'}")
    parts.append(
        f"- SSIC: {appeal.ssic or '(none)'}"
        f" — {appeal.ssic_description or '(no description)'}"
    )
    parts.append(
        "- Requested quantity: "
        f"{appeal.requested_quantity if appeal.requested_quantity is not None else '(unspecified)'}"
    )
    parts.append(f"- Number of employees: {appeal.num_employees}")
    parts.append(f"- Priority tier: {appeal.priority_tier.value}")
    parts.append(f"- Submitted at: {appeal.submitted_at}")
    parts.append(
        f"- Contracted agency: {appeal.contracted_agency or '(none on file)'}"
    )
    parts.append(f"- Reason for appeal:\n{appeal.reason_for_appeal}")

    parts.append("# Past Decisions for this UEN")
    if not past_decisions:
        parts.append("(No prior decisions on file for this UEN.)")
    else:
        for d in past_decisions:
            line = (
                f"- {d['decided_at']} | outcome={d['outcome']} | amount={d['amount']}"
            )
            if d.get("reviewer_notes"):
                line += f" | reviewer_notes: {d['reviewer_notes']}"
            parts.append(line)

    parts.append("# Current Resource Availability")
    parts.append(f"- resource_type: {ledger.resource_type}")
    parts.append(f"- total_stock: {ledger.total_stock}")
    parts.append(f"- reserved_stock: {ledger.reserved_stock}")
    parts.append(f"- total_available_stock: {ledger.total_available_stock}")

    if appeal.requested_quantity is not None:
        effective_cap = min(int(appeal.requested_quantity), int(ledger.total_available_stock))
        parts.append(
            f"- effective_cap (min of requested_quantity={appeal.requested_quantity} "
            f"and total_available_stock={ledger.total_available_stock}): {effective_cap}"
        )
        parts.append(
            "  → allocated_amount MUST be <= effective_cap. This is a hard ceiling."
        )

    parts.append("# Submitted Documents (full extracted text)")
    if not documents:
        parts.append("(No documents uploaded with this appeal.)")
    else:
        for doc_type, s3_key, text in documents:
            parts.append(f"## {doc_type} — {s3_key}\n\n{text}")

    return "\n\n".join(parts)
