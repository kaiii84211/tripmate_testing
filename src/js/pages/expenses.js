import { icon } from '../icons.js';
import {
  calculateEqualSplit,
  computeExpenseSummary,
  formatCurrency,
  formatShortDate,
  getVisibleTripsForUser,
  validateCustomSplit,
} from '../logic.js';
import {
  deleteExpense,
  getCurrentUser,
  getFriendById,
  getState,
  saveExpense,
  toggleTransferSettled,
} from '../store.js';
import {
  closeModal,
  escapeHtml,
  openConfirm,
  openModal,
  renderAvatar,
  renderEmptyState,
  showToast,
} from '../ui.js';

let selectedTripId = '';

export function setExpenseTrip(tripId) {
  selectedTripId = tripId;
}

export function renderExpenses() {
  const state = getState();
  const me = getCurrentUser();
  const visibleTrips = getVisibleTripsForUser(state.trips, me.id);

  if (!visibleTrips.length) {
    return renderEmptyState({
      iconName: 'wallet',
      title: '尚無可檢視的出遊帳務',
      desc: '先建立一趟出遊，即可開始登錄共同支出與自動分帳結算。',
      actionLabel: '建立出遊',
      actionAttr: 'data-action="new-trip"',
    });
  }

  if (!selectedTripId || !visibleTrips.some((t) => t.id === selectedTripId)) {
    selectedTripId = visibleTrips[0].id;
  }

  const trip = visibleTrips.find((t) => t.id === selectedTripId);
  const tripExpenses = state.expenses.filter((e) => e.tripId === trip.id);
  const summary = computeExpenseSummary(tripExpenses, trip.memberIds, trip.id, state.settledTransfers);
  const myStat = summary.byFriend[me.id] || { paid: 0, owed: 0, settledOut: 0, net: 0 };
  const myPending = summary.transfers
    .filter((tr) => !tr.settled && tr.fromId === me.id)
    .reduce((sum, tr) => sum + tr.amount, 0);

  return `
    <div class="page-head">
      <div class="page-head-copy">
        <p class="page-kicker">支援平均分攤、自訂分攤與誰該付給誰自動結算試算</p>
        <h1 class="page-heading">費用與分帳</h1>
      </div>
      <div class="page-head-actions">
        <button type="button" class="btn btn-primary" data-new-expense="${escapeHtml(trip.id)}">${icon('plus', 16)} 新增支出</button>
      </div>
    </div>

    <div class="toolbar">
      <label class="sr-only" for="exp-trip-select">選擇出遊</label>
      <select id="exp-trip-select" class="form-select" style="max-width:280px" data-expense-trip-select>
        ${visibleTrips
          .map(
            (t) => `<option value="${escapeHtml(t.id)}" ${t.id === trip.id ? 'selected' : ''}>${escapeHtml(t.title)}（${t.memberIds.length} 人）</option>`
          )
          .join('')}
      </select>
      <span class="meta-line">共有 ${tripExpenses.length} 筆支出紀錄</span>
    </div>

    <section class="summary-grid-4">
      <div class="stat-card">
        <p class="stat-label">出遊總支出</p>
        <p class="stat-value">${formatCurrency(summary.totalSpent)}</p>
        <p class="stat-note">${trip.memberIds.length} 位參與成員分攤</p>
      </div>
      <div class="stat-card">
        <p class="stat-label">我的墊付金額</p>
        <p class="stat-value">${formatCurrency(myStat.paid)}</p>
        <p class="stat-note">先替大家代墊的費用</p>
      </div>
      <div class="stat-card">
        <p class="stat-label">我的應付總額</p>
        <p class="stat-value">${formatCurrency(myStat.owed)}</p>
        <p class="stat-note">已清帳轉出 ${formatCurrency(myStat.settledOut)}</p>
      </div>
      <div class="stat-card">
        <p class="stat-label">個人待付款</p>
        <p class="stat-value ${myPending > 0 ? 'text-warn' : 'text-success'}">${formatCurrency(myPending)}</p>
        <p class="stat-note">${myPending === 0 ? '本趟目前無待付款' : '可於右側結算清單確認'}</p>
      </div>
    </section>

    <section class="expense-split-grid">
      <div class="card">
        <div class="card-head">
          <h2 class="card-title">好友帳務一覽</h2>
          <span class="meta-line">正數表示待收回 · 負數表示待支付</span>
        </div>
        <div class="table-wrap desktop-table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>好友</th>
                <th class="is-num">墊付</th>
                <th class="is-num">應付</th>
                <th class="is-num">已付款</th>
                <th class="is-num">淨差額</th>
              </tr>
            </thead>
            <tbody>
              ${trip.memberIds
                .map((id) => {
                  const f = getFriendById(id);
                  const st = summary.byFriend[id];
                  return `<tr>
                    <td>
                      <span style="display:inline-flex;align-items:center;gap:8px;font-weight:600">
                        ${renderAvatar(f, 'xs')}
                        ${escapeHtml(f ? f.nickname : '')}
                      </span>
                    </td>
                    <td class="is-num">${formatCurrency(st.paid)}</td>
                    <td class="is-num">${formatCurrency(st.owed)}</td>
                    <td class="is-num">${formatCurrency(st.settledOut)}</td>
                    <td class="is-num"><strong class="${st.net < 0 ? 'text-warn' : st.net > 0 ? 'text-success' : ''}">${st.net > 0 ? '+' : ''}${formatCurrency(st.net)}</strong></td>
                  </tr>`;
                })
                .join('')}
            </tbody>
          </table>
        </div>
        <div class="mobile-card-list">
          ${trip.memberIds
            .map((id) => {
              const f = getFriendById(id);
              const st = summary.byFriend[id];
              return `<div class="mobile-expense-card">
                <div class="mobile-expense-top">
                  <span style="display:inline-flex;align-items:center;gap:8px;font-weight:700">${renderAvatar(f, 'xs')}${escapeHtml(f ? f.nickname : '')}</span>
                  <strong class="mono ${st.net < 0 ? 'text-warn' : st.net > 0 ? 'text-success' : ''}">${st.net > 0 ? '+' : ''}${formatCurrency(st.net)}</strong>
                </div>
                <div class="meta-line">
                  <span class="tabular">墊付 ${formatCurrency(st.paid)}</span>
                  <span class="meta-sep">·</span>
                  <span class="tabular">應付 ${formatCurrency(st.owed)}</span>
                  <span class="meta-sep">·</span>
                  <span class="tabular">已付 ${formatCurrency(st.settledOut)}</span>
                </div>
              </div>`;
            })
            .join('')}
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <h2 class="card-title">結算建議（誰付給誰）</h2>
        </div>
        ${
          summary.transfers.length
            ? `<div>
                ${summary.transfers
                  .map((tr) => {
                    const from = getFriendById(tr.fromId);
                    const to = getFriendById(tr.toId);
                    return `<div class="settlement-row ${tr.settled ? 'is-settled' : ''}">
                      <div style="min-width:0">
                        <div class="settlement-flow">
                          ${renderAvatar(from, 'xs')}
                          <span>${escapeHtml(from ? from.nickname : '')}</span>
                          ${icon('arrowRight', 14)}
                          ${renderAvatar(to, 'xs')}
                          <span>${escapeHtml(to ? to.nickname : '')}</span>
                        </div>
                        <div class="meta-line" style="margin-top:4px">
                          <span class="status-label ${tr.settled ? 'status-success' : 'status-warn'}">${tr.settled ? '已結清' : '未結清'}</span>
                          <span class="meta-sep">·</span>
                          <span class="settlement-amount" style="font-size:13px">${formatCurrency(tr.amount)}</span>
                        </div>
                      </div>
                      <button type="button" class="btn ${tr.settled ? 'btn-secondary' : 'btn-primary'} btn-sm" data-toggle-settle="${escapeHtml(tr.key)}">
                        ${tr.settled ? '設回未結清' : '確認收款'}
                      </button>
                    </div>`;
                  })
                  .join('')}
              </div>`
            : `<p class="text-muted" style="font-size:var(--text-sm)">本趟所有人的墊付與應付已完全平衡，無需轉帳。</p>`
        }
      </div>
    </section>

    <section class="card">
      <div class="card-head">
        <h2 class="card-title">支出明細</h2>
      </div>
      ${
        tripExpenses.length
          ? `<div class="table-wrap desktop-table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>支出名稱</th>
                    <th>日期</th>
                    <th>付款者</th>
                    <th>分攤方式</th>
                    <th class="is-num">金額</th>
                    <th class="is-num">操作</th>
                  </tr>
                </thead>
                <tbody>
                  ${tripExpenses
                    .map((exp) => {
                      const payer = getFriendById(exp.payerId);
                      const count = Object.keys(exp.splitMap || {}).length;
                      return `<tr>
                        <td>
                          <strong>${escapeHtml(exp.title)}</strong>
                          ${exp.note ? `<div class="text-muted" style="font-size:12px">${escapeHtml(exp.note)}</div>` : ''}
                        </td>
                        <td class="mono">${escapeHtml(formatShortDate(exp.date))}</td>
                        <td>${escapeHtml(payer ? payer.nickname : '')}</td>
                        <td>${exp.splitType === 'custom' ? '自訂分攤' : '平均分攤'}（${count} 人）</td>
                        <td class="is-num"><strong>${formatCurrency(exp.amount)}</strong></td>
                        <td class="is-num">
                          <button type="button" class="icon-btn" style="width:32px;height:32px" data-edit-expense="${escapeHtml(exp.id)}" aria-label="編輯 ${escapeHtml(exp.title)}">${icon('edit', 14)}</button>
                          <button type="button" class="icon-btn" style="width:32px;height:32px;color:var(--danger)" data-delete-expense="${escapeHtml(exp.id)}" aria-label="刪除 ${escapeHtml(exp.title)}">${icon('trash', 14)}</button>
                        </td>
                      </tr>`;
                    })
                    .join('')}
                </tbody>
              </table>
            </div>
            <div class="mobile-card-list">
              ${tripExpenses
                .map((exp) => {
                  const payer = getFriendById(exp.payerId);
                  return `<div class="mobile-expense-card">
                    <div class="mobile-expense-top">
                      <strong>${escapeHtml(exp.title)}</strong>
                      <span class="mono" style="font-weight:700">${formatCurrency(exp.amount)}</span>
                    </div>
                    <div class="meta-line">
                      <span>${escapeHtml(payer ? payer.nickname : '')} 付款</span>
                      <span class="meta-sep">·</span>
                      <span>${exp.splitType === 'custom' ? '自訂' : '平均'}分攤</span>
                      <span class="meta-sep">·</span>
                      <span class="tabular">${escapeHtml(formatShortDate(exp.date))}</span>
                    </div>
                    ${exp.note ? `<p class="text-secondary" style="font-size:12px">${escapeHtml(exp.note)}</p>` : ''}
                    <div style="display:flex;gap:8px;margin-top:4px">
                      <button type="button" class="btn btn-secondary btn-sm" data-edit-expense="${escapeHtml(exp.id)}">編輯</button>
                      <button type="button" class="btn btn-danger-ghost btn-sm" data-delete-expense="${escapeHtml(exp.id)}">刪除</button>
                    </div>
                  </div>`;
                })
                .join('')}
            </div>`
          : `<p class="text-muted" style="font-size:var(--text-sm)">這趟出遊還沒有支出紀錄，點擊右上角「新增支出」開始試算。</p>`
      }
    </section>
  `;
}

