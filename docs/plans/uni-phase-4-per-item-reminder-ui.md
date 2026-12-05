# Phase 4: Chỉnh thời gian báo trước cho từng lịch (Tasks · TKB cố định · Tiết trường 12A2)

- **Phạm vi**: Gắn bộ chọn thời gian báo trước linh hoạt (*Mặc định / Tắt / Đúng giờ 0p / 5p / 10p / 15p / 30p / 60p / Tùy chỉnh số phút*) vào toàn bộ 3 loại lịch trên Thời khóa biểu (Modal Thêm/Sửa Task + Popup Xem Task, Form & Danh sách TKB cố định, Modal chi tiết Tiết học trường 12A2), sửa an toàn việc lưu TKB trường để **bảo toàn cấu hình nhắc khi chỉnh Ma trận TKB 12A2**, hiển thị dấu hiệu nhắc tinh tế trên thẻ Lịch tuần & Timeline tab **Hôm nay**, và tự đồng bộ lại lịch nhắc ngay khi kéo-thả/đổi giờ.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành **Phase 1**, **Phase 2** và **Phase 3**.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 4 của lộ trình Hợp nhất Luyện đề & Lỗi sai vào Chuyên đề + Thông báo Lịch học PWA theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-unified-exams-reminders.md và docs/plans/uni-phase-4-per-item-reminder-ui.md.
2. Triển khai trọn vẹn Phase 4 trong index.html, app.js, reminders.js, mastery.js, style.css và mobile.css (tăng ?v=... trong index.html):
   - Tích hợp bộ chọn nhắc lịch (Mặc định / Tắt / Đúng giờ 0p / 5p / 10p / 15p / 30p / 60p / Tùy chỉnh phút 1..720) vào: (a) #modal-task & đổi nhanh ngay trong #modal-task-view; (b) #form-tkb & chỉnh trực tiếp từng dòng trong #tkb-list; (c) #modal-school-slot (mặc định TẮT, bật/chỉnh riêng từng tiết).
   - Sửa #btn-save-school-slot và #btn-save-school-matrix trong app.js để BẢO TOÀN trường reminder khi sửa tên môn/ma trận TKB 12A2.
   - Hiển thị dấu hiệu nhắc tinh tế (🔔15p / 🔔30p / 🔕) trên thẻ Lịch tuần và Timeline tab Hôm nay; nhấn vào lịch TKB cố định ở tab Hôm nay mở nhanh #modal-tkb; phát studyos:reminders-updated mỗi khi kéo-thả/đổi giờ/Smart Paste/Xếp lịch tự động.
3. Kiểm thử đầy đủ: node --check toàn bộ file JS đã sửa; chạy HTTP server cục bộ kiểm tra Desktop 1280×800 và Mobile 360×800 (tạo/sửa Task với số phút tùy chỉnh VD 25p & Tắt; thêm/sửa trực tiếp nhắc trên TKB cố định; bật nhắc 10p cho Tiết 1 Thứ 2 rồi mở Ma trận TKB 12A2 lưu lại xác nhận KHÔNG bị mất cài đặt nhắc; kéo-thả task đổi giờ kiểm tra danh sách Lịch sắp nhắc hôm nay cập nhật ngay; 0 lỗi Console, 0 tràn ngang).
4. Cập nhật AGENTS.md (nếu cần) và đánh dấu [x] Phase 4 trong docs/plans/megaplan-unified-exams-reminders.md.
5. Tự động git commit và git push origin main, rồi in nguyên văn Prompt mở phiên của Phase 5 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. Widget chọn thời gian nhắc lịch thống nhất (`Mặc định (Xp)` / `Tắt` / `Đúng giờ (0p)` / `5p` / `10p` / `15p` / `30p` / `60p` / `Tùy chỉnh...` + ô nhập phút `1..720`) hoạt động mượt mà ở cả 3 modal:
   - **Task (`#modal-task`)** và dòng đổi nhanh ngay trong **Popup Xem Task (`#modal-task-view`)**.
   - **TKB cố định (`#modal-tkb`)**: chọn khi thêm mới trong `#form-tkb` **VÀ** có dropdown/chỉnh nhanh ngay trên từng dòng trong `#tkb-list` (không cần xóa để tạo lại).
   - **Tiết học trường (`#modal-school-slot`)**: mặc định *Tắt*; người dùng có thể bật riêng cho tiết đó (VD chọn `10p` hoặc `30p` cho tiết có Kiểm tra) và bấm Lưu.
2. Lưu môn học ở `#btn-save-school-slot` và lưu toàn bảng ở `#btn-save-school-matrix` **không làm mất** cài đặt `reminder` đã cấu hình trên các tiết.
3. Thẻ trên **Lịch tuần** và dòng trên **Timeline Hôm nay** hiển thị tinh tế:
   - Task / TKB cố định tắt nhắc → hiện icon nhỏ `🔕`.
   - Task / TKB cố định chỉnh phút khác mặc định (VD `30p`) → hiện `🔔30p`.
   - Tiết trường 12A2 được bật nhắc → hiện `🔔10p` (còn tiết trường mặc định tắt thì không hiện badge để giữ sạch sẽ).
