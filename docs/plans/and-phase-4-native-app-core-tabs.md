# Phase 4: App Android Native 4 Tab (`🏠 Hôm nay` · `📅 Lịch tuần` · `📚 StudyOS` · `⚙ Cài đặt`) & Thông báo Mở thẳng trong App

- **Phạm vi**: Nâng cấp [`MainActivity.kt`](../../android-app/app/src/main/java/com/studyos2027/app/ui/MainActivity.kt) từ màn hình cấu hình đơn thành **ứng dụng Native 4 Tab hoàn chỉnh** thay thế việc mở web trên điện thoại: **`🏠 Hôm nay`** (`TodayFragment`), **`📅 Lịch tuần`** (`WeekCalendarFragment`), **`📚 StudyOS`** (khung chuyển tiếp sạch sẽ sẵn sàng gắn `StudyOSWebFragment` ở Phase 5) và **`⚙ Cài đặt`** (`SettingsFragment`, tích hợp nút Đăng nhập Google 1 chạm `?androidAuth=1`, ghim nhanh 4 widget, quyền Oppo ColorOS, kiểm tra bản cập nhật APK mới). Đồng thời chuyển `ReminderAlarmReceiver` để bấm vào thông báo mở thẳng `MainActivity` đúng tab/ngày thay vì mở trình duyệt Chrome.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành **Phase 1**, **Phase 2** và **Phase 3**.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 4 của lộ trình App Android Hybrid All-in-One & Widget Lịch Tuần 7 Cột theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-android-app-week-widget.md và docs/plans/and-phase-4-native-app-core-tabs.md.
2. Triển khai trọn vẹn Phase 4 (không làm lan sang Phase 5):
   - Xây dựng App Shell 4 tab đáy (BottomNavigationView) trong MainActivity.kt + activity_main.xml:
     * Tab 1 (🏠 Hôm nay — TodayFragment.kt): Đếm ngược HSG Toán / TN THPT, Mục tiêu hôm nay 3→8 (tích ✓, thêm mục tiêu mới, sửa, xóa có xác nhận + đồng bộ trực tiếp calendar), Lịch trình hôm nay (chip lọc 3 nguồn Trường / TKB / Việc, nổi bật khung giờ đang diễn ra, bấm mở WidgetQuickActionActivity hoặc sửa trực tiếp, FAB/nút + thêm nhanh), thẻ trạng thái Nhật ký hôm nay & Streak.
     * Tab 2 (📅 Lịch tuần — WeekCalendarFragment.kt): Chế độ xem Ngày / 3 Ngày / Tuần 7 cột (T2–CN) Native mượt mà; thanh lật tuần < > và "Hôm nay"; chip lọc 3 nguồn + công tắc gom tiết trường; chạm thẻ lịch / ô trống / tiêu đề ngày tương tác trực tiếp; nút quản lý "TKB cố định" (thêm/sửa/xóa tiết cố định hằng tuần) và BTVN tiết trường; nút + thêm lịch.
     * Tab 3 (📚 StudyOS — StudyOSHostPlaceholderFragment.kt): Tab chờ gắn WebEngine ở Phase 5 (hiển thị các lối tắt Chuyên đề 4 tầng / Focus / Biểu đồ / Nhật ký / Chi tiêu / TKB TENS; trong Phase 4 tạm mở Custom Tabs nếu bấm lối tắt, đến Phase 5 thay trọn bằng WebViewAssetLoader chạy offline ngay trong tab).
     * Tab 4 (⚙ Cài đặt — SettingsFragment.kt): Nút "🔐 Đăng nhập Google 1 chạm" (mở Custom Tab ?androidAuth=1), giữ nút "📋 Dán mã ghép nối" dự phòng, trạng thái đồng bộ & "↻ Đồng bộ ngay", nút ghim nhanh 4 widget (làm nổi bật Widget Lịch Tuần 7 Cột), kiểm tra quyền Thông báo / Exact Alarm / Oppo ColorOS + Test thông báo, và nút "🔄 Kiểm tra bản cập nhật APK" đọc GitHub Release android-latest.
   - Đồng bộ dữ liệu tức thì trong tiến trình App: thêm AppSyncBus (SharedFlow / LiveData / listener) để khi Popup Widget hoặc đồng bộ nền cập nhật dữ liệu, các Fragment đang mở tự render lại ngay lập tức.
   - Cập nhật ReminderAlarmReceiver.kt & AndroidManifest.xml: khi bấm thông báo Lịch học mở thẳng MainActivity tới tab Lịch tuần đúng ngày; thông báo Nhật ký mở MainActivity tab StudyOS (?tab=journal) hoặc Hôm nay; vẫn giữ quyền nhận deep-link studyos://pair và intent mở tab.
   - Viết unit test Kotlin cho logic tính lưới ngày/3 ngày/tuần & filter của WeekCalendarFragment / TodayFragment (NativeCalendarUiLogicTest.kt).
