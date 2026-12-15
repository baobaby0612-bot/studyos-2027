# Phase 3: Chuyên đề & Luyện đề — Mục tiêu điểm & Nhịp độ hoàn thành (Goal & Pacing) 2 cấp

- **Phạm vi**: Thêm hệ thống **Mục tiêu điểm & Nhịp độ hoàn thành (Goal & Pacing)** ở cả **2 cấp**: tổng quan từng **Môn học** (`subject.goal`) và từng **Bộ đề** (`node.goal`), tự nhận diện thang điểm thực tế (`10 / 20 / tùy chỉnh`), gợi ý sẵn hạn theo ngày thi HSG (`26/01/2027`) hoặc TN THPT (`state.settings.thptDate`), tính tốc độ cần làm (`~X đề/tuần`), cảnh báo tiến độ, và tự động chúc mừng (Confetti pastel + Toast) khi chạm/vượt mục tiêu.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành **Phase 2**.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 3 của lộ trình Nâng cấp Chuyên đề (Heatmap · Bulk · Mục tiêu), Focus Studio & Animation Dark Pastel theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-studyos-ux-focus-motion.md và docs/plans/exp-phase-3-goal-pacing.md.
2. Triển khai trọn vẹn Phase 3:
   - Trong mastery-store.js: chuẩn hóa trường tùy chọn goal ({ targetScore, targetDeadline, targetNote }) trong normalizeNode (cho exam_set) và subject (ensureState); bổ sung setSubjectGoal, setNodeGoal, getSuggestedDeadlineForSubject và computeGoalPacing (tính điểm TB hiện tại, maxScore thực tế từ scoringTemplate/môn, số đề còn lại, số ngày còn lại, neededPerWeek và paceStatus: achieved/on_track/tight/behind/no_deadline).
   - Trong mastery.js, mastery.css, mobile.css và index.html (tăng ?v=...):
     + Hiển thị dải Mục tiêu & Nhịp độ (.ms-goal-strip) trong #mastery-summary-card cho từng Môn và badge/dải gọn (.ms-set-goal-bar) trên header từng Bộ đề (cả chế độ Danh sách lẫn Lưới 01..40).
     + Tạo modal #modal-goal-editor (tương thích StudyOSModalStack, chống VNI) dùng chung cho Môn và Bộ đề, kèm 2 nút điền nhanh hạn HSG 26/01/2027 & TN THPT; đồng thời cho chỉnh nhanh mục tiêu Bộ đề ngay trong #modal-mastery-node-edit.
     + Lắng nghe studyos:exam-saved để phát hiện lần đầu chạm/vượt mục tiêu điểm (của Bộ đề hoặc Môn) và kích hoạt StudyOSMotion.celebrate().
   - Mở rộng scripts/test-mastery-upgrade.mjs kiểm thử computeGoalPacing (đa thang điểm 10/20/30, đủ case đạt/gần hạn/quá hạn/0 đề) và chuẩn hóa goal.
3. Kiểm thử đầy đủ: chạy node scripts/test-mastery-upgrade.mjs, node --check mastery-store.js mastery.js; chạy HTTP server cục bộ trên Desktop 1280×800 và Mobile 360×800 (đặt/sửa/xóa mục tiêu Môn & Bộ đề, gợi ý hạn thi HSG/TN, chấm thêm đề làm nhảy TB & đạt mục tiêu nổ confetti, Xuất/Nhập .json & kiểm tra kích thước payload sync.js < 850 KB, 0 lỗi Console, 0 tràn ngang).
4. Cập nhật AGENTS.md (nếu cần) và đánh dấu [x] Phase 3 trong docs/plans/megaplan-studyos-ux-focus-motion.md.
5. Tự động git commit và git push origin main, rồi in nguyên văn Prompt mở phiên của Phase 4 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. **Mục tiêu cấp Môn học (`#mastery-summary-card`)**:
   - Hiển thị rõ mục tiêu điểm (VD: `🎯 Mục tiêu: 18.5/20 · Hiện TB: 17.6/20 · Còn 8 đề (~2.1 đề/tuần) trước 26/01/2027`), thanh tiến độ so sánh điểm hiện tại với mục tiêu và nút `🎯 Đặt / Sửa mục tiêu`.
   - Nếu môn chưa cài mục tiêu, chỉ hiển thị 1 pill nhỏ gọn `+ 🎯 Đặt mục tiêu điểm` không làm cồng kềnh giao diện.
