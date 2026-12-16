# Phase 1: Đồng bộ Firestore `calendar` Trực tiếp (Read-Merge-Write), Sửa Bug `schoolDayTasks`, Đăng nhập `?androidAuth=1` & Gom Tiết Trường

- **Phạm vi**: Nâng cấp tầng dữ liệu & đồng bộ 2 chiều giữa StudyOS Web và App Android: sửa lỗi đọc/ghi `schoolDayTasks` (`"${isoDate}_${periodId}"`), bổ sung luồng đăng nhập Google 1 chạm trực tiếp trên điện thoại (`?androidAuth=1`), mở rộng `FirebaseRestClient` đọc/ghi tổng quát mọi section Firestore, xây dựng `CalendarDocumentStore` + `CalendarMutation` + `CalendarSyncEngine` (cơ chế Read-Merge-Write trực tiếp lên `users/{uid}/studyos/calendar` bảo toàn 100% các trường Web), đồng thời bổ sung thuật toán gom tiết trường liên tiếp (`Toán ×2`) và phân buổi `Sáng / Chiều / Tối`.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn tất bộ nền tảng `megaplan-journal-goals-widgets.md` (Phase 1–6).

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 1 của lộ trình App Android Hybrid All-in-One & Widget Lịch Tuần 7 Cột theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-android-app-week-widget.md và docs/plans/and-phase-1-direct-firestore-sync.md.
2. Triển khai trọn vẹn Phase 1 trên cả Web lẫn Android (không làm lan sang Phase 2):
   - Sửa bug schema schoolDayTasks trong widget-bridge.js (buildSchoolDayTasksWindow đọc đúng key "${isoDate}_${periodId}" của app.js, vẫn tương thích ngược key legacy isoDate; mở rộng applyIncomingWidgetActions hỗ trợ upsert_task, delete_task, toggle_task_status, add/toggle/delete_school_day_task) và cập nhật scripts/test-widget-bridge.mjs.
   - Bổ sung luồng đăng nhập Google 1 chạm cho điện thoại (?androidAuth=1) trong sync.js và widget-studio.js (tự đẩy pairing payload studyos://pair?payload=... + banner/nút fallback, giữ nguyên nguyên tắc không lưu refreshToken xuống storage), tăng ?v=... tương ứng trong index.html.
   - Mở rộng FirebaseRestClient.kt (fetchDoc(section), patchDoc(section, json), push/fetch dùng chung + xử lý retry 401 token refresh).
   - Tạo CalendarMutation.kt, CalendarDocumentStore.kt và CalendarSyncEngine.kt trong android-app/.../data/: đọc trực tiếp Firestore calendar, áp hàng đợi mutation cục bộ theo cơ chế Read-Merge-Write bảo toàn 100% trường của Web (settings, attachments, lessonLinks, masteryExamRef, focusedSeconds...), tự dựng WidgetSnapshot cục bộ nhiều tuần, giữ tương thích ngược fallback widget_snapshot/widget_actions, tích hợp vào SnapshotRepository.kt & WidgetSyncWorker.kt.
   - Cập nhật SnapshotModels.kt: hỗ trợ parse schoolDayTasks key "${isoDate}_${periodId}", bổ sung groupedPeriodIds + compactConsecutiveSchoolPeriods() (VD: "Toán ×2", giữ riêng môn self_study) và phân loại ScheduleSession (MORNING < 12:00, AFTERNOON 12:00–17:30, EVENING >= 17:30).
   - Viết unit test Kotlin: CalendarSyncEngineTest.kt và SchoolPeriodCompactorTest.kt (đồng thời cập nhật SnapshotParserTest.kt nếu cần).
3. Kiểm thử đầy đủ:
   - Chạy node --check cho widget-bridge.js, sync.js, widget-studio.js và chạy node scripts/test-widget-bridge.mjs (cùng các Node test hiện có).
   - Chạy HTTP server cục bộ kiểm tra Web trên Desktop 1280×800 & Mobile 360×800 (gồm ?androidAuth=1, 0 lỗi Console, 0 tràn ngang).
   - Chạy trong android-app/: ./gradlew testDebugUnitTest assembleDebug --no-daemon đảm bảo unit test và build Debug APK xanh 100%.
4. Cập nhật AGENTS.md (bổ sung file mới và ghi chú đồng bộ Read-Merge-Write), đánh dấu [x] Phase 1 trong docs/plans/megaplan-android-app-week-widget.md.
5. Tự động git commit và git push origin main sạch sẽ, rồi in nguyên văn Prompt mở phiên của Phase 2 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. **Khớp 100% schema `schoolDayTasks` giữa Web và Android**:
   - `widget-bridge.js` đọc được toàn bộ ghi chú BTVN/Kiểm tra theo format chuẩn `"YYYY-MM-DD_s3": [{ id, tag, text, done }]` của `app.js` mà không bỏ sót, đồng thời vẫn đọc được format legacy `isoDate` trong các test cũ.
   - `SnapshotParser` trong Android phân giải đúng cả hai định dạng và gắn được `dayNote` / danh sách `SchoolDayTaskItem` theo từng `periodId` (kể cả khi nhiều tiết liên tiếp được gộp).
2. **Đồng bộ Firestore `calendar` trực tiếp 2 chiều (Read-Merge-Write)**:
   - Mọi thao tác từ Android (`toggle_goal`, `add_goal`, `delete_goal`, `upsert_task`, `delete_task`, `toggle_task_status`, `upsert_fixed_tkb`, `delete_fixed_tkb`, `add/toggle/delete_school_day_task`) đều có thể thực thi optimistic ngay lập tức trên cache cục bộ và đẩy lên `users/{uid}/studyos/calendar` qua cơ chế tải bản mới nhất → trộn an toàn → ghi đè `PATCH`.
   - Tuyệt đối không làm mất `settings`, `lessonLinks`, `attachments` (kể cả `dataUrl`), `masteryExamRef`, `focusedSeconds` trên các task do Web tạo ra.
3. **Đăng nhập Google 1 chạm từ điện thoại (`?androidAuth=1`)**:
   - Người dùng bấm nút trong App Android → mở Chrome Custom Tabs → đăng nhập Google 1 lần → quay lại App Android qua `studyos://pair?payload=...` mà không cần mở PC copy mã.
4. **Nền tảng logic Gom tiết & Phân buổi sẵn sàng cho Widget Lịch tuần**:
   - `compactConsecutiveSchoolPeriods()` gom các tiết liền nhau cùng môn & cùng buổi (`cc`, `s1..s5`, `c1..c4`) thành 1 item có nhãn `Tên môn ×N` và lưu `groupedPeriodIds`.

---

## Đặc tả kỹ thuật chi tiết

### 1. `[MODIFY]` [`widget-bridge.js`](../../widget-bridge.js) & [`scripts/test-widget-bridge.mjs`](../../scripts/test-widget-bridge.mjs)
- **Sửa `buildSchoolDayTasksWindow(st, todayISO)`**:
  - Tính dải ngày `[-1, +5]` (hoặc `minISO..maxISO`).
  - Duyệt từng `[key, dayVal]` của `st.schoolDayTasks`:
    - Nếu `key` khớp `/^(\d{4}-\d{2}-\d{2})_([a-z0-9]+)$/i` (định dạng chuẩn của `app.js` ở dòng 5937): lấy `iso = match[1]`, `periodId = match[2]`, chỉ giữ nếu `iso` nằm trong cửa sổ ngày, chuẩn hóa từng phần tử `{ id, tag, text: trimText(x.text || x.title, 100), done: Boolean(x.done), period: periodId }`, lưu vào `out[key]` (hoặc gom chuẩn hóa dạng `out[iso]` kèm `period: periodId` — ưu tiên xuất theo `out[key]` chuẩn `"YYYY-MM-DD_periodId"` và kiểm tra lại test cũ: nếu `test-widget-bridge.mjs` đang test cả key `isoDate`, hỗ trợ xuất key `"YYYY-MM-DD_periodId"` cho bản mới và giữ gọn `< 100 KB`).
    - Nếu `key` khớp `/^\d{4}-\d{2}-\d{2}$/` (format legacy): xử lý tương thích ngược y như cũ.
- **Mở rộng `applyIncomingWidgetActions(actionsDoc, opts)`**:
  - Bên cạnh `toggle_goal`, hỗ trợ thêm:
    - `toggle_task_status`: cập nhật `status` của item trong `st.tasks` theo `taskId`.
    - `upsert_task`: thêm hoặc cập nhật trường cơ bản (`title`, `date`, `startMin`, `endMin`, `subject`, `status`, `notes`, `reminder`) mà vẫn giữ nguyên `attachments`, `lessonLinks`, `masteryExamRef`, `focusedSeconds` nếu task đã tồn tại.
    - `delete_task`: xóa khỏi `st.tasks` theo `taskId`.
    - `add_school_day_task` / `toggle_school_day_task` / `delete_school_day_task`: thao tác trên `st.schoolDayTasks["${isoDate}_${periodId}"]`.
  - Luôn giữ guard `appliedWidgetActionIds` (tối đa 100 ID gần nhất) để bảo đảm idempotency.

### 2. `[MODIFY]` [`sync.js`](../../sync.js), [`widget-studio.js`](../../widget-studio.js) & [`index.html`](../../index.html)
- **Hỗ trợ `?androidAuth=1` trong `sync.js`**:
  - Kiểm tra `new URLSearchParams(window.location.search).get('androidAuth') === '1'` khi khởi chạy `initSyncModule()`.
  - Hiển thị thẻ nổi hướng dẫn gọn trên màn hình (`#android-auth-banner`):
    - Nếu chưa đăng nhập: nút to `🔐 Đăng nhập Google để ghép nối App Android`.
    - Ngay khi `onAuthStateChanged` có `user`: tự tạo pairing URI `studyos://pair?payload=${encodeURIComponent(payload)}` (chỉ từ RAM, không lưu `refreshToken` vào storage), tự thử điều hướng 1 lần và hiển thị nút to `📲 Quay lại App StudyOS Android` + nút `📋 Sao chép mã dự phòng`.
- **Tăng `?v=N`** cho `widget-bridge.js`, `widget-studio.js`, `sync.js` trong `index.html`.

### 3. `[MODIFY]` `android-app/.../data/FirebaseRestClient.kt`
- Giữ nguyên `refreshIdToken`, `fetchWidgetSnapshot`, `pushWidgetActions`.
- Bổ sung API tổng quát làm việc với mọi section trong `users/{uid}/studyos/{section}`:
  - `data class DocFetchResult`: `Success(data: JSONObject, updateTime: String)`, `NotFound`, `Error(message: String, code: Int)`.
  - `data class DocPushResult`: `Success`, `Error(message: String, code: Int)`.
  - `fun fetchDoc(section: String): DocFetchResult` (hỗ trợ tự retry 1 lần khi HTTP 401 bằng `forceRefresh = true`, gửi kèm `Referer: https://baobaby0612-bot.github.io/`).
  - `fun patchDoc(section: String, payload: JSONObject): DocPushResult` (mặc định dùng `PATCH`, có guard log kích thước byte trước khi gửi).

### 4. `[NEW]` `CalendarMutation.kt`, `CalendarDocumentStore.kt`, `CalendarSyncEngine.kt`
- **`CalendarMutation.kt`**:
  - Sealed/Data model đại diện 11 mutation: `ToggleGoal`, `AddGoal`, `DeleteGoal`, `UpsertTask`, `DeleteTask`, `ToggleTaskStatus`, `UpsertFixedTkb`, `DeleteFixedTkb`, `AddSchoolDayTask`, `ToggleSchoolDayTask`, `DeleteSchoolDayTask`, mỗi mutation có `id`, `createdAt`, `payload`.
- **`CalendarDocumentStore.kt`**:
  - Lưu document `calendar` thô đã decode JSON vào `SharedPreferences` riêng (`studyos_calendar_doc_v1`) và hàng đợi `pending_calendar_mutations`.
  - Cung cấp hàm `applyMutationLocally(mutation)` để cập nhật ngay lập tức cache `calendar` cho Widget & Native UI.
  - Hàm `buildSnapshotFromCalendar(calendarJson, baseSnapshot, todayIso)` tổng hợp thành `WidgetSnapshot` (giữ nguyên `countdowns`, `journal`, `widgetStudio` từ `widget_snapshot` hoặc từ `calendarJson.settings`), bao gồm cửa sổ `tasks` rộng hơn (`-14` ngày đến `+35` ngày) để hỗ trợ lật tuần trên Widget.
- **`CalendarSyncEngine.kt`**:
  - Hàm `syncCalendarAndWidgets()`:
    1. Nếu có `pending_calendar_mutations`: `fetchDoc("calendar")` bản mới nhất trên Firestore → `mergeAndApplyMutations()` (Read-Merge-Write: giữ nguyên toàn bộ field Web không bị tác động, đối với `upsert_task` chỉ ghi các trường cơ bản và giữ nguyên `attachments`, `lessonLinks`, `masteryExamRef`, `focusedSeconds` từ server) → kiểm tra `< 800 KB` → `patchDoc("calendar", merged)`.
    2. Cập nhật thêm `widget_actions` nếu có `ToggleGoal` để tương thích ngược thiết bị cũ.
    3. Nếu chưa có doc `calendar` trên cloud (trường hợp đặc biệt): fallback về `fetchWidgetSnapshot()`.
    4. Tải kèm `widget_snapshot` (nếu cần lấy `journal.streak`, `journal.writtenDates`, `countdowns`) và cập nhật cache `CalendarDocumentStore` + `SnapshotRepository`.
  - Tích hợp `CalendarSyncEngine` vào `SnapshotRepository.kt` và `WidgetSyncWorker.kt`.

### 5. `[MODIFY]` `android-app/.../data/SnapshotModels.kt`
- Bổ sung `SchoolDayTaskItem` có `id: String = ""`, `tag: String = ""`, `title: String`, `done: Boolean = false`, `period: String? = null`.
- Cập nhật `SnapshotParser.parse()` xử lý chuẩn key `"YYYY-MM-DD_periodId"` trong `schoolDayTasks` (nhận diện bằng regex `^(\d{4}-\d{2}-\d{2})_([a-zA-Z0-9]+)$`) song song với format legacy `"YYYY-MM-DD"`.
- Thêm `enum class ScheduleSession { MORNING, AFTERNOON, EVENING }` và helper `resolveSession(startMin: Int)` (`< 720` → `MORNING`, `720 until 1050` → `AFTERNOON`, `>= 1050` → `EVENING`).
- Thêm trường `groupedPeriodIds: List<String> = emptyList()`, `rawId: String = ""`, `notes: String = ""`, `slotKey: String = ""` trên `ScheduleTimelineItem`.
- Viết hàm thuần **`compactConsecutiveSchoolPeriods(items: List<ScheduleTimelineItem>, schoolPeriods: List<SchoolPeriod>): List<ScheduleTimelineItem>`**:
  - Chỉ gom các item `source == ScheduleSource.SCHOOL` liền kề nhau theo thứ tự tiết cùng buổi (`Sáng` không gộp sang `Chiều`), cùng `title` (không phân biệt hoa/thường sau trim) và cùng `subject`/`colorHex` (giữ riêng `kind: 'self_study'` với màu `#78DCE8`).
  - Item sau gom giữ `startMin` của tiết đầu, `endMin` của tiết cuối, `title = "${first.title} ×$count"` (nếu `count > 1`), `groupedPeriodIds = [s1, s2, ...]`, `dayNote` gom các ghi chú khác rỗng nếu có.

### 6. `[NEW]` Unit Tests Kotlin
- **`SchoolPeriodCompactorTest.kt`**: kiểm tra gom `Toán` tiết `s1+s2`, `HĐTN` tiết `s1+s2`, KHÔNG gộp tiết `s5` Sáng sang `c1` Chiều, giữ màu `#78DCE8` cho `self_study`, và phân buổi `MORNING/AFTERNOON/EVENING`.
- **`CalendarSyncEngineTest.kt`**: kiểm tra Read-Merge-Write bảo toàn `attachments` (dataUrl), `lessonLinks`, `masteryExamRef`, `focusedSeconds` khi Android sửa title/giờ/status của một task; kiểm tra parse/ghi `schoolDayTasks` dạng `"2026-12-16_s3"`.

---

## Kế hoạch kiểm thử (Verification Plan)

### Kiểm thử tự động
```bash
# 1. Phía Web
node --check widget-bridge.js
node --check sync.js
node --check widget-studio.js
node scripts/test-widget-bridge.mjs
node scripts/test-goals-journal.mjs

# 2. Phía Android (trực tiếp trong VM có OpenJDK 21 + /opt/android-sdk)
cd android-app
./gradlew testDebugUnitTest --no-daemon
./gradlew assembleDebug --no-daemon
```

### Kiểm thử thủ công
1. Chạy HTTP server cục bộ (`python3 -m http.server`) và mở `?androidAuth=1` trên Desktop `1280×800` & Mobile `360×800`: xác nhận giao diện banner ghép nối gọn, 0 lỗi Console, 0 tràn ngang.
2. Kiểm tra `StudyOSWidgetBridge.buildWidgetSnapshot()` khi `state.schoolDayTasks` có key `"2026-12-16_s3"` và gọi `applyIncomingWidgetActions` cho `upsert_task` / `add_school_day_task`.
