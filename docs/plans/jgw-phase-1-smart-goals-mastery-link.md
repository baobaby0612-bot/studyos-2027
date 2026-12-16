# Phase 1: Mục tiêu ngày thông minh (tối đa 8) gắn Chuyên đề / Đề / Bộ đề & Đồng bộ 2 chiều

- **Phạm vi**: Nâng cấp `state.goals[isoDate]` từ cố định 3 ô lên **3 mặc định + nút `+ Thêm mục tiêu` tối đa 8 mục tiêu/ngày**; cho phép gắn mỗi mục tiêu vào **1 Chuyên đề, Đề thi hoặc Bộ đề** (từ `state.mastery` và `state.exams`); xây dựng **đồng bộ 2 chiều thông minh** (chấm Đề / đạt `Vững` tự tích `✓` Mục tiêu ngày; tích `✓` Mục tiêu ngày hiện gợi ý chấm Đề / nâng mức Chuyên đề không chặn); hiển thị đầy đủ trên cả Tab `Hôm nay` ([`mastery.js`](../../mastery.js)) và `Lịch tuần` ([`app.js`](../../app.js)) kèm Undo 5s khi xóa.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Không (Phase khởi đầu).

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 1 của lộ trình Mục tiêu ngày thông minh · Nhật ký cuối ngày · Widget & App Android StudyOS 2027 theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-journal-goals-widgets.md và docs/plans/jgw-phase-1-smart-goals-mastery-link.md.
2. Triển khai trọn vẹn Phase 1:
   - Tạo goals-link.js (expose window.StudyOSGoalsLink + module.exports) và goals-link.css, gắn vào index.html (CSS trước mobile.css, JS sau hsg-sets-sync.js, tăng ?v=... cho mọi file sửa/thêm).
   - Chuẩn hóa state.goals[isoDate] tương thích ngược 100% ({ id, text, done, link }, mặc định 3 ô và nút "+ Thêm mục tiêu" tối đa MAX_DAILY_GOALS = 8).
   - Tạo modal #modal-goal-link-picker (đăng ký StudyOSModalStack, chống lỗi VNI hardenVietnameseTextInputs/bindImeSafeInput, lọc theo Môn & Loại: Tất cả / Chuyên đề / Đề thi / Bộ đề, lấy đủ từ state.mastery và đề lẻ state.exams).
   - Triển khai đồng bộ 2 chiều thông minh: khi đề chấm xong hoặc chuyên đề đạt Vững (3)/done (qua studyos:exam-saved / studyos:mastery-changed) -> tự tích ✓ Mục tiêu ngày liên kết; khi người dùng tích ✓ Mục tiêu có gắn đối tượng -> hiện thanh gợi ý không chặn chấm Đề hoặc nâng mức Chuyên đề (có nút Bỏ qua).
   - Cập nhật Tab Hôm nay (mastery.js) và Lịch tuần #cal-goals-row (app.js): nút + Thêm mục tiêu, chip liên kết trạng thái sống, nút 1 chạm ▶ Focus / ⏱ Thi / 📝 Chấm / ↗ Mở, nút xóa có Toast Undo 5s (giữ cả link).
3. Viết unit test scripts/test-goals-journal.mjs và kiểm thử đầy đủ: chạy node --check cho goals-link.js, app.js, mastery.js; chạy node scripts/test-goals-journal.mjs && node scripts/test-mastery-upgrade.mjs; chạy HTTP server cục bộ test thực tế trên Desktop 1280×800 và Mobile 360×800 (thêm tối đa 8 mục, gắn/đổi/gỡ Chuyên đề & Đề, đồng bộ 2 chiều, Undo 5s, F5 reload, Export/Import .json cũ và mới, 0 lỗi Console, 0 tràn ngang).
4. Cập nhật AGENTS.md (bổ sung goals-link.js, goals-link.css, scripts/test-goals-journal.mjs) và đánh dấu [x] Phase 1 trong docs/plans/megaplan-journal-goals-widgets.md.
5. Tự động git commit và git push origin main, rồi in nguyên văn Prompt mở phiên của Phase 2 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. **Quản lý Mục tiêu ngày linh hoạt (3 → 8 mục)**:
   - Ngày chưa có hoặc chỉ có 0–2 mục vẫn hiện **3 ô mặc định** như cũ; bấm **`+ Thêm mục tiêu`** mở thêm từng ô tới tối đa **`8` mục/ngày**.
   - Dữ liệu cũ `{ text, done }` tự động được chuẩn hóa thêm `id` và `link: null` khi đọc/ghi mà không phá vỡ bất kỳ bản lưu `.json` hay Firestore `calendar` nào.
   - Xóa nhanh mục tiêu bằng nút `✕` xóa sạch cả `text`, `done`, `link` (hoặc rút gọn slot dư `>= 3` nếu rỗng), luôn đi kèm **Toast 2.0 `↺ Hoàn tác` 5 giây** khôi phục nguyên vẹn cả `link`.
