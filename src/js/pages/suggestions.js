import { icon } from '../icons.js';
import { formatProposalForLine, formatShortDate, SUGGESTION_STATUS_LABELS } from '../logic.js';
import { addSuggestion, getCurrentUser, getFriendById, getState, updateSuggestionStatus, voteSuggestion } from '../store.js';
import {
  closeModal,
  copyText,
  escapeHtml,
  openModal,
  renderEmptyState,
  showToast,
} from '../ui.js';

let statusFilter = 'all';
let categoryFilter = 'all';

const CATEGORIES = ['行程規劃', '費用分帳', '相簿回憶', '密室功能', '美食紀錄', '社群互動', '視覺統計'];

export function setSuggestionFilter({ status, category }) {
  if (status !== undefined) statusFilter = status;
  if (category !== undefined) categoryFilter = category;
}

export function renderSuggestions() {
  const state = getState();
  const me = getCurrentUser();
  const filtered = state.suggestions.filter((s) => {
    const matchStatus = statusFilter === 'all' || s.status === statusFilter;
    const matchCat = categoryFilter === 'all' || s.category === categoryFilter;
    return matchStatus && matchCat;
  });

  return `
    <div class="page-head">
      <div class="page-head-copy">
        <p class="page-kicker">共 ${state.suggestions.length} 筆提案 · 投票與新增內容可複製貼到 LINE 群組討論</p>
        <h1 class="page-heading">功能提案討論區</h1>
      </div>
      <div class="page-head-actions">
        <button type="button" class="btn btn-primary" data-new-suggestion>${icon('plus', 16)} 新增功能提案</button>
      </div>
    </div>

    <div class="notice-bar" role="note">
      <div class="notice-bar-content">
        ${icon('info', 16)}
        <div>
          <strong>原型討論區說明：</strong>目前沒有連接後端與資料庫，所有新增提案與投票僅儲存在你目前使用的瀏覽器（localStorage），<strong>不會即時同步或共享給其他好友</strong>。想讓大家投票討論，請點擊每張卡片的「複製提案」貼到 LINE 群組。
        </div>
      </div>
    </div>

    <div class="toolbar">
      <div class="segmented" role="tablist" aria-label="提案狀態篩選">
        <button type="button" class="segmented-btn ${statusFilter === 'all' ? 'is-active' : ''}" data-sug-status="all">全部 (${state.suggestions.length})</button>
        <button type="button" class="segmented-btn ${statusFilter === 'discussing' ? 'is-active' : ''}" data-sug-status="discussing">待討論</button>
        <button type="button" class="segmented-btn ${statusFilter === 'considering' ? 'is-active' : ''}" data-sug-status="considering">考慮中</button>
        <button type="button" class="segmented-btn ${statusFilter === 'adopted' ? 'is-active' : ''}" data-sug-status="adopted">已採納</button>
        <button type="button" class="segmented-btn ${statusFilter === 'rejected' ? 'is-active' : ''}" data-sug-status="rejected">不採納</button>
      </div>
      <select class="form-select" style="max-width:160px" data-sug-category aria-label="篩選分類">
        <option value="all" ${categoryFilter === 'all' ? 'selected' : ''}>全部分類</option>
        ${CATEGORIES.map(
          (c) => `<option value="${escapeHtml(c)}" ${categoryFilter === c ? 'selected' : ''}>${escapeHtml(c)}</option>`
        ).join('')}
      </select>
    </div>

    ${
      filtered.length
        ? `<div class="suggestions-list">
            ${filtered
              .map((item) => {
                const author = getFriendById(item.authorId);
                const myVote = item.userVotes?.[me.id] || '';
                const statusText = SUGGESTION_STATUS_LABELS[item.status] || '待討論';
                const statusCls =
                  item.status === 'adopted'
                    ? 'status-success'
                    : item.status === 'considering'
                      ? 'status-planning'
                      : item.status === 'rejected'
                        ? 'status-completed'
                        : 'status-amber';
                return `<article class="card suggestion-card">
                  <div class="suggestion-top">
                    <div style="min-width:0">
                      <div class="meta-line" style="margin-bottom:4px">
                        <span>${escapeHtml(item.category)}</span>
                        <span class="meta-sep">·</span>
                        <span class="status-label ${statusCls}">${escapeHtml(statusText)}</span>
                        <span class="meta-sep">·</span>
                        <span class="tabular">${escapeHtml(formatShortDate(item.date))}</span>
                      </div>
                      <h2 class="suggestion-title">${escapeHtml(item.title)}</h2>
                    </div>
                    <button type="button" class="icon-btn" style="width:34px;height:34px" data-copy-sug="${escapeHtml(item.id)}" aria-label="複製「${escapeHtml(item.title)}」提案內容" title="複製給 LINE 群組">${icon('copy', 15)}</button>
                  </div>
                  <p class="suggestion-desc">${escapeHtml(item.description)}</p>
                  <div class="meta-line">提案人：${escapeHtml(author ? author.nickname : '好友')}</div>
                  <div class="suggestion-votes">
                    <button type="button" class="vote-btn ${myVote === 'want' ? 'is-want' : ''}" data-vote-sug="${escapeHtml(item.id)}" data-vote-choice="want">
                      ${icon('thumbsUp', 14)} 想要 ${item.votes.want}
                    </button>
                    <button type="button" class="vote-btn ${myVote === 'discuss' ? 'is-discuss' : ''}" data-vote-sug="${escapeHtml(item.id)}" data-vote-choice="discuss">
                      ${icon('message', 14)} 待討論 ${item.votes.discuss}
                    </button>
                    <button type="button" class="vote-btn ${myVote === 'skip' ? 'is-skip' : ''}" data-vote-sug="${escapeHtml(item.id)}" data-vote-choice="skip">
                      ${icon('thumbsDown', 14)} 不需要 ${item.votes.skip}
                    </button>
                    <button type="button" class="btn btn-ghost btn-sm" style="margin-left:auto" data-open-sug="${escapeHtml(item.id)}">查看詳細</button>
                  </div>
                </article>`;
              })
              .join('')}
          </div>`
        : renderEmptyState({
            iconName: 'lightbulb',
            title: '此篩選條件下沒有提案',
            desc: '試著切換其他狀態，或提出你覺得 TripMate 最應該新增的新功能。',
            actionLabel: '新增功能提案',
            actionAttr: 'data-new-suggestion',
          })
    }
  `;
}

