# Phase 4: Cầu nối Dữ liệu Widget Cloud (`widget_snapshot` / `widget_actions`), Deep-Link Router & Trung tâm Widget Studio trên Web

- **Phạm vi**: Xây dựng tầng cầu nối dữ liệu giữa StudyOS Web và App Android qua Firestore ([`widget-bridge.js`](../../widget-bridge.js), [`sync.js`](../../sync.js)), nâng cấp bộ điều hướng Deep-Link URL ([`resources.js`](../../resources.js)) để Widget & Thông báo Android mở đúng tab/ngày mong muốn, và tạo **Trung tâm Widget Studio** trên Web ([`widget-studio.js`](../../widget-studio.js), [`widget-studio.css`](../../widget-studio.css)) giúp xem trước live 4 loại Widget theo nhiều cỡ (`Nhỏ 2×2 / Vừa 4×2 / Lớn 4×4`), tùy chỉnh nội dung, tải `.apk` và kết nối 1 chạm với App Android.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành **Phase 1**, **Phase 2** và **Phase 3**.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 4 của lộ trình Mục tiêu ngày thông minh · Nhật ký cuối ngày · Widget & App Android StudyOS 2027 theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-journal-goals-widgets.md và docs/plans/jgw-phase-4-widget-bridge-studio.md.
2. Triển khai trọn vẹn Phase 4:
   - Tạo widget-bridge.js (expose window.StudyOSWidgetBridge + module.exports): chuẩn hóa state.settings.widgetStudio, buildWidgetSnapshot() (< 100 KB, lược bỏ dataUrl nặng, gồm countdowns, goalsByDate 7 ngày, fixedTkb, schoolPeriods, schoolSchedule, schoolDayTasks 7 ngày, tasks 14 ngày, journal status/settings/streak 14 ngày, reminders), và applyIncomingWidgetActions(actionsDoc) xử lý idempotent mảng actions toggle_goal (giữ tối đa 100 appliedWidgetActionIds chống áp dụng trùng).
   - Nâng cấp sync.js: đẩy users/{uid}/studyos/widget_snapshot (debounce 1200ms khi calendar/mastery/journal đổi hoặc đồng bộ tay), lắng nghe onSnapshot users/{uid}/studyos/widget_actions -> applyIncomingWidgetActions(); expose window.StudyOSCloudAuth = { isSignedIn, getPairingPayload } tạo chuỗi base64url { uid, email, rt, apiKey, projectId } chỉ trong RAM khi người dùng bấm kết nối (TUYỆT ĐỐI không lưu refreshToken vào localStorage, state, .json hay Firestore).
   - Nâng cấp resources.js: mở rộng handleQuickAddFromUrl() hỗ trợ đầy đủ ?tab=today, ?tab=calendar&view=day|3day|week&date=YYYY-MM-DD, ?tab=journal&date=YYYY-MM-DD, ?tab=mastery, ?tab=pomodoro, ?action=add-task (dọn query sau khi điều hướng xong).
   - Tạo widget-studio.js và widget-studio.css: gắn nút "📱 Widget Android" trong .sidebar-footer mở modal #modal-widget-studio (đăng ký StudyOSModalStack); Tab 1 "Thiết kế & Xem trước" cho chọn 4 loại Widget (Mục tiêu ngày / Lịch trình hôm nay / TKB Tuần / Tổng hợp tùy biến) × 3 cỡ (Nhỏ 2×2 / Vừa 4×2 / Lớn 4×4) render bằng dữ liệu thật + bật tắt nội dung trong Widget Tổng hợp & TKB; Tab 2 "Cài App & Kết nối" có link tải StudyOS-2027.apk (GitHub Release android-latest), nút "🔗 Kết nối 1 chạm với App Android" (studyos://pair?payload=...), nút sao chép mã kết nối dự phòng, và hướng dẫn cấp quyền pin/thông báo cho Android & Oppo ColorOS.
   - Gắn tất cả file mới vào index.html (CSS trước mobile.css, JS theo đúng thứ tự, tăng ?v=...).