2. **Gắn Chuyên đề / Đề thi / Bộ đề trực quan & Nhảy thao tác 1 chạm**:
   - Người dùng bấm icon **`🔗`** trên từng dòng mục tiêu để mở `#modal-goal-link-picker`, tìm kiếm IME-safe theo tên (test chữ `"Đề"`, `"Đạo hàm"`), lọc theo Môn (`HSG Toán`, `Toán TN`, `Vật lí`, `Hóa học`) và Loại (`Tất cả`, `Chuyên đề`, `Đề thi`, `Bộ đề`).
   - Khi mục tiêu đang trống text mà chọn gắn liên kết, tự động điền tên đối tượng vào ô mục tiêu (nếu đã có text thì giữ nguyên text người dùng viết).
   - Bên dưới ô mục tiêu trên Tab `Hôm nay` hiện chip liên kết gọn: badge màu môn + tên node/đề + trạng thái sống (`Vững`, `Tạm ổn`, `Còn yếu`, `Chờ chấm`, `17.5/20`, hoặc `Đã xóa/gỡ`) + nút hành động nhanh (`▶ Focus`, `⏱ Thi`, `📝 Chấm`, `↗ Mở`) + nút `×` gỡ liên kết.
   - Trên `#cal-goals-row` của `Lịch tuần`, mỗi mục tiêu gắn đối tượng có chấm/chip màu nhỏ gọn; vùng ô mục tiêu cuộn dọc êm khi có `> 3` mục để không đẩy lệch hàng giờ.
3. **Đồng bộ 2 chiều thông minh**:
   - **Chiều Chuyên đề/Đề → Mục tiêu ngày**: khi lắng nghe `studyos:exam-saved` (đề đã chấm điểm `pending === false` và có điểm) hoặc `studyos:mastery-changed` (node đạt `level === 3` hoặc `status === 'done'`), tự tìm các mục tiêu chưa tích `✓` trên `state.goals` (trong cửa sổ gần đây ±30 ngày hoặc mọi ngày đang mở) có `link` khớp và tự động tích `done = true` + lưu + render lại UI kèm Toast thông báo nhẹ.
   - **Chiều Mục tiêu ngày → Chuyên đề/Đề**: khi người dùng bấm tích `✓` một mục tiêu có gắn Đề chưa chấm hoặc Chuyên đề chưa đạt `Vững`, hiện ngay thanh gợi ý inline gọn dưới mục tiêu đó (hoặc Toast gợi ý không chặn thao tác):
     - Nếu gắn **Đề**: `[📝 Chấm điểm ngay]` · `[⏳ Chờ chấm]` · `[Bỏ qua]`
     - Nếu gắn **Chuyên đề**: `[Còn yếu]` · `[Tạm ổn]` · `[★ Vững]` · `[Bỏ qua]`

---

## Đặc tả kỹ thuật chi tiết

### 1. `[NEW] goals-link.js`
Bao trong IIFE `(function (root) { ... })(window);`, expose `window.StudyOSGoalsLink` và `module.exports`:
- Hằng số: `DEFAULT_DAILY_GOALS = 3`, `MAX_DAILY_GOALS = 8`.
- **Chuẩn hóa dữ liệu**:
  - `genGoalId()`: sinh ID duy nhất `'g_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6)`.
  - `normalizeLink(raw)`: validate object `{ type: 'mastery_node'|'exam', subjectId, nodeId, examId, nodeKind, titleSnapshot, subjectColor }`, trả về `null` nếu không hợp lệ (không có `nodeId` và `examId`).
  - `normalizeGoalsForDate(isoDate, rawList)`: đảm bảo tối thiểu `3` phần tử, tối đa `8`, mỗi phần tử có `{ id, text, done, link }`.
  - `addGoalSlot(isoDate)`: nếu `goals.length < 8`, thêm `{ id: genGoalId(), text: '', done: false, link: null }`, trả về `{ ok, index, goals }`.
  - `removeOrClearGoal(isoDate, idx)`: lưu bản sao `prevGoal` (kèm `prevIndex`) cho Undo; nếu `goals.length > 3` và phần tử có thể thu gọn hoặc luôn giữ tối thiểu 3 ô: xóa phần tử nếu `goals.length > 3`, ngược lại reset `{ id: genGoalId(), text: '', done: false, link: null }`.
  - `restoreGoalSnapshot(isoDate, idx, snapshot, wasRemoved)`: phục hồi nguyên trạng cho nút `↺ Hoàn tác` 5 giây.
