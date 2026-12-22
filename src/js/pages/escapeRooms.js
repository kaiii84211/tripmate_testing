import { icon } from '../icons.js';
import { getState } from '../store.js';
import {
  closeModal,
  escapeHtml,
  openModal,
  renderEmptyState,
  renderEscapePoster,
  renderSafeImg,
} from '../ui.js';

let viewMode = 'games';
let searchQuery = '';
let cityFilter = 'all';
let difficultyFilter = 'all';

export function setEscapeFilter({ view, q, city, difficulty }) {
  if (view !== undefined) viewMode = view;
  if (q !== undefined) searchQuery = q;
  if (city !== undefined) cityFilter = city;
  if (difficulty !== undefined) difficultyFilter = difficulty;
}

export function renderEscapeRooms() {
  const state = getState();
  const cities = ['all', ...new Set(state.escapeStores.map((s) => s.city))];
  const difficulties = ['all', '新手友善', '中等', '困難'];

  const q = searchQuery.trim().toLowerCase();

  const filteredStores = state.escapeStores.filter((s) => {
    const matchCity = cityFilter === 'all' || s.city === cityFilter;
    const matchQ = !q || s.name.toLowerCase().includes(q) || s.city.toLowerCase().includes(q) || s.intro.toLowerCase().includes(q);
    return matchCity && matchQ;
  });

  const filteredGames = state.escapeGames.filter((g) => {
    const store = state.escapeStores.find((s) => s.id === g.storeId);
    const matchCity = cityFilter === 'all' || (store && store.city === cityFilter);
    const matchDiff = difficultyFilter === 'all' || g.difficulty === difficultyFilter;
    const matchQ =
      !q ||
      g.name.toLowerCase().includes(q) ||
      g.theme.toLowerCase().includes(q) ||
      (store && store.name.toLowerCase().includes(q)) ||
      g.intro.toLowerCase().includes(q);
    return matchCity && matchDiff && matchQ;
  });

  return `
    <div class="page-head">
      <div class="page-head-copy">
        <p class="page-kicker">收錄 ${state.escapeStores.length} 間示範店家與 ${state.escapeGames.length} 款主題（原型資料庫）</p>
        <h1 class="page-heading">密室逃脫資料庫</h1>
      </div>
      <div class="page-head-actions">
        <button type="button" class="btn btn-secondary" data-nav="escape-records">${icon('flag', 16)} 破關紀錄</button>
      </div>
    </div>

    <div class="toolbar">
      <div class="segmented" role="tablist" aria-label="瀏覽檢視">
        <button type="button" class="segmented-btn ${viewMode === 'games' ? 'is-active' : ''}" data-escape-view="games">遊戲主題 (${filteredGames.length})</button>
        <button type="button" class="segmented-btn ${viewMode === 'stores' ? 'is-active' : ''}" data-escape-view="stores">密室店家 (${filteredStores.length})</button>
      </div>
      <div class="search-box">
        ${icon('search', 16)}
        <input type="search" class="form-input" data-escape-search placeholder="搜尋遊戲、主題或店家名稱..." value="${escapeHtml(searchQuery)}" aria-label="搜尋密室逃脫" />
      </div>
      <select class="form-select" style="max-width:140px" data-escape-city aria-label="篩選縣市">
        ${cities
          .map(
            (c) => `<option value="${escapeHtml(c)}" ${cityFilter === c ? 'selected' : ''}>${c === 'all' ? '全部縣市' : escapeHtml(c)}</option>`
          )
          .join('')}
      </select>
      ${
        viewMode === 'games'
          ? `<select class="form-select" style="max-width:140px" data-escape-difficulty aria-label="篩選難度">
              ${difficulties
                .map(
                  (d) => `<option value="${escapeHtml(d)}" ${difficultyFilter === d ? 'selected' : ''}>${d === 'all' ? '全部難度' : escapeHtml(d)}</option>`
                )
                .join('')}
            </select>`
          : ''
      }
    </div>

    ${
      viewMode === 'games'
        ? filteredGames.length
          ? `<div class="escape-grid">
              ${filteredGames
                .map((game) => {
                  const store = state.escapeStores.find((s) => s.id === game.storeId);
                  return `<article class="card store-card">
                    <button type="button" style="display:block;width:100%;text-align:left;padding:0" data-open-game="${escapeHtml(game.id)}">
                      ${
                        game.hasPhoto && store?.cover
                          ? `<div class="store-card-media media-frame">${renderSafeImg(store.cover, game.name)}</div>`
                          : renderEscapePoster(game, store ? store.name : '')
                      }
                    </button>
                    <div class="store-card-body">
                      <div class="meta-line">
                        <span>${escapeHtml(store ? store.city : '')}</span>
                        <span class="meta-sep">·</span>
                        <span>${escapeHtml(game.theme)}</span>
                        <span class="meta-sep">·</span>
                        <span>${escapeHtml(game.difficulty)}</span>
                      </div>
                      <h2 class="trip-card-title">${escapeHtml(game.name)}</h2>
                      <p class="text-secondary" style="font-size:var(--text-sm);line-height:1.5">${escapeHtml(game.intro)}</p>
                      <div class="trip-card-stats">
                        <span>${escapeHtml(game.players)} · ${escapeHtml(game.duration)}</span>
                        <button type="button" class="btn btn-secondary btn-sm" data-open-game="${escapeHtml(game.id)}">詳情</button>
                      </div>
                    </div>
                  </article>`;
                })
                .join('')}
            </div>`
          : renderEmptyState({
              iconName: 'key',
              title: '找不到符合條件的遊戲',
              desc: '試著清除搜尋關鍵字，或放寬縣市與難度篩選。',
            })
        : filteredStores.length
          ? `<div class="escape-grid">
              ${filteredStores
                .map((store) => {
                  const posterGame = state.escapeGames.find((g) => g.storeId === store.id);
                  return `<article class="card store-card">
                    <button type="button" style="display:block;width:100%;text-align:left;padding:0" data-open-store="${escapeHtml(store.id)}">
                      ${
                        store.cover
                          ? `<div class="store-card-media media-frame">${renderSafeImg(store.cover, store.name)}</div>`
                          : `<div class="game-poster" style="background:linear-gradient(135deg,#1C252E 0%,${escapeHtml(store.accent || '#0F766E')} 100%)">
                              <div class="game-poster-sub">${escapeHtml(store.city)}</div>
                              <div class="game-poster-title">${escapeHtml(store.name)}</div>
                              <div class="game-poster-sub">收錄 ${store.gameCount} 款主題</div>
                            </div>`
                      }
                    </button>
                    <div class="store-card-body">
                      <div class="meta-line">
                        <span>${escapeHtml(store.city)}</span>
                        <span class="meta-sep">·</span>
                        <span>${store.gameCount} 款遊戲</span>
                      </div>
                      <h2 class="trip-card-title">${escapeHtml(store.name)}</h2>
                      <p class="text-secondary" style="font-size:var(--text-sm);line-height:1.5">${escapeHtml(store.intro)}</p>
                      <div class="meta-line" style="margin-top:auto">${icon('mapPin', 13)} ${escapeHtml(store.address)}</div>
                      <div style="display:flex;justify-content:flex-end;padding-top:6px">
                        <button type="button" class="btn btn-secondary btn-sm" data-open-store="${escapeHtml(store.id)}">查看店家</button>
                      </div>
                    </div>
                  </article>`;
                })
                .join('')}
            </div>`
          : renderEmptyState({
              iconName: 'key',
              title: '找不到符合條件的店家',
              desc: '請嘗試切換其他縣市篩選或關鍵字。',
            })
    }
  `;
}

