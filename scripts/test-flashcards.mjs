import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

// Setup lightweight mock window/localStorage/CustomEvent before loading module
const memStorage = new Map();
const events = [];

globalThis.localStorage = {
  getItem: (k) => (memStorage.has(k) ? memStorage.get(k) : null),
  setItem: (k, v) => { memStorage.set(k, String(v)); },
  removeItem: (k) => { memStorage.delete(k); },
  clear: () => { memStorage.clear(); }
};
globalThis.CustomEvent = class CustomEvent {
  constructor(type, init = {}) {
    this.type = type;
    this.detail = init.detail;
  }
};
globalThis.dispatchEvent = (ev) => {
  events.push(ev);
  return true;
};

const fc = require('../flashcards-store.js');

function resetStore() {
  memStorage.clear();
  events.length = 0;
  fc.reloadFromStorage();
}

let passed = 0;
function test(name, fn) {
  resetStore();
  fn();
  passed += 1;
  console.log(`  ✓ ${name}`);
}

console.log('Running StudyOSFlashcards unit tests...');

// 1. CRUD + Tombstones + Undo Restore + sourceRef
test('CRUD, tombstones, undo restore, moveCardToNode & findBySourceRef', () => {
  const c1 = fc.addCard({
    subjectKey: 'toan',
    nodeId: 'n_lesson_1',
    nodePathHint: 'Hàm số > Cực trị',
    deckType: 'theory',
    front: 'Điều kiện đủ tìm cực trị?',
    back: 'Dấu hiệu 1 hoặc dấu hiệu 2',
    hint: 'Xét $f\'(x)$',
    tags: ['cuc-tri', 'CUC-TRI', 'dao-ham'],
    sourceType: 'manual'
  });
  assert.ok(c1 && c1.id.startsWith('fc_'));
  assert.deepEqual(c1.tags, ['cuc-tri', 'dao-ham'], 'tags should dedupe case-insensitively');
  assert.equal(fc.getCard(c1.id).front, 'Điều kiện đủ tìm cực trị?');
  assert.ok(events.some((e) => e.type === fc.EVENT_NAME && e.detail.reason === 'add'));

  // Batch add
  const batch = fc.addCardsBatch([
    {
      subjectKey: 'toan',
      nodeId: 'n_lesson_1',
      deckType: 'mistake',
      front: 'Bẫy đạo hàm tại $x_0$',
      back: 'Phải xét đổi dấu',
      sourceType: 'exam_extract',
      sourceRef: 'exam:ex1:p1_q3'
    },
    {
      subjectKey: 'ly',
      nodeId: 'n_ly_1',
      deckType: 'theory',
      front: 'Định luật Boyle',
      back: '$pV = \\text{const}$'
    }
  ]);
  assert.equal(batch.length, 2);
  assert.equal(fc.findBySourceRef('exam:ex1:p1_q3')?.id, batch[0].id);
  assert.equal(fc.findBySourceRef('missing'), null);

  // Update
  const updated = fc.updateCard(c1.id, { hint: 'Xét dấu $f\'\'(x_0)$' });
  assert.equal(updated.hint, 'Xét dấu $f\'\'(x_0)$');
  assert.ok(updated.updatedAt >= c1.updatedAt);

  // Move node
  const moved = fc.moveCardToNode(batch[1].id, 'hoa', 'n_hoa_1', 'Ester > Tính chất');
  assert.equal(moved.subjectKey, 'hoa');
  assert.equal(moved.nodeId, 'n_hoa_1');
  assert.equal(moved.nodePathHint, 'Ester > Tính chất');

  // Delete + tombstone
  const deletedSnap = fc.deleteCard(c1.id);
  assert.equal(deletedSnap.id, c1.id);
  assert.equal(fc.getCard(c1.id), null);
  const storedRaw = JSON.parse(memStorage.get(fc.STORAGE_KEY));
  assert.ok(storedRaw.tombstones[c1.id] > 0, 'tombstone must be recorded');

  // Undo restore clears tombstone and bumps updatedAt
  const restored = fc.restoreCardSnapshot(deletedSnap);
  assert.equal(restored.id, c1.id);
  assert.ok(restored.updatedAt > storedRaw.tombstones[c1.id]);
  const storedAfterRestore = JSON.parse(memStorage.get(fc.STORAGE_KEY));
  assert.equal(storedAfterRestore.tombstones[c1.id], undefined);
  assert.equal(fc.getCard(c1.id).front, 'Điều kiện đủ tìm cực trị?');
});