2. **Mục tiêu cấp Bộ đề (`exam_set`)**:
   - Trên header mỗi Bộ đề (cả ở chế độ Cây Danh sách lẫn Lưới `01..40`), hiển thị badge nhịp độ có màu ngữ nghĩa:
     - Xanh lá (`achieved` / `on_track`): đã đạt hoặc nhịp nhẹ `<= 3 đề/tuần`.
     - Vàng (`tight`): cần `3.1 – 6 đề/tuần`.
     - Đỏ (`behind`): quá hạn mà chưa hoàn thành hoặc `> 6 đề/tuần`.
   - Nút `🎯` mở ngay modal đặt mục tiêu cho Bộ đề; ngoài ra người dùng cũng chỉnh được trong `#modal-mastery-node-edit`.
3. **Tương thích đa thang điểm & Ăn mừng thông minh**:
   - Hỗ trợ chuẩn thang `20` (HSG Toán), `10` (Toán/Lí/Hóa TN) hoặc thang tùy chỉnh (`scoringTemplate.maxScore`, VD `/30`, `/40`).
   - Khi lưu 1 đề thi mới hoặc chấm điểm 1 đề đang `⏳ Chờ chấm`, nếu điểm TB vừa vượt ngưỡng mục tiêu lần đầu → bắn pháo giấy pastel + Toast chúc mừng.
4. **Bảo toàn sao lưu & Sync**:
   - Dữ liệu `subject.goal` và `node.goal` lưu trong `state.mastery`, tự động đi qua `.json` Export/Import và Firestore doc `mastery` (dưới `850 KB`), file cũ chưa có `goal` đọc lên bình thường 100%.

---

## Đặc tả kỹ thuật chi tiết

### 1. `[MODIFY] mastery-store.js`
1. **Schema & Chuẩn hóa `goal`**:
   - Helper nội bộ `normalizeGoal(rawGoal)`:
     - Nếu không phải object hoặc không có cả `targetScore` hợp lệ (`> 0`), `targetDeadline` (`YYYY-MM-DD`), lẫn `targetNote` có chữ → trả về `undefined` (không để object rỗng chiếm dung lượng JSON/Firestore).
     - Ngược lại trả về `{ targetScore: Number.isFinite(s) && s > 0 ? round2(s) : null, targetDeadline: /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : '', targetNote: String(rawGoal.targetNote || '').trim().slice(0, 140) }`.
   - Gọi `normalizeGoal` trong `normalizeNode()` (chỉ giữ trên `nodeKind === 'exam_set'`) và trong `ensureState()` cho `sub.goal`.
