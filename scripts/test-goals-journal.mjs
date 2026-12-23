import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);

// Minimal browser environment mocks
let saveCount = 0;
const listeners = {};
const emittedEvents = [];

globalThis.window = globalThis;
globalThis.CustomEvent = class CustomEvent {
  constructor(type, init = {}) {
    this.type = type;
    this.detail = init.detail || null;
  }
};
globalThis.addEventListener = (type, fn) => {
  if (!listeners[type]) listeners[type] = [];
  listeners[type].push(fn);
};
globalThis.dispatchEvent = (evt) => {
  emittedEvents.push(evt);
  (listeners[evt.type] || []).forEach(fn => fn(evt));
  return true;
};
globalThis.saveState = () => {
  saveCount++;
};
globalThis.showToast = () => null;
globalThis.refreshCategorySelects = () => {};
globalThis.uid = (() => {
  let seq = 1;
  return () => 'u_' + (seq++);
})();
globalThis.SUBJECTS = {
  hsg: { name: 'HSG Toán', color: '#f28b82', maxScore: 20, defaultTime: 120 },
  toan: { name: 'Toán TN', color: '#8ab4f8', maxScore: 10, defaultTime: 90 },
  ly: { name: 'Vật lí', color: '#fdd663', maxScore: 10, defaultTime: 50 },
  hoa: { name: 'Hóa học', color: '#81c995', maxScore: 10, defaultTime: 50 }
};

function createTestState() {
  return {
    settings: { thptDate: '2027-06-11' },
    examCategories: [
      { id: 'cat_hsg', name: 'Đề HSG TP.HCM', color: '#f28b82' },
      { id: 'cat_set_1', name: 'Bộ 10 đề Sở', color: '#8ab4f8', masterySetNodeId: 'set_1', masterySubjectId: 'hsg' }
    ],
    exams: [
      {
        id: 'ex_graded_1',
        subject: 'hsg',
        name: 'Bộ 10 đề Sở — Đề số 01',
        categoryId: 'cat_set_1',
        totalScore: 17.5,
        maxScore: 20,
        pending: false,
        masteryRef: { subjectId: 'hsg', nodeId: 'exn_1', setNodeId: 'set_1' },
        updatedAt: 1000
      },
      {
        id: 'ex_pending_2',
        subject: 'hsg',
        name: 'Bộ 10 đề Sở — Đề số 02',
        categoryId: 'cat_set_1',
        totalScore: null,
        maxScore: 20,
        pending: true,
        masteryRef: { subjectId: 'hsg', nodeId: 'exn_2', setNodeId: 'set_1' },
        updatedAt: 2000
      },
      {
        id: 'ex_standalone_1',
        subject: 'toan',
        name: 'Đề thi thử Toán Sở lần 1',
        categoryId: 'cat_hsg',
        totalScore: null,
        maxScore: 10,
        pending: true,
        updatedAt: 3000
      }
    ],
    goals: {
      '2026-12-16': [
        { text: 'Mục tiêu cũ 1', done: true },
        { text: 'Mục tiêu cũ 2', done: false }
      ]
    },
    mastery: [
      {
        id: 'hsg',
        name: 'HSG Toán',
        color: '#f28b82',
        topics: [
          {
            id: 'tp_giai_tich',
            name: 'Giải tích & Ứng dụng đạo hàm',
            level: 0,
            status: 'todo',
            subtopics: [
              { id: 'lf_cuctri', name: 'Dạng 1: Cực trị chứa tham số m', level: 1, status: 'in_progress', subtopics: [] },
              { id: 'lf_tieptuyen', name: 'Dạng 2: Tiếp tuyến đồ thị', level: 3, status: 'done', subtopics: [] }
            ]
          },
          {
            id: 'set_1',
            name: 'Bộ 10 đề Sở',
            nodeKind: 'exam_set',
            examCategoryId: 'cat_set_1',
            subtopics: [
              { id: 'exn_1', name: 'Đề số 01', nodeKind: 'exam', examId: 'ex_graded_1', level: 3, status: 'done', subtopics: [] },
              { id: 'exn_2', name: 'Đề số 02', nodeKind: 'exam', examId: 'ex_pending_2', level: 0, status: 'in_progress', subtopics: [] },
              { id: 'exn_3', name: 'Đề số 03', nodeKind: 'exam', level: 0, status: 'todo', subtopics: [] }
            ]
          }
        ]
      },
      {
        id: 'toan',
        name: 'Toán TN',
        color: '#8ab4f8',
        topics: [
          { id: 'tp_daoham', name: 'Ứng dụng đạo hàm', level: 1, status: 'in_progress', subtopics: [] }
        ]
      }
    ]
  };
}

globalThis.state = createTestState();
const M = require('../mastery-store.js');
const GL = require('../goals-link.js');

// 1. Backward-compatible normalization
{
  const legacy = GL.normalizeGoalsForDate('2026-12-16');
  assert.equal(legacy.length, 3);
  assert.equal(legacy[0].text, 'Mục tiêu cũ 1');
  assert.equal(legacy[0].done, true);
  assert.equal(legacy[0].link, null);
  assert.ok(legacy[0].id.startsWith('g_'));
  assert.equal(legacy[2].text, '');
  assert.equal(legacy[2].done, false);

  // Invalid link object gets dropped safely
  const withBadLink = GL.normalizeGoalsForDate('2026-12-17', [
    { text: 'Bad link', done: false, link: { type: 'mastery_node', titleSnapshot: 'Missing id' } }
  ]);
  assert.equal(withBadLink.length, 3);
  assert.equal(withBadLink[0].link, null);
}

