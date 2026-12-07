# StudyOS 2027

Trang web cá nhân quản lý lịch học, theo dõi luyện đề, bấm giờ thi, Pomodoro, sổ tay lỗi sai và bản đồ làm chủ chuyên đề cho học sinh lớp 12A2 ôn thi **HSG Toán TP.HCM (26/01/2027)** và **TN THPT 2027 (Toán, Vật lí, Hóa học)**.

- **Trang chạy live (GitHub Pages từ `main`)**: `https://baobaby0612-bot.github.io/studyos-2027/`
- **Hệ sinh thái liên kết**: Dùng chung dự án Firebase (`studyos-2027-9e79b`) và cùng origin `https://baobaby0612-bot.github.io/` với repo chị em `baobaby0612-bot/hsg_toan_tphcm` (`/home/antigravity/baobaby0612-bot/hsg_toan_tphcm`).

> **BẮT BUỘC Ở MỌI PHIÊN LÀM VIỆC MỚI**: Đọc file này đầu tiên trước khi sửa bất kỳ dòng code nào. Khi chủ dự án đưa ra yêu cầu chỉnh sửa, thói quen, sở thích hoặc quy tắc mới trong lúc làm việc, phải tự động bổ sung/cập nhật vào mục `## Ghi chú & Quy tắc tích lũy từ chủ dự án` (và `## Bản đồ mã nguồn` nếu có file/module mới) trong cùng lần commit.

---

## Stack & Kiến trúc

- **Thuần Static Web**: HTML5 + CSS3 + Vanilla JavaScript (ES5/ES6+, không build step, không bundler, không framework).
- **Thư viện qua CDN**:
  - Chart.js `4.4.3` (`cdn.jsdelivr.net`) cho biểu đồ phong độ và phân tích lỗi sai.
  - Google Fonts (`Inter`, `Be Vietnam Pro`, `JetBrains Mono`).
  - Firebase Modular SDK `10.12.2` (`gstatic.com`) trong `sync.js` (`type="module"`).
  - YouTube IFrame API (tải động trong `music.js`).
- **Lưu trữ cục bộ**:
  - `localStorage` key `studyos_2027_v1` (`STORAGE_KEY` trong `app.js`).
  - `localStorage` keys cục bộ theo máy: `studyos_cal_view_mode_v1` (góc nhìn lịch `'day' | '3day' | 'week'`), Gemini AI (`studyos_gemini_api_key`, fallback đọc `hsg_gemini_api_key`, và `studyos_gemini_model`) và bộ chống bắn trùng thông báo (`studyos_reminders_fired_v1`) — **tuyệt đối tách khỏi `state`**, không đồng bộ Firestore, không xuất `.json`.
  - `IndexedDB` database `studyos_pomo_media_v1` (object store `wallpapers`) lưu ảnh/video nền chất lượng gốc cho Pomodoro.
- **PWA & Thông báo**:
  - `manifest.json` + Service Worker `sw.js` ở gốc dự án (`install`, `activate`, `notificationclick`; không đăng ký `fetch` handler để không cache đè `?v=N` trên GitHub Pages).
- **Đồng bộ đám mây (Firebase Auth Google + Firestore)**:
  - Đường dẫn Firestore: `users/{uid}/studyos/{section}`.
  - Các document của StudyOS hiện tại: `calendar`, `exams`, `pomodoro`, `mastery`, `resources`.
  - Các document của repo chị em `hsg_toan_tphcm` nằm cùng collection `users/{uid}/studyos/`: `hsg_progress` (kèm `topicSummary`), `hsg_exam_inbox` (hộp thư đề thi thử đẩy sang StudyOS), `hsg_custom_problems`, `hsg_diagrams`.
- **Triển khai**: GitHub Pages phục vụ trực tiếp từ nhánh `main`. Không cần build, nhưng bắt buộc tăng tham số `?v=N` trong `index.html` mỗi khi sửa CSS hoặc JS để trình duyệt xóa cache cũ.

---

## Bản đồ mã nguồn (Where things are)

