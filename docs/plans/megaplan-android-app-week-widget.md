# Megaplan: App Android Hybrid All-in-One & Widget Lịch Tuần 7 Cột Tương Tác Trực Tiếp (6 Phases)

Tài liệu tổng hợp lộ trình nâng cấp **StudyOS 2027** (`baobaby0612-bot/studyos-2027`) biến [`android-app/`](../../android-app/) từ Companion App mỏng (mở Chrome ngoài) thành **ứng dụng Android Hybrid All-in-One độc lập** thay thế hoàn toàn trình duyệt trên điện thoại, kết hợp **Widget Lịch tuần 7 cột (`T2–CN`) kiểu lưới Google Calendar** tương tác trực tiếp ngay trên màn hình chính mà không cần mở app:

1. **Đồng bộ Firestore 2 chiều trực tiếp (`calendar`) & Sửa lệch schema ([`widget-bridge.js`](../../widget-bridge.js), [`sync.js`](../../sync.js), [`android-app/`](../../android-app/))**:
   - Đọc & ghi trực tiếp lên document Firestore `users/{uid}/studyos/calendar` theo cơ chế **Read-Merge-Write** (tải bản mới nhất, giữ 100% các trường của Web như `settings.*`, `attachments`, `lessonLinks`, `masteryExamRef`, `focusedSeconds`, sau đó áp hàng đợi `CalendarMutation` theo `id` / `updatedAt`) — sửa trên Widget hay App Android là PC cập nhật ngay theo thời gian thực không cần chờ mở trình duyệt trung gian.
   - Sửa bug schema `schoolDayTasks` (key chuẩn `"${isoDate}_${periodId}"`, VD `"2026-12-16_s3"`, tương thích ngược map cũ theo `isoDate`), bổ sung đăng nhập Google 1 chạm trên điện thoại (`?androidAuth=1` → `studyos://pair?payload=...`), thuật toán gom tiết trường liên tiếp (`Toán ×2`), và phân buổi `Sáng / Chiều / Tối`.
2. **Widget Lịch tuần 7 cột (`T2–CN`) kiểu ảnh mẫu + Tương tác Popup nổi không mở App (`WeekScheduleWidgetProvider`, `WidgetQuickActionActivity`)**:
   - Hỗ trợ **2 chế độ hiển thị** chọn riêng cho từng widget: **(1) Thẻ xếp nối tiếp trong 7 cột (`LIST_COLUMNS`)** cuộn dọc đồng bộ trong 1 `ListView` duy nhất (giống ảnh mẫu), và **(2) Lưới 3 buổi `Sáng / Chiều / Tối` × 7 cột (`SESSION_GRID`)** có đường kẻ ngang + dọc rõ ràng.
   - Hỗ trợ **3 bảng màu** (`dark_pastel` Dark Pastel StudyOS, `forest_dark` Xanh rêu tối + accent hồng pastel giống ảnh mẫu, `material_you` Dynamic Color Android 12+), lật tuần `<` / `>` / về Tuần này ngay trên mặt widget, thanh chip lọc nhanh 3 nguồn (`Trường / TKB / Việc`), gom tiết liên tiếp cùng môn (`Toán ×2`).
   - **Tương tác trực tiếp không mở App**: chạm vào thẻ lịch / nút tròn `+` / tiêu đề ngày `T2..CN` mở ngay **Popup nổi trong suốt (`WidgetQuickActionActivity`, ẩn khỏi Recent Apps)** ngay trên màn hình chính để xem chi tiết, tích xong `✓`, sửa nhanh, xóa, thêm lịch mới (`+45p/+60p/+90p/+120p`) hoặc tick/thêm BTVN tiết trường (`YYYY-MM-DD_periodId`).
