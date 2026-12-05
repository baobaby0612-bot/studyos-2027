# Phase 1: Engine lõi Bộ đề, Nhận diện thông minh & Đồng bộ 2 chiều (`mastery-store.js`, `app.js`)

- **Phạm vi**: Mở rộng engine [`mastery-store.js`](../../mastery-store.js) (`window.StudyOSMastery`) để hỗ trợ 3 loại node (`topic`, `exam_set`, `exam`), bộ phân loại tiếng Việt an toàn với sách lai, tạo nhanh bộ `N` đề, chuyển đổi dữ liệu cũ có sẵn, rollup thống kê bộ đề (số đề đã làm, điểm TB, điểm cao nhất) và đồng bộ 2 chiều với [`app.js`](../../app.js) (`state.exams` ↔ `state.mastery`, badge nguồn sách ở Bảng luyện đề, mở biểu đồ theo loại đề).
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Không (Phase khởi đầu).

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 1 của lộ trình Hợp nhất Bộ đề luyện thi vào Bản đồ Chuyên đề theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-mastery-exam-sets.md và docs/plans/exam-phase-1-store-sync.md.
2. Triển khai trọn vẹn Phase 1 trong mastery-store.js, app.js và tăng ?v=... trong index.html.
3. Chạy node --check mastery-store.js && node --check app.js, viết và chạy Node unit test xác minh bộ phân loại tiếng Việt (bộ đề thuần + sách lai + không nhận nhầm "Chuyên đề 1"), tạo nhanh N đề, chuyển đổi dữ liệu có sẵn, rollup thống kê TB/Cao nhất, đồng bộ 2 chiều lưu/xóa đề giữa state.exams và state.mastery, và kiểm tra qua HTTP server cục bộ trên Desktop + Mobile 360px.
4. Cập nhật AGENTS.md và đánh dấu [x] Phase 1 trong docs/plans/megaplan-mastery-exam-sets.md.
5. Tự động git commit và git push origin main, rồi in nguyên văn Prompt mở phiên của Phase 2 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. `window.StudyOSMastery` chuẩn hóa tương thích ngược 100% mọi node cũ (`nodeKind: 'topic'`), bảo toàn toàn bộ dữ liệu cũ và hỗ trợ thêm `nodeKind`, `examCategoryId`, `examId`, `examDuration`, `examSubject`, `viewMode`.
2. Bộ phân loại tiếng Việt `classifyNodeKind` nhận diện chính xác Bộ đề & Đề thi trong cả sách luyện đề thuần lẫn sách lai (*Sách tư duy giải đề toán*), tuyệt đối không nhận nhầm `"Chuyên đề 1"`, `"Vấn đề 2"`, `"Chương 3"`, `"Dạng 4"` thành đề thi.
3. Các API lõi (`resolveExamContext`, `ensureExamCategoryForNode`, `getLinkedExam`, `suggestLevelFromScore`, `syncExamToMasteryNode`, `unlinkDeletedExam`, `setNodeKind`, `convertSubtreeToExamSet`, `generateBatchExams`, `clearCategoryReferences`, rollup `getNodeMetrics`/`getSubjectMetrics`) hoạt động chính xác và đạt 100% Node unit test.
4. Lưu đề / chấm điểm / sửa đề / xóa đề ở [`app.js`](../../app.js) giữ trọn vẹn `masteryRef` & `hsgInboxId`, phát `studyos:exam-saved` và `studyos:exam-deleted`, tự đồng bộ 2 chiều về `state.mastery`, hiển thị badge `📘 Tên bộ đề` trên Bảng luyện đề và hỗ trợ `window.openAnalyticsForCategory(subjectKey, categoryId)`.
5. Giao diện hiện tại vẫn chạy ổn định 0 lỗi Console trước khi bật UI Lưới/Thẻ đề mới ở Phase 2.

---

## Đặc tả kỹ thuật chi tiết

### 1. `[MODIFY] mastery-store.js`

#### A. Hằng số & Chuẩn hóa node (`normalizeNode`)
- Bổ sung hằng số:
  ```js
  const VALID_NODE_KINDS = new Set(['topic', 'exam_set', 'exam']);
  const VALID_VIEW_MODES = new Set(['list', 'grid']);
  ```
