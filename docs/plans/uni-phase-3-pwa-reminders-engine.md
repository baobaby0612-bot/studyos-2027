# Phase 3: Service Worker PWA (`sw.js`) & Engine Thông báo Lịch học (`reminders.js`)

- **Phạm vi**: Xây dựng hạ tầng thông báo PWA chuẩn cho cả Laptop và Điện thoại (tạo mới [`sw.js`](../../sw.js), [`reminders.js`](../../reminders.js), [`reminders.css`](../../reminders.css)), gắn nút **`🔔 Nhắc lịch`** + Modal Cài đặt Nhắc lịch lên tab Lịch tuần, triển khai engine quét lịch 15s + banner nổi trong app + âm thanh chuông Web Audio + OS Notification qua Service Worker với mặc định báo trước **15 phút** cho Tasks và TKB cố định.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành **Phase 1** và **Phase 2**.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 3 của lộ trình Hợp nhất Luyện đề & Lỗi sai vào Chuyên đề + Thông báo Lịch học PWA theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-unified-exams-reminders.md và docs/plans/uni-phase-3-pwa-reminders-engine.md.
2. Triển khai trọn vẹn Phase 3:
   - Tạo mới sw.js (Service Worker gọn nhẹ ở gốc dự án: install/activate/notificationclick, tuyệt đối không cache đè HTML/JS/CSS làm hỏng ?v=N).
   - Tạo mới reminders.js (window.StudyOSReminders) & reminders.css: đăng ký sw.js, cấu hình mặc định 15 phút trong state.settings.reminders, vòng lặp quét lịch 15s + visibilitychange + grace window 5p, chống bắn trùng cục bộ studyos_reminders_fired_v1 (không sync Firestore/JSON), bắn OS Notification (ưu tiên swReg.showNotification cho Android PWA) + Banner nổi trong trang (▶ Focus / ⏰ Báo lại 5p / 📅 Xem lịch) + chuông Web Audio, gắn nút "🔔 Nhắc lịch" & Modal #modal-reminder-settings (Cấp quyền, mặc định 15p + ô tùy chỉnh, công tắc từng loại lịch, âm thanh, Test thông báo, Lịch sắp nhắc hôm nay).
   - Cập nhật index.html và app.js (defaultState, loadState, Import JSON giữ settings.reminders, tăng ?v=...).
3. Kiểm thử đầy đủ: chạy node --check app.js reminders.js sw.js; viết & chạy Node unit test cho logic tính giờ nhắc (mặc định 15p, grace window, bỏ qua task done/canceled, chống bắn trùng, dọn ngày cũ); kiểm thử trên HTTP server (Desktop 1280×800 & Mobile 360×800): đăng ký SW thành công, bấm "🔔 Test thông báo ngay" hiện cả Banner nổi + chuông + OS Notification (nếu cấp quyền), bấm "⏰ Báo lại 5p" và "▶ Focus", 0 lỗi Console, 0 tràn ngang.
4. Cập nhật AGENTS.md (Bản đồ mã nguồn + stack PWA) và đánh dấu [x] Phase 3 trong docs/plans/megaplan-unified-exams-reminders.md.
5. Tự động git commit và git push origin main, rồi in nguyên văn Prompt mở phiên của Phase 4 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. File [`sw.js`](../../sw.js) đăng ký thành công trên `https://` (GitHub Pages) và `http://localhost`, xử lý `notificationclick` để focus hoặc mở lại StudyOS và gửi message mở ngày/lịch tương ứng; **không** đánh chặn/cache cứng các file HTML/JS/CSS.
2. Engine [`reminders.js`](../../reminders.js) (`window.StudyOSReminders`) tự động khởi tạo `state.settings.reminders` (mặc định `enabled: true`, `defaultLeadMinutes: 15`, `schoolDefaultEnabled: false`, `notifyTasks: true`, `notifyFixedTkb: true`, `soundEnabled: true`, `soundVolume: 65`) và đồng bộ qua Firestore doc `calendar` + Xuất/Nhập `.json`.
3. Nút **`🔔 Nhắc lịch`** nằm gọn trên `.header-right` của `#view-calendar`, có chấm chỉ báo trạng thái (xanh khi bật & có quyền, vàng khi bật nhưng chưa cấp quyền trình duyệt, xám khi tắt).
4. Modal **`#modal-reminder-settings`** hoạt động đầy đủ:
   - Hiển thị trạng thái quyền trình duyệt (`default` / `granted` / `denied` / không hỗ trợ) + nút **`Cấp quyền thông báo`** + ghi chú ngắn hướng dẫn cài PWA (*"Thêm vào màn hình chính"*) cho điện thoại Android/iOS.
   - Bật/tắt nhắc lịch tổng; đổi số phút báo trước mặc định (preset `0 / 5 / 10 / 15 / 30 / 60` + ô nhập phút tùy ý `1..720`).
   - Bật/tắt mặc định theo nguồn: Nhiệm vụ (Tasks), TKB cố định, và Tiết học trường 12A2 (mặc định TẮT).
   - Bật/tắt âm thanh chuông + thanh trượt âm lượng + nút **`🔔 Test thông báo ngay`**.
   - Danh sách **"Lịch sắp nhắc hôm nay"** hiển thị rõ từng mốc giờ sẽ nhắc trong ngày hôm nay theo cấu hình hiện tại.
