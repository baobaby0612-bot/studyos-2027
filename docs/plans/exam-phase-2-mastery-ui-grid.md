# Phase 2: Giao diện Chuyên đề + Bộ đề, Lưới nhanh `01..40` & Chuyển đổi 1 chạm

- **Phạm vi**: Nâng cấp giao diện tab **Chuyên đề** ([`mastery.js`](../../mastery.js), [`mastery.css`](../../mastery.css), [`mobile.css`](../../mobile.css), [`index.html`](../../index.html)) để hiển thị đẹp & trực quan cả **Chuyên đề**, **Bộ đề / Sách luyện đề**, **Sách lai**, và **Thẻ Đề thi mini**; bổ sung chế độ **Lưới nhanh `01..40`**, modal **Tạo nhanh bộ N đề**, nút **Chuyển đổi dữ liệu có sẵn 1 chạm**, nâng cấp modal chỉnh sửa `#modal-mastery-node-edit`, và lọc sạch đề thi khỏi các tính năng gợi ý chuyên đề yếu.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành Phase 1 (`mastery-store.js` & `app.js`).

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 2 của lộ trình Hợp nhất Bộ đề luyện thi vào Bản đồ Chuyên đề theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-mastery-exam-sets.md và docs/plans/exam-phase-2-mastery-ui-grid.md.
2. Triển khai trọn vẹn Phase 2 trong mastery.js, mastery.css, mobile.css và tăng ?v=... trong index.html.
3. Chạy node --check mastery.js và kiểm thử qua HTTP server cục bộ trên Desktop (1280px) + Mobile (360px): tạo nhanh bộ 40 đề, chuyển đổi 1 chạm cuốn có sẵn, chuyển qua lại chế độ Danh sách ↔ Lưới ô số (01..40), nhập điểm / Chờ chấm ngay trên dòng đề, kiểm tra đồng bộ tức thì sang Bảng luyện đề / Sổ tay lỗi sai / Biểu đồ phong độ, và xác nhận 0 tràn ngang, 0 lỗi Console.
4. Cập nhật AGENTS.md và đánh dấu [x] Phase 2 trong docs/plans/megaplan-mastery-exam-sets.md.
5. Tự động git commit và git push origin main, rồi in nguyên văn Prompt mở phiên của Phase 3 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. Tab **Chuyên đề** giữ chung 1 cây thống nhất kèm chip lọc nhanh (`Tất cả | 📚 Chuyên đề | 📝 Bộ đề / Đề thi`), hoạt động mượt với tìm kiếm tiếng Việt (IME) và bộ lọc mức độ.
2. Thẻ **Bộ đề (`exam_set`)** hiển thị badge Loại đề, tiến độ riêng (`Đã làm X/40 đề · TB Yđ · Cao nhất Zđ · ⏱ Giờ học`), nút **`☰ Danh sách` ↔ `▦ Lưới nhanh`**, **`+ Sinh thêm đề`** và **`📊 Biểu đồ`**. **Sách lai** hiển thị song song tiến độ Chuyên đề + Đề thi.
3. Dòng **Đề thi (`exam`)** không hiện khung *"Chưa có dạng/bài học nào"*, thay bằng thẻ luyện đề gọn: điểm nổi bật / `⏳ Chờ chấm` / `Chưa làm`, chi tiết điểm phần (`PI/PII/PIII` hoặc câu HSG), lỗi sai, và các nút **`⏱ Thi`**, **`✎ Nhập / Sửa điểm`**, **`▶ Focus`**, `✎`, `✕`.
4. Chế độ **Lưới nhanh `01..40`** hiển thị bảng ô số gọn gàng trên cả Desktop & Mobile `360px`, bấm ô nào hiện ngay thẻ chi tiết & hành động nhanh của đề đó bên dưới lưới.
5. Modal **Tạo nhanh bộ N đề** (`#modal-mastery-batch-exams`) tạo bộ 40 đề + Loại đề trong 1 giây; nút **Chuyển đổi dữ liệu có sẵn 1 chạm** tự phát hiện và nâng cấp cuốn như *Thực chiến luyện đề hóa* (40 đề đã nhập sẵn).
6. Node Đề thi / Bộ đề không làm nhiễu chip gợi ý `#modal-exam`, badge `⚠ Sai N đề`, hộp thoại đánh dấu `Còn yếu`, hay `⚡ Xếp lịch ôn dạng yếu`.

