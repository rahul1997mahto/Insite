import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  buildBOQLineItem,
  buildWhatsAppUrl,
  calculateBOQTotals,
  calculateProjectProgress,
  calculateRoomAreaSqFt,
  calculateTotalAreaSqFt,
  createActivitiesFromTemplate,
  getActivityDelayInfo,
  recalculateGanttDates,
} from './construction';
import { INITIAL_PROJECTS, SEED_TODAY_ISO } from '../data/seedData';

test('Gantt delay calculation detects overdue activity accurately', () => {
  const wpProject = INITIAL_PROJECTS[0];
  const delayedAct = wpProject.activities.find((a) => a.id === 'act-wp-4')!;
  const info = getActivityDelayInfo(delayedAct, SEED_TODAY_ISO);
  assert.equal(info.isDelayed, true);
  assert.equal(info.delayedDays, 3);
  assert.equal(info.status, 'delayed');

  const completedAct = wpProject.activities.find((a) => a.id === 'act-wp-1')!;
  const completedInfo = getActivityDelayInfo(completedAct, SEED_TODAY_ISO);
  assert.equal(completedInfo.isDelayed, false);
  assert.equal(completedInfo.status, 'completed');
});

test('Gantt dependency recalculation cascades end dates properly', () => {
  const activities = createActivitiesFromTemplate('proj-test', 'Plumbing', '2026-12-10');
  assert.equal(activities.length, 5);
  assert.equal(activities[0].startDate, '2026-12-10');
  assert.equal(activities[0].endDate, '2026-12-11');
  assert.equal(activities[1].startDate, '2026-12-12');

  // Extend first activity duration from 2 to 4 days and recalculate
  const modified = activities.map((a, idx) => (idx === 0 ? { ...a, durationDays: 4 } : a));
  const recalculated = recalculateGanttDates(modified);
  assert.equal(recalculated[0].endDate, '2026-12-13');
  assert.equal(recalculated[1].startDate, '2026-12-14');
});

test('Weighted project progress averages by durationDays', () => {
  const pct = calculateProjectProgress([
    { durationDays: 2, progress: 100 },
    { durationDays: 2, progress: 50 },
  ]);
  assert.equal(pct, 75);
});

test('BOQ item and GST totals compute cleanly', () => {
  const item1 = buildBOQLineItem({
    id: '1',
    item: 'Waterproofing',
    description: 'Terrace coat',
    qty: 100,
    unit: 'sq.ft',
    rate: 80,
    gstPercent: 18,
  });
  assert.equal(item1.amount, 8000);
  assert.equal(item1.gstAmount, 1440);
  assert.equal(item1.total, 9440);

  const totals = calculateBOQTotals([item1]);
  assert.equal(totals.subtotal, 8000);
  assert.equal(totals.gstTotal, 1440);
  assert.equal(totals.grandTotal, 9440);
});

test('Room measurement area calculation supports L x W and manual sq.ft', () => {
  const r1 = { id: '1', roomName: 'Hall', lengthFt: 15, widthFt: 12, heightFt: 10 };
  const r2 = { id: '2', roomName: 'Balcony', lengthFt: 0, widthFt: 0, heightFt: 10, manualAreaSqFt: 45 };
  assert.equal(calculateRoomAreaSqFt(r1), 180);
  assert.equal(calculateTotalAreaSqFt([r1, r2]), 225);
});

test('WhatsApp deep link normalizes 10-digit Indian phone numbers', () => {
  const url = buildWhatsAppUrl('9321854419', 'Hello Rahul');
  assert.ok(url.startsWith('https://wa.me/919321854419?text='));
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});
