# Phase 3: Popup Tương Tác Nổi Trong Suốt Không Mở App (`WidgetQuickActionActivity`)

- **Phạm vi**: Xây dựng **`WidgetQuickActionActivity`** — cửa sổ Popup nổi dạng `TranslucentDialog` (`excludeFromRecents="true"`, `taskAffinity=""`, nền dim nhẹ giữ nguyên hình nền/widget phía sau, chạm ra ngoài là đóng) cho phép người dùng chạm trực tiếp vào bất kỳ thẻ lịch, tiêu đề ngày `T2..CN`, ô trống/`+N`, hay nút tròn `+` trên Widget Lịch Tuần (cũng như Widget Lịch Hôm nay & Widget Tổng hợp) để xem chi tiết, tích xong `✓`, sửa nhanh, xóa, tích/thêm BTVN tiết trường (`YYYY-MM-DD_periodId`) hoặc thêm lịch mới ngay lập tức mà **không mở toàn bộ app hay trình duyệt Chrome**.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành **Phase 1** và **Phase 2**.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 3 của lộ trình App Android Hybrid All-in-One & Widget Lịch Tuần 7 Cột theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-android-app-week-widget.md và docs/plans/and-phase-3-widget-interactive-popups.md.
2. Triển khai trọn vẹn Phase 3 (không làm lan sang Phase 4):
   - Tạo theme Theme.StudyOS.TranslucentDialog trong values/themes.xml (cửa sổ nổi nền trong suốt, dim nhẹ 0.45, ẩn thanh tiêu đề, chạm vùng dim ngoài card đóng popup ngay) và khai báo WidgetQuickActionActivity trong AndroidManifest.xml với android:excludeFromRecents="true", android:taskAffinity="", android:launchMode="singleTask", android:windowSoftInputMode="adjustResize".
   - Tạo WidgetQuickActionLogic.kt (logic thuần phân giải item/date/slotKey từ Intent extras và thực thi các mutation qua CalendarSyncEngine/SnapshotRepository để unit test 100%).
   - Xây dựng WidgetQuickActionActivity.kt & layout activity_widget_quick_action.xml (+ layout dòng BTVN & dòng tổng quan ngày) hỗ trợ 3 chế độ:
     * ITEM_DETAIL:
       - Với TASK: xem tên, ngày, giờ, môn, ghi chú; nút 1 chạm "✓ Hoàn thành / Chưa xong" (lưu + cập nhật widget + đóng ngay); nút "✏️ Sửa nhanh" mở form inline (tên, ngày, giờ bắt đầu/kết thúc + chip preset, môn, trạng thái, nhắc lịch, ghi chú); nút "🗑️ Xóa" có hộp thoại xác nhận.
       - Với SCHOOL (kể cả cụm gom Toán ×2 có nhiều periodId): hiển thị danh sách từng tiết & giờ, danh sách BTVN / Kiểm tra từ schoolDayTasks["YYYY-MM-DD_periodId"] cho phép tích ✓, xóa và form thêm BTVN mới (tag BTVN / Kiểm tra / Mang đồ, chọn tiết nếu là cụm gom) trực tiếp ngay trong popup!
       - Với FIXED (TKB cố định): xem chi tiết thứ/giờ/môn, sửa nhanh tên/giờ/nhắc lịch (hoặc xóa) và nút "+ Thêm việc vào ngày này".
     * QUICK_ADD (khi bấm nút tròn + trên Widget): form Thêm lịch nhanh gọn đẹp (tên, ngày mặc định hôm nay hoặc ngày đang chọn, giờ bắt đầu/kết thúc với nút preset +45p / +60p / +90p / +120p, chọn môn HSG/Toán/Lý/Hóa/Khác, nhắc lịch mặc định 15p, ghi chú) → Lưu là cập nhật ngay toàn bộ Widgets + reschedule AlarmManager + kích WorkManager đẩy Read-Merge-Write lên Firestore calendar.
     * DAY_OVERVIEW (khi bấm tiêu đề cột T2..CN, ô trống hoặc badge +N): liệt kê tất cả lịch trong ngày đó (Trường / TKB / Việc), cho phép tích ✓ nhanh nhiệm vụ, bấm vào bất kỳ dòng nào chuyển sang ITEM_DETAIL, và nút "+ Thêm lịch vào ngày này".
   - Cập nhật WeekScheduleWidgetProvider.kt, WeekScheduleRemoteViewsService.kt, TodayScheduleWidgetProvider.kt, TodayScheduleRemoteViewsService.kt, DashboardWidgetProvider.kt: chuyển click từ WebLauncherActivity sang WidgetQuickActionActivity (dùng PendingIntent.getActivity + FillInIntent), riêng nút + mở QUICK_ADD.
   - Viết unit test WidgetQuickActionLogicTest.kt kiểm thử phân giải target, thêm/tích/sửa/xóa qua Popup cập nhật cache cục bộ & hàng đợi mutation.
