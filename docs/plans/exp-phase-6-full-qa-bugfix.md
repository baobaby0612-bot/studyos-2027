# Phase 6: Kiểm tra tổng toàn diện, Tối ưu hiệu năng, Rà soát hồi quy & Sửa triệt để lỗi phát sinh

- **Phạm vi**: Phase cuối bắt buộc kiểm tra toàn bộ codebase `studyos-2027` sau 5 Phase — chạy kiểm tra tĩnh toàn bộ file JS, toàn bộ suite test tự động (`test-mastery-upgrade.mjs`, `test-focus-logic.mjs`, `test-finance.mjs`), kiểm thử trình duyệt End-to-End 12 hạng mục trên cả **Desktop `1280×800`** và **Mobile `360×800`**, rà soát hồi quy 100% tính năng cũ (kể cả Lịch tuần, TENS, Nhắc lịch PWA, Đồng bộ HSG, Chi tiêu 4 ngăn), kiểm tra Xuất/Nhập `.json` & kích thước payload Firestore `sync.js`, và **sửa triệt để mọi lỗi phát sinh hoặc chi tiết UI/UX chưa mượt** ở các file từ Phase 1–5.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành **Phase 1**, **Phase 2**, **Phase 3**, **Phase 4** và **Phase 5**.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 6 (Phase cuối kiểm tra tổng toàn diện & sửa lỗi phát sinh) của lộ trình Nâng cấp Chuyên đề (Heatmap · Bulk · Mục tiêu), Focus Studio & Animation Dark Pastel theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-studyos-ux-focus-motion.md và docs/plans/exp-phase-6-full-qa-bugfix.md.
2. Chạy kiểm tra tĩnh toàn bộ codebase (node --check mọi file JS gồm motion.js & focus-extras.js, kiểm tra thứ tự load & ?v=... trong index.html, kiểm tra XSS escapeHtml/normalizeUrl và đảm bảo studyos_motion_mode_v1 / API keys / studyos_reminders_fired_v1 / studyos_tenschool_secret_v1 tuyệt đối không lọt vào state, .json hay Firestore) và chạy toàn bộ unit test Node (scripts/test-mastery-upgrade.mjs, scripts/test-focus-logic.mjs, scripts/test-finance.mjs).
3. Khởi chạy HTTP server cục bộ và kiểm thử thực tế toàn bộ 12 hạng mục trong Ma trận QA trên cả Desktop 1280×800 và Mobile 360×800: Motion 3 mức & Toast 2.0 + Undo 5s, Sliding Pill & Accordion & Confetti, Bản đồ nhiệt Heatmap Matrix, Bulk Mode + guard 4 cấp + Undo 5s, Mục tiêu điểm & Nhịp độ 2 cấp Môn/Bộ đề, Flowmodoro + +5p + Preset nhanh, Đếm phân tâm + Thẻ ghi chú 1 dòng sau phiên + Session Timeline, Bộ trộn Âm thanh Offline 5 kênh trong tab Music, PiP Hybrid & Mini-bar z-index < 500, Phím tắt & Fullscreen & 3 kiểu đồng hồ & 4 nền động (dừng rAF khi rời tab), hồi quy toàn app + Xuất/Nhập .json + payload sync.js < 850 KB.
4. Sửa triệt để toàn bộ lỗi phát sinh hoặc điểm lệch UI/UX tìm được trong các file từ Phase 1-5 và tăng ?v=... tương ứng trong index.html, sau đó chạy lại kiểm thử xác nhận 100% pass (0 lỗi Console, 0 tràn ngang trên 360×800).
5. Cập nhật AGENTS.md (đầy đủ file mới, key mới, trạng thái hoàn tất 6/6 Phase) và đánh dấu [x] Phase 6 trong docs/plans/megaplan-studyos-ux-focus-motion.md, tự động git commit và git push origin main, rồi tổng kết chi tiết toàn bộ đợt nâng cấp.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. **100% file JS sạch lỗi cú pháp & sạch bảo mật**:
   - `node --check` pass toàn bộ các file JS trong repo (`calendar-layout.js`, `app.js`, `motion.js`, `mastery-store.js`, `hsg-sets-sync.js`, `resources.js`, `automation.js`, `tenschool.js`, `pomodoro.js`, `focus-extras.js`, `music.js`, `mastery.js`, `finance-store.js`, `finance.js`, `reminders.js`, `sw.js`, `sync.js`).
   - Xác nhận khóa `studyos_motion_mode_v1` (cùng `studyos_gemini_api_key`, `studyos_tenschool_secret_v1`, `studyos_reminders_fired_v1`) tuyệt đối không lọt vào `state`, `.json` export hay Firestore.
