'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ClipboardList,
  FlaskConical,
  Sparkles,
  Send,
  Building2,
  Package,
  Loader2,
} from 'lucide-react';

interface FormState {
  uen: string;
  entity_name: string;
  contracted_agency: string;
  num_employees: string;
  priority_tier: 'high' | 'normal';
  reason_for_appeal: string;
  ssic: string;
  ssic_description: string;
  requested_quantity: string;
  simulate_sla: boolean;
}

const INITIAL_STATE: FormState = {
  uen: '',
  entity_name: '',
  contracted_agency: '',
  num_employees: '',
  priority_tier: 'normal',
  reason_for_appeal: '',
  ssic: '',
  ssic_description: '',
  requested_quantity: '',
  simulate_sla: false,
};

const INDUSTRY_PRESETS = [
  // 1. APPROVE in full
  {
    ssic: '86202',
    ssic_description: 'General Medical Services (Clinics)',
    entity: 'Raffles Outpatient Clinics Pte Ltd',
    uen: '199805612K',
    employees: '180',
    qty: '1200',
    reason: 'We run 4 outpatient clinics and our doctors and nurses are seeing a lot of patients with respiratory symptoms because of the outbreak. We have about 60 clinical staff and they go through 2 masks each per shift. Current stock will only last us another 2-3 days. Need enough to cover the next 2 weeks please.',
    priority: 'high' as const,
    agency: 'Ministry of Health',
  },
  // 2. APPROVE in full
  {
    ssic: '87010',
    ssic_description: 'Nursing Care Services with Accommodation',
    entity: 'Sunrise Eldercare Nursing Home Pte Ltd',
    uen: '200314782M',
    employees: '95',
    qty: '1400',
    reason: 'Our nursing home has 120 residents and a few have already tested positive for respiratory infections this past week. About 50 of our care staff work directly with residents and we really need to protect them and the seniors. Each staff member changes their mask twice a shift. Should need around 1400 to last us the next fortnight.',
    priority: 'high' as const,
    agency: 'Ministry of Health',
  },
  // 3. PARTIAL (sector cap binds at 500)
  {
    ssic: '53201',
    ssic_description: 'Local Courier & Delivery Services',
    entity: 'IslandPost Logistics Pte Ltd',
    uen: '201108456R',
    employees: '540',
    qty: '800',
    reason: 'Our 200 delivery riders are on the road all day and the haze has been terrible — PSI over 200 for days now. We ran out of our own supply yesterday and the riders are starting to complain about headaches and sore throats. Hoping we can get around 800 to get through the rest of the week.',
    priority: 'high' as const,
    agency: 'Ministry of Manpower',
  },
  // 4. REJECT — brand image, §1 ineligible
  {
    ssic: '56112',
    ssic_description: 'Fast Food Restaurants',
    entity: 'CrispyBite F&B Group Pte Ltd',
    uen: '201723891D',
    employees: '220',
    qty: '200',
    reason: 'Customers keep asking why our staff arent wearing masks at our 12 outlets. We feel its important for customer confidence and our brand image during this haze period that we are seen taking hygiene seriously. Asking for 200 masks to distribute across all stores.',
    priority: 'normal' as const,
    agency: '',
  },
  // 5. REJECT — personal/household use, §1 ineligible
  {
    ssic: '70202',
    ssic_description: 'Management Consultancy Services',
    entity: 'Veritas Strategy Consulting Pte Ltd',
    uen: '201506234N',
    employees: '85',
    qty: '300',
    reason: 'Our consulting team travels to client sites every day and the commute exposure is a real concern. Also some of our office staff have asked if they can bring a few home for their families since N95s are sold out everywhere now. Asking for 300 to cover everyone.',
    priority: 'normal' as const,
    agency: '',
  },
  // 7. ESCALATE — request appears UNDER-scoped (small qty for huge operation)
  //    AI should cap at requested 200, set escalate=true, lower confidence per
  //    the under-scoped trigger in the system prompt.
  {
    ssic: '86101',
    ssic_description: 'Hospitals',
    entity: 'Pasir Ris General Hospital Pte Ltd',
    uen: '198812478C',
    employees: '1800',
    qty: '200',
    reason: 'Just topping up our PPE supply for the wards this week. 200 N95s should do for now, we have other stock coming in soon from another supplier.',
    priority: 'high' as const,
    agency: 'Ministry of Health',
  },

  // 8. APPROVE — outbreak response contractor (verified), high-priority cap = 2,000
  //    This is the only preset that tests the §3 "outbreak response contractors" row.
  {
    ssic: '86903',
    ssic_description: 'Medical Laboratories & Diagnostic Services',
    entity: 'SwiftSwab Diagnostics Pte Ltd',
    uen: '202018734K',
    employees: '120',
    qty: '1800',
    reason: 'We are the appointed swab testing contractor for the current outbreak response, deployed across 6 community testing sites under MOH. Around 80 of our frontline swabbers and screeners are in full PPE all day. With swab volumes this high we are going through masks really quickly — need about 1800 to keep all sites running for the next 2 weeks.',
    priority: 'high' as const,
    agency: 'Ministry of Health',
  },

  // 9. PARTIAL by SIZING (not cap) — small operation requesting way more than math supports
  //    5 staff × 2/shift × ~14 days ≈ 140 masks. They asked for 2,500.
  //    AI should partial down to ~150-300 and cite §4 sizing.
  {
    ssic: '86203',
    ssic_description: 'Dental Practice',
    entity: 'BrightSmile Dental Surgery Pte Ltd',
    uen: '201617823W',
    employees: '8',
    qty: '2500',
    reason: 'Small dental clinic but we want to make sure we are well stocked for the rest of the year. With the outbreak going on we would rather have too many than too few. Asking for 2500 to be safe.',
    priority: 'normal' as const,
    agency: '',
  },

  // 10. REJECT via PER-UEN REGISTER cap=0 (Insightline Consulting)
  //     Per §3 register: 202276543D | Insightline Consulting | cap = 0 | "no operational PPE need".
  //     Tests that the AI respects the hard register cap regardless of reasoning.
  {
    ssic: '70202',
    ssic_description: 'Management Consultancy Services',
    entity: 'Insightline Consulting Pte Ltd',
    uen: '202276543D',
    employees: '60',
    qty: '400',
    reason: 'Our consultants are visiting hospital and clinic clients on-site for project work during the outbreak. We feel it is responsible to provide them with proper N95 protection given they are entering high-exposure environments. Asking for 400 to cover the team for the next few weeks of client visits.',
    priority: 'normal' as const,
    agency: '',
  },

  // 11. PARTIAL + LOW CONFIDENCE via PER-UEN REGISTER cap=100 (Wellcare)
  //     Per §3 register: 201888999E | Wellcare Health Services | cap = 100 | "no verified MOH contract on file".
  //     They claim MOH contract — register says it's not verified. AI should partial down to 100,
  //     mention the contract verification gap, and possibly escalate.
  {
    ssic: '86901',
    ssic_description: 'Home Healthcare Services',
    entity: 'Wellcare Health Services Pte Ltd',
    uen: '201888999E',
    employees: '70',
    qty: '900',
    reason: 'We provide home nursing visits under our MOH contract and have about 40 community nurses doing daily home visits to elderly and immunocompromised patients. With the outbreak we are pushing for double mask changes per shift. Need around 900 masks to cover the next 3 weeks.',
    priority: 'high' as const,
    agency: 'Ministry of Health',
  },

  // 12. ESCALATE — BORDERLINE ELIGIBILITY (§1)
  //     Cleaning crews at hospitals — could be "essential service in high-exposure setting"
  //     or could be considered ancillary/non-frontline. Reasonable arguments either way.
  //     Should trigger the borderline-eligibility escalation path.
  {
    ssic: '81210',
    ssic_description: 'General Cleaning Services',
    entity: 'CleanPro Facility Services Pte Ltd',
    uen: '201422156Q',
    employees: '320',
    qty: '600',
    reason: 'Our cleaning crews are deployed to several hospitals and clinics including wards where COVID and respiratory patients are being treated. About 100 of our staff are doing daily cleaning in these high-risk zones. They have been asking for proper masks and our current surgical masks are not really enough for this environment.',
    priority: 'high' as const,
    agency: '',
  },
];