---

## Chi tiết thay đổi từng file

### 1. `[MODIFY] mastery.js`

#### A. State giao diện & Toolbar đầu tab Chuyên đề
- Thêm state module:
  - `let activeMasteryKindFilter = 'all';` (`'all' | 'topic' | 'exam'`).
  - `const selectedGridExamBySet = new Map();` (lưu `setNodeId -> examNodeId` đang được chọn khi xem dạng lưới).
- Trong `injectViewsAndNav()`:
  - Thêm nút **`+ Bộ đề nhanh`** (`#btn-mastery-batch-exams`) cạnh nút `📋 Dán mục lục` trong `#form-mastery-add-topic`.
  - Trong `.mastery-toolbar-row`: bổ sung nhóm pill `#mastery-kind-filters` (`Tất cả`, `📚 Chuyên đề`, `📝 Đề thi`) đặt gọn cùng `#mastery-level-filters`.
- Cập nhật `evaluateBranchMatch(node, depth, filterLvl, normQuery, foldQuery, cache)` (truyền thêm `filterKind` hoặc đọc `activeMasteryKindFilter`):
  - Nếu `filterKind === 'topic'`: chỉ khớp node `nodeKind === 'topic'` (hoặc nhánh có con khớp `'topic'`).
  - Nếu `filterKind === 'exam'`: chỉ khớp node `nodeKind === 'exam' || nodeKind === 'exam_set'` (hoặc nhánh có hậu duệ là `'exam'` / `'exam_set'`, giúp Sách lai vẫn hiện và mở đúng nhánh đề bên trong!).
  - Tìm kiếm IME-safe vẫn khớp tên đề, ghi chú đề, hoặc tên Loại đề.

#### B. Render Thẻ Đề thi (`nodeKind === 'exam'`)
- Trong `renderMasteryNode(sub, node, depth, idx, siblingCount, ctx)`:
  - Nếu `node.nodeKind === 'exam'`:
    - `canHaveChildren = false` (không hiện nút expand `▸`, không hiện khung *"Chưa có dạng/bài học nào"*).
    - Lấy ngữ cảnh & điểm qua `M.resolveExamContext(sub.id, node.id)` (`linkedExam`, `duration`, `categoryId`, `displayName`).
    - Xây dựng phần hiển thị kết quả:
      - Chưa làm: badge xám `Chưa làm · ${duration}p`.
      - Chờ chấm (`linkedExam.pending`): badge vàng `⏳ Chờ chấm` (kèm ước lượng nếu có) + ngày làm.
      - Đã chấm: badge điểm nổi bật (`${Number(linkedExam.totalScore).toFixed(2)} / ${linkedExam.maxScore}đ`) tô màu theo mức độ (Đỏ `<7` / Vàng `7-8.5` / Xanh `>=8.5`), ngày làm, mini-chip phần (`PI / PII / PIII` hoặc `C1..C6` HSG), và tag nguyên nhân lỗi nếu có.
    - Cụm nút hành động gọn trên dòng đề:
      - `⏱ Thi` (`data-mn-exam-timer="${node.id}"`)
      - `✎ Nhập điểm` / `✎ Sửa điểm` (`data-mn-exam-grade="${node.id}"`)
      - `▶ Focus` (`data-mn-focus="${node.id}"`) — dùng cho chữa đề
      - `✎` (`data-mn-edit="${node.id}"`) & `✕` (`data-mn-del="${node.id}"`)

#### C. Render Thẻ Bộ đề (`nodeKind === 'exam_set'`), Sách lai & Lưới nhanh `01..40`
- Trên header của node `exam_set` hoặc nhánh lai (`m.isHybrid`):
  - Hiện badge loại: `🗂 Bộ đề` (kèm chấm màu & tên Loại đề nếu có) hoặc `📚+📝 Sách lai`.
  - Thanh submeta:
    - Nếu `m.examCount > 0 && m.topicLeafCount === 0` (Bộ đề thuần):
      `Đã làm ${m.examDoneCount}/${m.examCount} đề${m.examPendingCount ? ` (${m.examPendingCount} chờ chấm)` : ''}${m.examAvgScore !== null ? ` · TB ${m.examAvgScore}đ · Cao nhất ${m.examBestScore}đ` : ''}` + progress bar theo `(m.examDoneCount / m.examCount) * 100%`.
    - Nếu `m.isHybrid` (Sách lai):
      `Chuyên đề: ${strongTopicLeafCount}/${m.topicLeafCount} vững · Đề thi: ${m.examDoneCount}/${m.examCount}${m.examAvgScore !== null ? ` (TB ${m.examAvgScore}đ)` : ''}`.
