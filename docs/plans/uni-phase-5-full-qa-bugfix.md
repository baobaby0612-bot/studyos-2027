# Phase 5: Kiểm tra tổng toàn diện, rà soát hồi quy & sửa triệt để lỗi phát sinh

- **Phạm vi**: Rà soát tổng thể toàn bộ codebase `studyos-2027` sau 4 Phase (kiểm tra tĩnh toàn bộ JS + SW, unit test tích hợp Node, kiểm thử trình duyệt End-to-End qua HTTP server trên cả **Desktop `1280×800`** và **Mobile `360×800`**, rà soát hồi quy 100% tính năng cũ, kiểm tra Xuất/Nhập `.json` & dung lượng Firestore `sync.js`), **sửa triệt để mọi lỗi phát sinh hoặc chi tiết UI/UX chưa mượt** ở các file từ Phase 1–4.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành **Phase 1**, **Phase 2**, **Phase 3** và **Phase 4**.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 5 (Phase cuối kiểm tra tổng toàn diện & sửa lỗi phát sinh) của lộ trình Hợp nhất Luyện đề & Lỗi sai vào Chuyên đề + Thông báo Lịch học PWA theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-unified-exams-reminders.md và docs/plans/uni-phase-5-full-qa-bugfix.md.
2. Chạy kiểm tra tĩnh (node --check toàn bộ các file JS kể cả reminders.js và sw.js, kiểm tra ?v=... trong index.html, kiểm tra bảo mật XSS và đảm bảo studyos_reminders_fired_v1 / API key không lọt vào Firestore hay .json) và chạy bộ test tích hợp Node bao phủ toàn bộ logic Phase 1–4.
3. Khởi chạy HTTP server cục bộ và kiểm thử thực tế toàn bộ 10 hạng mục trong Ma trận QA trên cả Desktop 1280×800 và Mobile 360×800: Popup Chi tiết Đề thi (HSG/TN/Chờ chấm/Chưa làm), tab thống nhất "Chuyên đề & Luyện đề" (5 tab sidebar, Cây + Đề lẻ ngoài sách, Lịch sử đề + bộ lọc lỗi sai + Gộp loại đề 1 chạm), cầu nối Hôm nay / Thi thật / ?quickAdd=exam / hsg_exam_inbox, PWA Service Worker sw.js, Thông báo lịch học 3 lớp + Test thông báo + Snooze 5p + Focus, tùy chỉnh từng lịch (Task / TKB cố định / Tiết trường bảo toàn qua Ma trận 12A2), hồi quy toàn bộ tính năng cũ, Xuất/Nhập .json & payload Firestore.
4. Sửa triệt để toàn bộ lỗi phát sinh hoặc điểm lệch UI/UX tìm được trong các file liên quan và tăng ?v=... tương ứng trong index.html, sau đó chạy lại kiểm thử xác nhận 100% pass (0 lỗi Console, 0 tràn ngang).
5. Cập nhật AGENTS.md và đánh dấu [x] Phase 5 trong docs/plans/megaplan-unified-exams-reminders.md, tự động git commit và git push origin main, rồi tổng kết chi tiết toàn bộ đợt nâng cấp.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. **100% file JS sạch lỗi cú pháp**: `node --check` pass toàn bộ 10 file JS trong repo (`app.js`, `mastery-store.js`, `resources.js`, `automation.js`, `pomodoro.js`, `music.js`, `mastery.js`, `reminders.js`, `sw.js`, `sync.js`).
2. **Suite kiểm thử tích hợp tự động pass 100%**: bao phủ trích xuất lỗi sai & popup chi tiết, gom đề lẻ & lọc lỗi sai (Nguyên nhân + Mức độ), shim `switchTab('exams'/'mistakes')`, tính giờ nhắc (mặc định 15p, custom 0..720p, tắt riêng, tiết trường mặc định tắt & bảo toàn khi sửa ma trận), grace window 5p, chống bắn trùng & tự dọn ngày cũ.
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
- Kiểm tra mọi text người dùng nhập khi ghép HTML đều đi qua `escapeHtml(...)`; mọi link đi qua `normalizeUrl(...)` + `rel="noopener noreferrer"`; xác nhận `studyos_reminders_fired_v1` và `studyos_gemini_api_key` tuyệt đối không nằm trong `state`, `.json` export hay payload `sync.js`.

