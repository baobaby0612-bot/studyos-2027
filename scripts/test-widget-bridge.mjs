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
  assert.equal(def.weekLayoutMode, 'list_columns');
  assert.equal(def.weekTheme, 'dark_pastel');
  assert.equal(def.compactSchoolPeriods, true);
  assert.equal(def.showFilterChips, true);

  const updated = bridge.saveWidgetStudioSettings(
    {
      showSchoolTkb: false,
      dashboardModules: ['goals', 'journal', 'invalid_mod'],
      previewType: 'goals',
      previewSize: 'small',
      weekLayoutMode: 'session_grid',
      weekTheme: 'forest_dark',
      compactSchoolPeriods: false,
      showFilterChips: false
    },
    { state: mockState, skipSave: true }
  );
  assert.equal(updated.showSchoolTkb, false);
  assert.deepEqual(updated.dashboardModules, ['goals', 'journal']);
  assert.equal(updated.previewType, 'goals');
  assert.equal(updated.previewSize, 'small');
  assert.equal(updated.weekLayoutMode, 'session_grid');
  assert.equal(updated.weekTheme, 'forest_dark');
  assert.equal(updated.compactSchoolPeriods, false);
  assert.equal(updated.showFilterChips, false);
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

// 5. Test schoolDayTasks "${isoDate}_${periodId}" schema + legacy fallback
{
  const mockState = {
    settings: {},
    schoolDayTasks: {
      '2026-12-16_s3': [
        { id: 'st_1', tag: 'BTVN', text: 'Làm đề số 04 câu 1-5', done: false },
        { id: 'st_2', tag: 'Kiểm tra', text: 'KT 15p Đại số', done: true }
      ],
      '2026-12-17': [
        { title: 'Legacy task', done: false, period: 's1' }
      ],
      '2026-12-01_s1': [
        { id: 'st_old', tag: 'BTVN', text: 'Ngoài cửa sổ ngày', done: false }
      ]
    }
  };
  const snap = bridge.buildWidgetSnapshot(new Date(2026, 11, 16, 10, 0, 0), {
    state: mockState,
    schoolPeriods: [{ id: 's3', label: 'Sáng Tiết 3', startMin: 540, endMin: 585, session: 'Sáng' }]
  });
  assert.ok(Array.isArray(snap.schoolDayTasks['2026-12-16_s3']));
  assert.equal(snap.schoolDayTasks['2026-12-16_s3'].length, 2);
  assert.equal(snap.schoolDayTasks['2026-12-16_s3'][0].id, 'st_1');
  assert.equal(snap.schoolDayTasks['2026-12-16_s3'][0].tag, 'BTVN');
  assert.equal(snap.schoolDayTasks['2026-12-16_s3'][0].text, 'Làm đề số 04 câu 1-5');
  assert.equal(snap.schoolDayTasks['2026-12-16_s3'][0].period, 's3');
  assert.equal(snap.schoolDayTasks['2026-12-16_s3'][1].done, true);
  assert.ok(Array.isArray(snap.schoolDayTasks['2026-12-17']));
  assert.equal(snap.schoolDayTasks['2026-12-01_s1'], undefined);
  console.log('✓ 5. schoolDayTasks "${isoDate}_${periodId}" + legacy fallback passed');
}

// 6. Test applyIncomingWidgetActions for upsert_task, toggle_task_status, delete_task & school_day_task actions
{
  const mockState = {
    settings: { appliedWidgetActionIds: [] },
    tasks: [
      {
        id: 't_web_1',
        title: 'Ôn Hình Oxyz',
        date: '2026-12-16',
        startMin: 1140,
        endMin: 1230,
        subject: 'toan',
        status: 'todo',
        notes: 'Cũ',
        lessonLinks: [{ title: 'Video 1', url: 'https://example.com' }],
        attachments: [{ name: 'de.png', dataUrl: 'data:image/png;base64,AAAA' }],
        masteryExamRef: { subjectId: 'toan', nodeId: 'n1' },
        focusedSeconds: 1800
      }
    ],
    schoolDayTasks: {}
  };

  const res = bridge.applyIncomingWidgetActions(
    {
      actions: [
        {
          id: 'wa_upsert_existing',
          type: 'upsert_task',
          task: {
            id: 't_web_1',
            title: 'Ôn Hình Oxyz (đã sửa từ Android)',
            startMin: 1170,
            endMin: 1260,
            status: 'in_progress'
          }
        },
        {
          id: 'wa_upsert_new',
          type: 'upsert_task',
          task: {
            id: 't_and_2',
            title: 'Luyện đề HSG 06',
            date: '2026-12-17',
            startMin: 840,
            endMin: 960,
            subject: 'hsg',
            status: 'todo'
          }
        },
        {
          id: 'wa_toggle_task',
          type: 'toggle_task_status',
          taskId: 't_and_2',
          status: 'done'
        },
        {
          id: 'wa_sdt_add',
          type: 'add_school_day_task',
          slotKey: '2026-12-16_s3',
          item: { id: 'sdt_1', tag: 'BTVN', text: 'Làm bài 1-4 SGK', done: false }
        },
        {
          id: 'wa_sdt_tog',
          type: 'toggle_school_day_task',
          slotKey: '2026-12-16_s3',
          itemId: 'sdt_1',
          done: true
        }
      ]
    },
    { state: mockState, skipSave: true, skipRender: true }
  );

  assert.equal(res.appliedCount, 5);
  const webTask = mockState.tasks.find((t) => t.id === 't_web_1');
  assert.equal(webTask.title, 'Ôn Hình Oxyz (đã sửa từ Android)');
  assert.equal(webTask.startMin, 1170);
  assert.equal(webTask.status, 'in_progress');
  // Preserve Web-only rich fields
  assert.equal(webTask.lessonLinks.length, 1);
  assert.equal(webTask.attachments[0].dataUrl, 'data:image/png;base64,AAAA');
  assert.equal(webTask.masteryExamRef.nodeId, 'n1');
  assert.equal(webTask.focusedSeconds, 1800);

  const andTask = mockState.tasks.find((t) => t.id === 't_and_2');
  assert.equal(andTask.status, 'done');
  assert.equal(mockState.schoolDayTasks['2026-12-16_s3'][0].done, true);

  // Delete task + delete school day task
  const resDel = bridge.applyIncomingWidgetActions(
    {
      actions: [
        { id: 'wa_del_task', type: 'delete_task', taskId: 't_and_2' },
        { id: 'wa_sdt_del', type: 'delete_school_day_task', slotKey: '2026-12-16_s3', itemId: 'sdt_1' }
      ]
    },
    { state: mockState, skipSave: true, skipRender: true }
  );
  assert.equal(resDel.appliedCount, 2);
  assert.equal(mockState.tasks.length, 1);
  assert.equal(mockState.schoolDayTasks['2026-12-16_s3'], undefined);
  console.log('✓ 6. Task & schoolDayTask incoming widget actions passed');
}

console.log('=== ALL widget-bridge.js TESTS PASSED ===');
