# Phase 3: Kiểm tra tổng toàn diện, rà soát hồi quy & sửa triệt để lỗi phát sinh

- **Phạm vi**: Rà soát tổng thể toàn bộ codebase `studyos-2027` sau 2 Phase (kiểm tra tĩnh toàn bộ 11 file JS, chạy bộ Unit Test Node đầy đủ cho `calendar-layout.js`, kiểm thử trình duyệt End-to-End qua HTTP server trên cả **Desktop `1280×800`** và **Mobile `360×800`**, rà soát hồi quy toàn bộ tính năng liên quan đến Lịch như Smart Paste, Nhắc lịch PWA, Luyện đề, Focus, Xuất/Nhập `.json` & kích thước payload `sync.js`), **sửa triệt để mọi lỗi phát sinh hoặc điểm lệch UI/UX** ở các file từ Phase 1–2.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành **Phase 1** và **Phase 2**.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 3 (Phase cuối kiểm tra tổng toàn diện & sửa lỗi phát sinh) của lộ trình Nâng cấp Lịch học kiểu Google Calendar theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-calendar-google-overlap.md và docs/plans/cal-phase-3-full-qa-bugfix.md.
2. Chạy kiểm tra tĩnh (node --check toàn bộ 11 file JS gồm calendar-layout.js, kiểm tra ?v=... trong index.html, kiểm tra XSS escapeHtml và xác nhận studyos_cal_view_mode_v1 / API key / studyos_reminders_fired_v1 không lọt vào state, .json hay Firestore) và chạy bộ Node unit test toàn diện cho calendar-layout.js (bao gồm Hình 1, Hình 2, 5 việc trùng giờ, TKB dài + chuỗi nối tiếp, Task + Fixed TKB).
3. Khởi chạy HTTP server cục bộ và kiểm thử thực tế toàn bộ 10 hạng mục trong Ma trận QA trên cả Desktop 1280×800 và Mobile 360×800: xếp chồng Google Calendar + TKB cố định + Tiết trường + thẻ done, 3 góc nhìn Ngày/3 ngày/Tuần + zoom ngày + đồng bộ cuộn tuần, PC Hover Peek, Mobile Tap-to-Peek + thanh nhanh + huy hiệu ⚡N + #modal-overlap-list + StudyOSModalStack & Esc, kéo dời ngày/giờ/resize/drag-to-create ở cả 3 chế độ, hồi quy Smart Paste / Nhắc lịch PWA / jumpCalendarToDate, Xuất/Nhập .json + F5 và kích thước payload sync.js.
4. Sửa triệt để toàn bộ lỗi phát sinh hoặc điểm lệch UI/UX tìm được trong các file liên quan và tăng ?v=... tương ứng trong index.html, sau đó chạy lại kiểm thử xác nhận 100% pass (0 lỗi Console, 0 tràn ngang).
5. Cập nhật AGENTS.md và đánh dấu [x] Phase 3 trong docs/plans/megaplan-calendar-google-overlap.md, tự động git commit và git push origin main, rồi tổng kết chi tiết toàn bộ đợt nâng cấp.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. **100% file JS sạch lỗi cú pháp**: `node --check` pass toàn bộ 11 file JS trong repo (`calendar-layout.js`, `app.js`, `mastery-store.js`, `resources.js`, `automation.js`, `pomodoro.js`, `music.js`, `mastery.js`, `reminders.js`, `sw.js`, `sync.js`).
2. **Unit test `calendar-layout.js` pass 100%**: xác minh mọi bất biến hình học (`0 <= leftPct < 100`, `leftPct + widthPct <= 100`, `12 <= zIndex <= 36`, không làm mất sự kiện, không trôi bậc thang quá `maxIndentPct`).
3. **Toàn bộ 10 hạng mục trong Ma trận QA trình duyệt pass 100%** trên cả Desktop `1280×800` và Mobile `360×800`: **0 lỗi Console**, **0 thanh cuộn ngang** (ở `Ngày` / `3 ngày` trên `360px` và toàn app), **0 xuyên chữ**, **0 hỏng tính năng cũ**.
4. Mọi lỗi phát sinh đều đã được sửa triệt để, tăng `?v=...` chuẩn xác trong [`index.html`](../../index.html) và kiểm thử lại đạt 100%.

---

## Ma trận kiểm thử toàn diện (10 Hạng mục bắt buộc)

