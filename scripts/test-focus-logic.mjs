import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);

// Mock minimal globals for pomodoro.js
let saveCount = 0;
const dispatchedEvents = [];
const mockStorage = new Map();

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
globalThis.askConfirm = async () => true;
globalThis.localStorage = {
  getItem: (k) => (mockStorage.has(k) ? mockStorage.get(k) : null),
  setItem: (k, v) => mockStorage.set(String(k), String(v)),
  removeItem: (k) => mockStorage.delete(String(k)),
  clear: () => mockStorage.clear()
};
globalThis.state = {};

const P = require('../pomodoro.js');

let pass = 0;
let fail = 0;

async function test(name, fn) {
  saveCount = 0;
  dispatchedEvents.length = 0;
  mockStorage.clear();
  P.resetRuntimeForTest();
  globalThis.state = {};
  globalThis.askConfirm = async () => true;
  try {
    await fn();
    pass++;
    console.log('  ✓ ' + name);
  } catch (e) {
    fail++;
    console.error('  ✗ ' + name + '\n    ' + e.stack);
  } finally {
    P.resetRuntimeForTest();
  }
}

console.log('Running Focus Studio logic tests...\n');

await test('ensurePomoState() khởi tạo mặc định đầy đủ khi state.pomodoro chưa tồn tại', () => {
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

await test('ensurePomoState() tương thích ngược 100% với dữ liệu JSON cũ thiếu trường mới', () => {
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

await test('computeSuggestedBreakMinutes() tính đúng tỷ lệ 1/4, 1/5, 1/6 và kẹp [3..30]', () => {
  assert.equal(P.computeSuggestedBreakMinutes(60, 5), 3);      // 1p / 5 = 0.2 -> clamp min 3
  assert.equal(P.computeSuggestedBreakMinutes(25 * 60, 5), 5); // 25 / 5 = 5
  assert.equal(P.computeSuggestedBreakMinutes(40 * 60, 5), 8); // 40 / 5 = 8
  assert.equal(P.computeSuggestedBreakMinutes(40 * 60, 4), 10); // 40 / 4 = 10
  assert.equal(P.computeSuggestedBreakMinutes(60 * 60, 6), 10); // 60 / 6 = 10
  assert.equal(P.computeSuggestedBreakMinutes(200 * 60, 5), 30); // 200 / 5 = 40 -> clamp max 30
  assert.equal(P.computeSuggestedBreakMinutes(50 * 60, 99), 10); // invalid ratio -> fallback 5
});

await test('appendSessionLog() giới hạn cuốn chiếu tối đa 400 bản ghi & updateSessionLogNote() sửa ghi chú chuẩn', () => {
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

await test('addFiveMinutes() cộng +5p cho Focus và Thi thật, bỏ qua ở Break/Flow', () => {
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

await test('formatPomoClock() & StudyOSFocusBridge.getSnapshot() hỗ trợ Flow đếm tiến & countdown', () => {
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

await test('Xuất/Nhập .json bảo toàn presets, flowBreakRatio và sessionLogs', () => {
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

// ================= PARALLEL NORMAL SESSION <-> EXAM MODE TESTS =================

await test('1. Focus 60p (còn 50p) → Thi thật → đứng yên khi Exam chưa Start → thi 20p trừ còn 30p → quay lại tự chạy tiếp 30p', async () => {
  P.ensurePomoState();
  const rt = P.getRuntimeState();
  rt.appMode = 'normal';
  rt.mode = 'focus';
  rt.totalSeconds = 60 * 60;
  rt.remainingSeconds = 50 * 60;
  rt.sessionStartedAt = Date.now() - 10 * 60 * 1000;
  assert.equal(P.canCarryNormalSessionToExam(), true);

  let confirmAsked = 0;
  globalThis.askConfirm = async () => {
    confirmAsked++;
    return true;
  };

  // Normal -> Exam should NOT prompt to discard Focus
  await P.switchAppMode('exam');
  assert.equal(confirmAsked, 0);
  assert.equal(rt.appMode, 'exam');
  assert.equal(rt.running, false);
  assert.ok(rt.bgNormalSession);
  assert.equal(rt.bgNormalSession.mode, 'focus');
  assert.equal(rt.bgNormalSession.remainingSeconds, 50 * 60);

  // While Exam is idle, getLiveBgNormalSession remains at 50m
  const liveIdle = P.getLiveBgNormalSession();
  assert.equal(liveIdle.remainingSeconds, 50 * 60);
  assert.equal(P.StudyOSFocusBridge.getSnapshot().bgNormal.remainingSec, 50 * 60);

  // Simulate 20m of Exam running
  P.advanceBgNormalSession(20 * 60);
  assert.equal(rt.bgNormalSession.remainingSeconds, 30 * 60);
  assert.equal(rt.bgNormalSession.examOverlapSeconds, 20 * 60);

  // Return to Normal -> restores 30m and auto-resumes!
  await P.switchAppMode('normal');
  assert.equal(rt.appMode, 'normal');
  assert.equal(rt.mode, 'focus');
  assert.equal(rt.bgNormalSession, null);
  assert.equal(rt.running, true);
  assert.equal(Math.round(rt.remainingSeconds), 30 * 60);
  assert.equal(rt.examOverlapSeconds, 20 * 60);
});

await test('2. Exam dài hơn Focus còn lại (còn 20p, thi 50p) → tự hoàn thành êm ở mốc 20p, không kêu chuông, quay lại vào Break chờ Start', async () => {
  const p = P.ensurePomoState();
  p.focusCount = 2;
  p.activeFocus = { source: 'quick', taskId: 'pt_hsg', subtaskId: null };

  const rt = P.getRuntimeState();
  rt.appMode = 'normal';
  rt.mode = 'focus';
  rt.totalSeconds = 60 * 60;
  rt.remainingSeconds = 20 * 60; // 40m pure Focus already completed
  rt.sessionStartedAt = Date.now() - 40 * 60 * 1000;

  await P.switchAppMode('exam');
  dispatchedEvents.length = 0;

  // First 20m of Exam completes the background Focus silently
  P.advanceBgNormalSession(20 * 60);
  assert.equal(rt.bgNormalSession.completedDuringExam, true);
  assert.equal(rt.bgNormalSession.remainingSeconds, 0);
  assert.equal(p.focusCount, 3);
  assert.equal(p.sessionLogs.length, 1);
  assert.equal(p.sessionLogs[0].mode, 'focus');
  assert.equal(p.sessionLogs[0].durationSec, 40 * 60);
  assert.equal(p.sessionLogs[0].targetLabel, 'HSG Toán');
  assert.equal(
    dispatchedEvents.some(e => e.type === 'studyos:focus-session-end'),
    false,
    'Silent completion during exam must not emit studyos:focus-session-end'
  );

  // Remaining 30m of Exam must NOT complete Focus a second time
  P.advanceBgNormalSession(30 * 60);
  assert.equal(p.focusCount, 3);
  assert.equal(p.sessionLogs.length, 1);

  // Switch back to Normal -> ready at Break (not auto-started) with postSessionCard
  await P.switchAppMode('normal');
  assert.equal(rt.appMode, 'normal');
  assert.equal(rt.mode, 'break');
  assert.equal(rt.running, false);
  assert.equal(rt.bgNormalSession, null);
  assert.ok(rt.postSessionCard);
  assert.equal(rt.postSessionCard.durationSec, 40 * 60);
});

await test('3. Flow ∞ (15p) → chuyển Thi thật → thi 30p → Flow nền lên 45p → quay lại chạy tiếp từ 45p', async () => {
  P.ensurePomoState();
  const rt = P.getRuntimeState();
  rt.appMode = 'normal';
  rt.mode = 'flow';
  rt.totalSeconds = 0;
  rt.remainingSeconds = 0;
  rt.flowElapsedSec = 15 * 60;
  rt.sessionStartedAt = Date.now() - 15 * 60 * 1000;
  assert.equal(P.canCarryNormalSessionToExam(), true);

  await P.switchAppMode('exam');
  assert.equal(rt.appMode, 'exam');
  assert.ok(rt.bgNormalSession);
  assert.equal(rt.bgNormalSession.mode, 'flow');
  assert.equal(rt.bgNormalSession.flowElapsedSec, 15 * 60);

  P.advanceBgNormalSession(30 * 60);
  assert.equal(rt.bgNormalSession.flowElapsedSec, 45 * 60);
  assert.equal(rt.bgNormalSession.examOverlapSeconds, 30 * 60);

  await P.switchAppMode('normal');
  assert.equal(rt.appMode, 'normal');
  assert.equal(rt.mode, 'flow');
  assert.equal(rt.running, true);
  assert.equal(Math.round(rt.flowElapsedSec), 45 * 60);
  assert.equal(rt.examOverlapSeconds, 30 * 60);
});

await test('4. Break đang chạy dở → canCarryNormalSessionToExam() === false, không giữ sang Thi thật', async () => {
  P.ensurePomoState();
  const rt = P.getRuntimeState();
  rt.appMode = 'normal';
  rt.mode = 'break';
  rt.totalSeconds = 10 * 60;
  rt.remainingSeconds = 5 * 60;

  assert.equal(P.canCarryNormalSessionToExam(), false);

  let confirmCalled = false;
  globalThis.askConfirm = async () => {
    confirmCalled = true;
    return true;
  };
  await P.switchAppMode('exam');
  assert.equal(confirmCalled, true);
  assert.equal(rt.appMode, 'exam');
  assert.equal(rt.bgNormalSession, null);
});

await test('5. Thi 2 đề liên tiếp (resetExamTimer() giữa chừng) → vẫn giữ nguyên bgNormalSession và trừ tiếp chính xác', async () => {
  P.ensurePomoState();
  const rt = P.getRuntimeState();
  rt.appMode = 'normal';
  rt.mode = 'focus';
  rt.totalSeconds = 60 * 60;
  rt.remainingSeconds = 50 * 60;

  await P.switchAppMode('exam');
  P.advanceBgNormalSession(15 * 60); // 50m -> 35m
  assert.equal(rt.bgNormalSession.remainingSeconds, 35 * 60);

  // Switch/reset to second exam
  P.resetExamTimer();
  assert.ok(rt.bgNormalSession);
  assert.equal(rt.bgNormalSession.remainingSeconds, 35 * 60);

  P.advanceBgNormalSession(10 * 60); // 35m -> 25m
  assert.equal(rt.bgNormalSession.remainingSeconds, 25 * 60);
  assert.equal(rt.bgNormalSession.examOverlapSeconds, 25 * 60);

  await P.switchAppMode('normal');
  assert.equal(Math.round(rt.remainingSeconds), 25 * 60);
  assert.equal(rt.examOverlapSeconds, 25 * 60);
  assert.equal(rt.running, true);
});

await test('6. Lưu/khôi phục localStorage (savePomoSession / restorePomoSession) giữ trọn bgNormalSession', async () => {
  P.ensurePomoState();
  const rt = P.getRuntimeState();
  rt.appMode = 'normal';
  rt.mode = 'focus';
  rt.totalSeconds = 60 * 60;
  rt.remainingSeconds = 40 * 60;

  await P.switchAppMode('exam');
  P.advanceBgNormalSession(10 * 60);
  rt.totalSeconds = 50 * 60;
  rt.remainingSeconds = 40 * 60;
  P.savePomoSession();

  P.resetRuntimeForTest();
  assert.equal(P.restorePomoSession(), true);
  assert.equal(rt.appMode, 'exam');
  assert.equal(rt.remainingSeconds, 40 * 60);
  assert.ok(rt.bgNormalSession);
  assert.equal(rt.bgNormalSession.mode, 'focus');
  assert.equal(rt.bgNormalSession.remainingSeconds, 30 * 60);
  assert.equal(rt.bgNormalSession.examOverlapSeconds, 10 * 60);

  // Also test restoring when exam clock already hit 00:00 while Flow bgNormalSession exists
  P.resetRuntimeForTest();
  rt.appMode = 'normal';
  rt.mode = 'flow';
  rt.flowElapsedSec = 20 * 60;
  await P.switchAppMode('exam');
  rt.remainingSeconds = 0; // finished exam
  P.savePomoSession();

  P.resetRuntimeForTest();
  assert.equal(P.restorePomoSession(), true);
  assert.equal(rt.appMode, 'exam');
  assert.ok(rt.remainingSeconds > 0);
  assert.ok(rt.bgNormalSession);
  assert.equal(rt.bgNormalSession.mode, 'flow');
  assert.equal(rt.bgNormalSession.flowElapsedSec, 20 * 60);
});

await test('7. Chống cộng đúp dailyLogs và sessionLogs khi Exam chạy song song với Focus', async () => {
  const p = P.ensurePomoState();
  const rt = P.getRuntimeState();
  const now = new Date();
  const todayISO = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  // Simulate 10m of pure Focus already credited to dailyLogs
  rt.appMode = 'normal';
  rt.mode = 'focus';
  rt.totalSeconds = 60 * 60;
  rt.remainingSeconds = 50 * 60;
  p.dailyLogs[todayISO] = { seconds: 10 * 60, sessions: 0 };

  await P.switchAppMode('exam');

  // Simulate Exam running for 50m via stopPomoInterval sub-tick calculation (no double count)
  rt.examPhase = 'active';
  rt.totalSeconds = 50 * 60;
  rt.remainingSeconds = 50 * 60;
  rt.running = true;
  rt.endTimeMs = Date.now(); // 50m elapsed right now
  P.stopPomoInterval();

  // dailyLogs should have 10m + 50m = 60m (3600s), NEVER 10m + 50m + 50m!
  assert.equal(p.dailyLogs[todayISO].seconds, 60 * 60);
  // Background Focus (50m left) finished silently inside that 50m Exam:
  // pure Focus log = 60m total - 50m exam overlap = 10m (600s)
  assert.equal(rt.bgNormalSession.completedDuringExam, true);
  assert.equal(p.sessionLogs.length, 1);
  assert.equal(p.sessionLogs[0].mode, 'focus');
  assert.equal(p.sessionLogs[0].durationSec, 10 * 60);
});

// ================= PHASE 3: EXAM ROOM PREP (5M READING & CANDIDATE) =================
await test('8. Phase 3: ensurePomoState() khởi tạo examReadMinutes=5 và candidateProfile mặc định', () => {
  const p = P.ensurePomoState();
  assert.equal(p.settings.examReadMinutes, 5);
  assert.equal(p.settings.candidateProfile.rememberName, true);
  assert.equal(p.settings.candidateProfile.fullName, '');
});

await test('9. Phase 3: staging → reading (không examUrgent, không cộng dailyLogs/bgNormal) → active', async () => {
  const p = P.ensurePomoState();
  const rt = P.getRuntimeState();
  const now = new Date();
  const todayISO = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  // Đang có Focus nền còn 40p
  rt.appMode = 'normal';
  rt.mode = 'focus';
  rt.totalSeconds = 60 * 60;
  rt.remainingSeconds = 40 * 60;
  p.dailyLogs[todayISO] = { seconds: 1200, sessions: 0 };

  await P.switchAppMode('exam');
  assert.equal(rt.examPhase, 'staging');
  assert.equal(rt.running, false);
  assert.ok(rt.bgNormalSession);
  assert.equal(rt.bgNormalSession.remainingSeconds, 40 * 60);

  // Vào giai đoạn Đọc đề 5 phút
  await P.enterExamReadingPhase(5);
  assert.equal(rt.examPhase, 'reading');
  assert.equal(rt.totalSeconds, 300);
  assert.equal(rt.running, true);

  // Kiểm tra snapshot: reading KHÔNG được bật examUrgent dù <= 300s!
  const snapRead = P.getFocusBridgeSnapshot();
  assert.equal(snapRead.examPhase, 'reading');
  assert.equal(snapRead.examUrgent, false);

  // Giả lập hết 5p đọc đề dừng interval: KHÔNG cộng dailyLogs và KHÔNG trừ bgNormalSession
  rt.endTimeMs = Date.now();
  P.stopPomoInterval();
  assert.equal(p.dailyLogs[todayISO].seconds, 1200);
  assert.equal(rt.bgNormalSession.remainingSeconds, 40 * 60);

  // Chuyển sang làm bài chính thức (active)
  await P.transitionToActiveExamPhase({ fromAutoReadEnd: true, autoStart: false });
  assert.equal(rt.examPhase, 'active');
  assert.equal(rt.totalSeconds, rt.examReadPendingTargetMins * 60);
  assert.equal(rt.remainingSeconds, rt.examReadPendingTargetMins * 60);
});

await test('10. Phase 3: staging → active (bỏ qua đọc đề) & F5 recovery bảo toàn examPhase + candidateDraft', async () => {
  const rt = P.getRuntimeState();
  await P.switchAppMode('exam');
  assert.equal(rt.examPhase, 'staging');

  P.updateCandidateDraftField('fullName', 'Nguyễn Minh Anh');
  P.updateCandidateDraftField('sbd', '012345');
  P.updateCandidateDraftField('room', 'P.12 · 12A2');

  await P.enterExamReadingPhase(3);
  P.stopPomoInterval();
  rt.remainingSeconds = 120;
  rt.examReadRemainingSec = 120;
  P.savePomoSession();

  P.resetRuntimeForTest();
  assert.equal(P.restorePomoSession(), true);
  const rt2 = P.getRuntimeState();
  assert.equal(rt2.appMode, 'exam');
  assert.equal(rt2.examPhase, 'reading');
  assert.equal(rt2.remainingSeconds, 120);
  assert.equal(rt2.candidateDraft.fullName, 'Nguyễn Minh Anh');
  assert.equal(rt2.candidateDraft.sbd, '012345');
  assert.equal(rt2.candidateDraft.room, 'P.12 · 12A2');

  // Chuyển thẳng sang active
  await P.transitionToActiveExamPhase({ fromAutoReadEnd: false, autoStart: false });
  assert.equal(rt2.examPhase, 'active');
});

await test('11. USM Phase 1: keepFocusDuringExam mặc định true (kể cả JSON cũ thiếu field)', () => {
  const pNew = P.ensurePomoState();
  assert.equal(pNew.settings.keepFocusDuringExam, true);

  globalThis.state = {
    pomodoro: { settings: { focusMinutes: 45, breakMinutes: 10 } }
  };
  const pOld = P.ensurePomoState();
  assert.equal(pOld.settings.keepFocusDuringExam, true);

  globalThis.state = {
    pomodoro: { settings: { focusMinutes: 45, breakMinutes: 10, keepFocusDuringExam: false } }
  };
  const pOff = P.ensurePomoState();
  assert.equal(pOff.settings.keepFocusDuringExam, false);
});

await test('12. USM Phase 1: canCarryNormalSessionToExam() & switchAppMode tôn trọng keepFocusDuringExam=false', async () => {
  const p = P.ensurePomoState();
  const rt = P.getRuntimeState();

  rt.appMode = 'normal';
  rt.mode = 'focus';
  rt.totalSeconds = 60 * 60;
  rt.remainingSeconds = 40 * 60;
  assert.equal(P.canCarryNormalSessionToExam(), true);

  // Tắt giữ Focus song song
  p.settings.keepFocusDuringExam = false;
  assert.equal(P.canCarryNormalSessionToExam(), false);

  let confirmCalled = 0;
  globalThis.askConfirm = async () => {
    confirmCalled++;
    return false; // người dùng hủy chuyển chế độ
  };
  await P.switchAppMode('exam');
  assert.equal(confirmCalled, 1);
  assert.equal(rt.appMode, 'normal');
  assert.equal(rt.bgNormalSession, null);

  // Xác nhận chuyển chế độ -> không stash bgNormalSession
  globalThis.askConfirm = async () => true;
  await P.switchAppMode('exam');
  assert.equal(rt.appMode, 'exam');
  assert.equal(rt.bgNormalSession, null);
});

// ================= AUTO-RETURN TO PREVIOUS SESSION AFTER EXAM =================
await test('13. completeExamTimerOnSubmit() tự động chuyển lại phiên Focus cũ & chạy tiếp ngay (resumedBg=true)', async () => {
  const p = P.ensurePomoState();
  const rt = P.getRuntimeState();
  rt.appMode = 'normal';
  rt.mode = 'focus';
  rt.totalSeconds = 60 * 60;
  rt.remainingSeconds = 50 * 60;

  await P.switchAppMode('exam');
  rt.examPhase = 'active';
  rt.totalSeconds = 50 * 60;
  rt.remainingSeconds = 30 * 60; // thi 20p
  rt.examName = 'Đề HSG 01';
  P.advanceBgNormalSession(20 * 60); // 50m -> 30m

  dispatchedEvents.length = 0;
  const ret = P.completeExamTimerOnSubmit();
  assert.equal(ret.returned, true);
  assert.equal(ret.resumed, true);
  assert.equal(rt.appMode, 'normal');
  assert.equal(rt.mode, 'focus');
  assert.equal(rt.examPhase, 'idle');
  assert.equal(rt.bgNormalSession, null);
  assert.equal(rt.running, true);
  assert.equal(Math.round(rt.remainingSeconds), 30 * 60);
  assert.equal(rt.examOverlapSeconds, 20 * 60);
  assert.equal(p.sessionLogs.length, 1);
  assert.equal(p.sessionLogs[0].mode, 'exam');
  assert.equal(p.sessionLogs[0].durationSec, 20 * 60);

  const endEvt = dispatchedEvents.find(e => e.type === 'studyos:focus-session-end');
  assert.ok(endEvt);
  assert.equal(endEvt.detail.resumedBg, true);
});

await test('14. submitExamAndOpenModal() tự động chuyển lại Flow ∞ & mở modal nhập điểm đúng đề', async () => {
  P.ensurePomoState();
  const rt = P.getRuntimeState();
  rt.appMode = 'normal';
  rt.mode = 'flow';
  rt.flowElapsedSec = 15 * 60;

  await P.switchAppMode('exam');
  rt.examPhase = 'active';
  rt.examSubject = 'ly';
  rt.examName = 'Đề Vật lí thử 02';
  rt.totalSeconds = 50 * 60;
  rt.remainingSeconds = 20 * 60; // thi 30p
  P.advanceBgNormalSession(30 * 60); // 15m -> 45m

  let modalCall = null;
  globalThis.openExamModal = (existing, preset) => {
    modalCall = { existing, preset };
  };

  try {
    await P.submitExamAndOpenModal();
    assert.equal(rt.appMode, 'normal');
    assert.equal(rt.mode, 'flow');
    assert.equal(rt.running, true);
    assert.equal(Math.round(rt.flowElapsedSec), 45 * 60);
    assert.equal(rt.bgNormalSession, null);
    assert.ok(modalCall);
    assert.equal(modalCall.preset.subject, 'ly');
    assert.equal(modalCall.preset.name, 'Đề Vật lí thử 02');
    assert.equal(modalCall.preset.duration, 30);
  } finally {
    delete globalThis.openExamModal;
  }
});

await test('15. Hết giờ 00:00 (handleExamCountdownFinished) tự quay lại Focus cũ, lưu pendingExamSubmit qua F5 và mở đúng modal', async () => {
  const p = P.ensurePomoState();
  const rt = P.getRuntimeState();
  rt.appMode = 'normal';
  rt.mode = 'focus';
  rt.totalSeconds = 60 * 60;
  rt.remainingSeconds = 45 * 60;

  await P.switchAppMode('exam');
  rt.examPhase = 'active';
  rt.examSubject = 'hoa';
  rt.examName = 'Đề Hóa số 05';
  rt.totalSeconds = 50 * 60;
  rt.remainingSeconds = 0;
  P.advanceBgNormalSession(30 * 60); // còn 15p

  dispatchedEvents.length = 0;
  const res = P.handleExamCountdownFinished();
  assert.equal(res.returnedToBg, true);
  assert.equal(res.resumed, true);
  assert.equal(rt.appMode, 'normal');
  assert.equal(rt.mode, 'focus');
  assert.equal(rt.running, true);
  assert.equal(Math.round(rt.remainingSeconds), 15 * 60);
  assert.ok(rt.pendingExamSubmit);
  assert.equal(rt.pendingExamSubmit.name, 'Đề Hóa số 05');
  assert.equal(rt.pendingExamSubmit.subject, 'hoa');
  assert.equal(rt.pendingExamSubmit.duration, 50);
  assert.equal(p.sessionLogs.length, 1);
  assert.equal(p.sessionLogs[0].mode, 'exam');

  const endEvt = dispatchedEvents.find(e => e.type === 'studyos:focus-session-end');
  assert.ok(endEvt);
  assert.equal(endEvt.detail.resumedBg, true);

  // Kiểm tra F5 giữ pendingExamSubmit
  P.stopPomoInterval();
  P.savePomoSession();
  P.resetRuntimeForTest();
  assert.equal(P.restorePomoSession(), true);
  assert.ok(rt.pendingExamSubmit);
  assert.equal(rt.pendingExamSubmit.name, 'Đề Hóa số 05');

  // Bấm nút "Lưu điểm đề vừa thi"
  let openedPreset = null;
  globalThis.openExamModal = (_ex, preset) => { openedPreset = preset; };
  try {
    assert.equal(P.openPendingExamSubmitModal(), true);
    assert.equal(rt.pendingExamSubmit, null);
    assert.equal(openedPreset.name, 'Đề Hóa số 05');
    assert.equal(openedPreset.subject, 'hoa');
    assert.equal(openedPreset.duration, 50);
  } finally {
    delete globalThis.openExamModal;
  }
});

await test('16. Hết giờ 00:00 khi Focus cũ đã xong trong lúc thi → về Break chờ Start, giữ postSessionCard & pendingExamSubmit', async () => {
  const p = P.ensurePomoState();
  p.settings.noBreak = false;
  const rt = P.getRuntimeState();
  rt.appMode = 'normal';
  rt.mode = 'focus';
  rt.totalSeconds = 60 * 60;
  rt.remainingSeconds = 20 * 60;

  await P.switchAppMode('exam');
  rt.examPhase = 'active';
  rt.examName = 'Đề HSG 09';
  rt.totalSeconds = 50 * 60;
  rt.remainingSeconds = 0;
  P.advanceBgNormalSession(50 * 60); // Focus đã xong ở mốc 20p

  dispatchedEvents.length = 0;
  const res = P.handleExamCountdownFinished();
  assert.equal(res.returnedToBg, true);
  assert.equal(res.resumed, false);
  assert.equal(rt.appMode, 'normal');
  assert.equal(rt.mode, 'break');
  assert.equal(rt.running, false);
  assert.ok(rt.postSessionCard);
  assert.equal(rt.postSessionCard.mode, 'focus');
  assert.ok(rt.pendingExamSubmit);
  assert.equal(rt.pendingExamSubmit.name, 'Đề HSG 09');

  const endEvt = dispatchedEvents.find(e => e.type === 'studyos:focus-session-end');
  assert.ok(endEvt);
  assert.equal(endEvt.detail.resumedBg, false);
});

await test('17. stopPomoSession() khi đang Thi thật có bgNormalSession → tự quay lại và chạy tiếp phiên cũ', async () => {
  P.ensurePomoState();
  const rt = P.getRuntimeState();
  rt.appMode = 'normal';
  rt.mode = 'focus';
  rt.totalSeconds = 60 * 60;
  rt.remainingSeconds = 40 * 60;

  await P.switchAppMode('exam');
  rt.examPhase = 'active';
  rt.totalSeconds = 50 * 60;
  rt.remainingSeconds = 35 * 60; // thi 15p
  P.advanceBgNormalSession(15 * 60); // còn 25p

  await P.stopPomoSession();
  assert.equal(rt.appMode, 'normal');
  assert.equal(rt.mode, 'focus');
  assert.equal(rt.running, true);
  assert.equal(rt.bgNormalSession, null);
  assert.equal(Math.round(rt.remainingSeconds), 25 * 60);
});

await test('18. Không có bgNormalSession: hết giờ 00:00 giữ nguyên màn Thi thật & không ghi đúp log khi bấm Nộp bài sau đó', () => {
  const p = P.ensurePomoState();
  const rt = P.getRuntimeState();
  rt.appMode = 'exam';
  rt.examPhase = 'active';
  rt.examName = 'Đề lẻ 01';
  rt.totalSeconds = 50 * 60;
  rt.remainingSeconds = 0;

  const res = P.handleExamCountdownFinished();
  assert.equal(res.returnedToBg, false);
  assert.equal(rt.appMode, 'exam');
  assert.equal(p.sessionLogs.length, 1);

  P.completeExamTimerOnSubmit();
  assert.equal(p.sessionLogs.length, 1, 'Không được ghi đúp sessionLog khi nộp bài sau khi đã hết giờ');
});

console.log(`\nKết quả: ${pass} passed, ${fail} failed.`);
if (fail > 0) process.exit(1);

