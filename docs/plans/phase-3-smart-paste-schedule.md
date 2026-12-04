# Phase 3: Smart Paste lịch livestream Group FB → Tự xếp Lịch tuần (A3)

- **Phạm vi**: Tạo module `automation.js`, xây dựng công cụ phân tích lịch livestream/bài đăng tiếng Việt từ Group Facebook/Zalo và kiểm tra xung đột giờ (`getBusyIntervalsForDate`) để nhập hàng loạt lên Lịch tuần.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Nên hoàn thành Phase 1 & Phase 2 trước (để thứ tự load script trong `index.html` khớp chuẩn).

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 3 theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-studyos-upgrade.md và docs/plans/phase-3-smart-paste-schedule.md.
2. Triển khai trọn vẹn Phase 3 (tạo automation.js với parser Smart Paste tiếng Việt + helper getBusyIntervalsForDate dùng chung cho Phase 4, thêm jumpCalendarToDate vào app.js, gắn nút vào index.html, style trong style.css & mobile.css, tăng ?v=...).
3. Kiểm thử bằng node --check và HTTP server cục bộ trên Desktop + Mobile 360px với đủ 4 mẫu lịch tiếng Việt thực tế trong tài liệu.
4. Cập nhật AGENTS.md (thêm automation.js vào Bản đồ mã nguồn), đánh dấu [x] Phase 3 trong docs/plans/megaplan-studyos-upgrade.md.
5. Tự động git commit và git push origin main, sau đó in lại Prompt mở phiên cho Phase 4 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. Tab Lịch tuần có nút **`📋 Dán lịch nhanh`** mở modal `#modal-smart-schedule`.
2. Dán đoạn tin nhắn/bài đăng lịch livestream tiếng Việt bất kỳ → bộ phân tích offline chạy tức thì, nhận diện chính xác Thứ/Ngày, Khung giờ (hoặc giờ bắt đầu + thời lượng mặc định), Tên bài học, Môn học và URL đính kèm.
3. Hiển thị **bảng xem trước chỉnh sửa được từng dòng**, tự động cảnh báo **`⚠ Trùng giờ`** nếu khung giờ đè lên Tiết học trường 12A2, TKB cố định hoặc Task đã có.
4. Expose helper tái sử dụng `window.StudyOSAuto.getBusyIntervalsForDate(isoDate)` để Phase 4 (tự xếp lịch ôn dạng yếu) dùng lại trực tiếp.

---

## Cấu trúc dữ liệu & Hợp đồng API

### 1. API công khai của `automation.js` (`window.StudyOSAuto`)
```js
window.StudyOSAuto = {
  // Trả về danh sách các khoảng thời gian đã bận trong ngày isoDate ('YYYY-MM-DD')
  // Gom từ: schoolSchedule (nếu showSchoolTkb), fixedTkb (nếu showFixedTkb), và tasks (status !== 'canceled')
  getBusyIntervalsForDate(isoDate), // -> [{ startMin, endMin, label, source: 'school'|'fixed'|'task' }]

  // Kiểm tra 1 khoảng [startMin, endMin] có giao với bất kỳ khoảng bận nào không
  findConflicts(isoDate, startMin, endMin), // -> mảng các interval bị trùng

  // Parser lịch tiếng Việt thuần JS
  parseVietnameseScheduleText(rawText, options),

  // Mở modal Smart Paste (tái sử dụng)
  openSmartScheduleModal(presetText)
};
```

### 2. Helper trong `app.js`
```js
function jumpCalendarToDate(isoDate) {
  if (!isoDate) return;
  currentWeekStart = getMonday(parseDateISO(isoDate));
  switchTab('calendar');
}
```

---

## Chi tiết thay đổi từng file

### 1. `[NEW] automation.js` (IIFE module)
- **`getBusyIntervalsForDate(isoDate)`**:
  - Chuyển `isoDate` sang `date = parseDateISO(isoDate)` và `dow = date.getDay()`.
  - Nếu `state.settings?.showSchoolTkb` và `dow >= 1 && dow <= 5`: duyệt `SCHOOL_PERIODS`, bỏ qua `p.onlyMonday && dow !== 1`; nếu có `state.schoolSchedule[\`${dow}_${p.id}\`]?.name?.trim()` hoặc `state.schoolDayTasks[\`${isoDate}_${p.id}\`]?.length` → đẩy `{ startMin: p.startMin, endMin: p.endMin, label: cfg?.name || p.label, source: 'school' }`.
  - Nếu `state.settings?.showFixedTkb`: duyệt `state.fixedTkb` lọc `Number(f.dayOfWeek) === dow` → đẩy `{ startMin: f.startMin, endMin: f.endMin, label: f.title, source: 'fixed' }`.
  - Duyệt `state.tasks`: lọc `t.date === isoDate && t.status !== 'canceled'` → đẩy `{ startMin: t.startMin, endMin: t.endMin, label: t.title, source: 'task' }`.
  - Sắp xếp theo `startMin`.
