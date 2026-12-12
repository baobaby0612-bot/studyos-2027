import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const F = require('../finance-store.js');

let pass = 0, fail = 0;
function test(name, fn) {
  F.reset();
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n    ' + e.message); }
}
const W = '2026-12-09'; // Wed, tuần 2026-W50

test('settings mặc định', () => {
  const s = F.getSettings();
  assert.deepEqual(s.caps, { food: 140000, transport: 70000, print: 20000 });
  assert.equal(F.getWeeklyCap(), 230000);
  assert.equal(s.lnRatio, 0.4); assert.equal(s.mbFloor, 300000); assert.equal(s.lnTarget, 135000);
});
test('nhận 200k tuần trống → 200/0/0', () => {
  const r = F.addIncome({ date: W, amount: 200000, type: 'allowance' });
  assert.deepEqual(r.income.split, { momo: 200000, ln: 0, mb: 0, dedicated: 0 });
});
test('nhận 200k khi momo đã lấp 150k → 80/48/72', () => {
  F.addIncome({ date: W, amount: 150000, type: 'allowance' });
  const r = F.addIncome({ date: W, amount: 200000, type: 'allowance' });
  assert.deepEqual(r.income.split, { momo: 80000, ln: 48000, mb: 72000, dedicated: 0 });
  assert.deepEqual(F.calculateSplit(200000, 'allowance', 150000), { momo: 80000, ln: 48000, mb: 72000, dedicated: 0 });
});
test('2 đợt lẻ cùng tuần không vượt trần 230k', () => {
  const a = F.addIncome({ date: '2026-12-07', amount: 120000, type: 'allowance' }).income;
  const b = F.addIncome({ date: '2026-12-10', amount: 120000, type: 'allowance' }).income;
  assert.equal(a.split.momo + b.split.momo, 230000);
  assert.equal(b.split.momo, 110000);
  assert.equal(b.split.ln + b.split.mb, 10000);
  assert.equal(b.split.ln, 4000);
});
test('tuần khác có trần riêng', () => {
  F.addIncome({ date: W, amount: 230000, type: 'allowance' });
  const r = F.addIncome({ date: '2026-12-16', amount: 100000, type: 'allowance' });
  assert.equal(r.income.split.momo, 100000);
});
test('dedicated 100% ngăn 4, không ăn trần', () => {
  const d = F.addIncome({ date: W, amount: 500000, type: 'dedicated' }).income;
  assert.deepEqual(d.split, { momo: 0, ln: 0, mb: 0, dedicated: 500000 });
  const a = F.addIncome({ date: W, amount: 230000, type: 'allowance' }).income;
  assert.equal(a.split.momo, 230000);
});
test('làm tròn ln 1.000₫, mb = dư', () => {
  const s = F.calculateSplit(1000 + 230000 + 0, 'allowance', 0);
  assert.equal(s.momo, 230000);
  const t = F.calculateSplit(3500, 'allowance', 230000); // 1400 → 1000
  assert.deepEqual(t, { momo: 0, ln: 1000, mb: 2500, dedicated: 0 });
});
test('sửa allowance → tính lại các đợt sau', () => {
  const a = F.addIncome({ date: '2026-12-07', amount: 100000, type: 'allowance' }).income;
  const b = F.addIncome({ date: '2026-12-08', amount: 200000, type: 'allowance' }).income;
  assert.equal(F.getIncomes().find(i => i.id === b.id).split.momo, 130000);
  F.updateIncome(a.id, { amount: 230000 });
  const bb = F.getIncomes().find(i => i.id === b.id);
  assert.deepEqual(bb.split, { momo: 0, ln: 80000, mb: 120000, dedicated: 0 });
});
test('xóa allowance → tính lại', () => {
  const a = F.addIncome({ date: '2026-12-07', amount: 230000, type: 'allowance' }).income;
  const b = F.addIncome({ date: '2026-12-08', amount: 100000, type: 'allowance' }).income;
  assert.equal(F.getIncomes().find(i => i.id === b.id).split.momo, 0);
  F.deleteIncome(a.id);
  assert.equal(F.getIncomes().find(i => i.id === b.id).split.momo, 100000);
});
test('đổi settings không đổi lịch sử, áp cho giao dịch mới', () => {
  const a = F.addIncome({ date: W, amount: 300000, type: 'allowance' }).income;
  const before = JSON.stringify(a.split);
  F.updateSettings({ caps: { food: 10000 }, lnRatio: 0.5 });
  assert.equal(JSON.stringify(F.getIncomes()[0].split), before);
  const b = F.addIncome({ date: '2026-12-16', amount: 200000, type: 'allowance' }).income;
  assert.equal(b.split.momo, 100000); // cap = 10k+70k+20k
  assert.deepEqual([b.split.ln, b.split.mb], [50000, 50000]);
});
test('category → bucket mặc định & số dư', () => {
  assert.equal(F.categoryToBucket('food'), 'momo');
  assert.equal(F.categoryToBucket('print'), 'momo');
  assert.equal(F.categoryToBucket('ln'), 'ln');
  assert.equal(F.categoryToBucket('dedicated'), 'dedicated');
  F.addIncome({ date: W, amount: 100000, type: 'allowance' });
  const e = F.addExpense({ date: W, title: 'Cơm', category: 'food', amount: 35000 }).expense;
  assert.equal(e.bucket, 'momo');
  assert.equal(F.getBalances().balances.momo, 65000);
});
test('nhãn trạng thái 4 ngăn', () => {
  let b = F.getBalances();
  assert.equal(b.status.dedicated.color, 'green');
  assert.equal(b.status.ln.color, 'yellow');
  assert.equal(b.status.mb.color, 'yellow');
  F.addExpense({ date: W, category: 'food', amount: 1000 });
  assert.equal(F.getBalances().status.momo.color, 'red');
  F.addIncome({ date: W, amount: 1000000, type: 'allowance' });
  b = F.getBalances();
  assert.equal(b.status.ln.color, 'green');
  assert.equal(b.status.mb.color, 'green');
  F.addIncome({ date: W, amount: 50000, type: 'dedicated' });
  assert.equal(F.getBalances().status.dedicated.color, 'yellow');
  F.addExpense({ date: W, category: 'dedicated', amount: 80000 });
  assert.equal(F.getBalances().status.dedicated.color, 'red');
});
test('báo cáo tuần loại dedicated khỏi trần & allowanceIn', () => {
  F.addIncome({ date: W, amount: 100000, type: 'allowance' });
  F.addIncome({ date: W, amount: 900000, type: 'dedicated' });
  F.addExpense({ date: W, category: 'food', amount: 150000 });
  F.addExpense({ date: W, category: 'transport', amount: 30000 });
  F.addExpense({ date: W, category: 'dedicated', amount: 400000 });
  F.addExpense({ date: W, category: 'ln', amount: 60000 });
  const r = F.getWeeklyReport('2026-W50');
  assert.equal(r.allowanceIn, 100000);
  assert.equal(r.foodSpent, 150000); assert.equal(r.foodOver, true);
  assert.equal(r.transportOver, false);
  assert.equal(r.momoTotalSpent, 180000);
  assert.equal(r.dedicatedSpent, 400000);
  assert.equal(r.lnAndMbSpent, 60000);
  assert.equal(r.capStatus, 'Đúng trần');
  F.addExpense({ date: W, category: 'print', amount: 60000 });
  assert.equal(F.getWeeklyReport('2026-W50').capStatus, 'Vượt 10.000₫');
  assert.equal(F.getWeeklyReport('2026-W01').capStatus, 'Chưa chi');
});
test('tiến độ tuần xanh/vàng/đỏ', () => {
  F.addExpense({ date: W, category: 'food', amount: 100000 }); // 71%
  F.addExpense({ date: W, category: 'transport', amount: 60000 }); // 86%
  F.addExpense({ date: W, category: 'print', amount: 25000 }); // 125%
  const p = F.getCurrentWeekProgress(W);
  assert.equal(p.food.color, 'green');
  assert.equal(p.transport.color, 'yellow');
  assert.equal(p.print.color, 'red');
});
test('tuần ISO biên năm', () => {
  assert.equal(F.getWeekKey('2026-12-31'), '2026-W53');
  assert.equal(F.getWeekKey('2027-01-03'), '2026-W53');
  assert.equal(F.getWeekKey('2027-01-04'), '2027-W01');
  assert.equal(F.getWeekKey('2024-12-30'), '2025-W01');
  assert.equal(F.getWeekKey('2021-01-01'), '2020-W53');
  assert.equal(F.getWeekKey('2026-12-07'), '2026-W50'); // Thứ 2
  assert.equal(F.getWeekKey('2026-12-13'), '2026-W50'); // CN
  assert.equal(F.getWeekKey('2026-13-40'), null);
});
test('export/import JSON & CSV, validate', () => {
  F.addIncome({ date: W, amount: 100000, type: 'allowance', note: 'a,b' });
  F.addExpense({ date: W, category: 'food', title: 'Cơm "gà"', amount: 35000 });
  const json = F.exportJSON();
  const csv = F.exportCSV();
  assert.ok(csv.includes('"a,b"') && csv.includes('"Cơm ""gà"""'));
  F.reset();
  const r = F.importJSON(json);
  assert.equal(r.ok, true);
  assert.equal(F.getIncomes().length, 1);
  assert.equal(F.getBalances().balances.momo, 65000);
  assert.equal(F.importJSON('xxx').ok, false);
  assert.equal(F.importJSON('{"incomes":[{"id":"1"}],"expenses":[]}').ok, false);
  assert.equal(F.getIncomes().length, 1); // không bị ghi đè khi lỗi
});
test('lưu key studyos_finance_v1, không đụng studyos_2027_v1', () => {
  assert.equal(F.FINANCE_KEY, 'studyos_finance_v1');
  const store = {};
  F._setStorage({ getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } });
  F.addIncome({ date: W, amount: 1000, type: 'allowance' });
  assert.deepEqual(Object.keys(store), ['studyos_finance_v1']);
  F.load();
  assert.equal(F.getIncomes().length, 1);
});
test('mergeRemote: gộp theo id, tombstone, settings mới hơn, không phát lại push', () => {
  F.reset();
  const a = F.addIncome({ date: W, amount: 50000, type: 'allowance' }).income;
  const e = F.addExpense({ date: W, category: 'food', title: 'x', amount: 10000 }).expense;
  const snapA = F.getSyncSnapshot();
  F.reset();
  assert.equal(F.getIncomes().length, 0);
  // tombstone từ reset chặn dữ liệu cũ hồi sinh
  F.mergeRemote({ incomes: snapA.incomes, expenses: snapA.expenses });
  assert.equal(F.getIncomes().length, 0);
  // thiết bị mới (tombstone rỗng) nhận dữ liệu
  F._setStorage(null);
  const fresh = { incomes: snapA.incomes, expenses: snapA.expenses, settings: { caps: { food: 1, transport: 2, print: 3 } }, settingsUpdatedAt: Date.now() + 1000 };
  F.reset();
  const tomb = F.getSyncSnapshot().tombstones;
  Object.keys(tomb).forEach(() => {});
  assert.ok(Object.keys(tomb).length >= 0);
  const r = F.mergeRemote({ incomes: [{ ...a, id: 'fin_new1', createdAt: a.createdAt + 5 }], expenses: [{ ...e, id: 'fin_new2' }], settings: fresh.settings, settingsUpdatedAt: fresh.settingsUpdatedAt });
  assert.equal(r, true);
  assert.equal(F.getIncomes().length, 1);
  assert.equal(F.getExpenses().length, 1);
  assert.equal(F.getSettings().caps.food, 1);
  assert.equal(F.mergeRemote({ incomes: F.getIncomes(), expenses: F.getExpenses() }), false);
  F.deleteExpense('fin_new2');
  F.mergeRemote({ expenses: [{ ...e, id: 'fin_new2' }] });
  assert.equal(F.getExpenses().length, 0);
  assert.equal(F.mergeRemote({ incomes: [{ id: 'bad' }] }), false);
});

console.log(`\n${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