// 2. SM-2 Engine: all 4 ratings, EF floor 1.3, lapses, dueDate, previewIntervals, Streak
test('SM-2 engine (1..4), EF floor 1.3, lapses, dueDate & previewIntervals', () => {
  const today = '2026-12-24';
  const card = fc.addCard({
    subjectKey: 'toan',
    nodeId: 'n1',
    front: 'Công thức đạo hàm $\\sin x$',
    back: '$\\cos x$'
  });
  assert.equal(fc.isCardDue(card, today), true);
  assert.equal(fc.isCardNew(card), true);

  // Preview on brand new card
  const prevNew = fc.previewIntervals(card, today);
  assert.equal(prevNew[1].label, 'Ngay');
  assert.equal(prevNew[1].interval, 0);
  assert.equal(prevNew[2].label, '1n');
  assert.equal(prevNew[2].interval, 1);
  assert.equal(prevNew[3].label, '1n');
  assert.equal(prevNew[3].interval, 1);
  assert.equal(prevNew[4].label, '4n');
  assert.equal(prevNew[4].interval, 4);

  // Good #1 -> interval 1, due tomorrow
  const r1 = fc.reviewCard(card.id, 3, { todayISO: today });
  assert.equal(r1.srs.repetitions, 1);
  assert.equal(r1.srs.interval, 1);
  assert.equal(r1.srs.dueDate, '2026-12-25');
  assert.equal(fc.isCardDue(r1.card, today), false);
  assert.equal(fc.isCardDue(r1.card, '2026-12-25'), true);

  // Good #2 -> interval 6
  const r2 = fc.reviewCard(card.id, 3, { todayISO: '2026-12-25' });
  assert.equal(r2.srs.repetitions, 2);
  assert.equal(r2.srs.interval, 6);
  assert.equal(r2.srs.dueDate, '2026-12-31');

  // Good #3 -> round(6 * 2.5) = 15
  const r3 = fc.reviewCard(card.id, 3, { todayISO: '2026-12-31' });
  assert.equal(r3.srs.interval, 15);

  // Easy #4 -> round(15 * 2.5 * 1.3) = 49, EF = 2.65, mastered!
  const r4 = fc.reviewCard(card.id, 4, { todayISO: '2027-01-15' });
  assert.equal(r4.srs.interval, 49);
  assert.equal(r4.srs.easeFactor, 2.65);
  assert.equal(fc.isCardMastered(r4.card), true);

  // Hard -> round(49 * 1.2) = 59, EF = 2.5
  const r5 = fc.reviewCard(card.id, 2, { todayISO: '2027-03-05' });
  assert.equal(r5.srs.interval, 59);
  assert.equal(r5.srs.easeFactor, 2.5);

  // Repeated Again (quality 1) resets interval & rep, increments lapses, clamps EF >= 1.3
  let cur = null;
  for (let i = 0; i < 10; i++) {
    cur = fc.reviewCard(card.id, 1, { todayISO: '2027-05-03' });
  }
  assert.equal(cur.srs.repetitions, 0);
  assert.equal(cur.srs.interval, 0);
  assert.equal(cur.srs.lapses, 10);
  assert.equal(cur.srs.easeFactor, 1.3, 'EF must not drop below 1.3');
  assert.equal(cur.srs.dueDate, '2027-05-03');
  assert.equal(fc.isCardDue(cur.card, '2027-05-03'), true);
});