- **Bộ phân tích lịch tiếng Việt (`parseVietnameseScheduleText`)**:
  - Tham số `options`: `{ weekStartDate, defaultDurationMin = 90, defaultSubject = 'toan' }`.
  - Tách văn bản theo dòng (`\r?\n`). Giữ `contextDate` (hỗ trợ trường hợp dòng trên ghi *"Thứ 3 (08/12):"* và nhiều dòng gạch đầu dòng phía dưới là các ca học của ngày đó!).
  - **Nhận diện Thứ / Ngày** (ưu tiên ngày cụ thể trước, sau đó mới tới thứ):
    - Ngày `dd/mm/yyyy` hoặc `dd/mm` (tự lấy năm hợp lý từ `weekStartDate`, tránh nhảy lùi quá khứ khi sang đầu năm mới).
    - `hôm nay` / `hom nay` → ngày hiện tại; `ngày mai` / `ngay mai` → ngày mai.
    - `thứ 2`..`thứ 7`, `t2`..`t7`, `thu 2`..`thu 7`, `cn`, `chủ nhật`, `chu nhat` → map chính xác vào tuần đang xem (`weekStartDate` là Thứ 2, nên `T2 = +0`, ..., `T7 = +5`, `CN = +6`).
  - **Nhận diện Khung giờ**:
    - Khoảng giờ: `(\d{1,2})[hg:](\d{2})?\s*[-–~đến]+\s*(\d{1,2})[hg:](\d{2})?` (chú ý xử lý dạng `20h-21h30`, `19:30 - 21:00`, `7h30-9h`).
    - Giờ đơn lẻ: `(\d{1,2})[hg:](\d{2})?` hoặc `(\d{1,2})h` (ví dụ `20h`, `20h30`, `19g15`, kèm hỗ trợ ngữ cảnh `tối` nếu viết `8h tối` → `+12h`). Khi chỉ có giờ bắt đầu thì `endMin = Math.min(END_MIN, startMin + defaultDurationMin)`.
    - Đảm bảo `startMin >= START_MIN` (`04:30`) và `endMin <= END_MIN` (`24:00`).
  - **Trích xuất URL & Làm sạch Tiêu đề**:
    - Tách mọi `https?://[^\s)\]]+` thành mảng `lessonLinks: [{ id: uid(), title: 'Link bài học', url }]` (nếu có nhiều link hoặc nhận diện domain `facebook` → `'Link Group FB'`, `tenschool` → `'Link TenSchool'`, `drive.google` → `'Tài liệu Drive'`).
    - Xóa phần ngày/giờ/URL/dấu `:` `-` thừa khỏi dòng để ra tên nhiệm vụ sạch sẽ.
  - **Tự đoán môn học (`guessSubjectFromLine`)**:
    - `hsg` nếu chứa `hsg`, `đội tuyển`, `tphcm`;
    - `toan` nếu chứa `toán`, `toan`, `đức`, `te`, `ns`, `tích phân`, `oxyz`, `hàm số`;
    - `hoa` nếu chứa `hóa`, `hoa`, `trọng`, `este`, `polymer`, `điện phân`;
    - `ly` nếu chứa `lý`, `lí`, `mapstudy`, `nhiệt`, `hạt nhân`, `từ trường`;
    - Nếu không khớp → dùng `defaultSubject`.
- **Modal `#modal-smart-schedule`**:
  - Textarea dán lịch kèm placeholder ví dụ trực quan + nút `✨ Dán ví dụ mẫu` nhỏ để test nhanh.
  - Hàng cấu hình: Chọn `Môn mặc định`, `Thời lượng mặc định` (60/90/120p), `Tuần áp dụng` (`Tuần đang xem trên Lịch` / `Tuần sau`).
  - Vùng ghi chú chừa sẵn placeholder container `#smart-schedule-ai-slot` (sẽ được Phase 6 gắn nút AI fallback vào sau).
  - Bảng xem trước `#smart-schedule-preview`: mỗi item có checkbox, input `date`, input `start`/`end` (`HH:MM`), select môn, input tiêu đề, badge số link + badge `⚠ Trùng giờ (chi tiết)` khi `findConflicts` khác rỗng.
  - Footer: `✓ Thêm N lịch vào Lịch tuần` → đẩy vào `state.tasks`, gọi `saveState()`, `jumpCalendarToDate(earliestDate)`, đóng modal và `showToast`.