// 2. Add goals up to MAX_DAILY_GOALS = 8, block 9th
{
  const iso = '2026-12-18';
  const init = GL.normalizeGoalsForDate(iso);
  assert.equal(init.length, 3);

  for (let i = 3; i < 8; i++) {
    const res = GL.addGoalSlot(iso);
    assert.equal(res.ok, true);
    assert.equal(res.index, i);
    assert.equal(res.goals.length, i + 1);
  }
  const blocked = GL.addGoalSlot(iso);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, 'MAX_DAILY_GOALS');
  assert.equal(blocked.goals.length, 8);
}

// 3. Remove & Undo preserving link
{
  const iso = '2026-12-18';
  GL.setGoalLink(iso, 4, {
    type: 'mastery_node',
    subjectId: 'hsg',
    nodeId: 'lf_cuctri',
    nodeKind: 'topic',
    titleSnapshot: 'Dạng 1: Cực trị chứa tham số m',
    subjectColor: '#f28b82'
  });
  const goalsBefore = GL.normalizeGoalsForDate(iso);
  assert.equal(goalsBefore.length, 8);
  assert.equal(goalsBefore[4].text, 'Dạng 1: Cực trị chứa tham số m');

  const delRes = GL.removeOrClearGoal(iso, 4);
  assert.equal(delRes.ok, true);
  assert.equal(delRes.wasRemoved, true);
  assert.equal(delRes.goals.length, 7);
  assert.equal(delRes.prevGoal.link.nodeId, 'lf_cuctri');

  // Undo restores at exact index with link intact
  const undoRes = GL.restoreGoalSnapshot(iso, delRes.prevIndex, delRes.prevGoal, delRes.wasRemoved);
  assert.equal(undoRes.ok, true);
  assert.equal(undoRes.goals.length, 8);
  assert.equal(undoRes.goals[4].link.nodeId, 'lf_cuctri');
  assert.equal(undoRes.goals[4].text, 'Dạng 1: Cực trị chứa tham số m');

  // Remove on 3-slot date clears in-place and restores on Undo
  const iso3 = '2026-12-19';
  GL.setGoalLink(iso3, 1, {
    type: 'exam',
    subjectId: 'toan',
    examId: 'ex_standalone_1',
    nodeKind: 'exam',
    titleSnapshot: 'Đề thi thử Toán Sở lần 1'
  });
  const clrRes = GL.removeOrClearGoal(iso3, 1);
  assert.equal(clrRes.wasRemoved, false);
  assert.equal(clrRes.goals.length, 3);
  assert.equal(clrRes.goals[1].link, null);
  GL.restoreGoalSnapshot(iso3, clrRes.prevIndex, clrRes.prevGoal, clrRes.wasRemoved);
  assert.equal(GL.normalizeGoalsForDate(iso3)[1].link.examId, 'ex_standalone_1');
}

// 4. Candidate collection & Vietnamese search
{
  const all = GL.collectLinkCandidates({ subjectId: 'all', kind: 'all', query: '' });
  assert.ok(all.some(c => c.link.nodeId === 'lf_cuctri'));
  assert.ok(all.some(c => c.link.nodeId === 'set_1' && c.nodeKind === 'exam_set'));
  assert.ok(all.some(c => c.link.examId === 'ex_standalone_1' && c.isStandalone));
  // Mastery-linked exam is not duplicated as standalone
  assert.equal(all.filter(c => c.link.examId === 'ex_graded_1').length, 1);

  const searchDe = GL.collectLinkCandidates({ subjectId: 'all', kind: 'exam', query: 'Đề' });
  assert.ok(searchDe.length >= 4);

  const searchDaoHam = GL.collectLinkCandidates({ subjectId: 'toan', kind: 'topic', query: 'Đạo hàm' });
  assert.equal(searchDaoHam.length, 1);
  assert.equal(searchDaoHam[0].link.nodeId, 'tp_daoham');

  // Existing text on goal is preserved when linking
  const iso = '2026-12-20';
  const g = GL.normalizeGoalsForDate(iso);
  g[0].text = 'Tự ôn kỹ phần này';
  GL.setGoalLink(iso, 0, searchDaoHam[0].link);
  assert.equal(g[0].text, 'Tự ôn kỹ phần này');
}

// 5. Two-way Smart Sync: Exam graded & Mastery level=3 -> auto tick goal
{
  globalThis.state = createTestState();
  M.ensureState();
  const iso = '2026-12-21';
  GL.setGoalLink(iso, 0, {
    type: 'mastery_node',
    subjectId: 'hsg',
    nodeId: 'exn_2',
    examId: 'ex_pending_2',
    nodeKind: 'exam',
    titleSnapshot: 'Đề số 02'
  });
  GL.setGoalLink(iso, 1, {
    type: 'mastery_node',
    subjectId: 'hsg',
    nodeId: 'lf_cuctri',
    nodeKind: 'topic',
    titleSnapshot: 'Dạng 1: Cực trị chứa tham số m'
  });
  GL.setGoalLink(iso, 2, {
    type: 'exam',
    subjectId: 'toan',
    examId: 'ex_standalone_1',
    nodeKind: 'exam',
    titleSnapshot: 'Đề thi thử Toán Sở lần 1'
  });

  // Pending exam should NOT auto-tick
  let syncRes = GL.syncGoalsFromProgress();
  assert.equal(syncRes.count, 0);
  assert.equal(state.goals[iso][0].done, false);

  // Grade ex_pending_2 -> emits studyos:exam-saved -> goal 0 auto-ticks
  const ex2 = state.exams.find(e => e.id === 'ex_pending_2');
  ex2.pending = false;
  ex2.totalScore = 18.0;
  dispatchEvent(new CustomEvent('studyos:exam-saved', { detail: { exam: ex2 } }));
  assert.equal(state.goals[iso][0].done, true);

  // Grade standalone exam -> auto-ticks goal 2
  const exS = state.exams.find(e => e.id === 'ex_standalone_1');
  exS.pending = false;
  exS.totalScore = 9.0;
  dispatchEvent(new CustomEvent('studyos:exam-saved', { detail: { exam: exS } }));
  assert.equal(state.goals[iso][2].done, true);

  // Set topic level to 3 -> emits studyos:mastery-changed -> auto-ticks goal 1
  M.setNodeLevel('hsg', 'lf_cuctri', 3);
  assert.equal(state.goals[iso][1].done, true);
}

