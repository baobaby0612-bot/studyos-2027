# Phase 4: Liên kết tự động Luyện đề ↔ Chuyên đề ↔ Xếp lịch khe trống (A5)

- **Phạm vi**: Kết nối khép kín 3 tab **Bảng luyện đề ↔ Bản đồ Chuyên đề ↔ Lịch tuần** (`A5`): chọn nhanh từng Dạng toán nhỏ trong Modal Đề thi, tự đếm `⚠ Sai N đề` trên cây chuyên đề, đề xuất 1 chạm đánh dấu `Còn yếu` sau khi lưu đề có lỗi, và công cụ **`⚡ Xếp lịch ôn dạng yếu`** tự tìm khe giờ trống tránh TKB 12A2 / TKB cố định / Task đã có.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành Phase 2 (`subtopics` trong `mastery.js`) và Phase 3 (`window.StudyOSAuto.getBusyIntervalsForDate` trong `automation.js`).

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 4 theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-studyos-upgrade.md và docs/plans/phase-4-exam-mastery-calendar-link.md.
2. Triển khai trọn vẹn Phase 4 (cập nhật app.js phát sự kiện studyos:exam-saved, nâng cấp mastery.js & mastery.css với chip dạng toán nhỏ, thống kê ⚠ Sai N đề, hộp thoại đánh dấu Còn yếu sau lưu đề, và thuật toán + modal ⚡ Xếp lịch ôn dạng yếu dùng window.StudyOSAuto.getBusyIntervalsForDate; cập nhật ?v=... trong index.html).
3. Kiểm thử bằng node --check và HTTP server cục bộ trên Desktop + Mobile 360px (nhập đề sai -> check ⚠ Sai N đề & đề xuất Còn yếu -> chạy Xếp lịch ôn tránh trùng TKB 12A2 và đẩy lên Lịch tuần).
4. Cập nhật AGENTS.md nếu cần và đánh dấu [x] Phase 4 trong docs/plans/megaplan-studyos-upgrade.md.
5. Tự động git commit và git push origin main, sau đó in lại Prompt mở phiên cho Phase 5 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. Trong Modal Đề thi (`#modal-exam`), vùng gợi ý `#exam-mastery-chips` hiển thị cả chip **Chuyên đề** lẫn chip **Dạng toán nhỏ** tương ứng với môn đang chọn để gắn nhanh lỗi sai chính xác từng dạng.
2. Trên tab **Chuyên đề**, hệ thống tự thống kê từ `state.exams` để hiện badge **`⚠ Sai N đề`** ngay bên cạnh chuyên đề & dạng toán nhỏ bị mất điểm (chạm/hover xem danh sách đề đã sai).
3. Ngay sau khi lưu một đề thi đã chấm có câu sai hoặc ghi chú lỗi, nếu có chuyên đề/dạng toán nhỏ khớp tên đang ở mức khác `Còn yếu`, hiện `askConfirm` nhẹ cho phép bấm 1 nút chuyển thành `Còn yếu`.
4. Nút **`⚡ Xếp lịch ôn dạng yếu`** trên tab Chuyên đề tự gom toàn bộ dạng toán nhỏ (và chuyên đề không có dạng con) đang `Còn yếu`, ưu tiên mục `⚠ Sai N đề` cao hơn, tìm các khe giờ trống hợp lệ trong 7 ngày tới dựa theo `window.StudyOSAuto.getBusyIntervalsForDate()`, cho xem trước và đẩy hàng loạt thành Task lên Lịch tuần (kèm sẵn link bài giảng nếu dạng đó có link!).

---

## Cấu trúc dữ liệu & Thuật toán

### 1. Chuẩn hóa & Khớp tên Chuyên đề / Dạng toán (`normalizeTopicToken`)
- Chuẩn hóa chữ thường, gộp khoảng trắng, bỏ dấu câu thừa và tiền tố dạng `"dạng 1:"` khi so sánh phụ:
  - Khớp khi token trong `exam.topics` (tách bởi `,` hoặc `;`) bằng hoặc bao hàm tên chuyên đề/dạng toán nhỏ, hoặc xuất hiện trong ghi chú câu sai (`extractWrongItemsFromExam(exam)` + `exam.mistakes`).
  - Lọc chính xác theo cùng `exam.subject === masterySub.id`.

### 2. Sự kiện `studyos:exam-saved` từ `app.js`
- Cuối `#form-exam` submit handler trong `app.js` (ngay sau `renderAnalytics()`):
  ```js
  window.dispatchEvent(new CustomEvent('studyos:exam-saved', { detail: { exam: payload } }));
  ```