test('Streak calculation across consecutive days & dailyReviews counts', () => {
  const c = fc.addCard({ subjectKey: 'toan', nodeId: 'n1', front: 'Q', back: 'A' });
  fc.reviewCard(c.id, 3, { todayISO: '2026-12-20' });
  fc.reviewCard(c.id, 4, { todayISO: '2026-12-21' });
  fc.reviewCard(c.id, 2, { todayISO: '2026-12-22' });
  fc.reviewCard(c.id, 1, { todayISO: '2026-12-24' });
  fc.reviewCard(c.id, 3, { todayISO: '2026-12-24' });

  const sToday = fc.getStreak('2026-12-24');
  assert.equal(sToday.current, 1);
  assert.equal(sToday.longest, 3);
  assert.equal(sToday.todayReviewed, 2);
  assert.equal(sToday.totalReviewed, 5);
  assert.equal(sToday.activeDays, 4);

  const day24 = fc.getDailyReviews('2026-12-24');
  assert.deepEqual(day24, { reviewed: 2, again: 1, hard: 0, good: 1, easy: 0 });

  // Yesterday counts keep current streak alive before studying today
  const sBeforeToday = fc.getStreak('2026-12-23');
  assert.equal(sBeforeToday.current, 3);
  assert.equal(sBeforeToday.longest, 3);
});

// 3. 4-level Mastery tree rollup & orphan fallback
test('4-level tree rollup (includeDescendants true/false) & orphan fallback', () => {
  const masteryTree = [
    {
      id: 'toan',
      name: 'Toán TN',
      topics: [
        {
          id: 't1',
          name: 'Chuyên đề Hàm số',
          subtopics: [
            {
              id: 't2',
              name: 'Chương 1',
              subtopics: [
                {
                  id: 't3',
                  name: 'Bài Cực trị',
                  subtopics: [
                    { id: 't4', name: 'Dấu hiệu 2', subtopics: [] }
                  ]
                }
              ]
            }
          ]
        }
      ]
    }
  ];

  const today = '2026-12-24';
  const cT1 = fc.addCard({ subjectKey: 'toan', nodeId: 't1', deckType: 'theory', front: 'T1', back: 'A1' });
  fc.addCard({ subjectKey: 'toan', nodeId: 't3', deckType: 'mistake', front: 'T3', back: 'A3' });
  const cT4 = fc.addCard({ subjectKey: 'toan', nodeId: 't4', deckType: 'theory', front: 'T4', back: 'A4' });
  fc.addCard({ subjectKey: 'toan', nodeId: 'deleted_node_99', deckType: 'mistake', front: 'Orphan1', back: 'B1' });
  fc.addCard({ subjectKey: 'toan', nodeId: '', deckType: 'theory', front: 'Orphan2', back: 'B2' });

  // Mark cT4 as reviewed far in the future so it's not due
  fc.reviewCard(cT4.id, 4, { todayISO: today });
  fc.reviewCard(cT4.id, 4, { todayISO: today });
  fc.reviewCard(cT4.id, 4, { todayISO: today }); // interval = round(10 * 2.8 * 1.3) = 36 -> mastered

  // Rollup WITH descendants at level 1
  const statsDesc = fc.getBranchStats('toan', 't1', { includeDescendants: true, masteryTree, todayISO: today });
  assert.deepEqual(statsDesc, {
    total: 3,
    theoryCount: 2,
    mistakeCount: 1,
    dueCount: 2,
    newCount: 2,
    masteredCount: 1
  });

  // Exact node WITHOUT descendants
  const statsExact = fc.getBranchStats('toan', 't1', { includeDescendants: false, masteryTree, todayISO: today });
  assert.deepEqual(statsExact, {
    total: 1,
    theoryCount: 1,
    mistakeCount: 0,
    dueCount: 1,
    newCount: 1,
    masteredCount: 0
  });

  // Filter deckType = mistake
  const statsMistake = fc.getBranchStats('toan', 't1', { includeDescendants: true, deckType: 'mistake', masteryTree, todayISO: today });
  assert.equal(statsMistake.total, 1);
  assert.equal(statsMistake.theoryCount, 2);
  assert.equal(statsMistake.mistakeCount, 1);

  // Orphan cards
  const orphans = fc.getOrphanCards('toan', masteryTree);
  assert.equal(orphans.length, 2);
  const orphanStats = fc.getBranchStats('toan', fc.ORPHAN_NODE_ID, { masteryTree, todayISO: today });
  assert.equal(orphanStats.total, 2);
  assert.equal(orphanStats.theoryCount, 1);
  assert.equal(orphanStats.mistakeCount, 1);

  // Due queue & total due count
  assert.equal(fc.getTotalDueCount(today), 4);
  const dueQueue = fc.getDueQueue({ subjectKey: 'toan', nodeId: 't1', includeDescendants: true, masteryTree, todayISO: today });
  assert.equal(dueQueue.length, 2);
  assert.equal(dueQueue[0].id, cT1.id);
});