### Hạng mục 2 — Sidebar 5 tab & Gỡ sạch Sổ tay lỗi sai / Bảng luyện đề cũ
- Xác nhận sidebar có đúng **5 tab**: `Hôm nay` · `Lịch tuần & TKB` · `Chuyên đề & Luyện đề` · `Focus & Thi thử` · `Biểu đồ phong độ`.
- Xác nhận không còn `[data-tab="mistakes"]`, `#view-mistakes`, `[data-tab="exams"]`, `#view-exams`.
- Thử gọi `window.switchTab('exams')`, `window.switchTab('mistakes')`, `window.renderExamsTable()`, `window.renderMistakes()` trong Console → chuyển hướng mượt sang `Chuyên đề & Luyện đề` (`Lịch sử đề đã làm`) mà **không** phát sinh bất kỳ lỗi nào.

### Hạng mục 3 — Popup Chi tiết Đề thi & Lỗi sai (`#modal-exam-detail`)
- Nhấn vào đề **HSG đã chấm** (có điểm 6 câu + ghi chú từng câu + lỗi sai + nguyên nhân + nhận xét) → hiển thị đủ 100% chi tiết.
- Nhấn vào đề **TN THPT đã chấm** (có sai Phần I/II/III + mức độ `NB/TH/VDT/VDC` + ghi chú câu) → hiển thị đủ 100% chi tiết.
- Nhấn vào đề **Chờ chấm** → hiển thị `⏳ Chờ chấm` + điểm ước lượng + nút `✎ Nhập điểm ngay`.
- Nhấn vào đề **Chưa làm** trong Bộ đề → hiển thị tóm tắt + `⏱ Thi thật`, `✎ Nhập điểm ngay`, `▶ Focus`, `✎ Sửa mục`, `🗑 Xóa đề`.
- Thử mọi nút hành động từ trong Popup (`✎ Sửa kết quả`, `⏱ Thi lại`, `▶ Focus chữa đề`, `📘 Về Bộ đề`, `🗑 Xóa đề`).

### Hạng mục 4 — Tab thống nhất `Chuyên đề & Luyện đề`: Cây + Đề lẻ + Lịch sử đề
- Ở góc nhìn **`🌳 Cây Chuyên đề & Bộ đề`**: kiểm tra cây 4 tầng, Lưới `01..40`, Sách lai và khối **`📝 Đề lẻ / Ngoài sách`** gom theo Loại đề cuối mỗi môn.
- Ở góc nhìn **`📋 Lịch sử đề đã làm`**:
  - Kiểm tra mọi đề đã làm & chờ chấm hiện dạng thẻ đẹp (không có `<table>`).
  - Thử bộ lọc: **Môn**, **`⏳ Chờ chấm (N)`**, **Loại đề**, **Nguyên nhân mất điểm**, **Mức độ (`NB`/`TH`/`VDT`/`VDC`)**, tìm kiếm tiếng Việt có dấu (IME).
  - Thử chuyển đổi **`🕒 Mới nhất`** ↔ **`🗂 Gom theo Bộ đề / Loại đề`**.
  - Bấm **`⚙ Loại đề`** kiểm tra tính năng **Gộp loại đề 1 chạm** (`mergeExamCategories`) vẫn hoạt động chuẩn và cập nhật đồng bộ cả Cây lẫn Lịch sử đề.

### Hạng mục 5 — Liên thông Hôm nay, Focus & Thi thật, Biểu đồ và `hsg_toan_tphcm`
- Tab **Hôm nay**: nhấn cảnh báo `⏳ Bạn đang có N đề Chờ chấm` → mở thẳng `Chuyên đề & Luyện đề` ở `Lịch sử đề đã làm` đã bật lọc `Chờ chấm`.
- Bấm `⏱ Thi thật` từ 1 đề trong Bộ đề → nộp bài → kiểm tra quay về `Chuyên đề & Luyện đề` cập nhật đúng kết quả và điểm TB.
- Mở tab **Biểu đồ phong độ**: kiểm tra KPI, biểu đồ tách theo Loại đề và biểu đồ phân tích lỗi sai hoạt động chuẩn.
- Mô phỏng URL `?quickAdd=exam&data=...` (từ `hsg_toan_tphcm`) → mở thẳng tab `Chuyên đề & Luyện đề` + modal nhập kết quả đề thi HSG không lỗi.