4. Nhấn vào dòng `[TKB]` cố định trên Timeline tab **Hôm nay** mở nhanh `#modal-tkb` để chỉnh giờ nhắc tiện lợi trên điện thoại.
5. Mọi thao tác làm thay đổi lịch (kéo-thả dời giờ, kéo cạnh resize, sửa status `done`/`canceled`, Smart Paste, Xếp lịch ôn dạng yếu) đều cập nhật lại lịch nhắc & danh sách *"Lịch sắp nhắc hôm nay"* tức thì qua `studyos:reminders-updated`.

---

## Đặc tả kỹ thuật chi tiết

### 1. `[MODIFY] reminders.js` — Bộ helper giao diện chọn thời gian nhắc dùng chung
- Expose trên `window.StudyOSReminders`:
  - `buildReminderPickerOptionsHtml(kind, currentReminder)`: trả về danh sách `<option>` chuẩn:
    - `inherit`: với `task`/`fixed` là `Mặc định (${defaultMins}p)`; với `school` là `Tắt (mặc định tiết trường)`.
    - `off`: `Tắt nhắc lịch này` (chỉ cần hiện riêng với `task`/`fixed`, hoặc đồng nhất cho dễ hiểu).
    - `0`: `Đúng giờ bắt đầu (0p)`.
    - `5`, `10`, `15`, `30`, `60`: các mốc phổ biến.
    - `custom`: `Tùy chỉnh số phút...`.
  - `syncPickerDom(selectEl, customInputWrapEl, customInputEl, kind, reminderObj)`: điền đúng giá trị ban đầu vào `<select>` + ô nhập số phút (hiện ô nhập khi không khớp preset).
  - `readPickerDom(selectEl, customInputEl, kind)`:
    - Nếu `'inherit'` → trả về `undefined` (xóa trường `reminder` để tự kế thừa mặc định chung).
    - Nếu `'off'` → trả về `{ enabled: false }`.
    - Nếu `'custom'` hoặc số → kẹp `Math.max(0, Math.min(720, Math.round(Number(val) || 0)))` → trả về `{ enabled: true, minutesBefore: mins }`.
  - `formatReminderBadgeText(kind, item)`: trả về text ngắn gọn (VD `'🔔30p'`, `'🔔0p'`, `'🔕'`, hoặc `''` nếu dùng cấu hình mặc định bình thường) dùng cho cả Lịch tuần lẫn Timeline Hôm nay.
  - `formatReminderReadable(kind, item)`: trả về mô tả đầy đủ cho Popup Xem Task và Modal Cài đặt (VD `'Báo trước 15 phút (mặc định)'`, `'Báo trước 25 phút'`, `'Đã tắt nhắc riêng'`).

### 2. `[MODIFY] index.html` & `app.js`
1. **Task Modal (`#modal-task`) & Task View (`#modal-task-view`)**:
   - Trong [`index.html`](../../index.html) (`#form-task`): thêm 1 `.form-group` gọn *"Thông báo nhắc trước"* gồm `<select id="task-reminder-mode">` + `<div class="rem-custom-wrap hidden" id="task-reminder-custom-wrap"><input type="number" id="task-reminder-custom-min" min="0" max="720" /> phút</div>`.
   - Trong `openTaskModal(...)`: điền trạng thái `task?.reminder` vào 2 control trên; khi submit `#form-task` đọc qua `StudyOSReminders.readPickerDom(...)` và gán hoặc xóa `payload.reminder`, sau đó phát `studyos:reminders-updated`.
   - Trong `openTaskViewModal(taskId)`: thêm hàng `.tv-row` biểu tượng `🔔` hiển thị cấu hình nhắc kèm dropdown/input đổi nhanh trực tiếp giống cách đổi `status` inline (`#tv-inline-reminder`), lưu ngay khi đổi và gọi `renderCalendar()` + phát `studyos:reminders-updated`.
2. **Fixed TKB Modal (`#modal-tkb`)**:
   - Trong `#form-tkb`: thêm control `<select id="tkb-reminder-mode">` + input tùy chỉnh `#tkb-reminder-custom-min`; khi submit gắn `reminder` nếu có tùy chỉnh.
   - Trong `renderTkbList()`: mỗi dòng `.tkb-row` ngoài badge, tên và giờ sẽ có thêm bộ chọn nhỏ gọn `data-tkb-rem-sel="${item.id}"` + input tùy chỉnh inline `data-tkb-rem-custom="${item.id}"` để đổi số phút báo trước ngay tại chỗ cho từng khung giờ TKB cố định.