| Khu vực | File | Vai trò & Điểm cần đọc trước |
|---|---|---|
| Khung ứng dụng & Script order | `index.html` | App shell, sidebar 5 tab (`Hôm nay`, `Lịch tuần & TKB`, `Chuyên đề & Luyện đề`, `Focus & Thi thử`, `Biểu đồ phong độ` — đã gỡ `Bảng luyện đề` & `Sổ tay lỗi sai`), Khóa học & Tài nguyên, sao lưu/sync, các view (`calendar`, legacy `timer`, `pomodoro`, `analytics`), các modal (`modal-task-view`, `modal-task`, `modal-tkb`, `modal-school-slot`, `modal-school-matrix`, `modal-exam`, `modal-confirm`), toast. Thứ tự load script cuối file: `calendar-layout.js` → `app.js` → `mastery-store.js` → `resources.js` → `automation.js` → `pomodoro.js` → `music.js` → `mastery.js` → `reminders.js` → `sync.js` (`type="module"`). |
| Engine xếp chồng Lịch kiểu Google Calendar | `calendar-layout.js` | Expose `window.StudyOSCalendarLayout` (cùng `module.exports` cho Node unit test): thuật toán phân cụm liên thông → chia đợt sóng bậc thang (`cascadeThresholdMin: 30`, `anchorThresholdMin: 45`, `minGapMin: 20`) → chia cột gối đầu (`overlapExpandFactor: 1.5`) cho cả `fixedTkb` và `tasks`; tính `leftPct`, `widthPct`, `exposedWidthPct`, `zIndex` (`12..36`), `isOverlapped`, `isCovered`, `isNarrow`, `expandLeft` và `groups`. |
| Lõi ứng dụng, Lịch tuần, Đề thi, Chi tiết đề, Biểu đồ | `app.js` | Chứa global `state`, `STORAGE_KEY`, `SUBJECTS`, `SCHOOL_SUBJECTS_CATALOG`, `SCHOOL_PERIODS`, `getDefault12A2Schedule()`, `TN_CONFIG`, `TF_SCORES`, `saveState()`, `loadState()`, `askConfirm()`, `showToast()`, `uid()`, `escapeHtml()`, `normalizeUrl()`, `jumpCalendarToDate()`, `applyScannedExamToModal()` (tách riêng `mistakes` & `comment` + nối dòng + fallback `notes`), `window.StudyOSModalStack` (quản lý `z-index` động từ `500` cho mọi modal tĩnh/động + tự đóng mobile drawer + chuẩn hóa `Esc`), `window.hardenVietnameseTextInputs()` & `window.bindImeSafeInput()` (chống lỗi gõ VNI `"DĐề"`), kéo-thả/resize Lịch tuần, xếp chồng trùng giờ qua `StudyOSCalendarLayout` (gộp `fixedTkb` + `dayTasks`, giữ `school-slot` ở `z-index: 6`), 3 góc nhìn `Ngày / 3 ngày / Tuần` (`CAL_VIEW_MODE_KEY = 'studyos_cal_view_mode_v1'`, `calendarAnchorDate`, giữ `currentWeekStart = getMonday(calendarAnchorDate)`, click tiêu đề ngày `.cal-day-head[data-zoom-date]` phóng to), Mobile Tap-to-Peek (`#cal-peek-bar`) & huy hiệu cụm trùng `⚡N` (`#modal-overlap-list`), vạch giờ hiện tại, TKB 12A2 (bảo toàn `reminder` khi lưu ma trận), TKB cố định (`window.openTkbModal`, chỉnh nhắc trực tiếp trên `#tkb-list`), bộ chọn nhắc lịch trên `#modal-task` & `#modal-task-view` & `#modal-school-slot`, badge nhắc `.cal-rem-badge` & phát `studyos:reminders-updated`, Modal Đề thi, Quản lý Loại đề (`openExamModal`, `openManageExamCatsModal`, Gộp loại đề 1 chạm `mergeExamCategories`) & Quản lý Nguyên nhân mất điểm chung mọi môn (`state.errorReasons`, `#modal-error-reasons`, `window.StudyOSErrorReasons`, `getErrorReasons`, `getAllKnownErrorReasons`, phát `studyos:error-reasons-changed`), bảo toàn `masteryRef` & `hsgInboxId`, banner `#exam-mastery-link-banner`, phát `studyos:exam-saved` & `studyos:exam-deleted`, Popup Chi tiết Đề thi & Lỗi sai (`#modal-exam-detail`, `window.openExamDetailModal` cho đề đã chấm / chờ chấm / chưa làm), shim an toàn `renderExamsTable()` / `renderMistakes()` & redirect `switchTab('exams' | 'mistakes')`, expose `window.extractWrongItemsFromExam`, Biểu đồ phong độ tách/gộp theo loại đề & `window.openAnalyticsForCategory()`, Xuất/Nhập `.json` (bảo toàn `settings.reminders` & `errorReasons`). |
| Engine lõi Cây Chuyên đề 4 tầng, Bộ đề & Đồng bộ 2 chiều | `mastery-store.js` | Expose `window.StudyOSMastery`: quản lý cây đệ quy tối đa 4 tầng (`MAX_DEPTH = 4`) trên `state.mastery` với 3 loại node `nodeKind` (`'topic' | 'exam_set' | 'exam'`), migration & chuẩn hóa `ensureState()` (lắng nghe `studyos:synced`, `studyos:exam-saved`, `studyos:exam-deleted`), bộ phân loại tiếng Việt an toàn sách lai (`classifyNodeKind`), truy vấn cây (`findNode`, `getNodePath`, `getSubtreeHeight`, `walkSubject`, `getAllLeaves`), rollup 4 tầng (`getNodeMetrics`, `getSubjectMetrics` cho `%`, `derivedLevel`, `derivedStatus`, `totalSeconds`, `examCount`, `examDoneCount`, `examPendingCount`, `examAvgScore`, `examBestScore`, `isHybrid`), đồng bộ 2 chiều Bộ đề (`getLinkedExam`, `suggestLevelFromScore`, `suggestNextExamNameInSet`, `resolveExamContext`, `ensureExamCategoryForNode`, `syncExamToMasteryNode`, `unlinkDeletedExam`, `setNodeKind`, `convertSubtreeToExamSet`, `generateBatchExams`, `clearCategoryReferences`), đột biến (`addNode`, `updateNode`, `deleteNode`, `moveNodeOrder`, `moveNodeToPosition` hỗ trợ reorder + reparent & tự đồng bộ `masteryRef.setNodeId` qua `syncMovedExamRefs`, `reparentNode`) & quy tắc đồng bộ `status ↔ level`, bộ nhập mục lục thụt lề 4 tầng nhận diện Sách lai & tự sinh Loại đề (`normOutlineName`, `parseIndentedOutline` duyệt bottom-up + top-down, `mergeOutlineTree`), phát `studyos:mastery-changed`. |
| Quản lý Khóa học, Tài nguyên & Bookmarklet (A2) | `resources.js` | Render động mục Khóa học & Tài nguyên trên sidebar từ `state.resources` (seed 6 mục mặc định), modal `#modal-resources` (Thêm/Sửa/Xóa/Sắp xếp link đơn & nhóm link, tab Bookmarklet `📌 Lưu về StudyOS`), bộ nhận `?quickAdd=clip` & `?quickAdd=exam` (mở thẳng Lịch sử đề trong `Chuyên đề & Luyện đề`, fallback từ `hsg_toan_tphcm`), modal `#modal-quick-clip`, expose `window.getResourceLinksFlat()` và `window.openQuickClipModal()`. |
| Smart Paste Lịch học (A3) & Trợ lý AI Gemini (C1 + C2) | `automation.js` | Modal `#modal-smart-schedule` đồng nhất 3 nguồn TKB (Group FB gỡ link `l.facebook.com` + NFD, copy-paste Web TKB giữ link `text/html` & tách block nhiều dòng, dán/tải ảnh lịch OCR kèm Prompt 0đ), chip lọc theo kênh, lưu quy tắc khóa học (`state.settings.smartScheduleRules`), tự phát hiện buổi đã có trên lịch, và cảnh báo `⚠ Trùng giờ` (12A2 + Cố định + Task); bộ gọi Gemini API cục bộ (`#modal-gemini-settings`, API key chỉ nằm trong `localStorage`, fallback `hsg_gemini_api_key`), thanh **C1 Quét ảnh bảng điểm** `#exam-ai-scan-bar` (`Ctrl+V` dán ảnh + Copy Prompt/Dán JSON đọc cả ghi chú lỗi sai `"mistakes"` & nhận xét `"comment"` bên cạnh bảng điểm → `applyScannedExamToModal`), và modal hợp nhất **📥 Nhập mục lục 2 Tab** `#modal-ai-syllabus` (*Tab 1 mặc định*: `📋 Dán mục lục nhanh (Thụt lề)` hỗ trợ `Tab`/`Shift+Tab` + chuyển sang AI; *Tab 2*: `✨ AI tách từ ảnh / văn bản`, `Ctrl+V` ảnh từ Tab 1 tự chuyển sang Tab 2, Gemini API & Copy Prompt 0đ schema `"kind"` & `"duration"` nhận diện Sách lai, cây xem trước đệ quy tick cascade/đổi chip `📚 CĐ` ↔ `🗂 Bộ đề` ↔ `📝 Đề`, gộp qua `StudyOSMastery.mergeOutlineTree`). Expose `window.StudyOSAuto` (`getBusyIntervalsForDate`, `findConflicts`, `parseVietnameseScheduleText`, `openSmartScheduleModal`, `unwrapTrackingUrl`, `convertClipboardHtmlToRichText`, `findDuplicateCalendarTask`, `getSmartScheduleRules`, `saveSmartScheduleRules`, `getGeminiConfig`, `saveGeminiConfig`, `extractJsonFromText`, `openGeminiSettingsModal`, `openAiSyllabusModal`, `openImportOutlineModal`). |
| Focus & Thi thử | `pomodoro.js`, `pomodoro.css` | Thay tab `timer` cũ bằng chế độ Focus/Break + Thi thật (`cleanupLegacyExamTimerTab`), hỗ trợ `window.startExamTimerForMasteryNode()`, `window.startStandaloneExamTimer()`, `window.startFocusForStandaloneExam()`, `window.getActiveExamMasteryRef()`, `window.clearActiveExamMasteryRef()`, `window.getExamTimerSnapshot()`, `window.completeExamTimerOnSubmit()`, bảng Tasks đồng bộ 2 chiều hoàn toàn với cây Chuyên đề 4 tầng (`state.mastery`, thanh chọn Môn + `⚡ Việc nhanh`, tiến độ theo môn, cây Accordion 4 cấp hiển thị `exam_set` `🗂 X/Y đề` & `exam` `📝 điểm/⏳/—` + nút `⏱`/`▶`, Breadcrumb Detail có hộp `.pt-exam-detail-card`, cộng dồn giây trực tiếp qua `StudyOSMastery.creditSeconds`, modal `#modal-pomo-move-to-mastery` chuyển việc cũ sang Chuyên đề bảo toàn giờ học & subtasks, expose `window.startFocusForMasteryNode` & `window.startFocusForCalendarTask`), Daily Challenge, Focus Streak Calendar, hình nền IndexedDB, chuông Web Audio êm dịu & thông báo desktop. |
| Nhạc nền YouTube | `music.js` | Trình phát YouTube IFrame ẩn trong Pomodoro, lưu playlist & tiến độ nghe vào `state.pomodoro.music`. |
| Màn hình Hôm nay & Tab thống nhất Chuyên đề & Luyện đề | `mastery.js`, `mastery.css` | Inject tab `Hôm nay` (`view-today`, gồm 3 nút hành động nổi bật trên cùng `Lịch tuần` / `Focus` / `Thêm việc`, đếm ngược, Mục tiêu hôm nay, Lịch trình hôm nay có 2 chip ẩn/hiện độc lập `Tiết trường` & `TKB cố định` lưu qua `todayShowSchoolTkb` / `todayShowFixedTkb`, badge nhắc lịch `.today-rem-badge` & nhấn `[TKB]` mở `#modal-tkb`, widget HSG `.today-hsg-card` đặt cuối, đã bỏ hộp đề chờ chấm để tập trung) và tab thống nhất **`Chuyên đề & Luyện đề`** (`view-mastery`, đặt ngay sau `Lịch tuần & TKB`) với thanh chuyển 2 góc nhìn `#mastery-subview-switch`: **(1) `🌳 Cây Chuyên đề & Bộ đề`**: cây đệ quy 4 tầng, kéo thả Pointer Events trên tay cầm `⋮⋮` (`.mastery-drag-handle`, hỗ trợ reorder cùng cấp, reparent vào trong 3 vùng 28%/44%/28%, ghost card, auto-scroll, hover-to-expand 650ms, chặn >4 cấp & bàn phím `↑`/`↓`), accordion không tự bung mục chưa có con, khung thêm mục con gọn mặc định (`+ Thêm mục con` & `📥 Nhập mục lục`), chấm Pomodoro, Focus `⏱`, tìm kiếm IME-safe, lọc loại & mức độ, nút `📥 Nhập mục lục` (mở modal 2 tab), `+ Bộ đề nhanh`, nút `+ Thêm đề`/`+ Đề` ngay cạnh `📊 Biểu đồ` trên Bộ đề (gắn `masteryRef.createInSet` chỉ tạo node khi bấm Lưu), chế độ **Lưới nhanh `01..40`**, Sách lai, panel 6 chuyên đề HSG, và khối **`📝 Đề lẻ / Ngoài sách`** (`#mastery-standalone-exams-block`) tự gom đề ngoài sách theo `Loại đề` (kèm `+ Thêm đề` cạnh `📊 Biểu đồ`) ở cuối mỗi môn; **(2) `📋 Lịch sử đề đã làm`** (`#mastery-history-pane`, kèm pill `⏳ N`): thẻ đề đồng bộ, lọc Môn + `⏳ Chờ chấm` + Loại đề (`⚙ Loại đề` giữ trọn Gộp loại đề 1 chạm) + Nguyên nhân mất điểm (`getAllKnownErrorReasons`) + Mức độ `NB/TH/VDT/VDC`, tìm kiếm IME-safe, chuyển *Mới nhất* ↔ *Gom theo Bộ đề / Loại đề* (kèm `+ Thêm đề` cạnh `📊 Biểu đồ`); cùng `#modal-mastery-node-edit`, bridge `#modal-exam-submit-bridge`, `#modal-auto-review`, và expose `window.openMasteryHistoryView()`, `window.refreshUnifiedExamsView()`, `window.jumpToMasteryNode()`, `window.openGradeModalForMasteryExamNode()`, `window.openExamDetailForMasteryNode()`, `window.openMasteryNodeEditModal()`, `window.deleteMasteryNodeWithConfirm()`. |
| Engine Thông báo Lịch học PWA | `reminders.js`, `reminders.css` | Expose `window.StudyOSReminders` (và `module.exports` cho Node test): đăng ký `sw.js`, quản lý `state.settings.reminders` (mặc định báo trước 15 phút cho Tasks & TKB cố định, tiết trường 12A2 mặc định tắt), vòng lặp quét lịch 15 giây + `visibilitychange` + grace window 5 phút, chống bắn trùng cục bộ `studyos_reminders_fired_v1` (tự dọn >24h), bắn 3 lớp thông báo (OS Notification ưu tiên `swRegistration.showNotification` + Banner nổi `#reminder-banner-stack` có nút `▶ Focus` / `⏰ +5p` / `📅 Xem` / `✕` + chuông Web Audio), helper picker dùng chung (`getPickerState`, `buildReminderPickerOptionsHtml`, `syncPickerDom`, `readPickerDom`, `formatReminderBadgeText`, `formatReminderReadable`), gắn nút `🔔 Nhắc lịch` lên `#view-calendar .header-right` & modal `#modal-reminder-settings` (cấp quyền, preset + tùy chỉnh 0..720p, bật/tắt theo nguồn, âm thanh & Test thông báo, danh sách *Lịch sắp nhắc hôm nay*). |
| Service Worker PWA | `sw.js` | Service Worker gọn nhẹ ở gốc dự án: lắng nghe `install` (`skipWaiting`), `activate` (`clients.claim`) và `notificationclick` (focus/mở app + gửi `studyos:reminder-click`). Tuyệt đối không đăng ký `fetch` handler để tránh cache đè `?v=N`. |
| Đồng bộ Firebase & Mobile Shell | `sync.js` | Đăng nhập Google, đồng bộ 2 chiều real-time Firestore (`pushAllToCloud`, `scheduleCloudPush`, `onSnapshot`), đồng bộ `errorReasons` trong doc `exams`, đọc `hsg_progress` (cache `hsgTopicSummaryCache`, phát `studyos:hsg-synced`) & tự nhập `hsg_exam_inbox` (chống trùng qua `importedHsgInboxIds`), wrap `window.saveState`, phát sự kiện `studyos:synced`, tạo nút menu nổi `☰` trên mobile (dùng event delegation trên `.nav-menu`) và đồng bộ cuộn ngang 3 tầng Lịch tuần (`initMobileCalendarSync`, chỉ auto-scroll tới `.today-col` khi ở chế độ `'week'`). |
| Giao diện nền tối & Component | `style.css` | Hệ biến màu `--bg-root`, `--bg-sidebar`, `--bg-card`, `--accent`, màu pastel các môn `--sub-hsg`, `--sub-toan`, `--sub-ly`, `--sub-hoa`, layout, bảng, modal (gồm `#modal-exam-detail`, `#modal-error-reasons`, `#modal-overlap-list`), `#cal-view-switch`, PC Hover Peek & `#cal-peek-bar`, combobox. |
| Giao diện Mobile (`360px+`) | `mobile.css` | Style cho hộp Cloud Sync và toàn bộ rule `@media (max-width: 960px)` tối ưu cho điện thoại màn hẹp (ví dụ Oppo Reno11 5G, `360px`), bao gồm `#mastery-subview-switch`, khối Đề lẻ, thẻ Lịch sử đề và layout Lịch `Ngày / 3 ngày / Tuần` (0 cuộn ngang ở `Ngày` & `3 ngày`). Lưu ý `mastery.css` load sau `mobile.css` nên các rule responsive của tab Chuyên đề/Lịch sử cũng cần đặt ở cuối `mastery.css`. |
| PWA Metadata | `manifest.json` | Cấu hình tên app, icon SVG inline và chế độ `standalone`. |
| Kế hoạch nâng cấp theo Phase | `docs/plans/megaplan-studyos-upgrade.md` | Tổng hợp lộ trình 6 Phase (`phase-1-*.md` đến `phase-6-*.md` — đã hoàn tất 6/6 Phase), hợp đồng dữ liệu liên module và prompt mở phiên chuẩn cho từng Phase. |
| Kế hoạch Cây Chuyên đề 4 tầng & Đồng bộ Pomodoro | `docs/plans/megaplan-mastery-pomodoro-sync.md` | Lộ trình 4 Phase v2 (`sync-phase-1-*.md` đến `sync-phase-4-*.md` — đã hoàn tất 4/4 Phase): nâng cấp Chuyên đề lên cây đệ quy 4 tầng (Sách/Khóa → Chương → Dạng/Bài → Mục nhỏ), đồng bộ 2 chiều hoàn toàn với bảng Tasks bên Pomodoro Timer và nhập nhanh mục lục thụt lề / AI 4 tầng. |
| Kế hoạch Hợp nhất Bộ đề luyện thi & Sách lai vào Chuyên đề | `docs/plans/megaplan-mastery-exam-sets.md` | Lộ trình 5 Phase (`exam-phase-1-*.md` đến `exam-phase-5-*.md` — đã hoàn tất 5/5 Phase): hợp nhất Bộ đề / Sách luyện đề (Lưới 01..40, tạo nhanh N đề, chuyển đổi dữ liệu cũ) & Sách lai vào Bản đồ Chuyên đề, đồng bộ 2 chiều 100% với Bảng luyện đề, Sổ tay lỗi sai, Biểu đồ phong độ, Focus & Thi thật, AI Tách mục lục và Phase 5 kiểm tra tổng toàn diện + sửa lỗi phát sinh. |
| Kế hoạch Hợp nhất Luyện đề, Popup Chi tiết & Thông báo Lịch học PWA | `docs/plans/megaplan-unified-exams-reminders.md` | Lộ trình 5 Phase (`uni-phase-1-*.md` đến `uni-phase-5-*.md` — đã hoàn tất 5/5 Phase): Phase 1 (Popup `#modal-exam-detail` + gỡ tab `Sổ tay lỗi sai`), Phase 2 (gộp trọn `Bảng luyện đề` vào tab thống nhất `Chuyên đề & Luyện đề`), Phase 3 (Service Worker `sw.js` + Engine Thông báo Lịch học PWA `reminders.js`), Phase 4 (chỉnh giờ nhắc từng lịch + bảo toàn TKB 12A2 + badge lịch tuần & Hôm nay), và Phase 5 (kiểm tra tổng toàn diện 10 hạng mục QA trên Desktop `1280×800` & Mobile `360×800`, 0 lỗi Console & 0 tràn ngang). |
| Kế hoạch Nâng cấp UX Chuyên đề – Luyện đề, Kéo thả, Quản lý Lỗi sai & AI | `docs/plans/megaplan-ux-polish-workflow.md` | Lộ trình 5 Phase (`ux-phase-1-*.md` đến `ux-phase-5-*.md` — đã hoàn tất 5/5 Phase): Modal `z-index` Stack + chống lỗi gõ VNI `"DĐề"`, nút `+ Thêm đề` cạnh `📊 Biểu đồ` + gọn Mobile + gộp `📥 Nhập mục lục` 2 tab, kéo thả `⋮⋮` sắp xếp & đổi nhánh PC/Mobile, quản lý 1 danh sách `Nguyên nhân mất điểm` chung + AI đọc ghi chú bảng điểm, và Phase 5 kiểm tra tổng toàn diện 10 hạng mục QA (0 lỗi Console, 0 tràn ngang Desktop `1280×800` & Mobile `360×800`). |
| Kế hoạch Nâng cấp Lịch học kiểu Google Calendar | `docs/plans/megaplan-calendar-google-overlap.md` | Lộ trình 3 Phase (`cal-phase-1-*.md` đến `cal-phase-3-*.md` — đã hoàn tất 3/3 Phase): Engine xếp chồng bậc thang + gối đầu (`calendar-layout.js`), gộp `TKB cố định` + `Nhiệm vụ` nền đặc tách lớp, 3 góc nhìn `Ngày / 3 ngày / Tuần` lưu theo máy, PC Hover Peek + Mobile Tap-to-Peek + huy hiệu `⚡N` (`#modal-overlap-list`), và Phase 3 kiểm tra tổng toàn diện 10 hạng mục QA (0 lỗi Console, 0 tràn ngang Desktop `1280×800` & Mobile `360×800`). |

