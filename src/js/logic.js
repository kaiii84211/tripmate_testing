/**
 * Pure business logic module (zero DOM dependencies).
 * Tested directly via `node:test` + `tsx`.
 */

export function formatCurrency(amount) {
  const num = Number(amount) || 0;
  const sign = num < 0 ? '-' : '';
  const abs = Math.round(Math.abs(num));
  return `${sign}NT$${abs.toLocaleString('en-US')}`;
}

export function formatShortDate(dateStr) {
  if (!dateStr) return '';
  return String(dateStr).replace(/-/g, '/');
}

export function formatDateRange(startDate, endDate) {
  if (!startDate) return '';
  if (!endDate || startDate === endDate) return formatShortDate(startDate);
  const s = formatShortDate(startDate);
  const e = formatShortDate(endDate);
  if (s.slice(0, 7) === e.slice(0, 7)) {
    return `${s}–${e.slice(8)}`;
  }
  return `${s}–${e.slice(5)}`;
}

/**
 * Privacy rule: only members of a trip may view that trip.
 */
export function getVisibleTripsForUser(trips, userId) {
  if (!Array.isArray(trips) || !userId) return [];
  return trips.filter((trip) => Array.isArray(trip.memberIds) && trip.memberIds.includes(userId));
}

export function getVisibleTripIds(trips, userId) {
  return new Set(getVisibleTripsForUser(trips, userId).map((t) => t.id));
}

/**
 * Equal split with deterministic integer remainder distribution
 * so sum of all shares always equals totalAmount exactly.
 */
export function calculateEqualSplit(totalAmount, participantIds) {
  const total = Math.round(Number(totalAmount) || 0);
  const ids = Array.isArray(participantIds) ? [...new Set(participantIds)] : [];
  if (ids.length === 0 || total <= 0) return {};
  const base = Math.floor(total / ids.length);
  const remainder = total - base * ids.length;
  const splitMap = {};
  ids.forEach((id, idx) => {
    splitMap[id] = base + (idx < remainder ? 1 : 0);
  });
  return splitMap;
}

export function validateCustomSplit(totalAmount, splitMap) {
  const total = Math.round(Number(totalAmount) || 0);
  const entries = Object.entries(splitMap || {}).filter(([, val]) => Number(val) > 0);
  const sum = entries.reduce((acc, [, val]) => acc + Math.round(Number(val) || 0), 0);
  const diff = total - sum;
  return {
    valid: total > 0 && entries.length > 0 && diff === 0,
    sum,
    diff,
  };
}

/**
 * Compute per-friend balance summary and minimized transfer instructions
 * ("who should pay whom") for a set of expenses.
 */
export function computeExpenseSummary(expenses, friendIds, tripId = null, settledTransfers = {}) {
  const relevant = tripId ? expenses.filter((e) => e.tripId === tripId) : expenses;
  const totalSpent = relevant.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

  const byFriend = {};
  friendIds.forEach((id) => {
    byFriend[id] = {
      id,
      paid: 0,      // 墊付金額
      owed: 0,      // 應付金額
      settledOut: 0, // 已付款給他人
      settledIn: 0,  // 已收款
      net: 0,       // 正數 = 應收回, 負數 = 應付款
    };
  });

  relevant.forEach((exp) => {
    const amount = Number(exp.amount) || 0;
    if (byFriend[exp.payerId]) {
      byFriend[exp.payerId].paid += amount;
    }
    const splitEntries = Object.entries(exp.splitMap || {});
    splitEntries.forEach(([uid, share]) => {
      if (byFriend[uid]) {
        byFriend[uid].owed += Number(share) || 0;
      }
    });
  });

  friendIds.forEach((id) => {
    byFriend[id].net = Math.round(byFriend[id].paid - byFriend[id].owed);
  });

  // Compute raw transfers per trip (so settlement keys stay stable by tripId)
  const transfers = calculateSettlements(byFriend);

  const decoratedTransfers = transfers.map((t) => {
    const key = tripId ? `${tripId}::${t.fromId}::${t.toId}` : `all::${t.fromId}::${t.toId}`;
    const settled = Boolean(settledTransfers[key]);
    if (settled) {
      if (byFriend[t.fromId]) byFriend[t.fromId].settledOut += t.amount;
      if (byFriend[t.toId]) byFriend[t.toId].settledIn += t.amount;
    }
    return {
      ...t,
      key,
      settled,
    };
  });

  return {
    totalSpent,
    expenseCount: relevant.length,
    byFriend,
    transfers: decoratedTransfers,
  };
}

