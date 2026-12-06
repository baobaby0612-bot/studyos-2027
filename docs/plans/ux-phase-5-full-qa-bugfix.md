# Phase 5: Kiểm tra tổng toàn diện, rà soát hồi quy & sửa triệt để lỗi phát sinh

- **Phạm vi**: Rà soát tổng thể toàn bộ codebase `studyos-2027` sau 4 Phase (kiểm tra tĩnh toàn bộ 10 file JS, unit test Node cho store / error reasons / AI mapper, kiểm thử trình duyệt End-to-End qua HTTP server trên cả **Desktop `1280×800`** và **Mobile `360×800`**, rà soát hồi quy 100% tính năng cũ, kiểm tra Xuất/Nhập `.json` & dung lượng Firestore `sync.js`), **sửa triệt để mọi lỗi phát sinh hoặc chi tiết UI/UX chưa mượt** ở các file từ Phase 1–4.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành **Phase 1**, **Phase 2**, **Phase 3** và **Phase 4**.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 5 (Phase cuối kiểm tra tổng toàn diện & sửa lỗi phát sinh) của lộ trình Nâng cấp UX Chuyên đề – Luyện đề, Kéo thả, Quản lý Lỗi sai & AI Đọc Ghi chú theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-ux-polish-workflow.md và docs/plans/ux-phase-5-full-qa-bugfix.md.
2. Chạy kiểm tra tĩnh (node --check toàn bộ 10 file JS, kiểm tra ?v=... trong index.html, kiểm tra XSS & đảm bảo API key / studyos_reminders_fired_v1 không lọt vào state, .json hay Firestore) và chạy bộ test tích hợp Node bao phủ moveNodeToPosition, suggestNextExamNameInSet, state.errorReasons và applyScannedExamToModal.
3. Khởi chạy HTTP server cục bộ và kiểm thử thực tế toàn bộ 10 hạng mục trong Ma trận QA trên cả Desktop 1280×800 và Mobile 360×800: Modal Stack Manager & Esc, chống lỗi gõ VNI ("Đề" không bị "DĐề") trên mọi ô nhập, nút + Thêm đề ở 3 nơi, thu gọn khung thêm mục con & không bung mục lá, modal hợp nhất 📥 Nhập mục lục 2 tab, kéo thả ⋮⋮ sắp xếp & đổi nhánh (cùng cấp, reparent, depth guard, sync Pomodoro), quản lý 1 danh sách Nguyên nhân mất điểm (Thêm/Đổi tên/Xóa/Khôi phục + lọc + biểu đồ), AI quét bảng điểm tách riêng mistakes & comment, hồi quy tính năng cũ, Xuất/Nhập .json & payload sync.js.
4. Sửa triệt để toàn bộ lỗi phát sinh hoặc điểm lệch UI/UX tìm được trong các file liên quan và tăng ?v=... tương ứng trong index.html, sau đó chạy lại kiểm thử xác nhận 100% pass (0 lỗi Console, 0 tràn ngang).
5. Cập nhật AGENTS.md và đánh dấu [x] Phase 5 trong docs/plans/megaplan-ux-polish-workflow.md, tự động git commit và git push origin main, rồi tổng kết chi tiết toàn bộ đợt nâng cấp.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. **100% file JS sạch lỗi cú pháp**: `node --check` pass toàn bộ 10 file JS trong repo (`app.js`, `mastery-store.js`, `resources.js`, `automation.js`, `pomodoro.js`, `music.js`, `mastery.js`, `reminders.js`, `sw.js`, `sync.js`).
2. **Suite kiểm thử tích hợp tự động pass 100%**: bao phủ `suggestNextExamNameInSet`, `moveNodeToPosition` (reorder, reparent, guards, sync `masteryRef`), quản lý `state.errorReasons` (add/rename cascade/delete preserve/reset/JSON migration), và `applyScannedExamToModal` (`mistakes` + `comment` + append + legacy `notes`).
3. **Toàn bộ 10 hạng mục trong Ma trận QA trình duyệt pass 100%** trên cả `1280×800` và `360×800`: **0 lỗi Console**, **0 thanh cuộn ngang**, **0 mất đồng bộ**, **0 hỏng tính năng cũ**.
4. Mọi lỗi phát sinh đều đã được sửa triệt để, tăng `?v=...` chuẩn xác trong [`index.html`](../../index.html) và kiểm thử lại đạt 100%.

---

## Ma trận kiểm thử toàn diện (10 Hạng mục bắt buộc)

### Hạng mục 1 — Static Audit, Bảo mật & Cache-busting
- Chạy kiểm tra cú pháp toàn bộ file JS:
  ```bash
  node --check app.js && node --check mastery-store.js && node --check resources.js && node --check automation.js && node --check pomodoro.js && node --check music.js && node --check mastery.js && node --check reminders.js && node --check sw.js && node --check sync.js
  ```