---

## Quy tắc dữ liệu, đồng bộ & bảo mật (Bất biến)

1. **Không đổi khóa dữ liệu cũ**:
   - Tuyệt đối giữ nguyên `STORAGE_KEY = 'studyos_2027_v1'` và các key gốc trong `state`: `settings`, `fixedTkb`, `schoolSchedule`, `schoolDayTasks`, `examCategories`, `errorReasons`, `tasks`, `goals`, `exams`, `pomodoro`, `mastery`, `resources`.
   - Mọi tính năng mới chỉ được bổ sung field mới kèm giá trị mặc định an toàn trong `loadState()` / `ensure*State()`, tương thích ngược 100% với dữ liệu đã lưu trên trình duyệt, Firestore và file sao lưu `.json`.
2. **An toàn khi đồng bộ Firestore (chống thiết bị cũ ghi đè)**:
   - `sync.js` đang ghi từng section bằng `setDoc(...)` không có `{ merge: true }`. Nếu mở rộng domain dữ liệu hoàn toàn mới (như `resources` hay `hsg_exam_inbox`), hãy lưu vào **document riêng** trong `users/{uid}/studyos/<section>` để một tab cũ chưa reload trên điện thoại không vô tình xóa mất dữ liệu mới.
   - Mọi document Firestore phải luôn giữ kích thước dưới `MAX_DOC_BYTES` (`850 KB`), cắt gọn `dataUrl` quá lớn trước khi push như cách `buildCalendarPayload()` đang làm.
