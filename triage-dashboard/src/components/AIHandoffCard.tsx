import { Sparkles, Flag } from 'lucide-react';
import { PriorityChip } from './PriorityChip';
import type { PriorityGroup } from '@/lib/case-status';
import { formatSGTime } from '@/lib/utils';

type Inline = { bold: boolean; text: string };

type ReasoningBlock =
  | { kind: 'heading'; text: string }
  | { kind: 'paragraph'; segments: Inline[] }
  | { kind: 'bullets'; items: Inline[][] };

function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  const re = /\*\*([^*]+)\*\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) {
      const chunk = text.slice(last, m.index);
      if (chunk) out.push({ bold: false, text: chunk });
    }
    out.push({ bold: true, text: m[1] });
    last = m.index + m[0].length;
  }
  if (last < text.length) {
    const chunk = text.slice(last);
    if (chunk) out.push({ bold: false, text: chunk });
  }
  return out;
}

function parseAIReasoning(input: string): ReasoningBlock[] {
  let text = input?.trim();
  if (!text) return [];

  // Strip "(§N)" and bare "§N" section references.
  text = text.replace(/\s*(?:\(§\d+\)|§\d+)/g, '');

  // New format uses markdown "### Heading" section markers, with "**Label:**"
  // prefixes for labeled bullet items and inline "**bold**" emphasis.
  if (!text.includes('### ')) {
    return [{ kind: 'paragraph', segments: parseInline(text) }];
  }

  const blocks: ReasoningBlock[] = [];
  const parts = text.split(/###\s+/).map((p) => p.trim()).filter(Boolean);

  for (const part of parts) {
    // Heading: a Title-case word, optionally followed by one lowercase word
    // (e.g. "Summary", "Confidence reasoning"). Stops before the body.
    const headingMatch = part.match(/^([A-Z][a-z]+(?:\s+[a-z]+)?)(?:\s|$)/);
    let heading: string | null = null;
    let body = part;
    if (headingMatch) {
      heading = headingMatch[1];
      body = part.slice(headingMatch[0].length).trim();
    }
    if (heading) blocks.push({ kind: 'heading', text: heading });
    if (!body) continue;

    const labelPattern = /\*\*[^*]+:\*\*/g;
    const labelCount = (body.match(labelPattern) || []).length;

    if (labelCount >= 2) {
      // Strip stray markdown bullet markers ("- ") that bracket each label.
      const chunks = body
        .split(/(?=\*\*[^*]+:\*\*)/g)
        .map((c) => c.replace(/^-\s+/, '').replace(/\s+-\s*$/, '').trim())
        .filter(Boolean);
      const items: Inline[][] = [];
      for (const chunk of chunks) {
        if (/^\*\*[^*]+:\*\*/.test(chunk)) {
          items.push(parseInline(chunk));
        } else {
          blocks.push({ kind: 'paragraph', segments: parseInline(chunk) });
        }
      }
      if (items.length) blocks.push({ kind: 'bullets', items });
    } else {
      blocks.push({ kind: 'paragraph', segments: parseInline(body) });
    }
  }
  return blocks;
}

function renderInline(segments: Inline[]) {
  return segments.map((s, i) =>
    s.bold ? (
      <strong key={i} className="font-semibold text-[--text-primary]">{s.text}</strong>
    ) : (
      <span key={i}>{s.text}</span>
    ),
  );
}

function AIReasoning({ text }: { text: string }) {
  const blocks = parseAIReasoning(text);
  if (blocks.length === 0) {
    return <p className="text-sm text-[--text-primary] leading-relaxed">{text}</p>;
  }
  return (
    <div className="space-y-3">
      {blocks.map((block, i) => {
        if (block.kind === 'heading') {
          return (
            <h4
              key={i}
              className="text-[11px] font-semibold tracking-wider uppercase text-[--ai-purple]"
            >
              {block.text}
            </h4>
          );
        }
        if (block.kind === 'paragraph') {
          return (
            <p key={i} className="text-sm text-[--text-primary] leading-relaxed">
              {renderInline(block.segments)}
            </p>
          );
        }
        return (
          <ul key={i} className="list-disc pl-5 space-y-1.5 marker:text-[--ai-purple]">
            {block.items.map((segs, j) => (
              <li key={j} className="text-sm text-[--text-primary] leading-relaxed">
                {renderInline(segs)}
              </li>
            ))}
          </ul>
        );
      })}
    </div>
  );
}

interface AIHandoffCardProps {
  submissionSource: string;
  submissionTime: string;
  priorityGroup: PriorityGroup;
  confidence: number;
  recommendedAction: string;
  aiSummary: string;
  totalStock: number;
  availableStock: number;
  reservedStock: number;
  keyFlags?: string[];
  proposedAllocation: number;
  allocationRationale: string;
}

export function AIHandoffCard({
  submissionSource,
  submissionTime,
  priorityGroup,
  confidence,
  recommendedAction,
  aiSummary,
  totalStock,
  availableStock,
  reservedStock,
  keyFlags = [],
  proposedAllocation,
  allocationRationale,
}: AIHandoffCardProps) {
  const confidenceColor = confidence >= 80 ? 'bg-[--ai-purple]' : confidence >= 60 ? 'bg-[--warning-amber]' : 'bg-[--danger-red]';

  return (
    <div className="bg-white rounded-xl shadow-md p-6">
      <div className="flex items-center justify-between mb-4 pb-4 border-b border-[--border-color]">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-[--ai-purple]" />
          <span className="text-sm font-semibold text-[--ai-purple]">AI Pre-Assessment</span>
        </div>
        <span className="text-xs text-[--text-secondary]">{formatSGTime(submissionTime)}</span>
      </div>

      <div className="space-y-4">
        <div>
          <label className="text-xs text-[--text-secondary] block mb-1">Submission Source</label>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center px-2 py-1 rounded-[6px] bg-[--primary-blue-light] text-[--primary-blue] text-xs font-semibold">
              {submissionSource}
            </span>
            <span className="text-xs text-[--text-secondary]">{formatSGTime(submissionTime)}</span>
          </div>
        </div>

        <div>
          <label className="text-xs text-[--text-secondary] block mb-1">Priority Group</label>
          <PriorityChip group={priorityGroup} />
        </div>

        <div>
          <label className="text-xs text-[--text-secondary] block mb-1">Confidence</label>
          <div className="flex items-center gap-3">
            <div className="w-48 h-2 bg-gray-200 rounded-full overflow-hidden">
              <div className={`h-full ${confidenceColor} transition-all`} style={{ width: `${confidence}%` }} />
            </div>
            <span className="text-xs font-semibold text-[--ai-purple]">{confidence}%</span>
          </div>
        </div>

        <div>
          <label className="text-xs text-[--text-secondary] block mb-1">Recommended Action</label>
          <p className="text-sm font-semibold text-[--text-primary]">{recommendedAction}</p>
        </div>

        <div className="bg-[--ai-purple-light] rounded-lg p-4">
          <AIReasoning text={aiSummary} />
        </div>

        <div>
          <label className="text-xs text-[--text-secondary] block mb-2">Resource Availability</label>
          <div className="flex gap-2">
            <div className="flex-1 border border-[--border-color] rounded-[6px] px-3 py-2">
              <p className="text-xs font-semibold text-[--text-secondary]">Total Stock: {totalStock.toLocaleString()} boxes</p>
            </div>
            <div className="flex-1 border border-[--border-color] rounded-[6px] px-3 py-2">
              <p className="text-xs font-semibold text-[--text-secondary]">Available: {availableStock.toLocaleString()} boxes</p>
            </div>
            <div className="flex-1 border border-[--border-color] rounded-[6px] px-3 py-2">
              <p className="text-xs font-semibold text-[--text-secondary]">Reserved: {reservedStock.toLocaleString()} boxes</p>
            </div>
          </div>
        </div>

        <div>
          <label className="text-xs text-[--text-secondary] block mb-2">Key Flags</label>
          {keyFlags.length === 0 ? (
            <p className="text-xs text-[--text-secondary] italic">No flags raised by AI assessment.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {keyFlags.map((flag) => (
                <span key={flag} className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] bg-[--ai-purple-light] text-[--ai-purple] text-xs font-semibold">
                  <Flag className="w-3 h-3" />
                  {flag}
                </span>
              ))}
            </div>
          )}
        </div>

        <div>
          <label className="text-xs text-[--text-secondary] block mb-1">AI Proposed Allocation</label>
          <p className="text-xl font-bold text-[--text-primary] mb-1">{proposedAllocation} boxes</p>
          <p className="text-xs text-[--text-secondary]">{allocationRationale}</p>
        </div>

        <div className="flex gap-3 pt-4">
          <button
            className="flex-1 h-11 bg-[--primary-blue] text-white text-sm font-semibold rounded-lg hover:bg-[--primary-blue-dark] transition-colors"
          >
            Accept AI Assessment
          </button>
          <button
            className="flex-1 h-11 border border-[--border-strong] text-[--text-secondary] text-sm font-semibold rounded-lg hover:bg-gray-50 transition-colors"
          >
            Override
          </button>
        </div>
      </div>
    </div>
  );
}