### Hạng mục 1 — Static Audit, Bảo mật & Cache-busting
- Chạy kiểm tra cú pháp toàn bộ 11 file JS:
  ```bash
  node --check calendar-layout.js && node --check app.js && node --check mastery-store.js && node --check resources.js && node --check automation.js && node --check pomodoro.js && node --check music.js && node --check mastery.js && node --check reminders.js && node --check sw.js && node --check sync.js
  ```
- Kiểm tra mọi `<link rel="stylesheet">` và `<script>` trong [`index.html`](../../index.html) (bao gồm `calendar-layout.js`) đều có `?v=...` mới nhất khớp mọi file đã sửa từ Phase 1–3.
- Kiểm tra mọi chuỗi tiêu đề/giờ/nhắc khi render vào thẻ lịch và `#modal-overlap-list` đều đi qua `escapeHtml(...)`.
- Xác nhận `studyos_cal_view_mode_v1`, Gemini API key và `studyos_reminders_fired_v1` **tuyệt đối không** lọt vào `state`, `.json` export hay Firestore payload.

### Hạng mục 2 — Unit Test Tự động `calendar-layout.js`
- Chạy kiểm thử tự động các kịch bản:
  - Hình 1 (4 lịch buổi tối lệch giờ + trùng cùng giờ).
  - Hình 2 (Thứ 2 bậc thang, Thứ 6 cùng giờ khác thời lượng, Thứ 7 lệch 15 phút).
  - 5 lịch trùng sát đúng `20:30–22:00` → giữ nguyên 5 lịch, `leftPct + widthPct <= 100`, `maxSimultaneous === 5`.
  - 1 `TKB cố định` dài `07:00–17:00` kèm 4 nhiệm vụ nối tiếp nhau → bậc thang reset sạch, không trôi lề.
  - Nhiệm vụ trùng `TKB cố định` cùng giờ/thời lượng → `fixed` ở lớp sau `task`.
  - Bật 3 chế độ `viewCols = 1, 3, 7` → kiểm tra logic `isNarrow` tương ứng.
- Dọn sạch file test tạm sau khi chạy xong.

### Hạng mục 3 — Hiển thị Trực quan trên Dữ liệu Hình 1, Hình 2 & Thẻ Trạng thái (`Desktop 1280×800` + `Mobile 360×800`)
- Xác nhận toàn bộ thẻ có nền Dark Pastel đặc, viền tách lớp rõ (kể cả 2 thẻ cùng môn học chồng nhau).
- Trạng thái `done` / `canceled` không bị mờ xuyên chữ thẻ dưới.
- Tiêu đề không bẻ vụn từng ký tự (`LIV / E`, `CH / ỮA`); thẻ hẹp `.is-narrow` gọn gàng, thẻ đủ rộng vẫn giữ chấm tròn `○/✓` 1 chạm đổi trạng thái.

### Hạng mục 4 — Trộn 3 Nguồn Lịch (`Nhiệm vụ` + `TKB cố định` + `Tiết học trường`)
- Bật/tắt 2 công tắc `Tiết học trường` & `TKB cố định` trên thanh công cụ:
  - Khi bật cả 2: `TKB cố định` xếp chồng bình đẳng cùng `Nhiệm vụ`, không bị đè kín chữ; `Tiết học trường` giữ làm lớp nền nhẹ phía sau (`z-index: 6`) và vẫn click mở `#modal-school-slot` bình thường ở khoảng trống.
  - Khi tắt `TKB cố định`: lịch nhiệm vụ tự tính lại full bề rộng.

### Hạng mục 5 — 3 Góc nhìn `Ngày` / `3 ngày` / `Tuần`, Phóng to Ngày & Đồng bộ Cuộn Mobile
- Chuyển qua lại `Ngày` | `3 ngày` | `Tuần`, điều hướng `‹` / `Hôm nay` / `›`, bấm tiêu đề ngày để zoom sang `Ngày`, F5 reload kiểm tra giữ nguyên góc nhìn theo máy.
- Trên Mobile `360×800`:
  - `Ngày` & `3 ngày`: `document.documentElement.scrollWidth <= window.innerWidth` và không bị lệch header/goals/grid.
  - `Tuần`: cuộn ngang 3 tầng (ngày, mục tiêu, lưới giờ) đồng bộ mượt mà, cột giờ `#cal-time-labels` (`z-index: 55`) che trên thẻ lịch.

