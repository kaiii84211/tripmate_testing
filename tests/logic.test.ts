import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateEqualSplit,
  validateCustomSplit,
  computeExpenseSummary,
  computeRankings,
  getVisibleTripsForUser,
  formatCurrency,
  formatProposalForLine,
} from '../src/js/logic.js';

test('formatCurrency formats TWD amounts with commas and sign', () => {
  assert.equal(formatCurrency(0), 'NT$0');
  assert.equal(formatCurrency(4500), 'NT$4,500');
  assert.equal(formatCurrency(-1200), '-NT$1,200');
});

test('getVisibleTripsForUser enforces private trip membership', () => {
  const trips = [
    { id: 't1', memberIds: ['f1', 'f2', 'f3'] },
    { id: 't2', memberIds: ['f2', 'f5', 'f6'] },
  ];
  assert.deepEqual(
    getVisibleTripsForUser(trips, 'f1').map((t) => t.id),
    ['t1']
  );
  assert.deepEqual(
    getVisibleTripsForUser(trips, 'f2').map((t) => t.id),
    ['t1', 't2']
  );
});

test('calculateEqualSplit distributes remainder deterministically summing to total', () => {
  const split = calculateEqualSplit(1000, ['f1', 'f2', 'f3']);
  assert.deepEqual(split, { f1: 334, f2: 333, f3: 333 });
  assert.equal(split.f1 + split.f2 + split.f3, 1000);
});

test('validateCustomSplit catches mismatches and accepts exact sums', () => {
  assert.equal(validateCustomSplit(1000, { f1: 600, f2: 400 }).valid, true);
  const bad = validateCustomSplit(1000, { f1: 600, f2: 200 });
  assert.equal(bad.valid, false);
  assert.equal(bad.diff, 200);
});

test('computeExpenseSummary minimizes transfers and tracks settled state', () => {
  const expenses = [
    {
      id: 'e1',
      tripId: 't1',
      amount: 3000,
      payerId: 'f1',
      splitMap: { f1: 1000, f2: 1000, f3: 1000 },
    },
    {
      id: 'e2',
      tripId: 't1',
      amount: 600,
      payerId: 'f2',
      splitMap: { f1: 200, f2: 200, f3: 200 },
    },
  ];
  const summary: any = computeExpenseSummary(
    expenses,
    ['f1', 'f2', 'f3'],
    't1' as any,
    {
      't1::f3::f1': true,
    }
  );
  assert.equal(summary.totalSpent, 3600);
  // Nets: f1 = +1800, f2 = -600, f3 = -1200
  assert.equal(summary.byFriend.f1.net, 1800);
  assert.equal(summary.byFriend.f2.net, -600);
  assert.equal(summary.byFriend.f3.net, -1200);
  assert.equal(summary.transfers.length, 2);
  const totalTransferred = summary.transfers.reduce((s: number, tr: any) => s + tr.amount, 0);
  assert.equal(totalTransferred, 1800);
  const settled = summary.transfers.find((tr: any) => tr.fromId === 'f3');
  assert.equal(settled?.settled, true);
  assert.equal(summary.byFriend.f3.settledOut, 1200);
});

test('computeRankings counts escape stats only for actual participants', () => {
  const friends = [
    { id: 'f1', name: 'A', nickname: 'A', initial: 'A', color: '#000' },
    { id: 'f2', name: 'B', nickname: 'B', initial: 'B', color: '#111' },
  ];
  const records = [
    { id: 'r1', participantIds: ['f1'], escaped: true },
    { id: 'r2', participantIds: ['f1', 'f2'], escaped: false },
  ];
  const { stats, groupStats } = computeRankings(friends, [], [], [], records);
  const s1 = stats.find((s: any) => s.id === 'f1');
  const s2 = stats.find((s: any) => s.id === 'f2');
  assert.equal(s1?.escapePlayed, 2);
  assert.equal(s1?.escapeCleared, 1);
  assert.equal(s1?.escapeRate, 50);
  assert.equal(s2?.escapePlayed, 1);
  assert.equal(s2?.escapeCleared, 0);
  assert.equal(s2?.escapeRate, 0);
  assert.equal(groupStats.totalEscapeSessions, 2);
  assert.equal(groupStats.groupEscapeRate, 50);
});

test('formatProposalForLine produces clean LINE discussion text', () => {
  const text = formatProposalForLine(
    {
      title: '出遊投票功能',
      category: '行程規劃',
      status: 'considering',
      description: '日期投票',
      reason: 'LINE 易洗版',
      scenario: '春節出遊',
      votes: { want: 5, discuss: 1, skip: 0 },
    },
    '宥希'
  );
  assert.ok(text.includes('【TripMate 功能提案】出遊投票功能'));
  assert.ok(text.includes('想要 5 / 待討論 1 / 不需要 0'));
});
