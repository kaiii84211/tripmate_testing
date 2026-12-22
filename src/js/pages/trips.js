import { MEDIA_ASSETS } from '../data.js';
import { icon } from '../icons.js';
import {
  formatCurrency,
  formatDateRange,
  getVisibleTripsForUser,
} from '../logic.js';
import { deleteTrip, getCurrentUser, getState, saveTrip } from '../store.js';
import {
  closeModal,
  escapeHtml,
  openConfirm,
  openModal,
  renderAvatar,
  renderAvatarStack,
  renderEmptyState,
  renderSafeImg,
  renderTripStatus,
  showToast,
} from '../ui.js';

let activeFilter = 'all';

export function setTripFilter(filter) {
  activeFilter = filter;
}

export function renderTrips() {
  const state = getState();
  const me = getCurrentUser();
  const visible = getVisibleTripsForUser(state.trips, me.id);
  const filtered = activeFilter === 'all' ? visible : visible.filter((t) => t.status === activeFilter);
  const hiddenCount = state.trips.length - visible.length;

  return `
    <div class="page-head">
      <div class="page-head-copy">
        <p class="page-kicker">目前共有 ${visible.length} 趟參與中的出遊${hiddenCount > 0 ? `（另有 ${hiddenCount} 趟私人出遊已依權限隱藏）` : ''}</p>
        <h1 class="page-heading">出遊管理</h1>
      </div>
      <div class="page-head-actions">
        <button type="button" class="btn btn-primary" data-action="new-trip">${icon('plus', 16)} 建立出遊</button>
      </div>
    </div>

    <div class="toolbar">
      <div class="segmented" role="tablist" aria-label="出遊狀態篩選">
        <button type="button" class="segmented-btn ${activeFilter === 'all' ? 'is-active' : ''}" data-trip-filter="all">全部 (${visible.length})</button>
        <button type="button" class="segmented-btn ${activeFilter === 'upcoming' ? 'is-active' : ''}" data-trip-filter="upcoming">即將出發</button>
        <button type="button" class="segmented-btn ${activeFilter === 'planning' ? 'is-active' : ''}" data-trip-filter="planning">規劃中</button>
        <button type="button" class="segmented-btn ${activeFilter === 'completed' ? 'is-active' : ''}" data-trip-filter="completed">已結束</button>
      </div>
    </div>

    ${
      filtered.length
        ? `<div class="trips-grid">
            ${filtered
              .map((trip) => {
                const actCount = state.activities.filter((a) => a.tripId === trip.id).length;
                const photoCount = state.memories.filter((m) => m.tripId === trip.id).length;
                const totalCost = state.expenses
                  .filter((e) => e.tripId === trip.id)
                  .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
                return `<article class="card trip-card">
                  <button type="button" class="trip-card-media media-frame" data-open-trip="${escapeHtml(trip.id)}" aria-label="查看 ${escapeHtml(trip.title)}">
                    ${renderSafeImg(trip.cover, trip.title)}
                  </button>
                  <div class="trip-card-body">
                    <div class="meta-line">
                      ${renderTripStatus(trip.status)}
                      <span class="meta-sep">·</span>
                      <span class="tabular">${escapeHtml(formatDateRange(trip.startDate, trip.endDate))}</span>
                    </div>
                    <h2 class="trip-card-title">${escapeHtml(trip.title)}</h2>
                    <div class="meta-line">
                      <span>${icon('mapPin', 13)} ${escapeHtml(trip.location)}</span>
                    </div>
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
                      ${renderAvatarStack(trip.memberIds, 6, 'xs')}
                      <span class="text-muted" style="font-size:12px">${trip.memberIds.length} 人參加</span>
                    </div>
                    <div class="trip-card-stats">
                      <span>${actCount} 個活動 · ${photoCount} 張影像</span>
                      <span class="trip-card-amount">${formatCurrency(totalCost)}</span>
                    </div>
                    <div class="trip-card-actions">
                      <button type="button" class="btn btn-secondary btn-sm" data-open-trip="${escapeHtml(trip.id)}">查看詳情</button>
                      <div style="display:flex;gap:4px">
                        <button type="button" class="icon-btn" style="width:34px;height:34px" data-edit-trip="${escapeHtml(trip.id)}" aria-label="編輯 ${escapeHtml(trip.title)}">${icon('edit', 15)}</button>
                        <button type="button" class="icon-btn" style="width:34px;height:34px;color:var(--danger)" data-delete-trip="${escapeHtml(trip.id)}" aria-label="刪除 ${escapeHtml(trip.title)}">${icon('trash', 15)}</button>
                      </div>
                    </div>
                  </div>
                </article>`;
              })
              .join('')}
          </div>`
        : renderEmptyState({
            iconName: 'compass',
            title: '此篩選條件下沒有出遊',
            desc: '試著切換其他狀態，或建立一趟全新的好友出遊。',
            actionLabel: '建立出遊',
            actionAttr: 'data-action="new-trip"',
          })
    }
  `;
}

