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

console.log(`All ${passed} exam-papers tests passed!`);