- Kiểm tra mọi `<link rel="stylesheet">` và `<script>` trong [`index.html`](../../index.html) đều có `?v=...` mới nhất khớp mọi file đã sửa từ Phase 1–5.
- Kiểm tra không còn CSS/JS dư thừa xung đột (`z-index: 220`, `style="z-index:340"`, nút/hộp dán mục lục trùng lặp cũ).
- Kiểm tra XSS (`escapeHtml`, `normalizeUrl`), và xác nhận Gemini API key / `studyos_reminders_fired_v1` tuyệt đối không lọt vào `state`, `.json` export hay Firestore.

### Hạng mục 2 — Modal Stack Manager (`z-index`) & Phím `Escape`
- Mở chồng thực tế mọi cặp modal trên Desktop `1280×800` và Mobile `360×800`:
  - `#modal-exam` → `#modal-exam-cats` → `#modal-confirm`
  - `#modal-exam` → `#modal-error-reasons` → `#modal-confirm`
  - `#modal-exam` → `#modal-gemini-settings`
  - `#modal-ai-syllabus` → `#modal-gemini-settings`
  - `#modal-exam-detail` → `#modal-exam` → `#modal-error-reasons`
  - Pomodoro Mobile Tasks overlay (`#pomo-tasks-panel`) / Drawer Settings → `#modal-pomo-labels` / `#modal-pomo-move-to-mastery` / `#modal-mastery-node-edit` / `#modal-exam`
- Xác nhận lớp trên cùng luôn nhận click bình thường và có `z-index` cao hơn lớp dưới; bấm `Escape` chỉ đóng đúng 1 lớp trên cùng; mở modal trên Mobile tự thu gọn sidebar drawer.

### Hạng mục 3 — Chống lỗi gõ VNI (`"Đề"` → `"DĐề"`) toàn app
- Kiểm tra các ô `#exam-name`, `#batch-ex-prefix`, `#input-mastery-search`, `#mh-search-input`, `#pomo-exam-name`, `#pt-m-detail-title`, `#pt-detail-title`, `#input-mastery-topic-name`, `#imp-paste-textarea`:
  - Đều có `autocomplete="off"`, `autocorrect="off"`, `autocapitalize="off"`, `spellcheck="false"`.
  - Mô phỏng sự kiện gõ VNI (`D` → `Backspace` + `Đ` → `ề` và `compositionstart`/`compositionend`): giá trị giữ nguyên `"Đề"`, không nhảy con trỏ, không mất focus khi re-render hoặc tick Pomodoro.

### Hạng mục 4 — Nút `+ Thêm đề` cạnh `📊 Biểu đồ` ở 3 nơi
- **Bộ đề trong Cây Chuyên đề**: bấm `+ Thêm đề` / `+ Đề` → điền sẵn Môn, Loại đề, tên gợi ý, banner Bộ đề. Thử bấm **Hủy** (xác nhận không tạo node rác). Thử bấm **Lưu kết quả** → node `exam` mới tự sinh trong Bộ đề và hiển thị ngay điểm số.
- **Nhóm trong `📝 Đề lẻ / Ngoài sách`**: bấm `+ Thêm đề` cạnh `📊 Biểu đồ` → điền sẵn Môn + Loại đề đó.
- **Nhóm trong `📋 Lịch sử đề đã làm` (`🗂 Gom theo Bộ đề / Loại đề`)**: kiểm tra cả nhóm Bộ đề lẫn nhóm Đề lẻ.

### Hạng mục 5 — Tối ưu gọn Mobile `360×800` & Desktop ở Cây Chuyên đề
- Thêm chuyên đề/mục con mới, bấm `Mở rộng hết`, nhập mục lục: các mục lá chưa có con **không tự bung mở rộng**.
- Bên trong nhánh mở, mặc định chỉ hiển thị thanh 2 nút gọn `+ Thêm mục con` & `📥 Nhập mục lục`; chạm `+ Thêm mục con` mới mở form và chạm `✕` đóng gọn lại.

### Hạng mục 6 — Modal hợp nhất `📥 Nhập mục lục` 2 Tab
- Xác nhận đầu trang và trong nhánh con chỉ còn đúng 1 nút `📥 Nhập mục lục` (không còn nút/hộp thừa).
- Thử **Tab 1 (`📋 Dán mục lục nhanh (Thụt lề)`)**: Tab thụt lề, Dán mẫu thử, Nhập ngay vào Bản đồ.
- Thử nút **Chuyển sang Tab AI** → văn bản chuyển sang Tab 2; thử dán ảnh ở Tab 1 → tự chuyển sang Tab 2 và nạp ảnh; kiểm tra Copy Prompt 0đ & cây xem trước tương tác.

