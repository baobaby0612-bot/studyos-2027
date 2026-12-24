# Phase 2: Tab `🃏 Flashcard`, Cây 4 tầng dùng chung, Quản lý 2 Bộ thẻ & Đính kèm ảnh

> **Thuộc lộ trình**: [`megaplan-flashcards.md`](./megaplan-flashcards.md) (Phase **2 / 6**)
> **Phụ thuộc**: Phase 1 (`flashcards-store.js`) đã hoàn tất.
> **Mục tiêu**: Tạo giao diện hoàn chỉnh cho tab **`🃏 Flashcard`** (2 cột Dark Pastel, Responsive Mobile `360px`), dùng chung 100% cây 4 tầng từ `StudyOSMastery`, lọc riêng 2 bộ **📘 Lý thuyết** / **⚠️ Lỗi sai hay mắc**, modal thêm/sửa thẻ `#modal-fc-editor` có dán ảnh `Ctrl+V` nén JPEG `<= 800px` & xem trước KaTeX live.

---

## 1. Phạm vi tệp tạo mới & chỉnh sửa

- **[NEW] `flashcards.js`** — expose `window.StudyOSFlashcardsUI` và `window.openFlashcardsForNode(subjectKey, nodeId, opts)`.
- **[NEW] `flashcards.css`** — style Dark Pastel đồng bộ `style.css` / `mastery.css` / `motion.css`, kèm `@media (max-width: 960px)` cho Mobile `360px`.
- **[MODIFY] `app.js`** — bổ sung `if (tabName === 'flashcards' && window.StudyOSFlashcardsUI) window.StudyOSFlashcardsUI.render();` trong `switchTab()`.
- **[MODIFY] `index.html`** — nạp `flashcards.css?v=1` (trước `mobile.css`) và `flashcards.js?v=1` (sau `mastery.js`, trước `sync.js`), tăng `?v=N` cho `app.js`.

---

## 2. Yêu cầu kỹ thuật chi tiết

### 2.1. Inject Navigation & View
- Inject nút Sidebar `<button class="nav-item" data-tab="flashcards">` ngay sau nút `Chuyên đề & Luyện đề` (kèm `<span class="nav-badge hidden" id="nav-fc-due-badge">0</span>`).
- Cập nhật badge `#nav-fc-due-badge` mỗi khi nhận `studyos:flashcards-changed` hoặc `studyos:synced`.
- Inject `<section class="view" id="view-flashcards">` vào `.main-content`.
- Giữ tương thích với `StudyOSMotion` (`initSlidingPills`, chuyển tab mượt).

### 2.2. Layout 2 cột Dark Pastel (`#view-flashcards`)
- **Cột trái (`.fc-tree-sidebar`)**:
  - Tab chọn môn (`HSG Toán`, `Toán TN`, `Vật lí`, `Hóa học` hoặc theo `StudyOSMastery` hiện có).
  - Sơ đồ cây 4 tầng (Tầng 1 Chuyên đề/Sách → Tầng 2 Chương/Phần → Tầng 3 Dạng/Bài học → Tầng 4 Mục nhỏ), có nút thu/mở `▸/▾`, mặc định thu gọn nhánh lớn và nhớ trạng thái mở trong RAM.
  - Hiển thị badge gọn trên từng node: số thẻ `Lý thuyết` (xanh pastel), `Lỗi sai` (hồng/cam pastel) và chấm báo số thẻ đến hạn.
  - Mục đặc biệt **`📦 Thẻ chưa gắn mục`** (chỉ hiện khi có thẻ mồ côi do node cũ bên Chuyên đề bị xóa) cho phép bấm dời thẻ sang nhánh khác.
  - Nút **`+ Thêm mục nhanh`** ngay trong cây (ghi trực tiếp node mới vào `StudyOSMastery` để phân chia mục nhỏ khi làm Flashcard).
  - Trên Mobile (`<= 960px`): cột trái biến thành Drawer / Sheet trượt gọn mở bằng nút `☰ Chọn bài học`, đảm bảo 0 tràn ngang trên `360px`.
- **Cột phải (`.fc-workspace-main`)**:
  - Header hiển thị breadcrumb `Môn > Chuyên đề > Bài học > Mục nhỏ`, nút `▶ Ôn đến hạn (N)`, `🔥 Ôn tự do / Nhồi`, `✨ Tạo từ AI / Prompt`, `+ Thêm thẻ`.
  - Công tắc **`Gộp cả mục con`** (bật mặc định khi đứng ở Môn/Chuyên đề/Chương).
  - Hàng KPI ngắn gọn: *Tổng thẻ* · *Đến hạn hôm nay* · *Lý thuyết* · *Lỗi sai* · *Đã vững* · *Streak*.
  - Sliding Pill lọc bộ thẻ (`#fc-deck-switch`): `Tất cả` | `📘 Lý thuyết` | `⚠️ Lỗi sai`.
  - Ô tìm kiếm VNI-safe (`bindImeSafeInput`) + chip lọc trạng thái (`Tất cả` / `Đến hạn` / `Mới` / `Chưa vững`).
  - Danh sách thẻ dạng card gọn (mặt trước, preview mặt sau, tag, badge độ vững/ngày ôn tiếp, thumbnail ảnh nếu có), render công thức toán theo vùng qua `StudyOSExamPapers.renderMathInScope(container)` (với fallback tự nạp KaTeX CDN `0.16.9`).