// 6. Reverse Smart Feedback Prompt (Goal checked -> suggest grade/pending or level 1/2/3)
{
  globalThis.state = createTestState();
  M.ensureState();
  const iso = '2026-12-22';

  // Link unattempted exam exn_3 and topic lf_cuctri
  GL.setGoalLink(iso, 0, {
    type: 'mastery_node',
    subjectId: 'hsg',
    nodeId: 'exn_3',
    nodeKind: 'exam',
    titleSnapshot: 'Đề số 03'
  });
  GL.setGoalLink(iso, 1, {
    type: 'mastery_node',
    subjectId: 'hsg',
    nodeId: 'lf_cuctri',
    nodeKind: 'topic',
    titleSnapshot: 'Dạng 1: Cực trị chứa tham số m'
  });

  // Before checking, no prompt
  assert.equal(GL.getSmartFeedbackPrompt(iso, 0), null);
  assert.equal(GL.getSmartFeedbackPrompt(iso, 1), null);

  // Toggle goal 0 done -> exam feedback prompt
  const t0 = GL.toggleGoalDone(iso, 0);
  assert.equal(t0.done, true);
  assert.ok(t0.feedback);
  assert.equal(t0.feedback.kind, 'exam');
  assert.deepEqual(t0.feedback.actions.map(a => a.key), ['grade_now', 'mark_pending']);

  // Mark pending via quick feedback
  const mpRes = GL.applyQuickFeedbackAction(iso, 0, 'mark_pending');
  assert.equal(mpRes.ok, true);
  assert.equal(state.exams.some(e => e.masteryRef?.nodeId === 'exn_3' && e.pending === true), true);
  assert.equal(GL.getSmartFeedbackPrompt(iso, 0), null);

  // Toggle goal 1 done -> topic feedback prompt
  const t1 = GL.toggleGoalDone(iso, 1);
  assert.equal(t1.done, true);
  assert.ok(t1.feedback);
  assert.equal(t1.feedback.kind, 'topic');
  assert.deepEqual(t1.feedback.actions.map(a => a.key), ['level_1', 'level_2', 'level_3']);

  // Apply level_3 -> upgrades node to level 3 / done and clears prompt
  const upRes = GL.applyQuickFeedbackAction(iso, 1, 'level_3');
  assert.equal(upRes.ok, true);
  const foundTopic = M.findNode('lf_cuctri', 'hsg');
  assert.equal(foundTopic.node.level, 3);
  assert.equal(foundTopic.node.status, 'done');
  assert.equal(GL.getSmartFeedbackPrompt(iso, 1), null);

  // Dismiss prompt on another topic goal
  GL.setGoalLink(iso, 2, {
    type: 'mastery_node',
    subjectId: 'toan',
    nodeId: 'tp_daoham',
    nodeKind: 'topic',
    titleSnapshot: 'Ứng dụng đạo hàm'
  });
  GL.toggleGoalDone(iso, 2);
  assert.ok(GL.getSmartFeedbackPrompt(iso, 2));
  GL.applyQuickFeedbackAction(iso, 2, 'dismiss');
  assert.equal(GL.getSmartFeedbackPrompt(iso, 2), null);
}

// 7. Deleted link target resolves gracefully
{
  const missing = GL.resolveGoalLinkState({
    type: 'mastery_node',
    subjectId: 'hsg',
    nodeId: 'non_existent_node',
    nodeKind: 'topic',
    titleSnapshot: 'Chuyên đề đã xóa'
  });
  assert.equal(missing.exists, false);
  assert.equal(missing.statusLabel, 'Đã xóa/gỡ');
  assert.equal(missing.badgeTone, 'muted');
  assert.equal(missing.isCompleted, false);
}