export function openExpenseModal(defaultTripId = '', existingExpense = null) {
  const state = getState();
  const me = getCurrentUser();
  const visibleTrips = getVisibleTripsForUser(state.trips, me.id);
  const isEdit = Boolean(existingExpense);
  const tripId = isEdit ? existingExpense.tripId : defaultTripId || selectedTripId || (visibleTrips[0] && visibleTrips[0].id) || '';
  const trip = visibleTrips.find((t) => t.id === tripId) || visibleTrips[0];
  const memberIds = trip ? trip.memberIds : state.friends.map((f) => f.id);

  let splitType = isEdit ? existingExpense.splitType : 'equal';
  let customValues = isEdit && existingExpense.splitMap ? { ...existingExpense.splitMap } : {};

  openModal({
    title: isEdit ? '編輯支出' : '新增支出（即時試算）',
    size: 'lg',
    bodyHtml: `
      <form id="expense-form" class="form-grid" novalidate>
        <div class="form-field">
          <label class="form-label" for="exp-trip">所屬出遊</label>
          <select id="exp-trip" name="tripId" class="form-select">
            ${visibleTrips
              .map(
                (t) => `<option value="${escapeHtml(t.id)}" ${t.id === tripId ? 'selected' : ''}>${escapeHtml(t.title)}</option>`
              )
              .join('')}
          </select>
        </div>
        <div class="form-field">
          <label class="form-label" for="exp-date">消費日期</label>
          <input id="exp-date" name="date" class="form-input" type="date" value="${escapeHtml(isEdit ? existingExpense.date : '2026-12-22')}" />
        </div>
        <div class="form-field form-field-full">
          <label class="form-label" for="exp-title">支出名稱<span class="form-required">*</span></label>
          <input id="exp-title" name="title" class="form-input" type="text" required placeholder="例如：海產餐廳合菜晚餐" value="${escapeHtml(isEdit ? existingExpense.title : '')}" />
        </div>
        <div class="form-field">
          <label class="form-label" for="exp-amount">金額（NT$）<span class="form-required">*</span></label>
          <input id="exp-amount" name="amount" class="form-input mono" type="number" min="1" step="1" required placeholder="例如：1800" value="${escapeHtml(isEdit ? existingExpense.amount : '')}" />
        </div>
        <div class="form-field">
          <label class="form-label" for="exp-payer">付款者<span class="form-required">*</span></label>
          <select id="exp-payer" name="payerId" class="form-select">
            ${memberIds
              .map((id) => {
                const f = getFriendById(id);
                const selected = (isEdit ? existingExpense.payerId : me.id) === id;
                return `<option value="${escapeHtml(id)}" ${selected ? 'selected' : ''}>${escapeHtml(f ? f.nickname : id)}</option>`;
              })
              .join('')}
          </select>
        </div>
        <div class="form-field form-field-full">
          <span class="form-label">分攤方式</span>
          <div class="segmented" role="tablist">
            <button type="button" class="segmented-btn ${splitType === 'equal' ? 'is-active' : ''}" data-split-mode="equal">平均分攤</button>
            <button type="button" class="segmented-btn ${splitType === 'custom' ? 'is-active' : ''}" data-split-mode="custom">自訂分攤</button>
          </div>
        </div>
        <div id="split-panel-equal" class="form-field form-field-full" style="display:${splitType === 'equal' ? 'flex' : 'none'}">
          <span class="form-label">分攤成員（即時試算每人應付）</span>
          <div class="member-picker" id="equal-members-box"></div>
        </div>
        <div id="split-panel-custom" class="form-field form-field-full" style="display:${splitType === 'custom' ? 'flex' : 'none'}">
          <span class="form-label">輸入每位成員應付金額（NT$）</span>
          <div class="custom-split-list" id="custom-members-box"></div>
        </div>
        <div class="form-field form-field-full">
          <div id="split-live-preview" class="split-preview-box">請輸入金額以檢視分攤試算</div>
        </div>
        <div class="form-field form-field-full">
          <label class="form-label" for="exp-note">備註</label>
          <textarea id="exp-note" name="note" class="form-textarea" placeholder="例如：含服務費、部分成員沒點飲料...">${escapeHtml(isEdit ? existingExpense.note : '')}</textarea>
        </div>
        <p id="exp-form-error" class="form-error form-field-full" style="display:none"></p>
      </form>
    `,
    footerHtml: `
      <button type="button" class="btn btn-secondary" data-close-modal>取消</button>
      <button type="submit" form="expense-form" class="btn btn-primary">${isEdit ? '儲存變更' : '新增支出'}</button>
    `,
    onMount: (dialog) => {
      const form = dialog.querySelector('#expense-form');
      const amountInput = dialog.querySelector('#exp-amount');
      const tripSelect = dialog.querySelector('#exp-trip');
      const payerSelect = dialog.querySelector('#exp-payer');
      const equalBox = dialog.querySelector('#equal-members-box');
      const customBox = dialog.querySelector('#custom-members-box');
      const equalPanel = dialog.querySelector('#split-panel-equal');
      const customPanel = dialog.querySelector('#split-panel-custom');
      const previewEl = dialog.querySelector('#split-live-preview');
      const errorEl = dialog.querySelector('#exp-form-error');

      let currentMembers = [...memberIds];
      let checkedSet = new Set(
        isEdit && existingExpense.splitMap ? Object.keys(existingExpense.splitMap) : currentMembers
      );

      function renderMemberBoxes() {
        payerSelect.innerHTML = currentMembers
          .map((id) => {
            const f = getFriendById(id);
            return `<option value="${escapeHtml(id)}" ${id === (isEdit ? existingExpense.payerId : me.id) ? 'selected' : ''}>${escapeHtml(f ? f.nickname : id)}</option>`;
          })
          .join('');

        equalBox.innerHTML = currentMembers
          .map((id) => {
            const f = getFriendById(id);
            const checked = checkedSet.has(id);
            return `<label class="member-check ${checked ? 'is-selected' : ''}">
              <input type="checkbox" value="${escapeHtml(id)}" ${checked ? 'checked' : ''} />
              ${renderAvatar(f, 'xs')}
              <span class="truncate">${escapeHtml(f ? f.nickname : id)}</span>
            </label>`;
          })
          .join('');

        equalBox.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
          cb.addEventListener('change', () => {
            if (cb.checked) checkedSet.add(cb.value);
            else checkedSet.delete(cb.value);
            cb.closest('.member-check')?.classList.toggle('is-selected', cb.checked);
            updatePreview();
          });
        });

        customBox.innerHTML = currentMembers
          .map((id) => {
            const f = getFriendById(id);
            const val = customValues[id] ?? '';
            return `<div class="custom-split-row">
              <span style="display:inline-flex;align-items:center;gap:8px;font-size:var(--text-sm);font-weight:500">${renderAvatar(f, 'xs')}${escapeHtml(f ? f.nickname : id)}</span>
              <input type="number" min="0" step="1" class="form-input mono" data-custom-uid="${escapeHtml(id)}" value="${escapeHtml(val)}" placeholder="0" aria-label="${escapeHtml(f ? f.nickname : id)} 金額" />
            </div>`;
          })
          .join('');

        customBox.querySelectorAll('[data-custom-uid]').forEach((inp) => {
          inp.addEventListener('input', () => {
            customValues[inp.dataset.customUid] = inp.value === '' ? 0 : Number(inp.value);
            updatePreview();
          });
        });
      }

      function updatePreview() {
        const total = Math.round(Number(amountInput.value) || 0);
        if (total <= 0) {
          previewEl.classList.remove('is-error');
          previewEl.textContent = '請先輸入大於 0 的總金額以即時試算';
          return;
        }
        if (splitType === 'equal') {
          const ids = currentMembers.filter((id) => checkedSet.has(id));
          if (!ids.length) {
            previewEl.classList.add('is-error');
            previewEl.textContent = '請至少勾選一位分攤成員';
            return;
          }
          const map = calculateEqualSplit(total, ids);
          const perPerson = ids.map((id) => `${getFriendById(id)?.nickname || id} ${formatCurrency(map[id])}`).join(' · ');
          previewEl.classList.remove('is-error');
          previewEl.textContent = `平均試算：${perPerson}`;
        } else {
          const result = validateCustomSplit(total, customValues);
          if (result.valid) {
            previewEl.classList.remove('is-error');
            previewEl.textContent = `自訂金額總和 ${formatCurrency(result.sum)}，與總額完全相符`;
          } else {
            previewEl.classList.add('is-error');
            previewEl.textContent =
              result.diff > 0
                ? `已分配 ${formatCurrency(result.sum)}，還差 ${formatCurrency(result.diff)}`
                : `已分配 ${formatCurrency(result.sum)}，超出 ${formatCurrency(Math.abs(result.diff))}`;
          }
        }
      }

      dialog.querySelectorAll('[data-split-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          splitType = btn.dataset.splitMode;
          dialog.querySelectorAll('[data-split-mode]').forEach((b) => b.classList.toggle('is-active', b === btn));
          equalPanel.style.display = splitType === 'equal' ? 'flex' : 'none';
          customPanel.style.display = splitType === 'custom' ? 'flex' : 'none';
          if (splitType === 'custom' && Object.values(customValues).every((v) => !v)) {
            const total = Math.round(Number(amountInput.value) || 0);
            if (total > 0) {
              const eq = calculateEqualSplit(total, currentMembers);
              customValues = { ...eq };
              renderMemberBoxes();
            }
          }
          updatePreview();
        });
      });

      tripSelect.addEventListener('change', () => {
        const nextTrip = visibleTrips.find((t) => t.id === tripSelect.value);
        if (nextTrip) {
          currentMembers = [...nextTrip.memberIds];
          checkedSet = new Set(currentMembers);
          customValues = {};
          renderMemberBoxes();
          updatePreview();
        }
      });

      amountInput.addEventListener('input', updatePreview);

      renderMemberBoxes();
      updatePreview();

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const title = String(fd.get('title') || '').trim();
        const amount = Math.round(Number(amountInput.value) || 0);

        if (!title || amount <= 0) {
          errorEl.textContent = '請填寫支出名稱與大於 0 的金額。';
          errorEl.style.display = 'block';
          return;
        }

        let splitMap = {};
        if (splitType === 'equal') {
          const ids = currentMembers.filter((id) => checkedSet.has(id));
          if (!ids.length) {
            errorEl.textContent = '請至少選擇一位分攤成員。';
            errorEl.style.display = 'block';
            return;
          }
          splitMap = calculateEqualSplit(amount, ids);
        } else {
          const check = validateCustomSplit(amount, customValues);
          if (!check.valid) {
            errorEl.textContent = '自訂分攤金額總和必須等於支出總金額。';
            errorEl.style.display = 'block';
            return;
          }
          Object.entries(customValues).forEach(([uid, val]) => {
            if (Number(val) > 0) splitMap[uid] = Math.round(Number(val));
          });
        }

        selectedTripId = String(fd.get('tripId') || tripId);
        saveExpense({
          id: isEdit ? existingExpense.id : undefined,
          tripId: selectedTripId,
          title,
          amount,
          payerId: String(fd.get('payerId') || me.id),
          splitType,
          splitMap,
          date: String(fd.get('date') || '2026-12-22'),
          note: String(fd.get('note') || '').trim(),
        });
        closeModal();
        showToast(isEdit ? '支出已更新並重新試算' : `已新增支出「${title}」`, 'success');
      });
    },
  });
}

export function confirmDeleteExpense(expenseId) {
  const exp = getState().expenses.find((e) => e.id === expenseId);
  if (!exp) return;
  openConfirm({
    title: '刪除支出',
    message: `確定要移除「${exp.title}（${formatCurrency(exp.amount)}）」嗎？結算金額會即時重新計算。`,
    onConfirm: () => {
      deleteExpense(expenseId);
      showToast('支出已移除', 'success');
    },
  });
}

export function handleToggleSettle(transferKey) {
  toggleTransferSettled(transferKey);
  showToast('已更新清帳狀態', 'success');
}