export function openGameDetailModal(gameId) {
  const state = getState();
  const game = state.escapeGames.find((g) => g.id === gameId);
  if (!game) return;
  const store = state.escapeStores.find((s) => s.id === game.storeId);
  const playedRecords = state.escapeRecords.filter((r) => r.gameId === game.id);

  openModal({
    title: game.name,
    size: 'lg',
    bodyHtml: `
      <div style="display:flex;flex-direction:column;gap:16px">
        ${
          game.hasPhoto && store?.cover
            ? `<div class="media-frame" style="aspect-ratio:16/8;border-radius:var(--radius-sm)">${renderSafeImg(store.cover, game.name)}</div>`
            : `<div style="border-radius:var(--radius-sm);overflow:hidden">${renderEscapePoster(game, store ? store.name : '')}</div>`
        }
        <div class="meta-line" style="font-size:var(--text-sm);color:var(--text-secondary)">
          <span>${escapeHtml(store ? `${store.name}（${store.city}）` : '')}</span>
          <span class="meta-sep">·</span>
          <span>主題：${escapeHtml(game.theme)}</span>
          <span class="meta-sep">·</span>
          <span>難度：${escapeHtml(game.difficulty)}</span>
          <span class="meta-sep">·</span>
          <span>${escapeHtml(game.players)}</span>
          <span class="meta-sep">·</span>
          <span>${escapeHtml(game.duration)}</span>
        </div>
        <p style="font-size:var(--text-sm);line-height:1.7;color:var(--text-secondary)">${escapeHtml(game.intro)}</p>
        <div style="padding-top:12px;border-top:1px solid var(--border);font-size:var(--text-sm)">
          <strong>好友團隊紀錄：</strong>
          ${playedRecords.length ? `已遊玩 ${playedRecords.length} 次（破關 ${playedRecords.filter((r) => r.escaped).length} 次）` : '尚未有破關紀錄'}
        </div>
      </div>
    `,
    footerHtml: `
      <button type="button" class="btn btn-secondary" data-jump-store="${escapeHtml(game.storeId)}">查看所屬店家</button>
      <button type="button" class="btn btn-primary" data-log-game="${escapeHtml(game.id)}">新增破關紀錄</button>
    `,
    onMount: (dialog) => {
      dialog.querySelector('[data-jump-store]')?.addEventListener('click', () => {
        closeModal();
        openStoreDetailModal(game.storeId);
      });
      dialog.querySelector('[data-log-game]')?.addEventListener('click', () => {
        closeModal();
        window.dispatchEvent(new CustomEvent('tripmate:open-record', { detail: { gameId: game.id } }));
      });
    },
  });
}