// 8. Compact calendar pill summary & HTML
{
  const emptySum = GL.getDateGoalsSummary('2026-12-30');
  assert.equal(emptySum.activeCount, 0);
  assert.equal(emptySum.allDone, false);
  const emptyHtml = GL.renderCalendarGoalCellHtml('2026-12-30');
  assert.ok(emptyHtml.includes('cal-goal-pill is-empty'));
  assert.ok(emptyHtml.includes('data-goal-open-day="2026-12-30"'));

  state.goals['2026-12-31'] = [
    { id: 'g1', text: 'Ôn Lý', done: false, link: null },
    { id: 'g2', text: 'Làm đề Hóa', done: true, link: { type: 'mastery_node', subjectId: 'hoa', nodeId: 'x', subjectColor: '#81c995' } },
    { id: 'g3', text: '', done: false, link: null }
  ];
  const mixSum = GL.getDateGoalsSummary('2026-12-31');
  assert.equal(mixSum.activeCount, 2);
  assert.equal(mixSum.doneCount, 1);
  assert.equal(mixSum.pendingCount, 1);
  assert.equal(mixSum.allDone, false);
  assert.deepEqual(mixSum.linkedColors, ['#81c995']);
  const mixHtml = GL.renderCalendarGoalCellHtml('2026-12-31');
  assert.ok(mixHtml.includes('cal-goal-pill is-active'));
  assert.ok(mixHtml.includes('1/2 mục tiêu'));

  state.goals['2026-12-31'][0].done = true;
  const doneSum = GL.getDateGoalsSummary('2026-12-31');
  assert.equal(doneSum.allDone, true);
  const doneHtml = GL.renderCalendarGoalCellHtml('2026-12-31');
  assert.ok(doneHtml.includes('cal-goal-pill is-all-done'));
  assert.ok(doneHtml.includes('Xong 2/2'));
}

console.log('✓ All Phase 1 Smart Daily Goals & Mastery Link unit tests passed!');

// ================= PHASE 2 TESTS: StudyOSJournal & Reminders =================
const memLocal = {};
globalThis.localStorage = {
  getItem: (k) => (k in memLocal ? memLocal[k] : null),
  setItem: (k, v) => { memLocal[k] = String(v); },
  removeItem: (k) => { delete memLocal[k]; }
};

const J = require('../journal-store.js');
const R = require('../reminders.js');

// 9. Journal defaults, storage isolation & settings validation
{
  J.reset({ hard: true });
  assert.equal(J.JOURNAL_KEY, 'studyos_journal_v1');
  const def = J.getSettings();
  assert.deepEqual(def, {
    reminderEnabled: true,
    reminderTime: '22:00',
    showOnCalendar: true,
    skipIfWritten: true
  });

  // Invalid time falls back to existing valid / default
  const s1 = J.updateSettings({ reminderTime: '99:99', showOnCalendar: false });
  assert.equal(s1.reminderTime, '22:00');
  assert.equal(s1.showOnCalendar, false);

  const s2 = J.updateSettings({ reminderTime: '21:45', showOnCalendar: true });
  assert.equal(s2.reminderTime, '21:45');
  assert.ok('studyos_journal_v1' in memLocal);
  assert.equal('studyos_2027_v1' in memLocal, false);
}

// 10. computeDaySummary aggregates goals, pomodoro sessionLogs, exams & tasks
{
  J.reset({ hard: true });
  globalThis.state = createTestState();
  state.goals['2026-12-16'] = [
    { id: 'g1', text: 'Làm đề 1', done: true, link: null },
    { id: 'g2', text: 'Ôn cực trị', done: false, link: { type: 'mastery_node', subjectId: 'hsg', nodeId: 'lf_cuctri', nodeKind: 'topic', titleSnapshot: 'Cực trị' } },
    { id: 'g3', text: '', done: false, link: null }
  ];
  state.pomodoro = {
    sessionLogs: [
      { id: 's1', isoDate: '2026-12-16', durationSec: 3600, distractions: 1 },
      { id: 's2', isoDate: '2026-12-16', durationSec: 2100, distractions: 2 },
      { id: 's3', isoDate: '2026-12-15', durationSec: 1800, distractions: 0 }
    ]
  };
  state.exams[0].date = '2026-12-16';
  state.exams[1].date = '2026-12-16';
  state.tasks = [
    { id: 't1', date: '2026-12-16', startMin: 1140, endMin: 1230, title: 'Học Toán', status: 'done' },
    { id: 't2', date: '2026-12-16', startMin: 1260, endMin: 1320, title: 'Ôn Lý', status: 'todo' },
    { id: 't3', date: '2026-12-16', startMin: 1320, endMin: 1350, title: 'Việc hủy', status: 'canceled' }
  ];

  const sum = J.computeDaySummary('2026-12-16');
  assert.equal(sum.goalsDone, 1);
  assert.equal(sum.goalsTotal, 2);
  assert.equal(sum.unfinishedGoalsCount, 1);
  assert.equal(sum.focusMinutes, 95);
  assert.equal(sum.focusSessions, 2);
  assert.equal(sum.distractions, 3);
  assert.equal(sum.examsCount, 2);
  assert.ok(sum.examsLabel.includes('17.5/20'));
  assert.ok(sum.examsLabel.includes('Chờ chấm'));
  assert.equal(sum.tasksDone, 1);
  assert.equal(sum.tasksTotal, 2);
}

// 11. Entry CRUD, isWritten, listEntries (Vietnamese search + mood filter)
{
  J.reset({ hard: true });
  assert.equal(J.isWritten('2026-12-16'), false);

  const emptySave = J.saveEntry('2026-12-16', { mood: 0, goodThings: '   ' });
  assert.equal(emptySave.ok, true);
  assert.equal(J.isWritten('2026-12-16'), false);

  J.saveEntry('2026-12-16', {
    mood: 4,
    goodThings: 'Giải trọn vẹn bài bất đẳng thức',
    improvements: 'Cẩn thận dấu khi đạo hàm',
    freeNote: 'Ngày mai luyện Đề số 03'
  });
  assert.equal(J.isWritten('2026-12-16'), true);

  J.saveEntry('2026-12-15', { mood: 5, goodThings: 'Hoàn thành full TKB' });
  J.saveEntry('2026-12-14', { mood: 2, freeNote: 'Hơi mệt vì thiếu ngủ' });

  const all = J.listEntries();
  assert.equal(all.length, 3);
  assert.equal(all[0].isoDate, '2026-12-16');
  assert.equal(all[2].isoDate, '2026-12-14');

  const mood4 = J.listEntries({ mood: 4 });
  assert.equal(mood4.length, 1);
  assert.equal(mood4[0].isoDate, '2026-12-16');

  // Accent-insensitive and accent-sensitive Vietnamese search
  assert.equal(J.listEntries({ query: 'bat dang thuc' }).length, 1);
  assert.equal(J.listEntries({ query: 'đạo hàm' }).length, 1);
  assert.equal(J.listEntries({ query: 'daoham' }).length, 0);
}