### 3. Thuật toán tìm khe giờ trống (`findFreeSlotsForWeakReview`)
- Đầu vào cấu hình từ modal `#modal-auto-review`:
  - `daysAhead`: mặc định `7` ngày (tính từ hôm nay nếu còn khe giờ tối trong tương lai, hoặc bắt đầu từ ngày mai).
  - `sessionDuration`: `45 | 60 | 90` phút (mặc định `60`).
  - `maxPerDay`: `1 | 2 | 3` buổi/ngày (mặc định `2`).
  - `bufferMin`: `15` phút đệm giữa các việc/tiết học.
  - Khung giờ mong muốn (tích chọn):
    - `evening` (mặc định bật): `19:00 – 23:00` (1140–1380) mọi ngày.
    - `earlyMorning` (tùy chọn tắt): `05:00 – 06:30` (300–390) T2–T6.
    - `weekendDay` (mặc định bật cho T7 & CN): `08:00 – 11:30` (480–690) và `14:00 – 17:30` (840–1050).
- Với mỗi ngày `d` từ `0` đến `daysAhead - 1`:
  - Nếu là hôm nay (`d === 0`), nâng mốc bắt đầu tối thiểu lên `Math.ceil((nowMin + 15) / 15) * 15` để không xếp vào giờ đã trôi qua!
  - Lấy `busy = window.StudyOSAuto.getBusyIntervalsForDate(isoDate)` (nếu không có hàm vì lý do nào đó, fallback kiểm tra `state.tasks`, `state.fixedTkb`, `state.schoolSchedule`).
  - Mở rộng mỗi khoảng `busy` thêm `bufferMin` ở hai đầu khi tính khe trống (hoặc chỉ kiểm tra khoảng cách tối thiểu `bufferMin` giữa các task tự xếp với nhau và với TKB).
  - Cắt các khoảng thời gian ưu tiên theo từng khung giờ trống có độ dài `>= sessionDuration`, lấy từng slot kích thước `sessionDuration`, gán lần lượt cho các mục trong hàng đợi yếu (đã sắp theo: số đề sai giảm dần → chưa xếp lịch ôn gần đây).

---

## Chi tiết thay đổi từng file

### 1. `[MODIFY] app.js`
- Trong `#form-exam` `submit` event (khoảng dòng 3130): sau `renderAnalytics()` phát `window.dispatchEvent(new CustomEvent('studyos:exam-saved', { detail: { exam: payload } }));`.
- Đảm bảo `renderExamsTable()` vẫn gọn sạch và không phá vỡ dòng code cũ.

### 2. `[MODIFY] mastery.js`
- **Nâng cấp `renderExamTopicSuggestions()`**:
  - Bên dưới hàng chip Chuyên đề, thêm vùng chọn gọn các **Dạng toán nhỏ** của chuyên đề đang chọn hoặc hiện dạng tag nhóm `<span class="exam-chip-group">` với các button `.exam-topic-chip.subchip` (click vào cũng thêm vào `#exam-topics` không trùng lặp).
- **Thống kê lỗi (`computeMasteryMistakeStats()`)**:
  - Cache nhẹ trong lần `renderMastery()`: trả về `Map` theo `topic.id` và `subtopic.id` gồm `{ count, exams: [{ id, name, date }] }`.
  - Render badge `<span class="mastery-err-badge" title="...">⚠ Sai N đề</span>` trên dòng chuyên đề / dạng toán nhỏ khi `count > 0`.
- **Listener `studyos:exam-saved`**:
  - Chỉ chạy khi `!exam.pending` và đề có mất điểm (`Number(exam.totalScore) < Number(exam.maxScore)` hoặc có lỗi ghi chú).
  - Tìm các topic/subtopic khớp tên trong môn `exam.subject` mà `level !== 1`.
  - Nếu có ít nhất 1 mục: bật `askConfirm` (dùng `setTimeout(..., 150)` sau khi đóng modal đề thi để không bị đè UX):
    - Title: `"Đánh dấu dạng bài còn yếu?"`
    - Message: `"Đề \"...\" vừa lưu có nhắc tới [Tên các mục]. Chuyển các mục này sang trạng thái 'Còn yếu' để ưu tiên ôn tập?"`
    - ConfirmText: `"Đánh dấu Còn yếu"`.
    - Nếu đồng ý → đặt `level = 1`, `saveState()`, re-render `mastery` nếu đang mở, `showToast`.
