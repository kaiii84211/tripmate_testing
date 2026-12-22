import { icon } from '../icons.js';
import {
  computeExpenseSummary,
  formatCurrency,
  formatDateRange,
  formatShortDate,
} from '../logic.js';
import { getCurrentUser, getFriendById, getState } from '../store.js';
import {
  escapeHtml,
  renderAvatar,
  renderAvatarStack,
  renderEmptyState,
  renderSafeImg,
  renderTripStatus,
} from '../ui.js';

let activeTab = 'overview';

export function setTripDetailTab(tab) {
  activeTab = tab;
}

export function renderTripDetail(tripId) {
  const state = getState();
  const me = getCurrentUser();
  const trip = state.trips.find((t) => t.id === tripId);

  if (!trip || !trip.memberIds.includes(me.id)) {
    return renderEmptyState({
      iconName: 'lock',
      title: '無法查看此出遊',
      desc: '你可能不是這趟出遊的成員，或該出遊已被移除。非出遊成員不能查看私人資料。',
      actionLabel: '返回出遊列表',
      actionAttr: 'data-nav="trips"',
    });
  }

  const activities = state.activities
    .filter((a) => a.tripId === trip.id)
    .sort((a, b) => (a.order || 0) - (b.order || 0) || `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`));
  const memories = state.memories.filter((m) => m.tripId === trip.id);
  const expenses = state.expenses.filter((e) => e.tripId === trip.id);
  const summary = computeExpenseSummary(expenses, trip.memberIds, trip.id, state.settledTransfers);

  let tabContent = '';

  if (activeTab === 'overview') {
    tabContent = `
      <div class="summary-grid-4">
        <div class="stat-card">
          <p class="stat-label">參加成員</p>
          <p class="stat-value">${trip.memberIds.length} 人</p>
          <p class="stat-note">全員可共同編輯</p>
        </div>
        <div class="stat-card">
          <p class="stat-label">排定活動</p>
          <p class="stat-value">${activities.length} 項</p>
          <p class="stat-note">含時間與提醒設定</p>
        </div>
        <div class="stat-card">
          <p class="stat-label">相簿影像</p>
          <p class="stat-value">${memories.length} 筆</p>
          <p class="stat-note">照片與影片封面</p>
        </div>
        <div class="stat-card">
          <p class="stat-label">目前總支出</p>
          <p class="stat-value">${formatCurrency(summary.totalSpent)}</p>
          <p class="stat-note">${expenses.length} 筆消費紀錄</p>
        </div>
      </div>

      <div class="dash-body-grid">
        <div class="card">
          <div class="card-head">
            <h2 class="card-title">活動時間軸</h2>
            <button type="button" class="btn btn-secondary btn-sm" data-new-activity="${escapeHtml(trip.id)}">${icon('plus', 14)} 新增活動</button>
          </div>
          ${renderTimelineList(activities, true)}
        </div>
        <div class="card" style="display:flex;flex-direction:column;gap:20px">
          <div>
            <h2 class="card-title" style="margin-bottom:8px">行程摘要</h2>
            <p class="text-secondary" style="font-size:var(--text-sm);line-height:1.65">${escapeHtml(trip.summary || '尚未填寫行程摘要，可點擊上方編輯補充。')}</p>
          </div>
          <div>
            <h3 class="card-title" style="font-size:var(--text-sm);margin-bottom:10px">參加成員</h3>
            <div style="display:flex;flex-wrap:wrap;gap:10px">
              ${trip.memberIds
                .map((id) => {
                  const f = getFriendById(id);
                  return `<span style="display:inline-flex;align-items:center;gap:6px;font-size:var(--text-sm)">${renderAvatar(f, 'xs')}${escapeHtml(f ? f.nickname : '')}</span>`;
                })
                .join('')}
            </div>
          </div>
        </div>
      </div>
    `;
  } else if (activeTab === 'activities') {
    tabContent = `
      <div class="card">
        <div class="card-head">
          <h2 class="card-title">活動管理（可調整順序與參與者）</h2>
          <button type="button" class="btn btn-primary btn-sm" data-new-activity="${escapeHtml(trip.id)}">${icon('plus', 14)} 新增活動</button>
        </div>
        ${renderTimelineList(activities, false)}
      </div>
    `;
  } else if (activeTab === 'memories') {
    tabContent = `
      <div class="card-head">
        <h2 class="card-title">出遊相簿（${memories.length}）</h2>
        <button type="button" class="btn btn-primary btn-sm" data-open-upload="${escapeHtml(trip.id)}">${icon('upload', 14)} 新增照片</button>
      </div>
      ${
        memories.length
          ? `<div class="memories-grid">
              ${memories
                .map((m) => {
                  const uploader = getFriendById(m.uploaderId);
                  return `<figure class="memory-card">
                    <button type="button" class="memory-media-btn" data-open-memory="${escapeHtml(m.id)}">
                      ${renderSafeImg(m.src, m.title)}
                      ${m.type === 'video' ? `<div class="memory-video-overlay"><span class="memory-play-circle">${icon('play', 20)}</span><span class="memory-duration">${escapeHtml(m.duration || '01:00')}</span></div>` : ''}
                    </button>
                    <figcaption class="memory-caption">
                      <span class="memory-title">${escapeHtml(m.title)}</span>
                      <div class="meta-line">
                        <span>${escapeHtml(uploader ? uploader.nickname : '')}</span>
                        <span class="meta-sep">·</span>
                        <span class="tabular">${escapeHtml(formatShortDate(m.date))}</span>
                      </div>
                    </figcaption>
                  </figure>`;
                })
                .join('')}
            </div>`
          : renderEmptyState({
              iconName: 'image',
              title: '這趟出遊還沒有照片',
              desc: '上傳旅遊合照或影片封面，開始記錄共同回憶。',
              actionLabel: '上傳示範照片',
              actionAttr: `data-open-upload="${escapeHtml(trip.id)}"`,
            })
      }
    `;
  } else if (activeTab === 'expenses') {
    tabContent = `
      <div class="card-head">
        <h2 class="card-title">費用明細 · 總計 ${formatCurrency(summary.totalSpent)}</h2>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="btn btn-secondary btn-sm" data-jump-expense="${escapeHtml(trip.id)}">前往結算</button>
          <button type="button" class="btn btn-primary btn-sm" data-new-expense="${escapeHtml(trip.id)}">${icon('plus', 14)} 新增支出</button>
        </div>
      </div>
      <div class="card">
        ${
          expenses.length
            ? `<div class="table-wrap desktop-table-wrap">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>支出名稱</th>
                      <th>日期</th>
                      <th>付款者</th>
                      <th>分攤方式</th>
                      <th class="is-num">金額</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${expenses
                      .map((e) => {
                        const payer = getFriendById(e.payerId);
                        return `<tr>
                          <td><strong>${escapeHtml(e.title)}</strong>${e.note ? `<div class="text-muted" style="font-size:12px">${escapeHtml(e.note)}</div>` : ''}</td>
                          <td class="mono">${escapeHtml(formatShortDate(e.date))}</td>
                          <td>${escapeHtml(payer ? payer.nickname : '')}</td>
                          <td>${e.splitType === 'custom' ? '自訂分攤' : '平均分攤'}（${Object.keys(e.splitMap || {}).length} 人）</td>
                          <td class="is-num"><strong>${formatCurrency(e.amount)}</strong></td>
                        </tr>`;
                      })
                      .join('')}
                  </tbody>
                </table>
              </div>
              <div class="mobile-card-list">
                ${expenses
                  .map((e) => {
                    const payer = getFriendById(e.payerId);
                    return `<div class="mobile-expense-card">
                      <div class="mobile-expense-top">
                        <strong>${escapeHtml(e.title)}</strong>
                        <span class="mono" style="font-weight:700">${formatCurrency(e.amount)}</span>
                      </div>
                      <div class="meta-line">
                        <span>${escapeHtml(payer ? payer.nickname : '')} 墊付</span>
                        <span class="meta-sep">·</span>
                        <span>${e.splitType === 'custom' ? '自訂' : '平均'}分攤</span>
                        <span class="meta-sep">·</span>
                        <span class="tabular">${escapeHtml(formatShortDate(e.date))}</span>
                      </div>
                    </div>`;
                  })
                  .join('')}
              </div>`
            : `<p class="text-muted" style="font-size:var(--text-sm)">目前尚未登錄支出。</p>`
        }
      </div>
    `;
  } else if (activeTab === 'members') {
    tabContent = `
      <div class="friends-grid">
        ${trip.memberIds
          .map((id) => {
            const f = getFriendById(id);
            const fStats = summary.byFriend[id] || { paid: 0, owed: 0, net: 0 };
            return `<article class="card friend-card">
              <div class="friend-head">
                ${renderAvatar(f, 'lg')}
                <div style="min-width:0">
                  <h3 style="font-size:var(--text-md);font-weight:700">${escapeHtml(f ? f.name : '')}</h3>
                  <p class="meta-line">共同編輯成員 · ${escapeHtml(f ? f.nickname : '')}</p>
                </div>
              </div>
              <div class="friend-metrics">
                <div>
                  <div class="friend-metric-num" style="font-size:var(--text-sm)">${formatCurrency(fStats.paid)}</div>
                  <div class="friend-metric-lbl">墊付</div>
                </div>
                <div>
                  <div class="friend-metric-num" style="font-size:var(--text-sm)">${formatCurrency(fStats.owed)}</div>
                  <div class="friend-metric-lbl">應付</div>
                </div>
                <div>
                  <div class="friend-metric-num ${fStats.net < 0 ? 'text-warn' : fStats.net > 0 ? 'text-success' : ''}" style="font-size:var(--text-sm)">${formatCurrency(fStats.net)}</div>
                  <div class="friend-metric-lbl">差額</div>
                </div>
              </div>
            </article>`;
          })
          .join('')}
      </div>
    `;
  }

  return `
    <div style="margin-bottom:var(--space-4)">
      <button type="button" class="btn btn-ghost btn-sm" data-nav="trips">${icon('arrowLeft', 15)} 返回出遊列表</button>
    </div>

    <header class="detail-hero">
      <img class="detail-hero-bg" src="${escapeHtml(trip.cover)}" alt="${escapeHtml(trip.title)}" referrerpolicy="no-referrer" />
      <div class="detail-hero-scrim"></div>
      <div class="detail-hero-content">
        <div>
          <div style="display:flex;align-items:center;gap:8px;font-size:var(--text-xs);color:rgba(255,255,255,0.88);margin-bottom:6px">
            <span>${escapeHtml(trip.status === 'upcoming' ? '即將出發' : trip.status === 'planning' ? '規劃中' : '已結束')}</span>
            <span aria-hidden="true">·</span>
            <span class="tabular">${escapeHtml(formatDateRange(trip.startDate, trip.endDate))}</span>
          </div>
          <h1 style="font-size:clamp(1.4rem,2.6vw,2rem);font-weight:700;letter-spacing:-0.02em">${escapeHtml(trip.title)}</h1>
          <p style="margin-top:4px;font-size:var(--text-sm);color:rgba(255,255,255,0.88)">${icon('mapPin', 14)} ${escapeHtml(trip.location)}</p>
        </div>
        <div style="display:flex;align-items:center;gap:8px">
          <button type="button" class="btn btn-on-dark btn-sm" data-edit-trip="${escapeHtml(trip.id)}">${icon('edit', 14)} 編輯出遊</button>
        </div>
      </div>
    </header>

    <div class="tabs" role="tablist" aria-label="出遊詳細分頁">
      <button type="button" class="tab-btn ${activeTab === 'overview' ? 'is-active' : ''}" data-trip-tab="overview">行程總覽</button>
      <button type="button" class="tab-btn ${activeTab === 'activities' ? 'is-active' : ''}" data-trip-tab="activities">活動 (${activities.length})</button>
      <button type="button" class="tab-btn ${activeTab === 'memories' ? 'is-active' : ''}" data-trip-tab="memories">相簿 (${memories.length})</button>
      <button type="button" class="tab-btn ${activeTab === 'expenses' ? 'is-active' : ''}" data-trip-tab="expenses">費用 (${expenses.length})</button>
      <button type="button" class="tab-btn ${activeTab === 'members' ? 'is-active' : ''}" data-trip-tab="members">成員 (${trip.memberIds.length})</button>
    </div>

    ${tabContent}
  `;
}

