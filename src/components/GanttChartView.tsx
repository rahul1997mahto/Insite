import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  FileDown,
  Image as ImageIcon,
  Lock,
  MessageSquare,
  Plus,
  Share2,
  Trash2,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { GanttActivity, Project } from '../types/portal';
import {
  addDays,
  buildWhatsAppUrl,
  diffDays,
  formatDisplayDate,
  GANTT_TEMPLATES,
  getActivityDelayInfo,
} from '../utils/construction';
import { exportGanttPdf, exportGanttPng } from '../utils/exportUtils';
import { t } from '../utils/i18n';

type ZoomMode = 'day' | 'week' | 'month';

interface GanttChartViewProps {
  project: Project;
}

export const GanttChartView: React.FC<GanttChartViewProps> = ({ project }) => {
  const {
    user,
    language,
    todayISO,
    addGanttActivity,
    updateGanttActivity,
    deleteGanttActivity,
    applyGanttTemplate,
    addActivityComment,
    inviteConsultantToProject,
  } = usePortal();

  const isAdmin = user?.role === 'admin';
  const isConsultant = user?.role === 'consultant';

  const [zoom, setZoom] = useState<ZoomMode>('day');
  const [selectedActivityId, setSelectedActivityId] = useState<string | null>(
    project.activities[0]?.id ?? null
  );
  const [commentText, setCommentText] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<keyof typeof GANTT_TEMPLATES>('Waterproofing');
  const [exporting, setExporting] = useState(false);

  // Add Activity Form State
  const [newName, setNewName] = useState('');
  const [newStart, setNewStart] = useState(todayISO);
  const [newDuration, setNewDuration] = useState(3);
  const [newDependency, setNewDependency] = useState('');
  const [newCrew, setNewCrew] = useState('Ramesh Civil Crew');
  const [newProgress, setNewProgress] = useState(0);

  // Share with Consultant Form State
  const [consName, setConsName] = useState('Ar. Sneha Kulkarni');
  const [consPhone, setConsPhone] = useState('9820445566');
  const [consSpecialty, setConsSpecialty] = useState('Structural & Waterproofing');
  const [generatedLink, setGeneratedLink] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  const activities = project.activities;

  const { timelineStart, totalDays } = useMemo(() => {
    if (!activities.length) {
      return { timelineStart: addDays(todayISO, -3), totalDays: 14 };
    }
    const allStarts = activities.map((a) => a.startDate);
    const allEnds = activities.map((a) => a.endDate);
    const minStart = allStarts.reduce((min, d) => (d < min ? d : min), todayISO);
    const maxEnd = allEnds.reduce((max, d) => (d > max ? d : max), todayISO);
    const paddedStart = addDays(minStart, -1);
    const paddedEnd = addDays(maxEnd, 2);
    const span = diffDays(paddedStart, paddedEnd) + 1;
    return {
      timelineStart: paddedStart,
      totalDays: zoom === 'day' ? Math.max(17, span) : Math.max(28, span),
    };
  }, [activities, todayISO, zoom]);

  const colWidthPx = zoom === 'day' ? 56 : zoom === 'week' ? 24 : 12;
  const chartWidthPx = totalDays * colWidthPx;
  const todayOffsetDays = diffDays(timelineStart, todayISO);
  const todayLeftPx = todayOffsetDays * colWidthPx + colWidthPx / 2;

  const selectedActivity = activities.find((a) => a.id === selectedActivityId) || null;

  const dateHeaders = useMemo(() => {
    const step = zoom === 'day' ? 1 : zoom === 'week' ? 7 : 15;
    const cols: Array<{ offset: number; label: string; isToday: boolean }> = [];
    for (let i = 0; i < totalDays; i += step) {
      const iso = addDays(timelineStart, i);
      const dt = new Date(`${iso}T00:00:00Z`);
      const label =
        zoom === 'day'
          ? dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'UTC' })
          : zoom === 'week'
          ? `Wk ${dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'UTC' })}`
          : dt.toLocaleDateString('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' });
      cols.push({ offset: i, label, isToday: iso === todayISO });
    }
    return cols;
  }, [timelineStart, totalDays, zoom, todayISO]);

  const handleAddActivity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    addGanttActivity(project.id, {
      name: newName,
      startDate: newStart,
      durationDays: newDuration,
      dependencyId: newDependency || undefined,
      assignedCrew: newCrew,
      progress: newProgress,
    });
    setNewName('');
    setNewProgress(0);
    setShowAddForm(false);
  };

  const handleInviteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!consName.trim() || !consPhone.trim()) return;
    const link = inviteConsultantToProject(project.id, consName, consPhone, consSpecialty);
    setGeneratedLink(link);
    setCopiedLink(false);
  };

  const handleCopyLink = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      setCopiedLink(true);
    } catch {
      setCopiedLink(false);
    }
  };

  const handleExportPdf = async () => {
    setExporting(true);
    try {
      await exportGanttPdf(project, activities, todayISO);
    } finally {
      setExporting(false);
    }
  };

  const handleExportPng = async () => {
    setExporting(true);
    try {
      await exportGanttPng(project, activities, todayISO);
    } finally {
      setExporting(false);
    }
  };

  const handlePostComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedActivity || !commentText.trim()) return;
    addActivityComment(project.id, selectedActivity.id, commentText);
    setCommentText('');
  };

  const defaultShareUrl = `${window.location.origin}/?share=${project.shareToken}`;

  return (
    <div className="space-y-5">
      {/* Consultant Read-Only Notice */}
      {isConsultant && (
        <div className="flex items-center gap-2.5 rounded-xl border border-neutral-300 bg-neutral-100 px-4 py-3 text-xs font-medium text-neutral-900">
          <Lock className="w-4 h-4 text-[#FF0000] shrink-0" />
          <span>{t(language, 'readOnlyConsultantNote')}</span>
        </div>
      )}

      {/* Toolbar: Zoom, Legend, Export, Admin Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-neutral-200 rounded-2xl p-4">
        <div className="space-y-1">
          <h3 className="font-display text-base sm:text-lg font-bold text-neutral-950">
            {t(language, 'ganttTitle')}
          </h3>
          <div className="flex flex-wrap items-center gap-4 text-xs text-neutral-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-2.5 rounded-sm bg-neutral-300 inline-block" />
              {t(language, 'plannedGrey')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-2.5 rounded-sm bg-[#FF0000] inline-block" />
              {t(language, 'actualRed')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-0.5 h-3 bg-black inline-block" />
              {t(language, 'todayLine')} ({formatDisplayDate(todayISO)})
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Zoom switcher */}
          <div className="inline-flex rounded-lg bg-neutral-100 p-0.5" role="group" aria-label="Gantt zoom level">
            {(['day', 'week', 'month'] as ZoomMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setZoom(mode)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap min-h-[36px] ${
                  zoom === mode ? 'bg-black text-white' : 'text-neutral-600 hover:text-neutral-950'
                }`}
              >
                {t(language, mode === 'day' ? 'zoomDay' : mode === 'week' ? 'zoomWeek' : 'zoomMonth')}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportPdf}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-300 bg-white text-xs font-semibold text-neutral-900 hover:bg-neutral-100 min-h-[40px] whitespace-nowrap"
          >
            <FileDown className="w-3.5 h-3.5 text-[#FF0000]" />
            <span>{t(language, 'exportPdf')}</span>
          </button>

          <button
            type="button"
            onClick={handleExportPng}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-300 bg-white text-xs font-semibold text-neutral-900 hover:bg-neutral-100 min-h-[40px] whitespace-nowrap"
          >
            <ImageIcon className="w-3.5 h-3.5 text-neutral-700" />
            <span>{t(language, 'exportPng')}</span>
          </button>

          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => setShowShareModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-900 bg-white text-xs font-semibold text-neutral-950 hover:bg-neutral-100 min-h-[40px] whitespace-nowrap"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>{t(language, 'shareConsultant')}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowAddForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#FF0000] text-xs font-semibold text-white hover:bg-red-700 min-h-[40px] whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t(language, 'addActivity')}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Admin Templates + Add Activity Form */}
      {isAdmin && (
        <div className="bg-white border border-neutral-200 rounded-2xl p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="gantt-template-select" className="text-xs font-semibold text-neutral-700">
                {t(language, 'applyTemplate')}:
              </label>
              <select
                id="gantt-template-select"
                value={selectedTemplate}
                onChange={(e) =>
                  setSelectedTemplate(e.target.value as keyof typeof GANTT_TEMPLATES)
                }
                className="px-3 py-1.5 rounded-lg border border-neutral-300 text-xs font-medium bg-white min-h-[38px]"
              >
                {Object.keys(GANTT_TEMPLATES).map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => applyGanttTemplate(project.id, selectedTemplate, todayISO)}
                className="px-3 py-1.5 rounded-lg bg-black text-white text-xs font-semibold hover:bg-neutral-800 min-h-[38px]"
              >
                Insert Template Steps
              </button>
            </div>
          </div>

          {showAddForm && (
            <form onSubmit={handleAddActivity} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 pt-3 border-t border-neutral-200">
              <div className="lg:col-span-2">
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Activity Name</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Brick-bat Coba Screed"
                  className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-xs min-h-[40px]"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Start Date</label>
                <input
                  type="date"
                  value={newStart}
                  onChange={(e) => setNewStart(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-xs font-mono-num min-h-[40px]"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Duration (Days)</label>
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={newDuration}
                  onChange={(e) => setNewDuration(Number(e.target.value) || 1)}
                  className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-xs font-mono-num min-h-[40px]"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Depends On</label>
                <select
                  value={newDependency}
                  onChange={(e) => setNewDependency(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-xs bg-white min-h-[40px]"
                >
                  <option value="">None</option>
                  {activities.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name.slice(0, 28)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Crew &amp; %</label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newCrew}
                    onChange={(e) => setNewCrew(e.target.value)}
                    placeholder="Crew"
                    className="w-full px-2.5 py-2 rounded-lg border border-neutral-300 text-xs min-h-[40px]"
                  />
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={newProgress}
                    onChange={(e) => setNewProgress(Number(e.target.value) || 0)}
                    className="w-16 px-2 py-2 rounded-lg border border-neutral-300 text-xs font-mono-num min-h-[40px]"
                    aria-label="Initial progress percent"
                  />
                </div>
              </div>
              <div className="lg:col-span-6 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="px-4 py-2 rounded-lg border border-neutral-300 text-xs font-semibold text-neutral-700 min-h-[40px]"
                >
                  {t(language, 'cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-black text-white text-xs font-semibold hover:bg-neutral-800 min-h-[40px]"
                >
                  {t(language, 'saveChanges')}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Horizontal-scrolling Gantt Grid */}
      <div className="bg-white border border-neutral-200 rounded-2xl overflow-hidden">
        {activities.length === 0 ? (
          <div className="p-8 text-center text-sm text-neutral-500">
            No activities added yet. {isAdmin ? 'Use a template above or add your first activity.' : ''}
          </div>
        ) : (
          <div className="overflow-x-auto" data-testid="gantt-scroll-container">
            <div className="min-w-[760px]" style={{ width: Math.max(760, 280 + chartWidthPx) }}>
              {/* Header Row */}
              <div className="flex border-b border-neutral-200 bg-neutral-50 text-xs font-semibold text-neutral-700">
                <div className="w-60 sm:w-72 shrink-0 px-4 py-3 border-r border-neutral-200 sticky left-0 z-20 bg-neutral-50">
                  Activity / Crew
                </div>
                <div className="relative shrink-0 h-11" style={{ width: chartWidthPx }}>
                  {dateHeaders.map((col) => (
                    <div
                      key={col.offset}
                      style={{ left: col.offset * colWidthPx, width: zoom === 'day' ? colWidthPx : undefined }}
                      className={`absolute top-0 bottom-0 px-1 flex items-center justify-center border-l border-neutral-200 font-mono-num text-[10px] whitespace-nowrap ${
                        col.isToday ? 'text-[#FF0000] font-bold bg-red-50/70' : 'text-neutral-500'
                      }`}
                    >
                      {col.label}
                    </div>
                  ))}
                </div>
              </div>

              {/* Activity Rows */}
              <div className="relative divide-y divide-neutral-100">
                {activities.map((act: GanttActivity, index: number) => {
                  const delay = getActivityDelayInfo(act, todayISO);
                  const startOffset = Math.max(0, diffDays(timelineStart, act.startDate));
                  const barLeft = startOffset * colWidthPx;
                  const barWidth = Math.max(24, act.durationDays * colWidthPx);
                  const isSelected = selectedActivityId === act.id;
                  const delayUnit =
                    language === 'en'
                      ? delay.delayedDays === 1
                        ? 'day delayed'
                        : 'days delayed'
                      : t(language, 'delayedBadge');

                  return (
                    <div
                      key={act.id}
                      className={`flex items-stretch transition-colors ${
                        delay.isDelayed
                          ? 'bg-red-50/40'
                          : isSelected
                          ? 'bg-neutral-50'
                          : 'bg-white hover:bg-neutral-50/70'
                      }`}
                    >
                      {/* Sticky Left Column */}
                      <div className="w-60 sm:w-72 shrink-0 px-3 sm:px-4 py-3 border-r border-neutral-200 sticky left-0 z-10 bg-inherit flex flex-col justify-between gap-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedActivityId(act.id)}
                            className="text-left group flex-1 min-w-0"
                          >
                            <p className="text-xs sm:text-sm font-semibold text-neutral-950 group-hover:text-[#FF0000] truncate">
                              {index + 1}. {act.name}
                            </p>
                            <p className="text-[11px] text-neutral-500 truncate mt-0.5">
                              {act.assignedCrew} · {act.durationDays}d
                            </p>
                          </button>

                          <button
                            type="button"
                            onClick={() => setSelectedActivityId(act.id)}
                            className="inline-flex items-center gap-1 text-[11px] font-mono-num text-neutral-500 hover:text-black shrink-0 px-1.5 py-1 rounded"
                            aria-label={`View comments for ${act.name}`}
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>{act.comments.length}</span>
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          {delay.isDelayed ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#FF0000]">
                              <AlertTriangle className="w-3 h-3 shrink-0" />
                              <span>
                                {delay.delayedDays} {delayUnit}
                              </span>
                            </span>
                          ) : (
                            <span className="text-[11px] font-mono-num text-neutral-500">
                              {act.startDate.slice(5)} → {act.endDate.slice(5)}
                            </span>
                          )}

                          {isAdmin && (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="range"
                                min={0}
                                max={100}
                                step={5}
                                value={act.progress}
                                onChange={(e) =>
                                  updateGanttActivity(project.id, act.id, {
                                    progress: Number(e.target.value),
                                  })
                                }
                                aria-label={`Progress percentage for ${act.name}`}
                                className="w-16 accent-[#FF0000] cursor-pointer"
                              />
                              <button
                                type="button"
                                onClick={() => deleteGanttActivity(project.id, act.id)}
                                className="p-1 text-neutral-400 hover:text-[#FF0000]"
                                aria-label={`Delete ${act.name}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Timeline Bar Canvas */}
                      <div
                        className="relative shrink-0 min-h-[64px] flex items-center cursor-pointer"
                        style={{ width: chartWidthPx }}
                        onClick={() => setSelectedActivityId(act.id)}
                      >
                        {/* Vertical Today Marker aligned cleanly with Today column */}
                        {todayOffsetDays >= 0 && todayOffsetDays <= totalDays && (
                          <div
                            style={{ left: todayLeftPx }}
                            className="pointer-events-none absolute top-0 bottom-0 border-l-2 border-dashed border-black/75"
                            aria-hidden="true"
                          />
                        )}

                        <div
                          style={{ left: barLeft, width: barWidth }}
                          className={`relative h-7 rounded-md bg-neutral-300 overflow-hidden ${
                            delay.isDelayed ? 'ring-1 ring-[#FF0000]' : ''
                          }`}
                          title={`${act.name}: ${act.progress}%`}
                        >
                          <div
                            style={{ width: `${act.progress}%` }}
                            className="h-full bg-[#FF0000] transition-[width] duration-200"
                          />
                          <span className="absolute inset-0 flex items-center justify-end pr-2 text-[10px] font-mono-num font-bold text-neutral-950 mix-blend-normal">
                            {act.progress}%
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Selected Activity Details & Consultant/Client Comments */}
      {selectedActivity && (
        <div className="bg-white border border-neutral-200 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 pb-3">
            <div>
              <h4 className="font-display text-sm sm:text-base font-bold text-neutral-950">
                {selectedActivity.name} — {t(language, 'activityComments')}
              </h4>
              <p className="text-xs text-neutral-500 mt-0.5 font-mono-num">
                {formatDisplayDate(selectedActivity.startDate)} →{' '}
                {formatDisplayDate(selectedActivity.endDate)} · {selectedActivity.assignedCrew} ·{' '}
                {selectedActivity.progress}%
              </p>
            </div>
          </div>

          <div className="space-y-2.5 max-h-60 overflow-y-auto">
            {selectedActivity.comments.length === 0 ? (
              <p className="text-xs text-neutral-500">No inspection comments on this activity yet.</p>
            ) : (
              selectedActivity.comments.map((c) => (
                <div key={c.id} className="rounded-xl bg-neutral-50 border border-neutral-200 px-3.5 py-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-neutral-950">
                      {c.authorName}{' '}
                      <span className="text-neutral-500 font-normal">({c.authorRole})</span>
                    </span>
                    <span className="font-mono-num text-[11px] text-neutral-400">
                      {formatDisplayDate(c.createdAt)}
                    </span>
                  </div>
                  <p className="text-sm text-neutral-800 mt-1">{c.text}</p>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handlePostComment} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder={t(language, 'addCommentPlaceholder')}
              aria-label={t(language, 'addCommentPlaceholder')}
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-black min-h-[44px]"
            />
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-black text-white text-xs sm:text-sm font-semibold hover:bg-neutral-800 min-h-[44px] whitespace-nowrap"
            >
              {t(language, 'postComment')}
            </button>
          </form>
        </div>
      )}

      {/* Share with Consultant Modal */}
      {showShareModal && isAdmin && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-consultant-title"
        >
          <div className="w-full max-w-md bg-white rounded-2xl border border-neutral-200 p-6 space-y-4">
            <h3 id="share-consultant-title" className="font-display text-lg font-bold text-neutral-950">
              {t(language, 'shareConsultant')}
            </h3>
            <p className="text-xs text-neutral-600">
              Invited consultants receive read-only access to the live bar chart, updates, and drawings, and can post inspection comments.
            </p>

            <form onSubmit={handleInviteSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-800 mb-1">Consultant Name</label>
                <input
                  type="text"
                  value={consName}
                  onChange={(e) => setConsName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm min-h-[42px]"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-800 mb-1">Mobile Number</label>
                <input
                  type="tel"
                  value={consPhone}
                  onChange={(e) => setConsPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm font-mono-num min-h-[42px]"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-800 mb-1">Specialty</label>
                <input
                  type="text"
                  value={consSpecialty}
                  onChange={(e) => setConsSpecialty(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm min-h-[42px]"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#FF0000] text-white text-sm font-semibold hover:bg-red-700 min-h-[44px]"
              >
                Invite &amp; Generate Read-Only Link
              </button>
            </form>

            <div className="rounded-xl bg-neutral-100 p-3 space-y-2">
              <p className="text-[11px] font-semibold text-neutral-600">Secure Read-Only Consultant Link</p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={generatedLink || defaultShareUrl}
                  aria-label="Consultant read-only link"
                  className="flex-1 bg-white border border-neutral-300 rounded-lg px-2.5 py-1.5 text-xs font-mono-num text-neutral-800"
                />
                <button
                  type="button"
                  onClick={() => handleCopyLink(generatedLink || defaultShareUrl)}
                  className="p-2 rounded-lg bg-black text-white min-h-[36px] min-w-[36px] flex items-center justify-center"
                  aria-label="Copy consultant link"
                >
                  {copiedLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
              <a
                href={buildWhatsAppUrl(
                  consPhone,
                  `Hi ${consName}, Rahul Mahto (InSite Build) shared live read-only Gantt chart access for ${project.title}: ${
                    generatedLink || defaultShareUrl
                  }`
                )}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-900 hover:text-[#FF0000]"
              >
                Send Invite via WhatsApp →
              </a>
            </div>

            <button
              type="button"
              onClick={() => setShowShareModal(false)}
              className="w-full py-2.5 rounded-xl border border-neutral-300 text-sm font-semibold text-neutral-800 hover:bg-neutral-100 min-h-[44px]"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
