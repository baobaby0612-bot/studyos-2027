/* ============================================================================
   StudyOS 2027 — Finance Store (Quản lý Chi tiêu 4 ngăn)
   Exposes: window.StudyOSFinance (and module.exports for Node tests)
   Lưu tại localStorage key `studyos_finance_v1` — tách biệt hoàn toàn khỏi `state`.
============================================================================ */
(function (root) {
  const FINANCE_KEY = 'studyos_finance_v1';
  const EVENT_NAME = 'studyos:finance-changed';
  const BUCKETS = ['momo', 'ln', 'mb', 'dedicated'];
  const CATEGORIES = ['food', 'transport', 'print', 'ln', 'dedicated', 'other'];
  const CATEGORY_BUCKET = { food: 'momo', transport: 'momo', print: 'momo', ln: 'ln', dedicated: 'dedicated', other: 'momo' };

  function defaultSettings() {
    return { caps: { food: 140000, transport: 70000, print: 20000 }, lnRatio: 0.4, mbFloor: 300000, lnTarget: 135000 };
  }
  function defaultData() {
    return { version: 1, settings: defaultSettings(), settingsUpdatedAt: 0, tombstones: {}, incomes: [], expenses: [] };
  }

  let data = defaultData();
  let memStore = null;

  function getStorage() {
    if (root && root.localStorage) return root.localStorage;
    if (!memStore) { const m = {}; memStore = { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; } }; }
    return memStore;
  }
  function uid() { return 'fin_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  let seq = 0;
  function nextCreatedAt() { return Date.now() * 1000 + (seq++ % 1000); }

  function num(v) { const n = Number(v); return isFinite(n) ? n : 0; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function notify(detail) {
    try {
      if (root && typeof root.dispatchEvent === 'function' && typeof root.CustomEvent === 'function') {
        root.dispatchEvent(new root.CustomEvent(EVENT_NAME, { detail: detail || {} }));
      }
    } catch (e) { /* ignore */ }
  }
  function save(detail) {
    try { getStorage().setItem(FINANCE_KEY, JSON.stringify(data)); } catch (e) { /* ignore */ }
    notify(detail);
  }

  function normalizeSettings(s) {
    const d = defaultSettings();
    s = s || {};
    const caps = s.caps || {};
    const out = {
      caps: {
        food: Math.max(0, num(caps.food != null ? caps.food : d.caps.food)),
        transport: Math.max(0, num(caps.transport != null ? caps.transport : d.caps.transport)),
        print: Math.max(0, num(caps.print != null ? caps.print : d.caps.print))
      },
      lnRatio: s.lnRatio != null ? Math.min(1, Math.max(0, num(s.lnRatio))) : d.lnRatio,
      mbFloor: s.mbFloor != null ? Math.max(0, num(s.mbFloor)) : d.mbFloor,
      lnTarget: s.lnTarget != null ? Math.max(0, num(s.lnTarget)) : d.lnTarget
    };
    return out;
  }
  function weeklyCapOf(settings) {
    const c = (settings || data.settings).caps;
    return c.food + c.transport + c.print;
  }

  function load() {
    try {
      const raw = getStorage().getItem(FINANCE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        data = {
          version: 1,
          settings: normalizeSettings(p.settings),
          settingsUpdatedAt: num(p.settingsUpdatedAt),
          tombstones: (p.tombstones && typeof p.tombstones === 'object') ? p.tombstones : {},
          incomes: Array.isArray(p.incomes) ? p.incomes : [],
          expenses: Array.isArray(p.expenses) ? p.expenses : []
        };
        return data;
      }
    } catch (e) { /* fallthrough */ }
    data = defaultData();
    return data;
  }

  // ---------- Dates ----------
  function parseDate(str) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(str || ''));
    if (!m) return null;
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return null;
    return d;
  }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function todayStr() { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }

  /** ISO week (Thứ 2–CN): 'YYYY-Www' */
  function getWeekKey(dateStr) {
    const d = parseDate(dateStr);
    if (!d) return null;
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
    const week = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
    return d.getUTCFullYear() + '-W' + pad(week);
  }

  // ---------- Split ----------
  function calculateSplit(amount, type, alreadyMomoInWeek, settings) {
    settings = settings || data.settings;
    amount = Math.max(0, Math.round(num(amount)));
    if (type === 'dedicated') return { momo: 0, ln: 0, mb: 0, dedicated: amount };
    const cap = weeklyCapOf(settings);
    const room = Math.max(0, cap - Math.max(0, num(alreadyMomoInWeek)));
    const momo = Math.min(amount, room);
    const surplus = amount - momo;
    const ln = Math.min(surplus, Math.round((surplus * settings.lnRatio) / 1000) * 1000);
    return { momo: momo, ln: ln, mb: surplus - ln, dedicated: 0 };
  }

  function recomputeWeekSplits(weekKey) {
    const list = data.incomes
      .filter(i => i.weekKey === weekKey && i.type === 'allowance')
      .sort((a, b) => num(a.createdAt) - num(b.createdAt));
    let used = 0;
    list.forEach(inc => {
      inc.split = calculateSplit(inc.amount, 'allowance', used, data.settings);
      used += inc.split.momo;
    });
  }

  function momoUsedInWeek(weekKey, excludeId) {
    return data.incomes
      .filter(i => i.weekKey === weekKey && i.type === 'allowance' && i.id !== excludeId)
      .reduce((s, i) => s + num(i.split && i.split.momo), 0);
  }

  // ---------- Incomes ----------
  function addIncome(o) {
    o = o || {};
    const amount = Math.round(num(o.amount));
    const weekKey = getWeekKey(o.date);
    if (!weekKey) return { ok: false, error: 'Ngày không hợp lệ' };
    if (!(amount > 0)) return { ok: false, error: 'Số tiền phải lớn hơn 0' };
    const type = o.type === 'dedicated' ? 'dedicated' : 'allowance';
    const inc = { id: uid(), date: o.date, weekKey, type, note: String(o.note || ''), amount, split: null, createdAt: nextCreatedAt() };
    inc.split = calculateSplit(amount, type, momoUsedInWeek(weekKey), data.settings);
    data.incomes.push(inc);
    save({ kind: 'income-add', id: inc.id });
    return { ok: true, income: clone(inc) };
  }
  function updateIncome(id, patch) {
    const inc = data.incomes.find(i => i.id === id);
    if (!inc) return { ok: false, error: 'Không tìm thấy khoản thu' };
    patch = patch || {};
    const oldWeek = inc.weekKey;
    if (patch.date != null) {
      const wk = getWeekKey(patch.date);
      if (!wk) return { ok: false, error: 'Ngày không hợp lệ' };
      inc.date = patch.date; inc.weekKey = wk;
    }
    if (patch.amount != null) {
      const a = Math.round(num(patch.amount));
      if (!(a > 0)) return { ok: false, error: 'Số tiền phải lớn hơn 0' };
      inc.amount = a;
    }
    if (patch.type != null) inc.type = patch.type === 'dedicated' ? 'dedicated' : 'allowance';
    if (patch.note != null) inc.note = String(patch.note);
    inc.updatedAt = Date.now();
    if (inc.type === 'dedicated') inc.split = calculateSplit(inc.amount, 'dedicated', 0, data.settings);
    recomputeWeekSplits(inc.weekKey);
    if (oldWeek !== inc.weekKey) recomputeWeekSplits(oldWeek);
    save({ kind: 'income-update', id });
    return { ok: true, income: clone(inc) };
  }
  function deleteIncome(id) {
    const i = data.incomes.findIndex(x => x.id === id);
    if (i < 0) return { ok: false, error: 'Không tìm thấy khoản thu' };
    const wk = data.incomes[i].weekKey;
    data.incomes.splice(i, 1);
    data.tombstones[id] = Date.now();
    recomputeWeekSplits(wk);
    save({ kind: 'income-delete', id });
    return { ok: true };
  }

  // ---------- Expenses ----------
  function categoryToBucket(cat) { return CATEGORY_BUCKET[cat] || 'momo'; }
  function addExpense(o) {
    o = o || {};
    const amount = Math.round(num(o.amount));
    const weekKey = getWeekKey(o.date);
    if (!weekKey) return { ok: false, error: 'Ngày không hợp lệ' };
    if (!(amount > 0)) return { ok: false, error: 'Số tiền phải lớn hơn 0' };
    const category = CATEGORIES.indexOf(o.category) >= 0 ? o.category : 'other';
    const bucket = BUCKETS.indexOf(o.bucket) >= 0 ? o.bucket : categoryToBucket(category);
    const exp = { id: uid(), date: o.date, weekKey, title: String(o.title || ''), category, bucket, amount, createdAt: nextCreatedAt() };
    data.expenses.push(exp);
    save({ kind: 'expense-add', id: exp.id });
    return { ok: true, expense: clone(exp) };
  }
  function updateExpense(id, patch) {
    const e = data.expenses.find(x => x.id === id);
    if (!e) return { ok: false, error: 'Không tìm thấy khoản chi' };
    patch = patch || {};
    if (patch.date != null) {
      const wk = getWeekKey(patch.date);
      if (!wk) return { ok: false, error: 'Ngày không hợp lệ' };
      e.date = patch.date; e.weekKey = wk;
    }
    if (patch.amount != null) {
      const a = Math.round(num(patch.amount));
      if (!(a > 0)) return { ok: false, error: 'Số tiền phải lớn hơn 0' };
      e.amount = a;
    }
    if (patch.title != null) e.title = String(patch.title);
    if (patch.category != null) {
      e.category = CATEGORIES.indexOf(patch.category) >= 0 ? patch.category : 'other';
      e.bucket = categoryToBucket(e.category);
    }
    if (patch.bucket != null && BUCKETS.indexOf(patch.bucket) >= 0) e.bucket = patch.bucket;
    e.updatedAt = Date.now();
    save({ kind: 'expense-update', id });
    return { ok: true, expense: clone(e) };
  }
  function deleteExpense(id) {
    const i = data.expenses.findIndex(x => x.id === id);
    if (i < 0) return { ok: false, error: 'Không tìm thấy khoản chi' };
    data.expenses.splice(i, 1);
    data.tombstones[id] = Date.now();
    save({ kind: 'expense-delete', id });
    return { ok: true };
  }

  // ---------- Settings ----------
  /** Đổi cài đặt chỉ áp dụng cho giao dịch mới — không hồi tố lịch sử. */
  function updateSettings(patch) {
    patch = patch || {};
    const merged = clone(data.settings);
    if (patch.caps) Object.keys(patch.caps).forEach(k => { merged.caps[k] = patch.caps[k]; });
    ['lnRatio', 'mbFloor', 'lnTarget'].forEach(k => { if (patch[k] != null) merged[k] = patch[k]; });
    data.settings = normalizeSettings(merged);
    data.settingsUpdatedAt = Date.now();
    save({ kind: 'settings' });
    return clone(data.settings);
  }

  // ---------- Balances ----------
  function getBalances() {
    const inSum = { momo: 0, ln: 0, mb: 0, dedicated: 0 };
    const outSum = { momo: 0, ln: 0, mb: 0, dedicated: 0 };
    data.incomes.forEach(i => BUCKETS.forEach(b => { inSum[b] += num(i.split && i.split[b]); }));
    data.expenses.forEach(e => { if (outSum[e.bucket] != null) outSum[e.bucket] += num(e.amount); });
    const s = data.settings;
    const bal = {};
    BUCKETS.forEach(b => { bal[b] = inSum[b] - outSum[b]; });
    const status = {
      momo: bal.momo < 0 ? { color: 'red', label: 'Âm — vượt ngân sách' } : { color: 'green', label: 'Ổn' },
      ln: bal.ln >= s.lnTarget ? { color: 'green', label: 'Đủ mua LN' } : { color: 'yellow', label: 'Đang tích lũy' },
      mb: bal.mb >= s.mbFloor ? { color: 'green', label: 'Đạt mức đáy' } : { color: 'yellow', label: 'Dưới mức đáy' },
      dedicated: bal.dedicated === 0 ? { color: 'green', label: 'Đã dùng hết' } : bal.dedicated > 0 ? { color: 'yellow', label: 'Còn dư' } : { color: 'red', label: 'Âm' }
    };
    return { balances: bal, totalIn: inSum, totalOut: outSum, status, total: BUCKETS.reduce((t, b) => t + bal[b], 0) };
  }

  // ---------- Reports ----------
  function getWeeklyReport(weekKey) {
    const s = data.settings;
    const cap = weeklyCapOf(s);
    const exps = data.expenses.filter(e => e.weekKey === weekKey);
    const sumCat = c => exps.filter(e => e.category === c && e.bucket === 'momo').reduce((t, e) => t + e.amount, 0);
    const foodSpent = sumCat('food'), transportSpent = sumCat('transport'), printSpent = sumCat('print');
    const momoTotalSpent = exps.filter(e => e.bucket === 'momo').reduce((t, e) => t + e.amount, 0);
    const lnAndMbSpent = exps.filter(e => e.bucket === 'ln' || e.bucket === 'mb').reduce((t, e) => t + e.amount, 0);
    const dedicatedSpent = exps.filter(e => e.bucket === 'dedicated').reduce((t, e) => t + e.amount, 0);
    const allowanceIn = data.incomes.filter(i => i.weekKey === weekKey && i.type === 'allowance').reduce((t, i) => t + i.amount, 0);
    let capStatus;
    if (momoTotalSpent === 0) capStatus = 'Chưa chi';
    else if (momoTotalSpent > cap) capStatus = 'Vượt ' + formatMoney(momoTotalSpent - cap);
    else capStatus = 'Đúng trần';
    return {
      weekKey, allowanceIn, foodSpent, transportSpent, printSpent,
      foodOver: foodSpent > s.caps.food, transportOver: transportSpent > s.caps.transport, printOver: printSpent > s.caps.print,
      momoTotalSpent, lnAndMbSpent, dedicatedSpent, weeklyCap: cap, capStatus
    };
  }
  function listWeekKeys() {
    const set = {};
    data.incomes.forEach(i => { set[i.weekKey] = 1; });
    data.expenses.forEach(e => { set[e.weekKey] = 1; });
    return Object.keys(set).sort();
  }
  function progressColor(pct) { return pct > 1 ? 'red' : pct > 0.8 ? 'yellow' : 'green'; }
  function getCurrentWeekProgress(dateStr) {
    const wk = getWeekKey(dateStr || todayStr());
    const r = getWeeklyReport(wk);
    const caps = data.settings.caps;
    const mk = (spent, cap) => { const pct = cap > 0 ? spent / cap : (spent > 0 ? 2 : 0); return { spent, cap, pct, color: progressColor(pct) }; };
    return { weekKey: wk, food: mk(r.foodSpent, caps.food), transport: mk(r.transportSpent, caps.transport), print: mk(r.printSpent, caps.print) };
  }

  function formatMoney(n) {
    const v = Math.round(num(n));
    return (v < 0 ? '-' : '') + String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + '₫';
  }

  // ---------- Import / Export ----------
  function exportJSON() { return JSON.stringify({ app: 'studyos-finance', version: 1, exportedAt: new Date().toISOString(), settings: data.settings, incomes: data.incomes, expenses: data.expenses }, null, 2); }
  function csvCell(v) { const s = String(v == null ? '' : v); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  function exportCSV() {
    const rows = [['Loại', 'Ngày', 'Tuần', 'Mô tả/Ghi chú', 'Nhóm', 'Ngăn', 'Số tiền', 'Momo', 'LN', 'MB', 'Mục đích riêng']];
    data.incomes.forEach(i => rows.push(['Thu', i.date, i.weekKey, i.note, i.type, '', i.amount, i.split.momo, i.split.ln, i.split.mb, i.split.dedicated]));
    data.expenses.forEach(e => rows.push(['Chi', e.date, e.weekKey, e.title, e.category, e.bucket, e.amount, '', '', '', '']));
    return '\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');
  }
  function validSplit(s) { return s && typeof s === 'object' && BUCKETS.every(b => isFinite(Number(s[b])) && Number(s[b]) >= 0); }
  function importJSON(text) {
    let p;
    try { p = typeof text === 'string' ? JSON.parse(text) : text; } catch (e) { return { ok: false, error: 'JSON không hợp lệ' }; }
    if (!p || typeof p !== 'object' || !Array.isArray(p.incomes) || !Array.isArray(p.expenses)) return { ok: false, error: 'Sai cấu trúc: thiếu incomes/expenses' };
    const incomes = [], expenses = [];
    for (let k = 0; k < p.incomes.length; k++) {
      const i = p.incomes[k];
      if (!i || !i.id || !getWeekKey(i.date) || !(num(i.amount) > 0) || (i.type !== 'allowance' && i.type !== 'dedicated') || !validSplit(i.split)) return { ok: false, error: 'Khoản thu #' + (k + 1) + ' không hợp lệ' };
      incomes.push({ id: String(i.id), date: i.date, weekKey: getWeekKey(i.date), type: i.type, note: String(i.note || ''), amount: Math.round(num(i.amount)), split: { momo: num(i.split.momo), ln: num(i.split.ln), mb: num(i.split.mb), dedicated: num(i.split.dedicated) }, createdAt: num(i.createdAt) });
    }
    for (let k = 0; k < p.expenses.length; k++) {
      const e = p.expenses[k];
      if (!e || !e.id || !getWeekKey(e.date) || !(num(e.amount) > 0) || CATEGORIES.indexOf(e.category) < 0 || BUCKETS.indexOf(e.bucket) < 0) return { ok: false, error: 'Khoản chi #' + (k + 1) + ' không hợp lệ' };
      expenses.push({ id: String(e.id), date: e.date, weekKey: getWeekKey(e.date), title: String(e.title || ''), category: e.category, bucket: e.bucket, amount: Math.round(num(e.amount)), createdAt: num(e.createdAt) });
    }
    const keep = {}; incomes.concat(expenses).forEach(x => { keep[x.id] = 1; });
    const tomb = data.tombstones || {};
    data.incomes.concat(data.expenses).forEach(x => { if (!keep[x.id]) tomb[x.id] = Date.now(); });
    incomes.forEach(x => { delete tomb[x.id]; x.updatedAt = Date.now(); }); expenses.forEach(x => { delete tomb[x.id]; x.updatedAt = Date.now(); });
    data = { version: 1, settings: normalizeSettings(p.settings), settingsUpdatedAt: Date.now(), tombstones: tomb, incomes, expenses };
    save({ kind: 'import' });
    return { ok: true, incomes: incomes.length, expenses: expenses.length };
  }

  function getData() { return clone(data); }
  function reset() {
    const tomb = data.tombstones || {};
    data.incomes.concat(data.expenses).forEach(x => { tomb[x.id] = Date.now(); });
    data = defaultData(); data.tombstones = tomb; data.settingsUpdatedAt = Date.now();
    save({ kind: 'reset' });
  }

  // ---------- Cloud sync helpers (Phase 3) ----------
  function itemStamp(x) { return Math.max(num(x && x.updatedAt), 0); }
  function pickNewer(a, b) {
    if (!a) return b; if (!b) return a;
    const sa = itemStamp(a), sb = itemStamp(b);
    if (sa !== sb) return sa > sb ? a : b;
    return num(a.createdAt) >= num(b.createdAt) ? a : b;
  }
  function isDead(tomb, x) { const t = num(tomb[x.id]); return t > 0 && t >= Math.max(itemStamp(x), Math.floor(num(x.createdAt) / 1000)); }
  function sanitizeIncome(i) {
    if (!i || !i.id || !getWeekKey(i.date) || !(num(i.amount) > 0) || (i.type !== 'allowance' && i.type !== 'dedicated') || !validSplit(i.split)) return null;
    return { id: String(i.id), date: i.date, weekKey: getWeekKey(i.date), type: i.type, note: String(i.note || ''), amount: Math.round(num(i.amount)), split: { momo: num(i.split.momo), ln: num(i.split.ln), mb: num(i.split.mb), dedicated: num(i.split.dedicated) }, createdAt: num(i.createdAt), updatedAt: num(i.updatedAt) };
  }
  function sanitizeExpense(e) {
    if (!e || !e.id || !getWeekKey(e.date) || !(num(e.amount) > 0) || CATEGORIES.indexOf(e.category) < 0 || BUCKETS.indexOf(e.bucket) < 0) return null;
    return { id: String(e.id), date: e.date, weekKey: getWeekKey(e.date), title: String(e.title || ''), category: e.category, bucket: e.bucket, amount: Math.round(num(e.amount)), createdAt: num(e.createdAt), updatedAt: num(e.updatedAt) };
  }
  /** Gộp dữ liệu từ cloud theo id (+updatedAt/createdAt), tôn trọng tombstones; không hồi tố split. Không phát event để tránh vòng lặp. */
  function mergeRemote(remote) {
    remote = remote || {};
    let changed = false;
    const tomb = data.tombstones || (data.tombstones = {});
    const rt = remote.tombstones && typeof remote.tombstones === 'object' ? remote.tombstones : {};
    Object.keys(rt).forEach(id => { const t = num(rt[id]); if (t > num(tomb[id])) { tomb[id] = t; changed = true; } });
    const mergeList = (localList, remoteList, san) => {
      const map = {};
      localList.forEach(x => { map[x.id] = x; });
      (Array.isArray(remoteList) ? remoteList : []).forEach(r => {
        const x = san(r); if (!x) return;
        const cur = map[x.id];
        if (isDead(tomb, x)) return;
        const win = pickNewer(cur, x);
        if (win !== cur) { map[x.id] = win; changed = true; }
      });
      const out = Object.keys(map).map(id => map[id]).filter(x => !(isDead(tomb, x)));
      if (out.length !== localList.length) changed = true;
      return out.sort((a, b) => num(a.createdAt) - num(b.createdAt));
    };
    data.incomes = mergeList(data.incomes, remote.incomes, sanitizeIncome);
    data.expenses = mergeList(data.expenses, remote.expenses, sanitizeExpense);
    if (remote.settings && num(remote.settingsUpdatedAt) > num(data.settingsUpdatedAt)) {
      data.settings = normalizeSettings(remote.settings);
      data.settingsUpdatedAt = num(remote.settingsUpdatedAt);
      changed = true;
    }
    if (changed) {
      try { getStorage().setItem(FINANCE_KEY, JSON.stringify(data)); } catch (e) { /* ignore */ }
      notify({ kind: 'remote' });
    }
    return changed;
  }
  function getSyncSnapshot() {
    return { settings: clone(data.settings), settingsUpdatedAt: num(data.settingsUpdatedAt), tombstones: clone(data.tombstones || {}), incomes: clone(data.incomes), expenses: clone(data.expenses) };
  }
  function setStorage(st) { memStore = st; }

  load();

  const api = {
    FINANCE_KEY, EVENT_NAME, BUCKETS, CATEGORIES, CATEGORY_BUCKET,
    defaultSettings, getSettings: () => clone(data.settings), updateSettings, getWeeklyCap: () => weeklyCapOf(data.settings),
    getWeekKey, calculateSplit, recomputeWeekSplits, categoryToBucket,
    addIncome, updateIncome, deleteIncome, addExpense, updateExpense, deleteExpense,
    getIncomes: () => clone(data.incomes), getExpenses: () => clone(data.expenses), getData,
    getBalances, getWeeklyReport, listWeekKeys, getCurrentWeekProgress, formatMoney,
    exportJSON, exportCSV, importJSON, load, reset, mergeRemote, getSyncSnapshot, _setStorage: setStorage
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.StudyOSFinance = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