- Khi nhánh đang mở (`isExpanded`):
  - **Banner gợi ý chuyển đổi 1 chạm**: nếu `node.nodeKind === 'topic'` và `M.convertSubtreeToExamSet(sub.id, node.id, { dryRun: true })` phát hiện `examCandidates >= 2`, hiện banner gọn `.mastery-convert-hint-banner`:
    `Phát hiện ${examCandidates} đề thi bên trong — [🔄 Chuyển thành Bộ đề]` (`data-mn-convert-set="${node.id}"`).
  - **Thanh điều khiển Bộ đề** (khi `node.nodeKind === 'exam_set'` hoặc `m.examCount > 0`):
    - Segmented toggle **`☰ Danh sách`** | **`▦ Lưới nhanh`** (`data-mn-set-view="${node.id}|list"` / `grid`).
    - Nút **`+ Sinh thêm đề`** (`data-mn-add-batch="${node.id}"`).
    - Nút **`📊 Biểu đồ`** (`data-mn-open-analytics="${node.id}"`, nếu có `examCategoryId` hoặc đề đã chấm).
  - **Chế độ Lưới nhanh (`node.viewMode === 'grid'`)**:
    - Helper `extractShortExamLabel(name, fallbackIdx)`: lấy số đề gọn (`Đề số 01` → `01`, `Đề minh họa 12` → `12`, hoặc rút gọn tên).
    - Render `.mastery-exam-grid`: mỗi ô `[data-mn-grid-pick="${node.id}|${examNode.id}"]` hiện nhãn ngắn (`01..40`) + điểm (`8.75` / `⏳` / `—`), tô class màu `.is-done-strong`, `.is-done-ok`, `.is-done-weak`, `.is-pending`, `.is-todo`, `.is-selected`.
    - Ô đang chọn (`selectedGridExamBySet.get(node.id)` hoặc ô đầu tiên) hiển thị thẻ `.mastery-grid-selected-card` ngay bên dưới lưới với đầy đủ chi tiết & nút **`⏱ Thi thật`**, **`✎ Nhập/Sửa điểm`**, **`▶ Focus chữa đề`**, **`✎ Sửa`**, **`✕ Xóa`**.
    - Nếu trong cùng bộ đề có các nhánh con không phải `'exam'` (sách lai), render phần nhánh con theo dạng cây bình thường để không ẩn mất chương chuyên đề.
  - Ở cuối panel của node `exam_set` thuần (không có nhánh chuyên đề), điều chỉnh placeholder form thêm nhanh từ *"Thêm Dạng / Bài học mới..."* thành *"Thêm 1 đề mới (VD: Đề số 41)..."* cho tự nhiên.

#### D. Modal Tạo nhanh Bộ N đề (`#modal-mastery-batch-exams`)
- Inject modal `#modal-mastery-batch-exams` trong `injectViewsAndNav()`:
  - Chọn chế độ/đích: `(Tạo Bộ đề mới ở gốc môn học)` HOẶC chọn 1 nhánh cấp 1–3 đang có (`depth < MAX_DEPTH`).
  - Input: **Tên Bộ đề / Sách luyện đề** (ẩn/khóa khi thêm tiếp vào bộ đang chọn), **Tiền tố tên đề** (mặc định `Đề số`), **Số bắt đầu** (tự động dò số lớn nhất + 1 nếu thêm tiếp vào bộ sẵn có!), **Số lượng cần tạo** (1–200, mặc định `40`), **Độ rộng số** (VD đệm 2 chữ số `01, 02...`), **Thời gian làm mặc định (phút)** (mặc định theo môn đang chọn), **Loại đề** (`Tự tạo Loại đề riêng theo tên bộ` hoặc chọn từ `state.examCategories`).
  - Live preview hiển thị tên 3 đề đầu và đề cuối (`Sẽ tạo: Đề số 01, Đề số 02, Đề số 03 ... Đề số 40 (40 đề)`).