function renderTimelineList(activities, compact) {
  if (!activities.length) {
    return `<p class="text-muted" style="font-size:var(--text-sm);padding:12px 0">尚未建立任何活動，點擊右上角「新增活動」開始安排。</p>`;
  }
  return `<div class="timeline">
    ${activities
      .map(
        (act, idx) => `<div class="timeline-item">
          <div class="timeline-time">
            <div>${escapeHtml(formatShortDate(act.date))}</div>
            <div>${escapeHtml(act.startTime)}–${escapeHtml(act.endTime)}</div>
          </div>
          <div style="min-width:0">
            <button type="button" class="timeline-title" style="text-align:left" data-open-activity="${escapeHtml(act.id)}">${escapeHtml(act.title)}</button>
            <div class="meta-line" style="margin-top:4px">
              <span>${icon('mapPin', 12)} ${escapeHtml(act.location)}</span>
              <span class="meta-sep">·</span>
              <span>${icon('clock', 12)} ${act.reminderMinutes} 分鐘前提醒</span>
            </div>
            ${!compact && act.note ? `<p class="timeline-note">${escapeHtml(act.note)}</p>` : ''}
            <div style="margin-top:8px">${renderAvatarStack(act.participantIds, 6, 'xs')}</div>
          </div>
          <div class="timeline-actions">
            ${
              !compact
                ? `<button type="button" class="icon-btn" style="width:32px;height:32px" data-move-act="${escapeHtml(act.id)}" data-dir="up" ${idx === 0 ? 'disabled style="width:32px;height:32px;opacity:0.35"' : ''} aria-label="上移 ${escapeHtml(act.title)}">${icon('arrowUp', 14)}</button>
                   <button type="button" class="icon-btn" style="width:32px;height:32px" data-move-act="${escapeHtml(act.id)}" data-dir="down" ${idx === activities.length - 1 ? 'disabled style="width:32px;height:32px;opacity:0.35"' : ''} aria-label="下移 ${escapeHtml(act.title)}">${icon('arrowDown', 14)}</button>
                   <button type="button" class="icon-btn" style="width:32px;height:32px" data-edit-activity="${escapeHtml(act.id)}" aria-label="編輯 ${escapeHtml(act.title)}">${icon('edit', 14)}</button>
                   <button type="button" class="icon-btn" style="width:32px;height:32px;color:var(--danger)" data-delete-activity="${escapeHtml(act.id)}" aria-label="刪除 ${escapeHtml(act.title)}">${icon('trash', 14)}</button>`
                : `<button type="button" class="btn btn-ghost btn-sm" data-open-activity="${escapeHtml(act.id)}">詳情</button>`
            }
          </div>
        </div>`
      )
      .join('')}
  </div>`;
}
