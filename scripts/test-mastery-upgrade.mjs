import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);

// Mock minimal browser globals before requiring mastery-store.js
let saveCount = 0;
const emittedEvents = [];

globalThis.window = globalThis;
globalThis.CustomEvent = class CustomEvent {
  constructor(type, init = {}) {
    this.type = type;
    this.detail = init.detail || null;
  }
};
globalThis.addEventListener = () => {};
globalThis.dispatchEvent = (evt) => {
  emittedEvents.push(evt);
  return true;
};
globalThis.saveState = () => {
  saveCount++;
};
globalThis.refreshCategorySelects = () => {};
globalThis.uid = (() => {
  let seq = 1;
  return () => 'u_' + (seq++);
})();
globalThis.SUBJECTS = {
  hsg: { name: 'HSG Toán', maxScore: 20, defaultTime: 120 },
  toan: { name: 'Toán TN', maxScore: 10, defaultTime: 90 }
};

function createTestState() {
  return {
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
        masteryRef: { subjectId: 'hsg', nodeId: 'exn_1', setNodeId: 'set_1' }
      },
      {
        id: 'ex_pending_2',
        subject: 'hsg',
        name: 'Bộ 10 đề Sở — Đề số 02',
        categoryId: 'cat_set_1',
        totalScore: null,
        maxScore: 20,
        pending: true,
        masteryRef: { subjectId: 'hsg', nodeId: 'exn_2', setNodeId: 'set_1' }
      }
    ],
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
            priority: 'none',
            dueDate: '',
            subtopics: [
              {
                id: 'ch_1',
                name: 'Chương 1: Khảo sát hàm số',
                level: 0,
                status: 'todo',
                subtopics: [
                  { id: 'lf_cuctri', name: 'Dạng 1: Cực trị chứa tham số m', level: 1, status: 'in_progress', dueDate: '', priority: 'high', subtopics: [] },
                  { id: 'lf_tieptuyen', name: 'Dạng 2: Tiếp tuyến đồ thị', level: 3, status: 'done', dueDate: '', priority: 'none', subtopics: [] }
                ]
              },
              {
                id: 'lf_tichphan',
                name: 'Tích phân hàm ẩn',
                level: 2,
                status: 'in_progress',
                subtopics: []
              }
            ]
          },
          {
            id: 'tp_leaf_root',
            name: 'Phương trình hàm cơ bản',
            level: 0,
            status: 'todo',
            subtopics: []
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
          },
          {
            id: 'set_2',
            name: 'Bộ đề Dự phòng',
            nodeKind: 'exam_set',
            subtopics: []
          }
        ]
      }
    ]
  };
}

globalThis.state = createTestState();
const M = require('../mastery-store.js');

let pass = 0;
let fail = 0;

function test(name, fn) {
  globalThis.state = createTestState();
  saveCount = 0;
  emittedEvents.length = 0;
  M.ensureState();
  try {
    fn();
    pass++;
    console.log('  ✓ ' + name);
  } catch (err) {
    fail++;
    console.error('  ✗ ' + name + '\n    ' + err.stack);
  }
}

console.log('Running StudyOSMastery Phase 2 Upgrade Tests...');

test('getHeatmapGroups gom đúng mục lá theo Chương/Sách cấp 1 và kèm pathText', () => {
  const hsg = M.getSubject('hsg');
  const groups = M.getHeatmapGroups(hsg, {});
  assert.equal(groups.length, 4);

  const g1 = groups.find(g => g.id === 'tp_giai_tich');
  assert.ok(g1);
  assert.equal(g1.cells.length, 3);
  const cuctriCell = g1.cells.find(c => c.id === 'lf_cuctri');
  assert.equal(cuctriCell.pathText, 'Chương 1: Khảo sát hàm số');
  assert.equal(cuctriCell.fullPathText, 'Giải tích & Ứng dụng đạo hàm › Chương 1: Khảo sát hàm số › Dạng 1: Cực trị chứa tham số m');

  const tpCell = g1.cells.find(c => c.id === 'lf_tichphan');
  assert.equal(tpCell.pathText, '');

  const gRootLeaf = groups.find(g => g.id === 'tp_leaf_root');
  assert.equal(gRootLeaf.cells.length, 1);
  assert.equal(gRootLeaf.cells[0].id, 'tp_leaf_root');

  const gEmptySet = groups.find(g => g.id === 'set_2');
  assert.ok(gEmptySet, 'Nhóm rỗng vẫn hiện khi không bật bộ lọc');
  assert.equal(gEmptySet.cells.length, 0);
});

