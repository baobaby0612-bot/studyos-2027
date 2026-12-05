# Phase 1: Popup Chi tiết Đề thi & Lỗi sai (`#modal-exam-detail`) + Gỡ tab `Sổ tay lỗi sai`

- **Phạm vi**: Xây dựng Popup xem chi tiết đầy đủ cho mọi đề thi (`#modal-exam-detail`) tích hợp toàn bộ thông tin điểm số, câu sai, mức độ, nguyên nhân và nhận xét lỗi sai; gắn thao tác nhấn mở Popup trên mọi đề ở cả *Bảng luyện đề* lẫn *Tab Chuyên đề* (Danh sách + Lưới `01..40`); đồng thời gỡ bỏ hoàn toàn tab & view `Sổ tay lỗi sai` khỏi giao diện mà không làm hỏng các cầu nối gọi `renderMistakes()` hay `switchTab('mistakes')`.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Không (Phase khởi đầu).

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 1 của lộ trình Hợp nhất Luyện đề & Lỗi sai vào Chuyên đề + Thông báo Lịch học PWA theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-unified-exams-reminders.md và docs/plans/uni-phase-1-exam-detail-remove-mistakes.md.
2. Triển khai trọn vẹn Phase 1: xây dựng Popup Chi tiết Đề thi & Lỗi sai (#modal-exam-detail) trong app.js và mastery.js, gắn sự kiện nhấn mở popup trên mọi đề (cả Bảng luyện đề lẫn Chuyên đề ở cả chế độ Danh sách và Lưới 01..40), gỡ tab & view Sổ tay lỗi sai khỏi index.html, style chuẩn Desktop + Mobile 360px trong style.css / mastery.css / mobile.css, và tăng ?v=... trong index.html.
3. Kiểm thử đầy đủ: chạy node --check cho các file JS đã sửa, chạy HTTP server cục bộ kiểm tra thực tế trên Desktop 1280×800 và Mobile 360×800 (mở popup cho đề HSG đã làm, đề TN đã làm, đề Chờ chấm, đề Chưa làm; thử các nút Sửa/Nhập điểm, Thi lại, Focus, Về Bộ đề, Xóa; xác nhận tab Sổ tay lỗi sai đã biến mất sạch và 0 lỗi Console, 0 tràn ngang).
4. Cập nhật AGENTS.md (nếu cần) và đánh dấu [x] Phase 1 trong docs/plans/megaplan-unified-exams-reminders.md.
5. Tự động git commit và git push origin main, rồi in nguyên văn Prompt mở phiên của Phase 2 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. Tab sidebar `Sổ tay lỗi sai` (`[data-tab="mistakes"]`) và `<section id="view-mistakes">` được gỡ sạch khỏi [`index.html`](../../index.html); nhãn trong `#modal-exam` được cập nhật phù hợp (không còn nhắc *"tự đồng bộ vào Sổ tay lỗi sai"*).
2. Nhấn vào **bất kỳ đề thi nào** (trên `#exams-table-body`, trên hàng đề trong `#view-mastery`, hoặc trên thẻ chọn/nút xem chi tiết của Lưới nhanh `01..40`) đều mở Popup **`#modal-exam-detail`** hiển thị rõ ràng, đẹp mắt:
   - **Đề đã chấm**: Hero tổng điểm + xếp màu, thanh phân tích từng phần (**HSG**: Câu 1..6 kèm điểm/max & ghi chú từng câu; **TN THPT**: Phần I / II / III), Chuyên đề liên quan, Nguyên nhân mất điểm, Hộp ghi chú lỗi sai, Danh sách chi tiết các câu sai kèm badge `NB`/`TH`/`VDT`/`VDC`/`HSG` & ghi chú riêng từng câu, Nhận xét chung, ngày làm, thời gian làm, giờ Focus chữa đề, badge `📘 Bộ đề` nhảy về sách.
   - **Đề Chờ chấm**: Badge `⏳ Chờ chấm`, điểm tự ước lượng (nếu có), ghi chú phân vân/nhận xét, nút nổi bật **`✎ Nhập điểm ngay`**.
   - **Đề chưa làm trong Bộ đề**: Tóm tắt thông tin đề (tên, bộ sách, môn, thời gian quy định, link đề, ghi chú mục, thời gian Focus đã tích lũy) và nút **`⏱ Thi thật`**, **`✎ Nhập điểm ngay`**, **`▶ Focus`**, **`✎ Sửa mục`**, **`🗑 Xóa đề`**.
3. Các nút trong Popup (`✎ Sửa kết quả`, `⏱ Thi lại`, `▶ Focus chữa đề`, `📘 Xem trong Chuyên đề`, `🗑 Xóa đề`) hoạt động chuẩn xác, không bị xung đột với nút thao tác nhanh trên từng dòng.
4. `renderMistakes()` giữ làm shim rỗng an toàn và `switchTab('mistakes')` tự redirect sang `'exams'` (đến Phase 2 sẽ redirect sang `'mastery'` chế độ lịch sử).
5. Không có lỗi Console hay lỗi null reference nào ở [`app.js`](../../app.js) / [`mastery.js`](../../mastery.js) / [`sync.js`](../../sync.js); hiển thị chuẩn trên cả Desktop `1280×800` và Mobile `360×800`.

---

## Đặc tả kỹ thuật chi tiết

### 1. `[MODIFY] index.html`
- Xóa nút điều hướng `<button class="nav-item" data-tab="mistakes">...</button>` trong `.nav-menu`.
- Xóa toàn bộ `<section class="view" id="view-mistakes">...</section>`.
- Trong `#modal-exam`, đổi label `Những lỗi sai cần lưu ý (tự đồng bộ vào Sổ tay lỗi sai)` thành `Những lỗi sai cần lưu ý (hiển thị trong Chi tiết đề)`.
- Tăng `?v=...` cho các file CSS/JS được sửa (`style.css`, `mastery.css`, `mobile.css`, `app.js`, `mastery.js`).

### 2. `[MODIFY] app.js`
1. **Dọn code liên quan `#view-mistakes` đã xóa**:
   - Tại `bindEvents()`: xóa listener gắn vào `mistake-filter-subject`, `mistake-filter-reason`, `mistake-filter-level`, `mistake-search-input` (hoặc dùng `?.` và gỡ bỏ hẳn logic render cũ).
   - Chuyển `renderMistakes()` thành hàm no-op an toàn (`function renderMistakes() {}`) để mọi caller bên ngoài ([`sync.js`](../../sync.js), [`mastery.js`](../../mastery.js)) không lỗi cho tới Phase 2.
   - Trong `switchTab(tabName)`: nếu `tabName === 'mistakes'`, tự chuyển thành `'exams'` trước khi active view/tab.
2. **Xây dựng Modal Popup Chi tiết Đề thi (`#modal-exam-detail`)**:
   - Inject modal `#modal-exam-detail` vào `document.body` trong `injectDynamicControls()` (hoặc đặt trong `index.html`) với cấu trúc:
     - `.modal-backdrop.hidden#modal-exam-detail` → `.modal-box.modal-lg.exam-detail-modal-box`
     - Header: nút đóng `✕`, tiêu đề tên đề, hàng metadata pills (`subject-badge`, `cat-badge-sm`, badge `📘 Bộ đề` nhấn nhảy tới Chuyên đề nếu có `masteryRef`, ngày làm, thời lượng, giờ Focus chữa đề nếu `> 0`, link tài liệu `↗` nếu có).
     - Body (`#exam-detail-body`):
       - **Hero Card**:
         - Đề đã chấm: Điểm to (`17.50 / 20` hoặc `8.75 / 10`), tô màu theo mức độ (`M.suggestLevelFromScore` hoặc ngưỡng `>=8.5`, `>=7`, `<7` / HSG `>=16.5`, `>=13`, `<13`), kèm tag so sánh ước lượng cũ nếu từng có `estimatedScore`.
         - Đề Chờ chấm: Badge `⏳ Chờ chấm điểm`, hiển thị `Ước lượng: Xđ` (nếu có).
         - Đề chưa làm: Badge `○ Chưa làm · N phút chuẩn`.
       - **Chi tiết điểm từng phần** (chỉ khi đã chấm):
         - Nếu `exam.subject === 'hsg' && exam.scoring?.questions`: lưới thẻ từng câu (`Câu 1..6`, điểm `score / max`, thanh mini tỷ lệ, và hiển thị `q.note` ngay bên dưới nếu câu đó có ghi chú!).
         - Nếu TN THPT (`exam.scoring?.parts`): 3 thẻ **Phần I** (điểm + số câu sai), **Phần II** (điểm + chi tiết từng câu sai ý), **Phần III** (điểm + số câu sai).
       - **Khu vực Lỗi sai & Bẫy đề** (thay thế hoàn toàn Sổ tay lỗi sai):
         - Chuyên đề liên quan (`exam.topics`) dạng chip rõ ràng.
         - Nguyên nhân mất điểm (`exam.reasons`) dạng tag nổi bật.
         - Hộp ghi chú lỗi sai (`exam.mistakes`) với viền nhấn màu HSG (dạng `white-space: pre-wrap`).
         - Danh sách chi tiết câu sai (`extractWrongItemsFromExam(exam)`): từng item hiện badge mức độ (`NB`/`TH`/`VDT`/`VDC` hoặc `HSG`), tên câu (`Phần II - Câu 3 (2/4 ý)`), và `w.note` đầy đủ không bị cắt.
         - Nếu đề đã chấm mà hoàn toàn không có lỗi sai/nhận xét nào, hiện thông báo ngắn gọn tích cực hoặc gợi ý bấm *Sửa kết quả* để ghi chú thêm.
       - **Nhận xét chung (`exam.comment`)** (hoặc ghi chú node đối với đề chưa làm).
     - Footer (`#exam-detail-footer`):
       - Chế độ **Đã chấm / Chờ chấm**:
         - Nút chính: **`✎ Nhập điểm ngay`** (nếu `pending`) hoặc **`✎ Sửa kết quả`** (nếu đã chấm) — đóng `#modal-exam-detail` và mở `openExamModal(exam, { autoGrade: exam.pending, masteryRef })`.
         - Nút **`⏱ Thi lại`**: đóng `#modal-exam-detail`; nếu có `masteryRef` hợp lệ gọi `window.startExamTimerForMasteryNode(ref.subjectId, ref.nodeId)`; nếu là đề lẻ gọi hàm trợ giúp mở tab `pomodoro` ở chế độ `exam` điền sẵn môn/tên đề/thời lượng (hoặc expose helper từ `pomodoro.js` / set inputs và switchTab).
         - Nút **`▶ Focus chữa đề`**: nếu có `masteryRef` gọi `window.startFocusForMasteryNode(ref.subjectId, ref.nodeId)`; nếu đề lẻ thì tạo/chọn quick task `"Chữa đề: " + exam.name` hoặc chuyển sang `pomodoro`.
         - Nút **`🗑 Xóa đề`**: xác nhận qua `askConfirm(...)`, xóa khỏi `state.exams`, đóng popup, `saveState()`, render lại, phát `studyos:exam-deleted`.
       - Chế độ **Đề chưa làm**:
         - **`⏱ Thi thật`** → `window.startExamTimerForMasteryNode(subId, nodeId)`
         - **`✎ Nhập điểm ngay`** → `window.openGradeModalForMasteryExamNode(subId, nodeId)`
         - **`▶ Focus`** → `window.startFocusForMasteryNode(subId, nodeId)`
         - **`✎ Sửa mục`** → mở `openNodeEditModal`
         - **`🗑 Xóa đề`** → xóa node khỏi Bộ đề (có `askConfirm`).
   - Expose: `window.openExamDetailModal(examOrId, opts = {})` (tìm `exam` mới nhất trong `state.exams` theo ID nếu truyền string; hỗ trợ `opts.unattemptedNode`, `opts.subjectId`, `opts.masteryRef`).
3. **Gắn click mở Popup trên `#exams-table-body`**:
   - Trong `renderExamsTable()`: thêm `data-open-exam-detail="${e.id}"` và con trỏ `cursor: pointer` vào mỗi `<tr>` (hoặc tên đề/ô điểm).
   - Trong click handler của `#exams-table-body`: nếu không trúng các nút `[data-toggle-note]`, `[data-jump-mastery]`, `[data-grade-exam]`, `[data-edit-exam]`, `[data-del-exam]`, hoặc `<select data-quick-cat>` thì mở `openExamDetailModal(rowId)`.

### 3. `[MODIFY] mastery.js`
1. **Expose `window.openExamDetailForMasteryNode(subId, nodeId)`**:
   - Dùng `StudyOSMastery.resolveExamContext(subId, nodeId)` lấy `linkedExam`, `node`, `setNode`, `duration`, `examSubject`, `displayName`.
   - Nếu có `linkedExam` → gọi `window.openExamDetailModal(linkedExam, { masteryRef: { subjectId: subId, nodeId, setNodeId: setNode?.id || '' }, node })`.
   - Nếu **chưa có `linkedExam`** → gọi `window.openExamDetailModal(null, { unattemptedNode: node, subjectId: subId, examContext: eCtx })`.
   - Cung cấp thêm callback nội bộ (hoặc expose `window.openMasteryNodeEditModal(subId, nodeId)` và `window.deleteMasteryNodeWithConfirm(subId, nodeId)`) để `#modal-exam-detail` có thể sửa/xóa node đề chưa làm mượt mà.
2. **Gắn click mở Popup trên mọi đề trong `#view-mastery`**:
   - Trong `renderExamNodeRow()`: đổi vùng `.mastery-sub-info` từ `data-mn-exam-grade` sang `data-mn-exam-detail="${node.id}"` (title: `"Nhấn để xem chi tiết đề & lỗi sai"`). Vẫn giữ nút riêng `✎ Sửa điểm` / `✎ Nhập điểm` (`data-mn-exam-grade`) ở `.exam-action-group`.
   - Trong `renderGridSelectedCardHtml()`:
     - Click vào phần header/tên đề của `.mastery-grid-selected-card` hoặc thêm nút `🔍 Chi tiết` (hoặc click thẳng vào card trừ các nút action) sẽ mở `openExamDetailForMasteryNode(sub.id, examNode.id)`.
   - Trong `topicListEl` click handler: bắt `[data-mn-exam-detail]` → gọi `openExamDetailForMasteryNode(curSub.id, el.dataset.mnExamDetail)`.
   - Nếu đang ở `#modal-exam-detail` và vừa sửa/lưu điểm hoặc xóa đề xong → popup đóng lại và `mastery.js` đã tự render cập nhật qua `studyos:exam-saved` / `studyos:exam-deleted`.

### 4. `[MODIFY] style.css`, `mastery.css`, `mobile.css`
- Style hoàn chỉnh cho `.exam-detail-modal-box`, `.ed-hero-card`, `.ed-meta-row`, `.ed-parts-grid`, `.ed-part-card`, `.ed-wrong-list`, `.ed-wrong-item`, `.ed-mistake-box`, `.ed-footer-actions`.
- Đảm bảo ở `360px` (`mobile.css`): modal chiếm rộng thoáng (`calc(100vw - 16px)`), các nút footer tự xuống hàng đẹp (`flex-wrap: wrap`), không chữ nào bị tràn ngang (`scrollWidth <= innerWidth`).

---

## Kế hoạch kiểm thử Phase 1

1. **Static check**:
   - `node --check app.js && node --check mastery.js`
   - Kiểm tra [`index.html`](../../index.html) đã bỏ `[data-tab="mistakes"]` & `#view-mistakes`, đã tăng `?v=...`.
2. **HTTP Server E2E (`1280×800` & `360×800`)**:
   - Nạp dữ liệu thử (hoặc dữ liệu mẫu gồm: 1 đề HSG 6 câu có ghi chú từng câu + `mistakes` + `reasons`; 1 đề Hóa TN có `p1/p2/p3` sai + `NB/TH/VDT/VDC`; 1 đề `Chờ chấm` có `estimatedScore`; 1 Bộ đề 40 đề có đề đã chấm và đề chưa làm).
   - Kiểm tra sidebar không còn tab `Sổ tay lỗi sai`.
   - Nhấn vào từng loại đề ở *Bảng luyện đề*, *Cây Chuyên đề (Danh sách)*, và *Lưới nhanh 01..40* → xác nhận `#modal-exam-detail` mở đúng chế độ và hiển thị đủ dữ liệu không mất chi tiết nào so với Sổ tay lỗi sai cũ.
   - Thử từng nút trong Popup: `✎ Sửa kết quả`, `✎ Nhập điểm ngay`, `⏱ Thi lại` / `⏱ Thi thật`, `▶ Focus`, `📘 Về Bộ đề`, `🗑 Xóa đề` → mọi luồng hoạt động chuẩn, 0 lỗi Console, 0 thanh cuộn ngang ở `360×800`.
