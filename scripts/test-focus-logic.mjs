import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);

// Mock minimal globals for pomodoro.js
let saveCount = 0;
const dispatchedEvents = [];

globalThis.window = globalThis;
globalThis.CustomEvent = class CustomEvent {
  constructor(type, init = {}) {
    this.type = type;
    this.detail = init.detail || null;
  }
};
globalThis.addEventListener = () => {};
globalThis.dispatchEvent = (evt) => {
  dispatchedEvents.push(evt);
  return true;
};
globalThis.saveState = () => {
  saveCount++;
};
globalThis.showToast = () => {};
globalThis.state = {};

const P = require('../pomodoro.js');

let pass = 0;
let fail = 0;

function test(name, fn) {
  saveCount = 0;
  dispatchedEvents.length = 0;
  P.resetRuntimeForTest();
  globalThis.state = {};
  try {
    fn();
    pass++;
    console.log('  ✓ ' + name);
  } catch (e) {
    fail++;
    console.error('  ✗ ' + name + '\n    ' + e.stack);
  }
}

console.log('Running Focus Studio Phase 4 logic tests...\n');

test('ensurePomoState() khởi tạo mặc định đầy đủ khi state.pomodoro chưa tồn tại', () => {
  const p = P.ensurePomoState();
  assert.equal(p.settings.focusMinutes, 60);
  assert.equal(p.settings.breakMinutes, 10);
  assert.equal(p.settings.flowBreakRatio, 5);
  assert.equal(p.settings.clockStyle, 'ring');
  assert.equal(p.settings.ambientTheme, 'default');
  assert.deepEqual(p.settings.ambientSound, {
    autoStopOnEnd: true,
    channels: { rain: 0, brown: 0, white: 0, wind: 0, tick: 0 }
  });
  assert.equal(p.settings.presets.length, 4);
  assert.deepEqual(p.settings.presets.map(x => x.id), ['pr_25', 'pr_50', 'pr_60', 'pr_90']);
  assert.deepEqual(p.sessionLogs, []);
});

test('ensurePomoState() tương thích ngược 100% với dữ liệu JSON cũ thiếu trường mới', () => {
  globalThis.state = {
    pomodoro: {
      settings: { focusMinutes: 45, breakMinutes: 8, noBreak: false, flowBreakRatio: 99 },
      focusCount: 7,
      breakCount: 3,
      dailyLogs: { '2026-12-10': { seconds: 2700, sessions: 1 } },
      tasks: [{ id: 't_old', title: 'Đề cũ', status: 'todo' }],
      labels: [{ id: 'l1', name: 'Toán', color: '#8ab4f8' }]
    }
  };
  const p = P.ensurePomoState();
  assert.equal(p.settings.focusMinutes, 45);
  assert.equal(p.settings.breakMinutes, 8);
  assert.equal(p.settings.flowBreakRatio, 5); // invalid 99 falls back to 5
  assert.equal(p.focusCount, 7);
  assert.equal(p.breakCount, 3);
  assert.equal(p.tasks.length, 1);
  assert.equal(p.settings.presets.length, 4);
  assert.equal(p.settings.clockStyle, 'ring');
  assert.equal(p.settings.ambientTheme, 'default');
  assert.equal(p.settings.ambientSound.autoStopOnEnd, true);
  assert.deepEqual(p.sessionLogs, []);
});

test('computeSuggestedBreakMinutes() tính đúng tỷ lệ 1/4, 1/5, 1/6 và kẹp [3..30]', () => {
  assert.equal(P.computeSuggestedBreakMinutes(60, 5), 3);      // 1p / 5 = 0.2 -> clamp min 3
  assert.equal(P.computeSuggestedBreakMinutes(25 * 60, 5), 5); // 25 / 5 = 5
  assert.equal(P.computeSuggestedBreakMinutes(40 * 60, 5), 8); // 40 / 5 = 8
  assert.equal(P.computeSuggestedBreakMinutes(40 * 60, 4), 10); // 40 / 4 = 10
  assert.equal(P.computeSuggestedBreakMinutes(60 * 60, 6), 10); // 60 / 6 = 10
  assert.equal(P.computeSuggestedBreakMinutes(200 * 60, 5), 30); // 200 / 5 = 40 -> clamp max 30
  assert.equal(P.computeSuggestedBreakMinutes(50 * 60, 99), 10); // invalid ratio -> fallback 5
});

test('appendSessionLog() giới hạn cuốn chiếu tối đa 400 bản ghi & updateSessionLogNote() sửa ghi chú chuẩn', () => {
  P.ensurePomoState();
  for (let i = 1; i <= 425; i++) {
    P.appendSessionLog({
      id: `ses_${i}`,
      isoDate: '2026-12-15',
      startedAt: 1765790000000 + i * 1000,
      endedAt: 1765793600000 + i * 1000,
      mode: i % 3 === 0 ? 'flow' : (i % 2 === 0 ? 'exam' : 'focus'),
      durationSec: 1800,
      distractions: i % 4,
      note: `Ghi chú phiên thứ ${i} ôn tập hệ phương trình & hình học giải tích`,
      targetLabel: `Chuyên đề ${i}`,
      masteryRef: { subjectId: 'hsg', nodeId: `node_${i}` }
    });
  }
  const p = P.ensurePomoState();
  assert.equal(p.sessionLogs.length, P.MAX_SESSION_LOGS);
  assert.equal(p.sessionLogs[0].id, 'ses_26');
  assert.equal(p.sessionLogs[399].id, 'ses_425');

  const updated = P.updateSessionLogNote('ses_425', 'Đã sửa ghi chú Đề 01');
  assert.equal(updated.note, 'Đã sửa ghi chú Đề 01');

  // Kiểm tra kích thước payload Firestore (pomodoro doc < 850 KB)
  const payload = {
    pomodoro: p,
    updatedAt: Date.now(),
    clientId: 'dev_test'
  };
  const byteSize = Buffer.byteLength(JSON.stringify(payload), 'utf8');
  assert.ok(byteSize < 850 * 1024, `Payload size ${byteSize} bytes phải nhỏ hơn 850 KB`);
});