5. Khi tới giờ nhắc: bắn đồng thời **OS Notification** (`swReg.showNotification` ưu tiên, fallback `new Notification`), **Banner nhắc nổi** (`#reminder-banner-stack`) có các nút **`▶ Bắt đầu Focus`**, **`⏰ Báo lại 5p`**, **`📅 Xem lịch`**, **`✕`**, và **Web Audio chuông 3 nốt dịu nhẹ**.
6. Key chống bắn trùng `studyos_reminders_fired_v1` nằm riêng trong `localStorage`, **không** xuất hiện trong `state`, không đẩy lên Firestore và không lọt vào file `.json` export.

---

## Đặc tả kỹ thuật chi tiết

### 1. `[NEW] sw.js`
- Đặt ở thư mục gốc (`./sw.js`) để scope bao phủ toàn trang.
- Chỉ cài các listener nhẹ:
  ```js
  self.addEventListener('install', () => {
    self.skipWaiting();
  });

  self.addEventListener('activate', (event) => {
    event.waitUntil(self.clients.claim());
  });

  self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const data = event.notification.data || {};
    event.waitUntil((async () => {
      const clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of clientList) {
        if ('focus' in client) {
          await client.focus();
          client.postMessage({ type: 'studyos:reminder-click', payload: data });
          return;
        }
      }
      if (self.clients.openWindow) {
        await self.clients.openWindow('./index.html');
      }
    })());
  });
  ```
- Không đăng ký `fetch` handler để tránh bất kỳ xung đột cache cũ nào với cơ chế `?v=N` trên GitHub Pages.

### 2. `[MODIFY] app.js` & `index.html`
- Trong `defaultState()` của [`app.js`](../../app.js):
  ```js
  settings: {
    thptDate: '2027-06-11',
    showFixedTkb: true,
    showSchoolTkb: true,
    migrated12A2: true,
    reminders: {
      enabled: true,
      defaultLeadMinutes: 15,
      soundEnabled: true,
      soundVolume: 65,
      schoolDefaultEnabled: false,
      notifyTasks: true,
      notifyFixedTkb: true
    }
  }
  ```
- Trong `loadState()` và trình Nhập `.json` của [`app.js`](../../app.js): merge lồng `reminders: { ...def.settings.reminders, ...(parsed.settings?.reminders || {}) }` để tương thích ngược 100% với bản sao lưu cũ.
- Trong [`index.html`](../../index.html):
  - Thêm `<link rel="stylesheet" href="reminders.css?v=1" />` trong `<head>`.
  - Thêm `<script src="reminders.js?v=1"></script>` ngay trước `<script type="module" src="sync.js?v=...">` ở cuối `<body>`.
  - Tăng `?v=...` cho `app.js`.