- Trong `normalizeNode(node, depth = 1)`:
  - `nodeKind`: giữ nếu thuộc `VALID_NODE_KINDS`, ngược lại mặc định `'topic'`.
  - Sau khi chuẩn hóa `subtopics`: nếu `target.subtopics.length > 0 && target.nodeKind === 'exam'`, tự hạ an toàn về `'exam_set'` hoặc `'topic'` (không bao giờ làm mất con). Nếu `depth >= MAX_DEPTH && target.nodeKind === 'exam_set'`, tự ép về `'topic'` hoặc `'exam'` tùy ngữ cảnh (cấp 4 không thể chứa con).
  - `examCategoryId`: `typeof target.examCategoryId === 'string' ? target.examCategoryId : ''`.
  - `examId`: `typeof target.examId === 'string' ? target.examId : ''`.
  - `examDuration`: `Math.max(0, Math.round(Number(target.examDuration) || 0))`.
  - `examSubject`: `typeof target.examSubject === 'string' ? target.examSubject : ''`.
  - `viewMode`: `VALID_VIEW_MODES.has(target.viewMode) ? target.viewMode : 'list'`.

#### B. Bộ phân loại tiếng Việt thông minh `classifyNodeKind(name, opts)`
- Tham số: `name` (string), `opts = { hasChildren: false, childKinds: [], parentKind: 'topic' }`.
- Chuẩn hóa: `raw = String(name || '').normalize('NFC').trim()`, `lower = raw.toLowerCase().replace(/\s+/g, ' ')`.
- **Guard âm tính (chặn nhận nhầm sách lai & chuyên đề)**:
  - Khớp đầu câu hoặc cụm mạnh của chuyên đề lý thuyết:
    `TOPIC_GUARD_RE = /^(?:chuyên\s*đề|vấn\s*đề|chương|bài\s*(?:giảng|học|tập)|dạng|lý\s*thuyết|phương\s*pháp|chủ\s*đề|mục\s*lục|tuần|buổi|phần\s*lý\s*thuyết|tổng\s*hợp\s*kiến\s*thức)\b/i`
  - Và cụm sách lai như `"sách tư duy giải đề..."`, `"tư duy giải đề..."`, `"bí quyết giải đề..."`, `"hướng dẫn giải đề..."`, `"chữa đề..."` không được coi là 1 đề thi lẻ (`'exam'`).
- **Quy tắc khi `hasChildren === false` (node lá)**:
  1. Nếu khớp `TOPIC_GUARD_RE` (trừ trường hợp `"Phần ... Đề số 01"`) → trả về `'topic'`.
  2. Khớp `EXAM_LEAF_RE`:
     - `^đề\s*(?:số|thi(?:\s*thử)?|luyện(?:\s*tập)?|minh\s*họa|tổng\s*ôn|kiểm\s*tra|ôn\s*tập|giữa\s*k[ìỳ]|cuối\s*k[ìỳ]|hsg|sở|trường|tham\s*khảo|chuẩn|phát\s*triển|thực\s*chiến|tự\s*luyện)?\s*(?:#|số\s*)?\d+\b`
     - `^(?:test|mock(?:\s*exam)?|exam)\s*#?\s*\d+\b`
     - `^đề\s+(?:thi\s*thử|minh\s*họa|giữa\s*k[ìỳ]|cuối\s*k[ìỳ]|sở|trường|tham\s*khảo)\b`
     - Hoặc nằm trực tiếp dưới cha có `parentKind === 'exam_set'` và không trùng `TOPIC_GUARD_RE` (VD tên ngắn kiểu `"01"`, `"Đề Sở Hà Nội"`, `"Đề cuối kì 1"`) → trả về `'exam'`.
  3. Ngược lại → `'topic'`.
