/* StudyOS 2027 — Giao diện tab 💰 Chi tiêu (4 ngăn). Dữ liệu: finance-store.js (window.StudyOSFinance). */
(function () {
  'use strict';
  const F = window.StudyOSFinance;
  if (!F) return;

  const BUCKET_META = {
    momo: { name: 'MoMo', icon: '💳', cls: 'momo' },
    ln: { name: 'Light Novel', icon: '📚', cls: 'ln' },
    mb: { name: 'MB Bank', icon: '🏦', cls: 'mb' },
    dedicated: { name: 'Mục đích riêng', icon: '🎯', cls: 'dedicated' }
  };
  const CAT_META = {
    food: 'Ăn uống', transport: 'Đi lại', print: 'In ấn', ln: 'Light Novel', dedicated: 'Mục đích riêng', other: 'Khác'
  };
  const QUICK = [15000, 25000, 35000, 50000];
  const money = n => F.formatMoney(n);
  const esc = s => (typeof escapeHtml === 'function' ? escapeHtml(String(s == null ? '' : s)) : String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const $ = id => document.getElementById(id);
  const pad = n => (n < 10 ? '0' + n : '' + n);
  function today() { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseAmount(v) { const n = parseInt(String(v || '').replace(/[^\d]/g, ''), 10); return isFinite(n) ? n : 0; }
  function toast(m) { if (typeof showToast === 'function') showToast(m); }

  let incType = 'allowance';
  let expCat = 'food';
  let expBucketManual = false;
  let reportWeek = '';
  let chart = null;
  let histLimit = 30;
  let initialized = false;

  function injectViewsAndNav() {
    const nav = document.querySelector('.nav-menu');
    const main = document.querySelector('.main-content');
    if (!nav || !main) return false;
    if (!nav.querySelector('[data-tab="finance"]')) {
      const btn = document.createElement('button');
      btn.className = 'nav-item';
      btn.dataset.tab = 'finance';
      btn.innerHTML = '<span class="nav-icon">💰</span><span>Chi tiêu</span>';
      const anchor = nav.querySelector('[data-tab="journal"]') || nav.querySelector('[data-tab="analytics"]');
      if (anchor && anchor.parentNode === nav) anchor.insertAdjacentElement('afterend', btn);
      else nav.appendChild(btn);
      btn.addEventListener('click', () => { if (typeof switchTab === 'function') switchTab('finance'); });
    }
    if (!$('view-finance')) {
      const sec = document.createElement('section');
      sec.className = 'view';
      sec.id = 'view-finance';
      sec.innerHTML = `
        <header class="view-header"><div class="header-left"><h1>💰 Chi tiêu 4 ngăn</h1></div>
          <div class="header-right"><span class="fin-week-pill" id="fin-week-pill"></span></div></header>
        <div class="fin-wrap">
          <div class="fin-cards" id="fin-cards"></div>
          <div class="fin-panel"><h3>Trần chi tuần này</h3><div id="fin-caps"></div></div>
          <div class="fin-forms">
            <form class="fin-panel" id="fin-income-form" autocomplete="off">
              <h3>+ Nhận tiền</h3>
              <div class="fin-toggle" id="fin-inc-type">
                <button type="button" data-type="allowance" class="active">Tự chia</button>
                <button type="button" data-type="dedicated">Mục đích riêng</button>
              </div>
              <div class="fin-row">
                <input id="fin-inc-amount" class="fin-input" inputmode="numeric" placeholder="Số tiền (₫)" />
                <input id="fin-inc-date" class="fin-input" type="date" />
              </div>
              <input id="fin-inc-note" class="fin-input" placeholder="Ghi chú (tuỳ chọn)" />
              <div class="fin-preview" id="fin-inc-preview"></div>
              <button type="submit" class="btn-primary full-btn">Lưu khoản nhận</button>
            </form>
            <form class="fin-panel" id="fin-expense-form" autocomplete="off">
              <h3>− Chi tiền</h3>
              <div class="fin-chips" id="fin-exp-cats"></div>
              <div class="fin-row">
                <input id="fin-exp-amount" class="fin-input" inputmode="numeric" placeholder="Số tiền (₫)" />
                <input id="fin-exp-date" class="fin-input" type="date" />
              </div>
              <div class="fin-chips fin-quick" id="fin-exp-quick">${QUICK.map(q => `<button type="button" class="fin-chip" data-q="${q}">+${q / 1000}k</button>`).join('')}</div>
              <input id="fin-exp-note" class="fin-input" placeholder="Ghi chú (vd: cơm trưa)" />
              <div class="fin-row"><label class="fin-label">Trừ từ ngăn</label>
                <select id="fin-exp-bucket" class="fin-input">${Object.keys(BUCKET_META).map(b => `<option value="${b}">${BUCKET_META[b].icon} ${BUCKET_META[b].name}</option>`).join('')}</select></div>
              <button type="submit" class="btn-primary full-btn">Lưu khoản chi</button>
            </form>
          </div>
          <div class="fin-panel"><div class="fin-panel-head"><h3>Giao dịch gần đây</h3></div><div id="fin-history"></div></div>
          <div class="fin-panel">
            <div class="fin-panel-head"><h3>Báo cáo tuần</h3><select id="fin-week-select" class="fin-input fin-week-select"></select></div>
            <div id="fin-report"></div>
            <div class="fin-chart-wrap"><canvas id="fin-chart"></canvas></div>
          </div>
          <div class="fin-panel">
            <h3>Cài đặt</h3>
            <div class="fin-settings">
              <label>Trần Ăn uống/tuần<input id="fin-set-food" class="fin-input" inputmode="numeric" /></label>
              <label>Trần Đi lại/tuần<input id="fin-set-transport" class="fin-input" inputmode="numeric" /></label>
              <label>Trần In ấn/tuần<input id="fin-set-print" class="fin-input" inputmode="numeric" /></label>
              <label>Tỷ lệ LN (0–1)<input id="fin-set-ratio" class="fin-input" inputmode="decimal" /></label>
              <label>Đáy MB Bank<input id="fin-set-mbfloor" class="fin-input" inputmode="numeric" /></label>
              <label>Mục tiêu mua LN<input id="fin-set-lntarget" class="fin-input" inputmode="numeric" /></label>
            </div>
            <p class="fin-hint">Đổi cài đặt chỉ áp dụng cho giao dịch mới, không tính lại lịch sử.</p>
            <div class="fin-actions">
              <button type="button" class="btn-primary btn-sm" id="fin-set-save">Lưu cài đặt</button>
              <button type="button" class="btn-ghost btn-sm" id="fin-export-json">⬇ JSON</button>
              <button type="button" class="btn-ghost btn-sm" id="fin-export-csv">⬇ CSV</button>
              <button type="button" class="btn-ghost btn-sm" id="fin-import-btn">⬆ Nhập JSON</button>
              <input type="file" id="fin-import-file" accept=".json,application/json" hidden />
            </div>
          </div>
        </div>`;
      main.appendChild(sec);
    }
    if (!$('modal-finance-edit')) {
      const m = document.createElement('div');
      m.className = 'modal-backdrop hidden';
      m.id = 'modal-finance-edit';
      m.innerHTML = `<div class="modal-box"><div class="modal-header"><h2 id="fin-edit-title">Sửa giao dịch</h2>
        <button type="button" class="btn-ghost btn-sm" id="fin-edit-close">✕</button></div>
        <form class="modal-body" id="fin-edit-form" autocomplete="off">
          <div class="form-row-2"><div class="form-group"><label>Số tiền</label><input id="fin-edit-amount" class="fin-input" inputmode="numeric" /></div>
          <div class="form-group"><label>Ngày</label><input id="fin-edit-date" class="fin-input" type="date" /></div></div>
          <div class="form-group"><label>Ghi chú</label><input id="fin-edit-note" class="fin-input" /></div>
          <div class="form-group"><label id="fin-edit-sel-label">Nhóm</label><select id="fin-edit-select" class="fin-input"></select></div>
          <div class="modal-footer"><div class="modal-footer-right"><button type="button" class="btn-ghost" id="fin-edit-cancel">Huỷ</button><button type="submit" class="btn-primary">Lưu</button></div></div>
        </form></div>`;
      document.body.appendChild(m);
    }
    return true;
  }

  // ---------- Render ----------
  function renderCards() {
    const b = F.getBalances();
    let html = Object.keys(BUCKET_META).map(k => {
      const m = BUCKET_META[k], st = b.status[k];
      return `<div class="fin-card fin-${m.cls}"><div class="fin-card-top"><span>${m.icon} ${m.name}</span></div>
        <div class="fin-card-amt ${b.balances[k] < 0 ? 'neg' : ''}">${money(b.balances[k])}</div>
        <span class="fin-tag fin-tag-${st.color}">${esc(st.label)}</span></div>`;
    }).join('');
    html += `<div class="fin-card fin-total"><div class="fin-card-top"><span>Σ Tổng</span></div><div class="fin-card-amt ${b.total < 0 ? 'neg' : ''}">${money(b.total)}</div><span class="fin-tag">Cả 4 ngăn</span></div>`;
    $('fin-cards').innerHTML = html;
  }

  function renderCaps() {
    const p = F.getCurrentWeekProgress();
    $('fin-week-pill').textContent = 'Tuần ' + p.weekKey;
    const rows = [['food', 'Ăn uống'], ['transport', 'Đi lại'], ['print', 'In ấn']].map(([k, label]) => {
      const x = p[k], w = Math.min(100, Math.round(x.pct * 100));
      return `<div class="fin-cap-row"><div class="fin-cap-label"><span>${label}</span><span>${money(x.spent)} / ${money(x.cap)}</span></div>
        <div class="fin-bar"><div class="fin-bar-fill fin-${x.color}" style="width:${w}%"></div></div></div>`;
    });
    $('fin-caps').innerHTML = rows.join('');
  }

  function renderPreview() {
    const el = $('fin-inc-preview');
    const amt = parseAmount($('fin-inc-amount').value);
    if (!amt) { el.innerHTML = '<span class="fin-hint">Nhập số tiền để xem trước cách chia.</span>'; return; }
    const date = $('fin-inc-date').value || today();
    let s;
    if (incType === 'dedicated') s = F.calculateSplit(amt, 'dedicated', 0);
    else {
      const wk = F.getWeekKey(date);
      const used = F.getIncomes().filter(i => i.weekKey === wk).reduce((t, i) => t + (i.split ? i.split.momo : 0), 0);
      s = F.calculateSplit(amt, 'allowance', used);
    }
    el.innerHTML = Object.keys(BUCKET_META).filter(k => s[k] > 0 || incType === 'allowance' && k !== 'dedicated')
      .map(k => `<span class="fin-pv fin-${BUCKET_META[k].cls}">${BUCKET_META[k].icon} ${BUCKET_META[k].name}: <b>${money(s[k])}</b></span>`).join('');
  }

  function renderCatChips() {
    $('fin-exp-cats').innerHTML = Object.keys(CAT_META).map(c => `<button type="button" class="fin-chip ${c === expCat ? 'active' : ''}" data-cat="${c}">${CAT_META[c]}</button>`).join('');
    if (!expBucketManual) $('fin-exp-bucket').value = F.CATEGORY_BUCKET[expCat] || 'momo';
  }

  function renderHistory() {
    const items = [];
    F.getIncomes().forEach(i => items.push({ kind: 'in', t: i }));
    F.getExpenses().forEach(e => items.push({ kind: 'out', t: e }));
    items.sort((a, b) => (b.t.date === a.t.date ? b.t.createdAt - a.t.createdAt : (b.t.date < a.t.date ? -1 : 1)));
    if (!items.length) { $('fin-history').innerHTML = '<div class="fin-empty">Chưa có giao dịch. Hãy thêm khoản nhận/chi đầu tiên.</div>'; return; }
    const shown = items.slice(0, histLimit);
    let html = '<div class="fin-list">' + shown.map(({ kind, t }) => {
      const isIn = kind === 'in';
      const title = isIn ? (t.note || (t.type === 'dedicated' ? 'Nhận (mục đích riêng)' : 'Nhận tiền')) : (t.title || CAT_META[t.category]);
      const sub = isIn
        ? (t.type === 'dedicated' ? '🎯 Mục đích riêng' : ['momo', 'ln', 'mb'].filter(k => t.split[k] > 0).map(k => BUCKET_META[k].name + ' ' + money(t.split[k])).join(' · '))
        : CAT_META[t.category] + ' · ' + BUCKET_META[t.bucket].name;
      return `<div class="fin-item"><div class="fin-item-main"><div class="fin-item-title">${esc(title)}</div>
        <div class="fin-item-sub">${esc(t.date)} · ${esc(sub)}</div></div>
        <div class="fin-item-amt ${isIn ? 'in' : 'out'}">${isIn ? '+' : '−'}${money(t.amount)}</div>
        <div class="fin-item-btns"><button type="button" class="btn-ghost btn-sm" data-edit="${kind}:${esc(t.id)}">Sửa</button>
        <button type="button" class="btn-ghost btn-sm" data-del="${kind}:${esc(t.id)}">Xoá</button></div></div>`;
    }).join('') + '</div>';
    if (items.length > histLimit) html += '<button type="button" class="btn-ghost btn-sm" id="fin-more">Xem thêm</button>';
    $('fin-history').innerHTML = html;
  }

  function renderReport() {
    const sel = $('fin-week-select');
    const cur = F.getWeekKey(today());
    const keys = F.listWeekKeys();
    if (keys.indexOf(cur) < 0) keys.push(cur);
    keys.sort().reverse();
    if (!reportWeek || keys.indexOf(reportWeek) < 0) reportWeek = cur;
    sel.innerHTML = keys.map(k => `<option value="${k}" ${k === reportWeek ? 'selected' : ''}>${k}${k === cur ? ' (tuần này)' : ''}</option>`).join('');
    const r = F.getWeeklyReport(reportWeek);
    const row = (l, v, over, purple) => `<tr class="${over ? 'over' : ''} ${purple ? 'purple' : ''}"><td>${l}</td><td>${money(v)}</td></tr>`;
    $('fin-report').innerHTML = `<table class="fin-table"><tbody>
      ${row('Tiền tiêu vặt nhận', r.allowanceIn)}
      ${row('Ăn uống (trần ' + money(F.getSettings().caps.food) + ')', r.foodSpent, r.foodOver)}
      ${row('Đi lại (trần ' + money(F.getSettings().caps.transport) + ')', r.transportSpent, r.transportOver)}
      ${row('In ấn (trần ' + money(F.getSettings().caps.print) + ')', r.printSpent, r.printOver)}
      ${row('Tổng chi MoMo', r.momoTotalSpent, r.momoTotalSpent > r.weeklyCap)}
      ${row('Chi từ LN + MB', r.lnAndMbSpent)}
      ${row('Chi mục đích riêng', r.dedicatedSpent, false, true)}
      <tr><td>Trạng thái trần</td><td class="${r.capStatus.indexOf('Vượt') === 0 ? 'over-text' : ''}">${esc(r.capStatus)}</td></tr></tbody></table>`;
    drawChart(keys.slice(0, 8).reverse());
  }

  function drawChart(weeks) {
    if (chart) { try { chart.destroy(); } catch (e) { /* ignore */ } chart = null; }
    const cv = $('fin-chart');
    if (!cv || typeof Chart === 'undefined') return;
    const reps = weeks.map(w => F.getWeeklyReport(w));
    chart = new Chart(cv.getContext('2d'), {
      type: 'bar',
      data: {
        labels: weeks,
        datasets: [
          { label: 'Tiền nhận (tiêu vặt)', data: reps.map(r => r.allowanceIn), backgroundColor: 'rgba(129,201,149,0.75)', borderRadius: 4 },
          { label: 'Chi MoMo', data: reps.map(r => r.momoTotalSpent), backgroundColor: 'rgba(159,133,247,0.8)', borderRadius: 4 }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { labels: { color: '#9398a8' } }, tooltip: { callbacks: { label: c => c.dataset.label + ': ' + money(c.parsed.y) } } },
        scales: {
          x: { ticks: { color: '#9398a8' }, grid: { display: false } },
          y: { ticks: { color: '#9398a8', callback: v => (Number.isInteger(v) ? money(v) : "") }, grid: { color: 'rgba(255,255,255,0.06)' }, beginAtZero: true }
        }
      }
    });
  }

  function renderSettings() {
    const s = F.getSettings();
    const set = (id, v) => { const el = $(id); if (el && document.activeElement !== el) el.value = v; };
    set('fin-set-food', s.caps.food); set('fin-set-transport', s.caps.transport); set('fin-set-print', s.caps.print);
    set('fin-set-ratio', s.lnRatio); set('fin-set-mbfloor', s.mbFloor); set('fin-set-lntarget', s.lnTarget);
  }

  function renderAll() {
    if (!$('view-finance')) return;
    renderCards(); renderCaps(); renderPreview(); renderCatChips(); renderHistory(); renderReport(); renderSettings();
  }

  // ---------- Edit modal ----------
  let editing = null;
  function openEdit(kind, id) {
    const m = $('modal-finance-edit');
    const t = (kind === 'in' ? F.getIncomes() : F.getExpenses()).find(x => x.id === id);
    if (!t) return;
    editing = { kind, id };
    $('fin-edit-title').textContent = kind === 'in' ? 'Sửa khoản nhận' : 'Sửa khoản chi';
    $('fin-edit-amount').value = t.amount;
    $('fin-edit-date').value = t.date;
    $('fin-edit-note').value = kind === 'in' ? t.note : t.title;
    const s = $('fin-edit-select');
    if (kind === 'in') {
      $('fin-edit-sel-label').textContent = 'Loại';
      s.innerHTML = '<option value="allowance">Tự chia</option><option value="dedicated">Mục đích riêng</option>';
      s.value = t.type;
    } else {
      $('fin-edit-sel-label').textContent = 'Nhóm';
      s.innerHTML = Object.keys(CAT_META).map(c => `<option value="${c}">${CAT_META[c]}</option>`).join('');
      s.value = t.category;
    }
    m.classList.remove('hidden');
    $('fin-edit-amount').focus();
  }
  function closeEdit() { $('modal-finance-edit').classList.add('hidden'); editing = null; }
  function submitEdit(ev) {
    ev.preventDefault();
    if (!editing) return;
    const amount = parseAmount($('fin-edit-amount').value);
    const date = $('fin-edit-date').value;
    const note = $('fin-edit-note').value.trim();
    const sel = $('fin-edit-select').value;
    const res = editing.kind === 'in'
      ? F.updateIncome(editing.id, { amount, date, note, type: sel })
      : F.updateExpense(editing.id, { amount, date, title: note, category: sel });
    if (!res.ok) { toast(res.error || 'Không lưu được'); return; }
    closeEdit();
    toast('Đã cập nhật giao dịch');
  }

  // ---------- Events ----------
  function bind() {
    const view = $('view-finance');
    [$('fin-inc-date'), $('fin-exp-date')].forEach(el => { el.value = today(); });

    [['fin-inc-amount'], ['fin-exp-amount'], ['fin-edit-amount'], ['fin-set-food'], ['fin-set-transport'], ['fin-set-print'], ['fin-set-mbfloor'], ['fin-set-lntarget']].forEach(([id]) => {
      $(id).addEventListener('input', e => {
        const el = e.target;
        if (e.isComposing) return;
        const n = parseAmount(el.value);
        el.value = el.value === '' ? '' : n.toLocaleString('vi-VN');
        if (id === 'fin-inc-amount') renderPreview();
      });
    });
    const hard = ['fin-inc-note', 'fin-exp-note', 'fin-edit-note'];
    hard.forEach(id => { if (typeof bindImeSafeInput === 'function') bindImeSafeInput($(id), () => {}); });

    $('fin-inc-date').addEventListener('change', renderPreview);
    $('fin-inc-type').addEventListener('click', e => {
      const b = e.target.closest('button[data-type]'); if (!b) return;
      incType = b.dataset.type;
      $('fin-inc-type').querySelectorAll('button').forEach(x => x.classList.toggle('active', x === b));
      renderPreview();
    });
    $('fin-income-form').addEventListener('submit', e => {
      e.preventDefault();
      const res = F.addIncome({ amount: parseAmount($('fin-inc-amount').value), date: $('fin-inc-date').value || today(), type: incType, note: $('fin-inc-note').value.trim() });
      if (!res.ok) { toast(res.error); return; }
      $('fin-inc-amount').value = ''; $('fin-inc-note').value = '';
      toast('Đã lưu khoản nhận ' + money(res.income.amount));
    });

    $('fin-exp-cats').addEventListener('click', e => {
      const b = e.target.closest('button[data-cat]'); if (!b) return;
      expCat = b.dataset.cat; expBucketManual = false; renderCatChips();
    });
    $('fin-exp-bucket').addEventListener('change', () => { expBucketManual = true; });
    $('fin-exp-quick').addEventListener('click', e => {
      const b = e.target.closest('button[data-q]'); if (!b) return;
      const inp = $('fin-exp-amount');
      inp.value = (parseAmount(inp.value) + Number(b.dataset.q)).toLocaleString('vi-VN');
    });
    $('fin-expense-form').addEventListener('submit', e => {
      e.preventDefault();
      const res = F.addExpense({ amount: parseAmount($('fin-exp-amount').value), date: $('fin-exp-date').value || today(), category: expCat, bucket: $('fin-exp-bucket').value, title: $('fin-exp-note').value.trim() });
      if (!res.ok) { toast(res.error); return; }
      $('fin-exp-amount').value = ''; $('fin-exp-note').value = ''; expBucketManual = false;
      toast('Đã lưu khoản chi ' + money(res.expense.amount));
    });

    view.addEventListener('click', async e => {
      const ed = e.target.closest('[data-edit]');
      const del = e.target.closest('[data-del]');
      if (e.target.id === 'fin-more') { histLimit += 30; renderHistory(); return; }
      if (ed) { const [k, id] = ed.dataset.edit.split(':'); openEdit(k, id); }
      if (del) {
        const [k, id] = del.dataset.del.split(':');
        const ok = await askConfirm({ title: 'Xoá giao dịch', message: 'Xoá giao dịch này? Các đợt nhận tiền cùng tuần sẽ được tính lại.', confirmText: 'Xoá', danger: true });
        if (!ok) return;
        const res = k === 'in' ? F.deleteIncome(id) : F.deleteExpense(id);
        toast(res.ok ? 'Đã xoá giao dịch' : (res.error || 'Không xoá được'));
      }
    });
    $('fin-week-select').addEventListener('change', e => { reportWeek = e.target.value; renderReport(); });

    $('fin-set-save').addEventListener('click', () => {
      const ratio = parseFloat(String($('fin-set-ratio').value).replace(',', '.'));
      F.updateSettings({
        caps: { food: parseAmount($('fin-set-food').value), transport: parseAmount($('fin-set-transport').value), print: parseAmount($('fin-set-print').value) },
        lnRatio: isFinite(ratio) ? ratio : undefined,
        mbFloor: parseAmount($('fin-set-mbfloor').value), lnTarget: parseAmount($('fin-set-lntarget').value)
      });
      toast('Đã lưu cài đặt (áp dụng cho giao dịch mới)');
    });
    const download = (name, text, mime) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: mime }));
      a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    $('fin-export-json').addEventListener('click', () => download('studyos-finance-' + today() + '.json', F.exportJSON(), 'application/json'));
    $('fin-export-csv').addEventListener('click', () => download('studyos-finance-' + today() + '.csv', F.exportCSV(), 'text/csv;charset=utf-8'));
    $('fin-import-btn').addEventListener('click', () => $('fin-import-file').click());
    $('fin-import-file').addEventListener('change', async e => {
      const f = e.target.files && e.target.files[0]; e.target.value = '';
      if (!f) return;
      const text = await f.text();
      const ok = await askConfirm({ title: 'Nhập dữ liệu chi tiêu', message: 'Nhập sẽ THAY THẾ toàn bộ dữ liệu chi tiêu hiện tại. Tiếp tục?', confirmText: 'Nhập', danger: true });
      if (!ok) return;
      const res = F.importJSON(text);
      toast(res.ok ? `Đã nhập ${res.incomes} khoản nhận, ${res.expenses} khoản chi` : res.error);
    });

    $('fin-edit-form').addEventListener('submit', submitEdit);
    $('fin-edit-close').addEventListener('click', closeEdit);
    $('fin-edit-cancel').addEventListener('click', closeEdit);
    $('modal-finance-edit').addEventListener('mousedown', e => { if (e.target.id === 'modal-finance-edit') closeEdit(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && editing) closeEdit(); });

    window.addEventListener(F.EVENT_NAME, () => { if ($('view-finance').classList.contains('active')) renderAll(); else pendingRender = true; });
  }
  let pendingRender = false;

  function render() { pendingRender = false; renderAll(); }

  function init() {
    if (initialized) return;
    if (!injectViewsAndNav()) return;
    initialized = true;
    bind();
    renderAll();
  }

  window.StudyOSFinanceUI = { render, init };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(init, 0));
  else init();
})();