/**
 * Greedy settlement minimization algorithm.
 * Matches largest debtor with largest creditor until all balances reach 0.
 */
export function calculateSettlements(byFriend) {
  const debtors = [];
  const creditors = [];

  Object.values(byFriend).forEach((entry) => {
    const net = Math.round(entry.net || 0);
    if (net < 0) debtors.push({ id: entry.id, amount: Math.abs(net) });
    else if (net > 0) creditors.push({ id: entry.id, amount: net });
  });

  debtors.sort((a, b) => b.amount - a.amount);
  creditors.sort((a, b) => b.amount - a.amount);

  const transfers = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const pay = Math.min(debtor.amount, creditor.amount);
    if (pay > 0) {
      transfers.push({
        fromId: debtor.id,
        toId: creditor.id,
        amount: pay,
      });
    }
    debtor.amount -= pay;
    creditor.amount -= pay;
    if (debtor.amount === 0) i += 1;
    if (creditor.amount === 0) j += 1;
  }

  return transfers;
}

/**
 * Compute aggregate personal outstanding amount across visible trips.
 */
export function computePersonalPending(trips, expenses, settledTransfers, friendIds, userId) {
  const visible = getVisibleTripsForUser(trips, userId);
  let totalPending = 0;
  let totalToReceive = 0;

  visible.forEach((trip) => {
    const summary = computeExpenseSummary(expenses, friendIds, trip.id, settledTransfers);
    summary.transfers.forEach((tr) => {
      if (tr.settled) return;
      if (tr.fromId === userId) totalPending += tr.amount;
      if (tr.toId === userId) totalToReceive += tr.amount;
    });
  });

  return { totalPending, totalToReceive };
}

/**
 * Compute personal and group rankings strictly from actual participation.
 */
export function computeRankings(friends, trips, activities, expenses, escapeRecords) {
  const stats = friends.map((f) => {
    const tripCount = trips.filter((t) => t.memberIds.includes(f.id)).length;
    const activityCount = activities.filter((a) => a.participantIds.includes(f.id)).length;
    const totalPaid = expenses
      .filter((e) => e.payerId === f.id)
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

    const participatedEscapes = escapeRecords.filter((r) => r.participantIds.includes(f.id));
    const escapePlayed = participatedEscapes.length;
    const escapeCleared = participatedEscapes.filter((r) => r.escaped).length;
    const escapeRate = escapePlayed > 0 ? Math.round((escapeCleared / escapePlayed) * 100) : 0;

    return {
      id: f.id,
      name: f.name,
      nickname: f.nickname,
      initial: f.initial,
      color: f.color,
      tripCount,
      activityCount,
      totalPaid,
      escapePlayed,
      escapeCleared,
      escapeRate,
    };
  });

  const groupStats = {
    totalTrips: trips.length,
    completedTrips: trips.filter((t) => t.status === 'completed').length,
    totalActivities: activities.length,
    totalSpent: expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0),
    totalEscapeSessions: escapeRecords.length,
    totalEscapeCleared: escapeRecords.filter((r) => r.escaped).length,
    groupEscapeRate:
      escapeRecords.length > 0
        ? Math.round((escapeRecords.filter((r) => r.escaped).length / escapeRecords.length) * 100)
        : 0,
  };

  return { stats, groupStats };
}

export const STATUS_LABELS = {
  upcoming: '即將出發',
  planning: '規劃中',
  completed: '已結束',
};

export const SUGGESTION_STATUS_LABELS = {
  discussing: '待討論',
  considering: '考慮中',
  adopted: '已採納',
  rejected: '不採納',
};

/**
 * Format a feature suggestion into clean Traditional Chinese copy ready for LINE group chat.
 */
export function formatProposalForLine(proposal, authorName = '好友') {
  const status = SUGGESTION_STATUS_LABELS[proposal.status] || '待討論';
  const votes = proposal.votes || { want: 0, skip: 0, discuss: 0 };
  return [
    `【TripMate 功能提案】${proposal.title}`,
    `分類：${proposal.category}｜狀態：${status}｜提案人：${authorName}`,
    `說明：${proposal.description}`,
    `需求原因：${proposal.reason}`,
    `使用情境：${proposal.scenario}`,
    `目前原型投票：想要 ${votes.want} / 待討論 ${votes.discuss} / 不需要 ${votes.skip}`,
    '（原型討論區紀錄，歡迎在群組一起聊聊意見！）',
  ].join('\n');
}