- **Quy tắc khi `hasChildren === true` (node nhánh)**:
  1. Dựa vào `childKinds` (mảng kind của các con trực tiếp): nếu `childKinds.length >= 2`:
     - Đếm số con `'exam'` (`examChildren`) và số con `'topic'`/`'exam_set'`.
     - Nếu `examChildren / childKinds.length >= 0.6` (và `examChildren >= 2`) → `'exam_set'`.
  2. Nếu không đạt ngưỡng tỷ lệ (ví dụ sách lai có 5 chương chuyên đề + 10 đề ở ngang hàng hoặc nằm trong 1 chương con) → kiểm tra `EXAM_SET_NAME_RE = /(?:^bộ\s*\d*\s*đề|\b\d+\s*đề\b|thực\s*chiến\s*luyện\s*đề|tuyển\s*tập\s*đề|kho\s*đề|ngân\s*hàng\s*đề|sách\s*luyện\s*đề|bộ\s*đề\s*(?:cuối\s*k[ìỳ]|giữa\s*k[ìỳ]|minh\s*họa|tổng\s*ôn|thi\s*thử))/i` (chỉ áp dụng khi KHÔNG có từ khóa sách lai thuần chuyên đề kiểu `"chuyên đề"` chiếm đa số con `'topic'`).
     - Cụ thể: với *"Sách tư duy giải đề toán"* chứa 4 chương `topic` + 1 nhánh `Bộ đề thực chiến` (`exam_set`), nhánh gốc vẫn giữ `'topic'` (tính `isHybrid = true` qua metrics), còn nhánh `Bộ đề thực chiến` thành `'exam_set'`. Với *"Thực chiến luyện đề hóa"* chứa 40 `"Đề số 01..40"` → `'exam_set'`.

#### C. API Bộ đề & Đồng bộ 2 chiều
1. **`getLinkedExam(node)`**:
   - Tra `state.exams` theo `node.examId` (hoặc fallback tìm `ex.masteryRef?.nodeId === node.id`). Trả về object `exam` hoặc `null`.
2. **`suggestLevelFromScore(totalScore, maxScore, subject)`**:
   - Kiểm tra `score = Number(totalScore)`, nếu không hợp lệ trả về `0`.
   - Nếu `subject === 'hsg'` hoặc `Number(maxScore) >= 18`: `< 13` → `1` (`Còn yếu`), `< 16.5` → `2` (`Tạm ổn`), `>= 16.5` → `3` (`Vững`).
   - Mặc định (thang 10): `< 7.0` → `1` (`Còn yếu`), `< 8.5` → `2` (`Tạm ổn`), `>= 8.5` → `3` (`Vững`). (Nếu `maxScore` khác 10 và khác 20 thì quy đổi tỷ lệ về thang 10 trước khi so ngưỡng `<7 / <8.5 / >=8.5`).
3. **`resolveExamSubject(subId, node, ancestors)`**:
   - Ưu tiên `node?.examSubject` → tổ tiên gần nhất có `examSubject` → `subId` nếu thuộc `['hsg', 'toan', 'ly', 'hoa']` → fallback `'toan'`.
4. **`resolveExamContext(subId, nodeId)`**:
   - Tìm node qua `findNode(nodeId, subId)`.
   - Duyệt `ancestors` từ gần nhất lên gốc để tìm:
     - `setNode`: tổ tiên gần nhất có `nodeKind === 'exam_set'` (nếu không có, lấy tổ tiên cấp 1 nếu node không ở cấp 1).
     - `duration`: `node.examDuration` > tổ tiên có `examDuration > 0` > `SUBJECTS[examSubject]?.defaultTime` > `50`.
     - `categoryId`: `setNode?.examCategoryId` (kiểm tra vẫn tồn tại trong `state.examCategories`), hoặc tổ tiên có `examCategoryId`, hoặc `getDefaultCategoryIdForSubject(examSubject)`.
     - `displayName`: nếu có `setNode` và tên `node.name` chưa chứa `normOutlineName(setNode.name)` → `${setNode.name} — ${node.name}`, ngược lại giữ `node.name`.
     - `linkedExam`: `getLinkedExam(node)`.