3. **Sao lưu & Khôi phục `.json`**:
   - Chức năng Nhập `.json` trong `app.js` phải bảo toàn đầy đủ tất cả mảng/object dữ liệu của các module và phát sự kiện `window.dispatchEvent(new CustomEvent('studyos:synced'))` sau khi khôi phục để mọi module tự render lại.
4. **Kiến trúc module hóa**:
   - Các cụm tính năng mới lớn nên đặt thành file JS IIFE riêng (giống `mastery.js`, `music.js`) thay vì dồn hết vào `app.js` (đã > 3.200 dòng). Các module này lắng nghe `studyos:synced` và tự khởi tạo sau `DOMContentLoaded`.
5. **Cache-busting bắt buộc**:
   - Mỗi lần sửa bất kỳ file `.css` hoặc `.js` nào, luôn tăng `?v=N` tương ứng trong `index.html`.
6. **Bảo mật khóa API & chống XSS**:
   - Các khóa bí mật cá nhân (như Gemini API Key nếu người dùng nhập để chạy AI) **chỉ lưu trong `localStorage`**, tuyệt đối **không** đẩy lên Firestore, **không** đưa vào file `.json` xuất ra, và **không** commit vào Git.
   - Mọi chuỗi người dùng nhập khi ghép vào HTML template phải đi qua `escapeHtml(...)`. Mọi liên kết ngoài phải đi qua `normalizeUrl(...)` và dùng `rel="noopener noreferrer"`.