export function openTripModal(existingTrip = null) {
  const state = getState();
  const isEdit = Boolean(existingTrip);
  const selectedIds = new Set(
    isEdit ? existingTrip.memberIds : state.friends.map((f) => f.id) // Default: all 6 friends checked
  );
  const coverOptions = [
    { label: '台南老街', url: MEDIA_ASSETS.tainan },
    { label: '花蓮海岸', url: MEDIA_ASSETS.hualien },
    { label: '九份茶屋', url: MEDIA_ASSETS.jiufen },
    { label: '阿里山林道', url: MEDIA_ASSETS.alishan },
    { label: '墾丁夕陽', url: MEDIA_ASSETS.kenting },
  ];
  const currentCover = isEdit ? existingTrip.cover : MEDIA_ASSETS.tainan;

  openModal({
    title: isEdit ? '編輯出遊資訊' : '建立新出遊',
    size: 'lg',
    bodyHtml: `
      <form id="trip-form" class="form-grid" novalidate>
        <div class="form-field form-field-full">
          <label class="form-label" for="trip-title">出遊名稱<span class="form-required">*</span></label>
          <input id="trip-title" name="title" class="form-input" type="text" required placeholder="例如：宜蘭礁溪溫泉兩天一夜" value="${escapeHtml(isEdit ? existingTrip.title : '')}" />
        </div>
        <div class="form-field">
          <label class="form-label" for="trip-start">出發日期<span class="form-required">*</span></label>
          <input id="trip-start" name="startDate" class="form-input" type="date" required value="${escapeHtml(isEdit ? existingTrip.startDate : '2027-02-13')}" />
        </div>
        <div class="form-field">
          <label class="form-label" for="trip-end">結束日期<span class="form-required">*</span></label>
          <input id="trip-end" name="endDate" class="form-input" type="date" required value="${escapeHtml(isEdit ? existingTrip.endDate : '2027-02-14')}" />
        </div>
        <div class="form-field">
          <label class="form-label" for="trip-location">地點<span class="form-required">*</span></label>
          <input id="trip-location" name="location" class="form-input" type="text" required placeholder="例如：宜蘭縣礁溪鄉" value="${escapeHtml(isEdit ? existingTrip.location : '')}" />
        </div>
        <div class="form-field">
          <label class="form-label" for="trip-status">出遊狀態</label>
          <select id="trip-status" name="status" class="form-select">
            <option value="planning" ${(isEdit ? existingTrip.status : 'planning') === 'planning' ? 'selected' : ''}>規劃中</option>
            <option value="upcoming" ${isEdit && existingTrip.status === 'upcoming' ? 'selected' : ''}>即將出發</option>
            <option value="completed" ${isEdit && existingTrip.status === 'completed' ? 'selected' : ''}>已結束</option>
          </select>
        </div>
        <div class="form-field form-field-full">
          <label class="form-label" for="trip-cover">封面示意照片</label>
          <select id="trip-cover" name="cover" class="form-select">
            ${coverOptions
              .map(
                (opt) => `<option value="${escapeHtml(opt.url)}" ${opt.url === currentCover ? 'selected' : ''}>${escapeHtml(opt.label)}</option>`
              )
              .join('')}
          </select>
        </div>
        <div class="form-field form-field-full">
          <label class="form-label">參加成員（預設全選六位好友，可手動取消）<span class="form-required">*</span></label>
          <div class="member-picker">
            ${state.friends
              .map((f) => {
                const checked = selectedIds.has(f.id);
                return `<label class="member-check ${checked ? 'is-selected' : ''}">
                  <input type="checkbox" name="memberIds" value="${escapeHtml(f.id)}" ${checked ? 'checked' : ''} />
                  ${renderAvatar(f, 'xs')}
                  <span class="truncate">${escapeHtml(f.nickname)}</span>
                </label>`;
              })
              .join('')}
          </div>
        </div>
        <div class="form-field form-field-full">
          <label class="form-label" for="trip-summary">行程摘要</label>
          <textarea id="trip-summary" name="summary" class="form-textarea" placeholder="簡單記下這趟出遊的重點與期待...">${escapeHtml(isEdit ? existingTrip.summary : '')}</textarea>
        </div>
        <p id="trip-form-error" class="form-error form-field-full" style="display:none"></p>
      </form>
    `,
    footerHtml: `
      <button type="button" class="btn btn-secondary" data-close-modal>取消</button>
      <button type="submit" form="trip-form" class="btn btn-primary">${isEdit ? '儲存變更' : '建立出遊'}</button>
    `,
    onMount: (dialog) => {
      const form = dialog.querySelector('#trip-form');
      const errorEl = dialog.querySelector('#trip-form-error');
      form.querySelectorAll('input[name="memberIds"]').forEach((cb) => {
        cb.addEventListener('change', () => {
          cb.closest('.member-check')?.classList.toggle('is-selected', cb.checked);
        });
      });
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const title = String(fd.get('title') || '').trim();
        const startDate = String(fd.get('startDate') || '');
        const endDate = String(fd.get('endDate') || '');
        const location = String(fd.get('location') || '').trim();
        const memberIds = fd.getAll('memberIds').map(String);

        if (!title || !startDate || !location) {
          errorEl.textContent = '請填寫出遊名稱、出發日期與地點。';
          errorEl.style.display = 'block';
          return;
        }
        if (endDate && endDate < startDate) {
          errorEl.textContent = '結束日期不可早於出發日期。';
          errorEl.style.display = 'block';
          return;
        }
        if (memberIds.length === 0) {
          errorEl.textContent = '請至少選擇一位參加成員。';
          errorEl.style.display = 'block';
          return;
        }

        saveTrip({
          id: isEdit ? existingTrip.id : undefined,
          title,
          startDate,
          endDate: endDate || startDate,
          location,
          status: String(fd.get('status') || 'planning'),
          cover: String(fd.get('cover') || MEDIA_ASSETS.tainan),
          summary: String(fd.get('summary') || '').trim(),
          memberIds,
        });
        closeModal();
        showToast(isEdit ? '出遊資訊已更新' : `已建立「${title}」`, 'success');
      });
    },
  });
}

export function confirmDeleteTrip(tripId, onDeleted) {
  const trip = getState().trips.find((t) => t.id === tripId);
  if (!trip) return;
  openConfirm({
    title: '刪除出遊（原型展示）',
    message: `確定要移除「${trip.title}」以及底下的示範活動、照片與費用紀錄嗎？此操作僅影響目前瀏覽器的原型資料，隨時可在設定頁重置。`,
    confirmText: '確定刪除',
    onConfirm: () => {
      deleteTrip(tripId);
      showToast(`已移除「${trip.title}」`, 'success');
      if (typeof onDeleted === 'function') onDeleted();
    },
  });
}