test('getHeatmapGroups lọc chuẩn kind, level và tìm kiếm tiếng Việt có/không dấu', () => {
  const hsg = M.getSubject('hsg');

  const topicOnly = M.getHeatmapGroups(hsg, { kind: 'topic' });
  assert.equal(topicOnly.some(g => g.id === 'set_1' || g.id === 'set_2'), false);
  assert.equal(topicOnly.find(g => g.id === 'tp_giai_tich').cells.length, 3);

  const examOnly = M.getHeatmapGroups(hsg, { kind: 'exam' });
  assert.equal(examOnly.length, 1);
  assert.equal(examOnly[0].id, 'set_1');
  assert.equal(examOnly[0].cells.length, 3);

  const weakOnly = M.getHeatmapGroups(hsg, { level: '1' });
  assert.equal(weakOnly.length, 1);
  assert.deepEqual(weakOnly[0].cells.map(c => c.id), ['lf_cuctri']);

  const qDiacritics = M.getHeatmapGroups(hsg, { query: 'Cực trị' });
  assert.equal(qDiacritics.length, 1);
  assert.deepEqual(qDiacritics[0].cells.map(c => c.id), ['lf_cuctri']);

  const qFolded = M.getHeatmapGroups(hsg, { query: 'dao ham' });
  assert.equal(qFolded.length, 1);
  assert.equal(qFolded[0].cells.length, 3);

  const qExam = M.getHeatmapGroups(hsg, { query: 'Đề số 02' });
  assert.equal(qExam.length, 1);
  assert.deepEqual(qExam[0].cells.map(c => c.id), ['exn_2']);
});

test('bulkUpdateNodes đổi level đồng bộ status, bảo vệ đề đã chấm điểm và gắn hạn/ưu tiên', () => {
  const res = M.bulkUpdateNodes('hsg', ['lf_cuctri', 'tp_leaf_root', 'exn_1', 'exn_3'], {
    level: 3,
    dueDate: '2027-01-15',
    priority: 'high'
  });

  assert.equal(res.ok, true);
  assert.equal(res.updatedCount, 4); // exn_1 vẫn cập nhật dueDate & priority
  assert.equal(M.findNode('lf_cuctri', 'hsg').node.level, 3);
  assert.equal(M.findNode('lf_cuctri', 'hsg').node.status, 'done');
  assert.equal(M.findNode('tp_leaf_root', 'hsg').node.level, 3);
  assert.equal(M.findNode('tp_leaf_root', 'hsg').node.status, 'done');
  assert.equal(M.findNode('exn_3', 'hsg').node.level, 3);
  assert.equal(M.findNode('exn_3', 'hsg').node.dueDate, '2027-01-15');
  assert.equal(M.findNode('exn_1', 'hsg').node.dueDate, '2027-01-15');
  assert.ok(saveCount >= 1);
  assert.ok(emittedEvents.some(e => e.type === 'studyos:mastery-changed'));

  // Riêng patch chỉ đổi level trên đề đã chấm điểm sẽ bỏ qua và báo skippedCount
  const resLocked = M.bulkUpdateNodes('hsg', ['exn_1'], { level: 1 });
  assert.equal(resLocked.ok, true);
  assert.equal(resLocked.updatedCount, 0);
  assert.equal(resLocked.skippedCount, 1);
  assert.equal(M.findNode('exn_1', 'hsg').node.level, 3);

  // Đổi về level 0 hoặc 1 đồng bộ lại status tương ứng
  M.bulkUpdateNodes('hsg', ['lf_cuctri', 'tp_leaf_root'], { level: 0 });
  assert.equal(M.findNode('lf_cuctri', 'hsg').node.status, 'todo');
  M.bulkUpdateNodes('hsg', ['lf_cuctri'], { level: 1 });
  assert.equal(M.findNode('lf_cuctri', 'hsg').node.status, 'in_progress');
});