// 4. parseAiFlashcardsJson
test('parseAiFlashcardsJson handles clean JSON, markdown fences, single-backslash LaTeX, plain array & errors', () => {
  // Clean JSON
  const cleanRes = fc.parseAiFlashcardsJson(JSON.stringify({
    format: 'studyos_flashcards_v1',
    context: { subject: 'Toán', topic: 'Hàm số', lesson: 'Cực trị' },
    cards: [{
      deckType: 'theory',
      subtopic: 'Dấu hiệu 2',
      front: 'Nêu định lý?',
      back: 'Nếu $f\'\'(x_0) > 0$ thì cực tiểu.',
      hint: 'Đạo hàm cấp 2',
      tags: ['cuc-tri']
    }]
  }));
  assert.equal(cleanRes.ok, true);
  assert.equal(cleanRes.cards.length, 1);
  assert.equal(cleanRes.context.lesson, 'Cực trị');

  // Markdown fence + prose + broken single-backslash LaTeX
  const messyWithLatex = [
    'Đây là bộ thẻ Flashcard mình đã soạn cho bạn:',
    '```json',
    '{',
    '  "cards": [',
    '    {',
    '      "deckType": "theory",',
    '      "subtopic": "Phân thức",',
    '      "front": "Tính $\\frac{1}{\\sqrt{2}}$?",',
    '      "back": "Ta có $\\frac{1}{\\sqrt{2}} = \\frac{\\sqrt{2}}{2} \\Rightarrow \\alpha \\le \\beta$.",',
    '      "hint": "Trục căn thức",',
    '      "tags": ["can-thuc"]',
    '    }',
    '  ]',
    '}',
    '```',
    'Chúc bạn học tốt!'
  ].join('\n').replace(/\\\\/g, '\\'); // Intentionally turn into SINGLE backslashes inside JSON!

  const messyRes = fc.parseAiFlashcardsJson(messyWithLatex);
  assert.equal(messyRes.ok, true, `Expected parse success, errors: ${messyRes.errors.join('; ')}`);
  assert.equal(messyRes.repaired, true, 'Should mark repaired = true');
  assert.ok(messyRes.cards[0].front.includes('\\frac{1}{\\sqrt{2}}'));
  assert.ok(messyRes.cards[0].back.includes('\\Rightarrow'));
  assert.ok(messyRes.cards[0].back.includes('\\le'));

  // Plain array
  const arrRes = fc.parseAiFlashcardsJson('[{"deckType":"mistake","front":"Bẫy $\\int x dx$","back":"Quên $+C$!"}]');
  assert.equal(arrRes.ok, true);
  assert.equal(arrRes.cards[0].deckType, 'mistake');
  assert.ok(arrRes.cards[0].front.includes('\\int'));

  // Invalid / empty inputs
  const emptyRes = fc.parseAiFlashcardsJson('   ');
  assert.equal(emptyRes.ok, false);
  assert.ok(emptyRes.errors[0].includes('trống'));

  const badRes = fc.parseAiFlashcardsJson('Không có JSON ở đây đâu');
  assert.equal(badRes.ok, false);
  assert.ok(badRes.errors[0].length > 5);

  const syntaxRes = fc.parseAiFlashcardsJson('{"cards": [{"front": "A",}]}');
  assert.equal(syntaxRes.ok, false);
  assert.ok(syntaxRes.errors[0].includes('JSON không hợp lệ'));

  // Optional nodeId / nodePath routing fields & backward compatibility
  assert.equal(cleanRes.cards[0].nodeId, '');
  assert.equal(cleanRes.cards[0].nodePath, '');
  const routedRes = fc.parseAiFlashcardsJson(JSON.stringify({
    cards: [
      { deckType: 'mistake', front: 'Sai dấu $a$', back: 'Đổi dấu', nodeId: 't_cuc_tri', nodePath: 'Đạo hàm › Cực trị' },
      { deckType: 'theory', front: 'Công thức $b$', back: '$b=1$', topicId: 't_tich_phan', topicPath: 'Tích phân' }
    ]
  }));
  assert.equal(routedRes.ok, true);
  assert.equal(routedRes.cards[0].nodeId, 't_cuc_tri');
  assert.equal(routedRes.cards[0].nodePath, 'Đạo hàm › Cực trị');
  assert.equal(routedRes.cards[1].nodeId, 't_tich_phan');
  assert.equal(routedRes.cards[1].nodePath, 'Tích phân');
});

