# Phase 3: Giao diện Modal Xem TKB, Bảng Xem trước – Diff & Responsive Mobile (`360px`)

- **Phạm vi**: Dựng trọn vẹn giao diện người dùng trong StudyOS 2027: nút **`📅 TKB Toán TENS`** trên thanh công cụ Tab Lịch tuần (`#view-calendar .header-right`), stylesheet riêng `tenschool.css` chuẩn Dark Pastel, Modal `#modal-tenschool-timetable` (2 chế độ: Xem TKB Tuần + Xem trước & Đổ vào Lịch + Panel Cài đặt thu gọn), cập nhật xung đột trùng giờ theo thời gian thực khi chỉnh dòng xem trước, an toàn gõ tiếng Việt VNI, xếp tầng `StudyOSModalStack`, và tinh chỉnh `mobile.css` cho màn hình `360px`.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành **Phase 1** và **Phase 2**.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 3 của lộ trình Thời khóa biểu Toán TENS 2K9 theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-tenschool-timetable.md và docs/plans/ts-phase-3-timetable-modal-ui.md.
2. Triển khai trọn vẹn Phase 3:
   - Cập nhật index.html: thêm nút <button class="btn-ghost btn-sm" id="btn-open-tenschool-timetable">📅 TKB Toán TENS</button> vào #view-calendar .header-right (ngay trước nút Dán lịch nhanh), nhúng tenschool.css?v=1, tăng ?v=... cho tenschool.js, style.css, mobile.css.
   - Tạo tenschool.css đồng bộ Dark Pastel StudyOS 2027 cho #modal-tenschool-timetable (banner nguồn + nút Làm mới + chuyển tuần, thẻ Buổi tiếp theo, lưới TKB 7 ngày, panel Cài đặt thu gọn, bảng Xem trước & Diff có badge Mới/Cập nhật/Đã khớp/Trùng giờ, responsive Mobile <= 960px & 360px).
   - Cập nhật tenschool.js: inject modal #modal-tenschool-timetable, gắn listener nút mở modal, render Tab 1 (Xem TKB Tuần + Cài đặt môn mặc định Toán TN/HSG Toán, thời lượng TEST/LIVE/Thường, URL Cloudflare Worker + nút Kiểm tra kết nối, Refresh Secret type=password lưu cục bộ), render Tab 2 (Xem trước & Đổ vào Lịch có chỉnh sửa trực tiếp từng buổi, tính lại cảnh báo Trùng giờ tức thì, chọn nhanh Mới & Cập nhật), tích hợp hardenVietnameseTextInputs & StudyOSModalStack & escapeHtml.
   - Cập nhật mobile.css đảm bảo #view-calendar .header-right gọn đẹp, không tràn ngang ở 360px.
3. Kiểm thử đầy đủ: node --check cho tenschool.js; chạy HTTP server cục bộ mở trình duyệt kiểm tra Desktop 1280×800 và Mobile 360×800 (mở modal, chuyển 2 tab, kiểm tra lưới TKB, panel cài đặt, sửa dòng xem trước, đổ vào Lịch tuần, 0 lỗi Console, 0 thanh cuộn ngang).
4. Cập nhật AGENTS.md (thêm tenschool.css vào Bản đồ mã nguồn) và đánh dấu [x] Phase 3 trong docs/plans/megaplan-tenschool-timetable.md.
5. Tự động git commit và git push origin main, rồi in nguyên văn Prompt mở phiên của Phase 4 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. Nút **`📅 TKB Toán TENS`** hiển thị rõ ràng trên thanh công cụ Tab Lịch tuần, bấm vào mở mượt `#modal-tenschool-timetable` (tự động tải JSON mới nhất khi mở lần đầu).
2. **Tab 1 (`📅 Xem TKB Tuần`)** hiển thị:
   - Nguồn đang dùng (`GitHub Actions JSON` / `Cloudflare Worker` / `Cache cục bộ`), thời điểm kiểm tra gần nhất, nút **`↻ Làm mới`** và bộ chuyển tuần (`‹` / `›`) nếu API trả nhiều hơn 1 tuần.
   - Thẻ **Buổi tiếp theo** (tính theo `Asia/Ho_Chi_Minh`) & đánh dấu nổi bật cột **Hôm nay**.
   - Từng buổi học có giờ, nhãn loại (`TEST` / `LIVE` / `BUỔI`), tiêu đề, địa điểm/giáo viên và huy hiệu trạng thái trên lịch (`✓ Đã có`, `↻ Đổi lịch`, `○ Chưa thêm`).
   - Nút chính **`⇄ Xem trước & Đổ tuần này vào Lịch`** chuyển thẳng sang Tab 2.
