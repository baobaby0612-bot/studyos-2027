# Phase 3: Giao diện Nhật ký cuối ngày — Thẻ trên Tab `Hôm nay` & Tab riêng `📔 Nhật ký`

- **Phạm vi**: Xây dựng toàn bộ giao diện Nhật ký cuối ngày ([`journal.js`](../../journal.js), [`journal.css`](../../journal.css)): (1) Thẻ **`📔 Nhật ký hôm nay`** viết nhanh ngay trong Tab `Hôm nay` ([`mastery.js`](../../mastery.js)), và (2) Tab riêng **`📔 Nhật ký`** trên Sidebar với Lịch tháng tô màu cảm xúc, Dòng thời gian, tìm kiếm VNI an toàn, lọc cảm xúc, KPI Streak, Tóm tắt tự động của ngày, 3 khung ghi chú cuối ngày có Autosave, và nút chuyển mục tiêu chưa xong sang ngày mai 1 chạm kèm Undo 5s.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành **Phase 1** và **Phase 2**.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 3 của lộ trình Mục tiêu ngày thông minh · Nhật ký cuối ngày · Widget & App Android StudyOS 2027 theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-journal-goals-widgets.md và docs/plans/jgw-phase-3-daily-journal-ui.md.
2. Triển khai trọn vẹn Phase 3:
   - Tạo journal.css và journal.js (expose window.StudyOSJournalUI và window.openJournalForDate(isoDate)), gắn vào index.html (journal.css trước mobile.css, journal.js sau mastery.js, tăng ?v=... cho mọi file sửa/thêm).
   - Inject nav tab "📔 Nhật ký" (data-tab="journal", đặt sau Biểu đồ phong độ, trước 💰 Chi tiêu) và <section class="view" id="view-journal">; kết nối switchTab('journal') trong app.js và mobile menu drawer.
   - Nhúng thẻ viết nhanh "📔 Nhật ký hôm nay" vào Tab Hôm nay (mastery.js, ngay dưới Lịch trình hôm nay và trên widget HSG): chọn nhanh 5 mức cảm xúc, xem 1 dòng tóm tắt ngày, mở rộng viết ngay 3 ô ngắn (autosave 450ms), nút "→ Chuyển N mục tiêu chưa xong sang ngày mai" (kèm Toast Undo 5s), và nút "Mở tab Nhật ký →".
   - Hoàn thiện #view-journal: KPI Streak (hiện tại, kỷ lục, tổng số trang), chuyển góc nhìn "📅 Lịch & Viết" <-> "📜 Dòng thời gian" (gắn Sliding Pill của StudyOSMotion), Lịch tháng tô màu pastel theo cảm xúc, tìm kiếm IME-safe (hardenVietnameseTextInputs / bindImeSafeInput) + lọc cảm xúc, Thẻ Tóm tắt ngày tự động, chọn 5 mức cảm xúc, 3 ô ghi chú (Làm tốt / Cần rút kinh nghiệm / Ghi chú tự do) autosave tức thì, nút chỉnh giờ nhắc (mở #modal-reminder-settings), và xóa trang có askConfirm.
   - Hỗ trợ URL deep-link ?tab=journal&date=YYYY-MM-DD trong resources.js và nối nút 📔 Nhật ký trên Lịch tuần & Banner nhắc lịch gọi window.openJournalForDate(iso).
3. Kiểm thử đầy đủ: chạy node --check cho journal.js, mastery.js, app.js, resources.js; chạy HTTP server cục bộ test thực tế trên Desktop 1280×800 & Mobile 360×800 (viết note ngay ở Tab Hôm nay, mở tab 📔 Nhật ký, gõ tiếng Việt VNI "Đề" trên 3 ô và ô tìm kiếm, chuyển mục tiêu chưa xong sang ngày mai + bấm Undo 5s, đổi tháng trên lịch, kiểm tra Dòng thời gian, kiểm tra ?tab=journal&date=..., reload F5 giữ nguyên, 0 lỗi Console, 0 tràn ngang).
4. Cập nhật AGENTS.md (bổ sung journal.js, journal.css, tab 📔 Nhật ký) và đánh dấu [x] Phase 3 trong docs/plans/megaplan-journal-goals-widgets.md.
5. Tự động git commit và git push origin main, rồi in nguyên văn Prompt mở phiên của Phase 4 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. **Viết nhanh cuối ngày chỉ với 1 chạm ngay trên Tab `Hôm nay`**:
   - Dưới thẻ `Lịch trình hôm nay`, học sinh thấy ngay thẻ `📔 Nhật ký hôm nay`: chạm 1 icon cảm xúc (`😫 😕 😐 🙂 🔥`) hoặc bấm `Viết nhanh` để bung 3 khung ghi chú tại chỗ — không cần rời Tab `Hôm nay`.
   - Hiển thị sẵn trạng thái nhắc (`Nhắc lúc 22:00` hoặc `✓ Đã viết — tự bỏ qua nhắc tối nay`), tóm tắt 1 dòng trong ngày và nút chuyển mục tiêu chưa xong sang ngày mai.