2. **Toàn bộ unit test tự động pass 100%**:
   - `node scripts/test-mastery-upgrade.mjs` pass
   - `node scripts/test-focus-logic.mjs` pass
   - `node scripts/test-finance.mjs` pass (hồi quy)
3. **12/12 hạng mục Ma trận QA trình duyệt pass 100%** trên cả **Desktop `1280×800`** và **Mobile `360×800`**:
   - **0 lỗi Console**, **0 thanh cuộn ngang** (`scrollWidth <= innerWidth`), **0 mất dữ liệu khi F5 / Xuất-Nhập JSON**, mọi file từ Phase 1–5 hoạt động ổn định cùng toàn bộ tính năng cũ.

---

## Ma trận kiểm thử toàn diện (12 Hạng mục bắt buộc)

### Hạng mục 1 — Static Audit, Thứ tự Script, Bảo mật & Cache-busting
- Chạy `node --check` trên toàn bộ file JS (kể cả `motion.js`, `focus-extras.js`, `sw.js`, `sync.js`).
- Kiểm tra [`index.html`](../../index.html):
  - `motion.css` nằm trước `mobile.css`.
  - `motion.js` nằm sau `app.js`; `focus-extras.js` nằm sau `pomodoro.js` và trước `music.js`.
  - Mọi file CSS/JS đã chỉnh qua 6 Phase đều tăng `?v=...`.
- Kiểm tra mọi chuỗi động nhập tay khi render vào DOM (tên goal, ghi chú phiên Focus, tên Preset, nhãn Toast) đều đi qua `escapeHtml(...)`.

### Hạng mục 2 — Unit & Integration Tests (Node)
```bash
node scripts/test-mastery-upgrade.mjs && node scripts/test-focus-logic.mjs && node scripts/test-finance.mjs
```
- Xác nhận test bao phủ đủ `getHeatmapGroups`, `bulkUpdateNodes`, `bulkMoveNodes`, `restoreSubjectSnapshot`, `computeGoalPacing`, `suggestBreakMinutes` của Flowmodoro, giới hạn `400` `sessionLogs` và tương thích ngược JSON cũ.

### Hạng mục 3 — Hệ thống Animation, Motion 3 mức & Toast 2.0
- Thử đủ 4 lựa chọn trên bộ chuyển (`Tự động`, `Đầy đủ`, `Nhẹ`, `Tắt`): kiểm tra `document.body.dataset.motion` trên Desktop `1280×800` & Mobile `360×800`, F5 giữ nguyên, kiểm tra file `.json` xuất ra không chứa `studyos_motion_mode_v1`.
- Thử Toast 2.0 với 4 loại (`info`, `success`, `warn`, `error`), thanh tiến độ co mượt và xếp tối đa 3 toast.
- Thử `StudyOSModalStack` chồng nhiều modal kèm animation pop-in (`#modal-exam` → `#modal-error-reasons` → `#modal-confirm`, `#modal-goal-editor` → `#modal-confirm`), bấm `Esc` đóng đúng 1 lớp trên cùng.
- Kiểm tra Sliding Pill trên `#mastery-subview-switch`, `.ms-layout-switch`, `#cal-view-switch`, `#mh-group-mode-switch`, `.pomo-appmode-switch`, `.pomo-music-tabs`.

