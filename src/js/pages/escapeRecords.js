import { MEDIA_ASSETS } from '../data.js';
import { icon } from '../icons.js';
import { formatShortDate, getVisibleTripsForUser } from '../logic.js';
import { deleteEscapeRecord, getCurrentUser, getState, saveEscapeRecord } from '../store.js';
import {
  closeModal,
  escapeHtml,
  openConfirm,
  openModal,
  renderAvatar,
  renderAvatarStack,
  renderEmptyState,
  renderSafeImg,
  showToast,
} from '../ui.js';

export function renderEscapeRecords() {
  const state = getState();
  const records = [...state.escapeRecords].sort((a, b) => b.playedDate.localeCompare(a.playedDate));
  const clearedCount = records.filter((r) => r.escaped).length;
  const rate = records.length ? Math.round((clearedCount / records.length) * 100) : 0;

  return `
    <div class="page-head">
      <div class="page-head-copy">
        <p class="page-kicker">破關結果為整隊共用，可獨立建立不綁定出遊 · 團隊破關率 ${rate}%（${clearedCount}/${records.length}）</p>
        <h1 class="page-heading">密室破關紀錄</h1>
      </div>
      <div class="page-head-actions">
        <button type="button" class="btn btn-primary" data-new-record="">${icon('plus', 16)} 新增破關紀錄</button>
      </div>
    </div>

    ${
      records.length
        ? `<div class="records-grid">
            ${records
              .map((rec) => {
                const game = state.escapeGames.find((g) => g.id === rec.gameId);
                const store = state.escapeStores.find((s) => s.id === rec.storeId);
                const trip = rec.tripId ? state.trips.find((t) => t.id === rec.tripId) : null;
                return `<article class="card record-card">
                  ${
                    rec.photo
                      ? `<div class="record-media media-frame">${renderSafeImg(rec.photo, game ? game.name : '破關紀錄')}</div>`
                      : ''
                  }
                  <div class="meta-line">
                    <span class="status-label ${rec.escaped ? 'status-success' : 'status-warn'}">${rec.escaped ? '破關成功' : '挑戰未果'}</span>
                    <span class="meta-sep">·</span>
                    <span class="mono">${escapeHtml(formatShortDate(rec.playedDate))}</span>
                    <span class="meta-sep">·</span>
                    <span class="mono">耗時 ${escapeHtml(rec.elapsedTime)}</span>
                  </div>
                  <div>
                    <h2 class="trip-card-title">${escapeHtml(game ? game.name : '未知主題')}</h2>
                    <p class="meta-line" style="margin-top:2px">
                      <span>${escapeHtml(store ? store.name : '')}</span>
                      ${trip ? `<span class="meta-sep">·</span><span>關聯出遊：${escapeHtml(trip.title)}</span>` : `<span class="meta-sep">·</span><span>獨立紀錄</span>`}
                    </p>
                  </div>
                  <p class="record-note">${escapeHtml(rec.note || '尚無團隊心得。')}</p>
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding-top:10px;border-top:1px solid var(--border);margin-top:auto">
                    <div style="display:flex;align-items:center;gap:8px">
                      ${renderAvatarStack(rec.participantIds, 6, 'xs')}
                      <span class="text-muted" style="font-size:12px">${rec.participantIds.length} 位參與</span>
                    </div>
                    <div style="display:flex;gap:4px">
                      <button type="button" class="icon-btn" style="width:32px;height:32px" data-edit-record="${escapeHtml(rec.id)}" aria-label="編輯破關紀錄">${icon('edit', 14)}</button>
                      <button type="button" class="icon-btn" style="width:32px;height:32px;color:var(--danger)" data-delete-record="${escapeHtml(rec.id)}" aria-label="刪除破關紀錄">${icon('trash', 14)}</button>
                    </div>
                  </div>
                </article>`;
              })
              .join('')}
          </div>`
        : renderEmptyState({
            iconName: 'flag',
            title: '還沒有密室破關紀錄',
            desc: '記下這場挑戰的隊友、花費時間與團隊心得。',
            actionLabel: '新增第一筆紀錄',
            actionAttr: 'data-new-record=""',
          })
    }
  `;
}

