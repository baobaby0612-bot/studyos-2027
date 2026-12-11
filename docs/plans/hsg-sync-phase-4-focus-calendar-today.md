# Phase 4: Focus & Thi thật 120p, Lịch tuần + Rải lịch bộ đề + Nhắc lịch PWA, Auto-Scheduler & Tab Hôm nay (`studyos-2027`)

- **Phạm vi**: Kết nối toàn diện các bộ đề đồng bộ vào 4 trụ cột còn lại của hệ sinh thái StudyOS:
  1. **Focus & Thi thật 120p (`pomodoro.js`)**: nút 1 chạm `📄 Mở đề (HSG) ↗` ngay trong đồng hồ Thi thật (`#pomo-exam-link-pill`), đồng bộ tổng giờ Focus (cả Thi thật lẫn chữa đề) ngược sang `hsg_toan_tphcm`, truyền đúng `scoringTemplate` & `hsgSyncRef` qua cầu nối `#modal-exam-submit-bridge`.
  2. **Lịch tuần, Rải lịch bộ đề tự động & Nhắc lịch PWA (`app.js`, `mastery.js`)**: nút `📅 Xếp lịch` 1 đề, Modal **`#modal-schedule-exam-set`** rải lịch nhiều đề vào khe giờ trống (tránh TKB 12A2, lịch cố định, TKB Toán TENS và việc đã có; hỗ trợ nhắc PWA), bấm task trên Lịch (`#modal-task-view`) & Hôm nay có sẵn nút `⏱ Thi thật`, `📄 Mở đề (HSG) ↗`, `🔍 Chi tiết / Chấm điểm`; tự động đẩy `nextScheduledAt` ngược về `hsg_toan_tphcm`.
  3. **Auto-Scheduler ôn dạng yếu (`collectWeakReviewQueue`)**: đưa cả các đề bị điểm yếu hoặc đánh dấu `Xem lại (review)` bên HSG vào hàng đợi `🔧 Chữa đề` tự xếp khe ôn tập.
  4. **Tab Hôm nay tối giản (`renderTodayDashboard`)**: giữ nguyên triết lý gọn nhẹ (không hộp chờ chấm), bổ sung 1 dòng tóm tắt Kho Bộ Đề Riêng ngay trong `.today-hsg-card` kèm nút `Làm đề kế tiếp →`.
- **Repo thay đổi**: `studyos-2027` (chính). (Có thể tinh chỉnh CSS nhỏ ở `hsg_toan_tphcm/css/exam-sets.css` nếu cần cho badge lịch/focus).
- **Điều kiện tiên quyết**: Đã hoàn thành Phase 1, Phase 2 và Phase 3.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 4 của lộ trình Đồng bộ 2 chiều Kho Bộ Đề Riêng HSG ↔ Hệ sinh thái StudyOS 2027:
1. Đọc AGENTS.md, docs/plans/megaplan-hsg-exam-sets-ecosystem.md và docs/plans/hsg-sync-phase-4-focus-calendar-today.md ở repo studyos-2027.
2. Triển khai trọn vẹn đúng phạm vi Phase 4 trong studyos-2027 (pomodoro.js, pomodoro.css, mastery.js, mastery.css, app.js, mobile.css, index.html + tăng ?v=...):
   - Focus & Thi thật 120p: nút "📄 Mở đề (HSG) ↗" trong #pomo-exam-link-pill, giữ nguyên hsgSyncRef/scoringTemplate khi nộp bài qua #modal-exam-submit-bridge, gọi StudyOSHsgSetsSync.recordFocusTimeChange() mỗi khi cộng giờ Focus cho node đề.
   - Lịch tuần & Rải lịch bộ đề: field masteryExamRef trên state.tasks, nút "📅 Xếp lịch" cho từng đề, modal #modal-schedule-exam-set ("📅 Rải lịch bộ đề tự động") rải nhiều đề vào khe giờ trống (dùng getSafeBusyIntervalsForDate tránh TKB 12A2/TENS/việc đã có + nhắc lịch PWA), nâng cấp #modal-task-view & Lịch trình Hôm nay thêm nút ⏱ Thi thật / 📄 Mở đề (HSG) ↗ / 🔍 Chi tiết & đồng bộ nextScheduledAt sang HSG.
   - Auto-Scheduler (collectWeakReviewQueue): gom thêm đề yếu / đề "Xem lại" gắn nhãn 🔧 Chữa đề.
   - Tab Hôm nay: giữ tối giản, nâng cấp .today-hsg-card thêm 1 dòng tiến độ + ĐTB Kho Bộ Đề Riêng và nút "Làm đề kế tiếp →".