#### E. Nâng cấp `#modal-mastery-node-edit` & Kết nối Bảng luyện đề
- Trong `#modal-mastery-node-edit`:
  - Thêm dropdown `#edit-mn-kind` (`Chuyên đề / Bài học`, `Bộ đề / Sách luyện đề`, `Đề thi cụ thể`), disable option không hợp lệ (`exam` nếu có con; `exam_set` nếu `depth >= MAX_DEPTH`).
  - Khối `#edit-mn-exam-set-box` (hiện khi chọn `exam_set`): dropdown chọn/gộp Loại đề (`#edit-mn-exam-cat`), input thời gian mặc định (`#edit-mn-exam-dur`), và nút *"Áp dụng Loại đề này cho các đề đã chấm bên trong"*.
  - Khối `#edit-mn-exam-item-box` (hiện khi chọn `exam`): input thời gian riêng của đề (`#edit-mn-exam-dur`), thông tin kết quả liên kết & nút mở thẳng `#modal-exam`.
- Hành vi click các nút trên thẻ Đề:
  - `[data-mn-exam-grade]`: gọi `ensureExamCategoryForNode`, lấy `ctx = M.resolveExamContext(curSub.id, nodeId)`. Nếu `ctx.linkedExam` tồn tại → gọi `openExamModal(ctx.linkedExam, { autoGrade: ctx.linkedExam.pending, masteryRef: { subjectId: curSub.id, nodeId, setNodeId: ctx.setNode?.id || '' } })`. Nếu chưa → gọi `openExamModal(null, { subject: ctx.examSubject, name: ctx.displayName, duration: ctx.duration, categoryId: ctx.categoryId, masteryRef: { subjectId: curSub.id, nodeId, setNodeId: ctx.setNode?.id || '' } })`.
  - `[data-mn-exam-timer]`: nếu `typeof window.startExamTimerForMasteryNode === 'function'` thì gọi ngay; (ở Phase 2, nếu Phase 3 chưa triển khai thì tạm mở Pomodoro + báo nhắc Phase 3).
  - `[data-mn-del]`: nếu node `exam` đang có `linkedExam` hoặc `exam_set` có đề đã chấm bên trong, thông báo rõ trong `askConfirm` rằng *"Điểm đã lưu bên Bảng luyện đề vẫn được giữ lại an toàn"*.
- Expose `window.jumpToMasteryNode(subjectId, nodeId)`:
  - Chọn `activeMasterySubId = subjectId`, xóa bộ lọc đang chặn nếu cần, bung mở toàn bộ tổ tiên của `nodeId`, nếu cha là `exam_set` đang ở chế độ `grid` thì set `selectedGridExamBySet.set(parent.id, nodeId)`, gọi `window.switchTab('mastery')`, cuộn tới `[data-node-id="${nodeId}"]` (hoặc thẻ grid đang chọn) và gắn class highlight 1.6s.
- Lắng nghe `studyos:exam-deleted` để re-render `#view-mastery` nếu đang mở.

#### F. Lọc sạch node Đề thi khỏi tính năng Chuyên đề lý thuyết cũ
- `renderExamTopicSuggestions()`: lọc bỏ node `nodeKind === 'exam' || nodeKind === 'exam_set'`.
- `computeMasteryMistakeStats()`: chỉ quét node `nodeKind === 'topic'` (không gắn `⚠ Sai N đề` nhầm lên ô `Đề số 01`).
- `handleExamSavedForMastery(exam)`: chỉ quét các lá `nodeKind === 'topic'` để gợi ý đánh dấu `Còn yếu`.
- `collectWeakReviewQueue(scope)`: chỉ đưa các lá `nodeKind === 'topic'` vào `⚡ Xếp lịch ôn dạng yếu`.

