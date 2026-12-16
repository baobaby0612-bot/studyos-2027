# Phase 6: Kiểm tra Tổng Toàn Diện (Web + Android Hybrid + Widget 7 Cột + CI Release) & Sửa Triệt Để Lỗi Phát Sinh

- **Phạm vi**: Phase cuối bắt buộc kiểm tra toàn diện toàn bộ hệ sinh thái **StudyOS 2027** sau 5 Phase nâng cấp App Android Hybrid All-in-One & Widget Lịch Tuần 7 Cột — chạy kiểm tra tĩnh toàn bộ JS (`node --check`), toàn bộ Node test suites (`test-widget-bridge.mjs`, `test-goals-journal.mjs`, `test-finance.mjs`, `test-mastery-upgrade.mjs`, `test-focus-logic.mjs`), toàn bộ JUnit tests + Android Lint + Debug/Release APK (`./gradlew testDebugUnitTest lintDebug assembleDebug assembleRelease`), kiểm thử trình duyệt Desktop `1280×800` & Mobile `360×800` (0 lỗi Console, 0 HTTP 404, 0 tràn ngang), kiểm tra ma trận edge cases (Offline → Online Read-Merge-Write, gom tiết trường `Toán ×2`, BTVN `YYYY-MM-DD_periodId`, WebView Native Bridge, bảo mật `refreshToken`, GitHub Actions Release `StudyOS-2027.apk`), và **sửa triệt để mọi lỗi phát sinh** từ Phase 1–5.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành **Phase 1**, **Phase 2**, **Phase 3**, **Phase 4** và **Phase 5**.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 6 (Phase cuối kiểm tra tổng toàn diện & sửa lỗi phát sinh) của lộ trình App Android Hybrid All-in-One & Widget Lịch Tuần 7 Cột theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-android-app-week-widget.md và docs/plans/and-phase-6-full-qa-stabilization.md.
2. Kiểm tra tĩnh & Unit Tests phía Web:
   - Chạy node --check cho toàn bộ file JS (app.js, sync.js, widget-bridge.js, widget-studio.js, resources.js, mastery-store.js, mastery.js, goals-link.js, journal-store.js, journal.js, finance-store.js, finance.js, pomodoro.js, focus-extras.js, music.js, reminders.js, tenschool.js, automation.js, motion.js, calendar-layout.js, hsg-sets-sync.js, sw.js).
   - Chạy đủ 5 suite Node test: test-widget-bridge.mjs, test-goals-journal.mjs, test-finance.mjs, test-mastery-upgrade.mjs, test-focus-logic.mjs.
   - Kiểm tra ?v=... trong index.html, kiểm tra bảo mật tuyệt đối không lộ refreshToken/API key vào state/.json/Firestore/WebView Bridge, và kiểm tra android-app/.gitignore chặn sạch assets/web/.
3. Kiểm tra tĩnh, Unit Tests, Lint & Build APK phía Android:
   - Chạy trong android-app/: ./gradlew testDebugUnitTest lintDebug assembleDebug assembleRelease --no-daemon.
   - Kiểm tra nội dung APK (assets/web/index.html, assets/vendor/chart.umd.min.js) và rà soát toàn bộ AndroidManifest.xml (excludeFromRecents, taskAffinity, permissions, Intent filters, Alarm receivers).
4. Khởi chạy HTTP server cục bộ & kiểm thử trình duyệt thật trên Desktop 1280×800 và Mobile 360×800:
   - Luồng ?androidAuth=1 (giao diện banner ghép nối, 0 lỗi Console, 0 tràn ngang).
   - Trung tâm Widget Studio: xem trước Widget Lịch tuần 7 cột ở cả 2 chế độ (LIST_COLUMNS / SESSION_GRID) × 3 theme (dark_pastel / forest_dark / material_you) bằng dữ liệu thật (bao gồm schoolSchedule 12A2, schoolDayTasks "YYYY-MM-DD_periodId", fixedTkb, tasks).
   - Hồi quy toàn bộ 7 tab StudyOS Web, Xuất/Nhập .json (file cũ & file mới), và cầu nối hsg_toan_tphcm.
5. Rà soát ma trận Edge Cases liên kết Web ↔ Android:
   - Offline mutations (thêm/sửa/tích/xóa Task, Goal, BTVN tiết trường) → Online Read-Merge-Write bảo toàn 100% attachments/lessonLinks/masteryExamRef/focusedSeconds/settings của Web.
   - Lật tuần qua tháng 12 → tháng 1 năm sau, gom tiết liên tiếp cùng môn (không gộp Sáng sang Chiều), giữ màu môn tùy chỉnh self_study.
   - NativeWebBridge (getAuthInfo không có refreshToken, đồng bộ 2 chiều WebView ↔ Native Tabs ↔ Widgets ↔ Alarms).
6. Sửa triệt để mọi lỗi phát sinh (nếu có), tăng ?v=... nếu sửa Web, chạy lại toàn bộ kiểm thử xác nhận pass 100%, kiểm tra GitHub Actions build-android-apk.yml xanh và GitHub Release android-latest có StudyOS-2027.apk mới nhất.
7. Cập nhật AGENTS.md (đánh dấu hoàn tất 6/6 Phase), đánh dấu [x] Phase 6 trong docs/plans/megaplan-android-app-week-widget.md, tự động git commit và git push origin main, rồi báo cáo tổng kết hoàn chỉnh toàn đợt.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. **100% mã nguồn Web & Android sạch lỗi**:
   - Toàn bộ 22+ file JS pass `node --check`; toàn bộ 5 Node test suites pass 100%.
   - Toàn bộ unit test Kotlin (`./gradlew testDebugUnitTest`), Android Lint (`lintDebug`) và build APK (`assembleDebug` + `assembleRelease`) pass 100%.
   - GitHub Actions [`.github/workflows/build-android-apk.yml`](../../.github/workflows/build-android-apk.yml) chạy xanh và phát hành `StudyOS-2027.apk` mới nhất lên Release `android-latest`.
