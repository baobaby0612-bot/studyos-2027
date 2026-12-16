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