3. Kiểm thử đầy đủ:
   - Chạy trong android-app/: ./gradlew testDebugUnitTest assembleDebug --no-daemon xanh 100%.
4. Cập nhật AGENTS.md (bổ sung WidgetQuickActionActivity và mô tả cơ chế popup tương tác trực tiếp) và đánh dấu [x] Phase 3 trong docs/plans/megaplan-android-app-week-widget.md.
5. Tự động git commit và git push origin main sạch sẽ, rồi in nguyên văn Prompt mở phiên của Phase 4 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. **Chạm bất kỳ chỗ nào trên Widget là tương tác được ngay**:
   - Bấm 1 thẻ `TASK` → xem / tích `✓` 1 chạm / sửa / xóa ngay trên màn hình chính.
   - Bấm 1 thẻ `SCHOOL` (`Toán ×2`) → xem các tiết + tích `✓` hoặc ghi thêm BTVN/Kiểm tra ngay cho tiết đó.
   - Bấm 1 thẻ `FIXED` → xem / sửa nhanh TKB cố định hoặc tạo việc mới cho ngày đó.
   - Bấm nút `+` → thêm lịch mới với preset `+45p/+60p/+90p/+120p`.
   - Bấm tiêu đề cột `T2..CN` / `+N` / ô trống → mở danh sách cả ngày đó.
2. **Không làm phiền luồng đa nhiệm điện thoại**:
   - `excludeFromRecents="true"` và `taskAffinity=""`: sau khi đóng Popup, danh sách ứng dụng gần đây (Recent Apps) vẫn sạch sẽ, không kéo `MainActivity` lên trước mặt người dùng.
3. **Phản hồi tức thì (< 50ms) và đồng bộ 2 chiều thời gian thực**:
   - Ngay khi bấm Lưu / Tích / Xóa trong Popup → cập nhật tức thì cache `CalendarDocumentStore` + `SnapshotRepository`, gọi `WidgetUpdater.updateAllWidgets()`, `StudyOSAlarmScheduler.rescheduleAll()` và kích `WidgetSyncWorker.enqueueImmediateSync()` đẩy `calendar` lên Firestore.

---

## Đặc tả kỹ thuật chi tiết

### 1. `[MODIFY]` `AndroidManifest.xml` & `values/themes.xml`
- Thêm style `Theme.StudyOS.TranslucentDialog` kế thừa `Theme.Material3.Dark.NoActionBar`:
  - `android:windowIsTranslucent = true`
  - `android:windowBackground = @android:color/transparent`
  - `android:backgroundDimEnabled = true`
  - `android:backgroundDimAmount = 0.50`
  - `android:windowAnimationStyle = @android:style/Animation.Dialog`
- Khai báo `<activity android:name=".ui.WidgetQuickActionActivity" android:exported="false" android:excludeFromRecents="true" android:taskAffinity="" android:launchMode="singleTask" android:theme="@style/Theme.StudyOS.TranslucentDialog" android:windowSoftInputMode="adjustResize" />`.

### 2. `[NEW]` `android-app/.../ui/WidgetQuickActionLogic.kt`
- Lớp trung gian không phụ thuộc Activity để test JUnit độc lập:
  - `enum class QuickActionMode { ITEM_DETAIL, QUICK_ADD, DAY_OVERVIEW }`
  - `data class QuickActionRequest(mode, appWidgetId, isoDate, itemUid, source, targetId, groupedPeriodIds)`
  - Phân giải `parseRequest(extras)`: xác định đúng Task từ `tasks`, Fixed TKB từ `fixedTkb`, hoặc danh sách `SchoolPeriod` + `SchoolDayTaskItem` theo `groupedPeriodIds` & `isoDate`.
  - Các hàm hành động gọi `CalendarDocumentStore` + `CalendarSyncEngine`:
    - `toggleTaskDone(taskId)`
    - `upsertTask(taskInput)` (tự validate `startMin < endMin`, tạo `id` mới nếu thêm mới)
    - `deleteTask(taskId)`
    - `upsertFixedTkb(fixedInput)` / `deleteFixedTkb(fixedId)`
    - `addSchoolDayTask(isoDate, periodId, tag, text)` / `toggleSchoolDayTask(slotKey, itemId)` / `deleteSchoolDayTask(slotKey, itemId)`

