# Phase 3: Gỡ "Xếp lịch ôn dạng yếu" & "Chi tiêu", Gom Modal Cài đặt trung tâm & Gộp "Dán lịch nhanh" + "TKB Toán TENS"

- **Phạm vi**:
  1. Gỡ bỏ chức năng **"Xếp lịch ôn dạng yếu"** khỏi `mastery.js` & `mastery.css`.
  2. Gỡ hoàn toàn chức năng **"Chi tiêu"** khỏi giao diện và mã nguồn (`index.html`, `app.js`, `sync.js`, xóa `finance.js`, `finance-store.js`, `finance.css`) — **giữ nguyên dữ liệu cũ** trong `localStorage` (`studyos_finance_v1`) và Firestore (`finance_*`).
  3. Tạo **Modal Cài đặt trung tâm (`#modal-settings-hub`)** (`settings-hub.js` & `settings-hub.css`) mở từ **1 nút `⚙ Cài đặt` duy nhất** ở góc dưới Sidebar, gom toàn bộ các nút/tùy chỉnh rải rác vào 1 chỗ gọn gàng.
  4. Gộp **"Dán lịch nhanh"** (**Tab 1 mặc định**) và **"TKB Toán TENS"** (**Tab 2**) thành 1 nút & 1 modal 2 tab duy nhất trên thanh Lịch tuần.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn tất Phase 1 (để đồng bộ công tắc `keepFocusDuringExam` vào Cài đặt trung tâm).

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. **Gỡ "Xếp lịch ôn dạng yếu" (`mastery.js`, `mastery.css`)**:
   - Xóa nút `#btn-mastery-auto-schedule` (`⚡ Xếp lịch ôn dạng yếu`) và modal/handler `openAutoReviewModal` (cùng toàn bộ code chỉ phục vụ tính năng này trong `mastery.js`/`mastery.css`, giữ nguyên các modal & tiện ích khác của `Chuyên đề & Luyện đề`).
2. **Gỡ hoàn toàn "Chi tiêu" khỏi UI & code (bảo toàn dữ liệu cũ)**:
   - Xóa thẻ `<link href="finance.css">` và `<script src="finance-store.js">`, `<script src="finance.js">` khỏi `index.html`.
   - Xóa 3 file `finance-store.js`, `finance.js`, `finance.css` (dữ liệu `localStorage.getItem('studyos_finance_v1')` và các doc Firestore `finance_*` **tuyệt đối không bị xóa**).
   - Gỡ nhánh `tabName === 'finance'` trong `app.js` (nếu deep-link cũ `?tab=finance` mở vào thì chuyển nhẹ về `today` hoặc `calendar`).
   - Gỡ đoạn gọi `StudyOSFinance` / `finance_*` listener & push trong `sync.js` (không đọc/ghi/xóa `finance_*` trên Cloud nữa).
   - Xóa hoặc cập nhật script test `scripts/test-finance.mjs` cho sạch nếu cần (không làm gãy script test nào khác).
