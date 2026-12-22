/**
 * Shared UI Helpers: escaping, avatars, modals, confirm dialog, toasts, posters
 */
import { icon } from './icons.js';
import { STATUS_LABELS } from './logic.js';
import { getFriendById } from './store.js';

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderAvatar(friend, size = 'md') {
  if (!friend) {
    return `<span class="avatar avatar-${size}" style="background:#687382">?</span>`;
  }
  return `<span class="avatar avatar-${size}" style="background:${escapeHtml(friend.color)}" title="${escapeHtml(friend.name)}">${escapeHtml(friend.initial)}</span>`;
}

export function renderAvatarStack(memberIds, max = 5, size = 'xs') {
  const ids = Array.isArray(memberIds) ? memberIds : [];
  const visible = ids.slice(0, max);
  const extra = ids.length - visible.length;
  const html = visible
    .map((id) => renderAvatar(getFriendById(id), size))
    .join('');
  const moreHtml = extra > 0
    ? `<span class="avatar avatar-${size} avatar-more">+${extra}</span>`
    : '';
  return `<span class="avatar-stack">${html}${moreHtml}</span>`;
}

export function renderSafeImg(src, alt, className = '') {
  if (!src) {
    return `<div class="media-fallback ${className}">${icon('image', 24)}<span>${escapeHtml(alt)}</span></div>`;
  }
  return `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" class="${className}" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='flex'" /><div class="media-fallback" style="display:none">${icon('image', 24)}<span>${escapeHtml(alt)}</span></div>`;
}

export function renderTripStatus(status) {
  const label = STATUS_LABELS[status] || status;
  return `<span class="status-label status-${escapeHtml(status)}">${escapeHtml(label)}</span>`;
}

export function renderEmptyState({ iconName = 'compass', title, desc, actionLabel = '', actionAttr = '' }) {
  return `<div class="card empty-state">
    <div class="empty-state-icon">${icon(iconName, 22)}</div>
    <h3 class="empty-state-title">${escapeHtml(title)}</h3>
    <p class="empty-state-desc">${escapeHtml(desc)}</p>
    ${actionLabel ? `<button type="button" class="btn btn-primary" ${actionAttr}>${escapeHtml(actionLabel)}</button>` : ''}
  </div>`;
}

/**
 * Editorial SVG poster artwork for escape rooms without photography slots.
 */
export function renderEscapePoster(game, storeName = '') {
  const [c1, c2] = game.palette || ['#1D2B36', '#0F766E'];
  const bg = `linear-gradient(135deg, ${c1} 0%, ${c2} 100%)`;
  return `<div class="game-poster" style="background:${bg}">
    <div class="game-poster-sub">${escapeHtml(storeName)} · ${escapeHtml(game.theme)}</div>
    <div class="game-poster-title">${escapeHtml(game.name)}</div>
    <div class="game-poster-sub">${escapeHtml(game.difficulty)} · ${escapeHtml(game.players)} · ${escapeHtml(game.duration)}</div>
    <svg class="game-poster-art" viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <circle cx="60" cy="60" r="46" stroke="white" stroke-width="2.5"/>
      <circle cx="60" cy="60" r="30" stroke="white" stroke-width="1.5" stroke-dasharray="6 6"/>
      <path d="M60 22V98M22 60H98" stroke="white" stroke-width="1.5"/>
      <circle cx="60" cy="60" r="8" fill="white"/>
    </svg>
  </div>`;
}