### Hạng mục 4 — Bản đồ nhiệt Chuyên đề (Heatmap Matrix)
- Chuyển giữa `🌳 Cây` ↔ `🟩 Bản đồ nhiệt` trên từng môn (`HSG Toán`, `Toán TN`, `Vật lí`, `Hóa học`).
- Xác nhận mọi mục lá gom đúng theo Chương/Sách cấp 1; thử bộ lọc loại, lọc mức độ và tìm kiếm VNI (`"Đề"`, `"Đạo hàm"`).
- Click 1 chạm ô chuyên đề xoay vòng `0 → 1 → 2 → 3`: kiểm tra bắn pháo giấy pastel khi lên `3` (Vững) và bấm **`Hoàn tác (5s)`** khôi phục chính xác.
- Bấm `⋯` trên ô mở popover (`⏱ Focus ngay`, `✎ Sửa chi tiết`, `🌳 Mở trên Cây`); click ô `📝 exam` mở `#modal-exam-detail`.

### Hạng mục 5 — Chế độ Sửa hàng loạt (Bulk Mode)
- Bật `☑ Chọn nhiều` ở cả Cây & Heatmap; thử chọn lẻ và `☑ Chọn nhóm`; đổi môn học xác nhận tự xóa danh sách chọn cũ.
- Thử đủ 3 hành động trên `.ms-bulk-bar`: **Đổi mức hàng loạt**, **Gắn hạn hàng loạt**, **Chuyển nhánh hàng loạt** (cả trường hợp hợp lệ lẫn trường hợp bị chặn do vượt 4 tầng / chọn cha lẫn con / chọn node `exam`).
- Sau mỗi thao tác Bulk, kiểm tra nút **`↺ Hoàn tác`** trên Toast khôi phục nguyên trạng 100% và đồng bộ lại bảng Tasks bên `Focus & Thi thử`.

### Hạng mục 6 — Mục tiêu điểm & Nhịp độ (Goal & Pacing) 2 cấp
- Đặt/sửa/xóa mục tiêu cấp **Môn** (thử 2 nút gợi ý nhanh `26/01/2027` & `TN THPT`), kiểm tra thanh so sánh Điểm TB vs Mục tiêu trên `#mastery-summary-card`.
- Đặt/sửa mục tiêu cấp **Bộ đề** (cả qua nút `🎯` lẫn trong `#modal-mastery-node-edit`), kiểm tra badge màu `on_track / tight / behind / achieved` ở cả chế độ Danh sách lẫn Lưới `01..40`.
- Lưu 1 đề thi có điểm kéo Điểm TB vượt ngưỡng mục tiêu → kiểm tra bắn Confetti pastel + Toast chúc mừng.

### Hạng mục 7 — Flowmodoro (`Flow ∞`), `+5p` & Preset phiên nhanh
- Chọn Preset nhanh (`25/5`, `50/10`, `60/10`, `90/15`), thêm/xóa 1 Preset trong Settings Drawer, đổi tỷ lệ nghỉ Flow (`1/4`, `1/5`, `1/6`).
- Chạy `Flow ∞` (gắn 1 Chuyên đề): F5 reload trình duyệt xác nhận đồng hồ tiếp tục đếm chuẩn mà không mất giây/phân tâm; kết thúc phiên hiện nút **`☕ Nghỉ gợi ý X phút`**, bấm vào chuyển ngay sang Break.
- Thử `+5p` trên cả `Focus` và `Thi thật`.

### Hạng mục 8 — Đếm phân tâm, Thẻ ghi chú 1 dòng & Session Timeline
- Bấm `⚡ Phân tâm` nhiều lần khi đang chạy `Focus`/`Flow`; kết thúc phiên `>= 60s` xác nhận thẻ `.pomo-post-session-card` trượt lên gọn không chặn click dock/bảng Tasks.
- Nhập ghi chú tiếng Việt (test chữ `"Đề"`) + bật lưu vào Chuyên đề → xác nhận nối dòng vào `node.note` trên Cây Chuyên đề và tự ẩn thẻ khi vào Break hoặc bắt đầu phiên mới.
- Mở **Focus streak Drawer** → kiểm tra Session Timeline theo ngày và thử sửa inline 1 ghi chú phiên.

### Hạng mục 9 — Bộ trộn Âm thanh Offline trong nút `Music`
- Bấm `Music` → xác nhận có 2 tab (`▶ YouTube` | `🌧 Âm thanh nền`), bật thử cả 5 kênh (`Mưa`, `Brown`, `White`, `Gió`, `Tích tắc`) + kéo slider âm lượng, thử chạy song song cùng YouTube và test nút `Tự tắt khi hết phiên`.
- Reload trang (F5) xác nhận âm thanh **không tự phát** ngoài ý muốn và không báo lỗi AudioContext.

