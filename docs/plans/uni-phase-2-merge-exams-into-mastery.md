# Phase 2: Hợp nhất `Bảng luyện đề` vào tab thống nhất `Chuyên đề & Luyện đề`

- **Phạm vi**: Gỡ bỏ hoàn toàn tab `Bảng luyện đề` (`#view-exams` dạng `<table>` 8 cột), đổi tên tab Chuyên đề thành **`Chuyên đề & Luyện đề`** (sidebar thu gọn còn **5 tab**), nâng cấp `#view-mastery` với 2 góc nhìn chuyển 1 chạm (**`🌳 Cây Chuyên đề & Bộ đề`** + tự gom **`📝 Đề lẻ / Ngoài sách`** theo Loại đề ngay trong từng môn, và **`📋 Lịch sử đề đã làm`** với giao diện thẻ đồng bộ, lọc **Môn / Chờ chấm / Loại đề / Nguyên nhân mất điểm / Mức độ `NB-TH-VDT-VDC`**, nút **`⚙ Loại đề`** giữ nguyên **Gộp loại đề 1 chạm**, và chuyển chế độ *Mới nhất* ↔ *Gom theo Bộ đề / Loại đề*), đồng thời giữ tương thích ngược 100% cho mọi cầu nối cũ.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành **Phase 1**.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 2 của lộ trình Hợp nhất Luyện đề & Lỗi sai vào Chuyên đề + Thông báo Lịch học PWA theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-unified-exams-reminders.md và docs/plans/uni-phase-2-merge-exams-into-mastery.md.
2. Triển khai trọn vẹn Phase 2 trong index.html, mastery.js, app.js, resources.js, sync.js, mastery.css và mobile.css (tăng ?v=... tương ứng trong index.html):
   - Gỡ tab Bảng luyện đề ([data-tab="exams"] & #view-exams), đổi tên tab Chuyên đề thành "Chuyên đề & Luyện đề" nằm ngay sau "Lịch tuần & TKB" (sidebar còn đúng 5 tab).
   - Thêm thanh chuyển 2 góc nhìn trong #view-mastery: "🌳 Cây Chuyên đề & Bộ đề" (kèm nhóm "📝 Đề lẻ / Ngoài sách" gom theo Loại đề ở cuối mỗi môn) và "📋 Lịch sử đề đã làm" (giao diện thẻ/nhóm đồng bộ Chuyên đề, lọc Môn + ⏳ Chờ chấm + Loại đề + Nguyên nhân mất điểm + Mức độ NB/TH/VDT/VDC, tìm kiếm IME-safe, nút + Thêm đề thi & ⚙ Loại đề giữ nguyên Gộp loại đề 1 chạm).
   - Cập nhật tương thích ngược cho switchTab('exams'/'mistakes'), renderExamsTable(), Hôm nay (nút Chờ chấm), cầu nối nộp bài Thi thật, resources.js (?quickAdd=exam), và sync.js (hsg_exam_inbox).
3. Kiểm thử đầy đủ: chạy node --check cho toàn bộ JS đã sửa, chạy HTTP server cục bộ kiểm tra Desktop 1280×800 và Mobile 360×800 (mọi bộ lọc, gõ IME tiếng Việt, mở popup #modal-exam-detail từ cả Cây lẫn Lịch sử đề, đề lẻ, gộp loại đề, nộp bài Focus & Thi thật, mô phỏng ?quickAdd=exam, 0 lỗi Console, 0 tràn ngang).
4. Cập nhật AGENTS.md (Bản đồ mã nguồn) và đánh dấu [x] Phase 2 trong docs/plans/megaplan-unified-exams-reminders.md.
5. Tự động git commit và git push origin main, rồi in nguyên văn Prompt mở phiên của Phase 3 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. Sidebar chỉ còn đúng **5 tab**: `Hôm nay` · `Lịch tuần & TKB` · `Chuyên đề & Luyện đề` · `Focus & Thi thử` · `Biểu đồ phong độ`. Không còn `[data-tab="exams"]` và `<section id="view-exams">`.
2. Trong `#view-mastery`:
   - Header có nút **`+ Thêm đề thi`** bên cạnh `✨ AI Tách mục lục`, `⚡ Xếp lịch ôn dạng yếu`, `+ Thêm môn`.
   - Thanh chuyển subview ngay dưới header: **`🌳 Cây Chuyên đề & Bộ đề`** ⇄ **`📋 Lịch sử đề đã làm`** (hiển thị badge `⏳ N` khi có đề chờ chấm).
3. Ở góc nhìn **`🌳 Cây Chuyên đề & Bộ đề`**:
   - Cây 4 tầng, Lưới `01..40`, Sách lai giữ nguyên toàn vẹn.
   - Cuối mỗi môn tự động hiện nhóm thu/mở **`📝 Đề lẻ / Ngoài sách (N)`** gom theo từng `Loại đề` cho tất cả đề trong `state.exams` thuộc môn đó nhưng **không có `masteryRef`** trỏ vào node Bộ đề nào (VD: Đề Sở, Đề trường, đề từ `hsg_toan_tphcm`). Nhấn bất kỳ thẻ đề nào → mở `#modal-exam-detail`.
4. Ở góc nhìn **`📋 Lịch sử đề đã làm`**:
   - Giao diện thẻ đồng bộ 100% với Chuyên đề (không có `<table>` cuộn ngang).
   - Đầy đủ bộ lọc: Pill môn (`Tất cả`, `HSG Toán`, `Toán TN`, `Vật lí`, `Hóa học`, **`⏳ Chờ chấm (N)`**), dropdown **Loại đề** (+ nút **`⚙ Loại đề`** mở `#modal-exam-cats` giữ nguyên tính năng gộp loại đề 1 chạm), dropdown **Nguyên nhân mất điểm**, dropdown **Mức độ câu sai (`NB`/`TH`/`VDT`/`VDC`)**, ô tìm kiếm IME-safe (tên đề, chuyên đề, ghi chú lỗi sai, ghi chú câu sai, nhận xét), và toggle **`🕒 Mới nhất`** ↔ **`🗂 Gom theo Bộ đề / Loại đề`**.
   - Mỗi thẻ đề hiển thị gọn: tên đề, badge môn, `Loại đề` (đổi nhanh hoặc bấm vào mở `#modal-exam-detail`), badge `📘 Bộ đề` (nhấn nhảy sang cây đúng vị trí), điểm/Chờ chấm, chip tóm tắt phần & mức độ câu sai, trích đoạn lỗi sai/nhận xét, và nút thao tác nhanh (`✎ Nhập điểm` / `✎ Sửa`, `⏱ Thi lại`, `✕`).
5. Toàn bộ caller cũ (`switchTab('exams')`, `switchTab('mistakes')`, `renderExamsTable()`, Today pending alert, `ExamSubmitBridge`, `?quickAdd=exam`, `hsg_exam_inbox`) hoạt động trơn tru không lỗi null DOM.

---

## Đặc tả kỹ thuật chi tiết

### 1. `[MODIFY] index.html`
- Xóa nút `<button class="nav-item" data-tab="exams">...</button>` trong `.nav-menu`.
- Xóa toàn bộ `<section class="view" id="view-exams">...</section>`.
- Tăng `?v=...` cho `mastery.css`, `mobile.css`, `app.js`, `mastery.js`, `resources.js`, `sync.js`.

### 2. `[MODIFY] mastery.js`
1. **Cập nhật vị trí & tên nav item `mastery`**:
   - Khi inject nút `[data-tab="mastery"]`: đặt tên `Chuyên đề & Luyện đề` và chèn ngay **sau** `[data-tab="calendar"]` (tức trước `[data-tab="pomodoro"]`) để đúng thứ tự 5 tab: `Hôm nay` → `Lịch tuần & TKB` → `Chuyên đề & Luyện đề` → `Focus & Thi thử` → `Biểu đồ phong độ`.
2. **Nâng cấp HTML khung `#view-mastery`**:
   - Header: thêm `<button type="button" class="btn-primary btn-sm" id="btn-mastery-add-exam">+ Thêm đề thi</button>`.
   - Thanh chuyển subview `#mastery-subview-switch` đặt ngay đầu `.mastery-scroll-wrap`:
     - `<button type="button" class="ms-subview-btn active" data-ms-subview="tree">🌳 Cây Chuyên đề &amp; Bộ đề</button>`
     - `<button type="button" class="ms-subview-btn" data-ms-subview="history">📋 Lịch sử đề đã làm <span class="ms-pending-pill hidden" id="ms-history-pending-pill"></span></button>`
   - Chia 2 container con trong `.mastery-scroll-wrap`:
     - `#mastery-tree-pane`: chứa toàn bộ UI cây Chuyên đề hiện có + `#mastery-standalone-exams-block` ở cuối danh sách môn.
     - `#mastery-history-pane.hidden`: chứa thanh filter Lịch sử đề (`#mh-subject-filters`, `#mh-category-filter`, `#btn-mh-manage-cats`, `#mh-reason-filter`, `#mh-level-filter`, `#mh-search-input`, `#mh-group-mode-switch`) và danh sách thẻ `#mh-exams-list`.
3. **Biến trạng thái & Hàm `window.openMasteryHistoryView(opts)`**:
   - State trong IIFE: `activeMasterySubView = 'tree'` (`'tree' | 'history'`), `mhSubjectFilter = 'all'`, `mhCategoryFilter = 'all'`, `mhReasonFilter = 'all'`, `mhLevelFilter = 'all'`, `mhSearchQuery = ''`, `mhGroupMode = 'latest'` (`'latest' | 'grouped'`), `expandedStandaloneCatIds = new Set()`, `expandedHistoryGroupIds = new Set()`.
   - Expose `window.openMasteryHistoryView = (opts = {}) => { ... }`: hỗ trợ `{ subject, categoryId, reason, level, groupMode, search }`, chuyển `activeMasterySubView = 'history'`, đồng bộ trạng thái filter controls và chuyển tab sang `'mastery'`.
   - Cập nhật `window.switchTab`:
     - Nếu `tabName === 'exams'` hoặc `tabName === 'mistakes'` → tự gọi `window.openMasteryHistoryView(...)` (chuyển thành `tabName = 'mastery'` với subview `'history'`).
     - Expose `window.refreshUnifiedExamsView = () => { syncPendingPillBadge(); if (isViewMasteryActive()) renderActiveMasterySubView(); }` để [`app.js`](../../app.js) gọi qua shim `renderExamsTable()`.
4. **Render khối `📝 Đề lẻ / Ngoài sách` trong góc nhìn `tree`**:
   - Với `curSub` đang chọn: map `curSub.id` sang subject key trong `state.exams` (`hsg`, `toan`, `ly`, `hoa`; nếu là môn tự tạo khác thì bỏ qua hoặc match theo `subject`).
   - Lọc các `exam` thuộc `state.exams` có `ex.subject === subKey` và **chưa gắn vào node còn tồn tại trong `state.mastery`** (tức `!ex.masteryRef?.nodeId || !StudyOSMastery.findNode(ex.masteryRef.nodeId, ex.masteryRef.subjectId)`).
   - Nếu có ít nhất 1 đề lẻ: render 1 card có thể thu/mở (nhớ trạng thái `expandedStandaloneBlock`), bên trong gom theo `categoryId` (`examCategories`) với thống kê `Số đề · Đã chấm / Chờ chấm · TB · Cao nhất`, mỗi đề dùng giao diện thẻ giống `.mastery-exam-row` — nhấn vào mở `window.openExamDetailModal(ex.id)`.
   - Nếu bấm nút `📝 Bộ đề / Đề thi` ở `#mastery-kind-filters`: cả Bộ đề trong cây lẫn khối *Đề lẻ / Ngoài sách* đều giữ hiển thị.
5. **Render góc nhìn `📋 Lịch sử đề đã làm` (`renderExamHistoryView()`)**:
   - Lọc `state.exams` theo `mhSubjectFilter` (`all | hsg | toan | ly | hoa | pending`), `mhCategoryFilter`, `mhReasonFilter`, `mhLevelFilter` (kiểm tra `extractWrongItemsFromExam(ex).some(w => w.level === mhLevelFilter)`), và `mhSearchQuery` (IME-safe `stripDiacritics`, khớp `name`, `topics`, `mistakes`, `comment`, và `wrong.note`).
   - Xây dựng helper render thẻ đề thống nhất `renderHistoryExamCardHtml(ex)` (đồng bộ phong cách `.mastery-topic-card`):
     - Header: Tên đề (click mở `#modal-exam-detail`), `subject-badge`, badge `Loại đề` (kèm dropdown đổi nhanh hoặc hiển thị chip + chọn nhanh), badge `📘 Tên bộ đề` (click `jumpToMasteryNode`), ngày làm, thời lượng, điểm (`score-pill` / `⏳ Chờ chấm` + ước lượng).
     - Body gọn: chip điểm từng phần (`C1..C6` hoặc `PI/PII/PIII`), badge lỗi theo mức độ (`Sai 2 VDT`), tags `Nguyên nhân`, dòng trích ngắn ghi chú lỗi sai (click mở popup để xem trọn).
     - Actions: `✎ Nhập điểm` / `✎ Sửa`, `⏱ Thi lại`, `✕ Xóa` (xác nhận `askConfirm`, xóa và phát `studyos:exam-deleted`).
   - Chế độ **`🕒 Mới nhất`**: sắp xếp theo `date DESC, createdAt DESC` và render danh sách thẻ.
   - Chế độ **`🗂 Gom theo Bộ đề / Loại đề`**: gom các đề theo `masteryRef.setNodeId` (nếu thuộc Bộ đề) hoặc `categoryId` (nếu đề lẻ), hiển thị header nhóm accordion giống hệt thẻ Bộ đề (tên nhóm, số đề, điểm TB, điểm cao nhất, nút `📊 Biểu đồ` nhảy sang Analytics), mở rộng ra là danh sách thẻ đề bên trong.
   - Nút `⚙ Loại đề` (`#btn-mh-manage-cats`): gọi `window.openManageExamCatsModal?.()` để giữ trọn vẹn hộp thoại quản lý & **Gộp loại đề 1 chạm**.
6. **Cập nhật các điểm điều hướng trong `mastery.js`**:
   - Nút `#btn-today-open-pending` ở tab **Hôm nay**: gọi `window.openMasteryHistoryView({ subject: 'pending' })`.
   - `launchExamFromBridge` (cầu nối nộp bài Thi thật):
     - Sau khi nộp xong, chuyển sang `mastery`: nếu có `activeRef?.nodeId` thì nhảy về đúng node trong `tree`; nếu đề lẻ thì mở subview `history`.
   - `studyos:exam-saved` & `studyos:exam-deleted` & `studyos:synced`: cập nhật badge `⏳ N` và re-render subview đang mở (`tree` hoặc `history`).

### 3. `[MODIFY] app.js`
- Gỡ bỏ các biến/DOM listener chết gắn trực tiếp tới `#exams-table-body`, `#exam-subject-filters`, `#exam-filter-category`, `#exam-search-input`, `#btn-open-exam-modal` (đổi sang kiểm tra `?.` an toàn hoặc xóa listener của `#view-exams` cũ).
- Giữ `function renderExamsTable()` làm shim gọn:
  ```js
  function renderExamsTable() {
    if (typeof window.refreshUnifiedExamsView === 'function') {
      window.refreshUnifiedExamsView();
    }
  }
  ```
- Cập nhật `refreshCategorySelects()`: ngoài `#exam-category` và `#analytics-err-cat-filter`, cập nhật thêm `#mh-category-filter` nếu tồn tại.
- Expose `window.openManageExamCatsModal = openManageExamCatsModal;` và `window.extractWrongItemsFromExam = extractWrongItemsFromExam;` để `mastery.js` dùng trực tiếp không lặp code.
- Trong `mergeExamCategories` / `#form-add-exam-cat` / `[data-del-exam-cat]`: gọi `renderExamsTable()` (tự refresh `mastery.js`) + `renderAnalytics()`.
- Trong `switchTab(tabName)`: nếu `tabName === 'exams'` hoặc `'mistakes'` và `window.openMasteryHistoryView` tồn tại, chuyển hướng qua `mastery` subview `history`.

### 4. `[MODIFY] resources.js` & `sync.js`
- Trong [`resources.js`](../../resources.js) (`handleQuickAddFromUrl` với `mode === 'exam'`): thay `window.switchTab('exams')` bằng `window.openMasteryHistoryView ? window.openMasteryHistoryView({ subject: 'hsg' }) : window.switchTab('mastery')` trước khi mở `openExamModal(...)`.
- Trong [`sync.js`](../../sync.js) (`importHsgExamInbox`): giữ gọi `renderExamsTable()` + `renderAnalytics()` + `studyos:synced` và xác nhận hoạt động mượt với giao diện mới không báo lỗi.

### 5. `[MODIFY] mastery.css` & `mobile.css`
- Style cho `.ms-subview-switch`, `.ms-subview-btn`, `.ms-pending-pill`, `#mastery-history-pane`, thanh lọc lỗi sai (`#mh-reason-filter`, `#mh-level-filter`), `.mh-exam-card`, `.mh-group-card`, `.ms-standalone-card`.
- Kiểm tra trên `360px`: toàn bộ thanh switch, dãy pill lọc, dropdown loại đề/nguyên nhân/mức độ và thẻ đề co giãn linh hoạt, `scrollWidth <= innerWidth`.

---

## Kế hoạch kiểm thử Phase 2

1. **Static check**:
   - `node --check app.js && node --check mastery.js && node --check resources.js && node --check sync.js`
   - Xác nhận trong `index.html` không còn `#view-exams` / `[data-tab="exams"]` và đã tăng `?v=...`.
2. **HTTP Server E2E (`1280×800` & `360×800`)**:
   - Xác nhận sidebar có đúng 5 tab theo đúng thứ tự.
   - Ở góc nhìn **Cây Chuyên đề & Bộ đề**: kiểm tra Bộ 40 đề, Sách lai, và khối **Đề lẻ / Ngoài sách** (tạo thêm 1 đề Sở mới ở nút `+ Thêm đề thi` → xuất hiện ngay trong cả *Đề lẻ* lẫn *Lịch sử đề đã làm*).
   - Ở góc nhìn **Lịch sử đề đã làm**: thử lần lượt các bộ lọc (`Môn`, `⏳ Chờ chấm`, `Loại đề`, `Nguyên nhân mất điểm`, `Mức độ NB/TH/VDT/VDC`), gõ tiếng Việt có dấu IME, chuyển qua lại *Mới nhất* ↔ *Gom theo Bộ đề / Loại đề*, bấm `⚙ Loại đề` kiểm tra tính năng **Gộp loại đề 1 chạm**.
   - Nhấn vào đề bất kỳ ở cả 2 góc nhìn → mở chuẩn `#modal-exam-detail`.
   - Kiểm tra tab **Hôm nay** (bấm vào cảnh báo Chờ chấm), luồng `⏱ Thi thật` → nộp bài, và mô phỏng URL `?quickAdd=exam&data=...` → mọi cầu nối chạy chuẩn, 0 lỗi Console, 0 tràn ngang ở `360×800`.