export function openEscapeRecordModal(defaultGameId = '', existingRecord = null) {
  const state = getState();
  const me = getCurrentUser();
  const visibleTrips = getVisibleTripsForUser(state.trips, me.id);
  const isEdit = Boolean(existingRecord);
  const selectedGameId = isEdit ? existingRecord.gameId : defaultGameId || (state.escapeGames[0] && state.escapeGames[0].id);
  const selectedParticipants = new Set(
    isEdit ? existingRecord.participantIds : state.friends.map((f) => f.id)
  );

  openModal({
    title: isEdit ? '編輯破關紀錄' : '新增團隊破關紀錄',
    size: 'lg',
    bodyHtml: `
      <form id="record-form" class="form-grid" novalidate>
        <div class="form-field form-field-full">
          <label class="form-label" for="rec-game">密室遊戲主題<span class="form-required">*</span></label>
          <select id="rec-game" name="gameId" class="form-select">
            ${state.escapeGames
              .map((g) => {
                const st = state.escapeStores.find((s) => s.id === g.storeId);
                return `<option value="${escapeHtml(g.id)}" ${g.id === selectedGameId ? 'selected' : ''}>${escapeHtml(g.name)} — ${escapeHtml(st ? st.name : '')}</option>`;
              })
              .join('')}
          </select>
        </div>
        <div class="form-field">
          <label class="form-label" for="rec-date">遊玩日期<span class="form-required">*</span></label>
          <input id="rec-date" name="playedDate" class="form-input" type="date" value="${escapeHtml(isEdit ? existingRecord.playedDate : '2026-12-22')}" required />
        </div>
        <div class="form-field">
          <label class="form-label" for="rec-time">花費時間</label>
          <input id="rec-time" name="elapsedTime" class="form-input mono" type="text" placeholder="例如：58:40" value="${escapeHtml(isEdit ? existingRecord.elapsedTime : '58:00')}" />
        </div>
        <div class="form-field">
          <label class="form-label" for="rec-result">團隊結果（整隊共用）</label>
          <select id="rec-result" name="escaped" class="form-select">
            <option value="true" ${(!isEdit || existingRecord.escaped) ? 'selected' : ''}>破關成功</option>
            <option value="false" ${isEdit && !existingRecord.escaped ? 'selected' : ''}>挑戰未果</option>
          </select>
        </div>
        <div class="form-field">
          <label class="form-label" for="rec-trip">綁定出遊（可選獨立紀錄）</label>
          <select id="rec-trip" name="tripId" class="form-select">
            <option value="">不綁定出遊（獨立紀錄）</option>
            ${visibleTrips
              .map(
                (t) => `<option value="${escapeHtml(t.id)}" ${isEdit && existingRecord.tripId === t.id ? 'selected' : ''}>${escapeHtml(t.title)}</option>`
              )
              .join('')}
          </select>
        </div>
        <div class="form-field form-field-full">
          <label class="form-label">實際參與成員（排行榜僅計入參與者）<span class="form-required">*</span></label>
          <div class="member-picker">
            ${state.friends
              .map((f) => {
                const checked = selectedParticipants.has(f.id);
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
          <label class="form-label" for="rec-note">團隊心得</label>
          <textarea id="rec-note" name="note" class="form-textarea" placeholder="分享印象最深的機關、爆笑瞬間或通關關鍵...">${escapeHtml(isEdit ? existingRecord.note : '')}</textarea>
        </div>
        <p id="rec-form-error" class="form-error form-field-full" style="display:none"></p>
      </form>
    `,
    footerHtml: `
      <button type="button" class="btn btn-secondary" data-close-modal>取消</button>
      <button type="submit" form="record-form" class="btn btn-primary">${isEdit ? '儲存變更' : '登錄紀錄'}</button>
    `,
    onMount: (dialog) => {
      const form = dialog.querySelector('#record-form');
      const errorEl = dialog.querySelector('#rec-form-error');
      form.querySelectorAll('input[name="participantIds"]').forEach((cb) => {
        cb.addEventListener('change', () => {
          cb.closest('.member-check')?.classList.toggle('is-selected', cb.checked);
        });
      });
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const gameId = String(fd.get('gameId') || '');
        const game = state.escapeGames.find((g) => g.id === gameId);
        const participantIds = fd.getAll('participantIds').map(String);
        if (!participantIds.length) {
          errorEl.textContent = '請至少選擇一位實際參與的隊友。';
          errorEl.style.display = 'block';
          return;
        }
        saveEscapeRecord({
          id: isEdit ? existingRecord.id : undefined,
          gameId,
          storeId: game ? game.storeId : '',
          tripId: String(fd.get('tripId') || ''),
          playedDate: String(fd.get('playedDate') || '2026-12-22'),
          elapsedTime: String(fd.get('elapsedTime') || '—').trim(),
          escaped: fd.get('escaped') === 'true',
          participantIds,
          note: String(fd.get('note') || '').trim(),
          photo: isEdit ? existingRecord.photo : game?.hasPhoto ? MEDIA_ASSETS.escape : null,
        });
        closeModal();
        showToast(isEdit ? '破關紀錄已更新' : '已新增團隊破關紀錄', 'success');
      });
    },
  });
}

export function confirmDeleteEscapeRecord(recordId) {
  openConfirm({
    title: '刪除破關紀錄',
    message: '確定要移除這筆團隊破關紀錄嗎？個人密室統計與排行榜將同步更新。',
    onConfirm: () => {
      deleteEscapeRecord(recordId);
      showToast('破關紀錄已移除', 'success');
    },
  });
}