3. **Panel Cài đặt (`⚙ Cài đặt`)** thu gọn/mở rộng gọn gàng ngay trong modal:
   - Chọn **Môn mặc định**: `Toán TN` (`toan`) hoặc `HSG Toán` (`hsg`).
   - 3 ô **Thời lượng mặc định (phút)** cho `TEST`, `LIVE`, `Thường`.
   - Ô **URL API Worker** (placeholder `https://tenschool-api.<subdomain>.workers.dev`) kèm nút **Kiểm tra kết nối** và nút **Xóa URL (dùng GitHub Actions)**.
   - Ô **Refresh Secret** (`type="password"`, có nút ẩn/hiện) kèm chú thích rõ *"Chỉ lưu cục bộ trên máy này, không đồng bộ đám mây"*.
4. **Tab 2 (`⇄ Xem trước & Đổ vào Lịch`)** hiển thị danh sách có checkbox, chỉnh sửa trực tiếp ngày/giờ bắt đầu/giờ kết thúc/môn/tiêu đề, huy hiệu diff (`✨ Mới`, `↻ Cập nhật`, `✓ Đã khớp`) và huy hiệu **`⚠ Trùng giờ`** tự tính lại ngay khi sửa giờ/ngày; nút chọn nhanh `Mới & cập nhật`, `Tất cả`, `Bỏ chọn` và nút xác nhận **`✓ Áp dụng N buổi vào Lịch tuần`**.
5. Đạt **0 lỗi Console** và **0 tràn ngang** trên cả Desktop `1280×800` lẫn Mobile `360×800`.

---

## Đặc tả kỹ thuật chi tiết

### 1. `[MODIFY] index.html`
- Trong `<head>` (sau `reminders.css?v=1`):
  ```html
  <link rel="stylesheet" href="tenschool.css?v=1" />
  ```
- Trong `#view-calendar .header-right` (ngay trước `#btn-open-smart-schedule`):
  ```html
  <button class="btn-ghost btn-sm" id="btn-open-tenschool-timetable" title="Xem & cập nhật Thời khóa biểu Toán TENS 2K9">📅 TKB Toán TENS</button>
  ```
- Cuối `<body>`: tăng `?v=...` cho `tenschool.js`, `style.css`, `mobile.css`.

### 2. `[NEW] tenschool.css`
- Sử dụng đúng bộ biến màu của StudyOS 2027 (`--bg-card`, `--bg-elevated`, `--border-subtle`, `--accent`, `--sub-toan`, `--sub-hsg`, `--text-main`, `--text-muted`).
- Thiết kế các khối chính:
  - `.ts-modal-box` (rộng tối đa `920px`, cao tối đa `90vh`, flex column để phần thân cuộn độc lập, header & footer cố định gọn).
  - `.ts-toolbar`: hàng điều khiển nguồn dữ liệu, badge nguồn (`is-worker`, `is-github`, `is-cache`), nút `↻ Làm mới`, thanh chuyển tuần và nút `⚙ Cài đặt`.
  - `.ts-tabs`: 2 tab pill rõ ràng (`📅 Xem TKB Tuần` & `⇄ Xem trước & Đổ vào Lịch` kèm badge đếm số buổi mới/cập nhật).
  - `.ts-settings-panel`: lưới 2–3 cột thu gọn, input tối giản theo style `.modal-box input/select`.
  - `.ts-next-banner`: dải nổi bật hiển thị buổi học kế tiếp hoặc trạng thái tuần nghỉ.
  - `.ts-week-grid`: CSS Grid responsive (`repeat(auto-fit, minmax(220px, 1fr))` trên Desktop, `1fr` trên Mobile `<= 640px`), thẻ `.ts-day-card.is-today` có viền nhấn màu `--sub-toan`.
  - `.ts-session-item`: hiển thị giờ, badge loại (`test` cam/hổ phách, `live` xanh lá, `session` xanh dương/tím), tiêu đề, metadata địa điểm/giáo viên và pill trạng thái đồng bộ.
  - `.ts-preview-list` & `.ts-preview-row`: mỗi dòng gồm checkbox, dòng nhập tiêu đề, hàng meta (`date`, `start`, `end`, `subject`), và dải badge diff + `⚠ Trùng giờ` (nếu có).
