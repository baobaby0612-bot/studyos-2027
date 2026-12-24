# Phase 1: Lõi dữ liệu Flashcard, SM-2 Engine, Parser JSON AI, Đồng bộ Cloud & Sao lưu `.json`

> **Thuộc lộ trình**: [`megaplan-flashcards.md`](./megaplan-flashcards.md) (Phase **1 / 6**)
> **Mục tiêu**: Xây dựng toàn bộ tầng dữ liệu độc lập (`flashcards-store.js`), thuật toán lặp lại ngắt quãng SM-2, bộ phân tích JSON AI chịu lỗi LaTeX, đồng bộ Firestore chia mảnh `<= 700 KB` (Web SDK + NativeBridge), xuất/nhập `.json` tương thích ngược và bộ unit test tự động.

---

## 1. Phạm vi tệp tạo mới & chỉnh sửa

- **[NEW] `flashcards-store.js`** — expose `window.StudyOSFlashcards` (và `module.exports` cho Node test).
- **[NEW] `scripts/test-flashcards.mjs`** — unit test Node tự động cho toàn bộ logic cốt lõi.
- **[MODIFY] `sync.js`** — tích hợp đồng bộ 2 chiều doc `flashcards` (+ mảnh `flashcards_c1..cN <= 700 KB`), theo đúng mẫu `exam_extracts` (~dòng 596 & ~1144), hỗ trợ cả Web SDK lẫn Android NativeBridge.
- **[MODIFY] `app.js`** — tích hợp xuất/nhập trường `flashcards` tương thích ngược trong `#btn-export-json` và `#input-import-json` (theo đúng mẫu `journal` / `examExtracts` ở ~dòng 7113–7180).
- **[MODIFY] `index.html`** — thêm `<script src="flashcards-store.js?v=1"></script>` ngay sau `mastery-store.js` (trước `sync.js`), tăng `?v=N` cho `sync.js` và `app.js`.

---

## 2. Yêu cầu kỹ thuật chi tiết

### 2.1. `flashcards-store.js`
1. **Hằng số & Lưu trữ độc lập**:
   - `STORAGE_KEY = 'studyos_flashcards_v1'` (tuyệt đối không ghi vào `state`/`studyos_2027_v1`).
   - `EVENT_NAME = 'studyos:flashcards-changed'`.
   - `MAX_CHUNK_BYTES = 700 * 1024`.
   - `DECK_TYPES = ['theory', 'mistake']`.
   - Phát `CustomEvent(EVENT_NAME, { detail: { reason } })` mỗi khi dữ liệu cục bộ thay đổi (không phát lặp khi đang áp remote sync).
2. **CRUD & Chuẩn hóa**:
   - `normalizeCard(raw)`, `getCard(id)`, `listCards(filters)`.
   - `addCard(input)`, `addCardsBatch(inputs)`, `updateCard(id, patch)`, `deleteCard(id)` (ghi `tombstones[id] = now`), `restoreCardSnapshot(snapshot)` (phục vụ Toast Undo 5s).
   - `moveCardToNode(cardId, subjectKey, nodeId, nodePathHint)`.
   - `findBySourceRef(sourceRef)` (phục vụ chống trùng khi tạo Flashcard 1 chạm từ Đề thi).
