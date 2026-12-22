import { icon } from '../icons.js';
import {
  formatCurrency,
  formatDateRange,
  formatShortDate,
  getVisibleTripsForUser,
  getVisibleTripIds,
  computePersonalPending,
} from '../logic.js';
import { getCurrentUser, getFriendById, getState } from '../store.js';
import { escapeHtml, renderAvatar, renderAvatarStack, renderSafeImg, renderTripStatus } from '../ui.js';

export function renderDashboard() {
  const state = getState();
  const me = getCurrentUser();
  const visibleTrips = getVisibleTripsForUser(state.trips, me.id);
  const visibleIds = getVisibleTripIds(state.trips, me.id);

  // Next trip (upcoming first, else planning, else latest)
  const nextTrip =
    visibleTrips.find((t) => t.status === 'upcoming') ||
    visibleTrips.find((t) => t.status === 'planning') ||
    visibleTrips[0] ||
    null;

  // Recent trips (excluding nextTrip if more than 1)
  const recentTrips = visibleTrips
    .filter((t) => !nextTrip || t.id !== nextTrip.id)
    .slice(0, 3);

  // Upcoming activities within active (non-completed) visible trips
  const activeTripIds = new Set(visibleTrips.filter((t) => t.status !== 'completed').map((t) => t.id));
  const upcomingActivities = state.activities
    .filter((a) => visibleIds.has(a.tripId) && activeTripIds.has(a.tripId))
    .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`))
    .slice(0, 4);

  // Recent memories within visible trips (prioritize distinct visuals, show video badge on video covers)
  const recentMemories = state.memories
    .filter((m) => visibleIds.has(m.tripId))
    .sort((a, b) => (a.type === b.type ? 0 : a.type === 'photo' ? -1 : 1))
    .slice(0, 6);

  // Monthly shared expenses (Dec 2026 in demo data)
  const visibleExpenses = state.expenses.filter((e) => visibleIds.has(e.tripId));
  const monthlySharedTotal = visibleExpenses
    .filter((e) => String(e.date).startsWith('2026-12'))
    .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

  const friendIds = state.friends.map((f) => f.id);
  const { totalPending, totalToReceive } = computePersonalPending(
    state.trips,
    state.expenses,
    state.settledTransfers,
    friendIds,
    me.id
  );

  // Friend recent activity (respecting privacy: hide activities tied to hidden trips)
  const feed = state.activityFeed
    .filter((item) => !item.tripId || visibleIds.has(item.tripId))
    .slice(0, 5);

  const nextTripHtml = nextTrip
    ? `<article class="next-trip-card">
        <img class="next-trip-bg" src="${escapeHtml(nextTrip.cover)}" alt="${escapeHtml(nextTrip.title)}" referrerpolicy="no-referrer" />
        <div class="next-trip-scrim"></div>
        <div class="next-trip-body">
          <div class="next-trip-kicker">
            <span>${nextTrip.status === 'upcoming' ? '下一趟出遊' : '精選出遊'}</span>
            <span aria-hidden="true">·</span>
            <span class="tabular">${escapeHtml(formatDateRange(nextTrip.startDate, nextTrip.endDate))}</span>
          </div>
          <h2 class="next-trip-title">${escapeHtml(nextTrip.title)}</h2>
          <div class="next-trip-meta">
            <span>${icon('mapPin', 14)} ${escapeHtml(nextTrip.location)}</span>
            <span aria-hidden="true">·</span>
            <span>${nextTrip.memberIds.length} 位好友同行</span>
          </div>
          <div class="next-trip-footer">
            ${renderAvatarStack(nextTrip.memberIds, 6, 'sm')}
            <button type="button" class="btn btn-on-dark" data-open-trip="${escapeHtml(nextTrip.id)}">
              查看行程細節 ${icon('arrowRight', 15)}
            </button>
          </div>
        </div>
      </article>`
    : `<article class="card" style="display:flex;flex-direction:column;justify-content:center;align-items:flex-start;gap:12px">
        <h2 class="card-title">目前還沒有即將出發的出遊</h2>
        <p class="text-secondary" style="font-size:var(--text-sm)">揪上六位好友，建立第一趟共同行程吧。</p>
        <button type="button" class="btn btn-primary" data-action="new-trip">${icon('plus', 16)} 新增出遊</button>
      </article>`;

  return `
    <div class="page-head">
      <div class="page-head-copy">
        <p class="page-kicker">原型預覽身份：${escapeHtml(me.name)}（僅顯示你有參與的 ${visibleTrips.length} 趟出遊）</p>
        <h1 class="page-heading">嗨，${escapeHtml(me.nickname)}，準備好下一趟出發了嗎？</h1>
      </div>
      <div class="page-head-actions">
        <button type="button" class="btn btn-primary" data-action="new-trip">
          ${icon('plus', 16)} 新增出遊
        </button>
      </div>
    </div>

    <section class="dash-hero-grid" aria-label="下一趟出遊與本月帳務">
      ${nextTripHtml}
      <div class="card dash-finance-card">
        <div class="finance-metric-block">
          <p class="finance-label">本月共同支出（2026/12）</p>
          <p class="finance-value">${formatCurrency(monthlySharedTotal)}</p>
          <p class="finance-sub">涵蓋 ${visibleExpenses.filter((e) => String(e.date).startsWith('2026-12')).length} 筆已登錄共同消費</p>
        </div>
        <div class="finance-metric-block">
          <p class="finance-label">個人待付款金額</p>
          <p class="finance-value ${totalPending > 0 ? 'is-warn' : ''}">${formatCurrency(totalPending)}</p>
          <p class="finance-sub">
            ${totalToReceive > 0 ? `另有 ${formatCurrency(totalToReceive)} 待好友結清給你` : totalPending === 0 ? '目前所有出遊帳務皆已結清' : '點下方前往分帳頁面確認明細'}
          </p>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px">
          <span class="meta-line">好友群組共 6 位成員</span>
          <button type="button" class="btn btn-secondary btn-sm" data-nav="expenses">查看分帳 ${icon('arrowRight', 14)}</button>
        </div>
      </div>
    </section>

    <section class="dash-body-grid">
      <div class="card">
        <div class="card-head">
          <h2 class="card-title">即將到來的活動</h2>
          <button type="button" class="card-link" data-nav="activities">全部活動</button>
        </div>
        ${
          upcomingActivities.length
            ? `<div>
                ${upcomingActivities
                  .map((act) => {
                    const trip = visibleTrips.find((t) => t.id === act.tripId);
                    return `<div class="list-row">
                      <div class="list-row-main">
                        <button type="button" class="list-row-title" style="text-align:left" data-open-activity="${escapeHtml(act.id)}">${escapeHtml(act.title)}</button>
                        <div class="meta-line" style="margin-top:3px">
                          <span class="mono">${escapeHtml(formatShortDate(act.date))} ${escapeHtml(act.startTime)}</span>
                          <span class="meta-sep">·</span>
                          <span>${escapeHtml(trip ? trip.title : '')}</span>
                          <span class="meta-sep">·</span>
                          <span>${act.reminderMinutes} 分鐘前提醒</span>
                        </div>
                      </div>
                      ${renderAvatarStack(act.participantIds, 4, 'xs')}
                    </div>`;
                  })
                  .join('')}
              </div>`
            : `<p class="text-muted" style="font-size:var(--text-sm)">目前尚無已排定活動。</p>`
        }
      </div>

      <div class="card">
        <div class="card-head">
          <h2 class="card-title">最近新增的照片</h2>
          <button type="button" class="card-link" data-nav="memories">前往相簿</button>
        </div>
        <div class="mini-photo-strip">
          ${recentMemories
            .map(
              (m) => `<button type="button" class="mini-photo-btn media-frame" data-open-memory="${escapeHtml(m.id)}" aria-label="檢視 ${escapeHtml(m.title)}">
                ${renderSafeImg(m.src, m.title)}
                ${m.type === 'video' ? `<span class="mini-video-badge" aria-hidden="true">${icon('play', 12)} ${escapeHtml(m.duration || '影片')}</span>` : ''}
              </button>`
            )
            .join('')}
        </div>
      </div>
    </section>

    <section class="dash-bottom-grid">
      <div class="card">
        <div class="card-head">
          <h2 class="card-title">最近的出遊紀錄</h2>
          <button type="button" class="card-link" data-nav="trips">管理出遊</button>
        </div>
        <div>
          ${recentTrips
            .map(
              (trip) => `<div class="list-row">
                <div class="list-row-main">
                  <button type="button" class="list-row-title" style="text-align:left" data-open-trip="${escapeHtml(trip.id)}">${escapeHtml(trip.title)}</button>
                  <div class="meta-line" style="margin-top:3px">
                    <span class="tabular">${escapeHtml(formatDateRange(trip.startDate, trip.endDate))}</span>
                    <span class="meta-sep">·</span>
                    <span>${escapeHtml(trip.location)}</span>
                    <span class="meta-sep">·</span>
                    ${renderTripStatus(trip.status)}
                  </div>
                </div>
                ${renderAvatarStack(trip.memberIds, 4, 'xs')}
              </div>`
            )
            .join('')}
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <h2 class="card-title">好友近期動態</h2>
          <button type="button" class="card-link" data-nav="suggestions">功能提案討論</button>
        </div>
        <div>
          ${feed
            .map((item) => {
              const user = getFriendById(item.userId);
              return `<div class="feed-row">
                ${renderAvatar(user, 'sm')}
                <div class="list-row-main">
                  <p class="feed-text"><strong>${escapeHtml(user ? user.nickname : '好友')}</strong> ${escapeHtml(item.text)}</p>
                  <p class="feed-time">${escapeHtml(item.time)}</p>
                </div>
              </div>`;
            })
            .join('')}
        </div>
      </div>
    </section>
  `;
}