3. **Modal Cài đặt trung tâm (`settings-hub.js`, `settings-hub.css`)**:
   - Dọn gọn **góc dưới Sidebar (`.sidebar-footer`)** thành **1 nút `⚙ Cài đặt` duy nhất** nổi bật gọn đẹp (giữ riêng khối đăng nhập/trạng thái `ĐỒNG BỘ ĐÁM MÂY` gọn gàng, hoặc gom luôn nút mở các công cụ tùy chỉnh vào modal — không để 5–6 nút con xếp chồng dài ở đáy Sidebar như trước).
   - Di dời/ẩn gọn các nút rời rạc cũ (`btn-open-tkb-modal` trên header Lịch tuần, `btn-open-reminder-settings`, `motion-mode-box`, `btn-open-widget-studio`, `btn-export-json`/`btn-import-json`/`btn-load-demo`, nút mở `Gemini AI`, `Quản lý loại đề`, `Quản lý nguyên nhân lỗi`) vào trong `#modal-settings-hub`. *(Lưu ý: vẫn giữ nguyên DOM id cần thiết hoặc proxy click để không phá các module cũ.)*
   - Bố cục `#modal-settings-hub` chia nhóm trực quan rõ ràng (Sidebar tab trái hoặc 4 nhóm gọn trên Desktop / cuộn dọc sạch trên Mobile `360px`):
     - **📅 Lịch học & Nhắc lịch**: *Cài đặt TKB cố định*, *Ma trận TKB 12A2*, *Cài đặt Nhắc lịch PWA*.
     - **🎯 Phòng thi & AI**: Công tắc *Giữ Focus song song khi Thi thật* (`state.pomodoro.settings.keepFocusDuringExam`, mặc định bật), Công tắc *Tự động trích câu sai/lưu ý bằng AI khi lưu đề* (`state.settings.autoAiExtractOnExamSave`, mặc định bật — Phase 4 sẽ đọc cờ này), *Cấu hình Gemini AI Key*, *Quản lý Loại đề*, *Quản lý Nguyên nhân mất điểm*.
     - **🎨 Giao diện & Widget**: *Mức hiệu ứng chuyển động* (`Tự động / Đầy đủ / Nhẹ / Tắt` — dùng lại API `window.StudyOSMotion`), *Widget & Cài đặt Android* (`#modal-widget-studio` / Native bridge nếu có).
     - **💾 Dữ liệu & Sao lưu**: *Xuất `.json`*, *Nhập `.json`*, *Nạp dữ liệu mẫu để thử*.
   - Thanh công cụ `.header-right` của Tab **Lịch tuần** sau khi dọn chỉ còn gọn đẹp: 2 toggle (`Tiết học trường`, `TKB cố định`), 1 nút **`📋 Lịch nhanh & TENS`** (mở modal 2 tab) và nút **`+ Thêm việc`**. *(Có thể giữ `TKB 12A2` hoặc đưa hẳn vào Cài đặt — theo quyết định đã chốt: đưa cả `Cài đặt TKB` lẫn `TKB 12A2` vào Cài đặt trung tâm để thanh Lịch tuần thoáng tối đa).*
4. **Gộp "Dán lịch nhanh" (Tab 1 mặc định) & "TKB Toán TENS" (Tab 2)**:
   - Tạo 1 modal shell 2 tab (hoặc tích hợp tab bar Sliding Pill trực tiếp trong `#modal-smart-schedule` / `#modal-schedule-importer`):
     - **Tab 1 (mặc định)**: `📋 Dán lịch nhanh` (giữ nguyên toàn bộ tính năng Smart Paste 3 nguồn FB / Web TKB / OCR ảnh + quy tắc khóa học + kiểm tra trùng giờ).
     - **Tab 2**: `📅 TKB Toán TENS` (tái sử dụng toàn bộ UI/logic xem TKB tuần + Cài đặt Worker + Xem trước & Đổ vào Lịch Diff 3 tầng của `tenschool.js`).
   - Giữ nguyên API `window.StudyOSAuto.openSmartScheduleModal(presetText)` (mở thẳng Tab 1) và `window.StudyOSTenschool.openModal()` (mở thẳng Tab 2) để không phá các luồng gọi nội bộ.

---

## Đặc tả kỹ thuật chi tiết

### 1. `[DELETE]` `finance-store.js`, `finance.js`, `finance.css`
- Chạy `git rm` (giữ an toàn lịch sử Git nếu chủ dự án muốn khôi phục sau này).
- Kiểm tra toàn repo bằng `rg "finance|StudyOSFinance"` đảm bảo không còn reference chết nào gây lỗi `ReferenceError` hay `404`.

### 2. `[NEW] settings-hub.js` & `settings-hub.css`
- Expose `window.StudyOSSettingsHub` (`open(initialTab)`, `close()`, `render()`).
- Inject nút `#btn-open-settings-hub` (`⚙ Cài đặt`) vào `.sidebar-footer` (tương thích `StudyOSModalStack`, hỗ trợ phím `Esc` và hiệu ứng đóng mượt `StudyOSMotion.animateClose`).
- Dùng lại trực tiếp các modal/API sẵn có của từng module thay vì viết lại logic:
  - TKB cố định: `window.openTkbModal()`
  - TKB 12A2: click proxy tới handler `openSchoolMatrixModal`
  - Nhắc lịch: `window.StudyOSReminders.openReminderSettingsModal()`
  - Gemini AI: `window.StudyOSAuto.openGeminiSettingsModal()`
  - Hiệu ứng: `window.StudyOSMotion.getMode()` / `setMode()`
  - Widget: `window.StudyOSWidgetStudio?.open?.()` (hoặc trigger `#btn-open-widget-studio` ẩn)
  - Loại đề: `openManageExamCatsModal()`
  - Nguyên nhân mất điểm: `openManageErrorReasonsModal()`
  - Xuất/Nhập JSON & Dữ liệu mẫu: trigger `#btn-export-json`, `#btn-import-json`, `#btn-load-demo`
  - Thi thật giữ Focus song song: đọc/ghi `state.pomodoro.settings.keepFocusDuringExam` + `saveState()` + gọi cập nhật UI Focus nếu đang mở.
  - AI tự động trích đề mặc định: đọc/ghi `state.settings.autoAiExtractOnExamSave` + `saveState()`.