// 5. detectDuplicates
test('detectDuplicates flags near-duplicates and does not false-positive distinct cards', () => {
  const existing = fc.addCardsBatch([
    {
      subjectKey: 'toan',
      nodeId: 'n1',
      front: 'Nêu định lý dấu hiệu 2 để tìm cực trị của hàm số tại x0?',
      back: 'A'
    },
    {
      subjectKey: 'toan',
      nodeId: 'n1',
      front: 'Công thức nguyên hàm của hàm số e^x là gì?',
      back: 'e^x + C'
    }
  ]);

  const candidates = [
    { front: 'Nêu **định lý** dấu hiệu 2 tìm cực trị của hàm số tại x0?' },
    { front: 'Tính diện tích hình phẳng giới hạn bởi hai đồ thị hàm số?' }
  ];

  const checked = fc.detectDuplicates(candidates, { subjectKey: 'toan', nodeId: 'n1', threshold: 0.65 });
  assert.equal(checked[0].isDuplicate, true);
  assert.equal(checked[0].duplicateOf, existing[0].id);
  assert.ok(checked[0].similarity >= 0.65);

  assert.equal(checked[1].isDuplicate, false);
  assert.equal(checked[1].duplicateOf, null);
});

// 6. packIntoChunks / unpackChunks <= 700 KB
test('packIntoChunks / unpackChunks splits large base64 payload into <= 700 KB chunks losslessly', () => {
  const bigImgA = 'data:image/jpeg;base64,' + 'A'.repeat(280 * 1024);
  const bigImgB = 'data:image/jpeg;base64,' + 'B'.repeat(280 * 1024);
  const bigImgC = 'data:image/jpeg;base64,' + 'C'.repeat(280 * 1024);
  const bigImgD = 'data:image/jpeg;base64,' + 'D'.repeat(280 * 1024);

  fc.addCardsBatch([
    { id: 'c_img_1', subjectKey: 'toan', nodeId: 'n1', front: 'Ảnh 1', back: 'OK 1', frontImage: bigImgA },
    { id: 'c_img_2', subjectKey: 'toan', nodeId: 'n1', front: 'Ảnh 2', back: 'OK 2', backImage: bigImgB },
    { id: 'c_img_3', subjectKey: 'ly', nodeId: 'n2', front: 'Ảnh 3', back: 'OK 3', frontImage: bigImgC },
    { id: 'c_img_4', subjectKey: 'hoa', nodeId: 'n3', front: 'Ảnh 4', back: 'OK 4', backImage: bigImgD }
  ]);
  fc.reviewCard('c_img_1', 3, { todayISO: '2026-12-24' });

  const snap = fc.getSyncSnapshot();
  const chunks = fc.packIntoChunks(snap, fc.MAX_CHUNK_BYTES);
  assert.ok(chunks.length >= 2, `Expected multiple chunks, got ${chunks.length}`);

  chunks.forEach((ch, idx) => {
    const bytes = fc.utf8ByteLength(JSON.stringify(ch));
    assert.ok(bytes <= fc.MAX_CHUNK_BYTES, `Chunk ${idx} exceeded 700 KB: ${bytes}`);
    assert.equal(ch.chunkCount, chunks.length);
    assert.equal(ch.chunkIndex, idx);
  });

  const unpacked = fc.unpackChunks(chunks[0], chunks.slice(1));
  assert.equal(unpacked.cards.length, 4);
  assert.equal(unpacked.cards.find((c) => c.id === 'c_img_1').frontImage.length, bigImgA.length);
  assert.equal(unpacked.cards.find((c) => c.id === 'c_img_4').backImage.length, bigImgD.length);
  assert.equal(unpacked.dailyReviews['2026-12-24'].reviewed, 1);
});