export function openSuggestionDetailModal(suggestionId) {
  const state = getState();
  const item = state.suggestions.find((s) => s.id === suggestionId);
  if (!item) return;
  const author = getFriendById(item.authorId);

  openModal({
    title: item.title,
    size: 'lg',
    bodyHtml: `
      <div style="display:flex;flex-direction:column;gap:14px">
        <div class="meta-line" style="font-size:var(--text-sm);color:var(--text-secondary)">
          <span>分類：${escapeHtml(item.category)}</span>
          <span class="meta-sep">·</span>
          <span>提案人：${escapeHtml(author ? author.nickname : '好友')}</span>
          <span class="meta-sep">·</span>
          <span class="tabular">${escapeHtml(formatShortDate(item.date))}</span>
        </div>
        <div>
          <h3 class="form-label" style="margin-bottom:4px">功能說明</h3>
          <p style="font-size:var(--text-sm);line-height:1.65">${escapeHtml(item.description)}</p>
        </div>
        <div>
          <h3 class="form-label" style="margin-bottom:4px">為什麼需要這個功能</h3>
          <p style="font-size:var(--text-sm);line-height:1.65;color:var(--text-secondary)">${escapeHtml(item.reason)}</p>
        </div>
        <div>
          <h3 class="form-label" style="margin-bottom:4px">預期使用情境</h3>
          <p style="font-size:var(--text-sm);line-height:1.65;color:var(--text-secondary)">${escapeHtml(item.scenario)}</p>
        </div>
        <div class="form-field" style="max-width:220px">
          <label class="form-label" for="sug-status-select">調整提案狀態（本機展示）</label>
          <select id="sug-status-select" class="form-select">
            <option value="discussing" ${item.status === 'discussing' ? 'selected' : ''}>待討論</option>
            <option value="considering" ${item.status === 'considering' ? 'selected' : ''}>考慮中</option>
            <option value="adopted" ${item.status === 'adopted' ? 'selected' : ''}>已採納</option>
            <option value="rejected" ${item.status === 'rejected' ? 'selected' : ''}>不採納</option>
          </select>
        </div>
        <p class="form-hint">目前本機投票統計：想要 ${item.votes.want} · 待討論 ${item.votes.discuss} · 不需要 ${item.votes.skip}</p>
      </div>
    `,
    footerHtml: `
      <button type="button" class="btn btn-secondary" data-modal-copy-sug="${escapeHtml(item.id)}">${icon('copy', 15)} 複製提案給 LINE</button>
      <button type="button" class="btn btn-primary" data-close-modal>關閉</button>
    `,
    onMount: (dialog) => {
      dialog.querySelector('#sug-status-select')?.addEventListener('change', (e) => {
        updateSuggestionStatus(item.id, e.target.value);
        showToast('已更新提案狀態（僅本機）', 'success');
      });
      dialog.querySelector('[data-modal-copy-sug]')?.addEventListener('click', async () => {
        const text = formatProposalForLine(item, author ? author.nickname : '好友');
        const ok = await copyText(text);
        showToast(ok ? '已複製提案內容，可貼到 LINE 群組討論' : '複製失敗，請手動選取', ok ? 'success' : 'error');
      });
    },
  });
}