---

## Quy tắc Giao diện & Trải nghiệm (Design & UX)

- **Đồng nhất Dark Pastel**: Dùng đúng hệ CSS variables trong `style.css` (`--bg-root: #111216`, `--bg-card: #1c1d24`, `--accent: #9f85f7`, pastel môn học `--sub-hsg`, `--sub-toan`, `--sub-ly`, `--sub-hoa`). Không pha trộn nền sáng lạc tông.
- **Ngôn ngữ**: Toàn bộ giao diện, thông báo, nút bấm viết bằng tiếng Việt tự nhiên, ngắn gọn, dễ hiểu.
- **An toàn bộ gõ tiếng Việt (Vietnamese IME)**: Với các ô nhập tìm kiếm/lọc gõ trực tiếp (`input`), luôn kiểm tra `if (!e.isComposing)` và bắt thêm sự kiện `compositionend` để không bị nhảy/vỡ dấu khi gõ Telex/VNI.
- **Hộp thoại chuẩn của app**: Luôn dùng `askConfirm(...)` và `showToast(...)` thay cho `confirm()`, `alert()`, `prompt()` mặc định của trình duyệt.
- **Responsive Mobile-first (`360px+`)**: Mọi modal, thanh công cụ, danh sách mới đều phải kiểm tra không bị tràn ngang ở chiều rộng `360px` và có rule phù hợp trong `mobile.css` / CSS thành phần.
- **Ưu tiên tự quản lý & tự động hóa**: Tránh hardcode cố định các danh sách cá nhân (khóa học, tài nguyên, chuyên đề, dạng toán); ưu tiên thiết kế công cụ để chủ dự án tự thêm/sửa/xóa và tự động hóa tối đa (dán nhanh nhiều dòng, tách lịch tự động, đồng bộ liên ứng dụng, hỗ trợ AI).