// 12. carryOverUnfinishedGoals: deduplication, empty-slot filling, max 8, undo snapshot
{
  globalThis.state = createTestState();
  const fromISO = '2026-12-16';
  const toISO = '2026-12-17';

  state.goals[fromISO] = [
    { id: 'f1', text: 'Đã xong không chuyển', done: true, link: null },
    { id: 'f2', text: 'Ôn cực trị', done: false, link: { type: 'mastery_node', subjectId: 'hsg', nodeId: 'lf_cuctri', nodeKind: 'topic', titleSnapshot: 'Cực trị' } },
    { id: 'f3', text: 'Làm đề Lý số 1', done: false, link: null },
    { id: 'f4', text: 'Trùng text đã có', done: false, link: null }
  ];
  state.goals[toISO] = [
    { id: 't1', text: '  trùng TEXT đã có ', done: false, link: null },
    { id: 't2', text: '', done: false, link: null },
    { id: 't3', text: 'Mục tiêu giữ nguyên', done: false, link: null }
  ];

  const res = J.carryOverUnfinishedGoals(fromISO, toISO);
  assert.equal(res.ok, true);
  assert.equal(res.movedCount, 2);
  assert.equal(res.skippedDuplicateCount, 1);
  assert.equal(res.prevTargetGoals.length, 3);
  assert.equal(state.goals[toISO].length, 4);
  assert.equal(state.goals[toISO][1].link.nodeId, 'lf_cuctri');
  assert.equal(state.goals[toISO][3].text, 'Làm đề Lý số 1');

  // Re-running carry-over does not duplicate f2 (by nodeId) or f3 (by text)
  const dupRes = J.carryOverUnfinishedGoals(fromISO, toISO);
  assert.equal(dupRes.movedCount, 0);
  assert.equal(dupRes.skippedDuplicateCount, 3);

  // Max 8 cap respected
  state.goals['2026-12-18'] = Array.from({ length: 7 }, (_, i) => ({ id: `x${i}`, text: `Goal ${i}`, done: false, link: null }));
  state.goals['2026-12-19'] = [
    { id: 'y1', text: 'New A', done: false, link: null },
    { id: 'y2', text: 'New B', done: false, link: null }
  ];
  const capRes = J.carryOverUnfinishedGoals('2026-12-19', '2026-12-18');
  assert.equal(capRes.movedCount, 1);
  assert.equal(capRes.skippedFullCount, 1);
  assert.equal(state.goals['2026-12-18'].length, 8);
}

// 13. getStats streak (today written vs yesterday continuation) & moodCounts30d
{
  J.reset({ hard: true });
  J.saveEntry('2026-12-13', { mood: 3, freeNote: 'A' });
  J.saveEntry('2026-12-14', { mood: 4, freeNote: 'B' });
  J.saveEntry('2026-12-15', { mood: 5, freeNote: 'C' });

  // Before writing on 2026-12-16, streak from 2026-12-15 is preserved = 3
  const stMidDay = J.getStats('2026-12-16');
  assert.equal(stMidDay.currentStreak, 3);
  assert.equal(stMidDay.bestStreak, 3);
  assert.equal(stMidDay.totalWritten, 3);

  // Writing on 2026-12-16 advances currentStreak to 4
  J.saveEntry('2026-12-16', { mood: 4, freeNote: 'D' });
  const stDone = J.getStats('2026-12-16');
  assert.equal(stDone.currentStreak, 4);
  assert.equal(stDone.bestStreak, 4);
  assert.equal(stDone.moodCounts30d[4], 2);
  assert.equal(stDone.moodCounts30d[5], 1);

  // Deleting 2026-12-15 breaks current streak to 1 while bestStreak stays 2
  J.deleteEntry('2026-12-15');
  const stBroken = J.getStats('2026-12-16');
  assert.equal(stBroken.currentStreak, 1);
  assert.equal(stBroken.bestStreak, 2);
  assert.equal(stBroken.totalWritten, 3);
}

