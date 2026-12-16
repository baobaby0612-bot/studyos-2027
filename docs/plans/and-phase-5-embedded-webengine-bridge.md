# Phase 5: Đóng gói WebEngine Offline-First (`WebViewAssetLoader` + `NativeWebBridge` + Gradle `syncWebAssets`), Bridge Sync & CI Build APK

- **Phạm vi**: Thay thế màn hình chờ ở Tab `📚 StudyOS` bằng **`StudyOSWebFragment`** — nhúng trọn bộ ứng dụng **StudyOS 2027** chạy **offline-first ngay bên trong App Android** thông qua `WebViewAssetLoader` (đóng gói cục bộ HTML/CSS/JS từ root repo qua Gradle task `syncWebAssets` + bản offline `chart.umd.min.js`), giao tiếp 2 chiều với Kotlin qua **`NativeWebBridge` (`window.StudyOSNativeBridge`)** để dùng chung phiên Google Auth đã ghép nối (không cần đăng nhập lại trong WebView, không phụ thuộc `gstatic.com` khi offline), đồng bộ tức thì mọi thay đổi giữa WebView ↔ Native Tabs ↔ Widgets ↔ Alarms, và cấu hình lại GitHub Actions [`.github/workflows/build-android-apk.yml`](../../.github/workflows/build-android-apk.yml) build & phát hành `StudyOS-2027.apk`.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành **Phase 1**, **Phase 2**, **Phase 3** và **Phase 4**.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 5 của lộ trình App Android Hybrid All-in-One & Widget Lịch Tuần 7 Cột theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-android-app-week-widget.md và docs/plans/and-phase-5-embedded-webengine-bridge.md.
2. Triển khai trọn vẹn Phase 5 (không làm lan sang Phase 6):
   - Cập nhật android-app/app/build.gradle.kts & android-app/.gitignore:
     * Thêm dependency androidx.webkit:webkit:1.11.0.
     * Thêm bản offline Chart.js v4.4.3 tại android-app/app/src/main/assets/vendor/chart.umd.min.js.
     * Thêm Gradle task syncWebAssets (gắn vào preBuild) tự động copy các file web từ root repo (index.html, *.js, *.css, manifest.json, sw.js, data/) vào android-app/app/src/main/assets/web/ (bỏ qua android-app/, docs/, scripts/, .git/, .github/, tenschool-api/), đồng thời thêm app/src/main/assets/web/ vào android-app/.gitignore để không bao giờ phình Git.
     * Tăng versionCode = 2 và versionName = "2.0.0" (hoặc tương ứng).
   - Tạo NativeWebBridge.kt & StudyOSWebFragment.kt (+ fragment_studyos_web.xml):
     * Tải https://appassets.androidplatform.net/assets/web/index.html qua WebViewAssetLoader; bật domStorageEnabled, databaseEnabled; chặn/phục vụ offline request tới cdn.jsdelivr.net/npm/chart.js@4.4.3/... từ assets/vendor/chart.umd.min.js và Google Fonts fail-soft không treo trang.
     * Đăng ký @JavascriptInterface window.StudyOSNativeBridge: isInNativeApp(), getAuthInfo() (CHỈ trả { paired, uid, email, displayName }, TUYỆT ĐỐI KHÔNG trả refreshToken), pullAllDocs(callbackId), pushDoc(section, jsonBody, callbackId), pushChunkedList(baseName, itemsJson, callbackId), notifyCalendarChanged(), openNativeTab(tab), openPinWidget(type), openExternalUrl(url).
     * Hỗ trợ thanh chọn nhanh module ở đầu/cuối (Chuyên đề 4 tầng, Focus Studio, Biểu đồ, Nhật ký, Chi tiêu 4 ngăn, TKB TENS), onShowFileChooser (chọn ảnh/nhập JSON), xử lý nút Back hệ thống đóng modal web trước khi rời tab, mở link ngoài (YouTube/FB/Khóa học/hsg_toan_tphcm) qua Chrome Custom Tabs.
     * Thay StudyOSHostPlaceholderFragment trong MainActivity bằng StudyOSWebFragment, đồng bộ 2 chiều qua AppSyncBus (khi Native Tab hoặc Widget đổi dữ liệu → đẩy window.__onStudyOSNativeCalendarUpdated vào WebView; khi WebView lưu → gọi Kotlin cập nhật Native Tabs + Widgets + Alarms).
   - Cập nhật sync.js & widget-studio.js (tăng ?v=... trong index.html):
     * Khi phát hiện window.StudyOSNativeBridge?.isInNativeApp?.(), sync.js chuyển sang Native Bridge Sync Mode (dùng dynamic import cho Firebase SDK khi chạy trình duyệt thường, tuyệt đối không bị lỗi mạng/offline ở gstatic.com khi chạy trong Android WebView), đồng bộ đầy đủ các section kể cả chia mảnh finance_* & journal*, gọi notifyCalendarChanged() sau khi lưu calendar.
     * Widget Studio (widget-studio.js): khi ở trong Native App, đổi nút "Tải APK" thành "Ghim ngay ra màn hình chính" qua openPinWidget(...).
   - Cập nhật .github/workflows/build-android-apk.yml: đảm bảo checkout cả root repo để syncWebAssets đóng gói trọn bộ web mới nhất vào StudyOS-2027.apk, bổ sung paths trigger khi web thay đổi (hoặc giữ workflow linh hoạt), chạy testDebugUnitTest + assembleRelease và upload GitHub Release android-latest.
   - Viết unit test NativeWebBridgeTest.kt kiểm tra getAuthInfo() KHÔNG chứa refreshToken, kiểm tra chia mảnh <= 700 KB cho finance_*/journal, và kiểm tra serialization JSON an toàn.