### Hạng mục 7 — Kéo thả `⋮⋮` sắp xếp & đổi nhánh PC + Mobile
- Xác nhận không còn cột `▲`/`▼`, thay bằng `⋮⋮`.
- Thử kéo thả trên **Desktop `1280×800`**:
  - Đổi thứ tự cùng cấp (trên/dưới với vạch highlight ngang).
  - Thả vào trong mục khác (khung nổi `↳ Thả vào trong`, tự mở nhánh đích).
  - Kiểm tra chặn vượt quá 4 cấp (cảnh báo đỏ `.is-drop-invalid`), chặn thả vào con cháu, chặn thả vào node `exam` lá.
  - Kiểm tra kéo 1 đề sang Bộ đề khác → `masteryRef.setNodeId` tự đồng bộ.
  - Kiểm tra phím `ArrowUp`/`ArrowDown` trên tay cầm `⋮⋮`.
- Thử Pointer Events cảm ứng trên **Mobile `360×800`**: kéo thả từ `⋮⋮` mượt, vuốt vùng ngoài vẫn cuộn trang bình thường.
- Chuyển sang tab `Focus & Thi thử` kiểm tra cây Tasks đồng bộ đúng thứ tự & cấu trúc mới.

### Hạng mục 8 — Quản lý Nguyên nhân mất điểm (`state.errorReasons`)
- Mở `⚙ Quản lý` cạnh `Nguyên nhân mất điểm (chọn nhanh)` trong `#modal-exam`:
  - **Thêm** loại lỗi mới → xuất hiện ở `#modal-exam`, `#mh-reason-filter`, `#chart-error-reasons`.
  - **Đổi tên** loại lỗi đang gắn trên đề cũ → tự cập nhật trên tất cả đề cũ, Lịch sử đề và Biểu đồ.
  - **Sắp xếp** thứ tự, **Xóa** 1 loại lỗi (đề cũ vẫn giữ lịch sử + chip legacy khi sửa đề cũ), **Khôi phục mặc định**.

### Hạng mục 9 — AI Quét ảnh bảng điểm đọc ghi chú lỗi sai & nhận xét
- Kiểm tra Prompt copy được ở `#modal-exam` cho cả **Toán TN** và **HSG Toán** chứa đầy đủ hướng dẫn đọc ghi chú cạnh bảng điểm và 2 trường `"mistakes"` + `"comment"`.
- Dán JSON có `"mistakes"` + `"comment"` → điền tách bạch vào `#exam-mistakes` và `#exam-comment`; dán tiếp khi ô đã có chữ → nối xuống dòng, không mất chữ cũ; dán JSON cũ chỉ có `"notes"` → fallback tương thích.

### Hạng mục 10 — Hồi quy toàn app, `.json` Backup, Firestore Payload & Mobile `360×800`
- Kiểm tra hồi quy: Tab `Hôm nay`, `Lịch tuần & TKB` (kéo thả, Smart Paste, Nhắc lịch PWA), `Focus & Thi thử` (Pomodoro, Thi thật, Nhạc nền), `Biểu đồ phong độ` (KPI, tách/gộp loại đề, biểu đồ lỗi sai), `Khóa học & Tài nguyên`.
- **Xuất `.json`** → Xóa sạch `localStorage` → **Nhập `.json`** → F5 reload: khôi phục nguyên vẹn 100% cây Chuyên đề (đã kéo thả), Bộ đề, `state.errorReasons`, điểm & ghi chú đề thi.
- Kiểm tra kích thước payload `sync.js` (`buildExamsPayload()`, `buildMasteryPayload()`, `buildCalendarPayload()`) dưới `MAX_DOC_BYTES = 850 KB`.
- Quét `document.documentElement.scrollWidth <= window.innerWidth` ở mọi view và mọi modal mới/đã sửa trên viewport `360×800`.
- Sửa triệt để mọi lỗi/điểm lệch phát hiện được, tăng `?v=...`, chạy lại full suite xác nhận **100% pass**.

---

## Quy trình hoàn tất Phase 5
1. Đảm bảo không còn file test tạm hay log thừa trong repo (`git status` sạch sẽ chỉ gồm các file mã nguồn/tài liệu hợp lệ).
2. Cập nhật [`AGENTS.md`](../../AGENTS.md) (`## Bản đồ mã nguồn`, `## Quy tắc`, `## Ghi chú & Quy tắc tích lũy`).
3. Đánh dấu `- [x]` cho **Phase 5** trong [`docs/plans/megaplan-ux-polish-workflow.md`](./megaplan-ux-polish-workflow.md).
4. Tự động `git commit` và `git push origin main`, rồi tổng kết chi tiết toàn bộ các thay đổi, kết quả kiểm thử và các lỗi đã phát hiện/xử lý trong toàn bộ 5 Phase.