2. **Tab riêng `📔 Nhật ký` đầy đủ chức năng lưu trữ & ôn lại**:
   - Điều hướng mượt từ Sidebar (cả PC và Mobile drawer), tích hợp chuyển đổi góc nhìn `📅 Lịch & Viết` ↔ `📜 Dòng thời gian` với Sliding Pill của `StudyOSMotion`.
   - Lịch tháng trực quan: tô viền/nền chấm màu cảm xúc của từng ngày đã viết, nổi bật ngày đang chọn và hôm nay, bấm ngày bất kỳ để xem/viết/bổ sung trang nhật ký ngày đó (kèm tóm tắt học tập của chính ngày đó).
   - Ô tìm kiếm lịch sử an toàn bộ gõ VNI (`if (!e.isComposing)` + `compositionend`) và bộ lọc nhanh theo 5 mức cảm xúc.
3. **Liên kết xuyên suốt với Mục tiêu ngày, Lịch tuần & Nhắc lịch**:
   - Bấm **`→ Chuyển N mục tiêu chưa xong sang ngày mai`** chuyển ngay danh sách mục tiêu chưa tích sang ngày hôm sau và hiện Toast 2.0 `↺ Hoàn tác` 5 giây khôi phục cả 2 ngày nếu bấm nhầm.
   - Bấm mốc `📔 Nhật ký 22:00` trên Lịch tuần, bấm `📔 Viết ngay` trên Banner nhắc lịch, hoặc mở URL `?tab=journal&date=YYYY-MM-DD` đều đi thẳng đúng trang nhật ký ngày đó.

---

## Đặc tả kỹ thuật chi tiết

### 1. `[NEW] journal.js`
Bao trong IIFE `(function () { ... })();`, expose `window.StudyOSJournalUI` và `window.openJournalForDate`:
- **Trạng thái UI nội bộ**:
  - `selectedISO`: mặc định hôm nay.
  - `calMonth`, `calYear`: tháng đang hiển thị trên Lịch tháng.
  - `subView`: `'calendar' | 'timeline'`.
  - `filterMood`: `0` (tất cả) hoặc `1..5`; `searchQuery`: string.
  - `todayExpanded`: boolean (mở/đóng khung viết nhanh trên Tab `Hôm nay`).
  - `autosaveTimer` & trạng thái hiển thị (`Đã lưu HH:MM`).
- **Inject Nav & View (`injectJournalNavAndView`)**:
  - Chèn `<button class="nav-item" data-tab="journal"><span class="nav-icon">📔</span><span>Nhật ký</span></button>` ngay sau `[data-tab="analytics"]` (trước `[data-tab="finance"]`).
  - Chèn `<section class="view" id="view-journal">...</section>` vào `.main-content`.
  - Khi click nav item gọi `window.switchTab('journal')`.
- **Thẻ viết nhanh trên Tab `Hôm nay` (`renderTodayJournalCard(todayISO)`)**:
  - Trả về chuỗi HTML hoàn chỉnh (hoặc rỗng nếu `StudyOSJournal` chưa sẵn sàng), toàn bộ dữ liệu động đi qua `escapeHtml(...)`.
  - Hàng trên: tiêu đề `📔 Nhật ký hôm nay` + pill trạng thái (`Nhắc 22:00` / `✓ Đã viết`) + nút thu/mở khung viết nhanh + nút `Mở tab Nhật ký →`.
  - Hàng giữa: 5 nút cảm xúc (`data-today-j-mood="1..5"`) + chip tóm tắt ngày (`🎯 2/3 mục tiêu · ⏱ 95p Focus · 📝 1 đề`).
  - Khi mở rộng (`todayExpanded === true` hoặc vừa chọn cảm xúc): hiện 3 `<textarea>` ngắn (`goodThings`, `improvements`, `freeNote`) đã gắn `hardenVietnameseTextInputs`, autosave debounce `450ms` (chống giật focus bằng cách chỉ cập nhật pill trạng thái lưu thay vì render đè toàn bộ textarea đang gõ!), và nút **`→ Chuyển N mục tiêu chưa xong sang ngày mai`** (nếu `unfinishedGoalsCount > 0`).