3. Kiểm thử node --check cho mọi file JS đã sửa và chạy HTTP server cục bộ test toàn bộ luồng Focus + Rải lịch tránh trùng + Task View + Auto-Review + Today card trên Desktop 1280×800 & Mobile 360×800 (0 lỗi Console, 0 tràn ngang).
4. Cập nhật AGENTS.md (nếu có điểm mới) và đánh dấu [x] Phase 4 trong docs/plans/megaplan-hsg-exam-sets-ecosystem.md.
5. Tự động git commit và git push origin main ở studyos-2027 (và hsg_toan_tphcm nếu có chỉnh CSS), rồi in sẵn khung Prompt mở phiên Phase 5 ở cuối câu trả lời.
```

---

## Chi tiết thay đổi — `studyos-2027`

### 1. `[MODIFY] studyos-2027/pomodoro.js` & `pomodoro.css`
- **Nút mở đề ngay trong Đồng hồ Thi thật (`#pomo-exam-link-pill`)**:
  - Bên trong `#pomo-exam-link-pill` (khi `pomoRuntime.appMode === 'exam'` và `pomoRuntime.examMasteryRef?.nodeId` tồn tại), tra `StudyOSMastery.findNode(ref.nodeId, ref.subjectId)`:
    - Nếu node có `hsgSyncRef`: hiển thị nút/link **`📄 Mở đề (HSG) ↗`** trỏ tới `StudyOSHsgSetsSync.buildExamDeepLink(ref.hsgSetId, ref.hsgExamId, { tab: 'exam' })`.
    - Nếu là đề thường có `node.link`: hiển thị link **`🔗 Mở đề ↗`** mở tài liệu đính kèm.
- **Đồng bộ ngược thời gian Focus (`creditSeconds`, `flushUnsavedSeconds`, `completeExamTimerOnSubmit`)**:
  - Lưu `hsgSyncRef` & `scoringTemplate` vào `pomoRuntime.examMasteryRef` trong `startExamTimerForMasteryNode()`.
  - Sau mỗi lần `StudyOSMastery.creditSeconds(...)` cộng dồn giây thực tế cho node thuộc Bộ đề (dù ở chế độ *Thi thật* hay *Focus chữa đề*):
    - Gọi `window.StudyOSHsgSetsSync?.recordFocusTimeChange?.(subjectId, nodeId)` để cập nhật `focusSeconds` vào cầu nối `studyos_hsg_sets_bridge_v1` (và đánh dấu dirty sync lên Firestore).
- **Bảo toàn dữ liệu khi nộp bài 1 chạm (`#modal-exam-submit-bridge` trong `mastery.js` / `pomodoro.js`)**:
  - Khi bấm `✓ Nhập điểm ngay` hoặc `⏳ Lưu Chờ chấm`, truyền đủ `masteryRef`, `hsgSyncRef`, `scoringTemplate` vào `openExamModal` hoặc bản ghi `Chờ chấm`, và kích hoạt `StudyOSHsgSetsSync.recordStudyOSExamChange()`.

### 2. `[MODIFY] studyos-2027/app.js`
- **Mở rộng `state.tasks[]` với `masteryExamRef` (tương thích ngược 100%)**:
  - Cho phép `openTaskModal(..., presetExtra)` nhận `presetExtra.masteryExamRef`. Lưu vào biến tạm `activeTaskMasteryExamRef` và ghi vào `payload.masteryExamRef` khi submit `#form-task` (giữ nguyên khi sửa/kéo-thả/resize task trên Lịch tuần).
  - Sau khi lưu/sửa/xóa một task có `masteryExamRef`: gọi `window.StudyOSHsgSetsSync?.recordScheduleChange?.()`.
- **Nâng cấp Modal Xem chi tiết việc (`openTaskViewModal` — `#modal-task-view`)**:
  - Nếu task `t.masteryExamRef?.nodeId` tồn tại:
    - Hiển thị hàng hành động nhanh chuyên biệt cho đề thi ngay dưới nút `▶ Focus việc này`:
      - **`⏱ Thi thật`**: đóng `#modal-task-view` và gọi `startExamTimerForMasteryNode(ref.subjectId, ref.nodeId)`.
      - **`📄 Mở đề (HSG) ↗`** (khi có `hsgSetId` / `hsgExamId` hoặc tìm thấy `hsgSyncRef` trên node): mở thẳng đề bên `hsg_toan_tphcm`.
      - **`🔍 Chi tiết / Chấm điểm`**: đóng modal và gọi `openExamDetailForMasteryNode(ref.subjectId, ref.nodeId)`.
