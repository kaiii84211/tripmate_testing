import { MEDIA_ASSETS } from '../data.js';
import { icon } from '../icons.js';
import { formatShortDate, getVisibleTripsForUser, getVisibleTripIds } from '../logic.js';
import { addMemory, deleteMemory, getCurrentUser, getFriendById, getState } from '../store.js';
import {
  closeModal,
  escapeHtml,
  openConfirm,
  openModal,
  renderEmptyState,
  renderSafeImg,
  showToast,
} from '../ui.js';

let albumFilter = 'all';
let uploadQueue = [];

export function setAlbumFilter(tripId) {
  albumFilter = tripId;
}

export function renderMemories() {
  const state = getState();
  const me = getCurrentUser();
  const visibleTrips = getVisibleTripsForUser(state.trips, me.id);
  const visibleIds = getVisibleTripIds(state.trips, me.id);

  if (albumFilter !== 'all' && !visibleIds.has(albumFilter)) {
    albumFilter = 'all';
  }

  const memories = state.memories
    .filter((m) => visibleIds.has(m.tripId))
    .filter((m) => albumFilter === 'all' || m.tripId === albumFilter);

  return `
    <div class="page-head">
      <div class="page-head-copy">
        <p class="page-kicker">共 ${memories.length} 張照片與影片封面（支援本機多選模擬上傳）</p>
        <h1 class="page-heading">照片與影片</h1>
      </div>
      <div class="page-head-actions">
        <button type="button" class="btn btn-primary" data-open-upload="${albumFilter !== 'all' ? escapeHtml(albumFilter) : ''}">${icon('upload', 16)} 上傳照片／影片</button>
      </div>
    </div>

    <div class="toolbar">
      <div class="segmented" role="tablist" aria-label="切換出遊相簿">
        <button type="button" class="segmented-btn ${albumFilter === 'all' ? 'is-active' : ''}" data-album-filter="all">全部相簿</button>
        ${visibleTrips
          .map(
            (t) => `<button type="button" class="segmented-btn ${albumFilter === t.id ? 'is-active' : ''}" data-album-filter="${escapeHtml(t.id)}">${escapeHtml(t.title)}</button>`
          )
          .join('')}
      </div>
    </div>

    ${
      uploadQueue.length
        ? `<div class="upload-queue" aria-label="上傳進度">
            ${uploadQueue
              .map(
                (item) => `<div class="upload-row">
                  <div style="flex:1;min-width:0">
                    <div style="display:flex;justify-content:space-between;gap:8px;font-size:var(--text-xs)">
                      <strong class="truncate">${escapeHtml(item.name)}</strong>
                      <span class="mono text-muted">${item.progress >= 100 ? '已完成（原型模擬）' : `${item.progress}%`}</span>
                    </div>
                    <div class="progress-track"><div class="progress-fill" style="width:${item.progress}%"></div></div>
                  </div>
                </div>`
              )
              .join('')}
          </div>`
        : ''
    }

    ${
      memories.length
        ? `<div class="memories-grid">
            ${memories
              .map((m) => {
                const uploader = getFriendById(m.uploaderId);
                const trip = visibleTrips.find((t) => t.id === m.tripId);
                return `<figure class="memory-card">
                  <button type="button" class="memory-media-btn" data-open-memory="${escapeHtml(m.id)}" aria-label="放大檢視 ${escapeHtml(m.title)}">
                    ${renderSafeImg(m.src, m.title)}
                    ${
                      m.type === 'video'
                        ? `<div class="memory-video-overlay">
                            <span class="memory-play-circle">${icon('play', 20)}</span>
                            <span class="memory-duration">${escapeHtml(m.duration || '01:00')}</span>
                          </div>`
                        : ''
                    }
                  </button>
                  <figcaption class="memory-caption">
                    <span class="memory-title">${escapeHtml(m.title)}</span>
                    <div class="meta-line">
                      <span>${escapeHtml(trip ? trip.title : '')}</span>
                      <span class="meta-sep">·</span>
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
            title: '這個相簿目前是空的',
            desc: '點擊「上傳照片／影片」體驗多檔案選取與進度條流程。',
            actionLabel: '上傳照片／影片',
            actionAttr: 'data-open-upload=""',
          })
    }
  `;
}

export function openMemoryLightbox(memoryId) {
  const state = getState();
  const m = state.memories.find((item) => item.id === memoryId);
  if (!m) return;
  const uploader = getFriendById(m.uploaderId);
  const trip = state.trips.find((t) => t.id === m.tripId);

  openModal({
    title: m.title,
    size: 'lg',
    bodyHtml: `
      <div style="display:flex;flex-direction:column;gap:14px">
        <img class="lightbox-img" src="${escapeHtml(m.src)}" alt="${escapeHtml(m.title)}" referrerpolicy="no-referrer" />
        <div class="meta-line" style="font-size:var(--text-sm);color:var(--text-secondary)">
          <span>${m.type === 'video' ? `影片封面（${escapeHtml(m.duration || '01:00')}）` : '照片'}</span>
          <span class="meta-sep">·</span>
          <span>${escapeHtml(trip ? trip.title : '')}</span>
          <span class="meta-sep">·</span>
          <span>上傳者：${escapeHtml(uploader ? uploader.nickname : '')}</span>
          <span class="meta-sep">·</span>
          <span class="tabular">${escapeHtml(formatShortDate(m.date))}</span>
        </div>
        ${m.note ? `<p style="font-size:var(--text-sm);color:var(--text-secondary);line-height:1.6">${escapeHtml(m.note)}</p>` : ''}
      </div>
    `,
    footerHtml: `
      <button type="button" class="btn btn-danger-ghost" data-del-memory="${escapeHtml(m.id)}">刪除</button>
      <button type="button" class="btn btn-primary" data-close-modal>關閉</button>
    `,
    onMount: (dialog) => {
      dialog.querySelector('[data-del-memory]')?.addEventListener('click', () => {
        openConfirm({
          title: '移除這張影像？',
          message: `確定要從相簿移除「${m.title}」嗎？（僅本機原型操作）`,
          onConfirm: () => {
            deleteMemory(m.id);
            showToast('已從相簿移除', 'success');
          },
        });
      });
    },
  });
}

export function openUploadModal(defaultTripId = '', onRerender = null) {
  const state = getState();
  const me = getCurrentUser();
  const visibleTrips = getVisibleTripsForUser(state.trips, me.id);
  const tripId = defaultTripId || (visibleTrips[0] && visibleTrips[0].id) || '';

  openModal({
    title: '上傳照片／影片（原型模擬）',
    bodyHtml: `
      <form id="upload-form" class="form-grid" novalidate>
        <div class="form-field form-field-full">
          <p class="form-hint">提醒：此原型未連接雲端儲存空間。選擇本機檔案後將展示模擬上傳進度條，並將縮圖／示範圖新增至目前瀏覽器相簿。</p>
        </div>
        <div class="form-field form-field-full">
          <label class="form-label" for="up-trip">上傳至出遊相簿<span class="form-required">*</span></label>
          <select id="up-trip" name="tripId" class="form-select">
            ${visibleTrips
              .map(
                (t) => `<option value="${escapeHtml(t.id)}" ${t.id === tripId ? 'selected' : ''}>${escapeHtml(t.title)}</option>`
              )
              .join('')}
          </select>
        </div>
        <div class="form-field form-field-full">
          <label class="form-label" for="up-files">選擇多張照片或影片（可不選，直接用示範照片測試）</label>
          <input id="up-files" name="files" class="form-input" type="file" accept="image/*,video/*" multiple />
        </div>
        <div class="form-field form-field-full">
          <label class="form-label" for="up-title">說明標題</label>
          <input id="up-title" name="title" class="form-input" type="text" placeholder="例如：晚餐後的夜市合照" />
        </div>
      </form>
    `,
    footerHtml: `
      <button type="button" class="btn btn-secondary" data-close-modal>取消</button>
      <button type="submit" form="upload-form" class="btn btn-primary">${icon('upload', 15)} 開始模擬上傳</button>
    `,
    onMount: (dialog) => {
      const form = dialog.querySelector('#upload-form');
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const targetTrip = String(fd.get('tripId') || tripId);
        const customTitle = String(fd.get('title') || '').trim();
        const fileInput = form.querySelector('#up-files');
        const files = fileInput?.files ? Array.from(fileInput.files) : [];

        const samplePool = [MEDIA_ASSETS.tainan, MEDIA_ASSETS.hualien, MEDIA_ASSETS.jiufen, MEDIA_ASSETS.alishan, MEDIA_ASSETS.kenting];
        const itemsToQueue = files.length
          ? files.slice(0, 4).map((f, idx) => ({
              id: `${Date.now()}_${idx}`,
              name: f.name,
              type: f.type.startsWith('video/') ? 'video' : 'photo',
              src: samplePool[idx % samplePool.length],
              progress: 12,
            }))
          : [
              {
                id: `${Date.now()}_0`,
                name: customTitle ? `${customTitle}.jpg` : '台南巷弄散步合照.jpg',
                type: 'photo',
                src: samplePool[Math.floor(Math.random() * samplePool.length)],
                progress: 18,
              },
            ];

        uploadQueue = itemsToQueue;
        closeModal();
        showToast(`開始模擬上傳 ${itemsToQueue.length} 個檔案`, 'default');
        if (typeof onRerender === 'function') onRerender();

        const timer = window.setInterval(() => {
          let allDone = true;
          uploadQueue = uploadQueue.map((item) => {
            if (item.progress >= 100) return item;
            allDone = false;
            return { ...item, progress: Math.min(100, item.progress + 28) };
          });
          if (typeof onRerender === 'function') onRerender();
          if (allDone) {
            window.clearInterval(timer);
            itemsToQueue.forEach((item) => {
              addMemory({
                tripId: targetTrip,
                title: customTitle || item.name.replace(/\.[^.]+$/, ''),
                type: item.type,
                duration: item.type === 'video' ? '00:54' : '',
                src: item.src,
              });
            });
            showToast('模擬上傳完成，已加入相簿', 'success');
            window.setTimeout(() => {
              uploadQueue = [];
              if (typeof onRerender === 'function') onRerender();
            }, 1800);
          }
        }, 280);
      });
    },
  });
}