2. **Helper & API mới trên `window.StudyOSMastery`**:
   - `getSuggestedDeadlineForSubject(subId)`:
     - `'hsg'` → `'2027-01-26'`
     - `'toan' | 'ly' | 'hoa'` → `getGlobalState()?.settings?.thptDate || '2027-06-11'`
     - Môn khác → `''`
   - `setSubjectGoal(subId, goalPatch, opts)`: cập nhật `sub.goal = normalizeGoal(goalPatch)` (nếu rỗng thì `delete sub.goal`), lưu & phát `emitChanged('goal-update', { subjectId: subId })`.
   - `setNodeGoal(subId, nodeId, goalPatch, opts)`: cập nhật `node.goal` cho `exam_set`, lưu & phát `emitChanged('goal-update', { subjectId: subId, nodeId })`.
   - `computeGoalPacing({ subjectObj, nodeObj, exams, nowDate })`:
     - Nếu truyền `nodeObj` (`exam_set`):
       - `maxScore`: ưu tiên `nodeObj.scoringTemplate?.maxScore`, fallback `getNodeMetrics(nodeObj).commonMaxScore`, fallback `subjectDefaultMax(subId)` (`20` cho HSG, `10` cho TN).
       - Lấy các đề con `exam` thuộc `nodeObj` → tính `totalExams`, `doneExams`, `remainingExams`, `currentAvg` (quy chuẩn về `maxScore` nếu bộ đề có nhiều thang, hoặc trực tiếp theo `maxScore`), `bestScore`.
     - Nếu chỉ truyền `subjectObj`:
       - Gom toàn bộ node `exam` trong môn (cộng các đề lẻ cùng `examSubject` thuộc môn này nếu có trong `exams` chưa gắn cây, tránh tính trùng theo `exam.id`).
       - Tính `maxScore` (`20` cho `hsg`, `10` cho `toan/ly/hoa`, fallback `10`), `currentAvg`, `bestScore`, `totalExams`, `doneExams`, `remainingExams`.
     - Tính thời gian & nhịp độ từ `goal.targetDeadline`:
       - Dùng giờ địa phương chuẩn `YYYY-MM-DD` (so sánh ở mốc 00:00 ngày để tránh lệch múi giờ):
       - `daysLeft = Math.ceil((deadlineDate - todayDate) / 86400000)`
       - `weeksLeft = Math.max(0.25, daysLeft / 7)` (nếu `daysLeft > 0`), `neededPerWeek = remainingExams > 0 && daysLeft > 0 ? Math.round((remainingExams / weeksLeft) * 10) / 10 : 0`.
       - Xác định `scoreReached = goal.targetScore != null && currentAvg != null && currentAvg >= goal.targetScore`.
       - Xác định `paceStatus`:
         - Nếu `(remainingExams === 0 && doneExams > 0 && (goal.targetScore == null || scoreReached))` hoặc `(scoreReached && remainingExams === 0)` → `'achieved'`.
         - Nếu `!goal.targetDeadline` → `'no_deadline'`.
         - Nếu `daysLeft < 0 && remainingExams > 0` → `'behind'`.
         - Nếu `neededPerWeek > 6` → `'behind'`.
         - Nếu `neededPerWeek > 3` → `'tight'`.
         - Còn lại → `'on_track'`.

### 2. `[MODIFY] mastery.js`, `mastery.css`, `mobile.css`, `index.html`
1. **Giao diện Mục tiêu ở `#mastery-summary-card`**:
   - Nút `🎯 Mục tiêu` trên góc thẻ summary; nếu `curSub.goal` đã đặt, hiển thị `.ms-goal-strip` với:
     - `🎯 Mục tiêu: X/max` · `Hiện TB: Y/max` (hoặc `Chưa có điểm TB`) · `Kỷ lục: Z/max`
     - Thanh progress có vạch mốc mục tiêu (`.ms-goal-bar-track`, `.ms-goal-marker`)
     - Nhãn pacing: VD `Còn 14 đề · ~2.3 đề/tuần (còn 42 ngày)` hoặc badge `✓ Đạt mục tiêu!`
2. **Giao diện Mục tiêu ở từng Bộ đề (`renderMasteryNode`)**:
   - Header hoặc dòng phụ dưới tiêu đề Bộ đề hiển thị pill `.ms-set-goal-pill.is-${paceStatus}` + nút nhỏ `🎯` (`data-mn-edit-goal="${node.id}"`).
   - Khi Bộ đề đang mở rộng, thanh `.mastery-set-toolbar` có thể hiển thị tóm tắt ngắn gọn hơn nếu đã đặt mục tiêu (tránh lặp thông tin thừa).