### 3. `[MODIFY] motion.js`, `reminders.js`, `widget-studio.js`, `app.js`, `sync.js`, `mastery.js`, `mastery.css`, `automation.js`, `tenschool.js`, `index.html`
- Ngăn `motion.js` (`#motion-mode-box`), `reminders.js` (`#btn-open-reminder-settings`), và `widget-studio.js` (`#btn-open-widget-studio`) tự bơm nút rải rác xuống `.sidebar-footer` (chúng chỉ còn render/hoạt động bên trong `#modal-settings-hub`).
- Trong `index.html`:
  - Gỡ 3 asset finance, thêm `settings-hub.css?v=1` và `settings-hub.js?v=1` (đặt trước `sync.js`).
  - Thay 3 nút `#btn-open-tkb-modal`, `#btn-open-tenschool-timetable`, `#btn-open-smart-schedule` trên `.header-right` của `#view-calendar` bằng 1 nút `#btn-open-smart-schedule` nhãn **`📋 Lịch nhanh & TENS`**.
  - Ẩn hoặc dọn cụm nút backup cũ ở `.sidebar-footer` (giữ nguyên `<input type="file" id="input-import-json" hidden />`).
  - Tăng `?v=N` cho tất cả CSS/JS đã chỉnh sửa.
- Trong `automation.js` & `tenschool.js`:
  - Gắn thanh tab chuyển nhanh 2 chiều ở đầu modal:
    - Tab 1 (mặc định): `📋 Dán lịch nhanh`
    - Tab 2: `📅 TKB Toán TENS`
  - Khi đang mở `#modal-smart-schedule` bấm tab `TKB Toán TENS` sẽ chuyển mượt sang giao diện TKB Toán TENS (hoặc mount thẳng `#tenschool-modal-body` vào pane Tab 2 của `#modal-smart-schedule` để đúng trải nghiệm **1 modal duy nhất** không bật chồng 2 modal).
- Trong `app.js`:
  - Đảm bảo default schema `state.settings` có `autoAiExtractOnExamSave: true` (normalize `parsed.settings?.autoAiExtractOnExamSave !== false`).
  - Bỏ `if (tabName === 'finance' ...)` và kiểm tra `switchTab` an toàn nếu URL cũ chứa `?tab=finance`.
- Trong `sync.js`:
  - Gỡ toàn bộ khối đồng bộ `finance_settings`, `finance_incomes`, `finance_expenses` (giữ nguyên 100% logic đồng bộ của `calendar`, `exams`, `pomodoro`, `mastery`, `resources`, `journal*`, `exam_extracts*`, `hsg_exam_sets_meta`, `studyos_hsg_sets_bridge`, `widget_*`).
- Trong `mastery.js` & `mastery.css`:
  - Gỡ hoàn toàn nút `#btn-mastery-auto-schedule` và toàn bộ modal/hàm `openAutoReviewModal` (chỉ gỡ đúng chức năng *Xếp lịch ôn dạng yếu*, không chạm tới *Rải lịch bộ đề* hay *Tạo lô đề*).

---

## Kế hoạch kiểm thử (Verification)

1. **Cú pháp & Unit test**:
   ```bash
   node --check settings-hub.js && node --check app.js && node --check sync.js && node --check mastery.js && node --check automation.js && node --check tenschool.js && node --check motion.js && node --check reminders.js && node --check widget-studio.js
   node scripts/test-mastery-upgrade.mjs
   node scripts/test-goals-journal.mjs
   node scripts/test-tenschool.mjs
   ```
   (Chạy các test hiện có khác nếu có trong `scripts/`.)
2. **Kiểm tra tham chiếu chết**:
   ```bash
   rg -n "finance\.js|finance-store|finance\.css|StudyOSFinance|btn-mastery-auto-schedule|openAutoReviewModal" . --glob '!docs/**' --glob '!scripts/test-finance.mjs'
   ```
   (Phải trả về rỗng / 0 kết quả.)
