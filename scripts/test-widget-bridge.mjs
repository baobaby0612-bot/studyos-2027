import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const bridge = require('../widget-bridge.js');

console.log('=== Testing widget-bridge.js ===');

// 1. Test normalizeWidgetStudioSettings & saveWidgetStudioSettings
{
  const mockState = { settings: {} };
  const def = bridge.getWidgetStudioSettings({ state: mockState });
  assert.equal(def.showSchoolTkb, true);
  assert.equal(def.showFixedTkb, true);
  assert.equal(def.showTasks, true);
  assert.deepEqual(def.dashboardModules, ['countdown', 'goals', 'schedule', 'journal']);
  assert.equal(def.previewType, 'dashboard');
  assert.equal(def.previewSize, 'large');

  const updated = bridge.saveWidgetStudioSettings(
    { showSchoolTkb: false, dashboardModules: ['goals', 'journal', 'invalid_mod'], previewType: 'goals', previewSize: 'small' },
    { state: mockState, skipSave: true }
  );
  assert.equal(updated.showSchoolTkb, false);
  assert.deepEqual(updated.dashboardModules, ['goals', 'journal']);
  assert.equal(updated.previewType, 'goals');
  assert.equal(updated.previewSize, 'small');
  console.log('✓ 1. Widget Studio settings normalization & save passed');
}

// 2. Test buildWidgetSnapshot strips dataUrl & stays < 100 KB even with 500 KB attachments
{
  const bigBase64 = 'data:image/png;base64,' + 'A'.repeat(250 * 1024);
  const mockState = {
    settings: {
      thptDate: '2027-06-11',
      reminders: { enabled: true, defaultLeadMinutes: 15, schoolDefaultEnabled: false, notifyTasks: true, notifyFixedTkb: true }
    },
    goals: {
      '2026-12-16': [
        { id: 'g1', text: 'Làm đề HSG 05', done: false, link: { subjectId: 'hsg', subjectColor: '#9f85f7', titleSnapshot: 'Đề 05' } },
        { id: 'g2', text: 'Ôn Lý chương 2', done: true, link: null }
      ]
    },
    fixedTkb: [
      { id: 'f1', dayOfWeek: 3, startMin: 1140, endMin: 1260, title: 'Toán HSG', subject: 'hsg', reminder: { enabled: true, leadMinutes: 10 } }
    ],
    schoolSchedule: {
      '3_1': { name: 'Toán', kind: 'main', reminder: { enabled: false } }
    },
    schoolDayTasks: {
      '2026-12-16': [{ title: 'Kiểm tra 15p', done: false, period: 1 }]
    },
    tasks: [
      {
        id: 't1',
        title: 'Giải bài tập Hình học',
        date: '2026-12-16',
        startMin: 900,
        endMin: 1020,
        subject: 'hsg',
        status: 'todo',
        notes: 'Ghi chú rất dài... ' + 'X'.repeat(50000),
        attachments: [
          { name: 'img1.png', dataUrl: bigBase64 },
          { name: 'img2.png', dataUrl: bigBase64 }
        ]
      },
      {
        id: 't_old',
        title: 'Task quá cũ ngoài cửa sổ 14 ngày',
        date: '2026-11-01',
        startMin: 480,
        endMin: 540,
        subject: 'math',
        status: 'done'
      }
    ]
  };

  const mockJournalStore = {
    getSettings: () => ({ reminderEnabled: true, reminderTime: '22:00', skipIfWritten: true }),
    getStats: () => ({ currentStreak: 7 }),
    isWritten: (iso) => iso === '2026-12-15' || iso === '2026-12-16'
  };

  const mockPeriods = [{ id: 1, label: 'Tiết 1', startMin: 435, endMin: 480, session: 'morning' }];

  const snap = bridge.buildWidgetSnapshot(new Date(2026, 11, 16, 10, 0, 0), {
    state: mockState,
    journalStore: mockJournalStore,
    schoolPeriods: mockPeriods
  });

  const json = JSON.stringify(snap);
  const bytes = bridge.utf8ByteLength(json);

  assert.equal(snap.schemaVersion, 1);
  assert.ok(bytes < bridge.MAX_SNAPSHOT_BYTES, `Snapshot bytes ${bytes} must be < ${bridge.MAX_SNAPSHOT_BYTES}`);
  assert.ok(!json.includes('data:image'), 'Snapshot must NOT contain data:image');
  assert.ok(!json.includes('dataUrl'), 'Snapshot must NOT contain dataUrl');
  assert.ok(!json.includes('attachments'), 'Snapshot must NOT contain attachments');
  assert.equal(snap.tasks.length, 1);
  assert.equal(snap.tasks[0].id, 't1');
  assert.equal(Object.keys(snap.goalsByDate).length, 7);
  assert.equal(snap.goalsByDate['2026-12-16'][0].linkLabel, 'Đề 05');
  assert.equal(snap.journal.streak, 7);
  assert.deepEqual(snap.journal.writtenDates, ['2026-12-15', '2026-12-16']);
  console.log(`✓ 2. buildWidgetSnapshot passed (${bytes} bytes, no dataUrl, 7-day goals, 14-day tasks)`);
}