### 2.3. Modal Thêm / Sửa thẻ (`#modal-fc-editor`)
- Đăng ký với `StudyOSModalStack` và áp `hardenVietnameseTextInputs()`.
- Các trường:
  - Chọn **Bộ thẻ**: `📘 Lý thuyết` hoặc `⚠️ Lỗi sai hay mắc` (tự đổi nhãn gợi ý mặt trước/sau theo loại bộ: *Câu hỏi / Định lý* vs *Bẫy / Tình huống dễ sai* → *Cách tránh & Lời giải đúng*).
  - Chọn **Vị trí gắn** (`Môn` + `Chuyên đề/Bài/Mục nhỏ`, mặc định nhánh đang mở).
  - **Mặt trước**, **Mặt sau**, **Gợi ý (tùy chọn)**, **Tags** (phân cách dấu phẩy).
  - **Đính kèm ảnh minh họa** riêng cho Mặt trước & Mặt sau: nút chọn file + hỗ trợ dán ảnh `Ctrl+V`, tự nén bằng `<canvas>` sang JPEG `<= 800px` nền trắng (tương tự `exam-papers.js`), kèm nút xem lớn và nút gỡ ảnh.
  - Khung **Xem trước KaTeX** cập nhật debounce `200ms`.
- Khi xóa thẻ: gọi `StudyOSFlashcards.deleteCard(id)` và hiện Toast 2.0 `↺ Hoàn tác` 5 giây (`restoreCardSnapshot`).
- Khi ở nhánh chưa có thẻ: hiện Empty State đẹp có 2 nút rõ ràng `✨ Tạo Prompt cho AI` và `+ Tự thêm thẻ đầu tiên`.

---

## 3. Kế hoạch kiểm thử (Verification)

1. `node --check flashcards.js && node --check app.js`
2. Kiểm thử trên trình duyệt thật (HTTP server cục bộ) ở Desktop `1280×800` và Mobile `360×800`:
   - Tab `🃏 Flashcard` mở đúng, badge `#nav-fc-due-badge` cập nhật live.
   - Cây 4 tầng đồng bộ với `StudyOSMastery`, thêm mục nhanh từ Flashcard thấy ngay bên tab Chuyên đề.
   - Tạo/sửa/xóa/undo thẻ ở cả 2 bộ Lý thuyết & Lỗi sai, dán ảnh JPEG nén `<= 800px`, công thức KaTeX render đẹp.
   - Mô phỏng xóa 1 node bên Chuyên đề → thẻ cũ hiện trong `📦 Thẻ chưa gắn mục` và dời được sang nhánh mới.
   - 0 lỗi Console, 0 tràn ngang trên `360×800`.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy triển khai Phase 2 của hệ thống Flashcard Thông minh cho StudyOS 2027.
Đọc AGENTS.md, docs/plans/megaplan-flashcards.md và docs/plans/fc-phase-2-workspace-tree-crud.md trước khi sửa code.
Nhiệm vụ chính:
1. Tạo flashcards.js (window.StudyOSFlashcardsUI, window.openFlashcardsForNode) và flashcards.css theo giao diện Dark Pastel (hỗ trợ Mobile 360px 0 tràn ngang).
2. Inject nút tab 🃏 Flashcard (kèm badge #nav-fc-due-badge) trên Sidebar và view #view-flashcards, nối switchTab('flashcards') trong app.js.
3. Xây dựng layout 2 cột: cây 4 tầng dùng chung StudyOSMastery (+ nhóm Thẻ chưa gắn mục & + Thêm mục nhanh), khu vực quản lý 2 bộ Lý thuyết / Lỗi sai, Sliding Pill, tìm kiếm VNI-safe, render KaTeX qua StudyOSExamPapers.renderMathInScope (kèm fallback CDN KaTeX).
4. Xây dựng modal #modal-fc-editor tương thích StudyOSModalStack, hỗ trợ dán ảnh Ctrl+V nén JPEG <= 800px, live preview KaTeX, xóa kèm Toast Undo 5s.
5. Cập nhật index.html (flashcards.css?v=1, flashcards.js?v=1, tăng ?v=N cho app.js), chạy node --check & kiểm tra Desktop 1280x800 + Mobile 360x800.
Sau khi hoàn tất: cập nhật AGENTS.md, tự động git commit + git push origin main, và in sẵn nguyên văn Prompt mở phiên Phase 3.
```