3. Kiểm thử đầy đủ:
   - Chạy node --check sync.js widget-studio.js widget-bridge.js app.js và chạy toàn bộ Node tests.
   - Chạy HTTP server kiểm tra StudyOS Web trên trình duyệt thường Desktop 1280×800 & Mobile 360×800 (xác nhận dynamic import Firebase trên web thường hoạt động bình thường, 0 lỗi Console).
   - Chạy trong android-app/: ./gradlew testDebugUnitTest assembleDebug --no-daemon xanh 100%, kiểm tra APK sinh ra có chứa assets/web/index.html và assets/vendor/chart.umd.min.js.
4. Cập nhật AGENTS.md (bổ sung NativeWebBridge, StudyOSWebFragment, syncWebAssets, Native Bridge Mode) và đánh dấu [x] Phase 5 trong docs/plans/megaplan-android-app-week-widget.md.
5. Tự động git commit và git push origin main sạch sẽ, chạy/theo dõi GitHub Actions build-android-apk.yml xanh 100%, rồi in nguyên văn Prompt mở phiên của Phase 6 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. **WebEngine chạy trọn vẹn bên trong App Android (`StudyOSWebFragment`)**:
   - Mở Tab `📚 StudyOS` nạp ngay giao diện đầy đủ (`Chuyên đề 4 tầng`, `Focus Studio`, `Biểu đồ`, `Nhật ký`, `Chi tiêu 4 ngăn`, `TKB TENS`, `AI Gemini OCR`, `Khóa học & Tài nguyên`) từ bộ nhớ cục bộ của APK qua `https://appassets.androidplatform.net/assets/web/index.html`, không cần chờ tải lại HTML/JS từ mạng và **không bao giờ bật Chrome ngoài**.
2. **Dùng chung phiên Google Auth & Đồng bộ 2 chiều thời gian thực**:
   - Đã ghép nối ở Tab `⚙ Cài đặt` hoặc Popup `studyos://pair` → vào Tab `📚 StudyOS` là tự động đăng nhập sẵn thông qua `NativeWebBridge` (không bao giờ lộ `refreshToken` sang JavaScript).
   - Sửa dữ liệu trong WebView (`Lịch`, `Mục tiêu`, `Chuyên đề`, `Nhật ký`, `Chi tiêu`) tự đẩy qua Kotlin REST Client lên Firestore và cập nhật tức thì Native Tabs, Widgets & Alarms.
   - Ngược lại, tích/sửa từ Widget hay Native Tab → `WebView` đang mở nhận tín hiệu làm mới `calendar` ngay không cần reload tay.
3. **File `.apk` đóng gói sạch sẽ, không làm phình Git**:
   - `android-app/app/src/main/assets/web/` chỉ sinh lúc build bởi Gradle task `syncWebAssets` và bị loại khỏi Git nhờ `android-app/.gitignore`.

---

## Đặc tả kỹ thuật chi tiết

