/**
 * TripMate Main Application Shell & Client-Side Router
 * Pure HTML5 + CSS3 + Vanilla JavaScript ES Modules
 */
import { brandMarkSvg, icon } from './icons.js';
import {
  applyAppearance,
  getCurrentUser,
  getState,
  markAllNotificationsRead,
  markNotificationRead,
  subscribe,
} from './store.js';
import { closeModal, escapeHtml, renderAvatar } from './ui.js';

import { renderDashboard } from './pages/dashboard.js';
import { confirmDeleteTrip, openTripModal, renderTrips, setTripFilter } from './pages/trips.js';
import { renderTripDetail, setTripDetailTab } from './pages/tripDetail.js';
import {
  confirmDeleteActivity,
  openActivityDetailModal,
  openActivityModal,
  renderActivities,
  setActivityTripFilter,
} from './pages/activities.js';
import { openMemoryLightbox, openUploadModal, renderMemories, setAlbumFilter } from './pages/memories.js';
import {
  confirmDeleteExpense,
  handleToggleSettle,
  openExpenseModal,
  renderExpenses,
  setExpenseTrip,
} from './pages/expenses.js';
import {
  openGameDetailModal,
  openStoreDetailModal,
  renderEscapeRooms,
  setEscapeFilter,
} from './pages/escapeRooms.js';
import {
  confirmDeleteEscapeRecord,
  openEscapeRecordModal,
  renderEscapeRecords,
} from './pages/escapeRecords.js';
import { renderRankings, setRankingMetric } from './pages/rankings.js';
import { openFriendDetailModal, renderFriends } from './pages/friends.js';
import {
  handleCopySuggestion,
  handleVoteSuggestion,
  openNewSuggestionModal,
  openSuggestionDetailModal,
  renderSuggestions,
  setSuggestionFilter,
} from './pages/suggestions.js';
import { bindSettingsEvents, renderSettings } from './pages/settings.js';
import { moveActivityOrder } from './store.js';

const NAV_GROUPS = [
  {
    label: '出遊核心',
    items: [
      { id: 'dashboard', label: '首頁', icon: 'home' },
      { id: 'trips', label: '出遊管理', icon: 'compass' },
      { id: 'activities', label: '活動安排', icon: 'calendar' },
      { id: 'memories', label: '照片與影片', icon: 'image' },
      { id: 'expenses', label: '費用與分帳', icon: 'wallet' },
    ],
  },
  {
    label: '密室與社群',
    items: [
      { id: 'escape-rooms', label: '密室資料庫', icon: 'key' },
      { id: 'escape-records', label: '破關紀錄', icon: 'flag' },
      { id: 'rankings', label: '排行榜', icon: 'trophy' },
      { id: 'friends', label: '好友管理', icon: 'users' },
    ],
  },
  {
    label: '原型與設定',
    items: [
      { id: 'suggestions', label: '功能提案', icon: 'lightbulb' },
      { id: 'settings', label: '個人設定', icon: 'settings' },
    ],
  },
];

const PAGE_TITLES = {
  dashboard: '首頁總覽',
  trips: '出遊管理',
  'trip-detail': '出遊詳細',
  activities: '活動管理',
  memories: '照片與影片',
  expenses: '費用與分帳',
  'escape-rooms': '密室逃脫資料庫',
  'escape-records': '破關紀錄',
  rankings: '排行榜',
  friends: '好友管理',
  suggestions: '功能提案',
  settings: '個人設定',
};

const MOBILE_PRIMARY_TABS = [
  { id: 'dashboard', label: '首頁', icon: 'home' },
  { id: 'trips', label: '出遊', icon: 'compass' },
  { id: 'expenses', label: '分帳', icon: 'wallet' },
  { id: 'suggestions', label: '提案', icon: 'lightbulb' },
];

let currentPage = 'dashboard';
let currentTripId = null;
let notifOpen = false;
let mobileDrawerOpen = false;

const appRoot = document.getElementById('app');

function navigate(page, opts = {}) {
  currentPage = page;
  if (opts.tripId) currentTripId = opts.tripId;
  if (opts.tripTab) setTripDetailTab(opts.tripTab);
  notifOpen = false;
  mobileDrawerOpen = false;
  window.scrollTo({ top: 0, behavior: 'auto' });
  render();
}