// 7. mergeRemote conflict resolution & tombstones
test('mergeRemote resolves conflicts by updatedAt and respects tombstones without resurrecting deleted cards', () => {
  const cKeepLocal = fc.addCard({ id: 'keep_local', subjectKey: 'toan', nodeId: 'n1', front: 'Local v2', back: 'B', createdAt: 1000, updatedAt: 5000 });
  const cTakeRemote = fc.addCard({ id: 'take_remote', subjectKey: 'toan', nodeId: 'n1', front: 'Local v1', back: 'B', createdAt: 1000, updatedAt: 2000 });
  const cDeleteRemote = fc.addCard({ id: 'del_remote', subjectKey: 'toan', nodeId: 'n1', front: 'Will delete', back: 'B', createdAt: 1000, updatedAt: 2000 });
  const cLocalDeleted = fc.addCard({ id: 'del_local', subjectKey: 'toan', nodeId: 'n1', front: 'Deleted locally', back: 'B', createdAt: 1000, updatedAt: 2000 });
  const delSnap = fc.deleteCard(cLocalDeleted.id);
  const localTombTs = JSON.parse(memStorage.get(fc.STORAGE_KEY)).tombstones[cLocalDeleted.id];

  fc.reviewCard(cKeepLocal.id, 3, { todayISO: '2026-12-24' });
  events.length = 0;

  const changed = fc.mergeRemote({
    updatedAt: 9000,
    settingsUpdatedAt: 9000,
    settings: { dailyNewLimit: 35, showHintByDefault: true, cramShuffle: false, lastSubjectKey: 'ly', lastNodeId: 'n_ly' },
    tombstones: {
      [cDeleteRemote.id]: 4000
    },
    dailyReviews: {
      '2026-12-24': { reviewed: 4, again: 1, hard: 1, good: 2, easy: 0 },
      '2026-12-23': { reviewed: 3, again: 0, hard: 1, good: 2, easy: 0 }
    },
    cards: [
      { id: cKeepLocal.id, subjectKey: 'toan', nodeId: 'n1', front: 'Remote OLD', back: 'B', createdAt: 1000, updatedAt: 3000 },
      { id: cTakeRemote.id, subjectKey: 'toan', nodeId: 'n1', front: 'Remote NEW', back: 'B', createdAt: 1000, updatedAt: 8000 },
      { id: cLocalDeleted.id, subjectKey: 'toan', nodeId: 'n1', front: 'Ghost resurrect', back: 'B', createdAt: 1000, updatedAt: localTombTs - 10 },
      { id: 'brand_new_remote', subjectKey: 'hoa', nodeId: 'n_hoa', front: 'Remote only', back: 'OK', createdAt: 7000, updatedAt: 7000 }
    ]
  });

  assert.equal(changed, true);
  assert.equal(fc.getCard(cKeepLocal.id).front, 'Local v2');
  assert.equal(fc.getCard(cTakeRemote.id).front, 'Remote NEW');
  assert.equal(fc.getCard(cDeleteRemote.id), null, 'remote tombstone should delete older local card');
  assert.equal(fc.getCard(cLocalDeleted.id), null, 'older remote card must not resurrect locally deleted card');
  assert.equal(fc.getCard('brand_new_remote').front, 'Remote only');
  assert.equal(fc.getSettings().dailyNewLimit, 35);
  assert.equal(fc.getDailyReviews('2026-12-24').reviewed, 4);
  assert.equal(fc.getDailyReviews('2026-12-23').reviewed, 3);
  assert.equal(events.length, 1);
  assert.equal(events[0].detail.reason, 'remote');
  assert.equal(events[0].detail.kind, 'remote');

  // Re-applying identical remote data should return false and emit nothing
  events.length = 0;
  const changedAgain = fc.mergeRemote({
    updatedAt: 9000,
    settingsUpdatedAt: 9000,
    tombstones: { [cDeleteRemote.id]: 4000 },
    cards: [{ id: delSnap.id, front: 'Ghost', back: 'B', updatedAt: localTombTs - 10 }]
  });
  assert.equal(changedAgain, false);
  assert.equal(events.length, 0);
});