### 1. `[MODIFY]` `android-app/app/build.gradle.kts`, `android-app/.gitignore` & `[NEW]` `assets/vendor/chart.umd.min.js`
- Thêm `implementation("androidx.webkit:webkit:1.11.0")`.
- Đặt bản minified `Chart.js 4.4.3` vào `android-app/app/src/main/assets/vendor/chart.umd.min.js`.
- Thêm Gradle task `syncWebAssets` copy danh sách whitelist từ `rootProject.projectDir.parentFile`:
  - Files: `index.html`, `manifest.json`, `sw.js`, `*.js`, `*.css` (cấp root của repo `studyos-2027`) + thư mục `data/` (`tenschool-timetable.json`).
  - Đích: `src/main/assets/web/`.
  - `tasks.named("preBuild").configure { dependsOn("syncWebAssets") }`.
- Thêm `app/src/main/assets/web/` vào `android-app/.gitignore`.

### 2. `[NEW]` `NativeWebBridge.kt`, `StudyOSWebFragment.kt` & `fragment_studyos_web.xml`
- **`NativeWebBridge.kt`**:
  - Gắn qua `webView.addJavascriptInterface(bridge, "StudyOSNativeBridge")`.
  - Danh sách `@JavascriptInterface` method:
    - `isInNativeApp(): Boolean` → luôn trả `true`.
    - `getAuthInfo(): String` → trả JSON `{ "paired": true|false, "uid": "...", "email": "...", "displayName": "" }` (tuyệt đối KHÔNG bao gồm `refreshToken` hay `idToken`).
    - `pullAllDocs(callbackId: String)` → chạy trên coroutine IO lấy `calendar`, `exams`, `pomodoro`, `mastery`, `resources`, `finance_settings`, `finance_incomes (+ _c*)`, `finance_expenses (+ _c*)`, `journal_settings`, `journal (+ _c*)`, `hsg_progress`, `hsg_exam_inbox`, `hsg_exam_sets_meta`, `studyos_hsg_sets_bridge` qua `FirebaseRestClient`, trả kết quả về `window.__onStudyOSNativeDocs(callbackId, json)`.
    - `pushDoc(section: String, jsonBody: String, callbackId: String)` → gọi `FirebaseRestClient.patchDoc(section, JSONObject(jsonBody))`; riêng nếu `section == "calendar"`, đồng bộ luôn vào `CalendarDocumentStore` → phát `AppSyncBus.notifyUpdated()` → cập nhật Widget & Alarm!
    - `pushChunkedList(baseName: String, itemsJson: String, settingsPayloadJson: String?, callbackId: String)` → chia mảnh `<= 700 KB` giống `sync.js` (`finPushList` / `jrnPushList`).
    - `notifyCalendarChanged()` → yêu cầu Kotlin đồng bộ lại snapshot từ `localStorage`/WebView hoặc refresh UI.
    - `openNativeTab(tabName: String)` / `openPinWidget(widgetType: String)` / `openExternalUrl(url: String)`.
- **`StudyOSWebFragment.kt`**:
  - Cấu hình `WebViewAssetLoader.Builder().addPathHandler("/assets/", AssetsPathHandler(requireContext())).build()`.
  - Trong `WebViewClient.shouldInterceptRequest`:
    - Nếu URL thuộc `https://appassets.androidplatform.net/` → giao cho `assetLoader.shouldInterceptRequest(url)`.
    - Nếu URL chứa `cdn.jsdelivr.net/npm/chart.js` → trả về `WebResourceResponse("application/javascript", "UTF-8", assets.open("vendor/chart.umd.min.js"))` để biểu đồ chạy 100% offline.
    - Xử lý `shouldOverrideUrlLoading`: link nội bộ `appassets.androidplatform.net` giữ trong WebView; link ngoài (`youtube.com`, `facebook.com`, `tenschool.vn`, `hsg_toan_tphcm`, `drive.google.com`) mở bằng `DeepLinkHelper.openWebInCustomTabs(...)`.
  - Hỗ trợ `WebChromeClient.onShowFileChooser` kết nối `ActivityResultContracts.StartActivityForResult` để chọn ảnh OCR/nhập file `.json` từ máy.
  - Thanh công cụ gọn đầu tab (`Chuyên đề`, `Focus`, `Biểu đồ`, `Nhật ký`, `Chi tiêu`, `TKB TENS`) gọi `webView.evaluateJavascript("window.switchTab && window.switchTab('...')", null)` + nút `↻` reload khi cần.
  - Xử lý nút Back (`OnBackPressedCallback`): nếu trong WebView có modal đang mở hoặc `canGoBack()`, đóng modal/back trước khi thoát Tab.