function renderSidebar(me, unreadCount) {
  const activeKey = currentPage === 'trip-detail' ? 'trips' : currentPage;
  return `
    <aside class="sidebar" aria-label="主要導覽">
      <button type="button" class="brand-link" data-nav="dashboard" aria-label="TripMate 首頁">
        ${brandMarkSvg(32)}
        <span class="brand-name">TripMate</span>
      </button>

      ${NAV_GROUPS.map(
        (group) => `<nav class="nav-section" aria-label="${escapeHtml(group.label)}">
          <div class="nav-section-label">${escapeHtml(group.label)}</div>
          ${group.items
            .map(
              (item) => `<button type="button" class="nav-item ${activeKey === item.id ? 'is-active' : ''}" data-nav="${escapeHtml(item.id)}" ${activeKey === item.id ? 'aria-current="page"' : ''} title="${escapeHtml(item.label)}">
                ${icon(item.icon, 18)}
                <span class="nav-item-label">${escapeHtml(item.label)}</span>
                ${item.id === 'suggestions' ? `<span class="nav-item-count">${getState().suggestions.length}</span>` : ''}
              </button>`
            )
            .join('')}
        </nav>`
      ).join('')}

      <div class="sidebar-footer">
        <button type="button" class="persona-chip" data-nav="settings" title="切換身份或個人設定">
          ${renderAvatar(me, 'sm')}
          <span class="persona-info">
            <span class="persona-name truncate">${escapeHtml(me.name)}</span>
            <span class="persona-role truncate">原型身份 · 點擊切換</span>
          </span>
        </button>
      </div>
    </aside>
  `;
}

function renderTopbar(me, unreadCount) {
  return `
    <header class="topbar">
      <div class="topbar-left">
        <div class="topbar-mobile-brand">
          ${brandMarkSvg(26)}
          <span class="topbar-mobile-name">TripMate</span>
        </div>
        <div class="topbar-title-group">
          <span class="topbar-title">${escapeHtml(PAGE_TITLES[currentPage] || 'TripMate')}</span>
        </div>
      </div>
      <div class="topbar-actions">
        <button type="button" class="icon-btn" data-toggle-notif aria-label="通知中心（${unreadCount} 則未讀）" aria-expanded="${notifOpen}">
          ${icon('bell', 20)}
          ${unreadCount > 0 ? `<span class="icon-btn-count">${unreadCount}</span>` : ''}
        </button>
        <button type="button" class="icon-btn" data-nav="settings" aria-label="個人設定與頭像" style="padding:0">
          ${renderAvatar(me, 'sm')}
        </button>
      </div>
    </header>
  `;
}

function renderBottomNav() {
  const activeKey = currentPage === 'trip-detail' ? 'trips' : currentPage;
  const inPrimary = MOBILE_PRIMARY_TABS.some((t) => t.id === activeKey);
  return `
    <nav class="bottom-nav" aria-label="底部主導覽">
      ${MOBILE_PRIMARY_TABS.map(
        (t) => `<button type="button" class="bottom-nav-item ${activeKey === t.id ? 'is-active' : ''}" data-nav="${escapeHtml(t.id)}" ${activeKey === t.id ? 'aria-current="page"' : ''}>
          ${icon(t.icon, 20)}
          <span>${escapeHtml(t.label)}</span>
        </button>`
      ).join('')}
      <button type="button" class="bottom-nav-item ${!inPrimary || mobileDrawerOpen ? 'is-active' : ''}" data-toggle-drawer aria-expanded="${mobileDrawerOpen}">
        ${icon('menu', 20)}
        <span>更多</span>
      </button>
    </nav>
  `;
}

function renderOverlays() {
  const state = getState();
  let html = '';

  if (notifOpen) {
    html += `
      <div class="notif-panel" role="region" aria-label="通知列表">
        <div class="notif-head">
          <strong style="font-size:var(--text-sm)">通知（原型示意）</strong>
          <button type="button" class="card-link" data-mark-all-read>全部已讀</button>
        </div>
        <div class="notif-list">
          ${state.notifications
            .map(
              (n) => `<button type="button" class="notif-item ${!n.read ? 'is-unread' : ''}" data-read-notif="${escapeHtml(n.id)}" data-target="${escapeHtml(n.target || 'dashboard')}">
                <span class="notif-title">${escapeHtml(n.title)}</span>
                <span class="notif-body">${escapeHtml(n.body)}</span>
                <span class="notif-time">${escapeHtml(n.time)}</span>
              </button>`
            )
            .join('')}
        </div>
      </div>
    `;
  }

  if (mobileDrawerOpen) {
    const activeKey = currentPage === 'trip-detail' ? 'trips' : currentPage;
    const allItems = NAV_GROUPS.flatMap((g) => g.items);
    html += `
      <div class="drawer-backdrop" data-close-drawer></div>
      <div class="mobile-drawer" role="dialog" aria-modal="true" aria-label="所有功能頁面">
        <div class="drawer-handle"></div>
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px">
          <strong style="font-size:var(--text-md)">所有頁面</strong>
          <button type="button" class="icon-btn" style="width:36px;height:36px" data-close-drawer aria-label="關閉選單">${icon('x', 18)}</button>
        </div>
        <div class="drawer-grid">
          ${allItems
            .map(
              (item) => `<button type="button" class="drawer-item ${activeKey === item.id ? 'is-active' : ''}" data-nav="${escapeHtml(item.id)}">
                ${icon(item.icon, 18)}
                <span>${escapeHtml(item.label)}</span>
              </button>`
            )
            .join('')}
        </div>
      </div>
    `;
  }

  return html;
}