### Hạng mục 6 — PWA Service Worker (`sw.js`) & Hệ thống Thông báo (`reminders.js`)
- Kiểm tra đăng ký Service Worker `./sw.js` thành công trên HTTP server cục bộ.
- Mở Modal **`🔔 Nhắc lịch`** trên Lịch tuần → kiểm tra trạng thái quyền, đổi phút mặc định chung (`15p` → `20p` → `15p`), bật/tắt âm thanh, bấm **`🔔 Test thông báo ngay`**.
- Kiểm tra Banner nhắc nổi: nút `▶ Focus`, `⏰ +5p` (Snooze 5 phút), `📅 Xem lịch`, `✕`.

### Hạng mục 7 — Tùy chỉnh báo trước từng lịch & Bảo toàn Ma trận 12A2
- Tạo/sửa **Task** với `25 phút` & `Tắt` (cả trong `#modal-task` lẫn đổi nhanh ngay tại `#modal-task-view`).
- Tạo/sửa **TKB cố định** ngay từng dòng trong `#tkb-list` (VD `30 phút`, `Đúng giờ 0p`).
- Mở **Tiết 1 Thứ 2** (`#modal-school-slot`), bật nhắc `10 phút`, lưu; sau đó mở **TKB 12A2** (`#modal-school-matrix`), sửa 1 môn khác và lưu → mở lại Tiết 1 Thứ 2 xác nhận nhắc `10 phút` vẫn còn nguyên!
- Kiểm tra badge `🔔` / `🔕` hiển thị tinh tế trên Lịch tuần và Timeline **Hôm nay**; kéo-thả/resize Task kiểm tra danh sách *Lịch sắp nhắc hôm nay* cập nhật tức thì.

### Hạng mục 8 — Kiểm tra hồi quy toàn bộ tính năng cũ
- Kiểm tra **Lịch tuần**: kéo-thả, kéo cạnh resize, mục tiêu ngày, Smart Paste Lịch học (A3), Xếp lịch ôn dạng yếu.
- Kiểm tra **Chuyên đề**: Dán mục lục nhiều tầng, `+ Bộ đề nhanh`, AI Tách mục lục (C2), chuyển 1 chạm Bộ đề.
- Kiểm tra **Focus & Thi thật**: Pomodoro thường, bảng Tasks đồng bộ 4 cấp, cộng dồn giây, Nhạc nền YouTube, Khóa học & Tài nguyên.

### Hạng mục 9 — Sao lưu `.json`, F5 Persistence & Ngưỡng Firestore (`sync.js`)
- Dùng nút **Xuất `.json`** → kiểm tra file JSON chứa `settings.reminders` và `reminder` trên Task/Fixed TKB/School Slot, và **KHÔNG** chứa `studyos_reminders_fired_v1` hay Gemini API key.
- Xóa sạch `localStorage` → dùng **Nhập `.json`** → F5 reload → khôi phục nguyên vẹn 100% cây Chuyên đề, Bộ đề, Điểm số, Loại đề và cấu hình Nhắc lịch từng mục.
- Kiểm tra kích thước payload `buildCalendarPayload()`, `buildExamsPayload()`, `buildMasteryPayload()` trong [`sync.js`](../../sync.js) vẫn nằm an toàn dưới `MAX_DOC_BYTES = 850 KB`.

### Hạng mục 10 — Mobile `360×800` & Polish cuối cùng
- Quét `document.documentElement.scrollWidth <= window.innerWidth` ở mọi view (`today`, `calendar`, `mastery` ở cả subview `tree` và `history`, `pomodoro`, `analytics`) và mọi modal mới/đã sửa (`#modal-exam-detail`, `#modal-reminder-settings`, `#modal-task`, `#modal-task-view`, `#modal-tkb`, `#modal-school-slot`, `#modal-exam`, `#modal-exam-cats`).
- Sửa toàn bộ bug hoặc lỗi thẩm mỹ phát hiện được, tăng `?v=...` tương ứng, và chạy lại full suite xác nhận **100% pass**.

---

## Quy trình hoàn tất Phase 5
1. Đảm bảo không còn file test tạm hay log thừa trong repo (`git status` sạch sẽ chỉ gồm các file mã nguồn/tài liệu hợp lệ).
2. Cập nhật [`AGENTS.md`](../../AGENTS.md) (`## Bản đồ mã nguồn`, `## Stack & Kiến trúc`, `## Ghi chú & Quy tắc tích lũy`).
3. Đánh dấu `- [x]` cho **Phase 5** trong [`docs/plans/megaplan-unified-exams-reminders.md`](./megaplan-unified-exams-reminders.md).
4. Tự động `git commit` và `git push origin main`, rồi tổng kết đầy đủ các thay đổi, kết quả kiểm thử và các lỗi đã phát hiện/xử lý trong toàn bộ 5 Phase.