// 3. Test applyIncomingWidgetActions idempotency (goalId & goalIndex)
{
  const mockState = {
    settings: {},
    goals: {
      '2026-12-16': [
        { id: 'goal_a', text: 'Mục tiêu A', done: false, link: null },
        { id: 'goal_b', text: 'Mục tiêu B', done: false, link: null },
        { id: 'goal_c', text: 'Mục tiêu C', done: true, link: null }
      ]
    }
  };

  const actionsDoc = {
    actions: [
      { id: 'wa_1', type: 'toggle_goal', isoDate: '2026-12-16', goalId: 'goal_a', goalIndex: 0, done: true, createdAt: 1000 },
      { id: 'wa_2', type: 'toggle_goal', isoDate: '2026-12-16', goalId: 'missing_id', goalIndex: 1, done: true, createdAt: 1001 }
    ]
  };

  const res1 = bridge.applyIncomingWidgetActions(actionsDoc, { state: mockState, skipSave: true, skipRender: true });
  assert.equal(res1.appliedCount, 2);
  assert.equal(mockState.goals['2026-12-16'][0].done, true);
  assert.equal(mockState.goals['2026-12-16'][1].done, true);

  // Flip manually back to false, then replay same actionsDoc -> must be ignored (idempotent)
  mockState.goals['2026-12-16'][0].done = false;
  const res2 = bridge.applyIncomingWidgetActions(actionsDoc, { state: mockState, skipSave: true, skipRender: true });
  assert.equal(res2.appliedCount, 0);
  assert.equal(mockState.goals['2026-12-16'][0].done, false);
  console.log('✓ 3. applyIncomingWidgetActions idempotency (goalId & goalIndex) passed');
}

// 4. Test appliedWidgetActionIds cap at 100
{
  const mockState = {
    settings: { appliedWidgetActionIds: [] },
    goals: {
      '2026-12-16': [{ id: 'g0', text: 'Test', done: false, link: null }]
    }
  };

  const manyActions = [];
  for (let i = 1; i <= 125; i++) {
    manyActions.push({
      id: `wa_cap_${i}`,
      type: 'toggle_goal',
      isoDate: '2026-12-16',
      goalId: 'g0',
      goalIndex: 0,
      done: i % 2 === 1,
      createdAt: 2000 + i
    });
  }

  const res = bridge.applyIncomingWidgetActions({ actions: manyActions }, { state: mockState, skipSave: true, skipRender: true });
  assert.equal(res.appliedCount, 125);
  assert.equal(mockState.settings.appliedWidgetActionIds.length, 100);
  assert.equal(mockState.settings.appliedWidgetActionIds[0], 'wa_cap_26');
  assert.equal(mockState.settings.appliedWidgetActionIds[99], 'wa_cap_125');
  console.log('✓ 4. appliedWidgetActionIds max 100 cap passed');
}

console.log('=== ALL widget-bridge.js TESTS PASSED ===');
