import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight, Sparkles } from 'lucide-react';
import { CaseStatusPipeline } from '@/components/CaseStatusPipeline';
import { CaseInfoCard } from '@/components/CaseInfoCard';
import { CaseTimeline } from '@/components/CaseTimeline';
import { AIHandoffCard } from '@/components/AIHandoffCard';
import { OfficerActionPanel } from '@/components/OfficerActionPanel';
import { getCaseView, priorityToGroup, buildTimeline, detailVariant } from '@/lib/cases';

export const dynamic = 'force-dynamic';

export default async function CaseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const view = await getCaseView(id);
  if (!view) notFound();

  const { appeal, decision, documents, resource } = view;
  const priorityGroup = priorityToGroup(appeal.priority_tier);
  const timeline = buildTimeline(view);
  const variant = detailVariant(view);

  // For unreviewed cases, show a stub allocation rationale tailored to confidence.
  const allocationRationale =
    variant === 'review'
      ? 'Pending officer review.'
      : decision?.reviewer_decision === 'approve'
        ? `Based on ${appeal.num_employees} outdoor workers at 50% threshold.`
        : decision?.reviewer_decision === 'reject'
          ? 'No allocation recommended.'
          : 'Pending agency verification. Allocation to be determined after agency confirmation.';

  return (
    <div className="flex flex-col h-[calc(100vh-5rem)]">
      <div className="px-10 py-6">
        <div className="flex items-center gap-2 text-xs text-[--text-secondary] mb-4">
          <Link href="/" className="hover:text-[--primary-blue]">
            Appeal Cases
          </Link>
          <ChevronRight className="w-3 h-3" />
          <span className="text-[--primary-blue]">{appeal.case_ref_id}</span>
        </div>
      </div>

      <CaseStatusPipeline activeStage={3} completedStages={[1, 2]} />

      <div className="px-10 pb-10 grid grid-cols-2 gap-6 flex-1 min-h-0">
        <div className="space-y-5 overflow-y-auto min-h-0 pr-2">
          <CaseInfoCard
            {...appeal}
            documents={documents.map((d) => ({ name: d.document_type, url: '#' }))}
          />

          <CaseTimeline events={timeline} />
        </div>

        <div className="space-y-5 overflow-y-auto min-h-0 pr-2">
          {decision && (
            <AIHandoffCard
            submissionSource="ApplySG"
            submissionTime={decision?.decided_at ?? "-"}
            priorityGroup={priorityGroup}
            confidence={decision?.ai_confidence ?? 0}
            recommendedAction={decision?.ai_recommendation ?? 'N/A'}
            aiSummary={decision?.ai_reasoning ?? 'AI pre-assessment is pending.'}
            totalStock={resource.total_stock}
            availableStock={resource.total_available_stock}
            reservedStock={resource.reserved_stock}
            keyFlags={[]}
            proposedAllocation={decision?.ai_allocated_amount ?? 0}
            allocationRationale={allocationRationale}
          />
          )}
          {!decision && (
            <div className="bg-white rounded-xl shadow-md p-6">
              <div className="flex items-center gap-2 mb-4 pb-4 border-b border-[--border-color]">
                <Sparkles className="w-5 h-5 text-[--ai-purple]" />
                <span className="text-sm font-semibold text-[--ai-purple]">AI Pre-Assessment</span>
              </div>
              <div className="text-sm text-[--text-secondary]">
                AI pre-assessment is pending. The AI will analyze the appeal details and provide a preliminary recommendation to assist the officer's review.
              </div>
            </div>
          )}
          
          
          <OfficerActionPanel
            caseRefId={appeal.case_ref_id}
            officerName="Sarah Lee"
            timestamp={decision?.decided_at ?? appeal.submitted_at}
            requestedQty={appeal.requested_quantity ?? 0}
            aiProposedQty={decision?.ai_allocated_amount ?? 0}
            totalAvailableStock={resource.total_available_stock}
            reservedStock={resource.reserved_stock}
            draftReply={'Draft reply will be generated once the officer review is complete.'}
          />
        </div>
      </div>
    </div>
  );
}