3. Kiểm thử đầy đủ:
   - Chạy trong android-app/: ./gradlew testDebugUnitTest assembleDebug --no-daemon xanh 100%.
4. Cập nhật AGENTS.md (mô tả kiến trúc 4 tab Native & Navigation trong android-app/) và đánh dấu [x] Phase 4 trong docs/plans/megaplan-android-app-week-widget.md.
5. Tự động git commit và git push origin main sạch sẽ, rồi in nguyên văn Prompt mở phiên của Phase 5 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. **Mở App StudyOS là dùng được ngay các tác vụ hằng ngày bằng Native Kotlin**:
   - Giao diện Dark Pastel `#111216 / #1C1D24 / #9F85F7` đồng bộ 100% với bản Web.
   - Tab `🏠 Hôm nay` và `📅 Lịch tuần` chạy hoàn toàn Native (< 150ms khởi động, cuộn 60fps, hoạt động cả khi mất mạng nhờ `CalendarDocumentStore` offline-first).
2. **Quản lý đầy đủ Mục tiêu (3→8), Nhiệm vụ, TKB cố định & BTVN tiết trường ngay trên điện thoại**:
   - Không còn phải mở trình duyệt web chỉ để thêm việc, tích mục tiêu, xem TKB tuần 7 cột hay sửa TKB cố định.
3. **Thông báo Native mở đúng Tab trong App**:
   - Bấm vào thông báo Lịch học hoặc Nhật ký mở thẳng `MainActivity` vào đúng ngày/tab mong muốn thay vì đẩy ra Chrome.
4. **Kiến trúc sẵn sàng cho Phase 5**:
   - Tab `📚 StudyOS` tách thành `Fragment` độc lập để Phase 5 cắm `StudyOSWebFragment` vào không đụng chạm code các tab còn lại.

---

## Đặc tả kỹ thuật chi tiết

### 1. `[MODIFY]` `MainActivity.kt`, `activity_main.xml` & `build.gradle.kts`
- Kiểm tra dependency `androidx.fragment:fragment-ktx` và `androidx.swiperefreshlayout:swiperefreshlayout` (nếu dùng kéo xuống đồng bộ `SwipeRefreshLayout`) trong `app/build.gradle.kts`.
- Bố cục `activity_main.xml`:
  - `FrameLayout` / `FragmentContainerView` (`id/main_fragment_container`) chiếm `weight = 1`.
  - `BottomNavigationView` (`id/bottom_nav`) đáy màn hình với 4 tab (`nav_today`, `nav_calendar`, `nav_studyos`, `nav_settings`), màu nền `#16171D`, indicator tím pastel `#2B2446 / #9F85F7`.
- `MainActivity.kt`:
  - Chuyển đổi giữa 4 Fragment giữ trạng thái không load lại từ đầu (`show/hide` Fragment transaction).
  - Xử lý `intent` mở tab từ Deep-Link hoặc Notification (`EXTRA_OPEN_TAB`, `EXTRA_OPEN_DATE`, `EXTRA_WEB_PATH`, `studyos://pair?payload=...`).
  - Lắng nghe `AppSyncBus` cập nhật badge/trạng thái khi sync hoàn tất.

### 2. `[NEW]` `AppSyncBus.kt` & `NativeCalendarUiLogic.kt`
- **`AppSyncBus.kt`**: `MutableSharedFlow<Long>` (hoặc `CopyOnWriteArraySet<() -> Unit>` an toàn main-thread) phát sự kiện mỗi khi `CalendarDocumentStore` hoặc `SnapshotRepository` thay đổi dữ liệu (từ SyncWorker, Popup Widget, hay Native Tab) để đồng thời cập nhật: Widgets + Alarms + tất cả Fragment đang gắn.
- **`NativeCalendarUiLogic.kt`** (thuần Kotlin không phụ thuộc View, unit test 100%):
  - Tính danh sách cột cho góc nhìn `DAY` (1 ngày), `THREE_DAYS` (3 ngày từ `anchorDate`), `WEEK` (7 ngày `T2–CN`).
  - Lọc 3 nguồn `School / Fixed / Tasks` và gom tiết trường `compactConsecutiveSchoolPeriods`.
  - CRUD TKB cố định (`FixedTkbItem`) và CRUD Mục tiêu ngày (`GoalItem`, giới hạn tối đa `8` mục/ngày).