### 3. `[NEW]` `android-app/.../ui/WidgetQuickActionActivity.kt` & Layouts XML
- Bố cục khung ngoài: `FrameLayout` toàn màn hình bắt click đóng Activity; bên trong là `MaterialCardView` bo góc `22dp`, chiều rộng tối đa `420dp`, `maxHeight` tự cuộn khi bàn phím hiện lên (`NestedScrollView` / `ScrollView`), viền `#2E303D`, nền `#1C1D24`.
- Thanh Header Popup: Badge màu môn + Tiêu đề ngữ cảnh + nút `✕` đóng.
- 3 Panel chuyển mượt trong cùng Popup:
  - **Panel `ITEM_DETAIL`**:
    - Thẻ tóm tắt giờ (`HH:mm – HH:mm`), nguồn (`Việc riêng` / `TKB cố định` / `Tiết trường 12A2`), trạng thái nhắc lịch.
    - Nhánh `TASK`: Nút nổi bật `✓ Đánh dấu hoàn thành` (hoặc `↺ Đặt lại chưa xong`), nút `✏️ Sửa nhanh`, nút `🗑️ Xóa`. Khi bấm `✏️ Sửa nhanh`, chuyển ngay sang Form sửa inline ngay trong Popup.
    - Nhánh `SCHOOL`: Liệt kê các tiết trong cụm (`VD: Tiết S1 (07:05–07:50) · Tiết S2 (08:10–08:55)`), mục **BTVN / Kiểm tra ngày `dd/MM`** tải từ `schoolDayTasks["YYYY-MM-DD_periodId"]` có checkbox tích `✓`, nút `✕` xóa từng mục, và thanh nhập nhanh `[Tag: BTVN | Kiểm tra | Mang đồ] + [Ô nhập] + [Thêm]`.
    - Nhánh `FIXED`: Sửa nhanh tên/giờ/môn/nhắc lịch hoặc `+ Thêm việc mới vào ngày này`.
  - **Panel `QUICK_ADD`**:
    - Ô nhập tên lịch (`requestFocus` tự động), hàng chip chọn môn (`HSG`, `Toán`, `Lý`, `Hóa`, `Khác`), DatePicker dialog khi bấm ngày, TimePicker dialog khi bấm giờ bắt đầu/kết thúc + dãy chip thời lượng nhanh (`+45p`, `+60p`, `+90p`, `+120p`), dropdown nhắc trước (`Tắt`, `Đúng giờ`, `5p`, `15p`, `30p`, `60p`), ô ghi chú ngắn, nút `Lưu lịch`.
  - **Panel `DAY_OVERVIEW`**:
    - Header `Thứ X, dd/MM` + nút `+ Thêm lịch ngày này`, danh sách cuộn tất cả item trong ngày (chạm checkbox tích nhanh Task, chạm dòng mở `ITEM_DETAIL`).
- Mọi thao tác lưu/xóa/tích đều gọi helper `commitAndRefreshWidgets()`: cập nhật store → `WidgetUpdater.updateAllWidgets(this)` → `StudyOSAlarmScheduler.rescheduleAll(this)` → `WidgetSyncWorker.enqueueImmediateSync(this)`.

### 4. `[MODIFY]` Providers & Services (`WeekSchedule*`, `TodaySchedule*`, `DashboardWidgetProvider.kt`)
- Thay `createWebTemplatePendingIntent(...)` trên các danh sách lịch trong:
  - `WeekScheduleWidgetProvider.kt` & `WeekScheduleRemoteViewsService.kt` (bao gồm cả `LIST_COLUMNS`, `SESSION_GRID`, header `T2..CN`, nút `+`, ô trống, `+N`).
  - `TodayScheduleWidgetProvider.kt` & `TodayScheduleRemoteViewsService.kt`.
  - `DashboardWidgetProvider.kt` (riêng các dòng lịch sắp tới mở `ITEM_DETAIL`, nút `+` mở `QUICK_ADD`, còn chạm tiêu đề Nhật ký hay Mục tiêu vẫn hoạt động mượt).
- Tạo helper `WidgetUpdater.createQuickActionPendingIntent(...)` & `WidgetUpdater.createQuickActionTemplatePendingIntent(...)` dùng `PendingIntent.FLAG_MUTABLE` cho template `ListView` (API 31+) và `FLAG_IMMUTABLE` cho button tĩnh.

### 5. `[NEW]` `WidgetQuickActionLogicTest.kt`
- Test đầy đủ:
  - Parse `QuickActionRequest` cho `TASK`, `SCHOOL` cụm gom `["s1", "s2"]`, `FIXED`, `QUICK_ADD`, `DAY_OVERVIEW`.
  - Thêm mới task → validate giờ hợp lệ → ghi vào `CalendarDocumentStore` + tạo `PendingCalendarMutation`.
  - Thêm/tích/xóa BTVN tiết trường trên key `"2026-12-16_s3"`.

---

## Kế hoạch kiểm thử (Verification Plan)

### Kiểm thử tự động
```bash
cd android-app
./gradlew testDebugUnitTest --no-daemon
./gradlew assembleDebug --no-daemon
```

### Kiểm thử thủ công
1. Kiểm tra manifest hợp lệ, không còn click thẻ lịch trên Widget bị văng ra Chrome Custom Tabs (`WebLauncherActivity`), thay vào đó định tuyến chính xác tới `WidgetQuickActionActivity` với đầy đủ extras.