3. **App Android Hybrid All-in-One: Tab Native siêu nhanh + WebEngine đóng gói Offline-First (`MainActivity`, `StudyOSWebFragment`, `NativeWebBridge`)**:
   - **3 Tab Native Kotlin**: `🏠 Hôm nay` (đếm ngược, Mục tiêu 3→8, Lịch trình hôm nay, thẻ Nhật ký), `📅 Lịch tuần` (Lịch 7 cột + `Ngày / 3 ngày / Tuần`, TKB cố định, BTVN tiết trường), `⚙ Cài đặt` (Đăng nhập Google 1 chạm, đồng bộ, ghim 4 widget, quyền Oppo ColorOS, kiểm tra cập nhật APK).
   - **Tab `📚 StudyOS` đóng gói Offline-First (`WebViewAssetLoader` + `StudyOSNativeBridge`)**: chạy toàn bộ module chuyên sâu (Chuyên đề 4 tầng, Focus Studio, Biểu đồ Chart.js đóng gói cục bộ, Nhật ký, Chi tiêu 4 ngăn, TKB TENS, AI Gemini OCR, Khóa học & Tài nguyên) ngay trong App Android không mở Chrome, dùng chung phiên đăng nhập & đồng bộ 2 chiều tức thì với Native Tabs, Widgets & Alarms.

---

## Trạng thái

- [x] **Phase 1**: Đồng bộ Firestore `calendar` trực tiếp (Read-Merge-Write), Sửa bug `schoolDayTasks`, Đăng nhập `?androidAuth=1` & Gom tiết trường ([`widget-bridge.js`](../../widget-bridge.js), [`sync.js`](../../sync.js), [`widget-studio.js`](../../widget-studio.js), [`index.html`](../../index.html), [`scripts/test-widget-bridge.mjs`](../../scripts/test-widget-bridge.mjs), `android-app/.../data/`) → [and-phase-1-direct-firestore-sync.md](./and-phase-1-direct-firestore-sync.md)
- [x] **Phase 2**: Widget Lịch tuần 7 cột (`T2–CN`) 2 chế độ (`LIST_COLUMNS` / `SESSION_GRID`), 3 Theme màu, Lật tuần `< >` & Live Preview trên Web ([`widget-studio.js`](../../widget-studio.js), [`widget-studio.css`](../../widget-studio.css), [`index.html`](../../index.html), `android-app/.../widget/`, `android-app/.../res/`) → [and-phase-2-week-grid-widget.md](./and-phase-2-week-grid-widget.md)
- [x] **Phase 3**: Popup tương tác nổi trong suốt không mở App (`WidgetQuickActionActivity`: Xem / Tích / Sửa / Xóa / Thêm nhanh `+` / BTVN tiết trường / Tổng quan ngày) (`android-app/.../ui/`, `android-app/.../widget/`, `android-app/.../res/`) → [and-phase-3-widget-interactive-popups.md](./and-phase-3-widget-interactive-popups.md)
- [ ] **Phase 4**: App Android Native 4 Tab (`🏠 Hôm nay` · `📅 Lịch tuần` · `📚 StudyOS` · `⚙ Cài đặt`) & Thông báo mở thẳng trong App (`android-app/.../ui/`, `android-app/.../alarm/`, `android-app/.../res/`) → [and-phase-4-native-app-core-tabs.md](./and-phase-4-native-app-core-tabs.md)
- [ ] **Phase 5**: Đóng gói WebEngine Offline-First (`WebViewAssetLoader` + `NativeWebBridge` + Gradle `syncWebAssets`), Bridge Sync trên Web & CI Build Release APK ([`sync.js`](../../sync.js), [`widget-studio.js`](../../widget-studio.js), [`index.html`](../../index.html), `android-app/`, [`.github/workflows/build-android-apk.yml`](../../.github/workflows/build-android-apk.yml)) → [and-phase-5-embedded-webengine-bridge.md](./and-phase-5-embedded-webengine-bridge.md)
- [ ] **Phase 6**: Kiểm tra tổng toàn diện cả Web + Android (`node --check`, Node tests, JUnit + APK CI, Desktop `1280×800` & Mobile `360×800`, Offline→Online Read-Merge-Write) & Sửa triệt để lỗi phát sinh → [and-phase-6-full-qa-stabilization.md](./and-phase-6-full-qa-stabilization.md)

---

## Các quyết định thiết kế đã chốt cùng chủ dự án

1. **Mô hình App Hybrid All-in-One thay thế hoàn toàn trình duyệt trên điện thoại**:
   - Thao tác nhanh hằng ngày (**Widget, Popup nổi, Nhắc lịch, Hôm nay, Lịch tuần & TKB, Mục tiêu**) chạy 100% Native Kotlin để mở tức thì (< 150ms), mượt trên Oppo ColorOS.
   - Các module chuyên sâu (**Chuyên đề 4 tầng, Focus Studio, Biểu đồ, Nhật ký, Chi tiêu 4 ngăn, TKB TENS, AI Gemini**) đóng gói cục bộ trong APK qua `WebViewAssetLoader` (kèm `chart.umd.min.js` offline), giao tiếp với tầng Native qua `StudyOSNativeBridge` — không văng ra Chrome, giữ nguyên Google Auth đã ghép nối 1 lần.