5. **`ensureExamCategoryForNode(subId, nodeId, opts)`**:
   - Tìm node qua `findNode(nodeId, subId)`.
   - Nếu `node.examCategoryId` đang trỏ tới một category hợp lệ trong `state.examCategories` → trả về category đó.
   - Tìm trong `state.examCategories` theo `masterySetNodeId === node.id` hoặc trùng `normOutlineName(c.name) === normOutlineName(node.name)`.
   - Nếu chưa có → tạo mới `{ id: 'cat_' + safeUid(), name: node.name.trim(), color, masterySetNodeId: node.id, masterySubjectId: found.subject.id }` đẩy vào `state.examCategories`.
   - Gán `node.examCategoryId = cat.id` (nếu `cat.masterySetNodeId` trống và node là `exam_set`, có thể gắn liên kết), lưu nếu `!opts?.skipSave`, gọi `root.refreshCategorySelects?.()`.
6. **`syncExamToMasteryNode(exam, opts)`**:
   - Tìm `ref = exam?.masteryRef`; nếu không có `ref?.nodeId`, fallback quét tìm node có `examId === exam.id`.
   - Nếu tìm thấy node:
     - Gán `node.examId = exam.id`.
     - Nếu `node.nodeKind !== 'exam'` và `!node.subtopics?.length`, nâng thành `'exam'`.
     - Nếu `exam.pending`: đặt `node.status = 'in_progress'` (nếu chưa có điểm trước đó thì giữ `level = 0` hoặc giữ nguyên).
     - Nếu đã chấm (`!exam.pending && exam.totalScore !== null && exam.totalScore !== undefined`):
       - Đặt `node.status = 'done'`.
       - Tính `suggested = suggestLevelFromScore(exam.totalScore, exam.maxScore, exam.subject)`.
       - Cập nhật `node.level = suggested` nếu đây là lần đầu gắn điểm (`!prevExamId` hoặc `prevPending`) HOẶC điểm số thực tế vừa thay đổi so với lần đồng bộ trước (`node._lastSyncedScore !== exam.totalScore`) — ghi nhận nhẹ hoặc giữ so sánh thông minh để nếu người dùng chỉnh tay `level` rồi chỉ sửa ghi chú thì không bị ép ghi đè! *(Lưu ý: dùng biến runtime hoặc kiểm tra xem người dùng chỉ sửa note/level từ bên ngoài; không lưu thêm rác dài dòng vào JSON nếu không cần, chỉ lưu `examId`, `status`, `level` sạch trên node).*
     - Gọi `commitMutation({ action: 'exam-sync', subjectId: found.subject.id, nodeId: node.id, examId: exam.id }, opts)`.
7. **`unlinkDeletedExam(exam, opts)`**:
   - Tìm node theo `exam?.masteryRef?.nodeId` hoặc quét toàn bộ cây `state.mastery` tìm node có `examId === exam.id`.
   - Reset `node.examId = ''`, `node.status = 'todo'`, `node.level = 0` (giữ nguyên `name`, `note`, `link`, `directSeconds`, `examDuration`).
   - Gọi `commitMutation({ action: 'exam-unlink', subjectId: found.subject.id, nodeId: node.id }, opts)`.
8. **`setNodeKind(subId, nodeId, newKind, opts)`**:
   - Validate `VALID_NODE_KINDS.has(newKind)`.
   - Nếu `newKind === 'exam'` mà node đang có `subtopics.length > 0` → `{ ok: false, reason: 'HAS_CHILDREN' }`.
   - Nếu `newKind === 'exam_set'` mà `found.depth >= MAX_DEPTH` → `{ ok: false, reason: 'MAX_DEPTH' }`.
   - Cập nhật `node.nodeKind = newKind`; nếu `newKind === 'exam_set'` và `opts?.autoCreateCategory !== false`, gọi `ensureExamCategoryForNode(subId, nodeId, { skipSave: true })`.
9. **`convertSubtreeToExamSet(subId, nodeId, opts)`**:
   - Tìm node nhánh (`depth < MAX_DEPTH`).
   - Phân tích toàn bộ con trực tiếp (và cháu nếu có nhánh con):
     - Đếm `examCandidates` (con lá khớp `classifyNodeKind` là `'exam'`, hoặc tất cả con lá không trúng `TOPIC_GUARD_RE` nếu `opts.forceAllLeaves`), `topicKept`.
   - Nếu `opts?.dryRun`: trả về `{ ok: true, dryRun: true, targetSetName: node.name, totalChildren: subs.length, examCandidates, topicKept, willCreateCategory }`.
   - Nếu thực thi (`!opts?.dryRun`): đặt `node.nodeKind = 'exam_set'`, gán `child.nodeKind = 'exam'` cho các ứng viên (vẫn giữ `'topic'` cho các chương chuyên đề nếu là sách lai!), gọi `ensureExamCategoryForNode`, lưu & phát `studyos:mastery-changed`.
