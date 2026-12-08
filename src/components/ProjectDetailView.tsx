import React, { useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Camera,
  CheckCircle2,
  ExternalLink,
  FileDown,
  FileText,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Star,
  Upload,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import {
  EstimateVersion,
  INSITE_COMPANY,
  Project,
  ProjectStatus,
  TicketCategory,
  TicketStatus,
} from '../types/portal';
import {
  buildWhatsAppUrl,
  formatDisplayDate,
  formatINR,
  getActivityDelayInfo,
} from '../utils/construction';
import { exportEstimatePdf, exportReceiptPdf } from '../utils/exportUtils';
import { t, translateProjectStatus } from '../utils/i18n';
import { GanttChartView } from './GanttChartView';

type DetailTab =
  | 'overview'
  | 'gantt'
  | 'updates'
  | 'gallery'
  | 'schedule'
  | 'estimates'
  | 'payments'
  | 'tickets'
  | 'docs'
  | 'warranty';

interface ProjectDetailViewProps {
  project: Project;
  initialTab?: DetailTab;
  onBack: () => void;
}

export const ProjectDetailView: React.FC<ProjectDetailViewProps> = ({
  project,
  initialTab = 'overview',
  onBack,
}) => {
  const {
    user,
    language,
    todayISO,
    updateProjectStatus,
    addSiteUpdate,
    addScheduleEvent,
    addProjectDocument,
    respondToEstimate,
    uploadPaymentScreenshot,
    markPaymentPaid,
    createTicket,
    replyToTicket,
    updateTicketStatus,
    submitProjectReview,
    claimProjectWarranty,
  } = usePortal();

  const isAdmin = user?.role === 'admin';
  const isConsultant = user?.role === 'consultant';
  const isClient = user?.role === 'client';

  const [activeTab, setActiveTab] = useState<DetailTab>(initialTab);

  // Site Update Form (Admin)
  const [updTitle, setUpdTitle] = useState('');
  const [updNotes, setUpdNotes] = useState('');
  const [updCategory, setUpdCategory] = useState<'progress' | 'before' | 'after'>('progress');
  const [updPhoto, setUpdPhoto] = useState('');

  // Schedule Event Form (Admin)
  const [schTitle, setSchTitle] = useState('');
  const [schType, setSchType] = useState<'Site Visit' | 'Work Day' | 'Inspection' | 'Handover'>('Work Day');
  const [schDate, setSchDate] = useState(todayISO);
  const [schSlot, setSchSlot] = useState('10:00 AM – 01:00 PM');
  const [schWorkers, setSchWorkers] = useState('Waterproofing Team A');

  // Estimate Revision Comment
  const [selectedEstimateId, setSelectedEstimateId] = useState<string>(
    project.estimates[project.estimates.length - 1]?.id || ''
  );
  const [revisionComment, setRevisionComment] = useState('');

  // Ticket Form & Reply
  const [tktCat, setTktCat] = useState<TicketCategory>('Extra Work');
  const [tktSubject, setTktSubject] = useState('');
  const [tktDesc, setTktDesc] = useState('');
  const [replyTexts, setReplyTexts] = useState<Record<string, string>>({});

  // Document Preview / Upload
  const [previewDocName, setPreviewDocName] = useState<string | null>(null);
  const [docTitle, setDocTitle] = useState('');
  const [docType, setDocType] = useState<'Drawing (PDF/DWG)' | 'Agreement' | 'Invoice' | 'Receipt'>('Drawing (PDF/DWG)');
  const [docFileName, setDocFileName] = useState('');

  // Review & Warranty Claim
  const [rating, setRating] = useState(project.review?.rating || 5);
  const [reviewComment, setReviewComment] = useState(project.review?.comment || '');
  const [reviewPhoto, setReviewPhoto] = useState(project.review?.photoUrl || '');
  const [claimReason, setClaimReason] = useState('');
  const [showClaimForm, setShowClaimForm] = useState(false);

  const delayedCount = project.activities.filter(
    (a) => getActivityDelayInfo(a, todayISO).isDelayed
  ).length;

  const activeEstimate: EstimateVersion | undefined =
    project.estimates.find((e) => e.id === selectedEstimateId) ||
    project.estimates[project.estimates.length - 1];

  const paidTotal = project.payments
    .filter((p) => p.status === 'Paid')
    .reduce((s, p) => s + p.amount, 0);
  const pendingTotal = project.payments
    .filter((p) => p.status !== 'Paid')
    .reduce((s, p) => s + p.amount, 0);

  const handleFileToDataUrl = (
    file: File | undefined,
    cb: (dataUrl: string, fileName: string) => void
  ) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        cb(reader.result, file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const tabs: Array<{ id: DetailTab; label: string }> = [
    { id: 'overview', label: t(language, 'tabOverview') },
    { id: 'gantt', label: t(language, 'tabGantt') },
    { id: 'updates', label: t(language, 'tabUpdates') },
    { id: 'gallery', label: t(language, 'tabGallery') },
    { id: 'schedule', label: t(language, 'tabSchedule') },
    { id: 'estimates', label: t(language, 'tabEstimates') },
    { id: 'payments', label: t(language, 'tabPayments') },
    { id: 'tickets', label: t(language, 'tabTickets') },
    { id: 'docs', label: t(language, 'tabDocs') },
    { id: 'warranty', label: t(language, 'tabWarranty') },
  ];

  const beforePhotos = project.updates.filter((u) => u.category === 'before' && u.photoUrl);
  const afterPhotos = project.updates.filter(
    (u) => (u.category === 'after' || u.category === 'progress') && u.photoUrl
  );

  return (
    <div className="space-y-5">
      {/* Top Project Header Card */}
      <div className="bg-white border border-neutral-200 rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-700 hover:text-black min-h-[40px]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t(language, 'backToList')}</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={buildWhatsAppUrl(
                INSITE_COMPANY.whatsappNumber,
                `Hi Rahul, regarding ${project.title} (${project.clientName}):`
              )}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-black text-white text-xs font-semibold hover:bg-neutral-800 min-h-[40px]"
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#FF0000]" />
              <span>{t(language, 'whatsappBtn')}</span>
            </a>
            <a
              href={`tel:+91${INSITE_COMPANY.phone}`}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-300 bg-white text-xs font-semibold text-neutral-900 hover:bg-neutral-100 min-h-[40px]"
            >
              <Phone className="w-3.5 h-3.5 text-[#FF0000]" />
              <span>{t(language, 'callBtn')}</span>
            </a>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
              <span>{project.serviceTypes.join(' · ')}</span>
              <span aria-hidden="true">/</span>
              <span className="font-semibold text-neutral-950">
                {translateProjectStatus(language, project.status)}
              </span>
              {delayedCount > 0 && (
                <>
                  <span aria-hidden="true">/</span>
                  <span className="font-semibold text-[#FF0000]">
                    {delayedCount} {t(language, 'delayedBadge')}
                  </span>
                </>
              )}
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-neutral-950">
              {project.title}
            </h2>
            <p className="text-xs sm:text-sm text-neutral-600 flex flex-wrap items-center gap-2">
              <MapPin className="w-3.5 h-3.5 text-[#FF0000] shrink-0" />
              <span>{project.address}</span>
              {project.mapsPinUrl && (
                <a
                  href={project.mapsPinUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-black underline hover:text-[#FF0000]"
                >
                  <span>Map Pin</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </p>
          </div>

          <div className="w-full lg:w-72 space-y-2">
            {isAdmin && (
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="project-status-select" className="text-xs font-semibold text-neutral-600">
                  Status:
                </label>
                <select
                  id="project-status-select"
                  value={project.status}
                  onChange={(e) => updateProjectStatus(project.id, e.target.value as ProjectStatus)}
                  className="px-2.5 py-1.5 rounded-lg border border-neutral-300 text-xs font-semibold bg-white min-h-[36px]"
                >
                  {(
                    [
                      'Enquiry',
                      'Site Visit Scheduled',
                      'Estimate Sent',
                      'Approved',
                      'Work in Progress',
                      'Completed',
                      'Under Warranty',
                    ] as ProjectStatus[]
                  ).map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-neutral-600">{t(language, 'overallProgress')}</span>
                <span className="font-mono-num font-bold text-neutral-950">
                  {project.overallProgress}%
                </span>
              </div>
              <div className="h-2.5 w-full bg-neutral-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#FF0000] transition-[width] duration-300"
                  style={{ width: `${project.overallProgress}%` }}
                />
              </div>
              <p className="text-[11px] text-neutral-500 font-mono-num">
                {t(language, 'expectedCompletion')}: {formatDisplayDate(project.expectedCompletionDate)}
              </p>
            </div>
          </div>
        </div>

        {/* Horizontal Tab Bar */}
        <nav
          aria-label="Project sections"
          className="flex items-center gap-1.5 overflow-x-auto pt-2 border-t border-neutral-100 pb-1"
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 min-h-[40px] transition-colors ${
                activeTab === tab.id
                  ? 'bg-black text-white'
                  : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* TAB 1: OVERVIEW & WORK STAGES */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 bg-white border border-neutral-200 rounded-2xl p-5 space-y-4">
            <h3 className="font-display text-base sm:text-lg font-bold text-neutral-950">
              {t(language, 'stagesTimeline')}
            </h3>
            <div className="divide-y divide-neutral-100">
              {project.stages.map((stage, idx) => (
                <div key={stage.id} className="py-3.5 first:pt-0 last:pb-0 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-6 h-6 rounded-full bg-neutral-900 text-white text-xs font-mono-num font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span className="text-sm font-semibold text-neutral-950 truncate">
                        {stage.name}
                      </span>
                    </div>
                    <span className="font-mono-num text-xs font-bold text-neutral-900 shrink-0">
                      {stage.progress}% · {stage.status}
                    </span>
                  </div>
                  <div className="h-2 bg-neutral-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#FF0000]"
                      style={{ width: `${stage.progress}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white border border-neutral-200 rounded-2xl p-5 space-y-3">
              <h4 className="font-display text-sm font-bold text-neutral-950">Quick Snapshot</h4>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1.5 border-b border-neutral-100">
                  <span className="text-neutral-500">Client</span>
                  <span className="font-semibold text-neutral-950">{project.clientName}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-neutral-100">
                  <span className="text-neutral-500">Start Date</span>
                  <span className="font-mono-num font-semibold">{formatDisplayDate(project.startDate)}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-neutral-100">
                  <span className="text-neutral-500">Paid / Pending</span>
                  <span className="font-mono-num font-semibold">
                    {formatINR(paidTotal)} / {formatINR(pendingTotal)}
                  </span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-neutral-500">Open Tickets</span>
                  <span className="font-mono-num font-semibold">
                    {project.tickets.filter((tk) => tk.status !== 'Resolved').length}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('gantt')}
                className="w-full py-2.5 rounded-xl bg-[#FF0000] text-white text-xs font-semibold hover:bg-red-700 min-h-[44px]"
              >
                Open Live Bar Chart →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: GANTT CHART */}
      {activeTab === 'gantt' && <GanttChartView project={project} />}

      {/* TAB 3: SITE UPDATES */}
      {activeTab === 'updates' && (
        <div className="space-y-5">
          {isAdmin && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!updTitle.trim() || !updNotes.trim()) return;
                addSiteUpdate(project.id, {
                  title: updTitle,
                  notes: updNotes,
                  photoUrl: updPhoto || undefined,
                  category: updCategory,
                });
                setUpdTitle('');
                setUpdNotes('');
                setUpdPhoto('');
              }}
              className="bg-white border border-neutral-200 rounded-2xl p-5 space-y-3"
            >
              <h3 className="font-display text-base font-bold text-neutral-950">
                {t(language, 'postSiteUpdate')}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={updTitle}
                  onChange={(e) => setUpdTitle(e.target.value)}
                  placeholder="Update title (e.g. Second coat cured)"
                  className="sm:col-span-2 px-3 py-2 rounded-xl border border-neutral-300 text-sm min-h-[44px]"
                  required
                />
                <select
                  value={updCategory}
                  onChange={(e) => setUpdCategory(e.target.value as 'progress' | 'before' | 'after')}
                  className="px-3 py-2 rounded-xl border border-neutral-300 text-sm bg-white min-h-[44px]"
                >
                  <option value="progress">Progress Update</option>
                  <option value="before">Before Work Photo</option>
                  <option value="after">After Work Photo</option>
                </select>
              </div>
              <textarea
                rows={2}
                value={updNotes}
                onChange={(e) => setUpdNotes(e.target.value)}
                placeholder="Write site notes, material batch, or crew details..."
                className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm"
                required
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-neutral-300 bg-neutral-50 text-xs font-semibold text-neutral-800 cursor-pointer hover:bg-neutral-100 min-h-[44px]">
                  <Camera className="w-4 h-4 text-[#FF0000]" />
                  <span>{updPhoto ? 'Photo attached ✓' : 'Capture / Upload Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) =>
                      handleFileToDataUrl(e.target.files?.[0], (url) => setUpdPhoto(url))
                    }
                  />
                </label>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#FF0000] text-white text-xs sm:text-sm font-semibold hover:bg-red-700 min-h-[44px]"
                >
                  Post Update
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {project.updates.map((upd) => (
              <article
                key={upd.id}
                className="bg-white border border-neutral-200 rounded-2xl overflow-hidden flex flex-col"
              >
                {upd.photoUrl && (
                  <img
                    src={upd.photoUrl}
                    alt={upd.title}
                    className="w-full h-52 object-cover bg-neutral-100"
                    referrerPolicy="no-referrer"
                  />
                )}
                <div className="p-4 space-y-1.5 flex-1">
                  <div className="flex items-center justify-between gap-2 text-xs text-neutral-500">
                    <span className="font-semibold text-neutral-900 capitalize">{upd.category}</span>
                    <span className="font-mono-num">{formatDisplayDate(upd.createdAt)}</span>
                  </div>
                  <h4 className="font-display text-base font-bold text-neutral-950">{upd.title}</h4>
                  <p className="text-sm text-neutral-600 leading-relaxed">{upd.notes}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: BEFORE / AFTER GALLERY */}
      {activeTab === 'gallery' && (
        <div className="bg-white border border-neutral-200 rounded-2xl p-5 space-y-5">
          <h3 className="font-display text-lg font-bold text-neutral-950">
            Before / After Site Gallery
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <p className="text-xs font-semibold text-neutral-500">BEFORE WORK</p>
              {beforePhotos.length === 0 ? (
                <p className="text-sm text-neutral-500">No before-work photos uploaded yet.</p>
              ) : (
                beforePhotos.map((u) => (
                  <div key={u.id} className="rounded-xl overflow-hidden border border-neutral-200">
                    <img
                      src={u.photoUrl}
                      alt={u.title}
                      className="w-full h-60 object-cover"
                      referrerPolicy="no-referrer"
                    />
                    <div className="p-3 bg-neutral-50 text-xs font-medium text-neutral-800">
                      {u.title} · {formatDisplayDate(u.createdAt)}
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="space-y-3">
              <p className="text-xs font-semibold text-[#FF0000]">PROGRESS / AFTER WORK</p>
              {afterPhotos.length === 0 ? (
                <p className="text-sm text-neutral-500">No after-work photos uploaded yet.</p>
              ) : (
                afterPhotos.map((u) => (
                  <div key={u.id} className="rounded-xl overflow-hidden border border-neutral-200">
                    <img
                      src={u.photoUrl}
                      alt={u.title}
                      className="w-full h-60 object-cover"
                      referrerPolicy="no-referrer"
                    />
                    <div className="p-3 bg-neutral-50 text-xs font-medium text-neutral-800">
                      {u.title} · {formatDisplayDate(u.createdAt)}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: SCHEDULE CALENDAR */}
      {activeTab === 'schedule' && (
        <div className="bg-white border border-neutral-200 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-neutral-950">
                Site Schedule Calendar
              </h3>
              <p className="text-xs text-neutral-500 font-mono-num">
                Expected Completion: {formatDisplayDate(project.expectedCompletionDate)}
              </p>
            </div>
          </div>

          {isAdmin && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!schTitle.trim()) return;
                addScheduleEvent(project.id, {
                  title: schTitle,
                  eventType: schType,
                  date: schDate,
                  timeSlot: schSlot,
                  assignedWorkers: schWorkers,
                });
                setSchTitle('');
              }}
              className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 p-3.5 rounded-xl bg-neutral-50 border border-neutral-200"
            >
              <input
                type="text"
                value={schTitle}
                onChange={(e) => setSchTitle(e.target.value)}
                placeholder="Visit or work milestone"
                className="sm:col-span-2 px-3 py-2 rounded-lg border border-neutral-300 text-xs bg-white min-h-[40px]"
                required
              />
              <input
                type="date"
                value={schDate}
                onChange={(e) => setSchDate(e.target.value)}
                className="px-3 py-2 rounded-lg border border-neutral-300 text-xs font-mono-num bg-white min-h-[40px]"
              />
              <input
                type="text"
                value={schWorkers}
                onChange={(e) => setSchWorkers(e.target.value)}
                placeholder="Assigned crew"
                className="px-3 py-2 rounded-lg border border-neutral-300 text-xs bg-white min-h-[40px]"
              />
              <button
                type="submit"
                className="px-3 py-2 rounded-lg bg-black text-white text-xs font-semibold hover:bg-neutral-800 min-h-[40px]"
              >
                + Schedule
              </button>
              <div className="sm:col-span-5 flex flex-wrap gap-2">
                <select
                  value={schType}
                  onChange={(e) =>
                    setSchType(e.target.value as 'Site Visit' | 'Work Day' | 'Inspection' | 'Handover')
                  }
                  className="px-3 py-1.5 rounded-lg border border-neutral-300 text-xs bg-white"
                >
                  <option value="Work Day">Work Day</option>
                  <option value="Site Visit">Site Visit</option>
                  <option value="Inspection">Inspection</option>
                  <option value="Handover">Handover</option>
                </select>
                <input
                  type="text"
                  value={schSlot}
                  onChange={(e) => setSchSlot(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-neutral-300 text-xs bg-white"
                  placeholder="Time slot"
                />
              </div>
            </form>
          )}

          <div className="divide-y divide-neutral-100">
            {project.scheduleEvents.map((ev) => (
              <div
                key={ev.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="flex items-start gap-3">
                  <Calendar className="w-4 h-4 text-[#FF0000] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-neutral-950">{ev.title}</p>
                    <p className="text-xs text-neutral-500">
                      {ev.eventType} · {ev.assignedWorkers}
                    </p>
                  </div>
                </div>
                <div className="text-left sm:text-right font-mono-num text-xs">
                  <p className="font-semibold text-neutral-900">{formatDisplayDate(ev.date)}</p>
                  <p className="text-neutral-500">{ev.timeSlot}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 6: ESTIMATES & BOQ */}
      {activeTab === 'estimates' && (
        <div className="space-y-4">
          {project.estimates.length === 0 ? (
            <div className="bg-white border border-neutral-200 rounded-2xl p-8 text-center text-sm text-neutral-500">
              No formal BOQ estimate has been generated for this project yet.
            </div>
          ) : (
            activeEstimate && (
              <>
                <div className="bg-white border border-neutral-200 rounded-2xl p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-neutral-500">
                        <span className="font-mono-num font-bold text-neutral-950">
                          v{activeEstimate.version}
                        </span>
                        <span>·</span>
                        <span className="font-semibold text-neutral-900">{activeEstimate.status}</span>
                        <span>·</span>
                        <span className="font-mono-num">{formatDisplayDate(activeEstimate.updatedAt)}</span>
                      </div>
                      <h3 className="font-display text-lg font-bold text-neutral-950 mt-0.5">
                        Bill of Quantities (BOQ)
                      </h3>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={activeEstimate.id}
                        onChange={(e) => setSelectedEstimateId(e.target.value)}
                        aria-label="Select estimate version"
                        className="px-3 py-2 rounded-lg border border-neutral-300 text-xs font-semibold bg-white min-h-[40px]"
                      >
                        {project.estimates.map((e) => (
                          <option key={e.id} value={e.id}>
                            v{e.version} — {e.status} ({formatINR(e.grandTotal)})
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => exportEstimatePdf(project, activeEstimate)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-black text-white text-xs font-semibold hover:bg-neutral-800 min-h-[40px]"
                      >
                        <FileDown className="w-3.5 h-3.5 text-[#FF0000]" />
                        <span>{t(language, 'downloadEstimatePdf')}</span>
                      </button>
                    </div>
                  </div>

                  {/* BOQ Table */}
                  <div className="overflow-x-auto border border-neutral-200 rounded-xl">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead className="bg-neutral-50 text-neutral-600 text-xs">
                        <tr className="border-b border-neutral-200">
                          <th className="py-2.5 px-3 font-semibold">{t(language, 'boqItem')}</th>
                          <th className="py-2.5 px-3 font-semibold">{t(language, 'boqDescription')}</th>
                          <th className="py-2.5 px-3 font-semibold text-right">{t(language, 'boqQty')}</th>
                          <th className="py-2.5 px-3 font-semibold">{t(language, 'boqUnit')}</th>
                          <th className="py-2.5 px-3 font-semibold text-right">{t(language, 'boqRate')}</th>
                          <th className="py-2.5 px-3 font-semibold text-right">{t(language, 'boqAmount')}</th>
                          <th className="py-2.5 px-3 font-semibold text-right">{t(language, 'boqGst')}</th>
                          <th className="py-2.5 px-3 font-semibold text-right">{t(language, 'boqTotal')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {activeEstimate.items.map((item) => (
                          <tr key={item.id} className="hover:bg-neutral-50">
                            <td className="py-2.5 px-3 font-semibold text-neutral-950">{item.item}</td>
                            <td className="py-2.5 px-3 text-neutral-600 max-w-xs">{item.description}</td>
                            <td className="py-2.5 px-3 text-right font-mono-num">{item.qty}</td>
                            <td className="py-2.5 px-3 text-neutral-600">{item.unit}</td>
                            <td className="py-2.5 px-3 text-right font-mono-num">{formatINR(item.rate)}</td>
                            <td className="py-2.5 px-3 text-right font-mono-num">{formatINR(item.amount)}</td>
                            <td className="py-2.5 px-3 text-right font-mono-num">
                              {item.gstPercent}% ({formatINR(item.gstAmount)})
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono-num font-bold text-neutral-950">
                              {formatINR(item.total)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Totals Summary */}
                  <div className="flex flex-col items-end gap-1 text-sm pt-2">
                    <p className="text-neutral-600 font-mono-num">
                      Subtotal: <span className="font-semibold text-neutral-950">{formatINR(activeEstimate.subtotal)}</span>
                    </p>
                    <p className="text-neutral-600 font-mono-num">
                      GST Total: <span className="font-semibold text-neutral-950">{formatINR(activeEstimate.gstTotal)}</span>
                    </p>
                    <p className="text-base font-bold font-mono-num text-[#FF0000]">
                      Grand Total: {formatINR(activeEstimate.grandTotal)}
                    </p>
                  </div>

                  {/* Client Estimate Actions */}
                  {!isConsultant && (isClient || isAdmin) && activeEstimate.status !== 'Approved' && (
                    <div className="pt-4 border-t border-neutral-200 space-y-3">
                      <input
                        type="text"
                        value={revisionComment}
                        onChange={(e) => setRevisionComment(e.target.value)}
                        placeholder="Optional comment for revision or approval..."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm min-h-[44px]"
                      />
                      <div className="flex flex-wrap gap-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            respondToEstimate(project.id, activeEstimate.id, 'Approved', revisionComment)
                          }
                          className="px-4 py-2.5 rounded-xl bg-[#FF0000] text-white text-xs sm:text-sm font-semibold hover:bg-red-700 min-h-[44px]"
                        >
                          {t(language, 'approveEstimate')}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            respondToEstimate(
                              project.id,
                              activeEstimate.id,
                              'Revision Requested',
                              revisionComment || 'Revision requested by client'
                            )
                          }
                          className="px-4 py-2.5 rounded-xl bg-black text-white text-xs sm:text-sm font-semibold hover:bg-neutral-800 min-h-[44px]"
                        >
                          {t(language, 'requestRevision')}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            respondToEstimate(project.id, activeEstimate.id, 'Rejected', revisionComment)
                          }
                          className="px-4 py-2.5 rounded-xl border border-neutral-300 text-neutral-800 text-xs sm:text-sm font-semibold hover:bg-neutral-100 min-h-[44px]"
                        >
                          {t(language, 'rejectEstimate')}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Version History */}
                <div className="bg-white border border-neutral-200 rounded-2xl p-5 space-y-3">
                  <h4 className="font-display text-sm font-bold text-neutral-950">
                    {t(language, 'versionHistory')}
                  </h4>
                  <div className="divide-y divide-neutral-100">
                    {project.estimates.map((ver) => (
                      <div key={ver.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div>
                          <span className="font-mono-num font-bold text-neutral-950">v{ver.version}</span>
                          <span className="mx-2 text-neutral-300">·</span>
                          <span className="font-medium text-neutral-800">{ver.changeNote}</span>
                          {ver.clientComment && (
                            <p className="text-neutral-500 mt-0.5">Client note: “{ver.clientComment}”</p>
                          )}
                        </div>
                        <div className="font-mono-num text-right">
                          <span className="font-semibold text-neutral-950">{formatINR(ver.grandTotal)}</span>
                          <span className="ml-2 text-neutral-500">{ver.status}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )
          )}
        </div>
      )}

      {/* TAB 7: PAYMENTS */}
      {activeTab === 'payments' && (
        <div className="bg-white border border-neutral-200 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 pb-3">
            <h3 className="font-display text-lg font-bold text-neutral-950">
              Payment Milestone Schedule
            </h3>
            <div className="flex items-center gap-4 text-xs font-mono-num">
              <span>
                Paid: <strong className="text-neutral-950">{formatINR(paidTotal)}</strong>
              </span>
              <span>
                Pending: <strong className="text-[#FF0000]">{formatINR(pendingTotal)}</strong>
              </span>
            </div>
          </div>

          <div className="divide-y divide-neutral-100">
            {project.payments.map((pay) => (
              <div
                key={pay.id}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-neutral-950">{pay.title}</p>
                  <p className="text-xs text-neutral-500 font-mono-num">
                    {pay.stage} · Due {formatDisplayDate(pay.dueDate)} ·{' '}
                    <span className={pay.status === 'Paid' ? 'text-neutral-900 font-semibold' : 'text-[#FF0000] font-semibold'}>
                      {pay.status}
                    </span>
                  </p>
                  {pay.screenshotUrl && (
                    <img
                      src={pay.screenshotUrl}
                      alt="Payment screenshot"
                      className="w-24 h-16 object-cover rounded-lg border border-neutral-200 mt-1"
                    />
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-num text-base font-bold text-neutral-950 mr-2">
                    {formatINR(pay.amount)}
                  </span>

                  {pay.status !== 'Paid' && !isConsultant && (
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-300 bg-white text-xs font-semibold text-neutral-900 hover:bg-neutral-100 cursor-pointer min-h-[40px]">
                      <Upload className="w-3.5 h-3.5 text-[#FF0000]" />
                      <span>{t(language, 'uploadPaymentProof')}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleFileToDataUrl(e.target.files?.[0], (url) =>
                            uploadPaymentScreenshot(project.id, pay.id, url)
                          )
                        }
                      />
                    </label>
                  )}

                  {isAdmin && pay.status !== 'Paid' && (
                    <button
                      type="button"
                      onClick={() => markPaymentPaid(project.id, pay.id)}
                      className="px-3 py-2 rounded-lg bg-[#FF0000] text-white text-xs font-semibold hover:bg-red-700 min-h-[40px]"
                    >
                      Mark Paid
                    </button>
                  )}

                  {pay.status === 'Paid' && (
                    <button
                      type="button"
                      onClick={() => exportReceiptPdf(project, pay)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-black text-white text-xs font-semibold hover:bg-neutral-800 min-h-[40px]"
                    >
                      <FileDown className="w-3.5 h-3.5 text-[#FF0000]" />
                      <span>{t(language, 'downloadReceipt')}</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 8: TICKETS & COMPLAINTS */}
      {activeTab === 'tickets' && (
        <div className="space-y-5">
          {!isConsultant && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!tktSubject.trim() || !tktDesc.trim()) return;
                createTicket(project.id, {
                  category: tktCat,
                  subject: tktSubject,
                  description: tktDesc,
                });
                setTktSubject('');
                setTktDesc('');
              }}
              className="bg-white border border-neutral-200 rounded-2xl p-5 space-y-3"
            >
              <h3 className="font-display text-base font-bold text-neutral-950">
                {t(language, 'raiseTicket')}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={tktCat}
                  onChange={(e) => setTktCat(e.target.value as TicketCategory)}
                  className="px-3 py-2 rounded-xl border border-neutral-300 text-sm bg-white min-h-[44px]"
                >
                  <option value="Extra Work">Extra Work</option>
                  <option value="Change Request">Change Request</option>
                  <option value="Leakage After Work">Leakage After Work</option>
                  <option value="Delay Complaint">Delay Complaint</option>
                </select>
                <input
                  type="text"
                  value={tktSubject}
                  onChange={(e) => setTktSubject(e.target.value)}
                  placeholder="Subject"
                  className="sm:col-span-2 px-3 py-2 rounded-xl border border-neutral-300 text-sm min-h-[44px]"
                  required
                />
              </div>
              <textarea
                rows={2}
                value={tktDesc}
                onChange={(e) => setTktDesc(e.target.value)}
                placeholder="Describe your request or issue..."
                className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm"
                required
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[#FF0000] text-white text-xs sm:text-sm font-semibold hover:bg-red-700 min-h-[44px]"
              >
                Submit Ticket
              </button>
            </form>
          )}

          <div className="space-y-4">
            {project.tickets.length === 0 ? (
              <div className="bg-white border border-neutral-200 rounded-2xl p-8 text-center text-sm text-neutral-500">
                No requests or complaints raised for this site.
              </div>
            ) : (
              project.tickets.map((tkt) => (
                <div
                  key={tkt.id}
                  className="bg-white border border-neutral-200 rounded-2xl p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium text-neutral-500">
                        {tkt.category} · {formatDisplayDate(tkt.createdAt)}
                      </p>
                      <h4 className="font-display text-base font-bold text-neutral-950">
                        {tkt.subject}
                      </h4>
                    </div>

                    {isAdmin ? (
                      <select
                        value={tkt.status}
                        onChange={(e) =>
                          updateTicketStatus(project.id, tkt.id, e.target.value as TicketStatus)
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-neutral-300 text-xs font-semibold bg-white min-h-[36px]"
                      >
                        <option value="Open">Open</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Resolved">Resolved</option>
                      </select>
                    ) : (
                      <span className="text-xs font-bold text-neutral-900">{tkt.status}</span>
                    )}
                  </div>

                  <div className="space-y-2">
                    {tkt.messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`rounded-xl px-3.5 py-2.5 text-sm ${
                          msg.senderRole === 'admin'
                            ? 'bg-neutral-900 text-white ml-4'
                            : 'bg-neutral-100 text-neutral-900 mr-4'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px] opacity-75 mb-0.5">
                          <span>{msg.senderName}</span>
                          <span className="font-mono-num">{formatDisplayDate(msg.createdAt)}</span>
                        </div>
                        <p>{msg.text}</p>
                      </div>
                    ))}
                  </div>

                  {!isConsultant && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const text = replyTexts[tkt.id] || '';
                        if (!text.trim()) return;
                        replyToTicket(project.id, tkt.id, text);
                        setReplyTexts((prev) => ({ ...prev, [tkt.id]: '' }));
                      }}
                      className="flex gap-2"
                    >
                      <input
                        type="text"
                        value={replyTexts[tkt.id] || ''}
                        onChange={(e) =>
                          setReplyTexts((prev) => ({ ...prev, [tkt.id]: e.target.value }))
                        }
                        placeholder="Write a reply..."
                        className="flex-1 px-3 py-2 rounded-xl border border-neutral-300 text-sm min-h-[42px]"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-xl bg-black text-white text-xs font-semibold hover:bg-neutral-800 min-h-[42px]"
                      >
                        Reply
                      </button>
                    </form>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 9: DOCUMENTS */}
      {activeTab === 'docs' && (
        <div className="bg-white border border-neutral-200 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-lg font-bold text-neutral-950">
              Drawings, Agreements &amp; Invoices
            </h3>
          </div>

          {isAdmin && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!docTitle.trim()) return;
                addProjectDocument(project.id, {
                  title: docTitle,
                  docType,
                  fileName: docFileName || `${docTitle.replace(/\s+/g, '_')}.pdf`,
                  fileUrl: '#uploaded-doc',
                });
                setDocTitle('');
                setDocFileName('');
              }}
              className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 p-3.5 rounded-xl bg-neutral-50 border border-neutral-200"
            >
              <input
                type="text"
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                placeholder="Document title"
                className="sm:col-span-2 px-3 py-2 rounded-lg border border-neutral-300 text-xs bg-white min-h-[40px]"
                required
              />
              <select
                value={docType}
                onChange={(e) =>
                  setDocType(
                    e.target.value as 'Drawing (PDF/DWG)' | 'Agreement' | 'Invoice' | 'Receipt'
                  )
                }
                className="px-3 py-2 rounded-lg border border-neutral-300 text-xs bg-white min-h-[40px]"
              >
                <option value="Drawing (PDF/DWG)">Drawing (PDF/DWG)</option>
                <option value="Agreement">Agreement</option>
                <option value="Invoice">Invoice</option>
                <option value="Receipt">Receipt</option>
              </select>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-black text-white text-xs font-semibold min-h-[40px]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Document</span>
              </button>
            </form>
          )}

          <div className="divide-y divide-neutral-100">
            {project.documents.map((doc) => (
              <div
                key={doc.id}
                className="py-3.5 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <FileText className="w-4 h-4 text-[#FF0000] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-neutral-950">{doc.title}</p>
                    <p className="text-xs text-neutral-500 font-mono-num">
                      {doc.docType} · {doc.fileName} · {formatDisplayDate(doc.createdAt)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewDocName(`${doc.title} (${doc.fileName})`)}
                  className="px-3.5 py-2 rounded-lg border border-neutral-300 text-xs font-semibold text-neutral-900 hover:bg-neutral-100 min-h-[40px]"
                >
                  Preview Drawing / File
                </button>
              </div>
            ))}
          </div>

          {previewDocName && (
            <div className="rounded-xl border border-neutral-300 bg-neutral-950 text-white p-5 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold">{previewDocName}</p>
                <button
                  type="button"
                  onClick={() => setPreviewDocName(null)}
                  className="text-xs text-neutral-300 hover:text-white underline"
                >
                  Close Preview
                </button>
              </div>
              {/* Crisp inline SVG CAD schematic preview */}
              <svg viewBox="0 0 600 180" className="w-full h-44 bg-black border border-neutral-800 rounded-lg">
                <rect x="30" y="20" width="540" height="140" fill="none" stroke="#525252" strokeWidth="1.5" />
                <line x1="30" y1="90" x2="570" y2="90" stroke="#262626" strokeDasharray="4 4" />
                <line x1="300" y1="20" x2="300" y2="160" stroke="#262626" strokeDasharray="4 4" />
                <rect x="60" y="40" width="210" height="100" fill="none" stroke="#ffffff" strokeWidth="1.5" />
                <rect x="270" y="40" width="270" height="100" fill="none" stroke="#ffffff" strokeWidth="1.5" />
                <circle cx="520" cy="55" r="7" fill="#FF0000" />
                <text x="72" y="65" fill="#d4d4d4" fontSize="11" fontFamily="monospace">SLOPE 1:80 → DRAIN KHURRA</text>
                <text x="285" y="65" fill="#d4d4d4" fontSize="11" fontFamily="monospace">ELASTOMERIC PU + WATTA COVING</text>
                <text x="42" y="152" fill="#a3a3a3" fontSize="10" fontFamily="monospace">INSITE BUILD · AUTOCAD DRAFTING · SCALE 1:50</text>
              </svg>
            </div>
          )}
        </div>
      )}

      {/* TAB 10: WARRANTY & REVIEW */}
      {activeTab === 'warranty' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Warranty Card */}
          <div className="bg-white border border-neutral-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-neutral-950">
                {t(language, 'warrantyCardTitle')}
              </h3>
              <ShieldCheck className="w-5 h-5 text-[#FF0000]" />
            </div>

            {!project.warranty ? (
              <p className="text-sm text-neutral-500">
                Warranty certificate is issued upon final completion and ponding/QA handover for waterproofing &amp; painting projects.
              </p>
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl bg-black text-white p-5 space-y-3">
                  <div className="flex items-center justify-between text-xs text-neutral-400">
                    <span>Certificate No.</span>
                    <span className="font-mono-num text-white">{project.warranty.certificateNo}</span>
                  </div>
                  <p className="font-display text-lg font-bold">{project.warranty.serviceCategory}</p>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-neutral-800 text-xs">
                    <div>
                      <p className="text-neutral-400">Period</p>
                      <p className="font-mono-num font-bold mt-0.5">{project.warranty.warrantyYears} Years</p>
                    </div>
                    <div>
                      <p className="text-neutral-400">Issued</p>
                      <p className="font-mono-num font-bold mt-0.5">{formatDisplayDate(project.warranty.startDate)}</p>
                    </div>
                    <div>
                      <p className="text-neutral-400">Valid Until</p>
                      <p className="font-mono-num font-bold text-[#FF0000] mt-0.5">
                        {formatDisplayDate(project.warranty.expiryDate)}
                      </p>
                    </div>
                  </div>
                </div>

                {project.warranty.claimStatus === 'Claimed' ? (
                  <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-neutral-900 space-y-1">
                    <p className="font-bold text-[#FF0000] flex items-center gap-1.5">
                      <ShieldAlert className="w-4 h-4" />
                      Warranty Claim Submitted
                    </p>
                    <p>{project.warranty.claimReason}</p>
                  </div>
                ) : (
                  !isConsultant && (
                    <>
                      {!showClaimForm ? (
                        <button
                          type="button"
                          onClick={() => setShowClaimForm(true)}
                          className="w-full py-2.5 rounded-xl bg-[#FF0000] text-white text-sm font-semibold hover:bg-red-700 min-h-[44px]"
                        >
                          {t(language, 'claimWarranty')}
                        </button>
                      ) : (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (!claimReason.trim()) return;
                            claimProjectWarranty(project.id, claimReason);
                            setShowClaimForm(false);
                          }}
                          className="space-y-2.5"
                        >
                          <textarea
                            rows={2}
                            value={claimReason}
                            onChange={(e) => setClaimReason(e.target.value)}
                            placeholder="Describe the seepage or coating defect location..."
                            className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm"
                            required
                          />
                          <div className="flex gap-2">
                            <button
                              type="submit"
                              className="flex-1 py-2 rounded-xl bg-[#FF0000] text-white text-xs font-semibold min-h-[42px]"
                            >
                              Submit Warranty Claim
                            </button>
                            <button
                              type="button"
                              onClick={() => setShowClaimForm(false)}
                              className="px-4 py-2 rounded-xl border border-neutral-300 text-xs font-semibold min-h-[42px]"
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      )}
                    </>
                  )
                )}
              </div>
            )}
          </div>

          {/* Review & Rating */}
          <div className="bg-white border border-neutral-200 rounded-2xl p-5 space-y-4">
            <h3 className="font-display text-lg font-bold text-neutral-950">
              {t(language, 'reviewTitle')}
            </h3>

            {project.review ? (
              <div className="space-y-3">
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      className={`w-5 h-5 ${
                        n <= project.review!.rating
                          ? 'fill-[#FF0000] text-[#FF0000]'
                          : 'text-neutral-300'
                      }`}
                    />
                  ))}
                  <span className="ml-2 font-mono-num text-xs font-bold text-neutral-800">
                    {project.review.rating}/5 · {formatDisplayDate(project.review.submittedAt)}
                  </span>
                </div>
                <p className="text-sm text-neutral-700 leading-relaxed">“{project.review.comment}”</p>
                {project.review.photoUrl && (
                  <img
                    src={project.review.photoUrl}
                    alt="Client review site photo"
                    className="w-full h-44 object-cover rounded-xl border border-neutral-200"
                    referrerPolicy="no-referrer"
                  />
                )}
                <a
                  href={INSITE_COMPANY.googleReviewUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-black text-white text-xs font-semibold hover:bg-neutral-800 min-h-[42px]"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#FF0000]" />
                  <span>{t(language, 'shareOnGoogle')}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            ) : !isConsultant ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!reviewComment.trim()) return;
                  submitProjectReview(project.id, {
                    rating,
                    comment: reviewComment,
                    photoUrl: reviewPhoto || undefined,
                  });
                }}
                className="space-y-3"
              >
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRating(n)}
                      aria-label={`Rate ${n} stars`}
                      className="p-1"
                    >
                      <Star
                        className={`w-6 h-6 ${
                          n <= rating ? 'fill-[#FF0000] text-[#FF0000]' : 'text-neutral-300'
                        }`}
                      />
                    </button>
                  ))}
                </div>
                <textarea
                  rows={3}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Share your feedback on workmanship, cleanliness & timelines..."
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm"
                  required
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-neutral-300 text-xs font-semibold cursor-pointer min-h-[40px]">
                    <Camera className="w-4 h-4 text-[#FF0000]" />
                    <span>{reviewPhoto ? 'Photo added ✓' : 'Add Photo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) =>
                        handleFileToDataUrl(e.target.files?.[0], (url) => setReviewPhoto(url))
                      }
                    />
                  </label>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-[#FF0000] text-white text-xs font-semibold hover:bg-red-700 min-h-[42px]"
                  >
                    {t(language, 'submitReview')}
                  </button>
                </div>
              </form>
            ) : (
              <p className="text-sm text-neutral-500">Client review not submitted yet.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