- Responsive Mobile (`@media (max-width: 960px)` & `@media (max-width: 600px)`):
  - `.ts-modal-box` rộng `96vw`, padding gọn `12px`, mọi input đặt `min-width: 0; max-width: 100%;` để không bao giờ đẩy rộng viewport `360px`.
  - `.ts-preview-row` tự xếp dọc 2 tầng gọn gàng trên màn hẹp.

### 3. `[MODIFY] tenschool.js`
- Inject cấu trúc modal `#modal-tenschool-timetable` (1 lần khi `initTenschoolModule()`).
- Gắn `hardenVietnameseTextInputs(modal)` sau khi inject và mỗi lần render động các ô nhập tiêu đề trong Tab Xem trước, đảm bảo gõ Telex/VNI (như `"Đề"`, `"Tiết"`, `"Chữa"`) không bị nhân đôi chữ.
- Tương thích `StudyOSModalStack`: chỉ dùng class `.modal-backdrop` + `.hidden` chuẩn để `StudyOSModalStack` tự quản lý `z-index` (nếu bấm `askConfirm` hay mở Task modal sau đó sẽ không bị che).
- Khi người dùng đổi **Môn mặc định** hoặc **Thời lượng TEST / LIVE / Thường** trong Panel Cài đặt: lưu ngay qua `saveTenschoolConfig()` và dựng lại ngay kế hoạch xem trước ở Tab 2 (với các buổi chưa bị sửa tay) để người dùng thấy giờ kết thúc mới tức thì.
- Khi người dùng sửa `date`, `start`, `end`, `subject`, `title` trực tiếp trên một dòng ở Tab 2: cập nhật object `planItem` tương ứng, tính lại `conflicts` tại chỗ và chỉ cập nhật phần badge meta của dòng đó + thanh tóm tắt cuối modal (tránh mất focus ô đang gõ).
- Mọi chuỗi lấy từ API (`title`, `location`, `teacher`, `week.label`, `week.subtitle`, `error`) bắt buộc đi qua `escapeHtml(...)`; link ngoài dùng `rel="noopener noreferrer"`.

### 4. `[MODIFY] mobile.css`
- Kiểm tra vùng `@media (max-width: 960px)` cho `#view-calendar .header-right` để thêm nút `📅 TKB Toán TENS` mà vẫn xuống dòng cân đối, không gây tràn ngang ở `360px`.

---

## Cạm bẫy & Edge cases cần tránh

1. **Mất focus khi gõ trong Tab Xem trước**: Tuyệt đối không gọi `renderPreviewList()` toàn bộ khi sự kiện `input` xảy ra trên ô tiêu đề hoặc ô giờ — chỉ cập nhật dữ liệu dòng + phần `.ts-preview-badges` và thanh footer tổng hợp.
2. **Độ trễ khi người dùng đang gõ tiếng Việt (`isComposing`)**: Nếu cần lắng nghe `input` trên ô tiêu đề, chỉ cập nhật giá trị text mà không re-render DOM của chính `<input>` đó.
3. **Scroll ngang trên Mobile `360px`**: Các URL Worker dài hoặc tiêu đề dài phải dùng `overflow-wrap: anywhere` / `text-overflow: ellipsis` + `min-width: 0` trên flex/grid item.

---

## Kế hoạch kiểm thử (Verification)

1. `node --check tenschool.js`
2. Khởi chạy HTTP server cục bộ (`python3 -m http.server`) và mở trình duyệt headless / kiểm tra trực tiếp trên:
   - **Desktop `1280×800`**: mở Lịch tuần → bấm `📅 TKB Toán TENS` → kiểm tra Tab 1 (buổi tiếp theo, lưới tuần, badge trạng thái) → mở Panel Cài đặt đổi thời lượng `LIVE` từ `120` sang `150` → sang Tab 2 xác nhận giờ kết thúc tự đổi theo → sửa trực tiếp giờ 1 buổi để kích hoạt `⚠ Trùng giờ` → bấm Đổ vào Lịch → kiểm tra nhiệm vụ xuất hiện trên lưới Lịch tuần đúng màu/giờ.
   - **Mobile `360×800`**: kiểm tra thanh `#view-calendar .header-right`, mở modal `#modal-tenschool-timetable`, lướt Tab 1, Panel Cài đặt, Tab 2 → xác nhận `document.documentElement.scrollWidth <= window.innerWidth` và **0 lỗi Console**.