---

## Kiểm thử trước khi hoàn thành (Verification)

1. Chạy `node --check <file.js>` cho mọi file JS vừa tạo hoặc chỉnh sửa — không được có lỗi cú pháp.
2. Kiểm tra lại `index.html` đã gắn đủ script/CSS mới và tăng `?v=...` cho mọi file vừa sửa.
3. Chạy HTTP server cục bộ (ví dụ `python3 -m http.server`) kiểm thử các luồng vừa sửa trên cả kích thước Desktop và Mobile (`360px`), đảm bảo:
   - Không có lỗi JavaScript trong Console.
   - Không có thanh cuộn ngang / vỡ layout ở `360px`.
   - Reload trang (F5) vẫn giữ nguyên dữ liệu trong `localStorage` và Xuất/Nhập `.json` hoạt động chuẩn.

---

## Quy trình triển khai nhiều Phase (`docs/plans/`)

- **Khi lập kế hoạch (`/plan`)**: Trước khi chốt bất kỳ kế hoạch chỉnh sửa nào, luôn chủ động hỏi thật kỹ mọi điểm chưa rõ, luồng thao tác và lựa chọn thiết kế để tối ưu kết quả. Nếu công việc có khối lượng lớn, tự động chia thành nhiều Phase độc lập trong `docs/plans/` và tạo sẵn khung Prompt mở phiên tối ưu cho từng Phase; **từ nay về sau luôn bắt buộc có thêm 1 Phase cuối cùng chuyên kiểm tra tổng toàn diện toàn bộ tính năng, xác nhận các file ở những Phase trước đã ổn định và sửa triệt để mọi lỗi phát sinh**.
- **Mặc định sau khi chốt kế hoạch nhiều Phase**: Luôn tự động tạo bộ tài liệu Megaplan + các file Phase vào `docs/plans/`, cập nhật `AGENTS.md`, `git commit`, `git push origin main` và **in sẵn khung Prompt mở phiên của Phase 1** luôn mà **không cần hỏi xác nhận lại** (không tự bắt tay code Phase 1 ngay trừ khi chủ dự án yêu cầu rõ).
- Khi triển khai theo lộ trình nhiều Phase trong `docs/plans/` (`megaplan-studyos-upgrade.md`, `megaplan-mastery-pomodoro-sync.md`, `megaplan-mastery-exam-sets.md`, `megaplan-unified-exams-reminders.md`, `megaplan-ux-polish-workflow.md`, `megaplan-calendar-google-overlap.md`, hoặc các megaplan mới):
  1. Đọc `AGENTS.md` → file `docs/plans/megaplan-*.md` đang thực hiện → file `phase-N-*.md` / `sync-phase-N-*.md` / `exam-phase-N-*.md` / `uni-phase-N-*.md` / `ux-phase-N-*.md` / `cal-phase-N-*.md` được chỉ định (nếu liên quan cả 2 repo thì đọc thêm `../hsg_toan_tphcm/AGENTS.md`).
  2. Chỉ làm trọn vẹn đúng phạm vi Phase đang chạy, không làm lan sang Phase sau.
  3. Kiểm thử đầy đủ (`node --check`, local HTTP server trên Desktop + Mobile `360px`), tăng `?v=...` trong `index.html`.
  4. Cập nhật `AGENTS.md` (nếu có file/doc mới) và đánh dấu `- [x]` ở mục `## Trạng thái` trong file `megaplan-*.md` tương ứng.
  5. Tự động `git commit` và `git push origin main` (cả 2 repo nếu sửa cả hai), rồi in lại Prompt mở phiên của Phase kế tiếp ở cuối câu trả lời.