export function renderMockMap(location, mapLabel = '展示座標') {
  return `<div class="mock-map">
    <svg class="mock-map-svg" viewBox="0 0 400 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="400" height="180" fill="#E8F1EE"/>
      <path d="M0 40 Q100 20 190 65 T400 50" stroke="#CFE0DA" stroke-width="14" fill="none"/>
      <path d="M40 0 Q90 95 60 180" stroke="#FFFFFF" stroke-width="8" fill="none"/>
      <path d="M0 115 L400 92" stroke="#FFFFFF" stroke-width="10" fill="none"/>
      <path d="M235 0 L285 180" stroke="#FFFFFF" stroke-width="7" fill="none"/>
      <path d="M140 180 L195 0" stroke="#D7E5E0" stroke-width="4" fill="none"/>
      <circle cx="206" cy="84" r="24" fill="#0F766E" opacity="0.16"/>
      <circle cx="206" cy="84" r="9" fill="#0F766E" stroke="#FFFFFF" stroke-width="3"/>
    </svg>
    <div class="mock-map-label">
      <span class="truncate"><strong>${escapeHtml(location)}</strong> · ${escapeHtml(mapLabel)}</span>
      <span class="text-muted" style="flex-shrink:0">模擬地圖</span>
    </div>
  </div>`;
}

/* ==================== Toasts ==================== */
export function showToast(message, type = 'default') {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = document.createElement('div');
  const cls = type === 'success' ? 'toast toast-success' : type === 'error' ? 'toast toast-error' : 'toast';
  el.className = cls;
  el.setAttribute('role', 'status');
  el.innerHTML = `${type === 'success' ? icon('check', 16) : type === 'error' ? icon('info', 16) : ''}${escapeHtml(message)}`;
  root.appendChild(el);
  window.setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 180ms ease';
    window.setTimeout(() => el.remove(), 200);
  }, 2800);
}

/* ==================== Modals ==================== */
let activeModalCleanup = null;

export function closeModal() {
  const root = document.getElementById('modal-root');
  if (root) root.innerHTML = '';
  if (typeof activeModalCleanup === 'function') {
    activeModalCleanup();
    activeModalCleanup = null;
  }
}

export function openModal({ title, bodyHtml, footerHtml = '', size = '', onMount = null }) {
  const root = document.getElementById('modal-root');
  if (!root) return;
  closeModal();

  const sizeCls = size ? `modal-${size}` : '';
  root.innerHTML = `
    <div class="modal-overlay" data-modal-backdrop>
      <div class="modal-dialog ${sizeCls}" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
        <div class="modal-header">
          <h2 class="modal-title">${escapeHtml(title)}</h2>
          <button type="button" class="icon-btn" data-close-modal aria-label="關閉視窗">${icon('x', 20)}</button>
        </div>
        <div class="modal-body">${bodyHtml}</div>
        ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ''}
      </div>
    </div>
  `;

  const overlay = root.querySelector('[data-modal-backdrop]');
  const onKeyDown = (e) => {
    if (e.key === 'Escape') closeModal();
  };
  document.addEventListener('keydown', onKeyDown);

  const onOverlayClick = (e) => {
    if (e.target === overlay || e.target.closest('[data-close-modal]')) {
      closeModal();
    }
  };
  overlay.addEventListener('click', onOverlayClick);

  activeModalCleanup = () => {
    document.removeEventListener('keydown', onKeyDown);
    overlay.removeEventListener('click', onOverlayClick);
  };

  if (typeof onMount === 'function') {
    onMount(root.querySelector('.modal-dialog'));
  }
}

export function openConfirm({ title, message, confirmText = '確定刪除', danger = true, onConfirm }) {
  openModal({
    title,
    size: 'sm',
    bodyHtml: `<p style="font-size:var(--text-sm);color:var(--text-secondary);line-height:1.6">${escapeHtml(message)}</p>`,
    footerHtml: `
      <button type="button" class="btn btn-secondary" data-close-modal>取消</button>
      <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-confirm-yes>${escapeHtml(confirmText)}</button>
    `,
    onMount: (dialog) => {
      dialog.querySelector('[data-confirm-yes]')?.addEventListener('click', () => {
        closeModal();
        if (typeof onConfirm === 'function') onConfirm();
      });
    },
  });
}

export async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  ta.remove();
  return ok;
}