3. Tạo scripts/test-widget-bridge.mjs và kiểm thử đầy đủ: chạy node --check cho widget-bridge.js, widget-studio.js, sync.js, resources.js; chạy node scripts/test-widget-bridge.mjs && node scripts/test-goals-journal.mjs && node scripts/test-mastery-upgrade.mjs; chạy HTTP server cục bộ test thực tế trên Desktop 1280×800 & Mobile 360×800 (mở Widget Studio xem trước 4 loại × 3 cỡ, kiểm tra snapshot < 100 KB không chứa dataUrl, test deep-link ?tab=calendar&view=day&date=... & ?tab=journal&date=..., kiểm tra Export .json không chứa refreshToken/bảo mật, 0 lỗi Console, 0 tràn ngang).
4. Cập nhật AGENTS.md (bổ sung widget-bridge.js, widget-studio.js, widget-studio.css, scripts/test-widget-bridge.mjs, docs widget_snapshot/widget_actions) và đánh dấu [x] Phase 4 trong docs/plans/megaplan-journal-goals-widgets.md.
5. Tự động git commit và git push origin main, rồi in nguyên văn Prompt mở phiên của Phase 5 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. **Snapshot gọn nhẹ & Đồng bộ 2 chiều tách quyền ghi an toàn**:
   - `StudyOSWidgetBridge.buildWidgetSnapshot()` xuất đúng cấu trúc nhẹ (luôn `< 100 KB`, bình thường chỉ ~`15–40 KB`), không mang ảnh Base64 hay lịch sử dài hạn thừa.
   - `StudyOSWidgetBridge.applyIncomingWidgetActions(actionsDoc)` xử lý mọi thao tác `toggle_goal` từ widget Android một cách **idempotent** (không áp dụng trùng dù `onSnapshot` bắn lại), đồng bộ ngược lên Tab `Hôm nay`, `Lịch tuần`, Firestore `calendar` và làm mới lại `widget_snapshot`.
2. **Bảo mật `refreshToken` tuyệt đối**:
   - `StudyOSCloudAuth.getPairingPayload()` chỉ đọc `currentUser.refreshToken` trong bộ nhớ RAM đúng lúc người dùng bấm nút Kết nối 1 chạm / Sao chép mã kết nối — **tuyệt đối không** ghi `refreshToken` vào `localStorage`, `state`, file `.json` xuất ra hay Firestore.
3. **Deep-Link Router chuẩn xác & Trung tâm Widget Studio đẹp mắt**:
   - Mở StudyOS kèm tham số URL `?tab=calendar&view=day&date=...`, `?tab=journal&date=...`, `?tab=today`, `?action=add-task` nhảy đúng đích tức thì mà không làm hỏng `?openHsgSet=...` hay `?quickAdd=...` đã có.
   - Modal `#modal-widget-studio` giúp người dùng xem trước giao diện thật của 4 loại widget với 3 kích thước trước khi đưa lên điện thoại, tùy biến cấu hình mặc định và ghép nối nhanh với app Android.

---

## Đặc tả kỹ thuật chi tiết

### 1. `[NEW] widget-bridge.js`
Bao trong IIFE `(function (root) { ... })(window);`, expose `window.StudyOSWidgetBridge` và `module.exports`:
- `SCHEMA_VERSION = 1`, `MAX_SNAPSHOT_BYTES = 100 * 1024`, `MAX_APPLIED_ACTION_IDS = 100`.
- **`getWidgetStudioSettings()` / `saveWidgetStudioSettings(patch)`**:
  - Lưu ở `state.settings.widgetStudio`:
    ```js
    {
      showSchoolTkb: true,
      showFixedTkb: true,
      showTasks: true,
      dashboardModules: ['countdown', 'goals', 'schedule', 'journal'], // thứ tự & bật tắt
      previewType: 'dashboard', // 'goals' | 'schedule' | 'week' | 'dashboard'
      previewSize: 'large'      // 'small' | 'medium' | 'large'
    }
    ```
- **`buildWidgetSnapshot(nowOverride)`**:
  - Gom dữ liệu trong cửa sổ hợp lý quanh hôm nay:
    - `goalsByDate`: `-1` ngày đến `+5` ngày (7 ngày), mỗi goal chỉ mang `{ id, text, done, subjectColor, linkLabel }`.
    - `tasks`: `-3` ngày đến `+10` ngày (14 ngày), mỗi task chỉ mang `{ id, title, date, startMin, endMin, subject, status, reminder }`, **tuyệt đối loại bỏ `attachments`, `notes` dài, `dataUrl`**.
    - `schoolPeriods` (từ `SCHOOL_PERIODS`), `schoolSchedule` (rút gọn `{ name, kind, reminder }`), `schoolDayTasks` (7 ngày quanh hôm nay), `fixedTkb` (giữ các field lịch + `reminder`).
    - `journal`: `{ reminderEnabled, reminderTime, skipIfWritten, streak, writtenDates }` (`writtenDates` lấy các ngày đã viết trong `[-14, +1]` ngày).
    - `countdowns`: `{ hsgDate: '2027-01-26', thptDate: state.settings.thptDate || '2027-06-11' }`.
    - `reminders`: `{ enabled, defaultLeadMinutes, schoolDefaultEnabled, notifyTasks, notifyFixedTkb }`.
  - Nếu tổng byte vượt `MAX_SNAPSHOT_BYTES`, tự động thu hẹp cửa sổ `tasks` về `[-1, +6]` ngày để đảm bảo không bao giờ chạm ngưỡng.