### 3. `[NEW]` 4 Fragment Native trong `android-app/.../ui/`
1. **`TodayFragment.kt` + `fragment_today.xml`**:
   - Kéo để làm mới (`SwipeRefreshLayout`) gọi `CalendarSyncEngine.syncNow()`.
   - Header chào + 2 thẻ Đếm ngược `HSG Toán` (`26/01/2027`) & `TN THPT`.
   - Thẻ **Mục tiêu hôm nay (`done/total`)**: danh sách tối đa 8 mục tiêu, chạm checkbox tích `✓` ngay (optimistic + sync), chạm icon `✏️`/`🗑️` sửa/xóa, nút `+ Thêm mục tiêu` (ẩn khi đủ 8).
   - Thẻ **Lịch trình hôm nay**: 3 chip lọc (`Trường`, `TKB`, `Việc`) + công tắc gom tiết trường; danh sách timeline sắp theo `startMin`, highlight viền tím sáng mục đang diễn ra; chạm mở `WidgetQuickActionActivity` (hoặc sheet chi tiết/sửa/xóa ngay); nút `+ Thêm việc`.
   - Thẻ **Nhật ký cuối ngày**: hiển thị trạng thái `Đã viết ✓` hoặc `Nhắc lúc 22:00` + streak hiện tại.
2. **`WeekCalendarFragment.kt` + `fragment_week_calendar.xml`**:
   - Thanh công cụ đầu trang: chuyển 3 góc nhìn `Ngày | 3 Ngày | Tuần`, nút `<` / `Hôm nay` / `>` đổi tuần/ngày, chip lọc 3 nguồn + nút `⚙ TKB cố định`, nút `+`.
   - Giao diện Tuần 7 cột cuộn ngang/dọc mượt (trên màn hình hẹp ~360dp dùng lưới 7 cột gọn hoặc chế độ 3 ngày mặc định tùy người dùng chọn, lưu trong `SharedPreferences`), bấm vào thẻ lịch/ngày/ô trống thao tác trực tiếp như trên Widget.
   - Sheet/Dialog quản lý **TKB cố định hằng tuần** (xem theo thứ `T2..CN`, thêm/sửa/xóa buổi học cố định hàng tuần qua `UpsertFixedTkb` / `DeleteFixedTkb`).
3. **`StudyOSHostPlaceholderFragment.kt` + `fragment_studyos_placeholder.xml`**:
   - Giao diện thẻ lưới các phân hệ nâng cao (`🌳 Chuyên đề 4 tầng`, `⏱ Focus Studio & Thi thật`, `📊 Biểu đồ phong độ`, `📔 Nhật ký cuối ngày`, `💰 Chi tiêu 4 ngăn`, `📅 TKB Toán TENS`).
   - Ghi rõ trạng thái chuyển tiếp: Phase 5 sẽ thay toàn bộ màn hình này bằng `StudyOSWebFragment` chạy cục bộ trong App.
4. **`SettingsFragment.kt` + `fragment_settings.xml`**:
   - Kế thừa toàn bộ tính năng ghép nối, ghim 4 widget (thêm nút ghim nổi bật Widget Lịch Tuần 7 cột), kiểm tra quyền Thông báo / Exact Alarm / Pin Oppo ColorOS, Test thông báo từ `MainActivity` cũ.
   - Bổ sung nút **`🔐 Đăng nhập Google 1 chạm`** mở `https://baobaby0612-bot.github.io/studyos-2027/?androidAuth=1` qua Chrome Custom Tabs.
   - Bổ sung nút **`🔄 Kiểm tra bản cập nhật APK`**: gọi GitHub Releases API (`https://api.github.com/repos/baobaby0612-bot/studyos-2027/releases/tags/android-latest`), so sánh version/tag và mở link tải `StudyOS-2027.apk` nếu có bản mới hơn.

### 4. `[MODIFY]` `ReminderAlarmReceiver.kt`
- Khi bấm thông báo Lịch học: tạo `PendingIntent.getActivity` trỏ vào `MainActivity` với `EXTRA_OPEN_TAB = "calendar"` và `EXTRA_OPEN_DATE = isoDate` (nút `▶ Vào Focus` trỏ vào `EXTRA_OPEN_TAB = "studyos"`, `EXTRA_WEB_PATH = "?tab=pomodoro"`).
- Khi bấm thông báo Nhật ký: trỏ vào `MainActivity` với `EXTRA_OPEN_TAB = "studyos"`, `EXTRA_WEB_PATH = "?tab=journal&date=$isoDate"`.

### 5. `[NEW]` `NativeCalendarUiLogicTest.kt`
- Kiểm tra tính cột `DAY / 3_DAYS / WEEK`, kiểm tra giới hạn thêm mục tiêu 3→8, kiểm tra thêm/xóa TKB cố định.

---

## Kế hoạch kiểm thử (Verification Plan)

### Kiểm thử tự động
```bash
cd android-app
./gradlew testDebugUnitTest --no-daemon
./gradlew assembleDebug --no-daemon
```

### Kiểm thử thủ công / rà soát
1. Kiểm tra `MainActivity` chuyển mượt cả 4 tab không leak fragment, không mất kết nối ghép nối cũ.
2. Kiểm tra `ReminderAlarmReceiver` mở `MainActivity` thay vì `WebLauncherActivity`.