- **Cầu nối Xếp lịch 1 đề (`window.scheduleMasteryExamOnCalendar(subId, nodeId)`)**:
  - Tìm slot trống gần nhất trong 7 ngày tới (dùng `getSafeBusyIntervalsForDate` tránh TKB 12A2, TKB cố định, TENS, việc đã có; mặc định ưu tiên khung tối 19:00–22:30 hoặc cuối tuần, thời lượng lấy từ `resolveExamContext().duration`).
  - Mở `openTaskModal(null, slot.date, slot.startMin, slot.endMin, { title, subject: examSubject, lessonLinks: hsgDeepLink ? [{ title: 'Mở đề trên Kho HSG', url: hsgDeepLink }] : [], masteryExamRef })` để người dùng chỉnh hoặc bấm Lưu ngay.

### 3. `[MODIFY] studyos-2027/mastery.js` & `mastery.css`
- **Gắn nút `📅 Xếp lịch` cho từng đề**:
  - Trên dòng đề danh sách, thẻ đề Lưới `01..40` (`renderGridSelectedCardHtml`), và footer `#modal-exam-detail`: thêm nút **`📅 Xếp lịch`** gọi `window.scheduleMasteryExamOnCalendar(subId, nodeId)`.
  - Trên thẻ đề đang có lịch sắp tới trên Calendar (`t.date >= todayISO`), hiển thị pill nhỏ `📅 dd/mm HH:mm` ngay cạnh tên đề!
- **Modal **`#modal-schedule-exam-set` ("📅 Rải lịch bộ đề tự động")****:
  - Mở từ nút **`📅 Rải lịch`** ngay trên header của mọi node `exam_set` (cạnh nút `📊 Biểu đồ` và `+ Thêm đề`).
  - Cấu hình trực quan:
    - **Chọn đề cần xếp**: `Tất cả đề chưa làm` | `N đề tiếp theo` | `Khoảng đề từ số ... đến số ...` (kèm danh sách tick chọn nhanh).
    - **Ngày bắt đầu & Tần suất**: chọn các thứ trong tuần (`T2..CN`), số buổi tối đa/ngày (`1` hoặc `2`), khung giờ ưu tiên (`Tối 19:00–23:00`, `Cuối tuần 08:00–11:30 & 14:00–17:30`, `Sáng sớm 05:00–06:30`, `Chiều 14:00–17:30`), thời lượng/buổi (mặc định theo `setNode.examDuration`), khoảng đệm an toàn (`15p`), và tùy chọn **Nhắc lịch PWA** (`Mặc định 15p`, `30p`, `60p`, `Tắt`).
  - **Thuật toán xếp khe trống + Xem trước có thể sửa**:
    - Gọi `getSafeBusyIntervalsForDate(isoDate)` (bảo đảm né toàn bộ TKB 12A2, lịch cố định, TKB Toán TENS và việc đã có).
    - Hiển thị danh sách xem trước từng đề ↔ Ngày/Giờ dự kiến (cho phép đổi ngày/giờ hoặc bỏ tick từng đề trước khi bấm Đẩy vào Lịch).
    - Bấm **`✓ Đẩy N đề vào Lịch tuần`**: tạo các task có `masteryExamRef`, gọi `saveState()`, `renderCalendar()`, `StudyOSHsgSetsSync.recordScheduleChange()` và `studyos:reminders-updated` để Engine Nhắc lịch PWA quét ngay lập tức!
- **Nâng cấp `collectWeakReviewQueue()` (`#modal-auto-review`)**:
  - Bên cạnh các node chuyên đề `level === 1`, duyệt thêm các node `nodeKind === 'exam'` có `Number(node.level) === 1` (tức bị điểm yếu `< 65%` hoặc được đánh dấu `Xem lại` từ bên `hsg_toan_tphcm`) — gán nhãn **`🔧 Chữa đề`** và ưu tiên xuất hiện trong danh sách ôn tập tự động!
