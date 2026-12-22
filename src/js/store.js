/**
 * Client-side State Store with localStorage Persistence
 * Prototype only: no backend, no real cloud sync.
 */
import { cloneInitialData } from './data.js';

const STORAGE_KEY = 'tripmate_prototype_v1';

let state = loadState();
const listeners = new Set();

function loadState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return cloneInitialData();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.friends) || !Array.isArray(parsed.trips)) {
      return cloneInitialData();
    }
    return parsed;
  } catch {
    return cloneInitialData();
  }
}

function saveState() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted preview browsers
  }
}

function emit() {
  saveState();
  applyAppearance();
  listeners.forEach((fn) => fn(state));
}

export function applyAppearance() {
  const root = document.documentElement;
  const theme = state.settings?.theme || 'light';
  root.classList.toggle('theme-dark', theme === 'dark');
  root.classList.toggle('density-compact', Boolean(state.settings?.compactMode));
}

export function getState() {
  return state;
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getCurrentUser() {
  return state.friends.find((f) => f.id === state.currentUserId) || state.friends[0];
}

export function getFriendById(id) {
  return state.friends.find((f) => f.id === id) || null;
}

export function resetAllData() {
  state = cloneInitialData();
  emit();
}

export function uid(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

/* ==================== Mutations ==================== */

export function pushNotification(title, body, target = 'dashboard') {
  state.notifications.unshift({
    id: uid('n'),
    title,
    body,
    time: '剛剛',
    read: false,
    target,
  });
  state.notifications = state.notifications.slice(0, 15);
}

export function markAllNotificationsRead() {
  state.notifications.forEach((n) => {
    n.read = true;
  });
  emit();
}

export function markNotificationRead(id) {
  const n = state.notifications.find((item) => item.id === id);
  if (n) n.read = true;
  emit();
}

export function setCurrentUser(friendId) {
  if (state.friends.some((f) => f.id === friendId)) {
    state.currentUserId = friendId;
    emit();
  }
}

export function updateProfile(friendId, patch) {
  const target = state.friends.find((f) => f.id === friendId);
  if (!target) return;
  if (patch.name) target.name = patch.name.trim();
  if (patch.nickname) {
    target.nickname = patch.nickname.trim();
    target.initial = target.nickname.slice(0, 1) || target.initial;
  }
  if (typeof patch.bio === 'string') target.bio = patch.bio.trim();
  if (patch.color) target.color = patch.color;
  if (typeof patch.favoriteSpot === 'string') target.favoriteSpot = patch.favoriteSpot.trim();
  emit();
}

export function updateSettings(patch) {
  state.settings = { ...state.settings, ...patch };
  emit();
}

/* Trips */
export function saveTrip(tripData) {
  const me = getCurrentUser();
  if (tripData.id) {
    const idx = state.trips.findIndex((t) => t.id === tripData.id);
    if (idx >= 0) {
      state.trips[idx] = { ...state.trips[idx], ...tripData };
      pushNotification(`更新了「${tripData.title}」`, '出遊資訊已在本機更新', 'trips');
    }
  } else {
    const newTrip = {
      id: uid('t'),
      title: tripData.title,
      startDate: tripData.startDate,
      endDate: tripData.endDate,
      location: tripData.location,
      status: tripData.status || 'planning',
      cover: tripData.cover,
      summary: tripData.summary || '',
      memberIds: tripData.memberIds,
    };
    state.trips.unshift(newTrip);
    state.activityFeed.unshift({
      id: uid('fd'),
      userId: me.id,
      text: `建立了新出遊「${newTrip.title}」`,
      time: '剛剛',
      tripId: newTrip.id,
    });
    pushNotification(`建立新出遊「${newTrip.title}」`, `${newTrip.memberIds.length} 位好友參加`, 'trips');
    emit();
    return newTrip;
  }
  emit();
  return tripData;
}

export function deleteTrip(tripId) {
  const target = state.trips.find((t) => t.id === tripId);
  state.trips = state.trips.filter((t) => t.id !== tripId);
  state.activities = state.activities.filter((a) => a.tripId !== tripId);
  state.expenses = state.expenses.filter((e) => e.tripId !== tripId);
  state.memories = state.memories.filter((m) => m.tripId !== tripId);
  if (target) {
    pushNotification(`已移除出遊「${target.title}」`, '僅於此原型本機環境移除', 'trips');
  }
  emit();
}

/* Activities */
export function saveActivity(actData) {
  const me = getCurrentUser();
  if (actData.id) {
    const idx = state.activities.findIndex((a) => a.id === actData.id);
    if (idx >= 0) {
      state.activities[idx] = { ...state.activities[idx], ...actData };
    }
  } else {
    const existing = state.activities.filter((a) => a.tripId === actData.tripId);
    const maxOrder = existing.reduce((m, a) => Math.max(m, Number(a.order) || 0), 0);
    state.activities.push({
      id: uid('a'),
      tripId: actData.tripId,
      title: actData.title,
      date: actData.date,
      startTime: actData.startTime,
      endTime: actData.endTime,
      location: actData.location,
      mapLabel: actData.mapLabel || '展示座標（非真實 API）',
      participantIds: actData.participantIds,
      note: actData.note || '',
      reminderMinutes: Number(actData.reminderMinutes) || 30,
      order: maxOrder + 1,
    });
    state.activityFeed.unshift({
      id: uid('fd'),
      userId: me.id,
      text: `新增活動「${actData.title}」`,
      time: '剛剛',
      tripId: actData.tripId,
    });
    pushNotification(`新增活動「${actData.title}」`, `提醒：活動前 ${actData.reminderMinutes} 分鐘`, 'activities');
  }
  emit();
}

export function deleteActivity(activityId) {
  state.activities = state.activities.filter((a) => a.id !== activityId);
  emit();
}

export function moveActivityOrder(activityId, direction) {
  const target = state.activities.find((a) => a.id === activityId);
  if (!target) return;
  const group = state.activities
    .filter((a) => a.tripId === target.tripId)
    .sort((a, b) => (a.order || 0) - (b.order || 0));
  const idx = group.findIndex((a) => a.id === activityId);
  const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (idx < 0 || swapIdx < 0 || swapIdx >= group.length) return;
  const temp = group[idx].order;
  group[idx].order = group[swapIdx].order;
  group[swapIdx].order = temp;
  if (group[idx].order === group[swapIdx].order) {
    group.forEach((item, i) => {
      item.order = i + 1;
    });
  }
  emit();
}

/* Memories */
export function addMemory(memData) {
  const me = getCurrentUser();
  state.memories.unshift({
    id: uid('m'),
    tripId: memData.tripId,
    title: memData.title,
    type: memData.type || 'photo',
    src: memData.src,
    duration: memData.duration || '',
    uploaderId: me.id,
    date: memData.date || '2026-12-22',
    note: memData.note || '原型展示新增項目（僅本機保存）',
  });
  emit();
}

export function deleteMemory(memoryId) {
  state.memories = state.memories.filter((m) => m.id !== memoryId);
  emit();
}

/* Expenses */
export function saveExpense(expData) {
  const me = getCurrentUser();
  if (expData.id) {
    const idx = state.expenses.findIndex((e) => e.id === expData.id);
    if (idx >= 0) {
      state.expenses[idx] = { ...state.expenses[idx], ...expData };
    }
  } else {
    state.expenses.unshift({
      id: uid('e'),
      tripId: expData.tripId,
      title: expData.title,
      amount: Math.round(Number(expData.amount) || 0),
      payerId: expData.payerId,
      splitType: expData.splitType,
      splitMap: expData.splitMap,
      date: expData.date || '2026-12-22',
      note: expData.note || '',
    });
    state.activityFeed.unshift({
      id: uid('fd'),
      userId: me.id,
      text: `新增支出「${expData.title}」NT$${Math.round(Number(expData.amount)).toLocaleString('en-US')}`,
      time: '剛剛',
      tripId: expData.tripId,
    });
    pushNotification(`新增支出「${expData.title}」`, `金額 NT$${Math.round(Number(expData.amount)).toLocaleString('en-US')}`, 'expenses');
  }
  emit();
}

export function deleteExpense(expenseId) {
  state.expenses = state.expenses.filter((e) => e.id !== expenseId);
  emit();
}

export function toggleTransferSettled(transferKey) {
  const next = !state.settledTransfers[transferKey];
  state.settledTransfers[transferKey] = next;
  if (next) {
    pushNotification('已完成一筆分帳確認', '帳務狀態更新為「已結清」', 'expenses');
  }
  emit();
}

/* Escape Records */
export function saveEscapeRecord(recData) {
  const me = getCurrentUser();
  if (recData.id) {
    const idx = state.escapeRecords.findIndex((r) => r.id === recData.id);
    if (idx >= 0) {
      state.escapeRecords[idx] = { ...state.escapeRecords[idx], ...recData };
    }
  } else {
    state.escapeRecords.unshift({
      id: uid('er'),
      gameId: recData.gameId,
      storeId: recData.storeId,
      tripId: recData.tripId || '',
      playedDate: recData.playedDate,
      participantIds: recData.participantIds,
      escaped: Boolean(recData.escaped),
      elapsedTime: recData.elapsedTime || '—',
      note: recData.note || '',
      photo: recData.photo || null,
    });
    state.activityFeed.unshift({
      id: uid('fd'),
      userId: me.id,
      text: `登錄了新的密室破關紀錄（${recData.escaped ? '破關成功' : '挑戰未果'}）`,
      time: '剛剛',
      tripId: recData.tripId || '',
    });
  }
  emit();
}

export function deleteEscapeRecord(recordId) {
  state.escapeRecords = state.escapeRecords.filter((r) => r.id !== recordId);
  emit();
}

/* Suggestions */
export function addSuggestion(sugData) {
  const me = getCurrentUser();
  const item = {
    id: uid('sg'),
    title: sugData.title.trim(),
    category: sugData.category,
    status: 'discussing',
    authorId: me.id,
    date: '2026-12-22',
    description: sugData.description.trim(),
    reason: sugData.reason.trim(),
    scenario: sugData.scenario.trim(),
    votes: { want: 1, skip: 0, discuss: 0 },
    userVotes: { [me.id]: 'want' },
  };
  state.suggestions.unshift(item);
  pushNotification(`新功能提案「${item.title}」`, '已儲存於此瀏覽器原型討論區', 'suggestions');
  emit();
  return item;
}

export function voteSuggestion(suggestionId, choice) {
  const me = getCurrentUser();
  const item = state.suggestions.find((s) => s.id === suggestionId);
  if (!item) return;
  if (!item.userVotes) item.userVotes = {};
  if (!item.votes) item.votes = { want: 0, skip: 0, discuss: 0 };

  const prev = item.userVotes[me.id];
  if (prev === choice) {
    // Toggle off
    item.votes[prev] = Math.max(0, (item.votes[prev] || 0) - 1);
    delete item.userVotes[me.id];
  } else {
    if (prev) {
      item.votes[prev] = Math.max(0, (item.votes[prev] || 0) - 1);
    }
    item.votes[choice] = (item.votes[choice] || 0) + 1;
    item.userVotes[me.id] = choice;
  }
  emit();
}

export function updateSuggestionStatus(suggestionId, status) {
  const item = state.suggestions.find((s) => s.id === suggestionId);
  if (!item) return;
  item.status = status;
  emit();
}