2. **Trình duyệt Desktop `1280×800` & Mobile `360×800` đạt chuẩn**:
   - **0 lỗi Console**, **0 HTTP 404**, **0 tràn ngang** (`scrollWidth <= innerWidth`) trên mọi tab & modal.
3. **Bảo toàn dữ liệu & Bảo mật tuyệt đối**:
   - Read-Merge-Write lên `calendar` không bao giờ làm mất dữ liệu Web (`attachments`, `lessonLinks`, `masteryExamRef`, `focusedSeconds`, `settings`).
   - `refreshToken` tuyệt đối chỉ nằm trong `EncryptedSharedPreferences`, không xuất hiện trong WebView (`NativeWebBridge`), `localStorage`, `.json` hay Firestore.
   - `android-app/app/src/main/assets/web/` không lọt vào `git status`.

---

## Ma trận kiểm thử toàn diện (10 Hạng mục bắt buộc)

### Hạng mục 1 — Static Audit, Cache-busting & Git Hygiene
- Chạy `node --check` toàn bộ file JS gốc repo.
- Xác nhận mọi file JS/CSS sửa từ Phase 1–5 đều đã tăng `?v=...` trong [`index.html`](../../index.html).
- Chạy `git status` và kiểm tra `android-app/.gitignore` đảm bảo `assets/web/` không bị track trong Git.

### Hạng mục 2 — Toàn bộ Node Tests
```bash
node scripts/test-widget-bridge.mjs && node scripts/test-goals-journal.mjs && node scripts/test-finance.mjs && node scripts/test-mastery-upgrade.mjs && node scripts/test-focus-logic.mjs
```

### Hạng mục 3 — Toàn bộ Kotlin Unit Tests, Android Lint & Build APK
```bash
cd android-app
./gradlew testDebugUnitTest lintDebug assembleDebug assembleRelease --no-daemon
```
- Xác nhận APK đóng gói đủ `assets/web/index.html`, toàn bộ file `.js`/`.css`, `data/tenschool-timetable.json` và `assets/vendor/chart.umd.min.js`.

### Hạng mục 4 — Kiểm thử Luồng `?androidAuth=1` & Bảo mật Token
- Mở `?androidAuth=1` trên Mobile `360×800`: giao diện rõ ràng, nút fallback hoạt động, `refreshToken` không xuất hiện trong `localStorage`, Export `.json` hay `NativeWebBridge.getAuthInfo()`.

### Hạng mục 5 — Read-Merge-Write & `schoolDayTasks` Edge Cases
- Xác minh scenario: Task tạo trên Web có `attachments[0].dataUrl`, `lessonLinks`, `masteryExamRef`, `focusedSeconds: 1800`; Android sửa `title` và `status = "done"` qua `CalendarSyncEngine` → merge giữ nguyên 100% các trường của Web.
- Xác minh `schoolDayTasks["2026-12-16_s3"]` đồng bộ 2 chiều chính xác giữa Web (`app.js`), `widget-bridge.js`, Widget Lịch Tuần (cả khi gom cụm `Toán ×2`), `WidgetQuickActionActivity` và `WeekCalendarFragment`.

### Hạng mục 6 — Widget Lịch Tuần 7 Cột (2 Chế Độ × 3 Theme × Lật Tuần)
- Kiểm tra `WeekGridLayoutBuilder` ở `weekOffset = -1, 0, +1`, chuyển tháng 12 → tháng 1, bật/tắt `compactSchoolPeriods`, bật/tắt 3 lớp nguồn, và render Web Preview trên `#modal-widget-studio`.

### Hạng mục 7 — Popup Tương Tác Trực Tiếp (`WidgetQuickActionActivity`)
- Rà soát manifest (`excludeFromRecents="true"`, `taskAffinity=""`), 3 mode (`ITEM_DETAIL`, `QUICK_ADD`, `DAY_OVERVIEW`), và xác nhận chạm thẻ Widget không mở `WebLauncherActivity` ra Chrome.

### Hạng mục 8 — App Native 4 Tab & Embedded WebEngine Offline-First
- Rà soát luồng chuyển 4 tab trong `MainActivity`, `AppSyncBus` đồng bộ hai chiều `StudyOSWebFragment` ↔ Native Tabs ↔ Widgets ↔ Alarms, và `ReminderAlarmReceiver` mở thẳng trong App.

### Hạng mục 9 — Hồi quy Toàn App Web (`1280×800` & `360×800`) & Xuất/Nhập `.json`
- Kiểm tra toàn bộ 7 tab Web, Export/Import `.json` (file cũ & file mới), 0 lỗi Console, 0 HTTP 404, 0 tràn ngang.

### Hạng mục 10 — GitHub Actions CI & GitHub Release `android-latest`
- Chạy `gh run list --workflow=build-android-apk.yml -L 5` và `gh release view android-latest`: xác nhận bản `StudyOS-2027.apk` mới nhất build xanh và sẵn sàng tải cài trên Android 8.0+.