const inputCls =
  'w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 transition-all focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100 hover:border-slate-300';
const labelCls = 'text-xs font-semibold text-slate-700 block mb-1.5';
const sectionHeaderCls = 'flex items-center gap-1.5 text-[11px] font-bold tracking-widest uppercase text-slate-500';

export default function ApplyPage() {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(INITIAL_STATE);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/appeals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          num_employees: Number(form.num_employees),
          requested_quantity: Number(form.requested_quantity),
          contracted_agency: form.contracted_agency.trim() || undefined,
          simulate_sla: form.simulate_sla,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
      const params = new URLSearchParams({
        ref: data.case_ref_id,
        priority: data.priority,
        messageId: data.messageId,
      });
      router.push(`/apply/success?${params.toString()}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed');
      setSubmitting(false);
    }
  }

  function loadPreset() {
    const preset = INDUSTRY_PRESETS[Math.floor(Math.random() * INDUSTRY_PRESETS.length)];
    setForm((prev) => ({
      uen: preset.uen,
      entity_name: preset.entity,
      contracted_agency: preset.agency,
      num_employees: preset.employees,
      priority_tier: preset.priority,
      reason_for_appeal: preset.reason,
      ssic: preset.ssic,
      ssic_description: preset.ssic_description,
      requested_quantity: preset.qty,
      simulate_sla: prev.simulate_sla,
    }));
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-blue-50/30 to-white relative overflow-hidden">
      {/* Decorative background */}
      <div className="absolute top-0 right-0 w-[28rem] h-[28rem] bg-gradient-to-br from-blue-200/40 to-transparent rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[28rem] h-[28rem] bg-gradient-to-tr from-cyan-200/30 to-transparent rounded-full blur-3xl pointer-events-none" />

      <div className="relative max-w-3xl mx-auto px-6 py-12">
        {/* Hero */}
        <div className="mb-8 flex items-start gap-4">
          <div className="shrink-0 w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 via-blue-600 to-cyan-600 flex items-center justify-center shadow-lg shadow-blue-500/30">
            <ClipboardList className="w-7 h-7 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Submit Appeal</h1>
            <p className="text-sm text-slate-500 mt-1">Request a review of your N95 mask allocation decision.</p>
          </div>
        </div>

        {/* Demo Controls */}
        <div className="mb-5 rounded-xl border border-dashed border-amber-300 bg-amber-50/60 p-4">
          <div className="flex items-center gap-1.5 mb-3">
            <FlaskConical className="w-3.5 h-3.5 text-amber-600" />
            <h2 className="text-[11px] font-bold tracking-widest uppercase text-amber-800">Demo Controls</h2>
          </div>
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <button
              type="button"
              onClick={loadPreset}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-white border border-amber-300 text-amber-900 text-sm font-medium rounded-lg hover:bg-amber-100/60 hover:border-amber-400 transition-colors shadow-sm cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Load Sample Data
            </button>
            <label htmlFor="simulate_sla" className="flex items-center gap-2 cursor-pointer select-none">
              <input
                id="simulate_sla"
                type="checkbox"
                checked={!!form.simulate_sla}
                onChange={(e) => update('simulate_sla', e.target.checked)}
                className="w-4 h-4 rounded border-amber-300 text-amber-600 focus:ring-amber-500 cursor-pointer"
              />
              <span className="text-xs font-semibold text-slate-700">
                SLA simulation <span className="text-slate-500 font-normal">(backdate by 2 days)</span>
              </span>
            </label>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          {/* Company Information */}
          <div className="border-t border-slate-100 p-6 space-y-5">
            <div className={sectionHeaderCls}>
              <Building2 className="w-3.5 h-3.5" />
              <h3>Company Information</h3>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="entity_name" className={labelCls}>Entity Name</label>
                <input
                  id="entity_name"
                  type="text"
                  required
                  value={form.entity_name}
                  onChange={(e) => update('entity_name', e.target.value)}
                  placeholder="e.g. Koh Brothers Building Pte Ltd"
                  className={inputCls}
                />
              </div>
              <div>
                <label htmlFor="uen" className={labelCls}>UEN</label>
                <input
                  id="uen"
                  type="text"
                  required
                  value={form.uen}
                  onChange={(e) => update('uen', e.target.value)}
                  placeholder="e.g. 199500912K"
                  className={inputCls}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="ssic" className={labelCls}>SSIC Code</label>
                <input
                  id="ssic"
                  type="text"
                  required
                  value={form.ssic}
                  onChange={(e) => update('ssic', e.target.value)}
                  placeholder="e.g. 41001"
                  className={inputCls}
                />
              </div>
              <div>
                <label htmlFor="ssic_description" className={labelCls}>Industry / Sector</label>
                <input
                  id="ssic_description"
                  type="text"
                  required
                  value={form.ssic_description}
                  onChange={(e) => update('ssic_description', e.target.value)}
                  placeholder="e.g. Building Construction"
                  className={inputCls}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="num_employees" className={labelCls}>No. of Outdoor Workers</label>
                <input
                  id="num_employees"
                  type="number"
                  required
                  min={0}
                  value={form.num_employees}
                  onChange={(e) => update('num_employees', e.target.value)}
                  placeholder="e.g. 120"
                  className={inputCls}
                />
              </div>
              <div />
            </div>
          </div>

          {/* Request Details */}
          <div className="border-t border-slate-100 p-6 space-y-5">
            <div className={sectionHeaderCls}>
              <Package className="w-3.5 h-3.5" />
              <h3>Request Details</h3>
            </div>
            <div>
              <label htmlFor="requested_quantity" className={labelCls}>Requested Quantity (In pieces)</label>
              <input
                id="requested_quantity"
                type="number"
                required
                min={0}
                value={form.requested_quantity}
                onChange={(e) => update('requested_quantity', e.target.value)}
                placeholder="e.g. 800"
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="reason_for_appeal" className={labelCls}>Reason for Appeal</label>
              <textarea
                id="reason_for_appeal"
                required
                rows={4}
                value={form.reason_for_appeal}
                onChange={(e) => update('reason_for_appeal', e.target.value)}
                placeholder="Describe the operational need and any relevant context…"
                className={`${inputCls} resize-y`}
              />
            </div>
            <div>
              <label htmlFor="priority_tier" className={labelCls}>Is your company providing any services to Singapore Government?</label>
              <select
                id="priority_tier"
                value={form.priority_tier}
                onChange={(e) => update('priority_tier', e.target.value as 'high' | 'normal')}
                className={inputCls}
              >
                <option value="normal">No</option>
                <option value="high">Yes</option>
              </select>
            </div>
            {form.priority_tier === 'high' && (
              <div>
                <label htmlFor="contracted_agency" className={labelCls}>
                  Contracted WOG Agency <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <input
                  id="contracted_agency"
                  type="text"
                  value={form.contracted_agency}
                  onChange={(e) => update('contracted_agency', e.target.value)}
                  placeholder="e.g. Ministry of Health"
                  className={inputCls}
                />
              </div>
            )}
          </div>

          {error && (
            <div className="mx-6 mb-4 border border-red-200 bg-red-50 text-red-700 text-sm rounded-lg px-3.5 py-2.5">
              {error}
            </div>
          )}

          {/* Submit */}
          <div className="border-t border-slate-100 p-6 bg-slate-50/50">
            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 inline-flex items-center justify-center gap-2 bg-gradient-to-r from-blue-600 to-blue-700 text-white text-sm font-semibold rounded-lg cursor-pointer hover:from-blue-700 hover:to-blue-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md shadow-blue-600/20"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Submitting…
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  Submit Appeal
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