3. **School Slot Modal (`#modal-school-slot`) & Ma trận TKB (`#btn-save-school-matrix`)**:
   - Trong `#modal-school-slot` (trong box *"Môn học cố định của tiết này"*): thêm dòng *"Nhắc lịch cho tiết này (mặc định Tắt)"* với `<select id="school-slot-reminder-mode">` + `<input type="number" id="school-slot-reminder-custom-min" />`.
   - **Cập nhật `#btn-save-school-slot`** trong [`app.js`](../../app.js):
     - Đọc `reminderVal = StudyOSReminders?.readPickerDom(...)`.
     - Khi lưu vào `state.schoolSchedule[schedKey]`:
       - Nếu có tên môn: gán `{ name, ...(reminderVal ? { reminder: reminderVal } : {}) }`.
       - Nếu tên trống nhưng có `reminderVal`: có thể cảnh báo hoặc chỉ lưu `reminder` nếu bật, xóa sạch nếu không có cả môn lẫn nhắc.
     - Có thể bấm đổi nhắc lịch lưu cùng nút `Lưu môn học` (đổi nhãn nút thành `Lưu tiết học`) hoặc tự lưu ngay khi đổi dropdown nhắc.
   - **SỬA LỖI BẢO TOÀN Ở `#btn-save-school-matrix`** trong [`app.js`](../../app.js):
     ```js
     const prev = state.schoolSchedule[key];
     if (val) {
       state.schoolSchedule[key] = prev?.reminder ? { name: val, reminder: prev.reminder } : { name: val };
     } else {
       delete state.schoolSchedule[key];
     }
     ```
     (Làm tương tự cho nhánh khôi phục hoặc bất kỳ chỗ nào ghi `state.schoolSchedule[key]`).
4. **Badges trên Lịch tuần & Hook cập nhật**:
   - Trong `renderCalendar()`:
     - Trên `.task-card`, `.fixed-tkb`, và `.school-slot`: nếu `StudyOSReminders?.formatReminderBadgeText` trả về non-empty, hiển thị pill nhỏ gọn `.cal-rem-badge` (không làm chật/che tiêu đề trên thẻ thấp).
   - Tại `initCalendarMoveResize()`, `#btn-delete-task`, `[data-cycle-status]`, `[data-del-tkb]`, và `applyAutoReviewToCalendar` ([`mastery.js`](../../mastery.js)) / Smart Paste (`automation.js`): phát `window.dispatchEvent(new CustomEvent('studyos:reminders-updated'))` để làm mới đồng hồ đếm & modal preview ngay.

### 3. `[MODIFY] mastery.js` (Timeline tab `Hôm nay`)
- Trong `renderTodayDashboard()`:
  - Khi duyệt timeline ngày hôm nay (`school`, `fixed`, `task`), kiểm tra `window.StudyOSReminders?.formatReminderBadgeText(...)` và gắn badge nhỏ gọn vào `.today-tl-badges`.
  - Gắn `data-today-fixed="true"` click listener mở nhanh `openTkbModal()` nếu có trên `window` (expose `window.openTkbModal = openTkbModal` ở `app.js`).

### 4. `[MODIFY] style.css` & `mobile.css`
- Style gọn đẹp cho `.cal-rem-badge`, `.today-rem-badge`, `.tkb-row-rem-wrap`, `.rem-picker-row`, `.rem-custom-wrap`.
- Ở `360px` (`mobile.css`): các dòng TKB cố định (`#tkb-list .tkb-row`) tự xuống 2 tầng mượt mà nếu màn hình hẹp để phần chọn nhắc không bóp nghẹt tên môn.

---

## Kế hoạch kiểm thử Phase 4

1. **Static check**:
   - `node --check app.js && node --check reminders.js && node --check mastery.js`
2. **HTTP Server E2E (`1280×800` & `360×800`)**:
   - **Tasks**: Tạo task mới với nhắc `Tùy chỉnh 25 phút` → xác nhận thẻ hiện `🔔25p`; mở Popup Xem Task đổi nhanh thành `Tắt nhắc` → thẻ đổi `🔕`; đổi lại `Mặc định (15p)`.
   - **TKB cố định**: Tạo lịch học thêm có nhắc `30p`, sau đó chỉnh trực tiếp dòng đó trong `#tkb-list` thành `Đúng giờ (0p)` → reload F5 vẫn giữ nguyên `0p`.
   - **Tiết học trường 12A2**: Mở Tiết 1 Thứ 2, bật nhắc `10p` → mở **TKB 12A2** (ma trận) đổi tên 1 môn bất kỳ và nhấn **Lưu TKB trường** → mở lại Tiết 1 Thứ 2 xác nhận nhắc `10p` vẫn còn nguyên!
   - **Đồng bộ Hôm nay & Lịch sắp nhắc**: Mở Modal **`🔔 Nhắc lịch`** xác nhận phần *"Lịch sắp nhắc hôm nay"* liệt kê đúng phút nhắc từng mục vừa chỉnh (và không liệt kê Tiết trường chưa bật); kiểm tra tab **Hôm nay** trên `360×800` 0 tràn ngang, 0 lỗi Console.
