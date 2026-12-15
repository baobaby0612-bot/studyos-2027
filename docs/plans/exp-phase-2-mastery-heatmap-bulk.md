# Phase 2: Chuyên đề & Luyện đề — Bản đồ nhiệt (Heatmap Matrix) & Sửa hàng loạt (Bulk Mode)

- **Phạm vi**: Bổ sung chế độ nhìn toàn cảnh **Bản đồ nhiệt Chuyên đề (Heatmap Matrix)** hiển thị toàn bộ mục lá gom theo từng Chương/Sách cấp 1, kết hợp **Chế độ Sửa hàng loạt (Bulk Mode)** hoạt động thống nhất trên cả `🌳 Cây` lẫn `🟩 Bản đồ nhiệt` (đổi mức độ, gắn hạn ôn, chuyển nhánh có guard 4 cấp) kèm **Undo 5 giây** khôi phục nguyên trạng qua `StudyOSMastery`.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành **Phase 1**.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 2 của lộ trình Nâng cấp Chuyên đề (Heatmap · Bulk · Mục tiêu), Focus Studio & Animation Dark Pastel theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-studyos-ux-focus-motion.md và docs/plans/exp-phase-2-mastery-heatmap-bulk.md.
2. Triển khai trọn vẹn Phase 2:
   - Trong mastery-store.js: bổ sung và expose getHeatmapGroups, bulkUpdateNodes, bulkMoveNodes và restoreSubjectSnapshot trên window.StudyOSMastery (tuân thủ MAX_DEPTH = 4, đồng bộ status <-> level, lọc bỏ con cháu khi cha đã được chọn, tự đồng bộ masteryRef.setNodeId qua syncMovedExamRefs, trả về previousSnapshot để Undo).
   - Trong mastery.js, mastery.css, mobile.css và index.html: thêm thanh chuyển 🌳 Cây <-> 🟩 Bản đồ nhiệt (dùng Sliding Pill) và nút ☑ Chọn nhiều (Bulk Mode) trong tab Chuyên đề; render Heatmap gom theo từng Chương/Sách cấp 1 với toàn bộ mục lá (ô màu 4 mức, click xoay mức + Undo 5s, popover thao tác nhanh Focus/Sửa/Xem trên Cây, bấm ô exam mở #modal-exam-detail); triển khai Bulk Action Bar nổi ở đáy (z-index 420) cho chọn nhiều/chọn cả nhóm, đổi mức nhanh 0..3, gắn hạn, chuyển nhánh và Undo 5s.
   - Tạo scripts/test-mastery-upgrade.mjs kiểm thử tự động các hàm mới của mastery-store.js và tăng ?v=... trong index.html.
3. Kiểm thử đầy đủ: chạy node scripts/test-mastery-upgrade.mjs, node --check mastery-store.js mastery.js; chạy HTTP server cục bộ test trên Desktop 1280×800 và Mobile 360×800 (Heatmap render, lọc + tìm kiếm VNI không DĐề, click đổi mức + Undo, Bulk đổi mức / gắn hạn / chuyển nhánh + guard 4 cấp + Undo 5s, đồng bộ sang bảng Tasks Pomodoro, 0 lỗi Console, 0 tràn ngang).
4. Cập nhật AGENTS.md (nếu cần) và đánh dấu [x] Phase 2 trong docs/plans/megaplan-studyos-ux-focus-motion.md.
5. Tự động git commit và git push origin main, rồi in nguyên văn Prompt mở phiên của Phase 3 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. **Bản đồ nhiệt Chuyên đề (`🟩 Bản đồ nhiệt`)**:
   - Hiển thị toàn bộ **mục lá** (`subtopics.length === 0`, hoặc chính mục cấp 1 nếu chưa chia con) gom gọn thành từng card **Chương / Sách cấp 1**.
   - Mỗi ô màu thể hiện rõ 4 mức độ (`0 Chưa ôn` xám, `1 Còn yếu` đỏ pastel, `2 Tạm ổn` vàng pastel, `3 Vững` xanh lá pastel) và phân biệt rõ ô `📝 Đề thi` (hiện điểm hoặc `⏳`).
   - Tương thích hoàn toàn với các bộ lọc sẵn có (`Tất cả / Chuyên đề / Bộ đề`, mức độ `0..3`, và ô tìm kiếm chống VNI).
   - Bấm 1 chạm vào ô chuyên đề xoay vòng mức độ (`0 → 1 → 2 → 3`), bắn pháo giấy pastel nếu lên `Vững` và hiện **Toast Undo 5 giây**; bấm `⋯` hoặc chuột phải mở nhanh `⏱ Focus ngay`, `✎ Sửa chi tiết`, `🌳 Mở trong Cây`. Bấm vào ô đề thi mở ngay `#modal-exam-detail`.
2. **Chế độ Sửa hàng loạt (`☑ Chọn nhiều`)**:
   - Bật được ở cả góc nhìn **`🌳 Cây`** lẫn **`🟩 Bản đồ nhiệt`**; hiển thị checkbox trên từng dòng/ô và nút `☑ Chọn nhóm` trên mỗi Chương/Bộ đề.
   - Thanh hành động nổi dưới đáy (`.ms-bulk-bar`) luôn gọn trong `360px`, hỗ trợ: đổi mức `0/1/2/3`, gắn hạn ôn hàng loạt, chuyển nhánh cha (chặn vượt `MAX_DEPTH = 4` hoặc tạo vòng lặp, tự đồng bộ `masteryRef.setNodeId` sang Bộ đề mới), và **Hoàn tác (Undo) 5 giây** khôi phục nguyên trạng 100%.
3. **Đồng bộ xuyên suốt & Test tự động pass**:
   - Cây Tasks bên `Focus & Thi thử` tự cập nhật theo thay đổi từ Heatmap/Bulk qua sự kiện `studyos:mastery-changed`.
   - Unit test `node scripts/test-mastery-upgrade.mjs` pass 100%, 0 lỗi Console, 0 tràn ngang Mobile `360×800`.

---

## Đặc tả kỹ thuật chi tiết

### 1. `[MODIFY] mastery-store.js`
Bổ sung và expose trên `window.StudyOSMastery`:
1. **`getHeatmapGroups(subObj, filters = {})`**:
   - Tham số `filters`: `{ kind = 'all', level = 'all', query = '' }` (chuẩn hóa bỏ dấu tiếng Việt giống logic lọc Cây).
   - Duyệt từng node `topNode` trong `subObj.topics`:
     - Thu thập các mục lá bên dưới `topNode` (kèm đường dẫn ngắn `pathText`, VD: `Chương 1 › Dạng 2`, nếu chính `topNode` là lá thì gom vào 1 nhóm cùng tên).
     - Áp dụng bộ lọc `kind` (`topic` vs `exam` — gom cả `exam` & `exam_set` khi lọc `exam`), `level`, `query` (khớp tên lá hoặc đường dẫn/nhóm cha).
     - Tính `metrics = getNodeMetrics(topNode, 1)` + tỷ lệ `%` hoàn thành của nhóm.
     - Trả về mảng nhóm chỉ gồm những nhóm có ít nhất 1 ô khớp bộ lọc (hoặc nhóm rỗng khi không bật filter để biết sách chưa chia nhỏ).
2. **`bulkUpdateNodes(subId, nodeIds, patch = {}, opts = {})`**:
   - Tìm môn `sub = findSubject(subId)`; chụp `previousSnapshot = cloneTopicsSnapshot(sub.topics)`.
   - Chuyển `nodeIds` thành `Set`, duyệt cây tìm các node khớp:
     - Nếu `patch.level !== undefined`: chỉ áp dụng cho node không phải `exam` có điểm khóa (hoặc theo quy tắc chuẩn `setNodeLevel`), tự cập nhật `status = inferStatusFromLevel(level)` đồng bộ.
     - Nếu `patch.status !== undefined`: áp dụng chuẩn quy tắc `status ↔ level`.
     - Nếu `patch.dueDate !== undefined`: cập nhật `dueDate` (`'YYYY-MM-DD'` hoặc `''`).
     - Nếu `patch.priority !== undefined`: chuẩn hóa `normalizePriority(patch.priority)`.
   - Nếu `updatedCount > 0` và `!opts.skipSave`: gọi `callSaveState()`, `emitChanged('bulk-update', { subjectId: subId, count: updatedCount })`.
   - Trả về `{ ok: true, updatedCount, skippedCount, previousSnapshot }`.
3. **`bulkMoveNodes(subId, nodeIds, targetParentId, opts = {})`**:
   - Chụp `previousSnapshot = cloneTopicsSnapshot(sub.topics)`.
   - Loại bỏ các id là con cháu của một id khác cũng nằm trong `nodeIds` (tránh vừa chuyển cha vừa cắt con bên trong).
   - Kiểm tra đích `targetParentId` (nếu `null` / `''` → gốc môn học): không được là `nodeKind === 'exam'` hoặc nằm trong bất kỳ subtree nào đang được chuyển; tính `subtreeHeight` của từng node để đảm bảo `targetDepth + 1 + subtreeHeight - 1 <= MAX_DEPTH`.
   - Di chuyển tuần tự các node hợp lệ vào cuối `targetChildren`, chạy `syncMovedExamRefs` cập nhật `ex.masteryRef.setNodeId` cho mọi node `exam` bị đổi Bộ đề, bỏ qua node vi phạm độ sâu và báo `skippedCount`.
   - Lưu và phát `emitChanged('bulk-move', ...)`, trả về `{ ok: true, movedCount, skippedCount, previousSnapshot }`.
4. **`restoreSubjectSnapshot(subId, topicsSnapshot)`**:
   - Tìm môn `sub`, thay `sub.topics` bằng bản clone của `topicsSnapshot`, chạy `ensureState()` chuẩn hóa, rà lại `syncMovedExamRefs` cho mọi node `exam` trong môn, `callSaveState()`, phát `emitChanged('undo-restore', { subjectId: subId })`.

### 2. `[MODIFY] mastery.js`
1. **State & Toolbar mới**:
   - Thêm biến trạng thái giao diện `let treeLayoutMode = 'tree'; // 'tree' | 'heatmap'` (tùy chọn lưu nhẹ vào `sessionStorage` theo tab), `let bulkMode = false;`, `const selectedBulkIds = new Set();`.
   - Trong `.mastery-toolbar-row` (hoặc ngay dưới hàng filter):
     - Thanh chuyển **`🌳 Cây`** | **`🟩 Bản đồ nhiệt`** (`.ms-layout-switch`, gắn `StudyOSMotion?.initSlidingPills`).
     - Nút **`☑ Chọn nhiều`** (`#btn-mastery-bulk-toggle`, đổi màu active khi bật Bulk Mode).
2. **Render Bản đồ nhiệt (`renderHeatmapView(curSub)`)**:
   - Gọi `StudyOSMastery.getHeatmapGroups(curSub, { kind, level, query })`.
   - Render các `.hm-group-card`:
     - Header: icon loại (`📚` / `🗂`), tên Chương/Sách, số mục `X/Y vững`, `%`, thanh tiến độ màu, nút `☑ Chọn nhóm` (chỉ hiện khi `bulkMode === true`), nút `+` mở nhánh trên Cây.
     - Lưới `.hm-cells-grid`: mỗi ô `.hm-cell.hm-lvl-${cell.level}` hiển thị tên rút gọn tối đa 2 dòng + badge góc (`📝 điểm` cho exam, `⏱` nếu có giờ Focus, `📅` nếu có hạn); nếu `bulkMode`, hiện checkbox tick góc trên.
     - Tương tác:
       - Nếu `bulkMode`: click ô bật/tắt `selectedBulkIds` (không re-render toàn lưới nếu chỉ toggle class `.is-selected` + cập nhật `.ms-bulk-bar`!).
       - Nếu không ở `bulkMode`: click ô `topic` xoay mức `(level + 1) % 4` + hiệu ứng spring + confetti nếu lên `3` + Toast Undo 5 giây; click ô `exam` mở `openExamDetailForMasteryNode(curSub.id, cell.id)`; bấm nút `⋯` (hoặc `contextmenu`) hiện floating popover (`.pt-popover`, `z-index: 960`) chọn `⏱ Focus ngay`, `✎ Sửa chi tiết`, `🌳 Mở trên Cây`.
3. **Bulk Mode trên Cây & Thanh `.ms-bulk-bar`**:
   - Khi `bulkMode === true`, trong `renderMasteryNode()` hiển thị checkbox chọn gọn bên trái tên mục (tách riêng khỏi tay cầm kéo thả `⋮⋮` hoặc tạm ẩn `⋮⋮` khi đang Bulk để tránh nhầm thao tác trên Mobile).
   - Render thanh nổi `#ms-bulk-bar.ms-bulk-bar` cố định đáy (`.hidden` khi `!bulkMode || selectedBulkIds.size === 0`):
     - `Đã chọn N` + nút `Bỏ chọn`.
     - Cụm nút đổi mức `0` / `1` / `2` / `3` → gọi `bulkUpdateNodes(...)` + Toast Undo 5s.
     - Nút `📅 Hạn` → mở popover/modal nhỏ chọn ngày (`input[type="date"]` hoặc `Xóa hạn`) → `bulkUpdateNodes(...)` + Toast Undo 5s.
     - Nút `↪ Chuyển` → mở `#modal-bulk-move` (đăng ký chuẩn với `StudyOSModalStack`) chọn mục cha đích (hiển thị độ sâu tối đa còn nhận được) → `bulkMoveNodes(...)` + thông báo rõ nếu có mục bị bỏ qua do vượt 4 cấp + Toast Undo 5s.
   - Đảm bảo tự xóa `selectedBulkIds` khi chuyển sang môn học khác.

### 3. `[MODIFY] mastery.css`, `mobile.css`, `index.html` & `[NEW] scripts/test-mastery-upgrade.mjs`
- **`mastery.css` & `mobile.css`**:
  - Layout `.hm-groups-list`, `.hm-group-card`, `.hm-cells-grid` (`grid-template-columns: repeat(auto-fill, minmax(128px, 1fr))` trên PC, `repeat(2, minmax(0, 1fr))` gọn đẹp trên `360px`), màu tương phản rõ ràng cho `hm-lvl-0..3` và trạng thái `.is-selected`.
  - `.ms-bulk-bar`: glassmorphic dark pastel nổi đáy (`z-index: 420`), tự xếp 2 hàng gọn trên Mobile `<= 640px` không tràn ngang.
- **`scripts/test-mastery-upgrade.mjs`**:
  - Tạo test Node thuần (mock minimal `window` + `state` + `saveState` rồi `require('../mastery-store.js')`): test `getHeatmapGroups` (lọc kind/level/query tiếng Việt có dấu), `bulkUpdateNodes` (đổi mức + status đồng bộ), `bulkMoveNodes` (lọc con cháu trùng, chặn depth > 4, chặn thả vào exam, cập nhật `masteryRef.setNodeId`), và `restoreSubjectSnapshot` khôi phục nguyên trạng.

---

## Kế hoạch kiểm thử (Verification)

1. **Kiểm tra tĩnh & Unit test**:
   ```bash
   node scripts/test-mastery-upgrade.mjs && node --check mastery-store.js && node --check mastery.js
   ```
   - Kiểm tra `?v=...` đã tăng trong `index.html` cho `mastery-store.js`, `mastery.js`, `mastery.css`, `mobile.css`.
2. **Kiểm thử trình duyệt thực tế (`python3 -m http.server`) trên Desktop `1280×800` & Mobile `360×800`**:
   - Chuyển qua lại `🌳 Cây` ↔ `🟩 Bản đồ nhiệt`: Sliding Pill trượt mượt; các mục lá gom đúng theo từng Chương/Sách cấp 1; lọc mức độ/loại và gõ tìm kiếm VNI (`"Đề"`, `"Đạo hàm"`) chính xác, không bị `"DĐề"`.
   - Bấm 1 chạm vào ô Heatmap xoay mức độ `2 → 3` (thấy pháo giấy + Toast Undo) → bấm `Hoàn tác` quay về `2`.
   - Mở popover `⋯` trên ô Heatmap → thử `🌳 Mở trên Cây` (tự chuyển về Cây và nhảy/bung tới đúng mục) và `⏱ Focus ngay`.
   - Bật `☑ Chọn nhiều` ở cả Cây & Heatmap → chọn nhiều mục → đổi mức hàng loạt → bấm `Undo 5s`; gắn hạn ôn hàng loạt; chuyển nhánh hàng loạt (kiểm tra cả nhánh hợp lệ lẫn case bị chặn quá 4 cấp) → sang tab `Focus & Thi thử` kiểm tra cây Tasks khớp 100%.
   - Xác nhận **0 lỗi Console** và **0 tràn ngang** (`scrollWidth <= innerWidth`) trên `360×800`.

---

## Quy trình hoàn tất Phase 2
1. Đảm bảo sạch file tạm (`git status`).
2. Cập nhật [`AGENTS.md`](../../AGENTS.md) (`## Bản đồ mã nguồn` nếu có chi tiết mới) và đánh dấu `- [x]` cho **Phase 2** trong [`docs/plans/megaplan-studyos-ux-focus-motion.md`](./megaplan-studyos-ux-focus-motion.md).
3. Tự động `git add`, `git commit` với thông điệp rõ nghĩa và `git push origin main`.
4. In lại nguyên văn khung **Prompt mở phiên của Phase 3** (copy từ [`exp-phase-3-goal-pacing.md`](./exp-phase-3-goal-pacing.md)) ở cuối câu trả lời.