### 3. `[MODIFY]` [`sync.js`](../../sync.js), [`widget-studio.js`](../../widget-studio.js) & [`index.html`](../../index.html)
- **Refactor đầu [`sync.js`](../../sync.js) dùng Dynamic Import khi không chạy trong Native Bridge**:
  - Thay static `import { ... } from 'https://www.gstatic.com/...'` bằng helper `loadFirebaseSdk()` dùng `await import(...)` **chỉ gọi khi không có `window.StudyOSNativeBridge?.isInNativeApp?.()`**. Nhờ vậy:
    - Trên trình duyệt Web thường (PC/Mobile Chrome): hoạt động y hệt 100%, không đổi logic Firebase.
    - Bên trong Android `StudyOSWebFragment`: không gửi bất kỳ request nào tới `gstatic.com`, mở cực nhanh và hoạt động ngay cả khi offline hoàn toàn!
  - Thêm nhánh **Native Bridge Sync Mode** trong `sync.js`:
    - Khi có `window.StudyOSNativeBridge?.isInNativeApp?.()`: hiển thị trạng thái tài khoản từ `getAuthInfo()`, gọi `pullAllDocs(...)` khi khởi tạo/bấm `↻ Đồng bộ`, đẩy thay đổi qua `pushDoc(...)` & `pushChunkedList(...)`, và lắng nghe `window.__onStudyOSNativeCalendarUpdated` từ Kotlin để cập nhật `state` + `renderCalendar()` tức thì.
- **Cập nhật [`widget-studio.js`](../../widget-studio.js)**:
  - Khi `window.StudyOSNativeBridge?.isInNativeApp?.()` là `true`: trong modal `📱 Widget Android`, thay nút tải APK thành nút **`📌 Ghim Widget này ra màn hình chính`** gọi `window.StudyOSNativeBridge.openPinWidget(previewType)`.
- Tăng `?v=N` trong `index.html`.

### 4. `[MODIFY]` [`.github/workflows/build-android-apk.yml`](../../.github/workflows/build-android-apk.yml)
- Đảm bảo trigger khi cập nhật code Web ảnh hưởng APK (hoặc chạy `workflow_dispatch` + `push` trên `main` khi sửa `android-app/**`, `*.js`, `*.css`, `index.html`, `data/tenschool-timetable.json`).
- Xác nhận bước `./gradlew testDebugUnitTest --no-daemon` và `./gradlew assembleRelease --no-daemon` chạy `syncWebAssets` đóng gói chuẩn `StudyOS-2027.apk` lên GitHub Release `android-latest`.

### 5. `[NEW]` `NativeWebBridgeTest.kt`
- Kiểm tra `getAuthInfoJson()` không bao giờ chứa key `refreshToken`, `rt`, hay `idToken`.
- Kiểm tra hàm chia mảnh `chunkItemsByUtf8Bytes()` cắt đúng dưới `700 KB`.

---

## Kế hoạch kiểm thử (Verification Plan)

### Kiểm thử tự động
```bash
# 1. Phía Web
node --check sync.js
node --check widget-studio.js
node --check app.js
node scripts/test-widget-bridge.mjs
node scripts/test-goals-journal.mjs
node scripts/test-finance.mjs

# 2. Phía Android
cd android-app
./gradlew testDebugUnitTest --no-daemon
./gradlew assembleDebug --no-daemon
unzip -l app/build/outputs/apk/debug/app-debug.apk | grep -E "assets/web/index.html|assets/vendor/chart.umd.min.js"
```

### Kiểm thử thủ công & CI
1. Chạy HTTP server kiểm tra Web thường trên Desktop `1280×800` & Mobile `360×800`: Firebase dynamic import hoạt động chuẩn, 0 lỗi Console, 0 tràn ngang.
2. Push xong theo dõi `gh run list --workflow=build-android-apk.yml` cho tới khi CI xanh 100% và Release `android-latest` cập nhật `StudyOS-2027.apk`.