// 14. mergeRemote (tombstones + updatedAt) & exportData / importData
{
  J.reset({ hard: true });
  const r1 = J.saveEntry('2026-12-16', { mood: 4, freeNote: 'Local entry' }).entry;
  const exported = J.exportData();
  assert.equal(exported.version, 1);
  assert.equal(exported.entries['2026-12-16'].freeNote, 'Local entry');

  J.deleteEntry('2026-12-16');
  assert.equal(J.getEntry('2026-12-16'), null);

  // Older remote entry cannot resurrect a deleted entry covered by tombstone
  const oldRemoteEvent = { ...r1, updatedAt: r1.updatedAt };
  const changedOld = J.mergeRemote({ items: [oldRemoteEvent] });
  assert.equal(changedOld, false);
  assert.equal(J.getEntry('2026-12-16'), null);

  // Newer remote entry & newer settings DO merge and fire kind: 'remote'
  emittedEvents.length = 0;
  const changedNew = J.mergeRemote({
    settings: { reminderTime: '21:30', skipIfWritten: false },
    settingsUpdatedAt: Date.now() + 5000,
    items: [{ isoDate: '2026-12-20', mood: 5, goodThings: 'Remote win', createdAt: 1000, updatedAt: Date.now() + 5000 }]
  });
  assert.equal(changedNew, true);
  assert.equal(J.getSettings().reminderTime, '21:30');
  assert.equal(J.getEntry('2026-12-20').goodThings, 'Remote win');
  assert.ok(emittedEvents.some(e => e.type === 'studyos:journal-changed' && e.detail?.kind === 'remote'));

  // Export -> Reset -> Import restores cleanly
  J.reset({ hard: true });
  assert.equal(J.listEntries().length, 0);
  const impRes = J.importData(exported);
  assert.equal(impRes.ok, true);
  assert.equal(J.getEntry('2026-12-16').freeNote, 'Local entry');
  assert.equal(J.importData('invalid-json').ok, false);
}

// 15. Reminders integration: journal 22:00 & skipIfWritten
{
  J.reset({ hard: true });
  globalThis.state = createTestState();
  state.settings.reminders = {
    enabled: true,
    defaultLeadMinutes: 15,
    soundEnabled: false,
    soundVolume: 65,
    schoolDefaultEnabled: false,
    notifyTasks: true,
    notifyFixedTkb: true
  };
  R._resetRuntimeForTests();

  const iso = '2026-12-16';
  let list = R.getScheduleRemindersForDate(iso);
  let jEv = list.find(e => e.kind === 'journal');
  assert.ok(jEv);
  assert.equal(jEv.startMin, 22 * 60);
  assert.equal(jEv.endMin, 22 * 60 + 30);
  assert.equal(jEv.firedKey, 'journal:2026-12-16:22:00');
  assert.equal(jEv.enabled, true);

  // Change reminderTime to 21:45
  J.updateSettings({ reminderTime: '21:45' });
  list = R.getScheduleRemindersForDate(iso);
  jEv = list.find(e => e.kind === 'journal');
  assert.equal(jEv.startMin, 21 * 60 + 45);
  assert.equal(jEv.firedKey, 'journal:2026-12-16:21:45');

  // Once written with skipIfWritten=true, journal reminder is omitted by default
  J.saveEntry(iso, { mood: 4, freeNote: 'Đã viết hôm nay' });
  list = R.getScheduleRemindersForDate(iso);
  assert.equal(list.some(e => e.kind === 'journal'), false);

  // With includeDisabled=true, it appears marked isWritten=true, enabled=false
  const fullList = R.getScheduleRemindersForDate(iso, { includeDisabled: true });
  const jDisabled = fullList.find(e => e.kind === 'journal');
  assert.ok(jDisabled);
  assert.equal(jDisabled.isWritten, true);
  assert.equal(jDisabled.enabled, false);

  // Disabling skipIfWritten keeps reminder active even when written
  J.updateSettings({ skipIfWritten: false });
  list = R.getScheduleRemindersForDate(iso);
  assert.equal(list.some(e => e.kind === 'journal' && e.enabled === true), true);
}

// 16. Journal floating banner & notification navigation (openJournalForDate + today fallback)
{
  let switchedTab = '';
  let openedJournalDate = '';
  globalThis.switchTab = (t) => { switchedTab = t; };
  delete globalThis.openJournalForDate;

  R.handleNotificationNavigation({ kind: 'journal', isoDate: '2026-12-16' });
  assert.equal(switchedTab, 'today');

  globalThis.openJournalForDate = (iso) => { openedJournalDate = iso; };
  R.handleNotificationNavigation({ kind: 'journal', isoDate: '2026-12-16' });
  assert.equal(openedJournalDate, '2026-12-16');

  // Lightweight DOM mock to verify floating banner buttons
  const makeEl = (tag) => {
    const handlers = {};
    return {
      tagName: tag,
      id: '',
      className: '',
      innerHTML: '',
      children: [],
      setAttribute() {},
      appendChild(c) { this.children.push(c); return c; },
      remove() {},
      addEventListener(ev, fn) { handlers[ev] = fn; },
      querySelector(sel) {
        if (sel === '[data-rem-journal-write]' && this.innerHTML.includes('data-rem-journal-write')) {
          return { addEventListener: (ev, fn) => { handlers.write = fn; } };
        }
        if (sel === '[data-rem-snooze-15]' && this.innerHTML.includes('data-rem-snooze-15')) {
          return { addEventListener: (ev, fn) => { handlers.snooze15 = fn; } };
        }
        return { addEventListener() {} };
      },
      _handlers: handlers
    };
  };
  const stackEl = makeEl('div');
  stackEl.id = 'reminder-banner-stack';
  globalThis.document = {
    body: makeEl('body'),
    getElementById: (id) => (id === 'reminder-banner-stack' ? stackEl : null),
    createElement: (tag) => makeEl(tag)
  };

  const banner = R.renderFloatingBanner({
    kind: 'journal',
    id: 'daily_journal',
    title: 'Viết Nhật ký cuối ngày',
    subject: 'other',
    isoDate: '2026-12-16',
    startMin: 1320,
    endMin: 1350,
    reminderTime: '22:00'
  }, 'Đã đến giờ tổng kết ngày & viết Nhật ký! · 22:00', false);

  assert.ok(banner);
  assert.ok(banner.className.includes('kind-journal'));
  assert.ok(banner.innerHTML.includes('📔 Nhắc viết Nhật ký ngày'));
  assert.ok(banner.innerHTML.includes('📔 Viết ngay'));
  assert.ok(banner.innerHTML.includes('⏰ +15p'));

  openedJournalDate = '';
  banner._handlers.write();
  assert.equal(openedJournalDate, '2026-12-16');

  delete globalThis.document;
  delete globalThis.openJournalForDate;
}

