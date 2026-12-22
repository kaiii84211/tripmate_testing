import { icon } from '../icons.js';
import { computeRankings, formatCurrency, formatDateRange, getVisibleTripsForUser } from '../logic.js';
import { getCurrentUser, getState } from '../store.js';
import { escapeHtml, openModal, renderAvatar } from '../ui.js';

export function renderFriends() {
  const state = getState();
  const { stats } = computeRankings(
    state.friends,
    state.trips,
    state.activities,
    state.expenses,
    state.escapeRecords
  );

  return `
    <div class="page-head">
      <div class="page-head-copy">
        <p class="page-kicker">固定六位好友成員 · 點擊好友可檢視個人統計（不會顯示未參與的私人出遊）</p>
        <h1 class="page-heading">好友管理</h1>
      </div>
    </div>

    <div class="friends-grid">
      ${state.friends
        .map((friend) => {
          const st = stats.find((s) => s.id === friend.id);
          return `<article class="card friend-card">
            <div class="friend-head">
              ${renderAvatar(friend, 'lg')}
              <div style="min-width:0">
                <h2 style="font-size:var(--text-md);font-weight:700">${escapeHtml(friend.name)}</h2>
                <p class="meta-line"><span>${escapeHtml(friend.nickname)}</span><span class="meta-sep">·</span><span>偏好：${escapeHtml(friend.favoriteSpot || '探索中')}</span></p>
              </div>
            </div>
            <p class="text-secondary" style="font-size:var(--text-sm);line-height:1.55">${escapeHtml(friend.bio)}</p>
            <div class="friend-metrics">
              <div>
                <div class="friend-metric-num">${st.tripCount}</div>
                <div class="friend-metric-lbl">出遊次數</div>
              </div>
              <div>
                <div class="friend-metric-num">${st.escapePlayed}</div>
                <div class="friend-metric-lbl">密室遊玩</div>
              </div>
              <div>
                <div class="friend-metric-num">${st.escapeRate}%</div>
                <div class="friend-metric-lbl">破關率</div>
              </div>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" data-open-friend="${escapeHtml(friend.id)}">查看統計與共同出遊</button>
          </article>`;
        })
        .join('')}
    </div>
  `;
}

export function openFriendDetailModal(friendId) {
  const state = getState();
  const me = getCurrentUser();
  const friend = state.friends.find((f) => f.id === friendId);
  if (!friend) return;

  const { stats } = computeRankings(
    state.friends,
    state.trips,
    state.activities,
    state.expenses,
    state.escapeRecords
  );
  const st = stats.find((s) => s.id === friend.id);

  // Privacy guard: only show trips where BOTH the friend AND the current user participate
  const myVisibleTrips = getVisibleTripsForUser(state.trips, me.id);
  const sharedTrips = myVisibleTrips.filter((t) => t.memberIds.includes(friend.id));
  const hiddenPrivateTrips = state.trips.filter(
    (t) => t.memberIds.includes(friend.id) && !t.memberIds.includes(me.id)
  ).length;

  openModal({
    title: `${friend.name}（${friend.nickname}）`,
    bodyHtml: `
      <div style="display:flex;flex-direction:column;gap:18px">
        <div style="display:flex;align-items:center;gap:14px">
          ${renderAvatar(friend, 'xl')}
          <div>
            <p style="font-size:var(--text-sm);color:var(--text-secondary);line-height:1.6">${escapeHtml(friend.bio)}</p>
            <p class="meta-line" style="margin-top:4px">${escapeHtml(friend.email)}</p>
          </div>
        </div>
        <div class="summary-grid-4" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-bottom:0">
          <div class="stat-card">
            <p class="stat-label">出遊次數 / 活動參與</p>
            <p class="stat-value" style="font-size:var(--text-lg)">${st.tripCount} 趟 · ${st.activityCount} 項</p>
          </div>
          <div class="stat-card">
            <p class="stat-label">密室戰績</p>
            <p class="stat-value" style="font-size:var(--text-lg)">${st.escapeCleared}/${st.escapePlayed}（${st.escapeRate}%）</p>
          </div>
          <div class="stat-card">
            <p class="stat-label">累積墊付款</p>
            <p class="stat-value" style="font-size:var(--text-lg)">${formatCurrency(st.totalPaid)}</p>
          </div>
          <div class="stat-card">
            <p class="stat-label">隱私保護</p>
            <p class="stat-note" style="margin-top:0">${hiddenPrivateTrips > 0 ? `已隱藏 ${hiddenPrivateTrips} 趟你未參加的出遊` : '目前無隱藏的私人出遊'}</p>
          </div>
        </div>
        <div>
          <h3 class="card-title" style="font-size:var(--text-sm);margin-bottom:8px">你們共同參加的出遊（${sharedTrips.length}）</h3>
          ${
            sharedTrips.length
              ? sharedTrips
                  .map(
                    (t) => `<div class="list-row">
                      <div class="list-row-main">
                        <div class="list-row-title">${escapeHtml(t.title)}</div>
                        <div class="meta-line">${escapeHtml(formatDateRange(t.startDate, t.endDate))} · ${escapeHtml(t.location)}</div>
                      </div>
                      <button type="button" class="btn btn-secondary btn-sm" data-friend-open-trip="${escapeHtml(t.id)}">查看</button>
                    </div>`
                  )
                  .join('')
              : `<p class="text-muted" style="font-size:var(--text-sm)">目前尚無共同參加的出遊。</p>`
          }
          ${hiddenPrivateTrips > 0 ? `<p class="meta-line" style="margin-top:10px">${icon('lock', 13)} 其他你未參加的私人出遊依權限規則無法檢視。</p>` : ''}
        </div>
      </div>
    `,
    footerHtml: `<button type="button" class="btn btn-primary" data-close-modal>關閉</button>`,
    onMount: (dialog) => {
      dialog.querySelectorAll('[data-friend-open-trip]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const tripId = btn.dataset.friendOpenTrip;
          window.dispatchEvent(new CustomEvent('tripmate:open-trip', { detail: { tripId } }));
        });
      });
    },
  });
}