### Hạng mục 6 — Kéo thả Dời ngày/giờ, Đổi thời lượng & Kéo tạo việc
- Ở cả 3 góc nhìn (kể cả khi đang có các thẻ chồng nhau):
  - Kéo thẻ sang khung giờ khác hoặc cột ngày khác (trong `3 ngày` & `Tuần`) → cập nhật đúng giờ/ngày và tự tính lại layout xếp chồng ngay sau khi thả chuột.
  - Kéo thanh resize cạnh dưới `.ev-resize-handle` → đổi thời lượng chuẩn bước `15p`.
  - Kéo nền trống của cột → hiện `.cal-drag-preview` (`z-index: 48`) và mở `#modal-task` đúng giờ kéo.

### Hạng mục 7 — PC Hover Peek, Mobile Tap-to-Peek, `#cal-peek-bar` & `#modal-overlap-list`
- **Desktop**: hover thẻ bị che → nổi lên (`zIndex = 44`), thẻ `.is-narrow` mở rộng sang phải (hoặc sang trái nếu `.expand-left`) không tràn khỏi cột.
- **Mobile**:
  - Chạm thẻ không bị che → mở thẳng `#modal-task-view`.
  - Chạm lần 1 thẻ `.is-covered`/`.is-narrow` → nổi `.is-peeked` (`zIndex = 42`) + hiện `#cal-peek-bar` (test nút `Chi tiết`, nút `Đổi trạng thái`, nút `⚡ Cụm trùng`, nút `✕`); chạm lần 2 vào thẻ → mở chi tiết; chạm ngoài → tắt peek.
  - Bấm huy hiệu `⚡N` → mở `#modal-overlap-list`, kiểm tra tương tác bên trong + mở tiếp `#modal-task-view` (xếp tầng chuẩn với `StudyOSModalStack` + `Esc`).

### Hạng mục 8 — Hồi quy Liên module (`automation.js`, `reminders.js`, `mastery.js`, `pomodoro.js`)
- Mở `📋 Dán lịch nhanh` (Smart Paste) trong khi lịch đang ở chế độ `Ngày` hoặc `3 ngày`: xác nhận `currentWeekStart` vẫn đồng bộ tuần hiện tại và nhập lịch xong tự nhảy về đúng ngày.
- Kiểm tra badge nhắc lịch `.cal-rem-badge` trên thẻ rõ & thẻ hẹp, click thông báo PWA gọi `jumpCalendarToDate(isoDate)` nhảy đúng ngày trên cả 3 chế độ xem.
- Kiểm tra nút xếp lịch ôn tập từ `Chuyên đề & Luyện đề` → nhảy lịch chính xác; kiểm tra bấm `▶ Focus việc này` từ `#modal-task-view` vẫn khởi động Pomodoro đúng việc.

### Hạng mục 9 — Sao lưu `.json`, `localStorage` F5 & Payload Firestore `sync.js`
- Xuất `.json` → Xóa `localStorage` → Nhập `.json` → F5 reload: khôi phục toàn bộ `tasks`, `fixedTkb`, `schoolSchedule`, `goals`, `settings.reminders`.
- Kiểm tra `new Blob([JSON.stringify(buildCalendarPayload())]).size < 850 * 1024`.

### Hạng mục 10 — Sửa lỗi phát sinh & Kiểm chứng Lần cuối
- Nếu phát hiện bất kỳ lỗi hiển thị, z-index, cắt chữ, tràn ngang hay sai lệch sự kiện nào ở Hạng mục 1–9:
  - Sửa triệt để ngay trong các file nguồn tương ứng.
  - Tăng `?v=...` trong [`index.html`](../../index.html).
  - Chạy lại toàn bộ `node --check` + kiểm thử trình duyệt Desktop `1280×800` & Mobile `360×800` xác nhận **100% pass, 0 lỗi Console, 0 tràn ngang**.

---

## Quy trình hoàn tất Phase 3
1. Đảm bảo không còn file test tạm hay log thừa trong repo (`git status` sạch sẽ).
2. Cập nhật [`AGENTS.md`](../../AGENTS.md) (`## Bản đồ mã nguồn`, `## Stack & Kiến trúc` nếu cần, `## Ghi chú & Quy tắc tích lũy`).
3. Đánh dấu `- [x]` cho **Phase 3** trong [`docs/plans/megaplan-calendar-google-overlap.md`](./megaplan-calendar-google-overlap.md).
4. Tự động `git commit` và `git push origin main`, rồi tổng kết chi tiết toàn bộ các thay đổi, kết quả kiểm thử và các lỗi đã phát hiện/xử lý trong toàn bộ 3 Phase.
