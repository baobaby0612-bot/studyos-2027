# Phase 6: Kiểm tra tổng toàn diện toàn bộ hệ thống (Web + Mobile `360px` + Sync + Android CI), Rà soát hồi quy & Sửa triệt để lỗi phát sinh

- **Phạm vi**: Phase cuối bắt buộc kiểm tra toàn diện cả hệ sinh thái **StudyOS 2027** sau 5 Phase — chạy kiểm tra tĩnh toàn bộ JS (`node --check`), toàn bộ suite test tự động (`test-mastery-upgrade.mjs`, `test-focus-logic.mjs`, `test-finance.mjs`, `test-goals-journal.mjs`, `test-widget-bridge.mjs`), kiểm thử trình duyệt End-to-End trên cả **Desktop `1280×800`** và **Mobile `360×800`**, kiểm tra hồi quy 100% tính năng cũ, rà soát bảo mật (`refreshToken` & khóa API), kiểm tra Xuất/Nhập `.json` (cả file mới và file định dạng cũ), xác nhận GitHub Actions build **`StudyOS-2027.apk`** và Release `android-latest` xanh hoàn chỉnh, và **sửa triệt để mọi lỗi phát sinh** ở các file từ Phase 1–5.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành **Phase 1**, **Phase 2**, **Phase 3**, **Phase 4** và **Phase 5**.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 6 (Phase cuối kiểm tra tổng toàn diện & sửa lỗi phát sinh) của lộ trình Mục tiêu ngày thông minh · Nhật ký cuối ngày · Widget & App Android StudyOS 2027 theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-journal-goals-widgets.md và docs/plans/jgw-phase-6-full-qa-stabilization.md.
2. Chạy kiểm tra tĩnh toàn bộ codebase JS (node --check cho tất cả file JS kể cả goals-link.js, journal-store.js, journal.js, widget-bridge.js, widget-studio.js, reminders.js, sw.js, sync.js), kiểm tra thứ tự CSS/script và ?v=... trong index.html, kiểm tra bảo mật (escapeHtml/normalizeUrl và đảm bảo refreshToken, API keys, studyos_reminders_fired_v1, studyos_tenschool_secret_v1, studyos_motion_mode_v1 tuyệt đối không lọt vào state, .json export hay Firestore), và chạy toàn bộ Node tests (test-mastery-upgrade.mjs, test-focus-logic.mjs, test-finance.mjs, test-goals-journal.mjs, test-widget-bridge.mjs).
3. Khởi chạy HTTP server cục bộ và kiểm thử thực tế 10 hạng mục QA trên cả Desktop 1280×800 và Mobile 360×800:
   - Mục tiêu ngày linh hoạt 3→8 mục, gắn Chuyên đề/Đề/Bộ đề, đồng bộ 2 chiều thông minh + Undo 5s (cả Hôm nay & Lịch tuần).
   - Nhật ký cuối ngày trên Tab Hôm nay và Tab 📔 Nhật ký (5 mức cảm xúc, 3 ô VNI an toàn, tóm tắt tự động, chuyển mục tiêu chưa xong sang ngày mai + Undo 5s, Lịch tháng, Dòng thời gian, tìm kiếm, Streak).
   - Nhắc lịch cuối ngày 22:00 (mốc trên Lịch tuần, tự bỏ qua khi đã viết, cài đặt trong #modal-reminder-settings, test thông báo & banner "📔 Viết ngay").
   - Widget Studio trên Web (xem trước 4 loại × 3 cỡ bằng dữ liệu thật, kiểm tra payload widget_snapshot < 100 KB không dataUrl, mô phỏng widget_actions tích ✓ mục tiêu cập nhật lại UI).
   - Deep-link URL (?tab=today, ?tab=calendar&view=day&date=..., ?tab=journal&date=..., ?openHsgSet=...).
   - Hồi quy toàn app (Lịch Google Overlap, Chuyên đề Heatmap/Bulk/Goal, Focus Studio, Chi tiêu 4 ngăn, TKB TENS, Cầu nối HSG, StudyOSModalStack) + Xuất/Nhập .json (file mới & file cũ tương thích ngược).
4. Kiểm tra trạng thái GitHub Actions build-android-apk.yml (gh run list / gh run view) và GitHub Release android-latest có tệp StudyOS-2027.apk hợp lệ; kiểm tra lại unit tests Kotlin nếu có sửa Android.
5. Sửa triệt để mọi lỗi phát sinh trên cả Web lẫn Android (nếu có), tăng ?v=... tương ứng trong index.html, chạy lại toàn bộ kiểm thử xác nhận 100% pass (0 lỗi Console, 0 lỗi mạng 404, 0 tràn ngang trên Mobile 360×800).
6. Cập nhật AGENTS.md (đánh dấu hoàn tất 6/6 Phase) và đánh dấu [x] Phase 6 trong docs/plans/megaplan-journal-goals-widgets.md, tự động git commit và git push origin main, rồi tổng kết chi tiết toàn bộ đợt nâng cấp.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. **100% mã nguồn Web & Android sạch lỗi và đồng bộ ổn định**:
   - Toàn bộ file JS pass `node --check`.
   - Toàn bộ 5 bộ unit test Node pass 100%.
   - GitHub Actions workflow `.github/workflows/build-android-apk.yml` pass xanh và Release `android-latest` chứa `StudyOS-2027.apk` mới nhất.
2. **10/10 hạng mục Ma trận QA trình duyệt pass 100%**:
   - Hoạt động mượt trên **Desktop `1280×800`** và **Mobile `360×800`**.
   - **0 lỗi JavaScript Console**, **0 lỗi HTTP 404**, **0 thanh cuộn ngang** (`scrollWidth <= innerWidth`) trên mọi tab và mọi modal.
3. **Bảo toàn dữ liệu & bảo mật tuyệt đối**:
   - Xuất `.json` → xóa `localStorage` → Nhập `.json` khôi phục trọn vẹn `goals` (kèm `link`), `journal` (entries + settings + tombstones), `widgetStudio`, cùng toàn bộ dữ liệu cũ.
   - Nhập file `.json` định dạng cũ (chưa có `link`, chưa có `journal`, chưa có `widgetStudio`) chạy trơn tru 100%.
   - Không có `refreshToken`, `apiKey` cá nhân hay `studyos_motion_mode_v1` lọt vào `state` hoặc `.json`.

---

## Ma trận kiểm thử toàn diện (10 Hạng mục bắt buộc)

### Hạng mục 1 — Static Audit, Thứ tự Script, Bảo mật & Cache-busting
- Chạy `node --check` cho mọi file JS: `calendar-layout.js`, `app.js`, `motion.js`, `mastery-store.js`, `hsg-sets-sync.js`, `goals-link.js`, `journal-store.js`, `resources.js`, `automation.js`, `tenschool.js`, `pomodoro.js`, `focus-extras.js`, `music.js`, `mastery.js`, `journal.js`, `finance-store.js`, `finance.js`, `reminders.js`, `widget-bridge.js`, `widget-studio.js`, `sw.js`, `sync.js`.
- Kiểm tra [`index.html`](../../index.html):
  - `goals-link.css`, `journal.css`, `widget-studio.css` nằm trước `mobile.css`.
  - Thứ tự nạp JS khớp hợp đồng trong Megaplan và toàn bộ asset đã tăng `?v=...`.
- Kiểm tra mọi text động nhập từ người dùng đi qua `escapeHtml(...)` và không rò `refreshToken` ra ngoài RAM.

### Hạng mục 2 — Toàn bộ Unit & Integration Tests (Node)
```bash
node scripts/test-goals-journal.mjs && node scripts/test-widget-bridge.mjs && node scripts/test-mastery-upgrade.mjs && node scripts/test-focus-logic.mjs && node scripts/test-finance.mjs
```

### Hạng mục 3 — Mục tiêu ngày thông minh (3 → 8 mục) & Đồng bộ 2 chiều
- Trên Tab `Hôm nay` & `Lịch tuần`: thêm đủ 8 mục tiêu, thử tìm & gắn Chuyên đề, Đề thi, Bộ đề qua `#modal-goal-link-picker` (kiểm tra gõ VNI `"Đề"`, `"Đạo hàm"` và `StudyOSModalStack`).
- Kiểm tra bấm `▶ Focus` / `⏱ Thi` / `📝 Chấm` / `↗ Mở` từ chip liên kết.
- Thử cả 2 chiều đồng bộ thông minh: chấm Đề / đặt Chuyên đề `Vững` → Mục tiêu tự `✓`; tích `✓` Mục tiêu gắn Đề/Chuyên đề → hiện thanh gợi ý không chặn; thử xóa và bấm `↺ Hoàn tác` 5s.

### Hạng mục 4 — Nhật ký cuối ngày trên `Hôm nay` & Tab `📔 Nhật ký`
- Viết nhanh từ thẻ `📔 Nhật ký hôm nay` ngay trên Tab `Hôm nay` (chọn cảm xúc, nhập 3 khung, kiểm tra autosave).
- Mở Tab `📔 Nhật ký`: kiểm tra Tóm tắt ngày tự động khớp dữ liệu Focus/Đề/Mục tiêu/Lịch; thử **`→ Chuyển N mục tiêu chưa xong sang ngày mai`** + bấm `↺ Hoàn tác` 5s; kiểm tra Lịch tháng tô màu cảm xúc, Dòng thời gian, tìm kiếm VNI & lọc cảm xúc, KPI Streak.

### Hạng mục 5 — Nhắc lịch viết Nhật ký `22:00` & Mốc Lịch tuần
- Kiểm tra mốc `📔 Nhật ký` hiển thị đúng giờ trên Lịch tuần và biến mất khi tắt checkbox trong `#modal-reminder-settings`.
- Đổi giờ nhắc trong `#modal-reminder-settings`, kiểm tra `Lịch sắp nhắc hôm nay` tự ẩn nhắc Nhật ký khi ngày đó đã viết (`skipIfWritten = true`) và hiện lại khi xóa trang nhật ký đó.

### Hạng mục 6 — Widget Studio, Snapshot `< 100 KB` & Mô phỏng `widget_actions`
- Mở `📱 Widget Android` trên Desktop & Mobile: chuyển đủ 4 loại × 3 cỡ (`Nhỏ`, `Vừa`, `Lớn`), bật/tắt tùy chọn hiển thị, kiểm tra ảnh xem trước không bị cắt chữ hay tràn khung.
- Kiểm tra `StudyOSWidgetBridge.buildWidgetSnapshot()` `< 100 KB` và lược bỏ `attachments[].dataUrl`.
- Gọi mô phỏng `StudyOSWidgetBridge.applyIncomingWidgetActions(...)` cho `toggle_goal` → xác nhận `state.goals` + DOM cập nhật đúng và gọi lại lần 2 không đảo ngược lại (idempotent).

### Hạng mục 7 — Deep-Link Router
- Kiểm tra điều hướng URL thực tế:
  - `?tab=today`
  - `?tab=calendar&view=day&date=2026-12-16`
  - `?tab=journal&date=2026-12-16`
  - `?tab=mastery`
  - `?openHsgSet=...` (không xung đột với router mới).

### Hạng mục 8 — Sao lưu `.json` & Tương thích ngược
- Xuất `.json` → kiểm tra nội dung file có `goals` (kèm `link`), `journal`, `widgetStudio`, và **không** có `refreshToken` hay API key.
- Xóa `localStorage` → Nhập lại file vừa xuất → F5 reload kiểm tra dữ liệu đầy đủ 100%.
- Nhập thử 1 payload `.json` cũ tối giản (không có `journal`, `goals` cũ chỉ có `{ text, done }`) → app chạy trơn tru không lỗi.

### Hạng mục 9 — Hồi quy toàn App & Mobile `360×800`
- Lướt qua tất cả 7 tab (`Hôm nay`, `Lịch tuần & TKB`, `Chuyên đề & Luyện đề`, `Focus & Thi thử`, `Biểu đồ phong độ`, `📔 Nhật ký`, `💰 Chi tiêu`) và mở các modal chính trên cả `1280×800` và `360×800`.
- Đảm bảo **0 lỗi Console**, **0 lỗi mạng 404**, và **`document.documentElement.scrollWidth <= window.innerWidth`** tại mọi màn hình.

### Hạng mục 10 — Kiểm tra Android CI & File `.apk` phát hành
- Chạy `gh run list --workflow=build-android-apk.yml -L 5` và `gh release view android-latest`:
  - Xác nhận lần chạy mới nhất thành công (`completed / success`).
  - Xác nhận Release `android-latest` đính kèm tệp `StudyOS-2027.apk` với dung lượng hợp lý (`> 1 MB`).
- Nếu phát hiện bất kỳ lỗi nào trên Web hoặc Android CI → sửa triệt để, chạy lại test/CI và xác nhận xanh toàn bộ.

---

## Quy trình hoàn tất Phase 6
1. Đảm bảo không còn file tạm trong repo (`git status` sạch sẽ).
2. Cập nhật [`AGENTS.md`](../../AGENTS.md) (`## Stack & Kiến trúc`, `## Bản đồ mã nguồn`, `## Ghi chú & Quy tắc tích lũy` ghi nhận hoàn tất **6/6 Phase**).
3. Đánh dấu `- [x]` cho **Phase 6** trong [`docs/plans/megaplan-journal-goals-widgets.md`](./megaplan-journal-goals-widgets.md).
4. Tự động `git commit` và `git push origin main`, rồi tổng kết chi tiết toàn bộ các tính năng mới, kết quả kiểm thử (Web + Android CI) và link tải `.apk` cho chủ dự án.