10. **`generateBatchExams(subId, parentId, config, opts)`**:
    - `config = { setName, prefix = 'Đề số', startNum = 1, count = 10, padDigits = 2, duration = 0, examSubject = '', categoryId = '', autoCreateCategory = true }`.
    - Kiểm tra `count` trong khoảng `1..200`.
    - Nếu không có `parentId`: tạo node Bộ đề mới (`nodeKind: 'exam_set'`, `name: setName.trim()`) ở cấp 1 (`depth = 1`), các đề nằm ở cấp 2 (`depth = 2`).
    - Nếu có `parentId`: tìm cha (`depth < MAX_DEPTH`), chuyển cha sang `'exam_set'` (nếu cha đang là `'topic'` không có con hoặc nhánh chứa đề, hoặc cho phép tạo nhánh Bộ đề con nếu user muốn), gắn `examCategoryId` theo `categoryId` hoặc tự tạo mới.
    - Sinh danh sách tên `${prefix.trim()} ${String(num).padStart(padDigits, '0')}`. Bỏ qua trùng tên qua `normOutlineName` với con đã có trong bộ đề để có thể "Sinh thêm đề" tiếp nối mà không trùng.
    - Trả về `{ ok: true, setNode, createdCount, skippedCount, categoryId }`.
11. **`clearCategoryReferences(catId, opts)`**:
    - Duyệt toàn bộ `state.mastery`, nếu node có `examCategoryId === catId` thì xóa về `''`, phát notify nếu có thay đổi.
12. **Nâng cấp `getNodeMetrics(node, depth)` & `getSubjectMetrics(sub)`**:
    - Với lá `nodeKind === 'exam'`:
      - Đọc `linked = getLinkedExam(node)` (nếu có).
      - `isGraded = Boolean(linked && !linked.pending && linked.totalScore !== null && linked.totalScore !== undefined)`.
      - `isPending = Boolean(linked && linked.pending)`.
      - Cập nhật thêm các trường:
        `examCount: 1`, `examDoneCount: isGraded ? 1 : 0`, `examPendingCount: isPending ? 1 : 0`, `examScoreSum: isGraded ? Number(linked.totalScore) : 0`, `examAvgScore: isGraded ? Number(linked.totalScore) : null`, `examBestScore: isGraded ? Number(linked.totalScore) : null`, `topicLeafCount: 0`, `isHybrid: false`.
    - Với lá `nodeKind === 'topic'`:
      - `topicLeafCount: 1`, `examCount: 0`, `examDoneCount: 0`, `examPendingCount: 0`, `examScoreSum: 0`, `examAvgScore: null`, `examBestScore: null`, `isHybrid: false`.
    - Với nhánh cha (`children.length > 0`):
      - Cộng dồn `examCount`, `examDoneCount`, `examPendingCount`, `examScoreSum`, `topicLeafCount`, tính `examAvgScore = examDoneCount > 0 ? round2(examScoreSum / examDoneCount) : null`, `examBestScore = max(...)` và `isHybrid = topicLeafCount > 0 && examCount > 0`.
      - Đồng thời vẫn giữ đầy đủ `pct`, `derivedLevel`, `derivedStatus`, `leafCount`, `strongLeafCount`, `doneLeafCount`, `totalSeconds` để tương thích 100% với code cũ.
    - `getSubjectMetrics(sub)` cũng cộng dồn `examCount`, `examDoneCount`, `examPendingCount`.
