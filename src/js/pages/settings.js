import { AVATAR_COLORS } from '../data.js';
import { icon } from '../icons.js';
import {
  getCurrentUser,
  getState,
  resetAllData,
  setCurrentUser,
  updateProfile,
  updateSettings,
} from '../store.js';
import { escapeHtml, openConfirm, renderAvatar, showToast } from '../ui.js';

export function renderSettings() {
  const state = getState();
  const me = getCurrentUser();
  const s = state.settings;

  return `
    <div class="page-head">
      <div class="page-head-copy">
        <p class="page-kicker">僅供原型體驗使用，無真實帳號驗證與推播連線</p>
        <h1 class="page-heading">個人設定</h1>
      </div>
    </div>

    <div class="settings-grid">
      <div style="display:flex;flex-direction:column;gap:var(--space-5)">
        <section class="card">
          <div class="card-head">
            <h2 class="card-title">個人資料與頭像</h2>
          </div>
          <form id="profile-form" class="form-grid" novalidate>
            <div class="form-field form-field-full" style="flex-direction:row;align-items:center;gap:16px">
              ${renderAvatar(me, 'xl')}
              <div>
                <p class="form-label" style="margin-bottom:8px">頭像代表色</p>
                <div class="swatch-row">
                  ${AVATAR_COLORS.map(
                    (c) => `<button type="button" class="swatch-btn ${me.color === c ? 'is-active' : ''}" style="background:${c}" data-pick-color="${c}" aria-label="選擇代表色 ${c}"></button>`
                  ).join('')}
                </div>
              </div>
            </div>
            <div class="form-field">
              <label class="form-label" for="prof-name">姓名</label>
              <input id="prof-name" name="name" class="form-input" type="text" value="${escapeHtml(me.name)}" />
            </div>
            <div class="form-field">
              <label class="form-label" for="prof-nick">暱稱</label>
              <input id="prof-nick" name="nickname" class="form-input" type="text" value="${escapeHtml(me.nickname)}" />
            </div>
            <div class="form-field form-field-full">
              <label class="form-label" for="prof-spot">最喜歡的旅遊地</label>
              <input id="prof-spot" name="favoriteSpot" class="form-input" type="text" value="${escapeHtml(me.favoriteSpot || '')}" />
            </div>
            <div class="form-field form-field-full">
              <label class="form-label" for="prof-bio">個人簡介</label>
              <textarea id="prof-bio" name="bio" class="form-textarea">${escapeHtml(me.bio)}</textarea>
            </div>
            <div class="form-field form-field-full" style="align-items:flex-start">
              <button type="submit" class="btn btn-primary">儲存個人資料</button>
            </div>
          </form>
        </section>

        <section class="card">
          <div class="card-head">
            <h2 class="card-title">通知設定（原型示意）</h2>
          </div>
          <div>
            <label class="toggle-row">
              <span>
                <strong style="display:block;font-size:var(--text-sm)">行程開始前提醒</strong>
                <span class="meta-line">顯示活動前 15／30／60 分鐘提示偏好</span>
              </span>
              <input type="checkbox" class="switch-input" data-setting="notifyTripReminder" ${s.notifyTripReminder ? 'checked' : ''} />
            </label>
            <label class="toggle-row">
              <span>
                <strong style="display:block;font-size:var(--text-sm)">分帳與收款通知</strong>
                <span class="meta-line">有新支出或清帳狀態更新時提醒</span>
              </span>
              <input type="checkbox" class="switch-input" data-setting="notifyExpenseChange" ${s.notifyExpenseChange ? 'checked' : ''} />
            </label>
            <label class="toggle-row">
              <span>
                <strong style="display:block;font-size:var(--text-sm)">密室破關紀錄通知</strong>
                <span class="meta-line">隊友登錄新破關紀錄時顯示通知</span>
              </span>
              <input type="checkbox" class="switch-input" data-setting="notifyEscapeRecord" ${s.notifyEscapeRecord ? 'checked' : ''} />
            </label>
            <label class="toggle-row">
              <span>
                <strong style="display:block;font-size:var(--text-sm)">功能提案投票動態</strong>
                <span class="meta-line">有人新增提案或投票時提示（僅原型本機）</span>
              </span>
              <input type="checkbox" class="switch-input" data-setting="notifySuggestionVote" ${s.notifySuggestionVote ? 'checked' : ''} />
            </label>
          </div>
        </section>
      </div>

      <div style="display:flex;flex-direction:column;gap:var(--space-5)">
        <section class="card">
          <div class="card-head">
            <h2 class="card-title">切換預覽好友身份</h2>
          </div>
          <p class="text-secondary" style="font-size:var(--text-xs);line-height:1.6;margin-bottom:14px">
            方便測試權限隱私規則：例如「墾丁秘境衝浪週末」只有柏宇、承翰、子晴參加。切換成柏宇即可看見該趟私人出遊。
          </p>
          <div style="display:flex;flex-direction:column;gap:8px">
            ${state.friends
              .map(
                (f) => `<button type="button" class="member-check ${f.id === me.id ? 'is-selected' : ''}" style="justify-content:space-between" data-switch-user="${escapeHtml(f.id)}">
                  <span style="display:inline-flex;align-items:center;gap:10px">
                    ${renderAvatar(f, 'sm')}
                    <span style="text-align:left">
                      <strong style="display:block;font-size:var(--text-sm)">${escapeHtml(f.name)}</strong>
                      <span class="text-muted" style="font-size:11px">${escapeHtml(f.nickname)}</span>
                    </span>
                  </span>
                  <span class="status-label ${f.id === me.id ? 'status-upcoming' : 'status-completed'}">${f.id === me.id ? '目前檢視' : '切換'}</span>
                </button>`
              )
              .join('')}
          </div>
        </section>

        <section class="card">
          <div class="card-head">
            <h2 class="card-title">顯示偏好</h2>
          </div>
          <label class="toggle-row">
            <span>
              <strong style="display:block;font-size:var(--text-sm)">深色外觀</strong>
              <span class="meta-line">在昏暗環境中降低螢幕眩光</span>
            </span>
            <input type="checkbox" class="switch-input" data-setting-theme ${s.theme === 'dark' ? 'checked' : ''} />
          </label>
          <label class="toggle-row">
            <span>
              <strong style="display:block;font-size:var(--text-sm)">精簡卡片間距</strong>
              <span class="meta-line">單一畫面呈現更多列表資訊</span>
            </span>
            <input type="checkbox" class="switch-input" data-setting="compactMode" ${s.compactMode ? 'checked' : ''} />
          </label>
        </section>

        <section class="card">
          <div class="card-head">
            <h2 class="card-title">帳號與原型資料</h2>
          </div>
          <p class="text-secondary" style="font-size:var(--text-xs);line-height:1.6;margin-bottom:14px">
            所有變更皆暫存於你的瀏覽器 localStorage。你可以隨時恢復最初的六人示範資料。
          </p>
          <div style="display:flex;flex-direction:column;gap:8px">
            <button type="button" class="btn btn-secondary" data-reset-demo>${icon('refresh', 15)} 重置示範資料</button>
            <button type="button" class="btn btn-danger-ghost" data-demo-logout>${icon('logout', 15)} 登出（僅展示）</button>
          </div>
        </section>
      </div>
    </div>
  `;
}