### 2. `[MODIFY] index.html`
- Trong `#view-calendar .header-right` (dòng ~170–182), thêm nút `<button class="btn-ghost btn-sm" id="btn-open-smart-schedule">📋 Dán lịch nhanh</button>` ngay trước nút `+ Thêm việc`.
- Nhúng `<script src="automation.js?v=1"></script>` sau `resources.js` và trước `pomodoro.js`.
- Tăng `?v=...` cho `app.js`, `style.css`, `mobile.css`.

### 3. `[MODIFY] app.js`
- Thêm `function jumpCalendarToDate(isoDate)` (cập nhật `currentWeekStart = getMonday(parseDateISO(isoDate))` và `switchTab('calendar')`).

### 4. `[MODIFY] style.css` & `mobile.css`
- Style modal `#modal-smart-schedule`, hàng config, danh sách preview `.smart-sched-row` (có badge `.conflict-pill` màu cam/đỏ cảnh báo trùng giờ).
- Trong `mobile.css` `@media (max-width: 960px)`: card xem trước xếp dọc gọn gàng trên `360px`, input date & giờ vừa hàng, không tràn ngang.

---

## Cạm bẫy & Edge cases cần tránh

1. **Regex giờ bắt nhầm số bài/đề (VD: *"Chữa đề số 05"* hay *"Câu 12"*)**: Chỉ coi là giờ đơn lẻ khi có đơn vị giờ rõ ràng (`h`, `g`, `:` giữa 2 chữ số kiểu `20:00`, `20h`, `19h30`, `20g15`), tuyệt đối không khớp số trơn như `05` hay `12`.
2. **Múi ngày khi gõ `T2`..`CN`**: Trong JS `Date.getDay()`, Chủ nhật là `0`, Thứ 2 là `1`... Thứ 7 là `6`. Cần map cẩn thận: với `weekStartDate` (luôn là Thứ 2), offset ngày là `T2→0, T3→1, T4→2, T5→3, T6→4, T7→5, CN→6`.
3. **Dòng không có giờ nhưng nằm dưới 1 tiêu đề ngày, hoặc link nằm ở dòng ngay bên dưới**: Nếu một dòng chỉ chứa mỗi URL (`/^https?:\/\/\S+$/i`), tự gộp URL đó làm `lessonLinks` cho item ngay phía trên thay vì tạo thành 1 task rỗng!
4. **Dán ngày `dd/mm` rơi vào tháng 1 khi đang là tháng 12**: Nếu tuần đang xem ở tháng 12/2026 mà ngày ghi `02/01`, ưu tiên chọn năm tiếp theo nếu chênh lệch > 6 tháng lùi về quá khứ.

---

## Kế hoạch kiểm thử (Verification)

1. **Cú pháp JS**:
   ```bash
   node --check automation.js && node --check app.js
   ```
2. **Test thực tế 4 mẫu tin nhắn tiếng Việt trên trình duyệt (`http://localhost:8080`)**:
   - **Mẫu 1 (1 dòng/buổi)**:
     `T3 20h00: Live Toán TE - Nguyên hàm từng phần https://tenschool.vn/bai1`
     `T5 19h30-21h30: Chữa đề Hóa EN số 04 https://facebook.com/groups/123`
   - **Mẫu 2 (Header ngày + nhiều dòng con + link dòng riêng)**:
     `Thứ 7 (12/12):`
     `- 08h30: Tổng ôn Vật lí hạt nhân (Mapstudy)`
     `https://mapstudy.edu.vn/bai-hoc`
     `- 19h-21h: Luyện đề HSG Toán TP.HCM`
   - **Mẫu 3 (Trùng giờ TKB 12A2)**:
     `Thứ 2 09h00: Tự học Toán` → phải hiện cảnh báo `⚠ Trùng giờ` với tiết học trên trường sáng Thứ 2!
   - **Mẫu 4 (Hôm nay / Ngày mai)**:
     `Ngày mai 20g15: Làm bài tập về nhà` → ra đúng ngày mai `20:15–21:45`.
3. Kiểm tra thêm hàng loạt vào Lịch tuần, nhảy đúng tuần, sửa/mở Task vừa tạo thấy đủ `lessonLinks`, reload F5 còn nguyên dữ liệu, kiểm tra Mobile `360px` không tràn ngang và 0 lỗi Console.