3. **Thuật toán SM-2 (`reviewCard`, `previewIntervals`, `isCardDue`)**:
   - `quality`: `1` (Quên / Again), `2` (Khó / Hard), `3` (Ổn / Good), `4` (Dễ / Easy).
   - Công thức chuẩn:
     - `quality === 1`: `repetitions = 0`, `interval = 0` (hoặc ôn lại ngay trong phiên & hẹn `dueDate = today`), tăng `lapses`, giảm `easeFactor` nhẹ (`-0.2`, sàn `1.3`).
     - `quality === 2`: lần đầu `interval = 1`, nếu đã lặp `interval = max(1, round(interval * 1.2))`, `easeFactor = max(1.3, ef - 0.15)`.
     - `quality === 3`: lần 1 → `1` ngày, lần 2 → `6` ngày, sau đó `round(interval * ef)`.
     - `quality === 4`: lần 1 → `4` ngày, lần 2 → `10` ngày, sau đó `round(interval * ef * 1.3)`, `easeFactor += 0.15`.
   - Cập nhật `dailyReviews[todayISO]` (`reviewed`, `again`, `hard`, `good`, `easy`) và hàm `getStreak(todayISO)`.
   - `previewIntervals(card, todayISO)` trả nhãn ngắn (`Ngay`, `1n`, `4n`, `6n`, `12n`...) để hiển thị trên 4 nút đánh giá.
4. **Thống kê & Rollup theo cây 4 tầng `StudyOSMastery`**:
   - `getBranchStats(subjectKey, nodeId, { includeDescendants = true, deckType = 'all', masteryTree })`: trả `{ total, theoryCount, mistakeCount, dueCount, newCount, masteredCount }`.
   - `getOrphanCards(subjectKey, masteryTree)`: trả danh sách thẻ có `nodeId` không còn tồn tại trong cây `masteryTree[subjectKey]` (hoặc `nodeId === ''`).
   - `getTotalDueCount(todayISO)`: tổng thẻ đến hạn toàn bộ các môn (cho badge Sidebar & Tab Hôm nay).
   - `getDueQueue({ subjectKey, nodeId, includeDescendants, deckType, todayISO, masteryTree })`.
5. **Bộ phân tích & tự sửa JSON từ AI (`parseAiFlashcardsJson`)**:
   - Tự bóc khối JSON trong fence ```` ```json ... ``` ```` hoặc tìm cặp `{...}` / `[...]` ngoài cùng khi AI kèm lời giải thích.
   - Tự sửa backslash LaTeX đơn bị thoát sai trong chuỗi JSON (ví dụ `\frac` → `\\frac`, `\sqrt`, `\alpha`, `\beta`, `\Rightarrow`, `\le`, `\ge`, `\int`, `\sum`, `\lim`, `\vec`, `\mathbb`, `\text`, `\left`, `\right`...) nhưng không phá `\n`, `\t`, `\"`, `\\`.
   - Chấp nhận cả `{ cards: [...] }` lẫn mảng `[...]` trực tiếp; chuẩn hóa `deckType` (`'theory' | 'mistake'`), `subtopic`, `front`, `back`, `hint`, `tags`.
   - Trả `{ ok, cards, warnings, errors, repaired }`.
6. **Phát hiện trùng lặp (`detectDuplicates`)**:
   - Chuẩn hóa chuỗi (lowercase, bỏ dấu/khoảng trắng thừa, bỏ ký tự markdown nhẹ) rồi so khớp Jaccard token/trigram với thẻ đã có trong cùng môn/nhánh; gắn `duplicateOf` + `similarity`.
7. **Đồng bộ chia mảnh & Hợp nhất xung đột**:
   - `getSyncSnapshot()`, `packIntoChunks(snapshot, maxBytes = MAX_CHUNK_BYTES)`, `unpackChunks(mainDoc, extraDocs)`.
   - `mergeRemote(unpacked)`: so sánh `updatedAt` và `tombstones` từng thẻ để merge 2 thiết bị an toàn, giữ bản mới hơn, không làm hồi sinh thẻ đã xóa.
   - `exportData()` / `importData(payload)` cho file `.json` sao lưu.