3. **Kiểm thử trình duyệt thực tế (`python3 -m http.server`) ở Desktop `1280×800` & Mobile `360×800`**:
   - Sidebar sạch gọn: **không** còn tab `💰 Chi tiêu`, góc dưới chỉ có **1 nút `⚙ Cài đặt`** duy nhất (cùng khối Cloud Sync gọn).
   - Mở `⚙ Cài đặt` → kiểm tra mọi mục con đều hoạt động thật: TKB cố định, TKB 12A2, Nhắc lịch, Gemini AI, Hiệu ứng (đổi `Nhẹ` ↔ `Đầy đủ`), Widget, Loại đề, Nguyên nhân lỗi, công tắc `Giữ Focus song song khi Thi thật`, công tắc `Tự động trích câu sai/lưu ý bằng AI`, Xuất/Nhập `.json`.
   - Thanh công cụ Tab Lịch tuần gọn đẹp → bấm `📋 Lịch nhanh & TENS` → mở **Tab 1 (`Dán lịch nhanh`) mặc định**, bấm chuyển sang **Tab 2 (`TKB Toán TENS`)** mượt trong cùng 1 modal, không xếp chồng modal.
   - Mở Tab `Chuyên đề & Luyện đề` → xác nhận **không** còn nút `⚡ Xếp lịch ôn dạng yếu`.
   - Mở URL kèm `?tab=finance` → chuyển êm về tab hợp lệ, không crash.
   - Kiểm tra dữ liệu giả lập `localStorage.setItem('studyos_finance_v1', '{"keep":1}')` vẫn còn nguyên sau khi tải trang.
   - **0 lỗi Console**, **0 404**, **0 tràn ngang** trên Mobile `360×800`.

---

## Quy trình hoàn tất Phase 3
1. Kiểm tra `git status` sạch file tạm.
2. Cập nhật `AGENTS.md` (cập nhật Bản đồ mã nguồn: thêm `settings-hub.js`/`settings-hub.css`, gỡ `finance-*`, cập nhật luồng Lịch nhanh & TENS).
3. Đánh dấu `[x]` Phase 3 trong `docs/plans/megaplan-ux-settings-music-tree-bundle-ai.md`.
4. Tự động `git commit` và `git push origin main`.
5. In nguyên văn **Prompt mở phiên mới của Phase 4** ở cuối câu trả lời.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 3 của lộ trình "Sửa nút Nhạc, Cây chọn Mục tiêu, Gọn Thi thật, Cài đặt Trung tâm & PDF Bộ đề + AI Tự động trích" theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-ux-settings-music-tree-bundle-ai.md và docs/plans/usm-phase-3-settings-hub-cleanup-merge-schedule.md.
2. Thực hiện trọn vẹn Phase 3:
   - Gỡ chức năng "Xếp lịch ôn dạng yếu" khỏi mastery.js & mastery.css.
   - Gỡ hoàn toàn "Chi tiêu" khỏi UI & mã nguồn (xóa finance-store.js, finance.js, finance.css và hook trong index.html, app.js, sync.js), TUYỆT ĐỐI không xóa dữ liệu cũ trong localStorage/Firestore.
   - Tạo settings-hub.js & settings-hub.css mở Modal Cài đặt trung tâm #modal-settings-hub từ 1 nút ⚙ Cài đặt duy nhất ở góc dưới Sidebar (gom TKB cố định, TKB 12A2, Nhắc lịch, Gemini AI, Hiệu ứng, Widget, Loại đề, Nguyên nhân lỗi, công tắc Thi thật giữ Focus mặc định, công tắc AI tự động trích đề mặc định, Xuất/Nhập JSON & Nạp mẫu).
   - Gộp "Dán lịch nhanh" (Tab 1 mặc định) và "TKB Toán TENS" (Tab 2) thành 1 modal 2 tab duy nhất trên thanh Lịch tuần.
   - Tăng ?v=N trong index.html cho mọi file CSS/JS đã thêm/sửa.
3. Chạy node --check, kiểm tra grep không còn reference chết, chạy các test trong scripts/ và kiểm thử trực tiếp trên trình duyệt (Desktop 1280×800 & Mobile 360×800), đảm bảo 0 lỗi Console, 0 404, 0 tràn ngang.
4. Cập nhật AGENTS.md, đánh dấu [x] Phase 3 trong Megaplan, tự động git commit và git push origin main.
5. In nguyên văn Prompt mở phiên mới của Phase 4 ở cuối câu trả lời.
```
