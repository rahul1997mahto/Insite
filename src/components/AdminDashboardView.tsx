import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CloudUpload,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { BOQLineItem, Project, ServiceType } from '../types/portal';
import {
  ALL_SERVICE_TYPES,
  buildBOQLineItem,
  calculateBOQTotals,
  formatDisplayDate,
  formatINR,
  getDelayedActivitiesForProjects,
} from '../utils/construction';
import { exportEstimatePdf } from '../utils/exportUtils';
import { t } from '../utils/i18n';

interface AdminDashboardViewProps {
  onOpenProject: (projectId: string) => void;
}

type AdminSection = 'leads' | 'estimates' | 'rates' | 'schedule' | 'consultants';

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({ onOpenProject }) => {
  const {
    firebaseUser,
    language,
    todayISO,
    projects,
    leads,
    rateList,
    consultants,
    cloudSynced,
    convertLeadToProject,
    createEstimateVersion,
    addRateItem,
    syncSeedToFirestore,
  } = usePortal();

  const [section, setSection] = useState<AdminSection>('leads');

  // Estimate Builder State
  const [estProjectId, setEstProjectId] = useState(projects[0]?.id || '');
  const [estItems, setEstItems] = useState<BOQLineItem[]>(() => [
    buildBOQLineItem({
      id: 'eb-1',
      item: rateList[0]?.item || 'Terrace Waterproofing',
      description: rateList[0]?.description || 'Elastomeric waterproofing coat',
      qty: 1200,
      unit: rateList[0]?.unit || 'sq.ft',
      rate: rateList[0]?.rate || 85,
      gstPercent: rateList[0]?.gstPercent || 18,
    }),
  ]);
  const [estNote, setEstNote] = useState('Revised BOQ from saved rate list');
  const [estSuccess, setEstSuccess] = useState('');

  // Rate List Form
  const [rateCat, setRateCat] = useState<ServiceType>('Waterproofing');
  const [rateName, setRateName] = useState('');
  const [rateDesc, setRateDesc] = useState('');
  const [rateUnit, setRateUnit] = useState('sq.ft');
  const [rateVal, setRateVal] = useState(90);

  // Executive KPIs
  const kpis = useMemo(() => {
    const activeSites = projects.filter(
      (p) => p.status !== 'Completed' && p.status !== 'Under Warranty'
    ).length;

    let pendingPayments = 0;
    let collectedRevenue = 0;
    const ratings: number[] = [];

    for (const p of projects) {
      for (const pay of p.payments) {
        if (pay.status === 'Paid') collectedRevenue += pay.amount;
        else pendingPayments += pay.amount;
      }
      if (p.review?.rating) ratings.push(p.review.rating);
    }

    const avgRating = ratings.length
      ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1)
      : '—';

    const delayedList = getDelayedActivitiesForProjects(projects, todayISO);
    return { activeSites, pendingPayments, collectedRevenue, avgRating, delayedList };
  }, [projects, todayISO]);

  const builderTotals = calculateBOQTotals(estItems);
  const selectedEstProject: Project | undefined = projects.find((p) => p.id === estProjectId);

  const allScheduleEvents = useMemo(
    () =>
      projects
        .flatMap((p) => p.scheduleEvents.map((ev) => ({ ...ev, projectTitle: p.title })))
        .sort((a, b) => a.date.localeCompare(b.date)),
    [projects]
  );

  return (
    <div className="space-y-6">
      {/* Executive Reports KPI Strip */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-bold text-neutral-950">
            {t(language, 'reportsTitle')}
          </h2>

          {firebaseUser && (
            <button
              type="button"
              onClick={syncSeedToFirestore}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-black text-white text-xs font-semibold hover:bg-neutral-800 min-h-[40px]"
            >
              <CloudUpload className="w-3.5 h-3.5 text-[#FF0000]" />
              <span>{cloudSynced ? 'Synced to Firestore ✓' : 'Sync Seed Data to Cloud'}</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="bg-white border border-neutral-200 rounded-2xl p-4">
            <p className="text-xs text-neutral-500">{t(language, 'activeSitesKpi')}</p>
            <p className="font-mono-num text-2xl font-bold text-neutral-950 mt-1">
              {kpis.activeSites}
            </p>
          </div>
          <div className="bg-white border border-neutral-200 rounded-2xl p-4">
            <p className="text-xs text-neutral-500">{t(language, 'pendingPaymentsKpi')}</p>
            <p className="font-mono-num text-xl sm:text-2xl font-bold text-[#FF0000] mt-1">
              {formatINR(kpis.pendingPayments)}
            </p>
          </div>
          <div className="bg-white border border-neutral-200 rounded-2xl p-4">
            <p className="text-xs text-neutral-500">{t(language, 'monthlyRevenueKpi')}</p>
            <p className="font-mono-num text-xl sm:text-2xl font-bold text-neutral-950 mt-1">
              {formatINR(kpis.collectedRevenue)}
            </p>
          </div>
          <div className="bg-white border border-neutral-200 rounded-2xl p-4">
            <p className="text-xs text-neutral-500">{t(language, 'avgRatingKpi')}</p>
            <p className="font-mono-num text-2xl font-bold text-neutral-950 mt-1">
              {kpis.avgRating} ★
            </p>
          </div>
          <div className="col-span-2 lg:col-span-1 bg-white border border-neutral-200 rounded-2xl p-4">
            <p className="text-xs text-neutral-500">{t(language, 'delayedTasksKpi')}</p>
            <p className="font-mono-num text-2xl font-bold text-[#FF0000] mt-1">
              {kpis.delayedList.length}
            </p>
          </div>
        </div>

        {kpis.delayedList.length > 0 && (
          <div className="bg-red-50/70 border border-red-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              {kpis.delayedList.map((d) => (
                <p key={d.activity.id} className="text-xs font-medium text-neutral-900 flex items-center gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 text-[#FF0000] shrink-0" />
                  <span>
                    <strong>{d.project.title}</strong>: {d.activity.name} ({d.delayedDays}{' '}
                    {d.delayedDays === 1 ? 'day delayed' : 'days delayed'})
                  </span>
                </p>
              ))}
            </div>
            <button
              type="button"
              onClick={() => onOpenProject(kpis.delayedList[0].project.id)}
              className="px-3.5 py-2 rounded-lg bg-black text-white text-xs font-semibold min-h-[38px]"
            >
              Inspect Gantt →
            </button>
          </div>
        )}
      </section>

      {/* Admin Sub-Navigation */}
      <div className="flex items-center gap-1.5 overflow-x-auto bg-white border border-neutral-200 rounded-2xl p-2">
        {(
          [
            ['leads', `${t(language, 'leadsInbox')} (${leads.filter((l) => l.status !== 'Converted').length})`],
            ['estimates', t(language, 'estimateBuilder')],
            ['rates', t(language, 'rateListTitle')],
            ['schedule', t(language, 'schedulePlanner')],
            ['consultants', `Consultants (${consultants.length})`],
          ] as Array<[AdminSection, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSection(id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 min-h-[40px] ${
              section === id
                ? 'bg-black text-white'
                : 'text-neutral-600 hover:bg-neutral-100 hover:text-black'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* SECTION: LEADS INBOX */}
      {section === 'leads' && (
        <div className="space-y-3">
          {leads.map((lead) => (
            <div
              key={lead.id}
              className="bg-white border border-neutral-200 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                  <span className="font-semibold text-neutral-900">
                    {lead.requestType === 'measurement_request'
                      ? 'Measurement & Estimate'
                      : 'Site / Repair Request'}
                  </span>
                  <span>·</span>
                  <span>{lead.serviceTypes.join(', ')}</span>
                  <span>·</span>
                  <span className={lead.status === 'Converted' ? 'text-neutral-600' : 'text-[#FF0000] font-semibold'}>
                    {lead.status}
                  </span>
                </div>
                <h3 className="font-display text-base font-bold text-neutral-950">
                  {lead.name} · <span className="font-mono-num">{lead.phone}</span>
                </h3>
                <p className="text-xs text-neutral-600">{lead.address}</p>
                {lead.description && <p className="text-sm text-neutral-800">{lead.description}</p>}
                {lead.totalAreaSqFt > 0 && (
                  <p className="text-xs font-mono-num text-neutral-700">
                    Measured Rooms: {lead.rooms.length} · Total Area: <strong>{lead.totalAreaSqFt} sq.ft</strong>
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {lead.status !== 'Converted' ? (
                  <button
                    type="button"
                    onClick={() => {
                      const proj = convertLeadToProject(lead.id);
                      if (proj) onOpenProject(proj.id);
                    }}
                    className="px-4 py-2.5 rounded-xl bg-[#FF0000] text-white text-xs font-semibold hover:bg-red-700 min-h-[44px]"
                  >
                    {t(language, 'convertToProject')}
                  </button>
                ) : (
                  lead.convertedProjectId && (
                    <button
                      type="button"
                      onClick={() => onOpenProject(lead.convertedProjectId!)}
                      className="px-4 py-2.5 rounded-xl bg-black text-white text-xs font-semibold min-h-[44px]"
                    >
                      Open Converted Project →
                    </button>
                  )
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* SECTION: ESTIMATE BUILDER */}
      {section === 'estimates' && (
        <div className="bg-white border border-neutral-200 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-lg font-bold text-neutral-950">
              {t(language, 'estimateBuilder')}
            </h3>
            <select
              value={estProjectId}
              onChange={(e) => setEstProjectId(e.target.value)}
              aria-label="Target project for estimate"
              className="px-3 py-2 rounded-xl border border-neutral-300 text-xs font-semibold bg-white min-h-[40px]"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>

          {/* Quick Add from Rate List */}
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-neutral-600">Add Item from Saved Rate List:</p>
            <div className="flex flex-wrap gap-2">
              {rateList.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() =>
                    setEstItems((prev) => [
                      ...prev,
                      buildBOQLineItem({
                        id: `eb-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                        item: r.item,
                        description: r.description,
                        qty: 100,
                        unit: r.unit,
                        rate: r.rate,
                        gstPercent: r.gstPercent,
                      }),
                    ])
                  }
                  className="px-3 py-1.5 rounded-lg border border-neutral-300 bg-neutral-50 hover:bg-black hover:text-white text-xs font-medium transition-colors"
                >
                  + {r.item.slice(0, 32)} ({formatINR(r.rate)}/{r.unit})
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            {estItems.map((it) => (
              <div
                key={it.id}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-neutral-50 border border-neutral-200 rounded-xl p-3 text-xs"
              >
                <input
                  type="text"
                  value={it.item}
                  onChange={(e) =>
                    setEstItems((prev) =>
                      prev.map((x) => (x.id === it.id ? { ...x, item: e.target.value } : x))
                    )
                  }
                  className="sm:col-span-4 px-2.5 py-1.5 rounded-lg border border-neutral-300 bg-white font-semibold"
                />
                <input
                  type="number"
                  min={1}
                  value={it.qty}
                  onChange={(e) =>
                    setEstItems((prev) =>
                      prev.map((x) =>
                        x.id === it.id
                          ? buildBOQLineItem({ ...x, qty: Number(e.target.value) || 0 })
                          : x
                      )
                    )
                  }
                  className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-neutral-300 bg-white font-mono-num"
                  aria-label="Quantity"
                />
                <input
                  type="number"
                  min={0}
                  value={it.rate}
                  onChange={(e) =>
                    setEstItems((prev) =>
                      prev.map((x) =>
                        x.id === it.id
                          ? buildBOQLineItem({ ...x, rate: Number(e.target.value) || 0 })
                          : x
                      )
                    )
                  }
                  className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-neutral-300 bg-white font-mono-num"
                  aria-label="Rate"
                />
                <span className="sm:col-span-3 font-mono-num font-bold text-right text-neutral-950">
                  {formatINR(it.total)} (incl. {it.gstPercent}% GST)
                </span>
                <button
                  type="button"
                  onClick={() => setEstItems((prev) => prev.filter((x) => x.id !== it.id))}
                  className="sm:col-span-1 justify-self-end p-1.5 text-neutral-400 hover:text-[#FF0000]"
                  aria-label={`Remove ${it.item}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-neutral-200">
            <input
              type="text"
              value={estNote}
              onChange={(e) => setEstNote(e.target.value)}
              placeholder="Version change note"
              className="flex-1 px-3 py-2 rounded-xl border border-neutral-300 text-xs min-h-[42px]"
            />
            <div className="text-right font-mono-num text-sm">
              <span className="text-neutral-500 mr-3">
                Sub: {formatINR(builderTotals.subtotal)} + GST: {formatINR(builderTotals.gstTotal)}
              </span>
              <strong className="text-[#FF0000] text-base">
                {formatINR(builderTotals.grandTotal)}
              </strong>
            </div>
          </div>

          {estSuccess && <p className="text-xs font-semibold text-neutral-900">{estSuccess}</p>}

          <div className="flex flex-wrap justify-end gap-2.5">
            {selectedEstProject && (
              <button
                type="button"
                onClick={() =>
                  exportEstimatePdf(selectedEstProject, {
                    id: 'preview',
                    projectId: selectedEstProject.id,
                    version: selectedEstProject.estimates.length + 1,
                    status: 'Sent',
                    items: estItems,
                    ...builderTotals,
                    createdAt: todayISO,
                    updatedAt: todayISO,
                  })
                }
                className="px-4 py-2.5 rounded-xl border border-neutral-300 text-xs font-semibold min-h-[44px]"
              >
                Download Draft PDF
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (!estProjectId || !estItems.length) return;
                createEstimateVersion(estProjectId, estItems, estNote, true);
                setEstSuccess('New estimate version sent to client portal!');
              }}
              className="px-5 py-2.5 rounded-xl bg-[#FF0000] text-white text-xs sm:text-sm font-semibold hover:bg-red-700 min-h-[44px]"
            >
              Send BOQ Estimate to Client
            </button>
          </div>
        </div>
      )}

      {/* SECTION: SAVED RATE LIST */}
      {section === 'rates' && (
        <div className="bg-white border border-neutral-200 rounded-2xl p-5 space-y-4">
          <h3 className="font-display text-lg font-bold text-neutral-950">
            {t(language, 'rateListTitle')}
          </h3>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!rateName.trim()) return;
              addRateItem({
                category: rateCat,
                item: rateName,
                description: rateDesc || `${rateCat} standard item`,
                unit: rateUnit,
                rate: rateVal,
                gstPercent: 18,
              });
              setRateName('');
              setRateDesc('');
            }}
            className="grid grid-cols-1 sm:grid-cols-6 gap-2.5 p-3.5 rounded-xl bg-neutral-50 border border-neutral-200"
          >
            <select
              value={rateCat}
              onChange={(e) => setRateCat(e.target.value as ServiceType)}
              className="px-2.5 py-2 rounded-lg border border-neutral-300 text-xs bg-white min-h-[40px]"
            >
              {ALL_SERVICE_TYPES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={rateName}
              onChange={(e) => setRateName(e.target.value)}
              placeholder="Item title"
              className="sm:col-span-2 px-3 py-2 rounded-lg border border-neutral-300 text-xs bg-white min-h-[40px]"
              required
            />
            <input
              type="text"
              value={rateUnit}
              onChange={(e) => setRateUnit(e.target.value)}
              placeholder="Unit (sq.ft)"
              className="px-3 py-2 rounded-lg border border-neutral-300 text-xs bg-white min-h-[40px]"
            />
            <input
              type="number"
              min={1}
              value={rateVal}
              onChange={(e) => setRateVal(Number(e.target.value) || 0)}
              className="px-3 py-2 rounded-lg border border-neutral-300 text-xs font-mono-num bg-white min-h-[40px]"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-black text-white text-xs font-semibold min-h-[40px]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Rate</span>
            </button>
          </form>

          <div className="divide-y divide-neutral-100">
            {rateList.map((r) => (
              <div key={r.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-semibold text-neutral-950">{r.item}</p>
                  <p className="text-neutral-500">
                    {r.category} · {r.description}
                  </p>
                </div>
                <span className="font-mono-num font-bold text-neutral-950">
                  {formatINR(r.rate)} / {r.unit} (+{r.gstPercent}% GST)
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION: SITE SCHEDULE PLANNER */}
      {section === 'schedule' && (
        <div className="bg-white border border-neutral-200 rounded-2xl p-5 space-y-3">
          <h3 className="font-display text-lg font-bold text-neutral-950">
            {t(language, 'schedulePlanner')} — All Sites
          </h3>
          <div className="divide-y divide-neutral-100">
            {allScheduleEvents.map((ev) => (
              <div key={ev.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-start gap-2.5">
                  <Calendar className="w-4 h-4 text-[#FF0000] mt-0.5" />
                  <div>
                    <p className="font-semibold text-neutral-950">{ev.title}</p>
                    <p className="text-neutral-500">
                      {ev.projectTitle} · {ev.assignedWorkers}
                    </p>
                  </div>
                </div>
                <div className="font-mono-num text-right">
                  <p className="font-semibold">{formatDisplayDate(ev.date)}</p>
                  <p className="text-neutral-500">{ev.timeSlot}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION: CONSULTANTS */}
      {section === 'consultants' && (
        <div className="bg-white border border-neutral-200 rounded-2xl p-5 space-y-3">
          <h3 className="font-display text-lg font-bold text-neutral-950">
            Invited Consultants (Read-Only Access)
          </h3>
          <div className="divide-y divide-neutral-100">
            {consultants.map((c) => (
              <div key={c.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3">
                  <Users className="w-4 h-4 text-[#FF0000]" />
                  <div>
                    <p className="font-semibold text-neutral-950 text-sm">{c.name}</p>
                    <p className="text-neutral-500">
                      {c.specialty} · <span className="font-mono-num">{c.phone}</span>
                    </p>
                  </div>
                </div>
                <span className="font-mono-num text-neutral-700 font-semibold">
                  {c.invitedProjectIds.length} site(s)
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