console.log('✓ All Phase 2 Daily Journal Store & Reminders unit tests passed!');

// ================= PHASE 2: MULTI-LINK GOALS (links[], MERGE / SPLIT, CAP 8) =================
{
  const isoLegacy = '2026-12-25';
  const legacyLink = {
    type: 'mastery_node',
    subjectId: 'hsg',
    nodeId: 'lf_cuctri',
    nodeKind: 'topic',
    titleSnapshot: 'Dạng 1: Cực trị chứa tham số m',
    subjectColor: '#f28b82'
  };
  const norm = GL.normalizeGoalsForDate(isoLegacy, [
    { text: 'Mục tiêu legacy', done: false, link: legacyLink }
  ]);
  assert.equal(norm[0].links.length, 1);
  assert.equal(norm[0].links[0].nodeId, 'lf_cuctri');
  assert.equal(norm[0].link.nodeId, 'lf_cuctri');

  // Merge deduplicates and respects MAX_LINKS_PER_GOAL = 10
  const isoMerge = '2026-12-26';
  GL.normalizeGoalsForDate(isoMerge);
  const manyLinks = [];
  for (let k = 1; k <= 12; k++) {
    manyLinks.push({
      type: 'mastery_node',
      subjectId: 'toan',
      nodeId: `nd_${k}`,
      nodeKind: 'topic',
      titleSnapshot: `Chuyên đề ${k}`,
      subjectColor: '#8ab4f8'
    });
  }
  // Include a duplicate of nd_1
  manyLinks.push({ ...manyLinks[0] });

  const mergeRes = GL.applyPickedLinksToGoals(isoMerge, 0, manyLinks, 'merge');
  assert.equal(mergeRes.ok, true);
  assert.equal(mergeRes.appliedCount, 10);
  assert.equal(mergeRes.skippedByCapCount, 2);
  assert.equal(mergeRes.goals[0].links.length, 10);
  assert.equal(mergeRes.goals[0].link.nodeId, 'nd_1');
  assert.ok(mergeRes.goals[0].text.includes('Ôn 10 mục'));

  // Remove single link by index preserves remaining links and updates link alias
  GL.removeGoalLinkAt(isoMerge, 0, 0);
  const afterRm = GL.normalizeGoalsForDate(isoMerge);
  assert.equal(afterRm[0].links.length, 9);
  assert.equal(afterRm[0].link.nodeId, 'nd_2');

  // removeOrClearGoal + restoreGoalSnapshot preserves full links[]
  const delMulti = GL.removeOrClearGoal(isoMerge, 0);
  assert.equal(delMulti.ok, true);
  assert.equal(delMulti.prevGoal.links.length, 9);
  assert.equal(delMulti.goals[0].links.length, 0);
  GL.restoreGoalSnapshot(isoMerge, delMulti.prevIndex, delMulti.prevGoal, delMulti.wasRemoved);
  const restoredMulti = GL.normalizeGoalsForDate(isoMerge);
  assert.equal(restoredMulti[0].links.length, 9);
  assert.equal(restoredMulti[0].link.nodeId, 'nd_2');

  // Split mode fills empty slots, creates new slots up to MAX_DAILY_GOALS = 8, and reports skippedByCapCount
  const isoSplit = '2026-12-27';
  const splitGoals = GL.normalizeGoalsForDate(isoSplit);
  // Pre-fill slot 1 so only slot 0 (target) and slot 2 are empty; 6 more slots can be created (total 8 -> 7 available)
  splitGoals[1].text = 'Việc cố định';
  const tenItems = manyLinks.slice(0, 10);
  const splitRes = GL.applyPickedLinksToGoals(isoSplit, 0, tenItems, 'split');
  assert.equal(splitRes.ok, true);
  assert.equal(splitRes.goals.length, 8);
  assert.equal(splitRes.appliedCount, 7);
  assert.equal(splitRes.skippedByCapCount, 3);
  assert.equal(splitRes.createdSlots, 5);
  assert.equal(splitRes.goals[0].link.nodeId, 'nd_1');
  assert.equal(splitRes.goals[1].text, 'Việc cố định');
  assert.equal(splitRes.goals[2].link.nodeId, 'nd_2');
  assert.equal(splitRes.goals[7].link.nodeId, 'nd_7');
}

console.log('✓ All Phase 2 Multi-Link Goals (links[], merge/split, cap 8) unit tests passed!');