export function openNewSuggestionModal() {
  openModal({
    title: '新增功能提案',
    size: 'lg',
    bodyHtml: `
      <form id="suggestion-form" class="form-grid" novalidate>
        <div class="form-field form-field-full">
          <p class="form-hint">此表單將儲存於你的瀏覽器 localStorage。新增後可按「複製提案」分享至 LINE 群組。</p>
        </div>
        <div class="form-field">
          <label class="form-label" for="sug-title">功能名稱<span class="form-required">*</span></label>
          <input id="sug-title" name="title" class="form-input" type="text" required placeholder="例如：出遊預算上限提醒" />
        </div>
        <div class="form-field">
          <label class="form-label" for="sug-category">功能分類</label>
          <select id="sug-category" name="category" class="form-select">
            ${CATEGORIES.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('')}
          </select>
        </div>
        <div class="form-field form-field-full">
          <label class="form-label" for="sug-desc">功能說明<span class="form-required">*</span></label>
          <textarea id="sug-desc" name="description" class="form-textarea" required placeholder="描述這個功能大概要怎麼運作..."></textarea>
        </div>
        <div class="form-field form-field-full">
          <label class="form-label" for="sug-reason">為什麼需要這個功能<span class="form-required">*</span></label>
          <textarea id="sug-reason" name="reason" class="form-textarea" required placeholder="想解決哪個日常痛點？"></textarea>
        </div>
        <div class="form-field form-field-full">
          <label class="form-label" for="sug-scenario">預期使用情境<span class="form-required">*</span></label>
          <textarea id="sug-scenario" name="scenario" class="form-textarea" required placeholder="例如：我們去日本自由行每天記帳時..."></textarea>
        </div>
        <p id="sug-form-error" class="form-error form-field-full" style="display:none"></p>
      </form>
    `,
    footerHtml: `
      <button type="button" class="btn btn-secondary" data-close-modal>取消</button>
      <button type="submit" form="suggestion-form" class="btn btn-primary">送出提案（本機儲存）</button>
    `,
    onMount: (dialog) => {
      const form = dialog.querySelector('#suggestion-form');
      const errorEl = dialog.querySelector('#sug-form-error');
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const title = String(fd.get('title') || '').trim();
        const description = String(fd.get('description') || '').trim();
        const reason = String(fd.get('reason') || '').trim();
        const scenario = String(fd.get('scenario') || '').trim();
        if (!title || !description || !reason || !scenario) {
          errorEl.textContent = '請完整填寫功能名稱、說明、需求原因與使用情境。';
          errorEl.style.display = 'block';
          return;
        }
        addSuggestion({
          title,
          category: String(fd.get('category') || '行程規劃'),
          description,
          reason,
          scenario,
        });
        closeModal();
        showToast(`已新增提案「${title}」（僅儲存於本機）`, 'success');
      });
    },
  });
}

export async function handleCopySuggestion(suggestionId) {
  const item = getState().suggestions.find((s) => s.id === suggestionId);
  if (!item) return;
  const author = getFriendById(item.authorId);
  const text = formatProposalForLine(item, author ? author.nickname : '好友');
  const ok = await copyText(text);
  showToast(ok ? '已複製提案內容，可貼到 LINE 群組討論' : '複製失敗，請手動選取內容', ok ? 'success' : 'error');
}

export function handleVoteSuggestion(suggestionId, choice) {
  voteSuggestion(suggestionId, choice);
  const label = choice === 'want' ? '想要' : choice === 'discuss' ? '待討論' : '不需要';
  showToast(`已更新本機投票：${label}`, 'default');
}