2. **Widget Lịch tuần 7 cột (`T2–CN`) kiểu ảnh mẫu với 2 chế độ bố cục**:
   - Cho phép mỗi widget chọn riêng giữa **`LIST_COLUMNS`** (7 cột thẳng hàng trong 1 `ListView` chung cuộn dọc đồng bộ, pill màu xếp nối tiếp giống ảnh mẫu) hoặc **`SESSION_GRID`** (lưới 3 hàng `Sáng / Chiều / Tối` × 7 cột có đường kẻ ngang + dọc).
   - Header hiển thị `Tháng MM`, khoảng ngày tuần, nút `<` / `>` lật tuần trực tiếp trên widget, bấm tiêu đề về Tuần này, nút tròn `+` mở Popup Thêm nhanh và nút `↻` đồng bộ.
3. **Tương tác trực tiếp không cần mở full App**:
   - Lật tuần `<` / `>`, về Tuần này, bật/tắt chip lọc `Trường / TKB / Việc`, làm mới `↻` thực hiện ngay trên mặt Home Screen Widget qua `BroadcastReceiver` (0 mở cửa sổ).
   - Bấm vào 1 thẻ lịch / nút `+` / tiêu đề ngày / ô trống mở `WidgetQuickActionActivity` (cửa sổ nổi trong suốt `Theme.StudyOS.TranslucentDialog`, `excludeFromRecents="true"`, `taskAffinity=""`, chạm ra ngoài đóng ngay) để xem chi tiết, tích xong `✓`, sửa nhanh, xóa, quản lý BTVN tiết trường hoặc thêm lịch mới rồi cập nhật widget tức thì.
4. **TKB trường 12A2 thông minh & 3 Theme màu Widget**:
   - Tùy chọn **Gom tiết liên tiếp cùng môn** (VD: `Toán ×2`, `HĐTN ×2`; môn tùy chỉnh `kind: 'self_study'` giữ màu cyan riêng), kết hợp lọc 3 nguồn (`TKB trường / TKB cố định / Nhiệm vụ`).
   - 3 bảng màu Widget: **Dark Pastel StudyOS** (`dark_pastel`), **Xanh rêu tối kiểu ảnh mẫu** (`forest_dark`), và **Material You theo hình nền** (`material_you` trên Android 12+, tự fallback `dark_pastel` trên Android 8–11).

---

## Kiến trúc hệ sinh thái & Hợp đồng dữ liệu chung

```mermaid
flowchart TB
  subgraph CLOUD["Firebase Cloud (users/{uid}/studyos/)"]
    CAL["calendar\n(settings, fixedTkb, schoolSchedule,\nschoolDayTasks, tasks, goals)"]
    OTHER["exams · pomodoro · mastery · resources\nfinance_* · journal_* · hsg_*"]
    LEGACY["widget_snapshot · widget_actions\n(Tương thích ngược)"]
  end

  subgraph WEB["StudyOS Web (Desktop & Mobile Browser)"]
    SYNCJS["sync.js\nFirestore SDK + ?androidAuth=1 + Native Bridge"]
    WB["widget-bridge.js & widget-studio.js\nschoolDayTasks fix + Preview 7 cột 3 theme"]
  end

  subgraph ANDROID["App Android Hybrid All-in-One (android-app/)"]
    SYNCENG["CalendarSyncEngine + CalendarDocumentStore\nRead-Merge-Write · Offline Mutation Queue"]
    WIDGETS["WeekScheduleWidgetProvider (7 cột 2 mode 3 theme)\nTodayGoals · TodaySchedule · Dashboard"]
    POPUP["WidgetQuickActionActivity\n(Translucent Dialog, 0 mở full app)"]
    NATIVETABS["MainActivity (BottomNav 4 tab)\nTodayFragment · WeekCalendarFragment · SettingsFragment"]
    WEBFRAG["StudyOSWebFragment + NativeWebBridge\nWebViewAssetLoader + Offline Chart.js"]
    ALARM["StudyOSAlarmScheduler + ReminderAlarmReceiver\nMở thẳng MainActivity đúng tab"]
  end

  CLOUD <--> SYNCJS
  WB <--> SYNCJS
  CAL <-- "REST GET + Read-Merge-Write PATCH" --> SYNCENG
  LEGACY <-- "Fallback tương thích" --> SYNCENG
  OTHER <-- "REST GET/PATCH qua NativeWebBridge" --> WEBFRAG
  SYNCENG <--> WIDGETS
  SYNCENG <--> POPUP
  SYNCENG <--> NATIVETABS
  SYNCENG <--> WEBFRAG
  SYNCENG --> ALARM
  WIDGETS -- "Tap thẻ / + / ngày" --> POPUP
```