// 8. exportData / importData round-trip
test('exportData / importData round-trip preserves cards, settings, tombstones & dailyReviews', () => {
  const c = fc.addCard({ subjectKey: 'ly', nodeId: 'n_ly', deckType: 'mistake', front: 'F', back: 'B', tags: ['nhiet'] });
  fc.updateSettings({ dailyNewLimit: 15, lastSubjectKey: 'ly' });
  fc.reviewCard(c.id, 4, { todayISO: '2026-12-24' });
  const cDel = fc.addCard({ subjectKey: 'ly', nodeId: 'n_ly', front: 'Del', back: 'B' });
  fc.deleteCard(cDel.id);

  const exported = fc.exportData();
  assert.equal(exported.version, 1);
  assert.equal(typeof exported.cards, 'object');
  assert.ok(!Array.isArray(exported.cards));

  // Wipe storage and re-import
  resetStore();
  assert.equal(fc.listCards().length, 0);
  const ok = fc.importData(exported);
  assert.equal(ok, true);
  assert.equal(fc.listCards().length, 1);
  assert.equal(fc.getCard(c.id).deckType, 'mistake');
  assert.equal(fc.getSettings().dailyNewLimit, 15);
  assert.equal(fc.getDailyReviews('2026-12-24').easy, 1);
});

// 9. hiddenNodeIds (Manage Flashcard Decks without modifying Mastery)
test('hiddenNodeIds hide/unhide/clear, dedupe, export/import & mergeRemote', () => {
  assert.deepEqual(fc.getHiddenNodeIds(), []);
  fc.hideNodes(['node_exam_1', 'node_exam_2', 'node_exam_1', fc.ORPHAN_NODE_ID, '  ']);
  assert.deepEqual(fc.getHiddenNodeIds(), ['node_exam_1', 'node_exam_2']);
  assert.equal(fc.isNodeHidden('node_exam_1'), true);
  assert.equal(fc.isNodeHidden('node_other'), false);
  assert.equal(fc.isNodeHidden(fc.ORPHAN_NODE_ID), false);

  // Round-trip export/import preserves hiddenNodeIds
  const exported = fc.exportData();
  assert.deepEqual(exported.settings.hiddenNodeIds, ['node_exam_1', 'node_exam_2']);
  resetStore();
  assert.deepEqual(fc.getHiddenNodeIds(), []);
  fc.importData(exported);
  assert.deepEqual(fc.getHiddenNodeIds(), ['node_exam_1', 'node_exam_2']);

  // Unhide subset
  fc.unhideNodes(['node_exam_1']);
  assert.deepEqual(fc.getHiddenNodeIds(), ['node_exam_2']);

  // Newer remote settings override hiddenNodeIds cleanly
  const changed = fc.mergeRemote({
    updatedAt: Date.now() + 5000,
    settingsUpdatedAt: Date.now() + 5000,
    settings: { dailyNewLimit: 20, hiddenNodeIds: ['node_remote_only', 'node_remote_only'] }
  });
  assert.equal(changed, true);
  assert.deepEqual(fc.getHiddenNodeIds(), ['node_remote_only']);

  // Clear all
  fc.clearHiddenNodes();
  assert.deepEqual(fc.getHiddenNodeIds(), []);
});