### Hạng mục 10 — Cửa sổ nổi Picture-in-Picture Hybrid & Mini-Timer Bar
- Bấm nút PiP (`#btn-pomo-pip`) ở chế độ Desktop (Document PiP nếu hỗ trợ, hoặc fallback `#studyos-mini-timer-bar`) và Mobile `360×800`.
- Khi timer đang chạy, chuyển sang tab `Hôm nay`, `Lịch tuần`, `Chuyên đề & Luyện đề`, `Biểu đồ phong độ`, `Chi tiêu`: kiểm tra `#studyos-mini-timer-bar` hiển thị chuẩn, bấm `▶/⏸`, `+5p`, `↗ Về Focus` hoạt động tốt; mở modal bất kỳ xác nhận modal nổi trên Mini-bar (`z-index >= 500 > 440`).

### Hạng mục 11 — Phím tắt, Fullscreen, 3 Kiểu đồng hồ & 4 Nền động
- Thử `Space`, `R`, `Z`, `F`, `M`, `?` tại `#view-pomodoro`; gõ chữ vào `#pomo-exam-name` và mở modal xác nhận phím tắt **không** cướp phím.
- Đổi cả 3 kiểu đồng hồ (`Ring`, `Flip`, `Minimal`), kiểm tra Breathing Glow khi chạy + cảnh báo `<5p` ở `Thi thật`, cross-fade câu quote.
- Đổi cả 4 nền động (`Mặc định`, `Aurora`, `Sao đêm`, `Mưa nhẹ`), xác nhận loop canvas dừng hẳn khi chuyển sang tab khác hoặc bật mức hiệu ứng `Tắt`.

### Hạng mục 12 — Hồi quy toàn App, `.json` Backup, Firestore Payload & Mobile `360×800`
- Kiểm tra hồi quy: Tab `Hôm nay` (3 nút lớn + toggle TKB), `Lịch tuần` (Google Overlap `Ngày / 3 ngày / Tuần`, TKB 12A2, TKB Toán TENS, Nhắc lịch PWA), `Chuyên đề` (kéo thả `⋮⋮`, `📥 Nhập mục lục` 2 tab, đồng bộ HSG 2 chiều), `Biểu đồ phong độ` (KPI, tách/gộp loại đề), `💰 Chi tiêu` (4 ngăn + biểu đồ).
- **Xuất `.json`** → Xóa sạch `localStorage` → **Nhập `.json`** → F5 reload: khôi phục trọn vẹn `goal`, `presets`, `flowBreakRatio`, `clockStyle`, `ambientTheme`, `sessionLogs`, và toàn bộ dữ liệu cũ.
- Kiểm tra ước lượng kích thước JSON của các doc `sync.js` (`calendar`, `exams`, `pomodoro`, `mastery`, `resources`) đều `< 850 KB`.
- Quét `document.documentElement.scrollWidth <= window.innerWidth` ở mọi view và mọi modal trên viewport `360×800`.
- Sửa triệt để toàn bộ lỗi phát hiện được, tăng `?v=...`, chạy lại full test suite xác nhận **100% pass**.

---

## Quy trình hoàn tất Phase 6
1. Đảm bảo không còn file test tạm hay log thừa trong repo (`git status` sạch sẽ chỉ gồm các file mã nguồn/tài liệu hợp lệ).
2. Cập nhật [`AGENTS.md`](../../AGENTS.md) (`## Stack & Kiến trúc`, `## Bản đồ mã nguồn`, `## Ghi chú & Quy tắc tích lũy` đánh dấu hoàn tất 6/6 Phase).
3. Đánh dấu `- [x]` cho **Phase 6** trong [`docs/plans/megaplan-studyos-ux-focus-motion.md`](./megaplan-studyos-ux-focus-motion.md).
4. Tự động `git commit` và `git push origin main`, rồi tổng kết chi tiết toàn bộ các thay đổi, kết quả kiểm thử và các lỗi đã phát hiện/xử lý trong cả 6 Phase.