13. **Cập nhật `deleteNode` & `updateNode` & Event Listeners**:
    - Trong `deleteNode`: trước khi `splice`, gọi helper gỡ `masteryRef` trên `state.exams` có `masteryRef.nodeId` nằm trong `deletedIds` (nhưng **không** xóa bản ghi điểm khỏi `state.exams`).
    - Trong `updateNode`: hỗ trợ patch `nodeKind`, `examCategoryId`, `examDuration`, `examSubject`, `viewMode`. Nếu đổi tên 1 node có `examCategoryId` trỏ tới category có `masterySetNodeId === node.id`, tự cập nhật `cat.name` theo nếu tên category trước đó khớp tên cũ của node.
    - Đăng ký listener `studyos:exam-saved` → `syncExamToMasteryNode(e.detail?.exam, { source: 'exam-sync' })` (chỉ chạy nếu `e.detail?.exam?.masteryRef` hoặc tìm thấy node có `examId === exam.id`) và `studyos:exam-deleted` → `unlinkDeletedExam(e.detail?.exam, { source: 'exam-sync' })`.

---

### 2. `[MODIFY] app.js`

1. **Biến module `let activeExamMasteryRef = null;`**:
   - Trong `openExamModal(exam = null, preset = null)`:
     - Gán `activeExamMasteryRef = exam?.masteryRef ? { ...exam.masteryRef } : (preset?.masteryRef ? { ...preset.masteryRef } : null)`.
     - Hiển thị/ẩn banner nguồn sách `#exam-mastery-link-banner` ngay trên đầu `#form-exam` (tự inject nếu chưa có): khi `activeExamMasteryRef` tồn tại, hiện thông tin `"📘 Đang lưu điểm cho mục trong Bản đồ Chuyên đề"`.
     - Khi thay đổi `#exam-subject` cho đề đang tạo mới: nếu không có `preset` hay `activeExamMasteryRef` ép `categoryId`, mới tự gán lại `getDefaultCategoryIdForSubject(sub)`.
2. **Bảo toàn dữ liệu khi Submit `#form-exam`**:
   - Khi dựng `payload`:
     - Kế thừa `hsgInboxId`: nếu `existingExam?.hsgInboxId`, giữ `payload.hsgInboxId = existingExam.hsgInboxId`.
     - Kế thừa `masteryRef`: `const refToKeep = existingExam?.masteryRef || activeExamMasteryRef;` — nếu có thì gán `payload.masteryRef = refToKeep`.
   - Sau khi lưu, reset `activeExamMasteryRef = null`.
3. **Phát `studyos:exam-deleted` chuẩn ở cả 2 chỗ xóa đề**:
   - Tại listener `[data-del-exam]` (trong `#exams-table-body`) và `#btn-delete-exam` (trong `#modal-exam`):
     - Giữ bản sao `const deletedExam = ex ? { ...ex } : null;`.
     - Sau khi lọc `state.exams` và `saveState()`, gọi đủ `renderExamsTable()`, `renderMistakes()`, `renderAnalytics()`.
     - Phát `if (deletedExam) window.dispatchEvent(new CustomEvent('studyos:exam-deleted', { detail: { exam: deletedExam } }));`.
4. **Dọn liên kết khi xóa Loại đề**:
   - Trong handler `[data-del-exam-cat]`, sau khi xóa category khỏi `state.examCategories`, gọi `window.StudyOSMastery?.clearCategoryReferences?.(catId, { skipSave: true, source: 'exam-cat-del' })` trước `saveState()`.
5. **Badge nhảy về Sách trong `renderExamsTable()`**:
   - Nếu `e.masteryRef?.nodeId` tồn tại, render pill nhỏ ngay cạnh Loại đề:
     `<button type="button" class="exam-mastery-ref-badge" data-jump-mastery="${escapeHtml(e.masteryRef.subjectId)}|${escapeHtml(e.masteryRef.nodeId)}" title="Xem đề này trong tab Chuyên đề">📘 Bộ đề</button>` (hiển thị tên bộ đề nếu tìm được qua `StudyOSMastery.findNode`).
   - Bắt click `[data-jump-mastery]` gọi `window.jumpToMasteryNode?.(subId, nodeId)` (nếu chưa có ở Phase 1 thì `switchTab('mastery')`).
