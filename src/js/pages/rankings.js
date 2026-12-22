import { computeRankings, formatCurrency } from '../logic.js';
import { getState } from '../store.js';
import { escapeHtml, renderAvatar } from '../ui.js';

let activeMetric = 'escapeCleared';

const METRICS = [
  { key: 'escapeCleared', label: '破關次數', unit: '次', format: (v) => `${v} 次` },
  { key: 'escapePlayed', label: '密室遊玩次數', unit: '場', format: (v) => `${v} 場` },
  { key: 'escapeRate', label: '破關率', unit: '%', format: (v) => `${v}%` },
  { key: 'tripCount', label: '出遊次數', unit: '趟', format: (v) => `${v} 趟` },
  { key: 'activityCount', label: '活動參與次數', unit: '項', format: (v) => `${v} 項` },
  { key: 'totalPaid', label: '累積墊付款', unit: 'NT$', format: (v) => formatCurrency(v) },
];

export function setRankingMetric(metric) {
  activeMetric = metric;
}

export function renderRankings() {
  const state = getState();
  const { stats, groupStats } = computeRankings(
    state.friends,
    state.trips,
    state.activities,
    state.expenses,
    state.escapeRecords
  );

  const meta = METRICS.find((m) => m.key === activeMetric) || METRICS[0];
  const sorted = [...stats].sort((a, b) => (b[meta.key] || 0) - (a[meta.key] || 0));
  const maxVal = Math.max(1, ...sorted.map((s) => Number(s[meta.key]) || 0));

  const topTrip = [...stats].sort((a, b) => b.tripCount - a.tripCount)[0];
  const topEscape = [...stats].sort((a, b) => b.escapeCleared - a.escapeCleared)[0];
  const topPayer = [...stats].sort((a, b) => b.totalPaid - a.totalPaid)[0];

  return `
    <div class="page-head">
      <div class="page-head-copy">
        <p class="page-kicker">所有個人次數僅計算實際參與場次 · 團體統計含 5 趟示範資料</p>
        <h1 class="page-heading">排行榜與統計</h1>
      </div>
    </div>

    <section class="ranking-highlight-grid">
      <div class="card rank-champion">
        ${renderAvatar(topEscape, 'lg')}
        <div>
          <p class="stat-label">密室破關王</p>
          <p style="font-size:var(--text-lg);font-weight:700">${escapeHtml(topEscape.nickname)}</p>
          <p class="meta-line tabular">${topEscape.escapeCleared} 次破關 · ${topEscape.escapeRate}% 勝率</p>
        </div>
      </div>
      <div class="card rank-champion">
        ${renderAvatar(topTrip, 'lg')}
        <div>
          <p class="stat-label">最愛出遊達人</p>
          <p style="font-size:var(--text-lg);font-weight:700">${escapeHtml(topTrip.nickname)}</p>
          <p class="meta-line tabular">${topTrip.tripCount} 趟出遊 · ${topTrip.activityCount} 項活動</p>
        </div>
      </div>
      <div class="card rank-champion">
        ${renderAvatar(topPayer, 'lg')}
        <div>
          <p class="stat-label">墊付大戶</p>
          <p style="font-size:var(--text-lg);font-weight:700">${escapeHtml(topPayer.nickname)}</p>
          <p class="meta-line tabular">累積代墊 ${formatCurrency(topPayer.totalPaid)}</p>
        </div>
      </div>
    </section>

    <div class="card" style="margin-bottom:var(--space-5)">
      <div class="card-head" style="flex-wrap:wrap">
        <h2 class="card-title">個人排行 · ${escapeHtml(meta.label)}</h2>
        <div class="segmented" role="tablist" aria-label="切換排行維度">
          ${METRICS.map(
            (m) => `<button type="button" class="segmented-btn ${activeMetric === m.key ? 'is-active' : ''}" data-rank-metric="${escapeHtml(m.key)}">${escapeHtml(m.label)}</button>`
          ).join('')}
        </div>
      </div>

      <div class="rank-bar-list">
        ${sorted
          .map((person, idx) => {
            const val = Number(person[meta.key]) || 0;
            const pct = Math.max(val > 0 ? 8 : 0, Math.round((val / maxVal) * 100));
            return `<div class="rank-bar-row">
              <span class="rank-index ${idx === 0 ? 'is-top' : ''}">#${idx + 1}</span>
              <span class="rank-person">
                ${renderAvatar(person, 'xs')}
                <span class="truncate">${escapeHtml(person.nickname)}</span>
              </span>
              <div class="rank-track" aria-hidden="true">
                <div class="rank-fill ${idx > 0 ? 'is-muted' : ''}" style="width:${pct}%"></div>
              </div>
              <span class="rank-score">${escapeHtml(meta.format(val))}</span>
            </div>`;
          })
          .join('')}
      </div>
    </div>

    <section class="summary-grid-4">
      <div class="stat-card">
        <p class="stat-label">團體出遊總數</p>
        <p class="stat-value">${groupStats.totalTrips} 趟</p>
        <p class="stat-note">已完成 ${groupStats.completedTrips} 趟</p>
      </div>
      <div class="stat-card">
        <p class="stat-label">總活動數</p>
        <p class="stat-value">${groupStats.totalActivities} 項</p>
        <p class="stat-note">跨所有出遊行程</p>
      </div>
      <div class="stat-card">
        <p class="stat-label">團體密室戰績</p>
        <p class="stat-value">${groupStats.totalEscapeCleared}/${groupStats.totalEscapeSessions}</p>
        <p class="stat-note">團隊整體破關率 ${groupStats.groupEscapeRate}%</p>
      </div>
      <div class="stat-card">
        <p class="stat-label">累積共同花費</p>
        <p class="stat-value">${formatCurrency(groupStats.totalSpent)}</p>
        <p class="stat-note">含示範帳務紀錄總計</p>
      </div>
    </section>
  `;
}