3. **Modal `#modal-goal-editor`**:
   - Tiêm 1 lần vào `document.body`, tự xếp tầng qua `StudyOSModalStack`, chạy `hardenVietnameseTextInputs`.
   - Trường:
     - Hiển thị ngữ cảnh đang sửa (`Môn: ...` hoặc `Bộ đề: ...`, thang điểm tối đa `/20` hoặc `/10`).
     - `Điểm mục tiêu` (`input[type="number"]`, `step="0.25"`, `min="0"`, `max=maxScore`).
     - `Hạn hoàn thành` (`input[type="date"]`) + nút nhanh điền sẵn `📅 Ngày thi HSG (26/01/2027)` và `📅 Ngày thi TN THPT`.
     - `Ghi chú mục tiêu` (`input[type="text"]`, VD: `"Ưu tiên giữ sạch lỗi câu 1–3"`).
     - Footer: `Xóa mục tiêu` (bên trái, khi đã có goal) · `Hủy` · `Lưu mục tiêu`.
   - Cũng hiển thị block nhỏ xem/sửa nhanh `targetScore` & `targetDeadline` bên trong `#edit-mn-exam-set-box` của `#modal-mastery-node-edit` khi `nodeKind === 'exam_set'`.
4. **Hook chúc mừng khi lưu đề (`studyos:exam-saved`)**:
   - So sánh `previousPacing` (cache trước khi lưu hoặc theo ngưỡng vừa chạm) với `computeGoalPacing` sau khi lưu: khi vừa chạm/vượt `targetScore` trên Bộ đề hoặc Môn → gọi `window.StudyOSMotion?.celebrate()` và `showToast('🎯 Chúc mừng! Bạn đã chạm mục tiêu điểm ...', { type: 'success' })`.

### 3. `[MODIFY] scripts/test-mastery-upgrade.mjs`
- Bổ sung nhóm test cho `normalizeGoal`, `setSubjectGoal`, `setNodeGoal`, `getSuggestedDeadlineForSubject`, và `computeGoalPacing`:
  - Thang `/20` đạt mục tiêu, chưa đạt + nhịp `on_track`, nhịp `tight`, quá hạn `behind`, Bộ đề thang `/30`, và môn chưa đặt deadline (`no_deadline`).

---

## Kế hoạch kiểm thử (Verification)

1. **Kiểm tra tĩnh & Unit test**:
   ```bash
   node scripts/test-mastery-upgrade.mjs && node --check mastery-store.js && node --check mastery.js
   ```
   - Kiểm tra `?v=...` trong `index.html` đã tăng.
2. **Kiểm thử trình duyệt thực tế (`python3 -m http.server`) trên Desktop `1280×800` & Mobile `360×800`**:
   - Đặt mục tiêu cấp Môn cho `HSG Toán`: bấm nút gợi ý `26/01/2027`, nhập `18.5`, lưu → kiểm tra `#mastery-summary-card` hiển thị thanh mục tiêu & pacing chuẩn; thử sửa và xóa mục tiêu.
   - Đặt mục tiêu cấp Bộ đề trên 1 Bộ đề (cả ở Danh sách lẫn Lưới `01..40`), chỉnh thử qua `#modal-mastery-node-edit`.
   - Thêm/chấm 1 đề có điểm cao khiến Điểm TB vượt `targetScore`: kiểm tra bắn Confetti + Toast chúc mừng.
   - Xuất `.json` → kiểm tra có `goal` → Nhập `.json` + F5 reload giữ nguyên mục tiêu; kiểm tra `buildMasteryPayload()` không vượt ngưỡng `850 KB`.
   - Đảm bảo **0 lỗi Console** và **0 tràn ngang** (`scrollWidth <= innerWidth`) trên `360×800`.

---

## Quy trình hoàn tất Phase 3
1. Đảm bảo sạch file tạm (`git status`).
2. Cập nhật [`AGENTS.md`](../../AGENTS.md) và đánh dấu `- [x]` cho **Phase 3** trong [`docs/plans/megaplan-studyos-ux-focus-motion.md`](./megaplan-studyos-ux-focus-motion.md).
3. Tự động `git add`, `git commit` với thông điệp rõ nghĩa và `git push origin main`.
4. In lại nguyên văn khung **Prompt mở phiên của Phase 4** (copy từ [`exp-phase-4-focus-flow-journal.md`](./exp-phase-4-focus-flow-journal.md)) ở cuối câu trả lời.