// 10. Binary Quên/Nhớ support: isCardEverForgotten & markCardForgotten (preserve SM-2 schedule)
test('isCardEverForgotten & markCardForgotten track forgotten cards without altering SM-2 schedule', () => {
  const today = '2026-12-27';
  const cFresh = fc.addCard({ subjectKey: 'ly', nodeId: 'n_ly', front: 'Thang Celsius?', back: '$T = t + 273$' });
  const cMaster = fc.addCard({ subjectKey: 'ly', nodeId: 'n_ly', front: 'Nhiệt dung riêng?', back: '$Q = mc\\Delta t$' });

  assert.equal(fc.isCardEverForgotten(cFresh), false);
  assert.equal(fc.isCardEverForgotten(cMaster), false);

  // Review cMaster as Good (Nhớ = 3) so it gets scheduled ahead
  const r = fc.reviewCard(cMaster.id, 3, { todayISO: today });
  assert.equal(r.srs.interval, 1);
  assert.equal(r.srs.repetitions, 1);
  assert.equal(r.srs.dueDate, '2026-12-28');
  assert.equal(fc.isCardEverForgotten(r.card), false);

  // Mark cMaster forgotten in Cram mode -> lapses increments, SM-2 schedule stays intact
  const marked = fc.markCardForgotten(cMaster.id);
  assert.equal(marked.srs.lapses, 1);
  assert.equal(marked.srs.interval, 1);
  assert.equal(marked.srs.repetitions, 1);
  assert.equal(marked.srs.easeFactor, r.srs.easeFactor);
  assert.equal(marked.srs.dueDate, '2026-12-28');
  assert.equal(marked.srs.lastReviewedAt, r.srs.lastReviewedAt);
  assert.equal(fc.isCardEverForgotten(marked), true);
  assert.ok(marked.updatedAt > r.card.updatedAt, 'updatedAt must bump for cloud sync');
  assert.ok(events.some((e) => e.type === fc.EVENT_NAME && e.detail.reason === 'forgot'));

  // Marking a fresh card forgotten in Cram keeps it new (no dueDate/lastReviewedAt mutation) yet ever-forgotten
  const markedFresh = fc.markCardForgotten(cFresh.id);
  assert.equal(markedFresh.srs.lapses, 1);
  assert.equal(markedFresh.srs.dueDate, '');
  assert.equal(markedFresh.srs.lastReviewedAt, 0);
  assert.equal(fc.isCardNew(markedFresh), true);
  assert.equal(fc.isCardEverForgotten(markedFresh), true);

  // dailyReviews untouched by markCardForgotten
  const day = fc.getDailyReviews(today);
  assert.equal(day.reviewed, 1);
  assert.equal(day.again, 0);
  assert.equal(day.good, 1);

  // Non-existent card returns null safely
  assert.equal(fc.markCardForgotten('missing_id'), null);
});

console.log(`\nALL ${passed} FLASHCARD UNIT TESTS PASSED!`);