test('addFiveMinutes() cộng +5p cho Focus và Thi thật, bỏ qua ở Break/Flow', () => {
  const rt = P.getRuntimeState();
  rt.appMode = 'normal';
  rt.mode = 'focus';
  rt.totalSeconds = 25 * 60;
  rt.remainingSeconds = 12 * 60;
  rt.running = true;
  rt.endTimeMs = 1000000 + 12 * 60 * 1000;

  assert.equal(P.addFiveMinutes({ skipUI: true }), true);
  assert.equal(rt.totalSeconds, 30 * 60);
  assert.equal(rt.remainingSeconds, 17 * 60);
  assert.equal(rt.endTimeMs, 1000000 + 17 * 60 * 1000);

  // Exam mode resets fired alerts if pushed back above thresholds
  rt.appMode = 'exam';
  rt.totalSeconds = 120 * 60;
  rt.remainingSeconds = 13 * 60;
  rt.examAlert15Fired = true;
  rt.examAlert5Fired = false;
  rt.running = false;
  assert.equal(P.addFiveMinutes({ skipUI: true }), true);
  assert.equal(rt.totalSeconds, 125 * 60);
  assert.equal(rt.remainingSeconds, 18 * 60);
  assert.equal(rt.examAlert15Fired, false);

  // Break & Flow reject +5p
  rt.appMode = 'normal';
  rt.mode = 'break';
  assert.equal(P.addFiveMinutes({ skipUI: true }), false);
  rt.mode = 'flow';
  assert.equal(P.addFiveMinutes({ skipUI: true }), false);
});

test('formatPomoClock() & StudyOSFocusBridge.getSnapshot() hỗ trợ Flow đếm tiến & countdown', () => {
  assert.equal(P.formatPomoClock(0, true), '00:00');
  assert.equal(P.formatPomoClock(59.9, true), '00:59');
  assert.equal(P.formatPomoClock(3600, true), '01:00:00');
  assert.equal(P.formatPomoClock(3600, false), '60:00');
  assert.equal(P.formatPomoClock(3601, false), '01:00:01');

  const rt = P.getRuntimeState();
  rt.appMode = 'normal';
  rt.mode = 'flow';
  rt.flowElapsedSec = 125;
  rt.sessionDistractions = 2;
  const snap = P.StudyOSFocusBridge.getSnapshot();
  assert.equal(snap.mode, 'flow');
  assert.equal(snap.flowElapsedSec, 125);
  assert.equal(snap.clockText, '02:05');
  assert.equal(snap.distractions, 2);
  assert.equal(typeof P.StudyOSFocusBridge.toggleTimer, 'function');
  assert.equal(typeof P.StudyOSFocusBridge.resetTimer, 'function');
  assert.equal(typeof P.StudyOSFocusBridge.addFiveMinutes, 'function');
  assert.equal(typeof P.StudyOSFocusBridge.toggleZen, 'function');
});

test('Xuất/Nhập .json bảo toàn presets, flowBreakRatio và sessionLogs', () => {
  const p = P.ensurePomoState();
  p.settings.focusMinutes = 40;
  p.settings.breakMinutes = 8;
  p.settings.flowBreakRatio = 4;
  p.settings.presets.push({ id: 'pr_custom', name: 'Ôn 40/8', focusMinutes: 40, breakMinutes: 8 });
  P.appendSessionLog({
    id: 'ses_json_1',
    isoDate: '2026-12-16',
    mode: 'flow',
    durationSec: 2400,
    distractions: 2,
    note: 'Đề 01 phần hệ phương trình',
    targetLabel: 'HSG Toán',
    masteryRef: { subjectId: 'hsg', nodeId: 'n_1' }
  });

  const exportedJson = JSON.stringify(globalThis.state);
  const imported = JSON.parse(exportedJson);
  globalThis.state = imported;
  const restored = P.ensurePomoState();
  assert.equal(restored.settings.focusMinutes, 40);
  assert.equal(restored.settings.flowBreakRatio, 4);
  assert.equal(restored.settings.presets.length, 5);
  assert.equal(restored.settings.presets[4].name, 'Ôn 40/8');
  assert.equal(restored.sessionLogs.length, 1);
  assert.equal(restored.sessionLogs[0].note, 'Đề 01 phần hệ phương trình');
  assert.equal(restored.sessionLogs[0].distractions, 2);
});

console.log(`\nKết quả: ${pass} passed, ${fail} failed.`);
if (fail > 0) process.exit(1);