### Hợp đồng kỹ thuật & Schema mở rộng (Tương thích ngược 100%)

#### 1. Chuẩn hóa `schoolDayTasks` trong `state` & `widget_snapshot` (Phase 1)
- Trong `app.js`, mỗi ô BTVN/Kiểm tra của tiết trường được lưu theo khóa **`"${isoDate}_${periodId}"`** (VD: `"2026-12-16_s3"`):
  ```js
  schoolDayTasks: {
    "2026-12-16_s3": [
      { id: "st_abc123", tag: "BTVN", text: "Làm đề số 04 câu 1-5", done: false }
    ]
  }
  ```
- `widget-bridge.js` (`buildSchoolDayTasksWindow`) và `SnapshotModels.kt` (`SnapshotParser.parse`) phải đọc chính xác cả:
  1. Key chuẩn `"YYYY-MM-DD_periodId"` với mảng `{ id, tag, text, done }` (giữ `id`, `tag`, `text`, `done`, suy ra `period = periodId`).
  2. Định dạng legacy theo key `"YYYY-MM-DD"` (mảng hoặc object `{ periodId: text }`) để không làm vỡ bất kỳ test/dữ liệu cũ nào.
- Trên Android, `ScheduleTimelineItem` gom hiển thị các `SchoolDayTaskItem` khớp với các `periodId` trong tiết hoặc cụm tiết gộp (`groupedPeriodIds`).

#### 2. Giao thức Read-Merge-Write cho `users/{uid}/studyos/calendar` (Phase 1)
- Cấu trúc Firestore doc `calendar`:
  ```json
  {
    "settings": { "...": "Giữ nguyên 100% trường Web" },
    "fixedTkb": [ { "id": "...", "dayOfWeek": 1, "startMin": 420, "endMin": 510, "title": "...", "subject": "toan", "reminder": { "enabled": true, "leadMinutes": 15 } } ],
    "schoolSchedule": { "1_s3": { "name": "Toán", "kind": "main", "reminder": { "enabled": false } } },
    "schoolDayTasks": { "2026-12-16_s3": [ { "id": "...", "tag": "BTVN", "text": "...", "done": false } ] },
    "tasks": [ { "id": "...", "title": "...", "date": "2026-12-16", "startMin": 1140, "endMin": 1230, "subject": "hsg", "status": "todo", "notes": "...", "lessonLinks": [], "attachments": [], "masteryExamRef": null, "focusedSeconds": 0, "reminder": { "enabled": true, "leadMinutes": 15 } } ],
    "goals": { "2026-12-16": [ { "id": "...", "text": "...", "done": false, "link": null } ] },
    "updatedAt": 1765890600000,
    "clientId": "and_..."
  }
  ```
- **Hàng đợi `CalendarMutation` (11 loại thao tác)**:
  - `toggle_goal` (`isoDate`, `goalId`, `goalIndex`, `done`)
  - `add_goal` (`isoDate`, `goalId`, `text`)
  - `delete_goal` (`isoDate`, `goalId`)
  - `upsert_task` (`task` đầy đủ; khi sửa `task` cũ, **merge bảo toàn** `lessonLinks`, `attachments`, `masteryExamRef`, `focusedSeconds` trên bản remote)
  - `delete_task` (`taskId`)
  - `toggle_task_status` (`taskId`, `status`: `'todo' | 'done'`)
  - `upsert_fixed_tkb` (`item`)
  - `delete_fixed_tkb` (`fixedId`)
  - `add_school_day_task` (`slotKey`, `item: { id, tag, text, done }`)
  - `toggle_school_day_task` (`slotKey`, `itemId`, `done`)
  - `delete_school_day_task` (`slotKey`, `itemId`)
