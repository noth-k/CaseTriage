import Link from 'next/link';
import { CheckCircle2 } from 'lucide-react';

export default async function ApplySuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string; priority?: string; messageId?: string }>;
}) {
  const { ref, priority, messageId } = await searchParams;

  return (
    <div className="max-w-xl mx-auto px-6 py-16">
      <div className="bg-white rounded-xl shadow-sm p-8 text-center">
        <CheckCircle2 className="w-14 h-14 text-[--success-green] mx-auto mb-4" />
        <h1 className="text-2xl font-bold text-[--text-primary] mb-2">Appeal Submitted</h1>
        <p className="text-sm text-[--text-secondary] mb-6">
          Your submission has been queued for processing.
        </p>

        <dl className="text-left bg-[--background-color] rounded-lg p-4 space-y-3 mb-6">
          <div className="flex justify-between items-center">
            <dt className="text-xs text-[--text-secondary]">Case Reference</dt>
            <dd className="text-sm font-mono text-[--text-primary]">{ref ?? '—'}</dd>
          </div>
          <div className="flex justify-between items-center">
            <dt className="text-xs text-[--text-secondary]">Priority Queue</dt>
            <dd className="text-sm font-semibold text-[--text-primary] capitalize">
              {priority ?? '—'}
            </dd>
          </div>
          {messageId && (
            <div className="flex justify-between items-center gap-2">
              <dt className="text-xs text-[--text-secondary]">SQS Message ID</dt>
              <dd className="text-xs font-mono text-[--text-secondary] truncate">{messageId}</dd>
            </div>
          )}
        </dl>

        <div className="flex gap-3">
          <Link
            href="/apply"
            className="flex-1 h-11 inline-flex items-center justify-center border border-[--border-color] rounded-lg text-sm font-semibold text-[--text-secondary] hover:bg-gray-50 transition-colors"
          >
            Submit another
          </Link>
          <Link
            href="/"
            className="flex-1 h-11 inline-flex items-center justify-center bg-[--primary-blue] text-white rounded-lg text-sm font-semibold hover:bg-[--primary-blue-dark] transition-colors"
          >
            View case queue
          </Link>
        </div>
      </div>
    </div>
  );
}