---

## Quy trình Git & GitHub (TỰ ĐỘNG 100%)

- **Chủ dự án không biết dùng Git / GitHub.**
- Sau khi hoàn thành và kiểm thử xong mọi chỉnh sửa, AI **bắt buộc tự thực hiện trọn vẹn toàn bộ quy trình Git**:
  1. Kiểm tra `git status` và đồng bộ sạch sẽ với `origin/main` (`git fetch origin` / `git pull --rebase origin main` khi cần).
  2. Nếu có dùng branch tạm để làm việc, phải tự gộp sạch sẽ về `main` sau khi kiểm thử xong (không bỏ dở trên branch lẻ).
  3. Chỉ `git add` các file mã nguồn/tài liệu hợp lệ của dự án (tuyệt đối không commit file tạm, file ảnh test, hay key bí mật).
  4. Tạo commit với thông điệp tiếng Anh hoặc tiếng Việt rõ nghĩa, mô tả đúng thay đổi (tránh đặt tên sơ sài như `a`, `dsa`).
  5. Tự động `git push origin main` để trang GitHub Pages tự động cập nhật bản mới nhất.
- **KHÔNG BAO GIỜ** bảo chủ dự án tự chạy lệnh `git`, tự tạo Pull Request hay tự merge branch.
- **TUYỆT ĐỐI KHÔNG** dùng `git push --force` hay sửa lại lịch sử commit đã push lên `origin/main`.
- Nếu một yêu cầu liên quan tới cả hai repo (`studyos-2027` và `hsg_toan_tphcm`), phải tự động kiểm thử, commit và push sạch sẽ **cả hai repo**.

---

## Quy tắc Tự cập nhật AGENTS.md (Living Document)

File này là tài liệu sống đồng hành xuyên suốt dự án:
- Bất cứ khi nào chủ dự án nêu thêm yêu cầu định hướng, sở thích thiết kế, quy tắc thao tác hay nhắc nhở rút kinh nghiệm (*"lưu ý..."*, *"từ nay..."*, *"đừng..."*), AI phải **tự động ghi bổ sung ngắn gọn vào mục `## Ghi chú & Quy tắc tích lũy từ chủ dự án`** ngay trong đợt commit đó.
- Khi thêm file JS/CSS mới, key `localStorage` mới hoặc document Firestore mới, phải cập nhật lại `## Bản đồ mã nguồn` và `## Stack & Kiến trúc` cho khớp thực tế.
- Giữ nội dung súc tích, không lặp ý, chỉ ghi những sự thật và quy tắc đang có hiệu lực.

---

## Ghi chú & Quy tắc tích lũy từ chủ dự án