- **Luật Read-Merge-Write an toàn**:
  1. Đọc `GET .../calendar` mới nhất từ Firestore (nếu 404 mới fallback đọc `widget_snapshot`).
  2. Kiểm tra kích thước doc trước khi `PATCH` (`< 800 KB`; nếu lớn thì chỉ giữ các trường nguyên bản mà không thêm dữ liệu rác, tuyệt đối không làm mất `attachments` nhỏ).
  3. Áp từng `CalendarMutation` đang chờ (sắp theo `createdAt`), đặt `updatedAt = System.currentTimeMillis()`, `clientId = "and_..."`, gửi `PATCH` lên `calendar` và giữ nguyên `widget_actions` song song cho các mutation mục tiêu (`toggle_goal`) để tương thích ngược nếu thiết bị khác đang dùng cơ chế cũ.
  4. Lưu bản cache mới vào `CalendarDocumentStore`, tự dựng `WidgetSnapshot` cục bộ (bao gồm cả tuần trước/hiện tại/tuần sau và dải ngày từ `-14` đến `+35`), cập nhật toàn bộ Widgets & `StudyOSAlarmScheduler`.

#### 3. Mở rộng `WidgetConfig` cho Widget Lịch Tuần 7 Cột (Phase 2)
```kotlin
enum class WeekLayoutMode { LIST_COLUMNS, SESSION_GRID }
enum class WidgetThemeId { DARK_PASTEL, FOREST_DARK, MATERIAL_YOU }

data class WidgetConfig(
    val appWidgetId: Int,
    val showSchoolTkb: Boolean = true,
    val showFixedTkb: Boolean = true,
    val showTasks: Boolean = true,
    val dashboardModules: List<String> = listOf("countdown", "goals", "schedule", "journal"),
    val bgAlphaPercent: Int = 94,
    val configured: Boolean = false,
    val weekLayoutMode: WeekLayoutMode = WeekLayoutMode.LIST_COLUMNS,
    val themeId: WidgetThemeId = WidgetThemeId.DARK_PASTEL,
    val compactSchoolPeriods: Boolean = true,
    val showFilterChips: Boolean = true
)
```
- `weekOffset` (số nguyên `..., -1, 0, +1, ...`) lưu riêng theo `appWidgetId` trong `studyos_widget_configs` (nút `<`, `>`, và bấm tiêu đề đặt lại `0`).

#### 4. Deep-Link & Giao thức `StudyOSNativeBridge` (Phase 1, 3, 4, 5)
- **Web Android One-Tap Auth (`?androidAuth=1`)**:
  - Người dùng bấm `🔐 Đăng nhập Google 1 chạm` trong `SettingsFragment` → mở Chrome Custom Tabs tới `https://baobaby0612-bot.github.io/studyos-2027/?androidAuth=1`.
  - Khi đăng nhập Google xong (hoặc đã đăng nhập sẵn), `sync.js` hiện banner/nút lớn `📲 Quay lại App StudyOS Android` kèm tự động gọi `studyos://pair?payload=...` (có nút bấm thủ công phòng trình duyệt chặn redirect tự động).
- **Popup Widget (`WidgetQuickActionActivity`)**:
  - Extras: `extra_mode` (`ITEM_DETAIL` | `QUICK_ADD` | `DAY_OVERVIEW`), `extra_widget_id`, `extra_iso_date`, `extra_item_uid`, `extra_source` (`SCHOOL` | `FIXED` | `TASK`), `extra_period_ids` (danh sách `periodId` của cụm gom), `extra_target_id`.