- **Auto-Scheduler Modal (`#modal-auto-review`)**:
  - Thêm nút `<button type="button" class="btn-ghost btn-sm accent-outline" id="btn-mastery-auto-schedule">⚡ Xếp lịch ôn dạng yếu</button>` vào `#view-mastery .header-right`.
  - Trong modal `#modal-auto-review`:
    - Thống kê nhanh: `"Tìm thấy X dạng toán / chuyên đề đang ở mức Còn yếu"` (nếu `X === 0` thì hiện thông báo khích lệ thân thiện và gợi ý đánh dấu các phần cần ôn).
    - Khối cấu hình (Số ngày, Thời lượng 45/60/90p, Tối đa buổi/ngày, Checkboxes khung giờ ưu tiên) + nút `↻ Tính lại lịch trống`.
    - Danh sách xem trước `#auto-review-preview-list`: mỗi slot cho phép tick chọn/bỏ, chỉnh ngày (`date`), giờ bắt đầu (`startMin` → input `HH:MM`), giờ kết thúc tự cập nhật hoặc sửa tay, hiển thị tên `[Ôn tập] <Tên dạng>` + nhãn môn + badge `⚠ Sai N đề` (nếu có) + icon `🔗` (nếu dạng đó có link bài học).
    - Nút **`✓ Đẩy N buổi vào Lịch tuần`**: tạo Task trong `state.tasks` (`status: 'todo'`, `subject: item.subjectId`, `notes: item.note`, `lessonLinks`: gắn `item.link` nếu có), gọi `saveState()`, gọi `window.jumpCalendarToDate(firstDate)` (từ Phase 3), đóng modal và `showToast`.

### 3. `[MODIFY] mastery.css` & `mobile.css`
- Style `.mastery-err-badge` (nền đỏ/cam dịu `rgba(242, 139, 130, 0.16)`, viền `rgba(242, 139, 130, 0.45)`, chữ `#f28b82`).
- Style `.exam-topic-chip.subchip`, `.auto-review-config`, `.auto-review-row`, badge lý do ưu tiên.
- Đảm bảo `#view-mastery .header-right` và `#modal-auto-review` hiển thị gọn đẹp, không tràn ngang ở `360px`.

### 4. `[MODIFY] index.html`
- Tăng `?v=...` cho `app.js`, `mastery.js`, `mastery.css`, `mobile.css`.

---

## Cạm bẫy & Edge cases cần tránh

1. **Không xếp trùng với việc vừa tạo trong cùng batch**: Khi vòng lặp xếp lịch đã gán slot 19:00–20:00 cho Dạng A vào ngày X, phải cộng thêm slot đó (kèm `bufferMin`) vào danh sách bận của ngày X trước khi xếp Dạng B!
2. **Không xếp slot ôn vào quá khứ của ngày hôm nay**: Nếu hiện tại là `20:30` và khung tối là `19:00–23:00`, khe khả dụng của hôm nay chỉ tính từ `20:45` trở đi (hoặc sang ngày mai nếu không đủ `sessionDuration`).
3. **Đề có điểm tối đa (10/10 hoặc 20/20) không được gợi ý đánh dấu `Còn yếu`**: Chỉ bật hộp thoại gợi ý khi đề thực sự bị trừ điểm hoặc có dòng câu sai.
4. **Hàng đợi yếu quá dài (> tổng slot trống trong 7 ngày)**: Các mục chưa đủ chỗ xếp phải hiện rõ ghi chú nhẹ ở chân modal (*"Còn Y mục chưa đủ khe trống trong 7 ngày — có thể tăng số ngày hoặc số buổi/ngày"*), không âm thầm bỏ rơi hay treo vòng lặp.

---

## Kế hoạch kiểm thử (Verification)

1. **Cú pháp JS**:
   ```bash
   node --check app.js && node --check mastery.js && node --check automation.js
   ```
2. **Kiểm thử luồng khép kín (`http://localhost:8080`)**:
   - **Bước 1 (Gắn dạng con & Đề thi)**: Vào tab Chuyên đề đảm bảo môn `Toán TN` có dạng `"Tính đơn điệu hàm hợp"` đang ở mức `Chưa ôn` (thêm 1 link mẫu). Vào tab Bảng luyện đề → `+ Thêm đề thi` → chọn `Toán TN`, đánh dấu sai 2 câu Phần I, bấm chọn chip dạng `"Tính đơn điệu hàm hợp"` → bấm `Lưu kết quả`.
   - **Bước 2 (Đề xuất 1 chạm & Đếm lỗi)**: Xác nhận hộp thoại `"Đánh dấu dạng bài còn yếu?"` xuất hiện → bấm đồng ý → sang tab Chuyên đề thấy `"Tính đơn điệu hàm hợp"` đã chuyển sang `Còn yếu` và hiện badge `⚠ Sai 1 đề`.
   - **Bước 3 (Xếp lịch khe trống)**: Bấm `⚡ Xếp lịch ôn dạng yếu` → xác nhận danh sách xem trước không có giờ nào đè lên TKB 12A2 ban ngày hay các Task/TKB cố định đã tạo → bấm Đẩy vào Lịch tuần → chuyển sang Lịch tuần thấy Task `[Ôn tập] Tính đơn điệu hàm hợp` đúng giờ, mở Task ra có sẵn link bài học.
   - **Mobile `360px`**: Kiểm tra `#modal-auto-review` và `#view-mastery .header-right` ở `360x800` → 0 tràn ngang, 0 lỗi Console.