### 3. `[NEW] reminders.js` (`window.StudyOSReminders`)
1. **Hằng số & Lưu trữ cục bộ**:
   - `FIRED_KEY = 'studyos_reminders_fired_v1'`
   - `GRACE_AFTER_START_MS = 5 * 60 * 1000` (nếu mở máy/mở tab trễ trong vòng 5 phút sau giờ bắt đầu sự kiện thì vẫn nhắc bổ sung một lần, quá 5 phút bỏ qua để tránh spam lịch đã qua lâu).
   - `CHECK_INTERVAL_MS = 15000` (15 giây quét 1 lần).
   - `SNOOZE_MS = 5 * 60 * 1000` (Báo lại 5 phút).
2. **Hàm chuẩn hóa & tính cấu hình nhắc (`resolveItemReminder(kind, item)`)**:
   - `ensureReminderSettings()`: bảo đảm `state.settings.reminders` tồn tại đủ key chuẩn.
   - `kind`: `'task' | 'fixed' | 'school'`:
     - Kiểm tra global switch (`cfg.enabled`); nếu `'task'` kiểm tra `cfg.notifyTasks`; nếu `'fixed'` kiểm tra `cfg.notifyFixedTkb`.
     - Với `'school'`: mặc định **TẮT** trừ khi `item?.reminder?.enabled === true` (hoặc `item?.reminder === undefined && cfg.schoolDefaultEnabled === true`).
     - Với `'task'` & `'fixed'`: nếu `item?.reminder?.enabled === false` → tắt. Nếu `item?.reminder?.minutesBefore` là số hữu hạn `0..720` → dùng số đó; ngược lại dùng `cfg.defaultLeadMinutes` (mặc định `15`).
     - Trả về `{ enabled: boolean, minutesBefore: number, isCustom: boolean, isOverriddenOff: boolean }`.
3. **Thu thập lịch trong ngày (`getScheduleRemindersForDate(isoDate)`)**:
   - Nhận `isoDate` (`YYYY-MM-DD`), tính `dow = parseDateISO(isoDate).getDay()`.
   - Nguồn 1 — `state.tasks`: lấy các task có `t.date === isoDate` và `t.status !== 'done' && t.status !== 'canceled'`.
   - Nguồn 2 — `state.fixedTkb`: lấy các item có `Number(f.dayOfWeek) === dow` (khi `state.settings.showFixedTkb !== false`).
   - Nguồn 3 — `state.schoolSchedule`: với mỗi tiết trong `SCHOOL_PERIODS` (bỏ qua `onlyMonday` nếu `dow !== 1`), lấy `cfg = state.schoolSchedule[\`\${dow}_\${p.id}\`]`; chỉ đưa vào nếu tiết có `cfg?.name?.trim()` hoặc có `schoolDayTasks[\`\${isoDate}_\${p.id}\`]`, và `resolveItemReminder('school', cfg).enabled === true`.
   - Tính `eventStartMs` theo giờ địa phương (`new Date(y, m - 1, d, Math.floor(startMin / 60), startMin % 60, 0, 0).getTime()`) và `triggerMs = eventStartMs - leadMin * 60000`.
   - Sắp xếp theo `triggerMs` tăng dần.
4. **Phát hiện, chống bắn trùng & Snooze**:
   - Key chống trùng: `${kind}:${id}:${isoDate}:${startMin}:${leadMin}`.
   - Trong `checkAndFireReminders()`:
     - Kiểm tra cả các lịch có `triggerMs <= now <= eventStartMs + GRACE_AFTER_START_MS` (kiểm tra thêm ngày hôm qua nếu đang quanh nửa đêm 00:00–00:05).
     - Đồng thời kiểm tra hàng đợi `snoozedQueue` (các banner vừa bấm *Báo lại 5p*).
     - Nếu chưa có trong `FIRED_KEY` → đánh dấu đã bắn vào `FIRED_KEY`, dọn các bản ghi cũ hơn `24h`, rồi gọi `deliverReminderNotification(ev)`.
