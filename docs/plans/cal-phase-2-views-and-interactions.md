# Phase 2: Góc nhìn `Ngày / 3 ngày / Tuần` & Tương tác Trùng lịch (PC Hover Peek + Mobile Tap-to-Peek + Cụm trùng)

- **Phạm vi**: Thêm bộ chuyển nhanh góc nhìn **`Ngày` | `3 ngày` | `Tuần`** (lưu riêng theo từng thiết bị để PC xem Tuần và Điện thoại xem Ngày/3 ngày độc lập), bấm tiêu đề ngày để phóng to sang ngày đó, đồng thời hoàn thiện tương tác đọc lịch trùng giờ trên cả PC (**Hover Peek** nổi + mở rộng gọn trong cột) và Mobile (**Tap-to-Peek** 1 chạm nổi thẻ bị che kèm thanh nhanh + nút **`⚡N`** mở Popup **`#modal-overlap-list`** xem trọn cụm trùng).
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành **Phase 1**.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 2 của lộ trình Nâng cấp Lịch học kiểu Google Calendar theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-calendar-google-overlap.md và docs/plans/cal-phase-2-views-and-interactions.md.
2. Triển khai trọn vẹn Phase 2:
   - Cập nhật index.html: thêm bộ chuyển góc nhìn #cal-view-switch (Ngày | 3 ngày | Tuần) vào #view-calendar .header-left cạnh .week-nav; tăng ?v=... cho CSS/JS đã sửa.
   - Cập nhật app.js:
     * Lưu/đọc chế độ xem riêng theo từng máy qua localStorage key studyos_cal_view_mode_v1 ('week'|'3day'|'day', mặc định 'week'; KHÔNG đưa vào state.settings); quản lý calendarAnchorDate & luôn giữ currentWeekStart = getMonday(calendarAnchorDate) đồng bộ để Smart Paste (automation.js) và jumpCalendarToDate hoạt động chuẩn.
     * Cập nhật renderCalendar(), điều hướng ‹ / Hôm nay / › theo 1 / 3 / 7 ngày, click tiêu đề ngày (.cal-day-head[data-zoom-date]) phóng to xem 1 ngày, và truyền viewCols vào StudyOSCalendarLayout.
     * Cài đặt PC Hover Peek (hover thẻ bị che nổi lên z-index 44 và mở rộng nhẹ trong phạm vi cột, tự mở sang trái nếu có class .expand-left, tắt khi đang dragging).
     * Cài đặt Mobile Tap-to-Peek (chạm thẻ không bị che -> mở thẳng chi tiết; chạm thẻ .is-covered/.is-narrow lần 1 -> nổi .is-peeked + hiện thanh nhanh #cal-peek-bar, chạm lần 2 -> mở chi tiết; chạm ngoài -> tắt peek) + huy hiệu ⚡N cho cụm >= 3 lịch trùng mở modal #modal-overlap-list (tương thích StudyOSModalStack & Esc).
   - Cập nhật style.css, mobile.css & sync.js: layout chuẩn cho [data-cal-view="day|3day|week"] (0 cuộn ngang trên 360px ở Ngày & 3 ngày; reset scrollLeft khi đổi góc nhìn; giữ đồng bộ cuộn ngang 3 tầng ở Tuần).
3. Kiểm thử đầy đủ: chạy node --check cho app.js và sync.js; chạy HTTP server cục bộ test thực tế trên Desktop 1280×800 và Mobile 360×800 (đổi 3 chế độ xem, F5 giữ đúng chế độ theo máy, click tiêu đề ngày phóng to, PC Hover Peek, Mobile Tap-to-Peek + thanh nhanh + modal ⚡N danh sách cụm trùng + Esc, drag move/resize/create ở mọi chế độ xem, 0 lỗi Console, 0 tràn ngang ở Ngày/3 ngày trên 360px).
4. Cập nhật AGENTS.md (nếu cần) và đánh dấu [x] Phase 2 trong docs/plans/megaplan-calendar-google-overlap.md.
5. Tự động git commit và git push origin main, rồi in nguyên văn Prompt mở phiên của Phase 3 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. Thanh điều hướng Lịch tuần có bộ chuyển gọn đẹp **`Ngày` | `3 ngày` | `Tuần`**:
   - Nhấn **`Tuần`**: hiển thị 7 ngày Thứ 2 → CN như chuẩn cũ (đủ đồng bộ cuộn 3 tầng trên Mobile).
   - Nhấn **`3 ngày`**: hiển thị 3 ngày liên tiếp bắt đầu từ ngày neo (mặc định từ hôm nay), điều hướng `‹` / `›` dịch 3 ngày; trên điện thoại `360px` **vừa khít 100% chiều ngang màn hình (0 thanh cuộn ngang)** và mọi thẻ lịch rộng gấp ~2.3 lần chế độ Tuần.
   - Nhấn **`Ngày`**: hiển thị trọn 1 ngày cực thoáng, mọi lịch trùng giờ hiện đủ tiêu đề, khung giờ và chấm tròn trạng thái (`isNarrow === false`).
   - Nhấn vào ô tiêu đề ngày (VD `T6 · 12/12`) ở chế độ `Tuần` hoặc `3 ngày` → chuyển nhanh sang chế độ `Ngày` đúng ngày đó.
   - Chế độ xem lưu cục bộ theo máy (`studyos_cal_view_mode_v1`), F5 vẫn giữ nguyên nhưng không làm đổi góc nhìn giữa PC và điện thoại khi đồng bộ Firebase.
2. **Tương tác đọc lịch trùng giờ mượt mà**:
   - **PC (`hover: hover`)**: rê chuột vào thẻ bị che hoặc hẹp → thẻ nổi lên (`z-index: 44`) và mở rộng nhẹ trong phạm vi cột ngày (nhờ `.expand-left` khi ở nửa phải cột) để đọc trọn chữ mà không gây rung hay kẹt thao tác kéo thả.
   - **Mobile / Cảm ứng**:
     - Chạm vào thẻ rõ ràng → mở thẳng Popup chi tiết như bình thường.
     - Chạm lần 1 vào thẻ bị che (`.is-covered` hoặc `.is-narrow`) → thẻ nổi lên (`.is-peeked`, `z-index: 42`) + hiện thanh nhanh `#cal-peek-bar` (nút `Chi tiết`, `Đổi trạng thái` cho Nhiệm vụ, `Xem N lịch trùng`, `✕`); chạm lần 2 vào đúng thẻ đang peek → mở chi tiết.
     - Cụm có `>= 3` sự kiện trùng nhau hiện huy hiệu nhỏ **`⚡N`** ở góc trên bên phải vùng trùng; chạm mở `#modal-overlap-list` liệt kê đầy đủ cả Nhiệm vụ lẫn TKB cố định theo thứ tự giờ bắt đầu.
3. Smart Paste (`automation.js`), Nhắc lịch PWA (`reminders.js`), và `jumpCalendarToDate` vẫn hoạt động chính xác 100%; 0 lỗi Console.

---

## Đặc tả kỹ thuật chi tiết

### 1. `[MODIFY] index.html`
1. Trong `#view-calendar .header-left` (sau `.week-nav` hoặc ngay trước/sau `.week-range-label`, bảo đảm gọn khi xuống dòng ở Mobile):
   ```html
   <div class="cal-view-switch" id="cal-view-switch" role="tablist" aria-label="Chế độ xem lịch">
     <button type="button" class="cal-view-btn" data-cal-view-btn="day">Ngày</button>
     <button type="button" class="cal-view-btn" data-cal-view-btn="3day">3 ngày</button>
     <button type="button" class="cal-view-btn active" data-cal-view-btn="week">Tuần</button>
   </div>
   ```
2. Tăng `?v=...` cho `style.css`, `mobile.css`, `app.js`, `sync.js`.

---

### 2. `[MODIFY] app.js`
1. **Quản lý View Mode & Anchor Date**:
   - Hằng số `CAL_VIEW_MODE_KEY = 'studyos_cal_view_mode_v1'`.
   - `loadCalendarViewMode()`: trả về `'day' | '3day' | 'week'` (mặc định `'week'`).
   - `saveCalendarViewMode(mode)`: ghi vào `localStorage` trong `try/catch` (tuyệt đối không đưa vào `state`).
   - Biến trạng thái lịch:
     - `let calendarViewMode = loadCalendarViewMode();`
     - `let calendarAnchorDate = startOfDay(new Date());`
     - `let currentWeekStart = getMonday(calendarAnchorDate);`
   - `setCalendarAnchor(dateObj)`: chuẩn hóa `startOfDay(dateObj)`, cập nhật `calendarAnchorDate`, và đồng bộ `currentWeekStart = getMonday(calendarAnchorDate)`.
   - `getCalendarVisibleDates()`:
     - `'day'` → `[new Date(calendarAnchorDate)]` (1 ngày).
     - `'3day'` → `[calendarAnchorDate, +1, +2]` (3 ngày).
     - `'week'` → 7 ngày từ `currentWeekStart` (Thứ 2 → CN).

2. **Nâng cấp `renderCalendar()`, Điều hướng & `jumpCalendarToDate()`**:
   - Đặt attribute `data-cal-view="${calendarViewMode}"` lên `.calendar-wrapper` và đồng bộ active state trên `#cal-view-switch`.
   - Đổi `weekDates` thành `visibleDates = getCalendarVisibleDates()`, truyền `viewCols: visibleDates.length` vào `StudyOSCalendarLayout.computeGoogleCalendarLayout(...)`.
   - Cập nhật nhãn `#cal-week-label`:
     - `'day'`: `${DAY_NAMES_FULL[d.getDay()]}, ${formatDateVN(formatDateISO(d))}`
     - `'3day'` / `'week'`: `dd/mm – dd/mm/yyyy` (nếu khác năm ghi đủ năm đầu).
   - Tiêu đề cột `.cal-day-head`:
     - Khi `calendarViewMode !== 'day'`, gắn `data-zoom-date="${iso}"` và `title="Nhấn để phóng to xem riêng ngày này"`.
   - Nâng cấp điều hướng:
     - `btn-prev-week`: lùi `1` / `3` / `7` ngày tùy `calendarViewMode` (`setCalendarAnchor(addDays(...))`).
     - `btn-next-week`: tiến `1` / `3` / `7` ngày tùy `calendarViewMode`.
     - `btn-today-week`: `setCalendarAnchor(new Date())`, gọi `renderCalendar()`, cuộn đến `now-line` (và nếu trên mobile đang ở `'week'`, gọi `scrollMobileWeekToDate(todayISO)`).
     - Khi nhấn `#cal-view-switch [data-cal-view-btn]`: nếu đang từ `'week'` chuyển sang `'day'`/`'3day'`, neo về `today` nếu `today` nằm trong tuần đang xem, ngược lại giữ `currentWeekStart`; lưu `saveCalendarViewMode()`, reset `scrollLeft = 0` trên `#cal-days-header`, `#cal-goals-row`, `#cal-grid-scroll`, và gọi `renderCalendar()`.
   - Nâng cấp [`jumpCalendarToDate(isoDate)`](../../app.js#L1689-L1699):
     - Gọi `setCalendarAnchor(parsed)`, gọi `window.switchTab('calendar')`, sau đó gọi `scrollMobileWeekToDate(isoDate)` nếu đang ở chế độ `'week'` trên màn nhỏ.

3. **Huy hiệu cụm trùng `⚡N` & Modal `#modal-overlap-list`**:
   - Trong `renderCalendar()`, sau khi chạy `StudyOSCalendarLayout`, duyệt `layoutRes.groups`:
     - Với mỗi nhóm có `group.maxSimultaneous >= 3 || group.itemIds.length >= 3`:
       - Đặt huy hiệu gọn `<button type="button" class="cal-overlap-badge" data-overlap-list="${iso}|${group.id}" style="top:${badgeTop}px;" title="Xem ${group.itemIds.length} lịch trùng giờ">⚡${group.itemIds.length}</button>` ngay mép trên bên phải của cụm (không đè lên thanh resize dưới của thẻ).
   - Xây dựng helper `openOverlapGroupModal(isoDate, groupId)` với `#modal-overlap-list` tiêm động (có class `.modal-backdrop`, nút `#btn-close-overlap-list`, click backdrop đóng, tự động xếp tầng trên `StudyOSModalStack` và đóng đúng với `Esc`):
     - Sắp xếp tất cả sự kiện (`task` + `fixed`) trong cụm theo giờ bắt đầu tăng dần.
     - Mỗi dòng hiển thị: dải màu môn, nút đổi trạng thái `○/✓` (với `task`) hoặc tag `[TKB]` (với `fixed`), tiêu đề đầy đủ (không cắt chữ), khung giờ, badge nhắc lịch, và nút `Chi tiết` (`openTaskViewModal(id)` hoặc `openTkbModal()`). Đổi trạng thái ngay bên trong modal sẽ cập nhật cả nền lịch (`renderCalendar()`) và giữ modal mở hoặc refresh danh sách mượt mà.

4. **PC Hover Peek & Mobile Tap-to-Peek (`#cal-peek-bar`)**:
   - Biến theo dõi `let activePeekedKey = null;` (dạng `${iso}|${itemKey}`). Tự reset `activePeekedKey = null` khi kéo thả, mở modal, đổi ngày/chế độ xem hoặc chạm ra ngoài.
   - Inject thanh hành động nhanh nổi `#cal-peek-bar` (mặc định `.hidden`) gắn ở cuối `#view-calendar`: hiển thị tên ngắn + giờ của thẻ đang peek, nút **`Chi tiết`**, nút **`✓ Trạng thái`** (chỉ với `task`), nút **`⚡ Cụm trùng`** (nếu thuộc cụm `>= 2` item), và nút **`✕`**.
   - Trong `colsContainer` click listener (`lines 4267-4301`):
     - Nếu click `[data-overlap-list]` → mở `openOverlapGroupModal(...)`.
     - Kiểm tra thiết bị cảm ứng: `const isTouchPeekMode = window.matchMedia('(hover: none)').matches || window.innerWidth <= 960;`.
     - Nếu `isTouchPeekMode` và thẻ có class `is-covered` hoặc `is-narrow` và `cardKey !== activePeekedKey`:
       - `e.stopPropagation();`
       - Gắn `.is-peeked` cho thẻ đó (gỡ trên thẻ cũ), cập nhật `activePeekedKey = cardKey`, hiển thị `#cal-peek-bar`.
     - Ngược lại (PC hoặc thẻ không bị che hoặc đã chạm lần 2 vào đúng thẻ đang peek): dọn peek và mở thẳng `openTaskViewModal(id)` / `openTkbModal()` như bình thường!
   - Lưu ý khi kéo thả (`initCalendarMoveResize` trên desktop): gắn class `.dragging` và dọn peek ngay ở bước kích hoạt kéo (`active = true`) để `.cal-event.dragging` không bị dính hiệu ứng mở rộng của `:hover`.

---

### 3. `[MODIFY] style.css`, `mobile.css` & `sync.js`
1. **`style.css`**:
   - Style cho `.cal-view-switch`, `.cal-view-btn`, `.cal-day-head[data-zoom-date]` (cursor pointer + hover nhẹ).
   - Quy tắc grid động theo `[data-cal-view]`:
     - `.calendar-wrapper[data-cal-view="day"]`:
       - `.cal-days-header, .cal-goals-row, .cal-columns-container { grid-template-columns: 1fr; }`
       - `.cal-grid-body { min-width: 0; }`
     - `.calendar-wrapper[data-cal-view="3day"]`:
       - `.cal-days-header, .cal-goals-row, .cal-columns-container { grid-template-columns: repeat(3, minmax(0, 1fr)); }`
       - `.cal-grid-body { min-width: 0; }`
   - PC Hover Peek (`@media (hover: hover) and (pointer: fine)`):
     - `.cal-event.is-overlapped:not(.dragging):hover { z-index: 44 !important; box-shadow: 0 8px 22px rgba(0, 0, 0, 0.65), 0 0 0 1.5px rgba(255, 255, 255, 0.22); }`
     - `.cal-event.is-narrow:not(.dragging):hover { width: min(195px, calc(100% - 6px)) !important; }`
     - `.cal-event.is-narrow.expand-left:not(.dragging):hover { left: auto !important; right: 4px !important; }`
     - Khi đang hover mở rộng trên PC, tạm hiện lại `.ev-time` gọn đẹp nếu thẻ đủ cao.
   - Mobile Peeked & Quick Bar:
     - `.cal-event.is-peeked { z-index: 42 !important; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.7), 0 0 0 2px var(--accent); }`
     - `.cal-event.is-peeked.is-narrow { left: 4px !important; width: calc(100% - 8px) !important; }`
     - `.cal-event.is-peeked.is-narrow .status-dot { display: inline-flex; }`
   - Style `.cal-overlap-badge`, `#cal-peek-bar`, và danh sách `.overlap-list-item` bên trong `#modal-overlap-list` (dùng đúng hệ màu Dark Pastel, không hardcode màu sáng).
2. **`mobile.css`**:
   - Tách rõ luật cuộn ngang chỉ áp dụng khi `[data-cal-view="week"]` (hoặc mặc định khi chưa có attribute):
     - Ở `[data-cal-view="day"]` và `[data-cal-view="3day"]`: `#cal-days-header`, `#cal-goals-row`, `#cal-columns-container`, `.cal-grid-body` đều dùng `width: 100% !important; min-width: 0 !important;` và `grid-template-columns: 1fr` / `repeat(3, minmax(0, 1fr))` để **vừa khít 360px không có cuộn ngang**.
   - Đảm bảo `.cal-view-switch` & `#cal-peek-bar` vừa vặn trên màn hình `360px` (`scrollWidth <= innerWidth`).
3. **`sync.js`**:
   - Cập nhật [`initMobileCalendarSync`](../../sync.js#L550-L586): chỉ auto-scroll tới `.today-col` khi `.calendar-wrapper` ở chế độ `'week'` (không lệch scroll khi người dùng mở ở chế độ `'day'` hoặc `'3day'`).

---

## Kế hoạch kiểm thử (Verification)

1. **Kiểm tra tĩnh**:
   ```bash
   node --check app.js && node --check sync.js && node --check calendar-layout.js
   ```
   Kiểm tra `?v=...` đã tăng ở `index.html` cho mọi file vừa sửa.
2. **Kiểm thử trình duyệt thực tế (`python3 -m http.server`) trên Desktop `1280×800` & Mobile `360×800`**:
   - **Desktop `1280×800`**:
     - Chuyển qua lại `Ngày` / `3 ngày` / `Tuần`, nhấn `‹` / `Hôm nay` / `›`, bấm vào tiêu đề cột ngày để zoom sang `Ngày`, F5 kiểm tra `localStorage` giữ nguyên góc nhìn.
     - Đưa chuột vào các thẻ bị che / hẹp → thẻ nổi lên (`zIndex >= 44`), mở rộng đọc trọn chữ không tràn qua cột bên cạnh; kéo dời ngày/giờ, kéo resize và kéo tạo việc mới vẫn mượt.
     - Bấm huy hiệu `⚡N` trên cụm trùng `>= 3` lịch → mở `#modal-overlap-list`, kiểm tra đổi trạng thái + mở tiếp `#modal-task-view` / `#modal-tkb`, bấm `Esc` đóng đúng 1 modal trên cùng.
   - **Mobile `360×800`**:
     - Chế độ `Ngày` & `3 ngày`: xác nhận `document.documentElement.scrollWidth <= window.innerWidth`, 0 thanh cuộn ngang ở cả bảng lịch lẫn header.
     - Chế độ `Tuần`: cuộn ngang 3 tầng đồng bộ, cột giờ `#cal-time-labels` che đúng phía trên thẻ lịch.
     - Chạm 1 lần vào thẻ rõ → mở thẳng chi tiết; chạm 1 lần vào thẻ `.is-covered`/`.is-narrow` → nổi `.is-peeked` + hiện `#cal-peek-bar`; chạm lần 2 → mở chi tiết; bấm nút `Xem N lịch trùng` → mở `#modal-overlap-list`.
   - Đảm bảo **0 lỗi Console**.

---

## Quy trình hoàn tất Phase 2
1. Dọn file tạm nếu có (`git status`).
2. Cập nhật [`AGENTS.md`](../../AGENTS.md) (nếu có chi tiết cần bổ sung) và đánh dấu `- [x]` cho **Phase 2** trong [`docs/plans/megaplan-calendar-google-overlap.md`](./megaplan-calendar-google-overlap.md).
3. Tự động `git add`, `git commit` với thông điệp rõ nghĩa và `git push origin main`.
4. In nguyên văn khung **Prompt mở phiên của Phase 3** (copy từ [`cal-phase-3-full-qa-bugfix.md`](./cal-phase-3-full-qa-bugfix.md)) ở cuối câu trả lời.