- **Git/GitHub tự động hoàn toàn**: Chủ dự án không biết dùng GitHub — mọi thao tác branch, commit, merge và push lên `origin/main` đều do AI tự động thực hiện trọn gói.
- **Tự học và ghi nhớ quy tắc**: Khi đang làm việc mà chủ dự án yêu cầu chỉnh sửa hoặc dặn lưu ý mới, AI tự động cập nhật lại vào `AGENTS.md`.
- **Mục Khóa học & Tài nguyên**: Phải cho phép người dùng tự quản lý (Thêm / Sửa / Xóa / Sắp xếp cả link đơn lẫn nhóm khóa học nhiều link con), không để cố định cứng trong HTML.
- **Mục Bản đồ Chuyên đề**: Hỗ trợ cấu trúc cây lồng nhau tới 4 cấp (VD: Sách/Khóa học → Chương → Dạng/Bài giảng → Bài tập nhỏ), cho phép chỉnh sửa linh hoạt mọi cấp và đồng bộ 2 chiều hoàn toàn với bảng Tasks bên Pomodoro Timer (xem `docs/plans/megaplan-mastery-pomodoro-sync.md`), đồng thời đã hợp nhất hoàn chỉnh Bộ đề luyện thi & Sách lai đồng bộ 100% với Bảng luyện đề / Sổ tay lỗi sai / Biểu đồ phong độ / Focus & Thi thật (`docs/plans/megaplan-mastery-exam-sets.md`).
- **Ưu tiên tự động hóa, giảm nhập tay**: Đẩy mạnh các tính năng tự động nhập/đồng bộ dữ liệu (Bookmarklet lưu nhanh từ web khóa học & Group FB, Smart Paste tách lịch livestream, liên kết Luyện đề ↔ Chuyên đề ↔ Lịch tuần tự động xếp khe giờ trống, đồng bộ 2 chiều với app `hsg_toan_tphcm`, AI Gemini đọc ảnh bảng điểm & tách mục lục).
- **Tương thích Mobile**: Giao diện sử dụng thường xuyên trên cả PC lẫn điện thoại (~360px), mọi nâng cấp phải gọn gàng và không tràn màn hình trên mobile.
- **Triển khai theo từng Phase độc lập**: Với các đợt nâng cấp lớn, luôn tự động chia thành nhiều Phase tự hoàn chỉnh trong `docs/plans/` và tạo sẵn prompt mở phiên tối ưu cho từng Phase để tiết kiệm ngữ cảnh khi mở chat mới.
- **Luôn hỏi thật kỹ khi lập kế hoạch (`/plan`) & tự động chia Phase**: Trước khi chốt bất kỳ kế hoạch chỉnh sửa nào, luôn chủ động đặt câu hỏi thật kỹ mọi điểm chưa rõ, luồng thao tác và lựa chọn thiết kế để tối ưu kết quả; nếu công việc có khối lượng lớn thì tự động chia thành nhiều Phase độc lập trong `docs/plans/` và tạo sẵn khung Prompt mở phiên tối ưu cho từng Phase để chủ dự án copy sang chat mới.
- **Luôn có Phase cuối kiểm tra tổng toàn diện & sửa lỗi phát sinh**: Từ nay về sau, mọi kế hoạch nâng cấp chia nhiều Phase đều bắt buộc có thêm 1 Phase cuối cùng chuyên kiểm tra tổng toàn diện toàn bộ tính năng (mới + hồi quy tính năng cũ trên Desktop & Mobile 360px, JSON/Firestore), xác nhận các file ở những Phase trước đều ổn định và sửa triệt để mọi lỗi phát sinh.
- **Luôn tự động commit, push tài liệu kế hoạch lên GitHub & in sẵn Prompt Phase 1 không cần hỏi xác nhận**: Sau khi trao đổi/lập kế hoạch nhiều Phase xong, luôn tự động tạo bộ tài liệu Megaplan + các file Phase trong `docs/plans/`, cập nhật `AGENTS.md`, `git commit`, `git push origin main` và in sẵn khung Prompt mở phiên Phase 1 luôn mà không cần hỏi xác nhận lại (chỉ không tự bắt tay code Phase 1 trừ khi chủ dự án yêu cầu rõ).
- **Tab Hôm nay tối giản, tập trung vào Mục tiêu & Lịch trình**: Không hiển thị cảnh báo đề chờ nhập điểm trên tab Hôm nay; cho phép ẩn/hiện độc lập các mốc TKB trường (`todayShowSchoolTkb`) và TKB cố định (`todayShowFixedTkb`) ngay trong thẻ Lịch trình hôm nay (không ảnh hưởng Lịch tuần/Nhắc lịch), đồng thời giữ 3 nút hành động đầu trang (`Lịch tuần`, `Focus`, `Thêm việc`) to và nổi bật trên cả PC lẫn mobile.
- **Chuẩn UX Chuyên đề, Modal, VNI & Lỗi sai (`megaplan-ux-polish-workflow.md`)**: Luôn xếp tầng `z-index` modal động qua `StudyOSModalStack` để không bao giờ bị modal/drawer che; chống lỗi gõ VNI UniKey/EVKey (`"Đề"` → `"DĐề"`) trên mọi ô nhập; đặt nút `+ Thêm đề` ngay cạnh `📊 Biểu đồ` ở Bộ đề / Đề lẻ / Lịch sử đề; không tự bung mục chưa có con và thu gọn khung thêm mục con thành nút `+ Thêm mục con`; gộp nhập mục lục vào 1 nút `📥 Nhập mục lục` (modal 2 tab: Thụt lề & AI); ưu tiên kéo thả `⋮⋮` (sắp xếp cùng cấp + thả vào trong đổi nhánh) trên PC/Mobile thay nút `▲▼`; dùng 1 danh sách `Nguyên nhân mất điểm` tự quản lý chung cho mọi môn; và cho AI quét ảnh bảng điểm đọc cả ghi chú lỗi sai/nhận xét bên cạnh bảng điểm.