### 2.2. `sync.js`
- Khai báo `flashcardsPushTimer`, `flashcardsApplying`, `flashcardsLastStamp`.
- Bổ sung nhánh pull/seed `flashcards` & `flashcards_c*` trong hàm pull NativeBridge (đúng mẫu `exam_extracts` ~dòng 596).
- Bổ sung `pushFlashcardsToCloud()`, `scheduleFlashcardsPush()`, `readFlashcardsDoc()`, `applyRemoteFlashcards()`, `startFlashcardsSync()` (đúng mẫu `exam_extracts` ~dòng 1144–1240).
- Lắng nghe `window.addEventListener('studyos:flashcards-changed', ...)` để gọi `scheduleFlashcardsPush()`.
- Bổ sung dọn timer/listener nếu có và gọi `startFlashcardsSync()` cùng chỗ với `startExamExtractsSync()`.

### 2.3. `app.js`
- Trong `#btn-export-json`: đính kèm `...(window.StudyOSFlashcards ? { flashcards: window.StudyOSFlashcards.exportData() } : {})`.
- Trong `#input-import-json`: tách `flashcards: importedFlashcards` khỏi `importedState` để không ghi nhầm vào `state`/`studyos_2027_v1`, gọi `window.StudyOSFlashcards.importData(importedFlashcards)` nếu có.

---

## 3. Kế hoạch kiểm thử (Verification)

1. `node --check flashcards-store.js && node --check sync.js && node --check app.js`
2. Chạy `node scripts/test-flashcards.mjs` — kiểm chứng xanh 100% các nhóm test:
   - CRUD + tombstone + undo restore.
   - SM-2 cả 4 mức `1..4`, sàn `easeFactor = 1.3`, `lapses`, `dueDate`, `previewIntervals`, Streak.
   - Rollup cây 4 tầng (cả `includeDescendants: true` & `false`) và orphan fallback khi node bị xóa.
   - `parseAiFlashcardsJson`: JSON sạch, JSON bọc Markdown kèm text thừa, JSON chứa LaTeX single backslash `\frac{1}{\sqrt{2}}` / `\Rightarrow`, mảng thuần, JSON lỗi trả thông báo tiếng Việt rõ ràng.
   - `detectDuplicates`: phát hiện thẻ gần giống và không báo nhầm thẻ khác nghĩa.
   - `packIntoChunks` / `unpackChunks`: dữ liệu lớn giả lập (có ảnh base64) chia nhiều mảnh đều `<= 700 KB` UTF-8 và giải nén tròn vẹn.
   - `mergeRemote`: merge 2 thiết bị theo `updatedAt` và tôn trọng `tombstones`.
3. Xác nhận `index.html` nạp đúng thứ tự và đã tăng `?v=N`.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy triển khai Phase 1 của hệ thống Flashcard Thông minh cho StudyOS 2027.
Đọc AGENTS.md, docs/plans/megaplan-flashcards.md và docs/plans/fc-phase-1-store-sm2-sync.md trước khi sửa code.
Nhiệm vụ chính:
1. Tạo flashcards-store.js (window.StudyOSFlashcards + module.exports) theo đúng hợp đồng dữ liệu: studyos_flashcards_v1, CRUD + tombstones, SM-2 engine + Streak, rollup cây 4 tầng StudyOSMastery + orphan fallback, parseAiFlashcardsJson tự sửa backslash LaTeX, detectDuplicates, packIntoChunks/unpackChunks <= 700 KB, mergeRemote, exportData/importData.
2. Tích hợp đồng bộ 2 chiều doc flashcards (+ mảnh flashcards_c*) vào sync.js (Web SDK + Android NativeBridge, theo đúng mẫu exam_extracts).
3. Tích hợp xuất/nhập field flashcards tương thích ngược trong app.js (tách khỏi state/studyos_2027_v1).
4. Nạp flashcards-store.js?v=1 vào index.html đúng thứ tự và tăng ?v=N cho sync.js, app.js.
5. Tạo và chạy scripts/test-flashcards.mjs cùng node --check cho mọi file JS đã sửa.
Sau khi hoàn tất: cập nhật AGENTS.md (file/schema mới & trạng thái Phase 1), tự động git commit + git push origin main, và in sẵn nguyên văn Prompt mở phiên Phase 2.
```