// ================= PHASE 2 (USM): 4-LEVEL TREE GOAL PICKER =================
{
  globalThis.state = createTestState();
  // Add a 4-level deep branch (depth 0 -> 1 -> 2 -> 3) in hsg
  const hsgTopics = state.mastery[0].topics;
  hsgTopics.push({
    id: 'lv0_hh',
    name: 'Hình học không gian',
    level: 0,
    status: 'todo',
    subtopics: [
      {
        id: 'lv1_chop',
        name: 'Hình chóp & Góc',
        level: 0,
        status: 'todo',
        subtopics: [
          {
            id: 'lv2_kc',
            name: 'Khoảng cách',
            level: 0,
            status: 'todo',
            subtopics: [
              { id: 'lv3_cheo', name: 'Hai đường chéo nhau', level: 1, status: 'in_progress', subtopics: [] }
            ]
          }
        ]
      }
    ]
  });
  M.ensureState();

  const treeAll = GL.buildPickerTreeBySubject({ subjectId: 'all' });
  assert.equal(treeAll.length, 2); // hsg, toan
  const hsgGrp = treeAll.find(g => g.subjectId === 'hsg');
  assert.ok(hsgGrp);
  const toanGrp = treeAll.find(g => g.subjectId === 'toan');
  assert.ok(toanGrp && toanGrp.standaloneGroup && toanGrp.standaloneGroup.children.length === 1);
  // Mastery-linked exams are NOT duplicated in standalone
  assert.equal(hsgGrp.standaloneGroup, null);

  // Initial smart expansion: only subject headers open -> big set_1 & lv0_hh start collapsed
  const exp = new Set(treeAll.map(g => g.key));
  const flatInit = GL.flattenVisibleTreeNodes(treeAll, exp, { subjectId: 'all', query: '' });
  assert.equal(flatInit.candidates.some(c => c.link.nodeId === 'set_1'), true);
  assert.equal(flatInit.candidates.some(c => c.link.nodeId === 'exn_1'), false);
  assert.equal(flatInit.candidates.some(c => c.link.nodeId === 'lv3_cheo'), false);
  assert.equal(flatInit.candidates.some(c => c.link.examId === 'ex_standalone_1'), false); // standalone group collapsed

  // Auto-expand ancestors for pre-selected deep leaf (lv3_cheo)
  GL.expandAncestorsForLinks(treeAll, [
    { type: 'mastery_node', subjectId: 'hsg', nodeId: 'lv3_cheo', nodeKind: 'topic' }
  ], exp);
  const flatWithSel = GL.flattenVisibleTreeNodes(treeAll, exp, { subjectId: 'all', query: '' });
  assert.equal(flatWithSel.candidates.some(c => c.link.nodeId === 'lv1_chop'), true);
  assert.equal(flatWithSel.candidates.some(c => c.link.nodeId === 'lv2_kc'), true);
  assert.equal(flatWithSel.candidates.some(c => c.link.nodeId === 'lv3_cheo'), true);
  const lv3Row = flatWithSel.rows.find(r => r.rowType === 'node' && r.node.link.nodeId === 'lv3_cheo');
  assert.equal(lv3Row.depth, 3);

  // Search auto-expands ancestors WITHOUT mutating expanded set
  const collapsedExp = new Set();
  const flatSearch = GL.flattenVisibleTreeNodes(treeAll, collapsedExp, { subjectId: 'all', query: 'Đề số 02' });
  assert.equal(collapsedExp.size, 0);
  const foundEx2 = flatSearch.rows.find(r => r.rowType === 'node' && r.node.link.nodeId === 'exn_2');
  assert.ok(foundEx2 && foundEx2.selfMatch === true);
  const setAncestor = flatSearch.rows.find(r => r.rowType === 'node' && r.node.link.nodeId === 'set_1');
  assert.ok(setAncestor && setAncestor.isAncestorOnly === true && setAncestor.isExpanded === true);
  // Candidates list aligns with visible pickIdx order
  assert.equal(flatSearch.candidates[foundEx2.pickIdx].link.nodeId, 'exn_2');
  // Unrelated branch hidden
  assert.equal(flatSearch.candidates.some(c => c.link.nodeId === 'lv0_hh'), false);

  // Single-subject view omits subject group header rows
  const treeHsg = GL.buildPickerTreeBySubject({ subjectId: 'hsg' });
  const flatSingle = GL.flattenVisibleTreeNodes(treeHsg, new Set(['node:hsg:set_1']), { subjectId: 'hsg', query: '' });
  assert.equal(flatSingle.rows.some(r => r.rowType === 'group'), false);
  assert.equal(flatSingle.candidates.some(c => c.link.nodeId === 'exn_1'), true);
  assert.equal(flatSingle.candidates.some(c => c.link.nodeId === 'exn_3'), true);

  // pending_weak filter excludes completed leaves (exn_1 graded & lf_tieptuyen level=3 done)
  const flatWeak = GL.flattenVisibleTreeNodes(treeAll, new Set(), {
    subjectId: 'hsg',
    query: '',
    statusFilter: 'pending_weak'
  });
  const weakExp = new Set(['node:hsg:set_1', 'node:hsg:tp_giai_tich']);
  const flatWeakOpen = GL.flattenVisibleTreeNodes(treeAll, weakExp, {
    subjectId: 'hsg',
    query: '',
    statusFilter: 'pending_weak'
  });
  assert.equal(flatWeakOpen.candidates.some(c => c.link.nodeId === 'exn_1'), false);
  assert.equal(flatWeakOpen.candidates.some(c => c.link.nodeId === 'exn_2'), true);
  assert.equal(flatWeakOpen.candidates.some(c => c.link.nodeId === 'exn_3'), true);
  assert.equal(flatWeakOpen.candidates.some(c => c.link.nodeId === 'lf_cuctri'), true);
  assert.equal(flatWeakOpen.candidates.some(c => c.link.nodeId === 'lf_tieptuyen'), false);
  assert.ok(flatWeak.rows.length > 0);
}

console.log('✓ All Phase 2 (USM) 4-Level Tree Goal Picker unit tests passed!');