function renderActivePage() {
  switch (currentPage) {
    case 'dashboard':
      return renderDashboard();
    case 'trips':
      return renderTrips();
    case 'trip-detail':
      return renderTripDetail(currentTripId);
    case 'activities':
      return renderActivities();
    case 'memories':
      return renderMemories();
    case 'expenses':
      return renderExpenses();
    case 'escape-rooms':
      return renderEscapeRooms();
    case 'escape-records':
      return renderEscapeRecords();
    case 'rankings':
      return renderRankings();
    case 'friends':
      return renderFriends();
    case 'suggestions':
      return renderSuggestions();
    case 'settings':
      return renderSettings();
    default:
      return renderDashboard();
  }
}

function render() {
  const state = getState();
  const me = getCurrentUser();
  const unreadCount = state.notifications.filter((n) => !n.read).length;

  // Preserve search focus when typing in escape room search
  const activeEl = document.activeElement;
  const keepEscapeSearchFocus = activeEl?.matches?.('[data-escape-search]');
  const selectionStart = keepEscapeSearchFocus ? activeEl.selectionStart : 0;

  appRoot.innerHTML = `
    ${renderSidebar(me, unreadCount)}
    <div class="main-area">
      ${renderTopbar(me, unreadCount)}
      <main class="page-container" id="main-content">
        ${renderActivePage()}
      </main>
    </div>
    ${renderBottomNav()}
    ${renderOverlays()}
  `;

  if (currentPage === 'settings') {
    bindSettingsEvents(appRoot);
  }

  if (keepEscapeSearchFocus) {
    const inp = appRoot.querySelector('[data-escape-search]');
    if (inp) {
      inp.focus();
      try {
        inp.setSelectionRange(selectionStart, selectionStart);
      } catch {
        // ignore
      }
    }
  }
}

