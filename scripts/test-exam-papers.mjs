import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const EP = require('../exam-papers.js');

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  ✓ ${name}`);
}

console.log('Running exam-papers.js unit tests...');

test('1. TN exam: extractFlaggedItems & extractTargetQuestions (wrong, flagged-only, both)', () => {
  const tnExam = {
    id: 'ex_tn_1',
    subject: 'toan',
    scoring: {
      mode: 'tn',
      parts: {
        p1: {
          score: 2.5,
          wrongs: {
            3: { level: 'TH', note: 'Nhầm dấu' },
            5: { level: 'VD', note: 'Tính sai đạo hàm' }
          },
          flagged: {
            5: { note: 'Cần xem lại cách nhanh' },
            8: { note: 'Làm đúng nhưng suýt nhầm' }
          }
        },
        p2: {
          score: 3.5,
          questions: {
            1: { correctItems: 4, level: 'VDT', note: '' },
            2: { correctItems: 3, level: 'VDT', note: 'Sai ý d' },
            3: { correctItems: 4, level: 'VDT', note: '' },
            4: { correctItems: 4, level: 'VDT', note: '' }
          },
          flagged: {
            1: { note: 'Ý b rất hay' },
            2: { note: 'Đọc kỹ điều kiện' }
          }
        },
        p3: {
          score: 2.5,
          wrongs: {
            6: { level: 'VDC', note: 'Chưa kịp làm' }
          },
          flagged: {
            4: { note: 'Bấm máy nhanh' }
          }
        }
      }
    }
  };

  const flagged = EP.extractFlaggedItems(tnExam);
  assert.equal(flagged.length, 5);
  assert.deepEqual(flagged.map(x => x.uid), ['p1_5', 'p1_8', 'p2_1', 'p2_2', 'p3_4']);
  assert.equal(flagged.find(x => x.uid === 'p1_8').isWrong, false);
  assert.equal(flagged.find(x => x.uid === 'p1_5').isWrong, true);
  assert.equal(flagged.find(x => x.uid === 'p2_1').isWrong, false);

  const targets = EP.extractTargetQuestions(tnExam);
  // Union without duplicates: p1_3, p1_5, p1_8, p2_1, p2_2, p3_4, p3_6
  assert.deepEqual(targets.map(x => x.uid), ['p1_3', 'p1_5', 'p1_8', 'p2_1', 'p2_2', 'p3_4', 'p3_6']);
  const p1_5 = targets.find(x => x.uid === 'p1_5');
  assert.equal(p1_5.isWrong, true);
  assert.equal(p1_5.isFlagged, true);
  assert.ok(p1_5.userNote.includes('Tính sai đạo hàm'));
  assert.ok(p1_5.userNote.includes('Cần xem lại cách nhanh'));
});

test('2. HSG exam: extractFlaggedItems & extractTargetQuestions (full score flagged + lost score)', () => {
  const hsgExam = {
    id: 'ex_hsg_1',
    subject: 'hsg',
    scoring: {
      mode: 'hsg',
      maxScore: 20,
      questions: [
        { num: 1, label: 'Câu 1', max: 4, score: 4, note: '', flagged: true, flagNote: 'Cách giải đẹp' },
        { num: 2, label: 'Câu 2', max: 4, score: 2.5, note: 'Thiếu trường hợp', flagged: true, flagNote: '' },
        { num: 3, label: 'Câu 3', max: 3, score: 3, note: '', flagged: false, flagNote: '' },
        { num: 4, label: 'Câu 4', max: 3, score: 1, note: 'Chưa ra ý b', flagged: false, flagNote: '' }
      ]
    }
  };

  const flagged = EP.extractFlaggedItems(hsgExam);
  assert.deepEqual(flagged.map(x => x.uid), ['hsg_1', 'hsg_2']);
  assert.equal(flagged[0].isWrong, false);
  assert.equal(flagged[0].note, 'Cách giải đẹp');
  assert.equal(flagged[1].isWrong, true);
  assert.equal(flagged[1].note, 'Thiếu trường hợp');

  const targets = EP.extractTargetQuestions(hsgExam);
  assert.deepEqual(targets.map(x => x.uid), ['hsg_1', 'hsg_2', 'hsg_4']);
});

test('3. Backward compatibility: legacy exams without flagged or paperMeta', () => {
  const legacyTn = {
    id: 'ex_old_tn',
    subject: 'ly',
    scoring: {
      mode: 'tn',
      parts: {
        p1: { score: 4.25, wrongs: { 2: { level: 'NB', note: '' } } },
        p2: { score: 4, questions: { 1: { correctItems: 4 } } },
        p3: { score: 1.5, wrongs: {} }
      }
    }
  };
  EP.normalizeScoringFlags(legacyTn.scoring, 'ly');
  assert.deepEqual(legacyTn.scoring.parts.p1.flagged, {});
  assert.deepEqual(EP.extractFlaggedItems(legacyTn), []);
  assert.deepEqual(EP.extractTargetQuestions(legacyTn).map(x => x.uid), ['p1_2']);
});

test('4. Extracts store: upsert, mergeRemoteExtracts (updatedAt + tombstones)', () => {
  EP.importExtractsData({ itemsByExamId: {}, tombstones: {}, updatedAt: 1000 });
  EP.upsertExtract('ex_a', {
    sourceKind: 'gemini',
    model: 'gemini-2.5-flash',
    questions: [{ uid: 'p1_1', part: 'p1', num: 1, label: 'Phần I · Câu 1', isWrong: true, isFlagged: false, stemLatex: '$x^2=1$', options: ['A. 1'], answerShort: 'A' }]
  }, { updatedAt: 2000 });

  EP.upsertExtract('ex_b', {
    sourceKind: 'manual_json',
    questions: [{ uid: 'hsg_1', part: 'hsg', num: 1, label: 'Câu 1', isWrong: false, isFlagged: true, stemLatex: 'Giải PT', options: [], answerShort: 'x=2' }]
  }, { updatedAt: 2000 });

  // Remote has newer ex_a (3000), older ex_b (1500), new ex_c (2500), and tombstone for ex_b (3500)
  const changed = EP.mergeRemoteExtracts({
    itemsByExamId: {
      ex_a: {
        examId: 'ex_a',
        updatedAt: 3000,
        sourceKind: 'manual_edit',
        questions: [{ uid: 'p1_1', part: 'p1', num: 1, label: 'Phần I · Câu 1', isWrong: true, isFlagged: true, stemLatex: '$x^2=4$', options: [], answerShort: '2' }]
      },
      ex_c: {
        examId: 'ex_c',
        updatedAt: 2500,
        sourceKind: 'gemini',
        questions: []
      }
    },
    tombstones: {
      ex_b: 3500
    },
    updatedAt: 3500
  });

  assert.equal(changed, true);
  assert.equal(EP.getExtract('ex_a').questions[0].stemLatex, '$x^2=4$');
  assert.equal(EP.getExtract('ex_b'), null);
  assert.ok(EP.getExtract('ex_c'));
  assert.equal(EP.getExtractsSyncSnapshot().tombstones.ex_b, 3500);
});

test('5. Chunking <= 700 KB: packExtractsIntoChunks & unpackExtractsChunks lossless roundtrip', () => {
  const bigItems = {};
  const bigText = 'Cho hàm số $f(x) = x^3 - 3x^2 + 2$ '.repeat(450); // ~16 KB per question
  for (let i = 1; i <= 60; i++) {
    const id = `ex_chunk_${i}`;
    bigItems[id] = {
      examId: id,
      updatedAt: 5000 + i,
      sourceKind: 'gemini',
      model: 'gemini-2.5-flash',
      questions: [
        { uid: 'p1_1', part: 'p1', num: 1, label: 'Phần I · Câu 1', isWrong: true, isFlagged: true, userNote: '', stemLatex: bigText, options: ['A', 'B', 'C', 'D'], answerShort: 'A' }
      ]
    };
  }
  const payload = {
    itemsByExamId: bigItems,
    tombstones: { ex_deleted: 4000 },
    updatedAt: 6000
  };

  const chunks = EP.packExtractsIntoChunks(payload, EP.MAX_CHUNK_BYTES);
  assert.ok(chunks.length >= 2, `Expected >= 2 chunks, got ${chunks.length}`);
  chunks.forEach((ch, idx) => {
    const bytes = Buffer.byteLength(JSON.stringify(ch), 'utf8');
    assert.ok(bytes <= EP.MAX_CHUNK_BYTES, `Chunk ${idx} exceeded 700 KB: ${bytes}`);
    assert.equal(ch.chunkCount, chunks.length);
    assert.equal(ch.chunkIndex, idx);
  });

  const unpacked = EP.unpackExtractsChunks(chunks[0], chunks.slice(1));
  assert.equal(Object.keys(unpacked.itemsByExamId).length, 60);
  assert.equal(unpacked.tombstones.ex_deleted, 4000);
  assert.equal(unpacked.itemsByExamId.ex_chunk_60.questions[0].stemLatex, bigText);
});

test('6. Phase 5: buildExtractQuestionsPrompt lists target uids and forbids long solutions', () => {
  const exam = { id: 'ex_p5', name: 'Đề Sở GD TP.HCM số 1' };
  const targets = [
    { uid: 'p1_5', part: 'p1', num: 5, label: 'Phần I · Câu 5', isWrong: true, isFlagged: false, userNote: 'Nhầm dấu' },
    { uid: 'p2_2', part: 'p2', num: 2, label: 'Phần II · Câu 2', isWrong: false, isFlagged: true, userNote: 'Ý d hay' }
  ];
  const prompt = EP.buildExtractQuestionsPrompt(exam, targets);
  assert.ok(prompt.includes('Đề Sở GD TP.HCM số 1'));
  assert.ok(prompt.includes('uid="p1_5"'));
  assert.ok(prompt.includes('uid="p2_2"'));
  assert.ok(prompt.includes('Phần I · Câu 5'));
  assert.ok(prompt.includes('KHÔNG viết lời giải dài'));
});

test('7. Phase 5: normalizeExtractedQuestionsResponse matches uids, preserves source flags & handles edge cases', () => {
  const targets = [
    { uid: 'p1_5', part: 'p1', num: 5, label: 'Phần I · Câu 5', isWrong: true, isFlagged: false, userNote: 'Nhầm dấu' },
    { uid: 'p2_2', part: 'p2', num: 2, label: 'Phần II · Câu 2', isWrong: false, isFlagged: true, userNote: 'Ý d hay' }
  ];
  const parsed = {
    questions: [
      {
        uid: 'P1_5',
        isWrong: false, // AI wrong flag should be ignored in favor of target
        isFlagged: true,
        stemLatex: 'Tính $\\int_0^1 x^2\\,dx$.',
        options: ['A. $\\frac{1}{3}$', 'B. $1$'],
        answerShort: 'A'
      },
      {
        part: 'p2',
        num: 2,
        stemLatex: 'Xét hàm số $f(x) = x^3 - 3x$.',
        options: ['a) $f\'(x) = 3x^2 - 3$'],
        answerShort: 'a) Đúng'
      }
    ]
  };
  const out = EP.normalizeExtractedQuestionsResponse(parsed, targets);
  assert.equal(out.length, 2);
  assert.equal(out[0].uid, 'p1_5');
  assert.equal(out[0].isWrong, true);
  assert.equal(out[0].isFlagged, false);
  assert.equal(out[0].userNote, 'Nhầm dấu');
  assert.equal(out[0].answerShort, 'A');
  assert.equal(out[1].uid, 'p2_2');
  assert.equal(out[1].isWrong, false);
  assert.equal(out[1].isFlagged, true);
  assert.equal(out[1].userNote, 'Ý d hay');
});

test('8. Phase 4 (USM): getBundleKey prefixes node: idempotently', () => {
  assert.equal(EP.getBundleKey('set_ck1'), 'node:set_ck1');
  assert.equal(EP.getBundleKey('node:set_ck1'), 'node:set_ck1');
  assert.equal(EP.getBundleKey('  '), '');
});

test('9. Phase 4 (USM): buildBundleRangeMap filters repeated headers, running exam labels & backward refs', () => {
  const repeatedHeader = 'Tài liệu luyện thi Toán 12 THPT 2027 - Nhóm Chuyên Toán';
  const repeatedFooter = 'Trang luyện đề nội bộ - Không sao chép';
  const pages = [];
  for (let p = 1; p <= 12; p += 1) {
    if (p === 1) {
      pages.push([repeatedHeader, 'SỞ GD&ĐT TP.HCM - ĐỀ SỐ 01', 'Câu 1: Cho hàm số f(x)=x^3-3x...', repeatedFooter]);
    } else if (p <= 4) {
      // Running header repeats "ĐỀ SỐ 01" on pages 2-4
      pages.push([repeatedHeader, 'ĐỀ SỐ 01', `Nội dung trang ${p} của đề một...`, repeatedFooter]);
    } else if (p === 5) {
      pages.push([repeatedHeader, 'ĐỀ SỐ 02', 'Câu 1: Tính tích phân từ 0 đến 1...', repeatedFooter]);
    } else if (p <= 8) {
      pages.push([repeatedHeader, `Câu ${p + 5}: Tiếp tục đề hai...`, repeatedFooter]);
    } else if (p === 9) {
      pages.push([repeatedHeader, 'ĐỀ KIỂM TRA SỐ 3', 'Câu 1: Khảo sát hàm số...', repeatedFooter]);
    } else {
      // Mentions "Đề 1" inside exam 3 text -> should be ignored as backward jump
      pages.push([repeatedHeader, 'Xem lại công thức từ Đề 1 phần đạo hàm.', `Trang ${p} đề ba...`, repeatedFooter]);
    }
  }
  const res = EP.buildBundleRangeMap(pages, 12);
  assert.equal(res.numPages, 12);
  assert.equal(res.isLikelyScan, false);
  assert.ok(res.repeatedHeaderCount >= 2, `Expected repeated headers filtered, got ${res.repeatedHeaderCount}`);
  assert.equal(res.detectedRanges.length, 3);
  assert.deepEqual(res.detectedRanges.map(r => [r.index, r.startPage, r.endPage]), [
    [1, 1, 4],
    [2, 5, 8],
    [3, 9, 12]
  ]);
});

test('10. Phase 4 (USM): scan PDF detection & buildEvenRanges', () => {
  const emptyPages = Array.from({ length: 10 }, () => '');
  const scanRes = EP.buildBundleRangeMap(emptyPages, 10);
  assert.equal(scanRes.isLikelyScan, true);
  assert.equal(scanRes.detectedRanges.length, 0);

  const even = EP.buildEvenRanges(10, 4, 'Đề số');
  assert.deepEqual(even, [
    { index: 1, label: 'Đề số 01', startPage: 1, endPage: 4 },
    { index: 2, label: 'Đề số 02', startPage: 5, endPage: 8 },
    { index: 3, label: 'Đề số 03', startPage: 9, endPage: 10 }
  ]);
});

test('11. Phase 4 (USM): autoMapRangesToExamNodes matches by exam number and positional fallback', () => {
  const ranges = [
    { index: 1, label: 'Đề số 01', startPage: 1, endPage: 4 },
    { index: 2, label: 'Đề số 02', startPage: 5, endPage: 8 },
    { index: 3, label: 'Đề số 03', startPage: 9, endPage: 12 },
    { index: 4, label: 'Đề số 04', startPage: 13, endPage: 16 }
  ];
  const examNodes = [
    { id: 'n_ex2', name: 'Đề thi thử 2', nodeKind: 'exam', examId: 'ex_2' },
    { id: 'n_ex1', name: 'Đề 01', nodeKind: 'exam', examId: 'ex_1' },
    { id: 'n_other', name: 'Bài kiểm tra bổ sung', nodeKind: 'exam' }
  ];
  const mapped = EP.autoMapRangesToExamNodes(ranges, examNodes);
  assert.equal(mapped[0].linkedExamNodeId, 'n_ex1');
  assert.equal(mapped[0].linkedExamId, 'ex_1');
  assert.equal(mapped[1].linkedExamNodeId, 'n_ex2');
  assert.equal(mapped[1].linkedExamId, 'ex_2');
  assert.equal(mapped[2].linkedExamNodeId, 'n_other');
  assert.equal(mapped[3].linkedExamNodeId, undefined);
});

test('12. Phase 4 (USM): mastery-store paperBundleMeta normalize, set, findBundleMetaForExam, clear', () => {
  globalThis.window = globalThis;
  globalThis.CustomEvent = class CustomEvent {
    constructor(type, init = {}) { this.type = type; this.detail = init.detail || null; }
  };
  globalThis.addEventListener = () => {};
  globalThis.dispatchEvent = () => true;
  globalThis.saveState = () => {};
  globalThis.state = {
    exams: [{ id: 'ex_bundle_2', subject: 'toan', name: 'Đề số 02', masteryRef: { subjectId: 'toan', nodeId: 'en_2', setNodeId: 'set_ck1' } }],
    mastery: [{
      id: 'toan',
      name: 'Toán TN',
      topics: [{
        id: 'set_ck1',
        name: 'Bộ đề Cuối kì 1',
        nodeKind: 'exam_set',
        subtopics: [
          { id: 'en_1', name: 'Đề số 01', nodeKind: 'exam', subtopics: [] },
          { id: 'en_2', name: 'Đề số 02', nodeKind: 'exam', examId: 'ex_bundle_2', subtopics: [] }
        ]
      }]
    }]
  };

  const M = require('../mastery-store.js');
  const setRes = M.setNodePaperBundleMeta('toan', 'set_ck1', {
    fileName: 'Bo-de-CK1.pdf',
    fileSize: 123456,
    numPages: 12,
    ranges: [
      { index: 1, label: 'Đề số 01', startPage: 1, endPage: 4, linkedExamNodeId: 'en_1' },
      { index: 2, label: 'Đề số 02', startPage: 5, endPage: 8, linkedExamNodeId: 'en_2', linkedExamId: 'ex_bundle_2' },
      { index: 3, label: 'Đề số 03', startPage: 9, endPage: 99 } // clamped to numPages
    ]
  });
  assert.equal(setRes.ok, true);
  assert.equal(setRes.paperBundleMeta.ranges[2].endPage, 12);

  const byExam = M.findBundleMetaForExam(globalThis.state.exams[0]);
  assert.ok(byExam);
  assert.equal(byExam.bundleNode.id, 'set_ck1');
  assert.equal(byExam.range.startPage, 5);
  assert.equal(byExam.range.endPage, 8);

  const byNodeOnly = M.findBundleMetaForExam({ masteryRef: { subjectId: 'toan', nodeId: 'en_1' } });
  assert.ok(byNodeOnly);
  assert.equal(byNodeOnly.range.startPage, 1);
  assert.equal(byNodeOnly.range.endPage, 4);

  const cleared = M.clearNodePaperBundleMeta('toan', 'set_ck1');
  assert.equal(cleared.ok, true);
  assert.equal(M.findBundleMetaForExam(globalThis.state.exams[0]), null);
});

test('13. Mini-plan: repairLatexText & autoWrapBareLatex handle corrupted JSON escapes and bare commands without double-wrapping', () => {
  assert.equal(EP.repairLatexText('\u000crac{1}{2}'), '$\\frac{1}{2}$');
  assert.equal(EP.repairLatexText('\times'), '$\\times$');
  assert.equal(EP.repairLatexText('\right)'), '\\right)');
  assert.equal(EP.repairLatexText('\u0008eta'), '$\\beta$');
  assert.equal(EP.repairLatexText('\neq'), '$\\neq$');

  // Preserve Vietnamese words starting with o/u after tab/newline
  assert.equal(EP.repairLatexText('\toi'), '\toi');
  assert.equal(EP.repairLatexText('dòng 1\nở dòng 2'), 'dòng 1\nở dòng 2');

  // Strip stray control chars & normalize non-standard trig commands
  assert.equal(EP.repairLatexText('A\u0007B $\\sen x + \\tg x + \\cotg x + \\arctg x$'), 'AB $\\sin x + \\tan x + \\cot x + \\arctan x$');

  // Nested bare fraction + sqrt wrapped without double-wrapping existing $...$ or $$...$$
  const wrapped = EP.autoWrapBareLatex('Tính \\frac{\\sqrt{x+1}}{2} biết $\\frac{1}{3}$ và $$\\sqrt{2}$$ khi x \\neq 0.');
  assert.equal(wrapped, 'Tính $\\frac{\\sqrt{x+1}}{2}$ biết $\\frac{1}{3}$ và $$\\sqrt{2}$$ khi x $\\neq$ 0.');

  // Legacy data inside $...$ with \r+ight) stays single-wrapped
  assert.equal(EP.repairLatexText('$\\left(\\frac{1}{2}\right)$'), '$\\left(\\frac{1}{2}\\right)$');
});

test('14. Mini-plan: extractTargetQuestions reads manualAnswer from P1, P2, P3, and HSG (wrong & flagged-only)', () => {
  const tnExam = {
    id: 'ex_manual_tn',
    subject: 'toan',
    scoring: {
      mode: 'tn',
      parts: {
        p1: {
          score: 4.25,
          wrongs: { 2: { level: 'TH', note: 'Sai dấu', manualAnswer: 'C' } },
          flagged: { 5: { note: 'Suýt nhầm', manualAnswer: 'A' } }
        },
        p2: {
          score: 3.1,
          questions: {
            1: { correctItems: 3, level: 'VDT', note: 'Sai ý d', manualAnswer: 'Đ-S-Đ-Đ' },
            2: { correctItems: 4, level: 'VDT', note: '' }
          },
          flagged: { 2: { note: 'Câu hay', manualAnswer: 'S-Đ-Đ-S' } }
        },
        p3: {
          score: 2.5,
          wrongs: { 3: { level: 'VD', note: '', manualAnswer: '12,5' } },
          flagged: { 4: { note: 'Cách bấm nhanh', manualAnswer: '3/4' } }
        }
      }
    }
  };
  const targets = EP.extractTargetQuestions(tnExam);
  const byUid = Object.fromEntries(targets.map(t => [t.uid, t]));
  assert.equal(byUid.p1_2.manualAnswer, 'C');
  assert.equal(byUid.p1_5.manualAnswer, 'A');
  assert.equal(byUid.p2_1.manualAnswer, 'Đ-S-Đ-Đ');
  assert.equal(byUid.p2_2.manualAnswer, 'S-Đ-Đ-S');
  assert.equal(byUid.p3_3.manualAnswer, '12,5');
  assert.equal(byUid.p3_4.manualAnswer, '3/4');

  const hsgExam = {
    id: 'ex_manual_hsg',
    subject: 'hsg',
    scoring: {
      mode: 'hsg',
      maxScore: 20,
      questions: [
        { num: 1, label: 'Câu 1', max: 4, score: 4, flagged: true, flagNote: 'Hay', manualAnswer: 'x=2' },
        { num: 2, label: 'Câu 2', max: 4, score: 2, note: 'Thiếu TH', manualAnswer: 'm>1' }
      ]
    }
  };
  const hsgTargets = EP.extractTargetQuestions(hsgExam);
  assert.equal(hsgTargets.find(t => t.uid === 'hsg_1').manualAnswer, 'x=2');
  assert.equal(hsgTargets.find(t => t.uid === 'hsg_2').manualAnswer, 'm>1');
});

test('15. Mini-plan: manualAnswer has absolute priority over AI in normalize & syncManualAnswersFromExam', () => {
  EP.importExtractsData({ itemsByExamId: {}, tombstones: {}, updatedAt: 1000 });

  const targets = [
    { uid: 'p1_1', part: 'p1', num: 1, label: 'Phần I · Câu 1', isWrong: true, isFlagged: false, userNote: '', manualAnswer: 'B' },
    { uid: 'p1_2', part: 'p1', num: 2, label: 'Phần I · Câu 2', isWrong: true, isFlagged: false, userNote: '', manualAnswer: '' },
    { uid: 'p1_3', part: 'p1', num: 3, label: 'Phần I · Câu 3', isWrong: true, isFlagged: false, userNote: '', manualAnswer: '' }
  ];
  const existingQuestions = [
    { uid: 'p1_2', part: 'p1', num: 2, label: 'Phần I · Câu 2', isWrong: true, isFlagged: false, stemLatex: 'Q2', options: [], answerShort: 'D', manualAnswer: 'D', aiAnswer: 'A', answerSource: 'manual' }
  ];
  const parsed = {
    questions: [
      { uid: 'p1_1', stemLatex: 'Q1 \u000crac{1}{2}', options: ['A. 1', 'B. 2'], answerShort: 'A' },
      { uid: 'p1_2', stemLatex: 'Q2 updated', options: ['A. 1', 'D. 4'], answerShort: 'C' },
      { uid: 'p1_3', stemLatex: 'Q3', options: ['A. 1', 'B. 2'], answerShort: 'C' }
    ]
  };

  const out = EP.normalizeExtractedQuestionsResponse(parsed, targets, { existingQuestions });
  // p1_1: target manualAnswer 'B' beats AI 'A', while keeping aiAnswer 'A'
  assert.equal(out[0].manualAnswer, 'B');
  assert.equal(out[0].aiAnswer, 'A');
  assert.equal(out[0].answerShort, 'B');
  assert.equal(out[0].answerSource, 'manual');
  assert.equal(out[0].stemLatex, 'Q1 $\\frac{1}{2}$');

  // p1_2: existing manualAnswer 'D' beats new AI 'C', updates aiAnswer to 'C'
  assert.equal(out[1].manualAnswer, 'D');
  assert.equal(out[1].aiAnswer, 'C');
  assert.equal(out[1].answerShort, 'D');
  assert.equal(out[1].answerSource, 'manual');

  // p1_3: no manual answer -> uses AI 'C'
  assert.equal(out[2].manualAnswer, '');
  assert.equal(out[2].aiAnswer, 'C');
  assert.equal(out[2].answerShort, 'C');
  assert.equal(out[2].answerSource, 'ai');

  // Save and test syncManualAnswersFromExam (override AI, then explicitly clear to restore AI)
  EP.upsertExtract('ex_sync_ans', { sourceKind: 'gemini', model: 'gemini-2.5-flash', questions: out }, { updatedAt: 2000 });
  const examOverride = {
    id: 'ex_sync_ans',
    subject: 'toan',
    scoring: {
      mode: 'tn',
      parts: {
        p1: {
          score: 3,
          wrongs: {
            1: { level: 'TH', note: '', manualAnswer: 'B' },
            2: { level: 'TH', note: '', manualAnswer: '' }, // explicitly cleared -> restore aiAnswer 'C'
            3: { level: 'TH', note: '', manualAnswer: 'A' }  // newly entered -> override aiAnswer 'C'
          },
          flagged: {}
        }
      }
    }
  };
  const synced = EP.syncManualAnswersFromExam(examOverride);
  assert.ok(synced);
  const q2 = synced.questions.find(q => q.uid === 'p1_2');
  const q3 = synced.questions.find(q => q.uid === 'p1_3');
  assert.equal(q2.answerSource, 'ai');
  assert.equal(q2.answerShort, 'C');
  assert.equal(q3.answerSource, 'manual');
  assert.equal(q3.answerShort, 'A');
  assert.equal(q3.aiAnswer, 'C');
  // Calling again with no changes returns null
  assert.equal(EP.syncManualAnswersFromExam(examOverride), null);
});

test('16. Mini-plan: getMissingExtractTargets detects missing vs complete extracted questions', () => {
  EP.importExtractsData({ itemsByExamId: {}, tombstones: {}, updatedAt: 1000 });
  const exam = {
    id: 'ex_missing_1',
    subject: 'toan',
    scoring: {
      mode: 'tn',
      parts: {
        p1: {
          score: 4,
          wrongs: {
            1: { level: 'NB', note: '' },
            4: { level: 'TH', note: '' }
          },
          flagged: { 7: { note: 'Hay' } }
        }
      }
    }
  };
  // Nothing extracted yet -> all 3 missing
  assert.deepEqual(EP.getMissingExtractTargets(exam).map(t => t.uid), ['p1_1', 'p1_4', 'p1_7']);

  // Partial extract -> only missing remaining ones
  EP.upsertExtract('ex_missing_1', {
    sourceKind: 'gemini',
    questions: [
      { uid: 'p1_1', part: 'p1', num: 1, stemLatex: 'Q1', options: [], answerShort: 'A' },
      { uid: 'p1_7', part: 'p1', num: 7, stemLatex: 'Q7', options: [], answerShort: 'D' }
    ]
  });
  assert.deepEqual(EP.getMissingExtractTargets(exam).map(t => t.uid), ['p1_4']);

  // Complete extract -> empty
  EP.upsertExtract('ex_missing_1', {
    sourceKind: 'gemini',
    questions: [
      { uid: 'p1_1', part: 'p1', num: 1, stemLatex: 'Q1', options: [], answerShort: 'A' },
      { uid: 'p1_4', part: 'p1', num: 4, stemLatex: 'Q4', options: [], answerShort: 'B' },
      { uid: 'p1_7', part: 'p1', num: 7, stemLatex: 'Q7', options: [], answerShort: 'D' }
    ]
  });
  assert.deepEqual(EP.getMissingExtractTargets(exam), []);
});

console.log(`All ${passed} exam-papers tests passed!`);