- **Truy vấn & Liên kết**:
  - `collectLinkCandidates({ subjectId, kind, query })`: gom ứng viên từ `state.mastery` (duyệt đệ quy tối đa 4 tầng kèm đường dẫn `parentTrail`) và các đề lẻ ngoài sách từ `state.exams` (không trùng `masteryRef.nodeId`). Hỗ trợ tìm không dấu nhẹ + tìm chuẩn Unicode NFC.
  - `resolveGoalLinkState(link)`:
    - Nếu `link.type === 'exam'` (hoặc node có `linkedExam`): đọc từ `state.exams` để lấy điểm (`totalScore/maxScore`), `pending`, `subject`, `categoryId`.
    - Nếu `link.type === 'mastery_node'`: gọi `StudyOSMastery.findNode(link.nodeId, link.subjectId)` lấy `level`, `status`, `nodeKind`, `metrics` (`getNodeMetrics`).
    - Trả về `{ exists, title, subjectId, subjectName, subjectColor, nodeKind, statusLabel, badgeTone, isCompleted, canFocus, canExamTimer, canGrade, examId, nodeId }`.
- **Đồng bộ 2 chiều thông minh**:
  - `syncGoalsFromProgress({ source, subjectId, nodeId, examId })`: quét `state.goals`, nếu mục tiêu chưa `done` và đối tượng liên kết có `isCompleted === true`, đặt `goal.done = true`, trả về `{ updatedDates, count }`.
  - `getSmartFeedbackPrompt(isoDate, idx)`: nếu `goal.done === true` và đối tượng gắn chưa hoàn thành (`!resolved.isCompleted`), trả về metadata hành động gợi ý; ngược lại `null`.
  - `applyQuickFeedbackAction(isoDate, idx, action)`: thực hiện chấm/đánh dấu chờ chấm (`openExamModal` hoặc cập nhật `StudyOSMastery.updateNode` lên level `1|2|3`), phát sự kiện cập nhật UI và lưu `saveState()`.
- **Modal Picker `#modal-goal-link-picker`**:
  - Tạo động `injectPickerModal()`, đăng ký với `StudyOSModalStack`, áp dụng `hardenVietnameseTextInputs` + `bindImeSafeInput` cho ô tìm kiếm.
  - Bắt `studyos:exam-saved`, `studyos:mastery-changed`, `studyos:synced` (chống vòng lặp đệ quy bằng cờ `isSyncingGoals`) để tự cập nhật `✓` và re-render view đang mở (`view-today` / `view-calendar`).

### 2. `[NEW] goals-link.css`
- Style Dark Pastel khớp `--bg-card`, `--border`, `--accent`, `--sub-*`:
  - `.today-goals-head` (tiêu đề + nút `+ Thêm mục tiêu`).
  - `.goal-item-wrap` bọc `.today-goal-row` + hàng chip `.goal-link-row` (`.goal-link-pill`, `.goal-link-status`, `.goal-link-actions` với nút icon gọn `▶`, `⏱`, `📝`, `↗`, `×`).
  - `.goal-feedback-bar`: thanh gợi ý nhẹ nền tím/xanh pastel xuất hiện ngay dưới dòng vừa tích `✓`, có nút đóng/bỏ qua.
  - `.cal-goal-cell`: hỗ trợ `max-height` + `overflow-y: auto` êm khi ngày có `> 3` mục tiêu; `.cal-goal-link-dot` / chip mini cho Lịch tuần; nút `.cal-goal-add-btn` cuối danh sách mục tiêu trong cột ngày.
  - `#modal-goal-link-picker .glp-*`: chip lọc môn, tab lọc loại, danh sách ứng viên có đường dẫn cha, tương thích `360px` (`overflow-x: hidden`).

### 3. `[MODIFY] app.js` & `[MODIFY] mastery.js`
- **`app.js`**:
  - Cập nhật `getGoalsForDate(isoDate)` gọi qua `StudyOSGoalsLink.normalizeGoalsForDate` nếu đã nạp (fallback giữ tối thiểu 3 ô tương thích cũ).
  - Trong `renderCalendar()`: cập nhật `#cal-goals-row` render đủ `dayGoals` (tới 8), nút `+ Thêm` nhỏ khi `< 8`, nút `🔗` nhỏ hoặc chip màu nếu có `link`, và gắn `hardenVietnameseTextInputs(goalsRow)`.
  - Trong `bindEvents()` của `goalsRow`: hỗ trợ thêm mục tiêu, gỡ/sửa/xóa mục tiêu giữ Undo 5s (giữ nguyên `link`), và xử lý click chip liên kết.
