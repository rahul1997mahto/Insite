import type {
  BOQLineItem,
  GanttActivity,
  Project,
  RoomMeasurement,
  ServiceType,
} from '../types/portal';

const MS_PER_DAY = 86_400_000;

export function parseISODate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

export function formatISODate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(dateStr: string, days: number): string {
  const dt = parseISODate(dateStr);
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatISODate(dt);
}

export function diffDays(startStr: string, endStr: string): number {
  const start = parseISODate(startStr).getTime();
  const end = parseISODate(endStr).getTime();
  return Math.round((end - start) / MS_PER_DAY);
}

export function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return '—';
  const dt = parseISODate(dateStr);
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function clampProgress(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export interface ActivityDelayInfo {
  isDelayed: boolean;
  delayedDays: number;
  status: 'completed' | 'delayed' | 'on_track' | 'upcoming';
}

export function getActivityDelayInfo(
  activity: Pick<GanttActivity, 'startDate' | 'endDate' | 'durationDays' | 'progress'>,
  todayISO: string
): ActivityDelayInfo {
  const progress = clampProgress(activity.progress);
  if (progress >= 100) {
    return { isDelayed: false, delayedDays: 0, status: 'completed' };
  }
  if (todayISO > activity.endDate) {
    const overdue = Math.max(1, diffDays(activity.endDate, todayISO));
    return { isDelayed: true, delayedDays: overdue, status: 'delayed' };
  }
  if (todayISO >= activity.startDate) {
    const duration = Math.max(1, activity.durationDays);
    const elapsed = Math.min(duration, diffDays(activity.startDate, todayISO) + 1);
    const expectedPct = Math.min(100, Math.round((elapsed / duration) * 100));
    if (expectedPct - progress >= 25) {
      const lagDays = Math.max(1, Math.round(((expectedPct - progress) / 100) * duration));
      return { isDelayed: true, delayedDays: lagDays, status: 'delayed' };
    }
    return { isDelayed: false, delayedDays: 0, status: 'on_track' };
  }
  return { isDelayed: false, delayedDays: 0, status: 'upcoming' };
}

/**
 * Recalculates startDate and endDate for activities respecting Finish-to-Start dependencies.
 */
export function recalculateGanttDates(activities: GanttActivity[]): GanttActivity[] {
  const sorted = [...activities].sort((a, b) => a.order - b.order);
  const byId = new Map<string, GanttActivity>();

  return sorted.map((act) => {
    const duration = Math.max(1, Math.round(act.durationDays || 1));
    let startDate = act.startDate;
    if (act.dependencyId && byId.has(act.dependencyId)) {
      const dep = byId.get(act.dependencyId)!;
      const minStart = addDays(dep.endDate, 1);
      if (startDate < minStart) {
        startDate = minStart;
      }
    }
    const endDate = addDays(startDate, duration - 1);
    const updated: GanttActivity = {
      ...act,
      startDate,
      durationDays: duration,
      endDate,
      progress: clampProgress(act.progress),
    };
    byId.set(updated.id, updated);
    return updated;
  });
}

export function calculateProjectProgress(activities: Pick<GanttActivity, 'durationDays' | 'progress'>[]): number {
  if (!activities.length) return 0;
  let totalWeight = 0;
  let weightedSum = 0;
  for (const act of activities) {
    const w = Math.max(1, act.durationDays || 1);
    totalWeight += w;
    weightedSum += w * clampProgress(act.progress);
  }
  return totalWeight > 0 ? Math.round(weightedSum / totalWeight) : 0;
}

export function buildBOQLineItem(
  input: Omit<BOQLineItem, 'amount' | 'gstAmount' | 'total'>
): BOQLineItem {
  const qty = Math.max(0, Number(input.qty) || 0);
  const rate = Math.max(0, Number(input.rate) || 0);
  const gstPercent = Math.max(0, Number(input.gstPercent) || 0);
  const amount = Math.round(qty * rate);
  const gstAmount = Math.round((amount * gstPercent) / 100);
  const total = amount + gstAmount;
  return {
    ...input,
    qty,
    rate,
    gstPercent,
    amount,
    gstAmount,
    total,
  };
}

export function calculateBOQTotals(items: BOQLineItem[]): {
  subtotal: number;
  gstTotal: number;
  grandTotal: number;
} {
  let subtotal = 0;
  let gstTotal = 0;
  for (const item of items) {
    subtotal += item.amount;
    gstTotal += item.gstAmount;
  }
  return {
    subtotal: Math.round(subtotal),
    gstTotal: Math.round(gstTotal),
    grandTotal: Math.round(subtotal + gstTotal),
  };
}

export function calculateRoomAreaSqFt(room: RoomMeasurement): number {
  if (room.manualAreaSqFt && room.manualAreaSqFt > 0) {
    return Number(room.manualAreaSqFt.toFixed(2));
  }
  const l = Math.max(0, Number(room.lengthFt) || 0);
  const w = Math.max(0, Number(room.widthFt) || 0);
  return Number((l * w).toFixed(2));
}

export function calculateTotalAreaSqFt(rooms: RoomMeasurement[]): number {
  return Number(
    rooms.reduce((sum, r) => sum + calculateRoomAreaSqFt(r), 0).toFixed(2)
  );
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const digits = phone.replace(/\D/g, '');
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export interface GanttTemplateStep {
  name: string;
  durationDays: number;
  assignedCrew: string;
}

export const GANTT_TEMPLATES: Record<
  'Waterproofing' | 'Painting' | 'Plumbing' | 'Civil repair' | 'Restoration',
  GanttTemplateStep[]
> = {
  Waterproofing: [
    { name: 'Surface Hacking & Debris Clearing', durationDays: 2, assignedCrew: 'Ramesh Civil Crew' },
    { name: 'Crack Routing & Polymer Grouting', durationDays: 2, assignedCrew: 'Waterproofing Team A' },
    { name: 'Watta / Coving Fillet along Parapet', durationDays: 2, assignedCrew: 'Ramesh Civil Crew' },
    { name: '2-Coat Fiber Mesh & Primer Application', durationDays: 2, assignedCrew: 'Waterproofing Team A' },
    { name: '3-Coat PU Elastomeric Membrane', durationDays: 3, assignedCrew: 'Waterproofing Team A' },
    { name: '72-Hr Ponding Leak Test & Handover', durationDays: 3, assignedCrew: 'Rahul Mahto (QA)' },
  ],
  Painting: [
    { name: 'Furniture Masking & Wall Scraping', durationDays: 2, assignedCrew: 'Suresh Painting Team' },
    { name: 'Crack Filling & Damp-Proof Primer', durationDays: 2, assignedCrew: 'Suresh Painting Team' },
    { name: '2-Coat Acrylic Wall Putty & Sanding', durationDays: 4, assignedCrew: 'Suresh Painting Team' },
    { name: 'Interior Emulsion First & Second Coat', durationDays: 4, assignedCrew: 'Suresh Painting Team' },
    { name: 'Wood/Metal Enamel & Deep Cleaning', durationDays: 2, assignedCrew: 'Finishing Crew' },
  ],
  Plumbing: [
    { name: 'Old GI/CI Pipe Dismantling & Chasing', durationDays: 2, assignedCrew: 'Manoj Plumbing Crew' },
    { name: 'CPVC / UPVC Concealed Line Laying', durationDays: 3, assignedCrew: 'Manoj Plumbing Crew' },
    { name: 'Hydrostatic Pressure Test (6 Bar)', durationDays: 1, assignedCrew: 'Rahul Mahto (QA)' },
    { name: 'Concealment Plaster & Tile Patching', durationDays: 2, assignedCrew: 'Ramesh Civil Crew' },
    { name: 'CP Fittings & Sanitary Fixture Mounting', durationDays: 2, assignedCrew: 'Manoj Plumbing Crew' },
  ],
  'Civil repair': [
    { name: 'Loose Plaster & Spalled Concrete Removal', durationDays: 2, assignedCrew: 'Ramesh Civil Crew' },
    { name: 'Rebar Rust Cleaning & Anti-Corrosion Coat', durationDays: 2, assignedCrew: 'Structural Team' },
    { name: 'Polymer Modified Mortar (PMM) Patching', durationDays: 3, assignedCrew: 'Structural Team' },
    { name: 'Sand-Faced / Neeru Plaster Finishing', durationDays: 3, assignedCrew: 'Ramesh Civil Crew' },
    { name: '7-Day Water Curing & Final Check', durationDays: 4, assignedCrew: 'Site Supervisor' },
  ],
  Restoration: [
    { name: 'NDT Structural Audit & Scaffolding Erection', durationDays: 3, assignedCrew: 'Safety & Rigging' },
    { name: 'RCC Column/Beam Jacketing Prep', durationDays: 4, assignedCrew: 'Structural Team' },
    { name: 'Micro-Concrete Pouring & Shuttering', durationDays: 4, assignedCrew: 'Structural Team' },
    { name: 'External Elastomeric Crack-Bridging Coat', durationDays: 3, assignedCrew: 'Waterproofing Team A' },
    { name: 'Weather-Shield Exterior Paint & De-scaffolding', durationDays: 4, assignedCrew: 'Suresh Painting Team' },
  ],
};

export function createActivitiesFromTemplate(
  projectId: string,
  templateKey: keyof typeof GANTT_TEMPLATES,
  startDate: string,
  startingOrder = 1
): GanttActivity[] {
  const steps = GANTT_TEMPLATES[templateKey];
  let cursorDate = startDate;
  let prevId: string | undefined;

  return steps.map((step, idx) => {
    const id = `act-${Date.now()}-${idx + 1}`;
    const endDate = addDays(cursorDate, step.durationDays - 1);
    const act: GanttActivity = {
      id,
      projectId,
      name: step.name,
      startDate: cursorDate,
      durationDays: step.durationDays,
      endDate,
      dependencyId: prevId,
      assignedCrew: step.assignedCrew,
      progress: 0,
      order: startingOrder + idx,
      comments: [],
    };
    prevId = id;
    cursorDate = addDays(endDate, 1);
    return act;
  });
}

export function getDelayedActivitiesForProjects(
  projects: Project[],
  todayISO: string
): Array<{ project: Project; activity: GanttActivity; delayedDays: number }> {
  const out: Array<{ project: Project; activity: GanttActivity; delayedDays: number }> = [];
  for (const project of projects) {
    for (const activity of project.activities) {
      const info = getActivityDelayInfo(activity, todayISO);
      if (info.isDelayed) {
        out.push({ project, activity, delayedDays: info.delayedDays });
      }
    }
  }
  return out;
}

export const ALL_SERVICE_TYPES: ServiceType[] = [
  'Civil work',
  'Waterproofing',
  'Plumbing',
  'Painting',
  'Restoration',
  'AutoCAD drafting',
];