5. **Giao diện phát thông báo 3 lớp (`deliverReminderNotification(ev, isTest)`)**:
   - **OS Notification**: nếu `Notification.permission === 'granted'`, ưu tiên `swRegistration.showNotification(title, { body, tag, renotify: true, data })`, fallback `new Notification(title, { body, tag })`.
   - **Banner nổi (`#reminder-banner-stack`)**:
     - Tiêu đề + thời gian còn lại (VD: `"Còn 15 phút nữa · 19:00–20:30"` hoặc `"Đến giờ học ngay bây giờ!"`).
     - Các nút:
       - **`▶ Focus`** (nếu là `task` gọi `window.startFocusForCalendarTask(taskId)`, nếu là `fixed`/`school` chuyển sang tab `pomodoro`).
       - **`⏰ +5p`** (đóng banner và đặt snooze 5 phút).
       - **`📅 Xem`** (mở tab `calendar` + nếu là `task` mở `openTaskViewModal`, nếu là `school` mở `openSchoolSlotModal`, hoặc `jumpCalendarToDate`).
       - **`✕`** (đóng banner).
     - Tự ẩn sau 60 giây nếu người dùng không tương tác.
   - **Chuông Web Audio**: chuỗi 3 nốt dịu (`587.33Hz → 783.99Hz → 987.77Hz`) theo `soundVolume` nếu `soundEnabled === true`.
6. **UI nút Header & Modal Cài đặt (`#modal-reminder-settings`)**:
   - Inject nút `<button type="button" class="btn-ghost btn-sm" id="btn-open-reminder-settings">🔔 Nhắc lịch <span class="rem-status-dot"></span></button>` vào `#view-calendar .header-right` (trước nút `📋 Dán lịch nhanh`).
   - Xây dựng `#modal-reminder-settings` đầy đủ tính năng đã chốt, hỗ trợ Test thông báo ngay kể cả khi người dùng chưa bật quyền OS Notification (vẫn hiện Banner + chuông trong app kèm nhắc cấp quyền).
   - Đăng ký lắng nghe `navigator.serviceWorker?.addEventListener('message', ...)` khi click OS Notification; lắng nghe `studyos:synced` và `studyos:reminders-updated`.

### 4. `[NEW] reminders.css`
- Style cho `.rem-status-dot` (xanh / vàng / xám), `#reminder-banner-stack` (Desktop góc dưới phải `z-index: 1200`; Mobile `360px` ghim trên cạnh dưới hoặc top gọn gàng, **không** đè nút `☰` góc trên trái), modal `#modal-reminder-settings`, danh sách `Lịch sắp nhắc hôm nay` (`.rem-preview-list`), và bộ chọn thời gian nhắc dùng chung `.rem-picker-row` cho Phase 4.

---

## Kế hoạch kiểm thử Phase 3

1. **Static check**:
   - `node --check app.js && node --check reminders.js && node --check sw.js`
2. **Node Unit Test logic Engine**:
   - Kiểm tra `resolveItemReminder` (Task mặc định 15p, Fixed tùy chỉnh 30p, Task tắt riêng, School mặc định OFF), `getScheduleRemindersForDate` (bỏ qua `done`/`canceled`, đúng thứ trong tuần), grace window 5p, chống bắn trùng `firedKey`, dọn rác ngày cũ, và kiểm tra JSON export không chứa key `fired`.
3. **HTTP Server E2E (`1280×800` & `360×800`)**:
   - Kiểm tra Console xác nhận Service Worker `./sw.js` đăng ký thành công không lỗi.
   - Mở tab Lịch tuần → bấm **`🔔 Nhắc lịch`** → kiểm tra trạng thái quyền, danh sách *Lịch sắp nhắc hôm nay*, đổi mặc định 15p → 20p → 15p, bấm **`🔔 Test thông báo ngay`**.
   - Kiểm tra Banner nổi hiện chuẩn trên cả `1280×800` và `360×800`, không che nút `☰`, nút `⏰ +5p` và `▶ Focus` chạy mượt.
   - Thử tạo 1 Task có giờ bắt đầu sau hiện tại 15 phút → xác nhận trong vòng <= 15s (hoặc trigger test) banner & thông báo kích hoạt đúng 1 lần, F5 không bắn lặp lại.