- **`mastery.js`**:
  - Trong `renderTodayDashboard()`: render danh sách mục tiêu với nút `+ Thêm mục tiêu (X/8)`, nút `🔗`, chip liên kết + hành động 1 chạm (`▶ Focus` gọi `startFocusForMasteryNode` hoặc chuyển sang Pomodoro gắn tên mục tiêu, `⏱ Thi` gọi `startExamTimerForMasteryNode`/`startStandaloneExamTimer`, `📝 Chấm` gọi `openGradeModalForMasteryExamNode`/`openExamModal`, `↗ Mở` gọi `jumpToMasteryNode`), và thanh gợi ý thông minh sau khi tích `✓`.
  - Xóa nhanh mục tiêu trên Tab `Hôm nay` lưu snapshot đầy đủ (cả `link`) cho Toast Undo 5s.

### 4. `[NEW] scripts/test-goals-journal.mjs`
- Unit tests Node kiểm tra:
  - Chuẩn hóa dữ liệu cũ `{ text, done }` → `{ id, text, done, link }` tương thích ngược 100%.
  - Thêm mục tiêu tới tối đa 8, chặn mục thứ 9.
  - Xóa và khôi phục (Undo) bảo toàn `link`.
  - Đồng bộ 2 chiều: Đề chấm xong → `goal.done = true`; Chuyên đề lên `level = 3` → `goal.done = true`; Tích `✓` mục tiêu có đề chưa chấm / chuyên đề yếu → sinh gợi ý `getSmartFeedbackPrompt`.

---

## Kế hoạch kiểm thử (Verification)

1. **Kiểm tra tĩnh & Unit Test**:
   ```bash
   node --check goals-link.js && node --check app.js && node --check mastery.js
   node scripts/test-goals-journal.mjs && node scripts/test-mastery-upgrade.mjs
   ```
2. **Kiểm thử trình duyệt thực tế (`python3 -m http.server`) trên Desktop `1280×800` & Mobile `360×800`**:
   - Mở Tab `Hôm nay`: bấm `+ Thêm mục tiêu` thêm đủ 8 mục, kiểm tra nút `+ Thêm` biến mất/khóa đúng giới hạn 8; kiểm tra đồng bộ sang hàng mục tiêu của `Lịch tuần`.
   - Bấm `🔗` gắn 1 Chuyên đề và 1 Đề thi vào 2 mục tiêu; gõ chữ tiếng Việt `"Đề"`, `"Đạo hàm"` trong ô tìm kiếm của `#modal-goal-link-picker`; kiểm tra `StudyOSModalStack` & `Esc`.
   - Bấm `▶ Focus` / `⏱ Thi` / `↗ Mở` từ chip liên kết trên mục tiêu ngày.
   - Đánh dấu 1 Chuyên đề lên `Vững (3)` trên Tab `Chuyên đề` → quay lại `Hôm nay` & `Lịch tuần` xác nhận Mục tiêu ngày tự tích `✓`.
   - Bấm tích `✓` một Mục tiêu có gắn Chuyên đề mức `1` → kiểm tra thanh gợi ý nâng mức xuất hiện, chọn `★ Vững` và kiểm tra Chuyên đề cập nhật theo.
   - Xóa 1 mục tiêu có gắn link → bấm `↺ Hoàn tác` trên Toast 5s → xác nhận khôi phục đủ chữ và link.
   - Kiểm tra **Xuất `.json` → Xóa `localStorage` → Nhập `.json`** và thử nhập 1 file `.json` cũ chỉ có `{ text, done }`.
   - Kiểm tra **0 lỗi Console** và **0 tràn ngang** (`scrollWidth <= innerWidth`) trên `1280×800` và `360×800`.

---

## Quy trình hoàn tất Phase 1
1. Đảm bảo sạch file tạm (`git status`).
2. Cập nhật [`AGENTS.md`](../../AGENTS.md) (bổ sung `goals-link.js`, `goals-link.css`, `scripts/test-goals-journal.mjs`) và đánh dấu `- [x]` cho **Phase 1** trong [`docs/plans/megaplan-journal-goals-widgets.md`](./megaplan-journal-goals-widgets.md).
3. Tự động `git add`, `git commit` với thông điệp rõ nghĩa và `git push origin main`.
4. In lại nguyên văn khung **Prompt mở phiên của Phase 2** (copy từ [`jgw-phase-2-daily-journal-store-sync.md`](./jgw-phase-2-daily-journal-store-sync.md)) ở cuối câu trả lời.