test('bulkMoveNodes lọc bỏ con cháu khi cha đã được chọn và cập nhật masteryRef.setNodeId', () => {
  // Chọn cả ch_1 (cha) và lf_cuctri (con bên trong ch_1) -> chỉ di chuyển ch_1 nguyên vẹn sang gốc
  const resMoveRoot = M.bulkMoveNodes('hsg', ['ch_1', 'lf_cuctri', 'tp_leaf_root'], null);
  assert.equal(resMoveRoot.ok, true);
  assert.equal(resMoveRoot.movedCount, 1); // tp_leaf_root đã ở gốc rồi, ch_1 được đưa lên gốc
  assert.equal(resMoveRoot.skippedCount, 0);

  const chMoved = M.findNode('ch_1', 'hsg');
  assert.equal(chMoved.depth, 1);
  assert.equal(chMoved.node.subtopics.length, 2);
  assert.equal(M.findNode('lf_cuctri', 'hsg').depth, 2);

  // Di chuyển đề exn_1 từ set_1 sang set_2 -> cập nhật masteryRef.setNodeId của ex_graded_1
  const resMoveSet = M.bulkMoveNodes('hsg', ['exn_1'], 'set_2');
  assert.equal(resMoveSet.ok, true);
  assert.equal(resMoveSet.movedCount, 1);
  const linkedEx = globalThis.state.exams.find(e => e.id === 'ex_graded_1');
  assert.equal(linkedEx.masteryRef.setNodeId, 'set_2');
});

test('bulkMoveNodes tuân thủ MAX_DEPTH = 4 và từ chối đích exam / chính nó', () => {
  // Tạo thêm cấu trúc sâu 3 tầng trong tp_leaf_root -> sub_a -> sub_b (height = 3)
  const r1 = M.addNode('hsg', 'tp_leaf_root', { id: 'sub_a', name: 'Nhánh A' });
  assert.equal(r1.ok, true);
  const r2 = M.addNode('hsg', 'sub_a', { id: 'sub_b', name: 'Nhánh B' });
  assert.equal(r2.ok, true);
  assert.equal(M.getSubtreeHeight(M.findNode('tp_leaf_root', 'hsg').node), 3);

  // ch_1 đang ở depth = 2 -> chèn tp_leaf_root (height 3) vào ch_1 sẽ thành depth 2+3=5 > 4 -> bị skip!
  // Đồng thời exn_3 (height 1) hợp lệ -> được chuyển vào ch_1 (depth 3 <= 4)
  const resDepth = M.bulkMoveNodes('hsg', ['tp_leaf_root', 'exn_3'], 'ch_1');
  assert.equal(resDepth.ok, true);
  assert.equal(resDepth.movedCount, 1);
  assert.equal(resDepth.skippedCount, 1);
  assert.equal(M.findNode('tp_leaf_root', 'hsg').depth, 1);
  assert.equal(M.findNode('exn_3', 'hsg').depth, 3);

  // Từ chối thả vào exam
  const resExamDst = M.bulkMoveNodes('hsg', ['tp_leaf_root'], 'exn_1');
  assert.equal(resExamDst.ok, false);
  assert.equal(resExamDst.reason, 'INVALID_TARGET_KIND');

  // Từ chối thả vào chính mình / con cháu
  const resSelf = M.bulkMoveNodes('hsg', ['tp_giai_tich'], 'ch_1');
  assert.equal(resSelf.ok, false);
  assert.equal(resSelf.reason, 'CONTAINS_SELF');
});

test('restoreSubjectSnapshot khôi phục nguyên trạng sau bulkUpdateNodes & bulkMoveNodes (kể cả masteryRef)', () => {
  const updRes = M.bulkUpdateNodes('hsg', ['lf_cuctri', 'tp_leaf_root'], { level: 3, dueDate: '2027-01-20' });
  assert.equal(M.findNode('lf_cuctri', 'hsg').node.level, 3);

  const r1 = M.restoreSubjectSnapshot('hsg', updRes.previousSnapshot);
  assert.equal(r1.ok, true);
  assert.equal(M.findNode('lf_cuctri', 'hsg').node.level, 1);
  assert.equal(M.findNode('lf_cuctri', 'hsg').node.status, 'in_progress');
  assert.equal(M.findNode('lf_cuctri', 'hsg').node.dueDate, '');

  const moveRes = M.bulkMoveNodes('hsg', ['exn_1'], 'set_2');
  assert.equal(globalThis.state.exams.find(e => e.id === 'ex_graded_1').masteryRef.setNodeId, 'set_2');

  const r2 = M.restoreSubjectSnapshot('hsg', moveRes.previousSnapshot);
  assert.equal(r2.ok, true);
  assert.equal(M.findNode('exn_1', 'hsg').parent.id, 'set_1');
  assert.equal(globalThis.state.exams.find(e => e.id === 'ex_graded_1').masteryRef.setNodeId, 'set_1');
});

console.log(`\nSummary: ${pass} passed, ${fail} failed.`);
if (fail > 0) process.exit(1);
