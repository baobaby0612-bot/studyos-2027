# Phase 1: Lõi đồng bộ 2 chiều, Thang điểm linh hoạt & Sửa `suggestLevelFromScore` (Cả 2 Repo)

- **Phạm vi**: Xây dựng toàn bộ tầng dữ liệu & động cơ đồng bộ 2 chiều giữa Kho Bộ Đề Riêng (`hsg_toan_tphcm`) và Cây Chuyên đề / Bảng luyện đề (`studyos-2027`) — bao gồm cặp doc cầu nối nhẹ trên Firestore (`hsg_exam_sets_meta` & `studyos_hsg_sets_bridge`), bản sao offline cùng origin (`localStorage` + `storage` event), hệ thống thang điểm & cấu trúc đề linh hoạt (mặc định `4-4-3-3-3-3 = 20đ`), sửa công thức đánh giá mức độ `suggestLevelFromScore` theo `%`, xóa an toàn 2 chiều, chống lặp ping-pong và khớp nối chống trùng đề cũ `hsg_exam_inbox`.
- **Repo thay đổi**: **CẢ HAI REPO** (`/home/antigravity/baobaby0612-bot/hsg_toan_tphcm` và `/home/antigravity/baobaby0612-bot/studyos-2027`).
- **Điều kiện tiên quyết**: Đã đọc `AGENTS.md` ở cả 2 repo và [`megaplan-hsg-exam-sets-ecosystem.md`](./megaplan-hsg-exam-sets-ecosystem.md).

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 1 của lộ trình Đồng bộ 2 chiều Kho Bộ Đề Riêng HSG ↔ Hệ sinh thái StudyOS 2027:
1. Đọc AGENTS.md ở studyos-2027, ../hsg_toan_tphcm/AGENTS.md, docs/plans/megaplan-hsg-exam-sets-ecosystem.md và docs/plans/hsg-sync-phase-1-bridge-flexible-scoring.md.
2. Triển khai trọn vẹn đúng phạm vi Phase 1 ở CẢ HAI REPO:
   - hsg_toan_tphcm: cập nhật js/exam-sets-store.js, js/sync.js và tăng ?v=... trong index.html (scoringTemplate/scoring linh hoạt mặc định 4-4-3-3-3-3, bỏ khóa cứng max 20, buildExamSetsMetaPayload, local mirror hsg_exam_sets_meta_bridge_v1, đồng bộ Firestore doc hsg_exam_sets_meta & lắng nghe studyos_hsg_sets_bridge).
   - studyos-2027: tạo mới hsg-sets-sync.js, cập nhật mastery-store.js, sync.js và index.html (gắn hsg-sets-sync.js?v=1 và tăng ?v=...). Cài đặt reconcileFromHsgMeta(), buildStudyOSBridgePayload(), sửa suggestLevelFromScore theo tỷ lệ %, xóa an toàn qua hsgDismissedSyncKeys, chống lặp ping-pong, khớp nối đề cũ hsg_exam_inbox, và đồng bộ Firestore + Same-Origin localStorage.