- **WebView Bridge (`window.StudyOSNativeBridge`, Phase 5)**:
  - Đóng gói HTML/CSS/JS từ root repo vào `assets/web/` lúc build APK (không commit vào Git), tải qua `https://appassets.androidplatform.net/assets/web/index.html`.
  - Methods phía Kotlin (`@JavascriptInterface`):
    - `isInNativeApp(): Boolean`
    - `getAuthInfo(): String` — **chỉ trả `{ paired, uid, email, displayName }`, TUYỆT ĐỐI KHÔNG trả `refreshToken` sang JS**
    - `pullAllDocs(callbackId: String)` — Kotlin đọc Firestore docs (`calendar`, `exams`, `pomodoro`, `mastery`, `resources`, `finance_*`, `journal*`, `hsg_*`) rồi gọi lại `window.__onStudyOSNativeDocs(callbackId, jsonPayload)`
    - `pushDoc(section: String, jsonBody: String, callbackId: String)` — Kotlin `PATCH` doc qua `FirebaseRestClient`, riêng `section === "calendar"` sẽ cập nhật luôn `CalendarDocumentStore`, `WidgetUpdater` và `StudyOSAlarmScheduler`
    - `pushChunkedList(baseName: String, itemsJson: String, callbackId: String)` — hỗ trợ chia mảnh `<= 700 KB` cho `finance_*` và `journal`
    - `notifyCalendarChanged()` — báo Kotlin làm mới Native Tabs, Widgets và Alarms ngay lập tức
    - `openNativeTab(tabName: String)` (`"today"` | `"calendar"` | `"settings"`)
    - `openPinWidget(widgetType: String)`
    - `openExternalUrl(url: String)` (mở link khóa học/YouTube/Facebook qua Chrome Custom Tabs)

---

## Quy ước bất biến xuyên suốt 6 Phase

1. **Tương thích ngược 100%**: Không đổi `STORAGE_KEY = 'studyos_2027_v1'`, giữ nguyên cấu trúc `state` và các document Firestore cũ của Web và `hsg_toan_tphcm`.
2. **An toàn Read-Merge-Write**: App Android khi ghi `calendar` tuyệt đối không được xóa mất `settings`, `attachments`, `lessonLinks`, `masteryExamRef`, `focusedSeconds` hay trường mới từ Web; nếu có xung đột theo ID thì giữ bản có `updatedAt` mới hơn hoặc áp mutation cụ thể theo trường.
3. **Bảo mật `refreshToken` & Git**: `refreshToken` chỉ nằm trong `EncryptedSharedPreferences` (`SecureTokenStore`) của Kotlin, không bao giờ gửi vào `WebView` (`StudyOSNativeBridge`), `localStorage`, `.json` hay Firestore. Thư mục copy asset `android-app/app/src/main/assets/web/` phải nằm trong [`android-app/.gitignore`](../../android-app/.gitignore).
4. **Hiệu năng Widget & Android**: Widget 7 cột dùng 1 `ListView` duy nhất (cho `LIST_COLUMNS`) hoặc bố cục cố định 3 hàng buổi (cho `SESSION_GRID`), tuyệt đối không nhồi 7 `ListView` song song làm chậm launcher Oppo ColorOS.
5. **Cache-busting & Mobile `360px`**: Mọi file Web `.css`/`.js` được chỉnh sửa phải tăng `?v=...` trong [`index.html`](../../index.html), pass `node --check`, 0 lỗi Console và 0 tràn ngang trên `360×800`.

---

## Quy trình chuẩn khi chạy 1 Phase ở phiên chat mới

Mỗi lần mở phiên chat mới để thực hiện **Phase N**, AI phải làm đúng 6 bước:
1. Đọc [`AGENTS.md`](../../AGENTS.md) → [`docs/plans/megaplan-android-app-week-widget.md`](./megaplan-android-app-week-widget.md) → file `docs/plans/and-phase-N-*.md` tương ứng.
2. Chỉ triển khai trọn vẹn đúng phạm vi **Phase N** (không làm lan sang Phase N+1).
3. Kiểm thử đầy đủ cả phía Web (`node --check`, Node tests, HTTP server Desktop `1280×800` & Mobile `360×800` nếu có sửa Web) lẫn phía Android (`./gradlew testDebugUnitTest assembleDebug` ngay trong VM vì VM có sẵn OpenJDK 21 + Android SDK `/opt/android-sdk`, và theo dõi GitHub Actions nếu chỉnh workflow/build APK).
4. Tăng `?v=...` trong [`index.html`](../../index.html) cho mọi file CSS/JS vừa sửa.
5. Cập nhật [`AGENTS.md`](../../AGENTS.md) (file/module mới, trạng thái mới) và đánh dấu `- [x]` cho Phase N trong file này.
6. Tự động thực hiện trọn gói `git add` → `git commit` → `git push origin main`, rồi **in ra nguyên văn khung Prompt của Phase N+1** ở cuối câu trả lời (hoặc tổng kết toàn đợt khi hoàn tất Phase 6).