export function openStoreDetailModal(storeId) {
  const state = getState();
  const store = state.escapeStores.find((s) => s.id === storeId);
  if (!store) return;
  const games = state.escapeGames.filter((g) => g.storeId === store.id);

  openModal({
    title: store.name,
    size: 'lg',
    bodyHtml: `
      <div style="display:flex;flex-direction:column;gap:16px">
        <div class="meta-line" style="font-size:var(--text-sm);color:var(--text-secondary)">
          <span>${escapeHtml(store.city)}</span>
          <span class="meta-sep">·</span>
          <span>${icon('mapPin', 14)} ${escapeHtml(store.address)}</span>
        </div>
        <p style="font-size:var(--text-sm);line-height:1.65;color:var(--text-secondary)">${escapeHtml(store.intro)}</p>
        <div>
          <h3 class="card-title" style="font-size:var(--text-sm);margin-bottom:10px">店內遊戲主題（${games.length}）</h3>
          ${games
            .map(
              (g) => `<div class="list-row">
                <div class="list-row-main">
                  <div class="list-row-title">${escapeHtml(g.name)}</div>
                  <div class="meta-line">${escapeHtml(g.theme)} · ${escapeHtml(g.difficulty)} · ${escapeHtml(g.players)} · ${escapeHtml(g.duration)}</div>
                </div>
                <button type="button" class="btn btn-secondary btn-sm" data-modal-game="${escapeHtml(g.id)}">查看主題</button>
              </div>`
            )
            .join('')}
        </div>
      </div>
    `,
    footerHtml: `<button type="button" class="btn btn-primary" data-close-modal>關閉</button>`,
    onMount: (dialog) => {
      dialog.querySelectorAll('[data-modal-game]').forEach((btn) => {
        btn.addEventListener('click', () => {
          closeModal();
          openGameDetailModal(btn.dataset.modalGame);
        });
      });
    },
  });
}