export function bindSettingsEvents(container) {
  const me = getCurrentUser();
  container.querySelector('#profile-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    updateProfile(me.id, {
      name: String(fd.get('name') || me.name),
      nickname: String(fd.get('nickname') || me.nickname),
      favoriteSpot: String(fd.get('favoriteSpot') || ''),
      bio: String(fd.get('bio') || ''),
    });
    showToast('已更新個人資料（本機保存）', 'success');
  });

  container.querySelectorAll('[data-pick-color]').forEach((btn) => {
    btn.addEventListener('click', () => {
      updateProfile(me.id, { color: btn.dataset.pickColor });
      showToast('已更換頭像代表色', 'default');
    });
  });

  container.querySelectorAll('[data-setting]').forEach((inp) => {
    inp.addEventListener('change', () => {
      updateSettings({ [inp.dataset.setting]: inp.checked });
      showToast('已儲存偏好設定', 'default');
    });
  });

  container.querySelector('[data-setting-theme]')?.addEventListener('change', (e) => {
    updateSettings({ theme: e.target.checked ? 'dark' : 'light' });
  });

  container.querySelectorAll('[data-switch-user]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.switchUser;
      setCurrentUser(targetId);
      const next = getCurrentUser();
      showToast(`已切換預覽身份為「${next.name}」`, 'success');
    });
  });

  container.querySelector('[data-reset-demo]')?.addEventListener('click', () => {
    openConfirm({
      title: '重置全部原型資料？',
      message: '這會清除你在瀏覽器內新增的測試出遊、支出、破關紀錄與提案投票，並恢復預設的六位好友示範資料。',
      confirmText: '確定重置',
      onConfirm: () => {
        resetAllData();
        showToast('已恢復初始示範資料', 'success');
      },
    });
  });

  container.querySelector('[data-demo-logout]')?.addEventListener('click', () => {
    openConfirm({
      title: '登出展示',
      message: '這是免登入的前端互動原型，正式版才會有真正的帳號登入與登出流程。要切換其他好友身份體驗嗎？',
      confirmText: '知道了',
      danger: false,
      onConfirm: () => showToast('原型維持目前瀏覽狀態', 'default'),
    });
  });
}