- **Tab `#view-journal` (`renderJournalView`)**:
  - Header: Tiêu đề `📔 Nhật ký cuối ngày`, KPI pills (`🔥 Streak X ngày · 🏆 Kỷ lục Y · 📄 Z trang`), nút `⏰ Giờ nhắc (22:00)` (mở `StudyOSReminders.openReminderSettingsModal`), nút `Hôm nay`.
  - Thanh chuyển 2 chế độ `#journal-subview-switch` (`📅 Lịch & Viết` | `📜 Dòng thời gian`), gắn `StudyOSMotion?.initSlidingPills`.
  - **Chế độ `Lịch & Viết` (`.jrn-grid`)**:
    - Cột trái (`.jrn-cal-panel`): Lịch tháng 7 cột `T2..CN` có nút `‹` / `›`, ô ngày hiển thị màu chấm cảm xúc + viền accent ngày đang chọn + chú thích màu 5 mức cảm xúc; dưới lịch là ô **Chuyển nhanh mục tiêu chưa xong của ngày đang chọn**.
    - Cột phải (`.jrn-editor-panel`):
      - Tiêu đề ngày (`Thứ Tư, 16/12/2026`), badge trạng thái viết & nút `Xóa trang` (`askConfirm`).
      - Hộp **Tóm tắt tự động trong ngày** (`.jrn-summary-grid`): 4 thẻ mini (Mục tiêu `done/total` kèm danh sách nhỏ, Đề thi `examsCount` + điểm, Focus `focusMinutes` phút + phân tâm, Lịch tuần `tasksDone/tasksTotal`) + nút **`→ Chuyển N mục tiêu chưa xong sang ngày mai`**.
      - Thanh chọn 5 mức Cảm xúc/Năng lượng.
      - 3 khung ghi chú: `✨ Hôm nay làm tốt gì?`, `🔍 Còn vướng gì / cần rút kinh nghiệm?`, `📝 Ghi chú tự do & nhắn nhủ ngày mai` — lưu debounce `450ms` và lưu ngay khi `blur`, không render đè DOM đang gõ.
  - **Chế độ `Dòng thời gian` (`.jrn-timeline-panel`)**:
    - Thanh công cụ: ô tìm kiếm VNI-safe (`bindImeSafeInput`) + 6 chip lọc (`Tất cả`, `😫`, `😕`, `😐`, `🙂`, `🔥`).
    - Danh sách `.jrn-tl-card`: ngày, icon cảm xúc, tóm tắt số liệu ngày, đoạn trích 3 mục ghi chú; click mở thẳng ngày đó trong chế độ `Lịch & Viết`.
- **Xử lý chuyển mục tiêu sang ngày mai + Undo 5s (`handleCarryOverClick(fromISO)`)**:
  - Tính `nextISO` (ngày tiếp theo `fromISO + 1 ngày`).
  - Gọi `StudyOSJournal.carryOverUnfinishedGoals(fromISO, nextISO)`.
  - Nếu `movedCount > 0`, gọi `showToast(..., { type: 'success', durationMs: 5000, undoLabel: 'Hoàn tác', onUndo: ... })` khôi phục lại `state.goals[nextISO]` về trạng thái trước đó, gọi `saveState()`, `renderTodayDashboard?.()`, `renderCalendar?.()`, `renderJournalView()`.
- **Hàm toàn cục `window.openJournalForDate(isoDate)`**:
  - Đặt `selectedISO = isoDate`, đồng bộ `calMonth`/`calYear`, chuyển sang `subView = 'calendar'`, gọi `window.switchTab('journal')`.
- **Lắng nghe sự kiện**:
  - `studyos:synced`, `studyos:journal-changed`: cập nhật UI (bảo vệ nếu người dùng đang focus vào textarea thì không ghi đè nội dung đang gõ khi tự chính mình lưu!).