3. Chạy node --check cho mọi file JS đã sửa/tạo ở cả 2 repo, đồng thời chạy bộ Node unit test đầy đủ (merge 2 chiều, anti-ping-pong, safe delete, deduplication legacy inbox, giữ nguyên vị trí kéo thả, thang điểm 10/20/30/tùy chỉnh).
4. Cập nhật AGENTS.md của CẢ HAI REPO (bổ sung hsg-sets-sync.js và 2 doc cầu nối mới) và đánh dấu [x] Phase 1 trong studyos-2027/docs/plans/megaplan-hsg-exam-sets-ecosystem.md.
5. Tự động git commit và git push origin main ở CẢ HAI REPO (studyos-2027 và hsg_toan_tphcm), rồi in sẵn khung Prompt mở phiên Phase 2 ở cuối câu trả lời.
```

---

## Chi tiết thay đổi — Repo 1: `hsg_toan_tphcm`

### 1. `[MODIFY] hsg_toan_tphcm/js/exam-sets-store.js`
- **Hằng số & Chuẩn hóa thang điểm linh hoạt (`HSG_SCORING_PRESETS`)**:
  - Khai báo `HSG_SCORING_PRESETS` khớp 100% hợp đồng trong Megaplan (`hsg_tphcm_6` mặc định `4-4-3-3-3-3`, `hsg_5q_20`, `hsg_7q_20`, `essay_10_5q`, `mixed_20`, `tn_10`).
  - Thêm `normalizeScoringTemplate(rawTemplate)`:
    - Nếu thiếu/rỗng → trả về bản sao của `HSG_SCORING_PRESETS.hsg_tphcm_6`.
    - Chuẩn hóa từng phần tử `questions[]`: `{ num: idx + 1, label: String(q.label || 'Câu ' + (idx + 1)), max: round2(clamp(Number(q.max) || 1, 0.25, 100)) }`.
    - Tính `maxScore = round2(questions.reduce((s, q) => s + q.max, 0))` (cho phép override hoặc giữ đúng tổng câu).
  - Thêm `normalizeExamScoring(rawScoring, fallbackTemplate)`:
    - Nếu có `rawScoring?.questions?.length`: chuẩn hóa từng câu `{ num, label, max, score, note }` với `0 <= score <= max`.
    - Tính `maxScore` thực tế từ tổng `q.max` và `totalScore` từ tổng `q.score`.
- **Cập nhật `esSanitizeScore(val, maxScore = null)`**:
  - Loại bỏ trần cứng `20`! Nếu truyền `maxScore > 0` thì clamp trong `[0, maxScore]`, ngược lại cho phép `[0, 1000]` làm tròn 2 chữ số thập phân.
- **Mở rộng `normalizeExamItem(raw, fallbackOrder, setScoringTemplate)`**:
  - Bổ sung các trường tương thích ngược:
    - `maxScore`: `Number(e.maxScore) > 0 ? round2(e.maxScore) : (e.scoring ? calcSumMax(e.scoring) : (setScoringTemplate?.maxScore || 20))`.
    - `scoring`: `e.scoring ? normalizeExamScoring(e.scoring, setScoringTemplate) : null`.
    - `pending`: `Boolean(e.pending)`.
    - `duration`: `Math.max(1, Number(e.duration) || 120)` (hoặc `0` = theo bộ đề).
    - `lastOrigin`: `'hsg' | 'studyos'` (mặc định `'hsg'`).
    - `studyosStats`: object chỉ dùng hiển thị `{ focusSeconds, pending, reasonsCount, reasons, mistakes, comment, nextScheduledAt, studyosNodeId, studyosExamId }` (đã làm sạch, **không** đưa vào so sánh `updatedAt` chống lặp).
- **Mở rộng `normalizeExamSet(raw)`**:
  - Bổ sung `defaultDuration: Math.max(1, Number(s.defaultDuration) || 120)`.
  - Bổ sung `scoringTemplate: normalizeScoringTemplate(s.scoringTemplate)`.
  - Bổ sung `lastOrigin: s.lastOrigin === 'studyos' ? 'studyos' : 'hsg'`.
- **Các hàm nghiệp vụ mới & nâng cấp**:
  - `setExamSetScoringTemplate(setId, template, applyToUnstartedExams = true)`: cập nhật `set.scoringTemplate`, tự cập nhật `maxScore` cho các đề chưa chấm bên trong nếu bật cờ, lưu & gọi `writeExamSetsMetaLocalMirror()`.
  - `setExamItemDetailedScoring(setId, examId, { pending, scoring, maxScore, score, note, status, duration })`: cho phép lưu điểm từng câu/phần, cập nhật `score`, `maxScore`, tự set `status = pending ? 'review' : (score !== null ? 'done' : ex.status)` hợp lý, cập nhật `updatedAt` và ghi mirror.
  - Cập nhật `computeExamSetStats(set)`:
    - Không mặc định tổng điểm là `/20` nữa; thêm `avgPct` (trung bình `score / maxScore * 100`), `commonMaxScore` (thang điểm chung nếu mọi đề cùng thang, hoặc `null` nếu bộ đề chứa nhiều thang điểm khác nhau).
- **Cầu nối Metadata & Same-Origin LocalStorage Mirror**:
  - Khai báo `HSG_META_BRIDGE_KEY = 'hsg_exam_sets_meta_bridge_v1'` và `STUDYOS_BRIDGE_KEY = 'studyos_hsg_sets_bridge_v1'`.
  - `buildExamSetsMetaPayload()`: xuất `{ schemaVersion: 1, updatedAt, sets: [...] }` bao gồm cả bộ đã `deleted: true` (tombstone trong 30 ngày gần nhất) để StudyOS biết và gỡ liên kết an toàn; **tuyệt đối lược bỏ** `questions` nội dung KaTeX, `diagramImg`, `diagramSVG`, binary PDF.
  - `writeExamSetsMetaLocalMirror()`: ghi JSON `buildExamSetsMetaPayload()` vào `localStorage.setItem(HSG_META_BRIDGE_KEY, ...)` mỗi lần `saveExamSets()` chạy (bọc `try/catch` tránh lỗi đầy quota).
  - `applyStudyOSBridgeUpdates(bridgeData, opts = {})`:
    - Duyệt `bridgeData.setPatches`:
      - Nếu là bộ đề tạo mới từ StudyOS (`createdFromStudyOS: true`) chưa có trên HSG → tự tạo bộ đề chế độ `katex` mới trên HSG với đúng `id`, `name`, `scoringTemplate`, `defaultDuration`.
      - Nếu bộ đã tồn tại (`!set.deleted`) và `patch.updatedAt > set.updatedAt` + có đổi `name`/`description`/`scoringTemplate`/`defaultDuration` → cập nhật tại chỗ và đặt `lastOrigin = 'studyos'`.
    - Duyệt `bridgeData.examPatches`:
      - Nếu đề tạo mới từ StudyOS (`createdFromStudyOS: true`) trong bộ đã tồn tại → thêm đề mới vào bộ.
      - Luôn cập nhật trường hiển thị `ex.studyosStats = { focusSeconds, pending, reasons, mistakes, comment, nextScheduledAt, studyosNodeId, studyosExamId }` **mà không tăng `ex.updatedAt`**.
      - Chỉ cập nhật `score`, `maxScore`, `scoring`, `status`, `pending`, `note`, `duration`, `doneAt` khi `patch.updatedAt > ex.updatedAt` và giá trị thực tế có thay đổi (so sánh hash/field để chống ping-pong!).
    - Lưu lại bằng `saveExamSets(true)` (cờ `skipCloud = true` để **không** bắn ngược push lại làm loop!), tự vẽ lại `renderExamSetsWorkspace()` nếu đang ở tab Kho Bộ Đề Riêng.
  - `initStudyOSBridgeLocalListener()`: lắng nghe `window.addEventListener('storage', ...)` trên key `STUDYOS_BRIDGE_KEY` và đọc lúc khởi động `loadExamSets()` (nếu `studyos_hsg_sets_bridge_v1` mới hơn).

### 2. `[MODIFY] hsg_toan_tphcm/js/sync.js`
- Trong `pushAllToCloud()`: khi `targetSet.has('examSets')`, ngoài ghi `hsg_exam_sets` (có chunking <= 700 KB), thêm job ghi `setDoc(getUserDocRef('hsg_exam_sets_meta'), sanitizeForFirestore({ ...window.buildExamSetsMetaPayload(), clientId: CLIENT_ID }))`.
- Trong `startCloudSync()`:
  - Thêm `getDoc(getUserDocRef('studyos_hsg_sets_bridge'))` vào batch khởi động và đăng ký `onSnapshot(getUserDocRef('studyos_hsg_sets_bridge'), ...)`.
  - Theo dõi `lastAppliedRemoteStamp.studyos_hsg_sets_bridge`: chỉ gọi `window.applyStudyOSBridgeUpdates(data, { fromCloud: true })` khi `data.updatedAt > lastAppliedRemoteStamp.studyos_hsg_sets_bridge`.
  - Khi StudyOS tạo mới bộ đề / đề bên kia hoặc cập nhật điểm về HSG và HSG merge vào local `examSets`, **không** tự đánh dấu `dirtySections.add('examSets')` trừ khi người dùng thao tác trên HSG (nhờ `saveExamSets(true)`). Nếu HSG vừa nhận một bộ đề mới được tạo từ StudyOS (`createdFromStudyOS`), đẩy nhẹ lại `hsg_exam_sets` 1 lần với flag `lastOrigin: 'studyos'` (giữ nguyên `updatedAt` để StudyOS không nhận lặp).
- Cập nhật `window.HsgExamSetsSyncDebug` expose thêm `buildExamSetsMetaPayload`, `applyStudyOSBridgeUpdates`.

### 3. `[MODIFY] hsg_toan_tphcm/index.html`
- Tăng `?v=...` cho `js/exam-sets-store.js` và `js/sync.js`.

---

## Chi tiết thay đổi — Repo 2: `studyos-2027`

### 1. `[NEW] studyos-2027/hsg-sets-sync.js`
- Viết theo mô hình IIFE + `module.exports` (hỗ trợ chạy trực tiếp trong Node unit tests) và expose `window.StudyOSHsgSetsSync`:
  - **`SCORING_PRESETS`, `normalizeScoringTemplate`, `normalizeExamScoring`, `calcScoringTotals`**: dùng chung chuẩn y hệt bên `hsg_toan_tphcm`.
  - **`buildExamDeepLink(setId, examId, opts = {})`**: dựng URL tới `hsg_toan_tphcm` (dùng `window.HSG_BANK_BASE_URL || 'https://baobaby0612-bot.github.io/hsg_toan_tphcm/'`) kèm query `?workspace=exam-sets&set=...&exam=...&tab=...&action=...`.
  - **`reconcileFromHsgMeta(metaPayload, opts = {})`**:
    1. Lưu cache nhẹ `state.settings.hsgExamSetsMetaCache = metaPayload` và kiểm tra `state.settings.hsgDismissedSyncKeys`.
    2. Duyệt từng `hsgSet` trong `metaPayload.sets`:
       - Nếu `hsgSet.deleted`: gọi `handleRemoteDeletedSet(hsgSet.id)` — xóa các node đề chưa làm bên trong `state.mastery`; với các `state.exams` có `hsgSyncRef.setId === hsgSet.id` thì **giữ nguyên hoàn toàn** trong `state.exams` nhưng gắn `hsgDetached: true` và xóa `hsgSyncRef`.
       - Nếu bị người dùng ẩn bên StudyOS (`hsgDismissedSyncKeys.includes(hsgSet.id)`) → bỏ qua (vẫn đếm để hiển thị nút Khôi phục).
       - Tìm node hiện có trong `state.mastery` (môn `hsg`, dùng `StudyOSMastery.walkSubject`) khớp `n.hsgSyncRef?.setId === hsgSet.id` — **tìm ở mọi độ sâu** để bảo toàn vị trí nếu người dùng đã kéo thả `⋮⋮` sang nhánh khác!
       - Nếu chưa có node Bộ đề → tạo mới ở cấp 1 môn `hsg` với `nodeKind: 'exam_set'`, `viewMode: 'grid'`, `hsgSyncRef: { source: 'hsg_exam_sets', setId: hsgSet.id, mode: hsgSet.mode, pdfFileName, totalPdfPages }`, `scoringTemplate`, `examDuration: hsgSet.defaultDuration`, rồi gọi `StudyOSMastery.ensureExamCategoryForNode('hsg', setNode.id, { skipSave: true })`.
       - Nếu đã có node Bộ đề → chỉ cập nhật `name`, `note` (nếu rỗng hoặc mới hơn), `scoringTemplate`, `examDuration`, `hsgSyncRef` theo `updatedAt`.
       - Đối chiếu từng `hsgEx` trong `hsgSet.exams`:
         - Bỏ qua nếu `${hsgSet.id}::${hsgEx.id}` nằm trong `hsgDismissedSyncKeys`.
         - Tìm node con `exam` theo `hsgSyncRef.examId === hsgEx.id` (trên toàn bộ cây dưới môn `hsg` hoặc bất kỳ môn nào nếu đã di chuyển). Nếu chưa có → thêm mới vào `setNode.subtopics` (`nodeKind: 'exam'`).
         - **Khớp nối chống trùng đề cũ `hsg_exam_inbox`**: Nếu node chưa có `examId`, tìm trong `state.exams` đề nào có `subject === 'hsg'`, chưa có `masteryRef?.nodeId` (hoặc `masteryRef.nodeId` không tồn tại), có tên chuẩn hóa khớp `${hsgSet.name} - ${hsgEx.title}` hoặc `hsgEx.title` → tự gắn `exam.masteryRef = { subjectId, nodeId, setNodeId }` và `exam.hsgSyncRef = { setId, examId }`!
         - Quy đổi trạng thái 2 chiều:
           - Nếu có điểm (`hsgEx.score !== null && !hsgEx.pending`): tạo hoặc cập nhật `state.exams` **chỉ khi** `hsgEx.updatedAt > localExamUpdatedAt` và thực sự khác điểm/trạng thái; **bảo toàn chi tiết câu & `reasons`** nếu bản ghi StudyOS đang có `scoring.questions` chi tiết và `hsgEx` chỉ gửi điểm tổng (cập nhật tỷ lệ nếu cần hoặc giữ câu nếu khớp tổng). Sau đó gọi `StudyOSMastery.syncExamToMasteryNode`.
           - Nếu `hsgEx.pending === true`: giữ/cập nhật trạng thái `'in_progress'` (`pending: true`).
           - Nếu `hsgEx.status === 'review'`: set `node.level = 1` (*Còn yếu*), `node.status = 'in_progress'` để vào danh sách cần ôn.
           - Nếu `hsgEx.status === 'done'` mà chưa nhập điểm: set `node.status = 'done'`, `if (node.level === 0) node.level = 2`.
           - Nếu `hsgEx.status === 'todo'`: set `node.status = 'todo'`, `node.level = 0` (chỉ khi không có bài đã chấm).
         - Các đề trong `setNode.subtopics` có `hsgSyncRef.examId` mà không còn trong `hsgSet.exams` (bị xóa bên HSG): xóa node chưa làm; bảo toàn `state.exams` đã chấm (`hsgDetached: true`).
    3. Gọi `StudyOSMastery.ensureState()`, phát `studyos:mastery-changed`, chỉ gọi `saveState()` khi có thay đổi thực sự (`changed === true`) và đặt cờ chống lặp để không đẩy lại vô ích.
  - **Ghi cầu nối ngược (`buildStudyOSBridgePayload()`, `writeLocalBridgeMirror()`, `recordStudyOSExamChange()`, `recordStudyOSNodeChange()`, `recordFocusTimeChange()`, `recordScheduleChange()`)**:
    - Thu thập tất cả `exam_set` và `exam` có `hsgSyncRef` (hoặc tạo mới ở môn HSG với cờ `syncToHsg: true`) + tổng `directSeconds` từ `getNodeMetrics` + `nextScheduledAt` từ `state.tasks` có `masteryExamRef`.
    - Lưu `localStorage.setItem('studyos_hsg_sets_bridge_v1', ...)` ngay khi có biến động và đánh dấu `window.__studyosHsgBridgeDirty = true` để `sync.js` đẩy lên Firestore `studyos_hsg_sets_bridge`.
  - **`restoreDismissedSyncKey(key)`**: gỡ `key` (hoặc toàn bộ `hsgDismissedSyncKeys`) và chạy lại `reconcileFromHsgMeta(state.settings.hsgExamSetsMetaCache)`.
  - **`init()`**: lắng nghe `studyos:mastery-changed`, `studyos:exam-saved`, `studyos:exam-deleted`, `studyos:synced`, và `window.addEventListener('storage', ...)` trên `hsg_exam_sets_meta_bridge_v1`.

### 2. `[MODIFY] studyos-2027/mastery-store.js`
- Trong `normalizeNode()` & `updateNode()`: giữ nguyên `hsgSyncRef`, `scoringTemplate`, `examMaxScore` (không làm rơi field khi chuẩn hóa hoặc sửa tên/mức độ node).
- **Sửa lỗi quy đổi điểm theo thang linh hoạt trong `suggestLevelFromScore(totalScore, maxScore, subject)`**:
  ```js
  const mScore = Number(maxScore);
  if (subject === 'hsg' || (Number.isFinite(mScore) && mScore > 0 && mScore !== 10)) {
    const baseMax = Number.isFinite(mScore) && mScore > 0 ? mScore : 20;
    const ratio = score / baseMax;
    if (ratio < 0.65) return 1;   // < 13/20 hoặc < 6.5/10
    if (ratio < 0.825) return 2;  // < 16.5/20 hoặc < 8.25/10
    return 3;                     // >= 16.5/20 hoặc >= 8.25/10
  }
  ```
- Trong `deleteNode(subId, nodeId, opts)`:
  - Trước khi xóa node, thu thập tất cả `hsgSyncRef` trong subtree (`collectSubtreeIds`) và đưa `setId` (nếu là `exam_set`) hoặc `${setId}::${examId}` (nếu là `exam`) vào `state.settings.hsgDismissedSyncKeys` (nếu không phải xóa từ remote reconcile `{ fromHsgReconcile: true }`), **không** xóa `state.exams` đã chấm (chỉ xóa `masteryRef`).
- Trong `resolveExamContext(subId, nodeId)`: trả về thêm `scoringTemplate: node.scoringTemplate || setNode?.scoringTemplate || null` và `maxScore: node.examMaxScore || node.scoringTemplate?.maxScore || setNode?.scoringTemplate?.maxScore || (examSubject === 'hsg' ? 20 : 10)`.

### 3. `[MODIFY] studyos-2027/sync.js`
- Trong `startCloudSync()`:
  - Thêm `getDoc(getUserDocRef('hsg_exam_sets_meta'))` và `getDoc(getUserDocRef('studyos_hsg_sets_bridge'))` vào batch đọc ban đầu.
  - Áp dụng `StudyOSHsgSetsSync?.reconcileFromHsgMeta?.(hsgMetaSnap.data(), { fromCloud: true })`.
  - Đăng ký `onSnapshot(getUserDocRef('hsg_exam_sets_meta'), ...)` (kiểm tra `updatedAt` để tránh xử lý lặp) và phát refresh UI khi có thay đổi.
- Trong `pushAllToCloud()`:
  - Nếu `window.__studyosHsgBridgeDirty` hoặc đồng bộ thủ công (`showDoneToast === true`), đẩy thêm `setDoc(getUserDocRef('studyos_hsg_sets_bridge'), sanitizeBridgePayload(...))` và reset cờ dirty.
- Bảo đảm `applyRemoteExams()` / `applyRemoteMastery()` gọi lại `StudyOSHsgSetsSync?.reconcileFromHsgMeta?.(...)` khi dữ liệu cloud thay đổi.

### 4. `[MODIFY] studyos-2027/index.html`
- Nhúng `<script src="hsg-sets-sync.js?v=1"></script>` ngay sau `mastery-store.js` và trước `resources.js`.
- Tăng `?v=...` cho `mastery-store.js` và `sync.js`.

---

## Cạm bẫy & Edge cases cần tránh

1. **Vòng lặp vô tận (Ping-pong Sync)**: Nếu HSG nhận cập nhật từ StudyOS mà gọi `saveExamSets()` (không truyền `skipCloud = true`) → đẩy lại `hsg_exam_sets_meta` → StudyOS lại reconcile → đẩy lại `studyos_hsg_sets_bridge`. Bắt buộc phải tách rạch ròi `applyStudyOSBridgeUpdates(..., { skipCloud })` và dùng hash nội dung + `updatedAt` so sánh trước khi ghi.
2. **Xóa mất tiến độ kéo thả của người dùng ở StudyOS**: Không bao giờ xóa rồi tạo lại `exam_set` node khi đồng bộ; luôn dùng `walkSubject` tìm theo `hsgSyncRef.setId` để cập nhật *in-place*.
3. **Đề cũ `hsg_exam_inbox` không bị nhân đôi**: Nếu trước đây người dùng từng bấm *"Gửi sang StudyOS"* cho Đề 01, khi bật Phase 1 đồng bộ tự động, bộ khớp nối phải liên kết đúng `exam` cũ đó vào node `Đề số 01` của Bộ đề thay vì tạo thêm 1 đề trùng tên.
4. **Mất chi tiết 6 câu & nguyên nhân lỗi sai bên StudyOS**: Nếu HSG chỉ sửa nhanh 1 ô điểm hoặc đổi ghi chú ngắn, `reconcileFromHsgMeta` phải giữ nguyên `reasons[]`, `mistakes`, và nếu tổng điểm không đổi thì giữ nguyên mảng 6 câu chi tiết bên StudyOS.

---

## Kế hoạch kiểm thử (Verification)

1. **Kiểm tra cú pháp JS**:
   ```bash
   node --check /home/antigravity/baobaby0612-bot/hsg_toan_tphcm/js/exam-sets-store.js
   node --check /home/antigravity/baobaby0612-bot/hsg_toan_tphcm/js/sync.js
   node --check /home/antigravity/baobaby0612-bot/studyos-2027/hsg-sets-sync.js
   node --check /home/antigravity/baobaby0612-bot/studyos-2027/mastery-store.js
   node --check /home/antigravity/baobaby0612-bot/studyos-2027/sync.js
   ```
2. **Viết & chạy Node Unit Test (chạy xong xóa script tạm nếu không thuộc repo, hoặc chạy inline qua `node -e`) kiểm chứng**:
   - Tạo Bộ đề 3 đề bên HSG (thang 20 mặc định `4-4-3-3-3-3` + Bộ đề 2 thang `10` 5 câu `2-2-2-2-2`) → `buildExamSetsMetaPayload()` không chứa `diagramImg`/PDF binary và kích thước nhỏ gọn → `reconcileFromHsgMeta()` tạo đúng node cấp 1 `viewMode: 'grid'` ở môn `hsg`.
   - Kéo node `exam_set` vào trong 1 thư mục con ở StudyOS → gọi lại `reconcileFromHsgMeta()` → xác nhận node **giữ nguyên vị trí con** không bị đẩy ra ngoài.
   - Chấm điểm `17.5/20` (hoặc `8.5/10`) trên StudyOS → `suggestLevelFromScore` trả về `3` (*Vững*); chấm `12/20` (hoặc `6.0/10`) trả về `1` (*Còn yếu*).
   - Đẩy `buildStudyOSBridgePayload()` sang `applyStudyOSBridgeUpdates()` trên HSG → cập nhật đúng điểm/trạng thái/chi tiết câu; kiểm tra hash không kích hoạt ping-pong ngược lại (`reconcileFromHsgMeta` lần 2 trả về `changed: false`).
   - Kiểm tra **Xóa an toàn**: xóa node `exam_set` ở StudyOS → `hsgDismissedSyncKeys` ghi nhận, `hsg_toan_tphcm` nguyên vẹn, chạy lại `reconcileFromHsgMeta` không tự mọc lại; gọi `restoreDismissedSyncKey` khôi phục lại bình thường. Xóa đề ở HSG khi đề đã chấm ở StudyOS → `state.exams` vẫn còn nguyên với `hsgDetached: true`.
   - Kiểm tra **Khớp nối `hsg_exam_inbox`**: có sẵn `state.exams` mồ côi tên `"Bộ 30 Đề - Đề số 01"` → reconcile tự liên kết không tạo bản ghi trùng.
