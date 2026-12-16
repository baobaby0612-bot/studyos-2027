# Phase 5: App Android Kotlin (`android-app/`), 4 Home Screen Widgets Đa Kích Thước, Thông báo Native & GitHub Actions Build `.apk`

- **Phạm vi**: Xây dựng ứng dụng Android Kotlin gọn nhẹ trong thư mục cô lập [`android-app/`](../../android-app/) (không ảnh hưởng GitHub Pages root) và workflow GitHub Actions [`.github/workflows/build-android-apk.yml`](../../.github/workflows/build-android-apk.yml) tự động test, build & phát hành `StudyOS-2027.apk` lên GitHub Release `android-latest`. App gồm: ghép nối 1 chạm `studyos://pair`, đồng bộ nền Firestore REST (`WorkManager`), 4 loại **Home Screen Widget** kéo giãn đa kích thước (`Mục tiêu ngày tích ✓ được`, `Lịch trình hôm nay`, `Thời khóa biểu Tuần T2–CN`, `Widget Tổng hợp tùy biến`), cấu hình riêng từng widget, **Thông báo Native `AlarmManager`** (nhắc lịch học + nhắc viết Nhật ký `22:00` chuẩn giờ, tự bỏ qua nếu đã viết), và mở StudyOS Web đầy đủ qua Chrome Custom Tabs.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành **Phase 1**, **Phase 2**, **Phase 3** và **Phase 4**.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 5 của lộ trình Mục tiêu ngày thông minh · Nhật ký cuối ngày · Widget & App Android StudyOS 2027 theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-journal-goals-widgets.md và docs/plans/jgw-phase-5-android-app-widgets-ci.md.
2. Triển khai trọn vẹn Phase 5 trong thư mục cô lập android-app/ và .github/workflows/build-android-apk.yml:
   - Khởi tạo project Gradle KTS + Kotlin (android-app/settings.gradle.kts, build.gradle.kts, gradle.properties, gradle wrapper gradlew + gradle/wrapper/*, app/build.gradle.kts với minSdk 26, targetSdk 34, Material3 Dark, WorkManager, Security-Crypto EncryptedSharedPreferences, Browser CustomTabs, JUnit).
   - Tầng Data & Sync (data/): SecureTokenStore (EncryptedSharedPreferences lưu uid/email/refreshToken/apiKey/projectId), FirebaseRestClient (đổi refreshToken qua securetoken.googleapis.com kèm Referer https://baobaby0612-bot.github.io/, đọc GET widget_snapshot & ghi PATCH widget_actions qua Firestore REST API, chuyển đổi Firestore typed fields <-> JSON chuẩn), SnapshotModels & SnapshotRepository (cache offline + optimistic goal toggle + queue pending actions), WidgetSyncWorker (Periodic 15p + OneTime trigger cập nhật cả 4 widget & Alarm).
   - 4 Home Screen Widgets (widget/ + res/xml/*_widget_info.xml + res/layout/*) đều hỗ trợ resizeMode="horizontal|vertical" (cỡ Nhỏ 2×2 / Vừa 4×2 / Lớn 4×4–4×5), Dark Pastel, và có WidgetConfigActivity riêng từng widget:
     1) TodayGoalsWidgetProvider (+ TodayGoalsRemoteViewsService + WidgetActionReceiver): tích ✓ mục tiêu ngày trực tiếp trên màn hình chính -> optimistic UI + đẩy widget_actions + kích WorkManager; nút ↻ và +.
     2) TodayScheduleWidgetProvider (+ RemoteViewsService): lọc riêng Tiết trường / TKB cố định / Việc riêng, nổi bật khung giờ hiện tại/sắp tới, chạm mở ?tab=calendar&view=day.
     3) WeekScheduleWidgetProvider (+ RemoteViewsService): hiển thị Thời khóa biểu tuần T2–CN theo ngày, chạm từng ngày mở ?tab=calendar&view=day&date=YYYY-MM-DD.
     4) DashboardWidgetProvider: Widget Tổng hợp tùy biến (bật/tắt 4 khối Đếm ngược / Mục tiêu ngày tích ✓ được / Lịch hôm nay / Trạng thái Nhật ký), tự thích ứng bố cục theo kích thước trong onAppWidgetOptionsChanged.
   - Hệ thống Thông báo Native (alarm/): StudyOSAlarmScheduler, ReminderAlarmReceiver, BootCompletedReceiver tạo 2 Notification Channel (Lịch học & Nhật ký cuối ngày), lên lịch AlarmManager chính xác cho lịch hôm nay + ngày mai và mốc nhắc Nhật ký (mặc định 22:00, tự bỏ qua nếu ngày đó nằm trong writtenDates); chạm thông báo mở StudyOS qua Chrome Custom Tabs đúng deep-link.
   - UI App Android (ui/MainActivity.kt, ui/WidgetConfigActivity.kt): nhận deep-link studyos://pair?payload=... + nút dán mã thủ công, nút mở StudyOS 2027 (Custom Tabs), nút ghim nhanh 4 widget (requestPinAppWidget), kiểm tra quyền Thông báo / Exact Alarm / Battery Optimization (hướng dẫn Oppo ColorOS) + nút Test thông báo.
   - Unit tests Kotlin (SnapshotParserTest, FirestoreValueConverterTest, ScheduleTimelineBuilderTest) và workflow .github/workflows/build-android-apk.yml (chạy unit test, build & ký APK StudyOS-2027.apk, upload artifact + phát hành GitHub Release tag android-latest).
3. Kiểm thử đầy đủ: chạy test Gradle cục bộ nếu có Android SDK trong VM (nếu không có thì commit + push xong chạy gh workflow run / gh run watch theo dõi GitHub Actions build StudyOS-2027.apk xanh 100% và kiểm tra Release android-latest có file StudyOS-2027.apk; nếu workflow lỗi Gradle/Kotlin thì sửa và push lại cho tới khi xanh).
4. Cập nhật AGENTS.md (bổ sung android-app/ và .github/workflows/build-android-apk.yml) và đánh dấu [x] Phase 5 trong docs/plans/megaplan-journal-goals-widgets.md.
5. Đảm bảo git commit và git push origin main sạch sẽ, rồi in nguyên văn Prompt mở phiên của Phase 6 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. **Project Android Gradle sạch, build tự động qua GitHub Actions**:
   - Thư mục `android-app/` nằm cô lập hoàn toàn, không làm vỡ GitHub Pages static web.
   - Workflow `.github/workflows/build-android-apk.yml` chạy `./gradlew testDebugUnitTest assembleRelease` (hoặc ký keystore ổn định để cập nhật đè không cần gỡ app), tạo file **`StudyOS-2027.apk`** và phát hành lên GitHub Release **`android-latest`**.
2. **4 Loại Widget màn hình chính đa kích thước hoạt động thật**:
   - Cả 4 widget đều cho phép kéo giãn ngang/dọc trên màn hình chính Android (nhỏ `2×2`, vừa `4×2`, lớn `4×4`–`4×5`) và có màn hình cấu hình riêng cho từng widget (`WidgetConfigActivity`) hoặc chỉnh lại bất cứ lúc nào.
   - Widget `Mục tiêu ngày` và khối Mục tiêu trong `Widget Tổng hợp` cho phép **tích `✓` trực tiếp ngoài màn hình chính**, phản hồi ngay lập tức rồi đồng bộ hai chiều về StudyOS Web qua Firestore `widget_actions`.
3. **Thông báo Native đúng giờ (không phụ thuộc trình duyệt đang mở)**:
   - Dùng `AlarmManager` (`setExactAndAllowWhileIdle` nếu được cấp quyền, fallback `setAndAllowWhileIdle`) + `BootCompletedReceiver` lên lịch nhắc lịch học và mốc nhắc viết Nhật ký (`22:00`, tự bỏ qua nếu hôm đó đã nằm trong `writtenDates`).
4. **Kết nối 1 chạm an toàn, không cần Firebase Console SHA-1**:
   - Người dùng cài `.apk`, mở StudyOS Web → `📱 Widget Android` → bấm `🔗 Kết nối 1 chạm với App Android` (`studyos://pair?payload=...`), app giải mã và lưu thông tin trong `EncryptedSharedPreferences`.

---

## Đặc tả kỹ thuật chi tiết

### 1. `[NEW] android-app/` — Cấu trúc Project Kotlin
- `settings.gradle.kts`, `build.gradle.kts`, `gradle.properties`, `gradlew`, `gradle/wrapper/gradle-wrapper.properties` (Gradle `8.7`, AGP `8.5.2`, Kotlin `1.9.24`), `gradle/wrapper/gradle-wrapper.jar` (hoặc tạo/download chuẩn wrapper trong bước khởi tạo hoặc dùng `gradle/actions/setup-gradle` trong CI kết hợp wrapper chuẩn).
- `app/build.gradle.kts`:
  - `namespace = "com.studyos2027.app"`, `applicationId = "com.studyos2027.app"`, `minSdk = 26`, `targetSdk = 34`.
  - Dependencies: `androidx.core:core-ktx`, `androidx.appcompat:appcompat`, `com.google.android.material:material`, `androidx.work:work-runtime-ktx`, `androidx.security:security-crypto`, `androidx.browser:browser`, `org.jetbrains.kotlinx:kotlinx-coroutines-android`, `junit:junit` (`testImplementation`).
  - `signingConfigs`: đọc từ env `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASS`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASS` (trong GitHub Actions: ưu tiên GitHub Secrets; nếu chưa đặt thì dùng keystore nội bộ deterministic hoặc debug-signed release có thể cài đặt trực tiếp trên Android mà không bị chặn!).
- `app/src/main/AndroidManifest.xml`:
  - Permissions: `INTERNET`, `ACCESS_NETWORK_STATE`, `POST_NOTIFICATIONS`, `RECEIVE_BOOT_COMPLETED`, `SCHEDULE_EXACT_ALARM` (kèm kiểm tra `canScheduleExactAlarms()` trên Android 12+), `WAKE_LOCK`.
  - `MainActivity` với `<intent-filter>` nhận scheme `studyos`, host `pair`.
  - `WidgetConfigActivity` với action `android.appwidget.action.APPWIDGET_CONFIGURE`.
  - 4 `<receiver>` AppWidgetProvider + `<service>` RemoteViewsService tương ứng (`BIND_REMOTEVIEWS`) + `WidgetActionReceiver` + `ReminderAlarmReceiver` + `BootCompletedReceiver`.

### 2. Tầng Dữ liệu & Đồng bộ (`data/`)
- **`SecureTokenStore.kt`**:
  - Lưu trong `EncryptedSharedPreferences` (`MasterKey` AES256-GCM): `uid`, `email`, `refreshToken`, `apiKey`, `projectId`, `idToken`, `idTokenExpiresAt`.
  - Hàm `parsePairingPayload(rawUriOrBase64)`: hỗ trợ cả URL `studyos://pair?payload=...` lẫn chuỗi base64url hoặc JSON thô dán tay.
- **`FirestoreValueConverter.kt`**:
  - Bộ chuyển đổi thuần Kotlin (không cần SDK Firebase nặng, dễ viết unit test JUnit 100%):
    - `fromFirestoreDocument(jsonObject)` → `JSONObject` chuẩn (xử lý đủ `stringValue`, `integerValue`, `doubleValue`, `booleanValue`, `nullValue`, `arrayValue`, `mapValue`).
    - `toFirestoreFields(jsonObject)` → `JSONObject` chuẩn Firestore REST format (`fields: { ... }`) để ghi `widget_actions`.
- **`FirebaseRestClient.kt`**:
  - `refreshIdToken()`: `POST https://securetoken.googleapis.com/v1/token?key={apiKey}` với `grant_type=refresh_token&refresh_token=...` và header `Referer: https://baobaby0612-bot.github.io/`, `X-Client-Version: StudyOS-Android/1.0`.
  - `fetchWidgetSnapshot()`: `GET https://firestore.googleapis.com/v1/projects/{projectId}/databases/(default)/documents/users/{uid}/studyos/widget_snapshot` với `Authorization: Bearer {idToken}`.
  - `pushWidgetActions(actionsJson)`: `PATCH https://firestore.googleapis.com/v1/projects/{projectId}/databases/(default)/documents/users/{uid}/studyos/widget_actions` với `Authorization: Bearer {idToken}`.
- **`SnapshotModels.kt` & `SnapshotRepository.kt`**:
  - Lưu bản snapshot mới nhất vào `SharedPreferences` riêng (`studyos_widget_cache`), lưu hàng đợi `pending_widget_actions` để phòng offline.
  - Hàm `toggleGoalOptimistic(isoDate, goalId, goalIndex)`: đảo `done` ngay trong snapshot cache, thêm action `{ id: "wa_${ts}_${rand}", type: "toggle_goal", isoDate, goalId, goalIndex, done, createdAt }` vào `pending_widget_actions`.
  - Hàm `buildScheduleItemsForDate(snapshot, isoDate, filter)` gom đầy đủ **Việc riêng (`tasks`) + TKB cố định (`fixedTkb`) + Tiết trường (`schoolSchedule` + `schoolDayTasks`)** theo đúng quy tắc của StudyOS Web, sắp xếp theo `startMin`.
  - Hàm `buildWeekScheduleItems(snapshot, anchorIso, filter)` gom TKB theo 7 ngày từ T2–CN trong tuần.
- **`WidgetSyncWorker.kt`**:
  - Đẩy hết `pending_widget_actions` trước → kéo `widget_snapshot` mới nhất (tránh ghi đè optimistic action chưa kịp xuất hiện trên cloud bằng kiểm tra `generatedAt` / `pending_widget_actions`) → cập nhật toàn bộ 4 AppWidgetProvider → gọi `StudyOSAlarmScheduler.rescheduleAll()`.

### 3. 4 Home Screen Widgets (`widget/` + `res/`)
Thiết kế Dark Pastel đồng bộ tuyệt đối (`#16171d` nền bo tròn `20dp`, `#1c1d24` thẻ con, `#9f85f7` accent tím pastel, màu môn `#8ab4f8 / #fdd663 / #81c995 / #f28b82`, hỗ trợ thanh chỉnh độ trong suốt nền `80%–100%`):
1. **`TodayGoalsWidgetProvider` (`minWidth=110dp, minHeight=110dp, resizeMode="horizontal|vertical"`)**:
   - Header: `🎯 Mục tiêu hôm nay (done/total)` + nút `↻` + nút `+`.
   - `ListView` qua `TodayGoalsRemoteViewsService`: tối đa 8 mục tiêu, mỗi dòng có ô `✓/○` (PendingIntent gửi broadcast `ACTION_TOGGLE_GOAL`), tên mục tiêu, chip môn/chuyên đề nếu có. Chạm phần chữ mở StudyOS `?tab=today`.
2. **`TodayScheduleWidgetProvider` (`minWidth=110dp, minHeight=110dp, resizeMode="horizontal|vertical"`)**:
   - Header: `📅 Lịch hôm nay (dd/MM)` + badge số khung giờ + nút `↻`.
   - `ListView` qua `TodayScheduleRemoteViewsService`: lọc theo config từng widget (`showTasks`, `showFixedTkb`, `showSchoolTkb`), đánh dấu khung giờ **Đang diễn ra** (viền tím sáng) hoặc **Sắp tới**, chạm mở `?tab=calendar&view=day`.
3. **`WeekScheduleWidgetProvider` (`minWidth=250dp, minHeight=110dp, resizeMode="horizontal|vertical"`)**:
   - Header: `🗓 Thời khóa biểu tuần` + nút `↻`.
   - `ListView` theo ngày T2–CN (mỗi dòng là 1 ngày: badge `Hôm nay` + danh sách rút gọn môn/giờ hoặc số tiết + lịch học trong ngày; ở cỡ lớn hiển thị chi tiết từng khung giờ dưới mỗi ngày), chạm từng ngày mở `?tab=calendar&view=day&date=YYYY-MM-DD`.
4. **`DashboardWidgetProvider` (`minWidth=110dp, minHeight=110dp, resizeMode="horizontal|vertical"`)**:
   - **Widget Tổng hợp tùy biến**: dùng `AppWidgetManager.getAppWidgetOptions(id)` (`OPTION_APPWIDGET_MIN_WIDTH`, `OPTION_APPWIDGET_MIN_HEIGHT`) để tự động chuyển bố cục `2×2` (gọn 2 khối ưu tiên) / `4×2` (2 cột ngang) / `4×4` (đầy đủ 4 khối).
   - Người dùng tùy chọn bật/tắt 4 khối trong `WidgetConfigActivity`:
     - `Đếm ngược` (`HSG còn X ngày · TN còn Y ngày`)
     - `Mục tiêu ngày` (tích `✓` trực tiếp từng mục ngay trên widget!)
     - `Lịch sắp tới` (2–4 khung giờ tiếp theo hôm nay)
     - `Nhật ký cuối ngày` (`📔 Đã viết ✓` hoặc `Nhắc viết 22:00` → chạm mở thẳng `?tab=journal&date=TODAY`).

### 4. Hệ thống Thông báo Native (`alarm/`)
- **`StudyOSAlarmScheduler.kt`**:
  - Từ snapshot cache, lên lịch cho hôm nay và ngày mai:
    - Các mục `task`, `fixed`, `school` có `reminder` đang bật (tôn trọng `reminders` settings và override từng mục).
    - Mốc nhắc **`Nhật ký cuối ngày`** theo `journal.reminderTime` (mặc định `22:00`), **tự động bỏ qua nếu `writtenDates` đã chứa ngày đó**.
  - Lưu danh sách các `requestCode` đang đặt để dọn sạch/lên lịch lại gọn khi snapshot mới về hoặc khi máy khởi động lại (`BootCompletedReceiver`).
- **`ReminderAlarmReceiver.kt`**:
  - Bắn thông báo hệ thống có nút hành động: với Lịch học (`Mở Lịch`, `Vào Focus`), với Nhật ký (`Viết ngay` → mở Chrome Custom Tab `?tab=journal&date=...`).

### 5. Workflow GitHub Actions (`.github/workflows/build-android-apk.yml`)
- Triggers: `push` trên `main` (paths: `android-app/**`, `.github/workflows/build-android-apk.yml`) + `workflow_dispatch`.
- Steps:
  1. `actions/checkout@v4`
  2. `actions/setup-java@v4` (`temurin`, Java `17`)
  3. `gradle/actions/setup-gradle@v4`
  4. Chạy unit test: `./gradlew testDebugUnitTest` (trong `working-directory: android-app`)
  5. Build APK: `./gradlew assembleRelease` (hoặc ký keystore từ secrets / fallback keystore nội bộ được tạo ở build step nếu chưa cấu hình secret để luôn xuất được APK cài trực tiếp ngay).
  6. Đổi tên thành `StudyOS-2027.apk`, upload artifact (`StudyOS-2027-APK`), và cập nhật GitHub Release tag `android-latest` qua `softprops/action-gh-release@v2` (hoặc `gh release upload --clobber`).

---

## Kế hoạch kiểm thử (Verification)

1. **Unit Tests Kotlin**:
   - Kiểm tra `FirestoreValueConverterTest` (giải mã Firestore nested maps/arrays/types + đóng gói `widget_actions`).
   - Kiểm tra `SnapshotParserTest` (parse snapshot JSON, xử lý thiếu field an toàn, optimistic goal toggle).
   - Kiểm tra `ScheduleTimelineBuilderTest` (gộp TKB trường + cố định + tasks theo giờ, skip nhắc Nhật ký nếu đã có trong `writtenDates`).
2. **Build & CI Verification**:
   - Chạy `./gradlew testDebugUnitTest assembleRelease` nếu môi trường VM có Android SDK; hoặc ngay sau khi push lên `main`, chạy `gh workflow run build-android-apk.yml` / `gh run watch` xác nhận CI build xanh 100% và kiểm tra `gh release view android-latest` có tệp `StudyOS-2027.apk`.
   - Nếu CI báo bất kỳ lỗi biên dịch Kotlin, XML, ProGuard/R8 hay Gradle nào, phải sửa dứt điểm và chạy lại cho đến khi build xanh hoàn toàn.

---

## Quy trình hoàn tất Phase 5
1. Đảm bảo sạch file tạm (`git status`).
2. Cập nhật [`AGENTS.md`](../../AGENTS.md) (bổ sung `android-app/`, `.github/workflows/build-android-apk.yml`, hướng dẫn build APK CI) và đánh dấu `- [x]` cho **Phase 5** trong [`docs/plans/megaplan-journal-goals-widgets.md`](./megaplan-journal-goals-widgets.md).
3. Tự động `git add`, `git commit` với thông điệp rõ nghĩa và `git push origin main`.
4. Xác nhận GitHub Actions `build-android-apk.yml` thành công và có Release `android-latest/StudyOS-2027.apk`, rồi in lại nguyên văn khung **Prompt mở phiên của Phase 6** (copy từ [`jgw-phase-6-full-qa-stabilization.md`](./jgw-phase-6-full-qa-stabilization.md)) ở cuối câu trả lời.