/* ==================== Event Delegation ==================== */
appRoot.addEventListener('click', (e) => {
  const target = e.target.closest('button, [data-close-drawer]');

  // Close notification panel when clicking outside it
  if (notifOpen && !e.target.closest('.notif-panel') && !e.target.closest('[data-toggle-notif]')) {
    notifOpen = false;
    render();
    if (!target) return;
  }

  if (!target) return;

  if (target.dataset.nav) {
    navigate(target.dataset.nav);
    return;
  }

  if (target.hasAttribute('data-toggle-notif')) {
    notifOpen = !notifOpen;
    mobileDrawerOpen = false;
    render();
    return;
  }

  if (target.hasAttribute('data-mark-all-read')) {
    markAllNotificationsRead();
    return;
  }

  if (target.dataset.readNotif) {
    markNotificationRead(target.dataset.readNotif);
    if (target.dataset.target) navigate(target.dataset.target);
    return;
  }

  if (target.hasAttribute('data-toggle-drawer')) {
    mobileDrawerOpen = !mobileDrawerOpen;
    notifOpen = false;
    render();
    return;
  }

  if (target.hasAttribute('data-close-drawer')) {
    mobileDrawerOpen = false;
    render();
    return;
  }

  /* Trips */
  if (target.dataset.action === 'new-trip') {
    openTripModal(null);
    return;
  }

  if (target.dataset.tripFilter) {
    setTripFilter(target.dataset.tripFilter);
    render();
    return;
  }

  if (target.dataset.openTrip) {
    setTripDetailTab('overview');
    navigate('trip-detail', { tripId: target.dataset.openTrip });
    return;
  }

  if (target.dataset.editTrip) {
    const trip = getState().trips.find((t) => t.id === target.dataset.editTrip);
    if (trip) openTripModal(trip);
    return;
  }

  if (target.dataset.deleteTrip) {
    confirmDeleteTrip(target.dataset.deleteTrip, () => {
      if (currentPage === 'trip-detail') navigate('trips');
    });
    return;
  }

  if (target.dataset.tripTab) {
    setTripDetailTab(target.dataset.tripTab);
    render();
    return;
  }

  /* Activities */
  if (target.hasAttribute('data-new-activity')) {
    openActivityModal(null, target.dataset.newActivity || currentTripId || '');
    return;
  }

  if (target.dataset.openActivity) {
    openActivityDetailModal(target.dataset.openActivity);
    return;
  }

  if (target.dataset.editActivity) {
    const act = getState().activities.find((a) => a.id === target.dataset.editActivity);
    if (act) openActivityModal(act, act.tripId);
    return;
  }

  if (target.dataset.deleteActivity) {
    confirmDeleteActivity(target.dataset.deleteActivity);
    return;
  }

  if (target.dataset.moveAct) {
    moveActivityOrder(target.dataset.moveAct, target.dataset.dir);
    return;
  }

  /* Memories */
  if (target.dataset.albumFilter) {
    setAlbumFilter(target.dataset.albumFilter);
    render();
    return;
  }

  if (target.dataset.openMemory) {
    openMemoryLightbox(target.dataset.openMemory);
    return;
  }

  if (target.hasAttribute('data-open-upload')) {
    openUploadModal(target.dataset.openUpload || currentTripId || '', render);
    return;
  }

  /* Expenses */
  if (target.hasAttribute('data-new-expense')) {
    openExpenseModal(target.dataset.newExpense || '');
    return;
  }

  if (target.dataset.jumpExpense) {
    setExpenseTrip(target.dataset.jumpExpense);
    navigate('expenses');
    return;
  }

  if (target.dataset.editExpense) {
    const exp = getState().expenses.find((item) => item.id === target.dataset.editExpense);
    if (exp) openExpenseModal(exp.tripId, exp);
    return;
  }

  if (target.dataset.deleteExpense) {
    confirmDeleteExpense(target.dataset.deleteExpense);
    return;
  }

  if (target.dataset.toggleSettle) {
    handleToggleSettle(target.dataset.toggleSettle);
    return;
  }

  /* Escape Rooms & Records */
  if (target.dataset.escapeView) {
    setEscapeFilter({ view: target.dataset.escapeView });
    render();
    return;
  }

  if (target.dataset.openGame) {
    openGameDetailModal(target.dataset.openGame);
    return;
  }

  if (target.dataset.openStore) {
    openStoreDetailModal(target.dataset.openStore);
    return;
  }

  if (target.hasAttribute('data-new-record')) {
    openEscapeRecordModal(target.dataset.newRecord || '');
    return;
  }

  if (target.dataset.editRecord) {
    const rec = getState().escapeRecords.find((r) => r.id === target.dataset.editRecord);
    if (rec) openEscapeRecordModal(rec.gameId, rec);
    return;
  }

  if (target.dataset.deleteRecord) {
    confirmDeleteEscapeRecord(target.dataset.deleteRecord);
    return;
  }

  /* Rankings */
  if (target.dataset.rankMetric) {
    setRankingMetric(target.dataset.rankMetric);
    render();
    return;
  }

  /* Friends */
  if (target.dataset.openFriend) {
    openFriendDetailModal(target.dataset.openFriend);
    return;
  }

  /* Feature Suggestions */
  if (target.hasAttribute('data-new-suggestion')) {
    openNewSuggestionModal();
    return;
  }

  if (target.dataset.sugStatus) {
    setSuggestionFilter({ status: target.dataset.sugStatus });
    render();
    return;
  }

  if (target.dataset.voteSug) {
    handleVoteSuggestion(target.dataset.voteSug, target.dataset.voteChoice);
    return;
  }

  if (target.dataset.openSug) {
    openSuggestionDetailModal(target.dataset.openSug);
    return;
  }

  if (target.dataset.copySug) {
    handleCopySuggestion(target.dataset.copySug);
  }
});

appRoot.addEventListener('change', (e) => {
  const t = e.target;
  if (t.matches('[data-activity-trip-filter]')) {
    setActivityTripFilter(t.value);
    render();
  } else if (t.matches('[data-expense-trip-select]')) {
    setExpenseTrip(t.value);
    render();
  } else if (t.matches('[data-escape-city]')) {
    setEscapeFilter({ city: t.value });
    render();
  } else if (t.matches('[data-escape-difficulty]')) {
    setEscapeFilter({ difficulty: t.value });
    render();
  } else if (t.matches('[data-sug-category]')) {
    setSuggestionFilter({ category: t.value });
    render();
  }
});

appRoot.addEventListener('input', (e) => {
  if (e.target.matches('[data-escape-search]')) {
    setEscapeFilter({ q: e.target.value });
    render();
  }
});

// Cross-modal navigation custom events
window.addEventListener('tripmate:open-trip', (e) => {
  closeModal();
  setTripDetailTab('overview');
  navigate('trip-detail', { tripId: e.detail.tripId });
});

window.addEventListener('tripmate:open-record', (e) => {
  openEscapeRecordModal(e.detail.gameId);
});

// Re-render on store mutations
subscribe(() => {
  render();
});

// Boot
applyAppearance();
render();