### 2. `[MODIFY] mastery.css` & `mobile.css`
- Style mới trong `mastery.css`:
  - `.mastery-exam-set-badge`, `.mastery-hybrid-badge`.
  - `.mastery-set-toolbar` (segmented switcher `☰ Danh sách | ▦ Lưới nhanh`, nút `+ Sinh thêm đề`, `📊 Biểu đồ`).
  - `.mastery-convert-hint-banner` (banner gợi ý chuyển đổi 1 chạm nổi bật dịu mắt).
  - `.mastery-exam-row` (thẻ đề mini gọn gàng thay thế khung subtopic cũ: `.mastery-exam-score-pill`, `.is-pending`, `.is-todo`, `.exam-action-group`).
  - `.mastery-exam-grid` & `.mastery-grid-cell` & `.mastery-grid-selected-card` (lưới ô số `01..40` có màu trạng thái rõ ràng).
  - Highlight `.is-jump-highlight` khi nhảy từ Bảng luyện đề sang.
- Responsive `<= 960px` (`360px`) trong `mastery.css` & `mobile.css`:
  - `#form-mastery-add-topic` xuống hàng gọn với nút `+ Bộ đề nhanh` + `📋 Dán mục lục`.
  - `.mastery-exam-grid` co thành 4–5 cột cân đối trên `360px`, `.mastery-exam-row` wrap nút hành động 2 dòng gọn gàng, 0 thanh cuộn ngang.

### 3. `[MODIFY] index.html`
- Tăng `?v=...` cho `mastery.js`, `mastery.css`, `mobile.css`.

---

## Cạm bẫy & Edge cases cần tránh

1. **Cuốn *Thực chiến luyện đề hóa* đã nhập sẵn 40 đề**: khi người dùng mở cuốn này lần đầu sau Phase 2, banner *"Phát hiện 40 đề thi — 🔄 Chuyển thành Bộ đề"* phải hiện ngay; bấm 1 chạm là chuyển thành `exam_set` + 40 `exam` con + tự tạo Loại đề `"Thực chiến luyện đề hóa"`, giữ nguyên ghi chú & giờ học cũ.
2. **Sách lai (VD *Sách tư duy giải đề toán*)**: không bao giờ ẩn mất chương chuyên đề khi chuyển sang lọc/xem bộ đề nếu nhánh con khớp filter; không hiện banner gợi ý chuyển toàn bộ sách thành Bộ đề thuần nếu phần lớn con là chương chuyên đề (chỉ gợi ý ở đúng nhánh con chứa bộ đề nếu có).
3. **Bấm vào ô trên Lưới nhanh không làm mất vị trí cuộn**: khi chọn ô `23` trong lưới 40 đề, re-render hoặc cập nhật chỉ thẻ chi tiết bên dưới / panel bộ đề không làm giật cuộn lên đầu trang.

---

## Kế hoạch kiểm thử (Verification)

1. **Cú pháp JS**:
   ```bash
   node --check mastery.js
   ```
2. **HTTP server cục bộ & Trình duyệt (Desktop `1280×800` & Mobile `360×800`)**:
   - Mở Tab Chuyên đề: thử `+ Bộ đề nhanh` tạo bộ `Thực chiến luyện đề hóa` (40 đề, 50p) → kiểm tra tạo xong 40 đề + 1 Loại đề trong 1s, không hiện ở Bảng luyện đề khi chưa làm.
   - Chuyển đổi dữ liệu cũ: tạo 1 mục thường chứa 5 `"Đề số 01..05"` → kiểm tra thấy banner chuyển đổi 1 chạm → bấm chuyển thành Bộ đề thành công.
   - Bấm `✎ Nhập điểm` trên `Đề số 01` → lưu điểm `8.75` (sai 2 câu) → kiểm tra `Đề số 01` thành `Done · Vững`, Bộ đề hiện `1/40 · TB 8.75 · Cao nhất 8.75`, sang Bảng luyện đề thấy dòng đề + badge `📘 Thực chiến luyện đề hóa` (bấm vào nhảy ngược về đúng Đề số 01!), Sổ tay lỗi sai & Biểu đồ phong độ hiện đúng loại đề riêng.
   - Bật chế độ **`▦ Lưới nhanh`** trên `360×800`: bấm chọn các ô `01`, `02`, kiểm tra thẻ chi tiết & các nút thao tác hiển thị vừa khít 0 tràn ngang.
   - Xóa `Đề số 01` ở Bảng luyện đề → quay lại Chuyên đề thấy `Đề số 01` quay về `Chưa làm` (vẫn đủ 40 đề).
   - Kiểm tra 0 lỗi Console, 0 thanh cuộn ngang, F5 giữ nguyên chế độ Grid/List.
