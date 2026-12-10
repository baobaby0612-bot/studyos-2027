# Phase 4: Kiểm tra tổng toàn diện, Rà soát hồi quy, Bảo mật & Sửa triệt để lỗi phát sinh

- **Phạm vi**: Kiểm toán toàn bộ mã nguồn `studyos-2027` sau 3 Phase (tĩnh + Unit Test Node + End-to-End trên trình duyệt Desktop `1280×800` & Mobile `360×800`), xác minh tính ổn định tuyệt đối của mọi file ở Phase 1–3, kiểm tra bảo mật `Refresh Secret`, rà soát hồi quy toàn bộ tính năng cũ của StudyOS 2027, và **sửa triệt để mọi lỗi phát sinh**.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành **Phase 1**, **Phase 2** và **Phase 3**.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 4 (Phase cuối kiểm tra tổng toàn diện & sửa lỗi phát sinh) của lộ trình Thời khóa biểu Toán TENS 2K9 theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-tenschool-timetable.md và docs/plans/ts-phase-4-full-qa-bugfix.md.
2. Chạy kiểm tra tĩnh: node --check toàn bộ các file JS/MJS trong repo (gồm tenschool.js, scripts/fetch-tenschool-timetable.mjs, tenschool-api/server.mjs, tenschool-api/src/*.js và toàn bộ JS cũ); kiểm tra ?v=... trong index.html, XSS escapeHtml, và xác minh studyos_tenschool_secret_v1 / studyos_tenschool_cache_v1 không bao giờ lọt vào state, Export .json hay Firestore payload.
3. Chạy bộ kiểm thử tự động cho tenschool-api (parser + --only-if-changed + server.mjs với REFRESH_SECRET 401/200) và tenschool.js (Hybrid fallback, Asia/Ho_Chi_Minh, Diff 3 tầng bảo toàn status done & ghi chú cá nhân, chống tự báo trùng chính mình), rồi dọn sạch file test tạm.
4. Khởi chạy HTTP server cục bộ và kiểm thử toàn bộ 10 hạng mục trong Ma trận QA trên trình duyệt thật ở cả Desktop 1280×800 và Mobile 360×800 (bao gồm vòng lặp đồng bộ 3 lần, trùng giờ với TKB 12A2/Task, gõ VNI, ModalStack/Esc, Export/Import .json + F5, và hồi quy Lịch 3 góc nhìn / Smart Paste / Hôm nay / Chuyên đề / Pomodoro / Nhắc lịch).
5. Sửa triệt để mọi lỗi hoặc lệch UI phát hiện được, tăng ?v=... tương ứng trong index.html, chạy lại kiểm thử xác nhận 100% pass (0 lỗi Console, 0 tràn ngang), cập nhật AGENTS.md + đánh dấu [x] Phase 4 trong docs/plans/megaplan-tenschool-timetable.md, tự động git commit và git push origin main, rồi tổng kết toàn bộ đợt nâng cấp.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. **100% file JS/MJS sạch lỗi cú pháp**: `node --check` pass toàn bộ các file script trong repo và trong `tenschool-api/` + `scripts/`.
2. **Bảo mật & Cách ly dữ liệu đạt chuẩn 100%**: `studyos_tenschool_secret_v1` và `studyos_tenschool_cache_v1` tuyệt đối không xuất hiện trong `state`, file `.json` xuất ra hay payload gửi Firestore (`buildCalendarPayload`).
3. **Chống trùng & Bảo toàn tiến độ đạt 100%**: Đổ lịch nhiều lần, kể cả khi buổi học đổi giờ hoặc đổi tên, không tạo bản sao và giữ nguyên `status: 'done'` + ghi chú + file đính kèm của người dùng.
4. **Toàn bộ 10 hạng mục QA trình duyệt pass 100%** trên Desktop `1280×800` và Mobile `360×800`: **0 lỗi Console**, **0 lỗi Network 404**, **0 thanh cuộn ngang**, **0 hồi quy tính năng cũ**.

---

## Ma trận kiểm thử toàn diện (10 Hạng mục bắt buộc)

### Hạng mục 1 — Static Audit, Cache-busting & XSS
- Chạy `node --check` cho toàn bộ file JS/MJS:
  `app.js`, `calendar-layout.js`, `mastery-store.js`, `resources.js`, `automation.js`, `tenschool.js`, `pomodoro.js`, `music.js`, `mastery.js`, `reminders.js`, `sw.js`, `sync.js`, `scripts/fetch-tenschool-timetable.mjs`, `tenschool-api/server.mjs`, `tenschool-api/src/parser.js`, `tenschool-api/src/api.js`, `tenschool-api/src/worker.js`.
- Kiểm tra mọi thẻ `<link>` và `<script>` trong [`index.html`](../../index.html) đều có `?v=...` đúng mới nhất.
- Rà soát `tenschool.js`: mọi chuỗi từ API (`title`, `location`, `teacher`, `label`, `subtitle`, `error`) đi qua `escapeHtml(...)` trước khi chèn HTML; mọi link dùng `normalizeUrl(...)` và `rel="noopener noreferrer"`.

### Hạng mục 2 — Kiểm thử Backend `tenschool-api` & Script Sync
- Chạy kiểm thử parser với tuần đủ 7 ngày, tuần khuyết thứ, nhiều định dạng giờ (`12h`, `21h30`, `19:45`, `20g15`), nhiều địa điểm (`Page`, `Live page`, `Video web`, `Fanpage`).
- Kiểm tra `scripts/fetch-tenschool-timetable.mjs --only-if-changed` không ghi đè khi `contentHash` giữ nguyên, và fail-soft giữ file JSON cũ nếu nguồn không truy cập được.
- Khởi động cục bộ `REFRESH_SECRET=qa_secret PORT=8790 node tenschool-api/server.mjs`:
  - `GET /api/timetable` → `200 OK` JSON hợp lệ.
  - `POST /api/timetable/refresh` không có token → `401 Unauthorized`.
  - `POST /api/timetable/refresh` kèm `Authorization: Bearer qa_secret` → xử lý đúng (không lỗi 500/CORS).
  - Tắt server test và xóa file `.cache.json` tạm nếu sinh ra.

### Hạng mục 3 — Bảo mật Secret & Cấu trúc Lưu trữ
- Lưu một giá trị giả lập vào ô `Refresh Secret` trong Panel Cài đặt, bấm Lưu, sau đó kiểm tra:
  - `localStorage.getItem('studyos_tenschool_secret_v1')` chứa secret.
  - `localStorage.getItem('studyos_2027_v1')` và `JSON.stringify(state)` **không chứa** chuỗi secret hay nội dung cache TKB.
  - Bấm `Xuất .json` kiểm tra nội dung file tải về **không chứa** secret hay cache TKB, nhưng vẫn giữ `settings.tenschoolConfig` (URL Worker, môn mặc định, thời lượng).

### Hạng mục 4 — Kiểm thử Hybrid Fetcher & Cơ chế Fallback
- Trường hợp 1: Xóa URL Worker (`apiBaseUrl = ''`) → mở Modal xác nhận tải thành công từ `./data/tenschool-timetable.json` (`GitHub Actions JSON`).
- Trường hợp 2: Nhập URL Worker cục bộ `http://localhost:8790` → bấm Kiểm tra kết nối & Làm mới → nhận badge nguồn `Worker / Local`.
- Trường hợp 3: Nhập URL sai hoặc tắt server cục bộ → mở Modal / bấm Làm mới → tự động fallback sang `./data/tenschool-timetable.json` và hiện thông báo nhẹ rõ nguyên nhân (không treo loading).

### Hạng mục 5 — Vòng đời Đồng bộ 3 lần & Bảo toàn Dữ liệu Người dùng
- **Lần 1**: Đổ 1 tuần TENS vào Lịch → kiểm tra các thẻ hiển thị đúng ngày, đúng giờ, đúng màu môn mặc định (`Toán TN` / `HSG Toán`), đúng thời lượng `TEST`/`LIVE`/`Thường`, có link `lotrinh2k9.tenschool.vn`.
- Đánh dấu 1 buổi đã đổ là **Hoàn thành (`done`)** và viết thêm **Ghi chú cá nhân** (VD: *"Đã xem lại đoạn cực trị phút 45"*).
- **Lần 2**: Mở lại Modal TKB Toán TENS → kiểm tra buổi đó hiển thị trạng thái `✓ Đã có`, sang Tab Xem trước mặc định bỏ tick (`✓ Đã khớp`), không tạo thêm bản sao.
- **Lần 3**: Giả lập đổi giờ học của chính buổi đó (VD `21:30` → `21:00`) và đổi nhẹ tiêu đề của 1 buổi khác → mở Tab Xem trước kiểm tra cả 2 được gắn badge `↻ Cập nhật`, áp dụng xong xác nhận: **không tạo task trùng**, giờ mới áp dụng đúng, và **trạng thái `done` + ghi chú cá nhân vẫn nguyên vẹn**.

### Hạng mục 6 — Cảnh báo Trùng giờ & Tự loại trừ chính mình
- Tạo 1 buổi trùng với `TKB 12A2` hoặc `TKB cố định` hoặc 1 Task tự thêm → Tab Xem trước phải hiển thị badge **`⚠ Trùng giờ`** kèm tên lịch bị trùng.
- Với buổi đang ở trạng thái **`↻ Cập nhật`** (khi không có lịch nào khác đè vào giờ mới) → tuyệt đối **không** được tự báo `⚠ Trùng giờ` với bản cũ của chính nó.
- Thử sửa trực tiếp giờ của 1 dòng ngay trong Tab Xem trước để nó chuyển từ hết trùng ↔ trùng → badge `⚠ Trùng giờ` cập nhật tức thì.

### Hạng mục 7 — Tùy chỉnh Môn mặc định, Thời lượng & Clamp 24:00
- Đổi `Môn mặc định` sang `HSG Toán` (`hsg`), đổi thời lượng `LIVE` = `150p`, `TEST` = `90p` → kiểm tra Tab Xem trước tính đúng phút kết thúc; thử buổi `22:45` + `150p` xác nhận được clamp gọn về `24:00` (`1440`) không tràn ra ngoài lưới lịch.

### Hạng mục 8 — Tiếng Việt IME (VNI) & `StudyOSModalStack`
- Gõ tiếng Việt có dấu (hoặc mô phỏng sự kiện gõ) vào ô tiêu đề trong Tab Xem trước để xác nhận có đủ `autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"`, không lặp ký tự.
- Mở `#modal-tenschool-timetable`, mở tiếp `#modal-confirm` (hoặc `#modal-task-view`) và bấm `Esc` → xác nhận `StudyOSModalStack` xếp tầng `z-index` chuẩn, không bị modal dưới che và đóng đúng modal trên cùng.

### Hạng mục 9 — Giao diện Desktop `1280×800` & Mobile `360×800` + Hồi quy Toàn App
- Kiểm tra trên trình duyệt thật ở `1280×800` và `360×800`:
  - `document.documentElement.scrollWidth <= window.innerWidth` ở cả Tab Lịch tuần (góc nhìn `Ngày` & `3 ngày`) và khi mở Modal `#modal-tenschool-timetable` (Tab 1, Panel Cài đặt, Tab 2).
  - Kiểm tra **0 lỗi Console**, **0 lỗi 404** (CSS/JS/JSON).
- Hồi quy nhanh các phân hệ liên quan: Lịch 3 góc nhìn (`Ngày / 3 ngày / Tuần`) + cụm trùng `⚡N`, `📋 Dán lịch nhanh`, `🔔 Nhắc lịch`, Tab `Hôm nay`, `Chuyên đề & Luyện đề`, `Focus`, `Xuất/Nhập .json` + F5 reload, và kiểm tra dung lượng `buildCalendarPayload()` vẫn rất nhỏ (`< 850 KB`).

### Hạng mục 10 — Sửa lỗi phát sinh & Kiểm chứng Lần cuối
- Bất kỳ lỗi logic, CSS, responsive hay edge case nào phát hiện trong Hạng mục 1–9 phải được sửa triệt để ngay ở các file gốc.
- Tăng `?v=...` trong [`index.html`](../../index.html) cho mọi file vừa sửa và chạy kiểm thử lại xác nhận **100% pass**.

---

## Quy trình hoàn tất Phase 4
1. Đảm bảo không còn file test tạm, log hay `.cache.json` trong repo (`git status` sạch sẽ).
2. Cập nhật [`AGENTS.md`](../../AGENTS.md) (`## Stack & Kiến trúc`, `## Bản đồ mã nguồn`, `## Ghi chú & Quy tắc tích lũy`).
3. Đánh dấu `- [x]` cho **Phase 4** trong [`docs/plans/megaplan-tenschool-timetable.md`](./megaplan-tenschool-timetable.md).
4. Tự động `git commit` và `git push origin main`, rồi tổng kết đầy đủ các thay đổi, kết quả QA và hướng dẫn sử dụng nhanh cho chủ dự án.