- **`applyIncomingWidgetActions(actionsDoc)`**:
  - Đọc `actionsDoc.actions` (mảng `{ id, type: 'toggle_goal', isoDate, goalId, goalIndex, done, createdAt }`).
  - Lọc bỏ các ID đã nằm trong `state.settings.appliedWidgetActionIds`.
  - Với mỗi action `toggle_goal`: tìm trong `state.goals[isoDate]` theo `goalId` (fallback `goalIndex`), gán `goal.done = Boolean(action.done)`.
  - Lưu tối đa `100` ID gần nhất vào `appliedWidgetActionIds`, gọi `saveState()`, cập nhật DOM (`renderCalendar`, `renderTodayDashboard`, `StudyOSJournalUI?.render?.()`).

### 2. `[MODIFY] sync.js`
- Thêm timer `widgetSnapshotTimer = null`: `scheduleWidgetSnapshotPush()` debounce `1200ms` (chỉ chạy khi `currentUser && db && !isApplyingRemote`).
- Hàm `pushWidgetSnapshotToCloud()`: gọi `StudyOSWidgetBridge.buildWidgetSnapshot()`, ghi `setDoc(getUserDocRef('widget_snapshot'), sanitizeBridgePayload({ ...snapshot, clientId: CLIENT_ID }))`.
- Kích hoạt `scheduleWidgetSnapshotPush()` sau mỗi lần `pushAllToCloud()`, khi nghe `studyos:journal-changed` (không phải `remote`) hoặc `studyos:mastery-changed`.
- Trong `startCloudSync()`: lắng nghe `onSnapshot(getUserDocRef('widget_actions'), ...)` (bỏ qua nếu `clientId === CLIENT_ID`), gọi `StudyOSWidgetBridge.applyIncomingWidgetActions(data)` rồi cập nhật `calendar` + `widget_snapshot`.
- Expose `window.StudyOSCloudAuth`:
  - `isSignedIn()`: trả về `Boolean(currentUser)`
  - `getUserSummary()`: `{ uid, email, displayName }`
  - `getPairingPayload()`: nếu đã đăng nhập và `currentUser.refreshToken` tồn tại, tạo `{ uid: currentUser.uid, email: currentUser.email || '', rt: currentUser.refreshToken, apiKey: firebaseConfig.apiKey, projectId: firebaseConfig.projectId }` và encode Base64URL an toàn (UTF-8 safe).

### 3. `[MODIFY] resources.js`
- Mở rộng `handleQuickAddFromUrl()` (đặt sau kiểm tra `?openHsgSet` và `?quickAdd`, hoặc chạy song song sạch):
  - Đọc `tab`, `view`, `date`, `action`.
  - Nếu `tab` thuộc `['today', 'calendar', 'mastery', 'pomodoro', 'analytics', 'journal', 'finance']`:
    - Nếu `tab === 'calendar'` và có `date` (hoặc `view` trong `['day', '3day', 'week']`): gọi `window.setCalendarViewMode?.(view)` (expose nhẹ từ `app.js` nếu cần) và `window.jumpCalendarToDate?.(date)`.
    - Nếu `tab === 'journal'` và có `date`: gọi `window.openJournalForDate?.(date)`.
    - Ngược lại gọi `window.switchTab?.(tab)`.
    - Nếu `action === 'add-task'`: mở `openTaskModal(null, date || todayISO)` sau `120ms`.
    - Dùng `window.history.replaceState(...)` dọn query sạch sau khi điều hướng.