6. **Gắn `data-analytics-cat-id` & Expose `window.openAnalyticsForCategory(subjectKey, categoryId)`**:
   - Trong `renderAnalytics()` chế độ `'split'`: gắn `data-analytics-cat-id="${escapeHtml(g.cat.id)}"` lên `.chart-card`.
   - Expose `window.openAnalyticsForCategory = function (subjectKey, categoryId) { ... }`: chuyển `analyticsSubject` về `subjectKey`, đặt `analyticsChartMode = 'split'`, cập nhật UI pill active, gọi `switchTab('analytics')`, rồi `scrollIntoView({ behavior: 'smooth', block: 'center' })` card khớp `categoryId` và nháy viền highlight 1.5s.

### 3. `[MODIFY] index.html`
- Tăng `?v=...` cho `mastery-store.js` và `app.js`.

---

## Cạm bẫy & Edge cases cần tránh

1. **Nhầm chữ "đề" trong tiếng Việt**: `"Chuyên đề 1"`, `"Vấn đề 2"`, `"Sách tư duy giải đề toán"` đều chứa từ `"đề"`. Guard âm tính phải kiểm tra trước regex đề thi, và nhánh có nhiều con `'topic'` (sách lai) không bao giờ bị ép thành `'exam_set'`.
2. **Mất `masteryRef` hoặc `hsgInboxId` khi sửa đề**: Khi submit `#form-exam`, `app.js` dựng object `payload` mới hoàn toàn — phải sao chép lại cả 2 field liên kết này.
3. **Xóa đề từ Bảng luyện đề không làm mất slot đề trong sách 40 đề**: `unlinkDeletedExam` chỉ reset điểm/trạng thái về `Chưa làm` (`todo`, `level = 0`, `examId = ''`), tuyệt đối không gọi `deleteNode`.
4. **Đổi ý trong `#modal-exam` rồi bấm Đóng/Hủy**: Phải đảm bảo `activeExamMasteryRef` được reset về `null` khi đóng modal hoặc mở mới cho đề lẻ khác, tránh dính `masteryRef` nhầm sang đề lẻ vừa thêm sau đó.

---

## Kế hoạch kiểm thử (Verification)

1. **Kiểm tra cú pháp JS**:
   ```bash
   node --check mastery-store.js && node --check app.js
   ```
2. **Unit test Node (viết và chạy kiểm chứng logic Phase 1, sau đó xóa file script tạm trước khi commit nếu không cần giữ)**:
   - Test `classifyNodeKind`:
     - `"Chuyên đề 1: Hàm số"`, `"Vấn đề 2: BĐT"`, `"Sách tư duy giải đề toán"` (có con chuyên đề) → `'topic'`.
     - `"Đề số 01"`, `"Đề minh họa 02"`, `"Đề cuối kì 1"`, `"Test 03"` → `'exam'`.
     - `"Thực chiến luyện đề hóa"` (chứa 40 `"Đề số 01..40"`), `"Bộ 18 đề cuối kì"` → `'exam_set'`.
   - Test `generateBatchExams`: sinh 40 đề Hóa (`50p`), sinh tiếp 10 đề nữa → tổng 50 đề không trùng, tự tạo 1 `examCategory` không trùng.
   - Test `convertSubtreeToExamSet`: chuyển đổi dữ liệu cũ 40 mục `"Đề số 01..40"` (dryRun trước → thực thi sau) giữ nguyên `directSeconds` & `note`.
   - Test `syncExamToMasteryNode` & `unlinkDeletedExam`: chấm `6.5` (Yếu), `7.5` (Tạm ổn), `9.0` (Vững), `pending` (`in_progress`), kiểm tra rollup `examDoneCount / examAvgScore / examBestScore`, rồi `unlinkDeletedExam` xác nhận ô quay về `todo` và giữ `directSeconds`.
   - Test `deleteNode` trên Bộ đề → bản ghi trong `state.exams` giữ nguyên điểm, chỉ bị gỡ `masteryRef`.
3. **HTTP server cục bộ & Trình duyệt (`1280×800` + `360×800`)**:
   - Tạo mới/sửa/xóa đề lẻ ở Bảng luyện đề hoạt động bình thường, 0 lỗi Console, 0 tràn ngang.