### 2. `[NEW] journal.css`
- Hệ biến màu Dark Pastel chuẩn `style.css`, border radius `12px–14px`, focus ring tím `--accent`.
- Responsive `@media (max-width: 960px)`:
  - `.jrn-grid` chuyển từ 2 cột sang 1 cột xếp dọc gọn gàng.
  - Lịch tháng 7 cột co vừa khít `360px` (`min-width: 0`, font/padding co chuẩn).
  - Hàng 5 nút cảm xúc chia đều 5 cột hoặc wrap sạch, 0 tràn ngang (`scrollWidth <= innerWidth`).

### 3. `[MODIFY] mastery.js`, `[MODIFY] app.js`, `[MODIFY] resources.js`, `[MODIFY] mobile.css`, `[MODIFY] index.html`
- **`mastery.js`**: trong `renderTodayDashboard()`, nhúng `${window.StudyOSJournalUI?.renderTodayJournalCard?.(todayISO) || ''}` ngay dưới card `Lịch trình hôm nay` và phía trên `renderTodayHsgCard()`.
- **`app.js`**: trong `switchTab(tabName)`, thêm `if (tabName === 'journal' && window.StudyOSJournalUI) window.StudyOSJournalUI.render();`. Trong `renderCalendar()`, bấm `.cal-event.journal-slot` gọi `window.openJournalForDate?.(iso)`.
- **`resources.js`**: hỗ trợ `?tab=journal&date=YYYY-MM-DD` (mở đúng tab & ngày khi tải trang).
- **`index.html`**: nạp `journal.css?v=1` trước `mobile.css` và `journal.js?v=1` sau `mastery.js`, tăng `?v=...` cho mọi file đã sửa.

---

## Kế hoạch kiểm thử (Verification)

1. **Kiểm tra tĩnh**:
   ```bash
   node --check journal.js && node --check mastery.js && node --check app.js && node --check resources.js
   ```
2. **Kiểm thử trình duyệt thực tế (`python3 -m http.server`) trên Desktop `1280×800` & Mobile `360×800`**:
   - Trên Tab `Hôm nay`: bấm cảm xúc `🙂` trên thẻ `📔 Nhật ký hôm nay`, mở rộng khung viết nhanh, gõ chữ `"Đề thi thử HSG"` (test VNI) và kiểm tra sau `500ms` trạng thái chuyển sang `✓ Đã viết · Tự bỏ qua nhắc 22:00`; kiểm tra `StudyOSReminders.getScheduleRemindersForDate(todayISO)` không còn nhắc Nhật ký nữa.
   - Bấm `Mở tab Nhật ký →`: xác nhận nội dung vừa viết hiện đầy đủ ở `#view-journal`, hộp Tóm tắt tự động khớp số liệu Focus/Đề/Mục tiêu/Lịch.
   - Tạo 1 mục tiêu chưa hoàn thành hôm nay → bấm **`→ Chuyển 1 mục tiêu chưa xong sang ngày mai`** → kiểm tra Lịch tuần ngày mai đã có mục tiêu đó (giữ cả link nếu có) → bấm **`↺ Hoàn tác`** trên Toast 5s và xác nhận ngày mai trở về trạng thái trước đó.
   - Chuyển sang `📜 Dòng thời gian`, gõ tìm kiếm tiếng Việt VNI + bấm lọc cảm xúc `🙂`, kiểm tra Lịch tháng tô đúng chấm màu.
   - Kiểm tra deep-link `?tab=journal&date=...` và reload F5 giữ nguyên toàn bộ dữ liệu.
   - Kiểm tra **0 lỗi Console** và **0 tràn ngang** trên `1280×800` & `360×800`.

---

## Quy trình hoàn tất Phase 3
1. Đảm bảo sạch file tạm (`git status`).
2. Cập nhật [`AGENTS.md`](../../AGENTS.md) (bổ sung `journal.js`, `journal.css`, tab `📔 Nhật ký`) và đánh dấu `- [x]` cho **Phase 3** trong [`docs/plans/megaplan-journal-goals-widgets.md`](./megaplan-journal-goals-widgets.md).
3. Tự động `git add`, `git commit` với thông điệp rõ nghĩa và `git push origin main`.
4. In lại nguyên văn khung **Prompt mở phiên của Phase 4** (copy từ [`jgw-phase-4-widget-bridge-studio.md`](./jgw-phase-4-widget-bridge-studio.md)) ở cuối câu trả lời.