- **Nâng cấp Lịch trình Tab Hôm nay (`renderTodayDashboard`) & `.today-hsg-card`**:
  - Trong phần **Lịch trình hôm nay** (`taskItems`): với task có `masteryExamRef`, hiện nút inline gọn **`⏱ Thi`** và **`📄 Đề ↗`** ngay trên dòng việc hôm nay.
  - Trong thẻ **`.today-hsg-card`** cuối Tab Hôm nay (giữ nguyên tối giản, **không** thêm box đề chờ chấm):
    - Thêm 1 dòng tổng hợp từ `state.mastery` (lọc các `exam_set` có `hsgSyncRef` hoặc từ `hsgExamSetsMetaCache`):
      - `📚 Kho Bộ Đề: <strong>X/Y đề</strong> xong · ĐTB <strong>Z%</strong>` + nút nhỏ **`Làm đề kế tiếp →`** (mở thẳng tab `Chuyên đề & Luyện đề` → chọn đề chưa làm đầu tiên trong Bộ đề active để xem/bấm giờ ngay).

### 4. `[MODIFY] studyos-2027/mobile.css` & `index.html`
- Style responsive cho `#modal-schedule-exam-set`, các nút trong `#pomo-exam-link-pill`, `#modal-task-view`, `.today-hsg-card` trên màn hình `360px` không tràn ngang.
- Tăng `?v=...` cho `pomodoro.js`, `pomodoro.css`, `mastery.js`, `mastery.css`, `app.js`, `mobile.css` trong `studyos-2027/index.html`.

---

## Cạm bẫy & Edge cases cần tránh

1. **Rải lịch bộ đề bị trùng với TKB Toán TENS hoặc TKB 12A2**: Bắt buộc dùng `getSafeBusyIntervalsForDate(isoDate)` (có hợp nhất cả `schoolSchedule`, `fixedTkb`, và `state.tasks` gồm TENS) + kiểm tra cộng dồn những slot vừa xếp trước đó trong cùng phiên preview để các đề trong đợt không tự đè lên nhau!
2. **Đếm giờ Focus ở Pomodoro khi thoát tab hoặc tạm dừng**: Chỉ gọi `recordFocusTimeChange()` qua wrapper sạch sau khi `creditSeconds()` tăng thực tế (> 0 giây), không ghi liên tục mỗi giây tránh làm trễ khung hình hay spam `localStorage`.
3. **Tab Hôm nay bị rối**: Chỉ thêm đúng 1 dòng gọn trong `.today-hsg-card` sẵn có, giữ nguyên cấu trúc 3 nút đầu trang và **tuyệt đối không** đưa cảnh báo đề chờ chấm vào Tab Hôm nay (đúng quy tắc đã lưu trong `AGENTS.md`).

---

## Kế hoạch kiểm thử (Verification)

1. **Cú pháp JS**:
   ```bash
   node --check /home/antigravity/baobaby0612-bot/studyos-2027/pomodoro.js
   node --check /home/antigravity/baobaby0612-bot/studyos-2027/mastery.js
   node --check /home/antigravity/baobaby0612-bot/studyos-2027/app.js
   ```
2. **Kiểm thử trình duyệt thực tế (Desktop `1280×800` & Mobile `360×800`)**:
   - Từ 1 đề HSG đồng bộ, bấm **`⏱ Thi thật`** → vào Focus & Thi thật thấy nút **`📄 Mở đề (HSG) ↗`** trong `#pomo-exam-link-pill`, cho chạy vài giây rồi dừng/nộp → kiểm tra `directSeconds` tăng và `studyos_hsg_sets_bridge_v1` có `focusSeconds > 0`.
   - Bấm **`📅 Xếp lịch`** trên 1 đề và thử **`📅 Rải lịch bộ đề`** chọn 4 đề vào T7/CN khung tối → xác nhận không xếp đè vào tiết 12A2/TKB cố định/việc đã có → đẩy vào Lịch tuần → mở task trên Lịch tuần (`#modal-task-view`) thấy đủ `⏱ Thi thật`, `📄 Mở đề (HSG) ↗`, `🔍 Chi tiết`.
   - Đánh dấu 1 đề là `Xem lại` (hoặc điểm `< 65%`) → mở **`⚡ Xếp lịch ôn dạng yếu`** thấy đề đó xuất hiện với nhãn `🔧 Chữa đề`.
   - Kiểm tra Tab **Hôm nay** (Desktop & Mobile `360×800`): `.today-hsg-card` gọn gàng, nút `Làm đề kế tiếp →` nhảy đúng vào Bộ đề; 0 lỗi Console, 0 tràn ngang.