### 4. `[NEW] widget-studio.js` & `[NEW] widget-studio.css`
- Gắn nút **`📱 Widget Android`** trong `.sidebar-footer` (ngay dưới `#cloud-sync-box` hoặc bên cạnh nút sao lưu).
- Modal `#modal-widget-studio` (đăng ký qua `StudyOSModalStack`, rộng `760px` trên PC, vừa khít `360px` trên Mobile):
  - **Tab 1 — Thiết kế & Xem trước**:
    - Bộ chọn 4 loại Widget (`🎯 Mục tiêu ngày` | `📅 Lịch hôm nay` | `🗓 TKB Tuần` | `🧩 Tổng hợp tùy biến`) và 3 cỡ (`Nhỏ 2×2` | `Vừa 4×2` | `Lớn 4×4`).
    - Cột tùy chỉnh nhanh (checkbox chọn nguồn TKB/Việc, tick chọn 4 khối trong Widget Tổng hợp) lưu ngay vào `StudyOSWidgetBridge.saveWidgetStudioSettings`.
    - Khung xem trước kiểu màn hình điện thoại Dark Pastel mô phỏng đúng kích thước tỷ lệ `2×2`, `4×2`, `4×4` bằng dữ liệu thật của chính học sinh hôm nay!
  - **Tab 2 — Tải App Android (`.apk`) & Kết nối 1 chạm**:
    - Nút **`⬇ Tải StudyOS-2027.apk (Android)`** trỏ tới `https://github.com/baobaby0612-bot/studyos-2027/releases/download/android-latest/StudyOS-2027.apk`.
    - Trạng thái đăng nhập Cloud (`StudyOSCloudAuth.isSignedIn()`): nếu chưa đăng nhập → nút nhắc đăng nhập Google; nếu đã đăng nhập → hiện:
      - Nút chính **`🔗 Kết nối 1 chạm với App Android`** mở link `studyos://pair?payload=...`.
      - Nút phụ **`📋 Sao chép mã kết nối`** (dự phòng khi trình duyệt chặn deep-link từ Chrome hoặc khi ghép nối từ PC sang điện thoại).
      - Nút **`↻ Đẩy lại dữ liệu Widget ngay`** gọi đồng bộ snapshot tức thì.
    - Thẻ hướng dẫn 3 bước cho Android / Oppo Reno11 5G (Cài `.apk` → Bấm Kết nối 1 chạm → Bật Tự khởi chạy & Không giới hạn pin để nhắc `22:00` luôn chuẩn giờ).

### 5. `[NEW] scripts/test-widget-bridge.mjs`
- Unit tests Node kiểm tra:
  - `buildWidgetSnapshot()` cho payload có nhiều task kèm `attachments[].dataUrl` giả lập 500 KB → kết quả snapshot không còn `dataUrl` và kích thước `< 100 KB`.
  - `applyIncomingWidgetActions()` cập nhật `state.goals[isoDate]` theo `goalId` và `goalIndex`, bỏ qua khi gửi lại cùng `action.id`.
  - Giới hạn `appliedWidgetActionIds` tối đa `100` phần tử.

---

## Kế hoạch kiểm thử (Verification)

1. **Kiểm tra tĩnh & Unit Test**:
   ```bash
   node --check widget-bridge.js && node --check widget-studio.js && node --check sync.js && node --check resources.js && node --check app.js
   node scripts/test-widget-bridge.mjs && node scripts/test-goals-journal.mjs && node scripts/test-mastery-upgrade.mjs
   ```
2. **Kiểm thử trình duyệt thực tế (`python3 -m http.server`) trên Desktop `1280×800` & Mobile `360×800`**:
   - Mở nút `📱 Widget Android` trên Sidebar (cả PC và Mobile drawer): bấm qua lại 4 loại Widget × 3 cỡ (`Nhỏ 2×2`, `Vừa 4×2`, `Lớn 4×4`), bật tắt nguồn hiển thị và 4 khối Widget Tổng hợp, kiểm tra preview cập nhật bằng dữ liệu thật.
   - Chạy thử `StudyOSWidgetBridge.buildWidgetSnapshot()` trên Console kiểm tra byte length `< 100 KB` và không có `dataUrl` hay `refreshToken`.
   - Test deep-link URL: truy cập `/?tab=journal&date=2026-12-16` và `/?tab=calendar&view=day&date=2026-12-16` xác nhận nhảy đúng tab, đúng góc nhìn, đúng ngày và làm sạch URL.
   - Xuất `.json` và kiểm tra không có `refreshToken` trong file xuất.
   - Kiểm tra **0 lỗi Console** và **0 tràn ngang** trên `1280×800` & `360×800`.

---

## Quy trình hoàn tất Phase 4
1. Đảm bảo sạch file tạm (`git status`).
2. Cập nhật [`AGENTS.md`](../../AGENTS.md) (bổ sung `widget-bridge.js`, `widget-studio.js`, `widget-studio.css`, `scripts/test-widget-bridge.mjs`, schema `widget_snapshot` / `widget_actions`, hàm Deep-Link URL) và đánh dấu `- [x]` cho **Phase 4** trong [`docs/plans/megaplan-journal-goals-widgets.md`](./megaplan-journal-goals-widgets.md).
3. Tự động `git add`, `git commit` với thông điệp rõ nghĩa và `git push origin main`.
4. In lại nguyên văn khung **Prompt mở phiên của Phase 5** (copy từ [`jgw-phase-5-android-app-widgets-ci.md`](./jgw-phase-5-android-app-widgets-ci.md)) ở cuối câu trả lời.
