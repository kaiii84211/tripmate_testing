import { icon } from '../icons.js';
import { formatShortDate, getVisibleTripsForUser, getVisibleTripIds } from '../logic.js';
import { deleteActivity, getCurrentUser, getFriendById, getState, saveActivity } from '../store.js';
import {
  closeModal,
  escapeHtml,
  openConfirm,
  openModal,
  renderAvatar,
  renderAvatarStack,
  renderEmptyState,
  renderMockMap,
  showToast,
} from '../ui.js';

let selectedTripFilter = 'all';

export function setActivityTripFilter(tripId) {
  selectedTripFilter = tripId;
}

export function renderActivities() {
  const state = getState();
  const me = getCurrentUser();
  const visibleTrips = getVisibleTripsForUser(state.trips, me.id);
  const visibleIds = getVisibleTripIds(state.trips, me.id);

  if (selectedTripFilter !== 'all' && !visibleIds.has(selectedTripFilter)) {
    selectedTripFilter = 'all';
  }

  const list = state.activities
    .filter((a) => visibleIds.has(a.tripId))
    .filter((a) => selectedTripFilter === 'all' || a.tripId === selectedTripFilter)
    .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`) || (a.order || 0) - (b.order || 0));

  return `
    <div class="page-head">
      <div class="page-head-copy">
        <p class="page-kicker">共 ${list.length} 項活動（可個別設定參與成員與 15／30／60 分鐘前提醒）</p>
        <h1 class="page-heading">活動管理</h1>
      </div>
      <div class="page-head-actions">
        <button type="button" class="btn btn-primary" data-new-activity="${selectedTripFilter !== 'all' ? escapeHtml(selectedTripFilter) : ''}">${icon('plus', 16)} 新增活動</button>
      </div>
    </div>

    <div class="toolbar">
      <select class="form-select" style="max-width:260px" data-activity-trip-filter aria-label="篩選出遊">
        <option value="all" ${selectedTripFilter === 'all' ? 'selected' : ''}>全部出遊活動</option>
        ${visibleTrips
          .map(
            (t) => `<option value="${escapeHtml(t.id)}" ${selectedTripFilter === t.id ? 'selected' : ''}>${escapeHtml(t.title)}</option>`
          )
          .join('')}
      </select>
    </div>

    ${
      list.length
        ? `<div class="card">
            <div class="timeline">
              ${list
                .map((act, idx) => {
                  const trip = visibleTrips.find((t) => t.id === act.tripId);
                  return `<div class="timeline-item">
                    <div class="timeline-time">
                      <div>${escapeHtml(formatShortDate(act.date))}</div>
                      <div>${escapeHtml(act.startTime)}–${escapeHtml(act.endTime)}</div>
                    </div>
                    <div style="min-width:0">
                      <button type="button" class="timeline-title" style="text-align:left" data-open-activity="${escapeHtml(act.id)}">${escapeHtml(act.title)}</button>
                      <div class="meta-line" style="margin-top:4px">
                        <span>${escapeHtml(trip ? trip.title : '')}</span>
                        <span class="meta-sep">·</span>
                        <span>${icon('mapPin', 12)} ${escapeHtml(act.location)}</span>
                        <span class="meta-sep">·</span>
                        <span>${icon('clock', 12)} ${act.reminderMinutes} 分鐘前提醒</span>
                      </div>
                      ${act.note ? `<p class="timeline-note">${escapeHtml(act.note)}</p>` : ''}
                      <div style="margin-top:8px;display:flex;align-items:center;gap:8px">
                        ${renderAvatarStack(act.participantIds, 6, 'xs')}
                        <span class="text-muted" style="font-size:12px">${act.participantIds.length} 人參與</span>
                      </div>
                    </div>
                    <div class="timeline-actions">
                      <button type="button" class="icon-btn" style="width:32px;height:32px" data-move-act="${escapeHtml(act.id)}" data-dir="up" ${idx === 0 ? 'disabled style="width:32px;height:32px;opacity:0.35"' : ''} aria-label="上移 ${escapeHtml(act.title)}">${icon('arrowUp', 14)}</button>
                      <button type="button" class="icon-btn" style="width:32px;height:32px" data-move-act="${escapeHtml(act.id)}" data-dir="down" ${idx === list.length - 1 ? 'disabled style="width:32px;height:32px;opacity:0.35"' : ''} aria-label="下移 ${escapeHtml(act.title)}">${icon('arrowDown', 14)}</button>
                      <button type="button" class="icon-btn" style="width:32px;height:32px" data-edit-activity="${escapeHtml(act.id)}" aria-label="編輯 ${escapeHtml(act.title)}">${icon('edit', 14)}</button>
                      <button type="button" class="icon-btn" style="width:32px;height:32px;color:var(--danger)" data-delete-activity="${escapeHtml(act.id)}" aria-label="刪除 ${escapeHtml(act.title)}">${icon('trash', 14)}</button>
                    </div>
                  </div>`;
                })
                .join('')}
            </div>
          </div>`
        : renderEmptyState({
            iconName: 'calendar',
            title: '尚無活動安排',
            desc: '新增第一個行程活動，設定集合時間、參加成員與提醒。',
            actionLabel: '新增活動',
            actionAttr: 'data-new-activity=""',
          })
    }
  `;
}

export function openActivityDetailModal(activityId) {
  const state = getState();
  const act = state.activities.find((a) => a.id === activityId);
  if (!act) return;
  const trip = state.trips.find((t) => t.id === act.tripId);

  openModal({
    title: act.title,
    bodyHtml: `
      <div style="display:flex;flex-direction:column;gap:16px">
        <div class="meta-line" style="font-size:var(--text-sm);color:var(--text-secondary)">
          <span>${escapeHtml(trip ? trip.title : '')}</span>
          <span class="meta-sep">·</span>
          <span class="mono">${escapeHtml(formatShortDate(act.date))} ${escapeHtml(act.startTime)}–${escapeHtml(act.endTime)}</span>
        </div>
        ${renderMockMap(act.location, act.mapLabel)}
        <div>
          <h3 class="form-label" style="margin-bottom:6px">提醒設定</h3>
          <p style="font-size:var(--text-sm)">活動開始前 <strong>${act.reminderMinutes} 分鐘</strong> 提醒（原型示意，未連結真實推播）</p>
        </div>
        <div>
          <h3 class="form-label" style="margin-bottom:8px">參加成員（${act.participantIds.length} 人）</h3>
          <div style="display:flex;flex-wrap:wrap;gap:10px">
            ${act.participantIds
              .map((id) => {
                const f = getFriendById(id);
                return `<span style="display:inline-flex;align-items:center;gap:6px;font-size:var(--text-sm)">${renderAvatar(f, 'xs')}${escapeHtml(f ? f.nickname : '')}</span>`;
              })
              .join('')}
          </div>
        </div>
        ${act.note ? `<div><h3 class="form-label" style="margin-bottom:6px">活動備註</h3><p style="font-size:var(--text-sm);color:var(--text-secondary);line-height:1.6">${escapeHtml(act.note)}</p></div>` : ''}
      </div>
    `,
    footerHtml: `
      <button type="button" class="btn btn-danger-ghost" data-modal-del-act="${escapeHtml(act.id)}">刪除活動</button>
      <button type="button" class="btn btn-secondary" data-modal-edit-act="${escapeHtml(act.id)}">${icon('edit', 14)} 編輯</button>
      <button type="button" class="btn btn-primary" data-close-modal>關閉</button>
    `,
    onMount: (dialog) => {
      dialog.querySelector('[data-modal-edit-act]')?.addEventListener('click', () => {
        closeModal();
        openActivityModal(act, act.tripId);
      });
      dialog.querySelector('[data-modal-del-act]')?.addEventListener('click', () => {
        confirmDeleteActivity(act.id);
      });
    },
  });
}

export function openActivityModal(existingActivity = null, defaultTripId = '') {
  const state = getState();
  const me = getCurrentUser();
  const visibleTrips = getVisibleTripsForUser(state.trips, me.id);
  const isEdit = Boolean(existingActivity);
  const tripId = isEdit ? existingActivity.tripId : defaultTripId || (visibleTrips[0] && visibleTrips[0].id) || '';
  const targetTrip = visibleTrips.find((t) => t.id === tripId) || visibleTrips[0];
  const selectedIds = new Set(
    isEdit ? existingActivity.participantIds : targetTrip ? targetTrip.memberIds : state.friends.map((f) => f.id)
  );

  openModal({
    title: isEdit ? '編輯活動' : '新增活動',
    size: 'lg',
    bodyHtml: `
      <form id="activity-form" class="form-grid" novalidate>
        <div class="form-field form-field-full">
          <label class="form-label" for="act-trip">所屬出遊<span class="form-required">*</span></label>
          <select id="act-trip" name="tripId" class="form-select">
            ${visibleTrips
              .map(
                (t) => `<option value="${escapeHtml(t.id)}" ${t.id === tripId ? 'selected' : ''}>${escapeHtml(t.title)}</option>`
              )
              .join('')}
          </select>
        </div>
        <div class="form-field form-field-full">
          <label class="form-label" for="act-title">活動名稱<span class="form-required">*</span></label>
          <input id="act-title" name="title" class="form-input" type="text" required placeholder="例如：夕陽海岸咖啡廳" value="${escapeHtml(isEdit ? existingActivity.title : '')}" />
        </div>
        <div class="form-field">
          <label class="form-label" for="act-date">活動日期<span class="form-required">*</span></label>
          <input id="act-date" name="date" class="form-input" type="date" required value="${escapeHtml(isEdit ? existingActivity.date : targetTrip ? targetTrip.startDate : '2026-12-26')}" />
        </div>
        <div class="form-field">
          <label class="form-label" for="act-reminder">提醒時間</label>
          <select id="act-reminder" name="reminderMinutes" class="form-select">
            <option value="15" ${Number(isEdit ? existingActivity.reminderMinutes : 30) === 15 ? 'selected' : ''}>活動前 15 分鐘</option>
            <option value="30" ${Number(isEdit ? existingActivity.reminderMinutes : 30) === 30 ? 'selected' : ''}>活動前 30 分鐘</option>
            <option value="60" ${Number(isEdit ? existingActivity.reminderMinutes : 30) === 60 ? 'selected' : ''}>活動前 60 分鐘</option>
          </select>
        </div>
        <div class="form-field">
          <label class="form-label" for="act-start">開始時間<span class="form-required">*</span></label>
          <input id="act-start" name="startTime" class="form-input" type="time" required value="${escapeHtml(isEdit ? existingActivity.startTime : '14:00')}" />
        </div>
        <div class="form-field">
          <label class="form-label" for="act-end">結束時間</label>
          <input id="act-end" name="endTime" class="form-input" type="time" value="${escapeHtml(isEdit ? existingActivity.endTime : '15:30')}" />
        </div>
        <div class="form-field form-field-full">
          <label class="form-label" for="act-location">地點<span class="form-required">*</span></label>
          <input id="act-location" name="location" class="form-input" type="text" required placeholder="輸入景點名稱或地址（展示用，不呼叫真實 Google Maps API）" value="${escapeHtml(isEdit ? existingActivity.location : '')}" />
        </div>
        <div class="form-field form-field-full">
          <label class="form-label">活動參加者（可個別勾選）<span class="form-required">*</span></label>
          <div class="member-picker">
            ${state.friends
              .map((f) => {
                const checked = selectedIds.has(f.id);
                return `<label class="member-check ${checked ? 'is-selected' : ''}">
                  <input type="checkbox" name="participantIds" value="${escapeHtml(f.id)}" ${checked ? 'checked' : ''} />
                  ${renderAvatar(f, 'xs')}
                  <span class="truncate">${escapeHtml(f.nickname)}</span>
                </label>`;
              })
              .join('')}
          </div>
        </div>
        <div class="form-field form-field-full">
          <label class="form-label" for="act-note">備註</label>
          <textarea id="act-note" name="note" class="form-textarea" placeholder="集合提醒、訂位資訊或穿著建議...">${escapeHtml(isEdit ? existingActivity.note : '')}</textarea>
        </div>
        <p id="act-form-error" class="form-error form-field-full" style="display:none"></p>
      </form>
    `,
    footerHtml: `
      <button type="button" class="btn btn-secondary" data-close-modal>取消</button>
      <button type="submit" form="activity-form" class="btn btn-primary">${isEdit ? '儲存變更' : '新增活動'}</button>
    `,
    onMount: (dialog) => {
      const form = dialog.querySelector('#activity-form');
      const errorEl = dialog.querySelector('#act-form-error');
      form.querySelectorAll('input[name="participantIds"]').forEach((cb) => {
        cb.addEventListener('change', () => {
          cb.closest('.member-check')?.classList.toggle('is-selected', cb.checked);
        });
      });
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const title = String(fd.get('title') || '').trim();
        const location = String(fd.get('location') || '').trim();
        const date = String(fd.get('date') || '');
        const startTime = String(fd.get('startTime') || '');
        const endTime = String(fd.get('endTime') || startTime);
        const participantIds = fd.getAll('participantIds').map(String);

        if (!title || !location || !date || !startTime) {
          errorEl.textContent = '請填寫活動名稱、日期、開始時間與地點。';
          errorEl.style.display = 'block';
          return;
        }
        if (participantIds.length === 0) {
          errorEl.textContent = '請至少選擇一位活動參加者。';
          errorEl.style.display = 'block';
          return;
        }

        saveActivity({
          id: isEdit ? existingActivity.id : undefined,
          tripId: String(fd.get('tripId') || tripId),
          title,
          date,
          startTime,
          endTime,
          location,
          participantIds,
          reminderMinutes: Number(fd.get('reminderMinutes') || 30),
          note: String(fd.get('note') || '').trim(),
        });
        closeModal();
        showToast(isEdit ? '活動已更新' : `已新增「${title}」`, 'success');
      });
    },
  });
}

export function confirmDeleteActivity(activityId) {
  const act = getState().activities.find((a) => a.id === activityId);
  if (!act) return;
  openConfirm({
    title: '刪除活動',
    message: `確定要移除「${act.title}」嗎？`,
    onConfirm: () => {
      deleteActivity(activityId);
      showToast('活動已移除', 'success');
    },
  });
}
