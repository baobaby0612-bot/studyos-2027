# Phase 3: Nút `⏱ Thi thật` 1 chạm & Đồng bộ bảng Tasks bên Focus & Thi thử

- **Phạm vi**: Kết nối luồng **Thi thật** & bảng **Tasks** trong tab **Focus & Thi thử** ([`pomodoro.js`](../../pomodoro.js), [`pomodoro.css`](../../pomodoro.css), [`mastery.js`](../../mastery.js), [`index.html`](../../index.html)) với hệ thống Bộ đề trong `state.mastery`, giúp bấm **`⏱ Thi thật`** từ bất kỳ đề nào để thi bấm giờ chuẩn xác (kể cả khi F5 giữa giờ), cộng dồn thời gian vào chính node đề đó, nộp bài lưu thẳng về đúng slot đề & Loại đề của bộ, và hiển thị trực quan trạng thái/điểm ngay trong cây Tasks bên Pomodoro.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành Phase 1 (`mastery-store.js`, `app.js`) và Phase 2 (UI Bộ đề & Đề thi trong `mastery.js`).

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 3 của lộ trình Hợp nhất Bộ đề luyện thi vào Bản đồ Chuyên đề theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-mastery-exam-sets.md và docs/plans/exam-phase-3-pomodoro-exam-bridge.md.
2. Triển khai trọn vẹn Phase 3 trong pomodoro.js, pomodoro.css, mastery.js và tăng ?v=... trong index.html.
3. Chạy node --check pomodoro.js && node --check mastery.js và kiểm thử qua HTTP server cục bộ trên Desktop + Mobile 360px: bấm "⏱ Thi thật" từ 1 đề trong Bộ đề (cả ở Tab Chuyên đề lẫn bảng Tasks bên Pomodoro), kiểm tra điền sẵn môn/tên/thời gian, F5 giữ liên kết, nộp bài lưu điểm hoặc Chờ chấm cập nhật thẳng về đúng đề & Loại đề của bộ, bấm "▶ Focus" chữa đề cộng đúng thời gian vào node đề.
4. Cập nhật AGENTS.md và đánh dấu [x] Phase 3 trong docs/plans/megaplan-mastery-exam-sets.md.
5. Tự động git commit và git push origin main, rồi in nguyên văn Prompt mở phiên của Phase 4 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. Bấm **`⏱ Thi thật`** trên 1 đề ở Tab Chuyên đề hoặc bảng Tasks bên Pomodoro sẽ chuyển sang chế độ **Thi thật**, chọn đúng môn thi, đặt đúng thời gian (kể cả đề có thời gian tùy chỉnh khác mặc định môn), điền sẵn tên đề ghép từ Bộ đề, hiện badge liên kết Bộ đề và chạy đồng hồ.
2. Trạng thái liên kết `examMasteryRef` được lưu trong `sessionStorage` (`savePomoSession`/`restorePomoSession`) nên tải lại trang (F5) giữa giờ thi **không làm mất liên kết** về đúng đề trong sách.
3. Thời gian chạy ở chế độ Thi thật khi gắn `examMasteryRef` được cộng dồn trực tiếp vào `node.directSeconds` (song song với `dailyLogs`, Focus Streak và Today's Challenge).
4. Bấm **`✓ Nộp bài & Lưu điểm`** qua cầu nối [`openExamSubmitBridge`](../../mastery.js) nhận diện tự động bộ đề liên kết, mở [`openExamModal`](../../app.js) điền sẵn đúng Loại đề & `masteryRef` (hoặc mở cập nhật bản ghi cũ nếu đề đã có `examId`, giữ chuẩn **1 Đề = 1 Bản ghi**).
5. Cây Tasks (tab Môn học) bên **Focus & Thi thử** hiển thị rõ node `exam_set` (`🗂` + `X/40 đề`), node `exam` (điểm / `⏳` / `Chưa làm` + nút **`⏱`** Thi thật cạnh **`▶`** Focus chữa đề), và màn hình Chi tiết có đủ nút `⏱ Thi thật`, `✎ Nhập/Sửa điểm`, `▶ Focus chữa đề`.

---

## Chi tiết thay đổi từng file

### 1. `[MODIFY] pomodoro.js`

#### A. Quản lý `examMasteryRef` & Thời gian tùy chỉnh theo từng môn
- Trong `pomoRuntime`:
  - Thêm `examMasteryRef: null` — dạng `{ subjectId, nodeId, setNodeId, categoryId, examSubject, displayName, setName }`.
  - Thêm `examLinkedSubject: ''` (hoặc giữ `examSubject` + cho phép kích hoạt ô nhập phút tùy chỉnh ngay cả khi đang chọn preset môn `hsg` / `toan` / `ly` / `hoa`, hoặc khi `duration !== preset.minutes` thì giữ nguyên `examSubject = 'custom'` kèm `examLinkedSubject = ctx.examSubject` để khi nộp bài vẫn mở đúng môn Hóa/Lí/Toán/HSG!).
  - **Phương án sạch nhất & ít xáo trộn UI nhất**: giữ nguyên preset `EXAM_PRESETS`, nếu `duration === preset.minutes` thì dùng preset môn đó; nếu `duration !== preset.minutes` thì chọn `examSubject = 'custom'`, đặt `examCustomMins = duration`, và giữ `examLinkedSubject = ctx.examSubject` bên trong `examMasteryRef` (và khôi phục cùng `examMasteryRef`!).
- Trong `savePomoSession()` & `restorePomoSession()`:
  - Lưu thêm `examMasteryRef: pomoRuntime.examMasteryRef || null`.
  - Khi khôi phục (`restorePomoSession`), kiểm tra lại node qua `StudyOSMastery?.findNode` (nếu node đã bị xóa thì dọn `examMasteryRef = null`).
- Khi người dùng bấm **Đặt lại (`resetExamTimer`)**, đổi tay sang **Học bình thường (`switchAppMode('normal')`)**, hoặc tự bấm chọn preset môn khác trong `#pomo-exam-tabs` / xóa tên đề:
  - Hỗ trợ nút nhỏ `✕` trong badge liên kết để gỡ liên kết thủ công nếu muốn chuyển sang thi đề lẻ; khi đổi preset sang môn khác bằng tay hoặc reset hoàn toàn thì hỏi hoặc giữ an toàn (chỉ gỡ khi bấm `✕ Gỡ liên kết`, chuyển sang `normal`, hoặc sau khi đã lưu bài thành công!).
- Expose trên `window`:
  - `window.getActiveExamMasteryRef = () => pomoRuntime.examMasteryRef ? { ...pomoRuntime.examMasteryRef } : null;`
  - `window.clearActiveExamMasteryRef = () => { pomoRuntime.examMasteryRef = null; updatePomoTimerUI(); savePomoSession(); };`

#### B. Expose `window.startExamTimerForMasteryNode(subjectId, nodeId)`
- Luồng thực thi:
  1. Kiểm tra `M = window.StudyOSMastery`; lấy `ctx = M.resolveExamContext(subjectId, nodeId)`. Nếu không tìm thấy node → thoát an toàn.
  2. Nếu đồng hồ hiện đang chạy hoặc đang có tiến trình (`hasTimerProgress()`), dùng `askConfirm` hỏi trước khi thay đề thi đang chạy.
  3. Gọi `M.ensureExamCategoryForNode(subjectId, ctx.setNode ? ctx.setNode.id : nodeId)` để đảm bảo `categoryId` sẵn sàng.
  4. Dừng interval cũ, cập nhật:
     - `pomoRuntime.appMode = 'exam'`
     - `pomoRuntime.examMasteryRef = { subjectId: ctx.subject.id, nodeId: ctx.node.id, setNodeId: ctx.setNode?.id || '', categoryId: ctx.categoryId, examSubject: ctx.examSubject, displayName: ctx.displayName, setName: ctx.setNode?.name || '' }`
     - Đặt preset môn khớp `ctx.examSubject` (hoặc `'custom'` với `examCustomMins = ctx.duration` nếu thời gian khác preset mặc định của môn).
     - Điền `pomoRuntime.examName = ctx.displayName` và cập nhật giá trị `#pomo-exam-name`.
     - Reset đồng hồ về đúng `ctx.duration * 60` giây, đánh dấu `markNodeFocused` (hoặc chuyển trạng thái sang `'in_progress'` khi bắt đầu thi).
  5. Cập nhật `pomoRuntime.activeSource = ctx.subject.id`, mở rộng tổ tiên trong `expandedMasteryIds`, chuyển sang tab `'pomodoro'`, gọi `updatePomoTimerUI()`, `renderPomoTasksPanel()`, tự động bắt đầu đếm giờ và `showToast('Đang bấm giờ Thi thật: ' + ctx.displayName)`.

#### C. UI Badge liên kết trong `#pomo-exam-meta-bar` & Cộng giờ thi
- Trong `renderPomoShell()` & `updatePomoTimerUI()`:
  - Bên trong `#pomo-exam-meta-bar`, thêm pill `#pomo-exam-link-pill` (ẩn khi `examMasteryRef === null`):
    `📘 Bộ đề: Thực chiến luyện đề hóa › Đề số 01` + nút `✕` (`#btn-pomo-clear-exam-ref`).
- Trong `creditFocusedSeconds(secToAdd)`:
  - Hiện tại `pomodoro.js` cộng `dailyLogs` và nếu `pomoRuntime.appMode === 'normal'` mới cộng vào `activeFocus`.
  - Bổ sung nhánh cho `pomoRuntime.appMode === 'exam'`: nếu `pomoRuntime.examMasteryRef?.nodeId` tồn tại, gọi `StudyOSMastery.creditSeconds(ref.subjectId, ref.nodeId, secToAdd, { skipSave: true, source: 'timer' })` trước `saveState()`! Như vậy cả thời gian làm bài thi thật lẫn thời gian Focus chữa đề đều cộng chuẩn vào tổng `⏱` của Đề & Bộ đề.
- Trong `submitExamAndOpenModal()` (fallback khi không qua `mastery.js` bridge):
  - Truyền `categoryId` & `masteryRef` nếu `examMasteryRef` đang có.

#### D. Nâng cấp cây Tasks & Breadcrumb Detail bên Pomodoro cho `exam_set` & `exam`
- Trong `buildMasteryTreeViewHtml(curSub)` / `renderPomoTreeBranch(node, depth, curSub, searchQ)`:
  - Nếu `node.nodeKind === 'exam_set'`:
    - Hiển thị icon `🗂` và chip tiến độ gọn `${m.examDoneCount}/${m.examCount} đề`.
  - Nếu `node.nodeKind === 'exam'`:
    - Không hiện mũi tên mở rộng con & nút thêm con inline.
    - Hiển thị icon `📝`, tên đề, badge điểm gọn (`8.75đ` / `⏳` / `—`), nút **`⏱`** (`data-pm-exam-timer="${node.id}"`, title `"Bấm giờ Thi thật đề này"`) đặt cạnh nút **`▶`** (`data-pm-focus="${node.id}"`, title `"Focus chữa đề"`).
- Trong `buildMasteryDetailViewHtml(curSub)` khi `node.nodeKind === 'exam'`:
  - Không hiện phần *"Mục con"*.
  - Hiển thị hộp **Kết quả & Liên kết Luyện đề** ngay dưới Breadcrumb: trạng thái (`Chưa làm` / `⏳ Chờ chấm` / điểm số chi tiết), và 3 nút hành động rõ ràng: **`⏱ Thi thật`**, **`✎ Nhập/Sửa điểm`** (mở `openExamModal` chuẩn bộ đề), **`▶ Focus chữa đề`**.
- Lắng nghe `studyos:exam-saved` & `studyos:exam-deleted` trong `pomodoro.js`:
  - Nếu `studyos:exam-saved` khớp `pomoRuntime.examMasteryRef?.nodeId` → xóa `examMasteryRef` để tránh nộp nhầm lần sau, `updatePomoTimerUI()`, `savePomoSession()`.
  - Gọi `renderPomoTasksPanel()` nếu đang không focus vào ô input nào.

### 2. `[MODIFY] mastery.js`

#### A. Nâng cấp cầu nối Nộp bài `#modal-exam-submit-bridge`
- Trong `openExamSubmitBridge()`:
  - Đọc `const activeRef = typeof window.getActiveExamMasteryRef === 'function' ? window.getActiveExamMasteryRef() : null;`
  - Nếu `activeRef` tồn tại: ưu tiên điền `bridge-exam-subject` = `activeRef.examSubject`, `bridge-exam-name` = `activeRef.displayName`, giữ thời gian đã làm thực tế, và hiển thị badge thông tin `#bridge-mastery-ref-badge`:
    `📘 Lưu thẳng về: ${activeRef.setName ? activeRef.setName + ' › ' : ''}${activeRef.displayName}`.
- Trong `launchExamFromBridge(asPending)`:
  - Đọc `activeRef = window.getActiveExamMasteryRef?.()`.
  - Nếu `activeRef` tồn tại:
    - Tra node & đề liên kết qua `StudyOSMastery.resolveExamContext(activeRef.subjectId, activeRef.nodeId)`.
    - Chuẩn bị `masteryRef = { subjectId: activeRef.subjectId, nodeId: activeRef.nodeId, setNodeId: activeRef.setNodeId }`.
    - Nếu `ctx?.linkedExam` đã tồn tại (theo quy tắc **1 Đề = 1 Bản ghi**): mở `openExamModal(ctx.linkedExam, { autoGrade: !asPending, duration, pending: asPending, masteryRef })`.
    - Nếu chưa có: mở `openExamModal(null, { subject, name, duration, categoryId: activeRef.categoryId || ctx?.categoryId, pending: asPending, masteryRef })`.
    - Lưu xong (`studyos:exam-saved`) tự clear `examMasteryRef`.
- Xác nhận nút `[data-mn-exam-timer]` ở Tab Chuyên đề gọi thẳng `window.startExamTimerForMasteryNode(curSub.id, nodeId)`.

### 3. `[MODIFY] pomodoro.css`
- Style `.pomo-exam-link-pill` (pill gọn trong `#pomo-exam-meta-bar` + nút `✕`).
- Style trong panel Tasks: `.pt-exam-score-chip` (màu theo mức độ / pending / todo), `.pt-exam-timer-btn` (`⏱`), và khối `.pt-exam-detail-card` ở màn hình Breadcrumb Detail, responsive sạch trên `360px`.

### 4. `[MODIFY] index.html`
- Tăng `?v=...` cho `pomodoro.js`, `pomodoro.css`, `mastery.js`.

---

## Cạm bẫy & Edge cases cần tránh

1. **Đề có thời gian tùy chỉnh khác mặc định môn (VD đề cuối kì 45p môn Hóa mặc định 50p)**: khi chạy `startExamTimerForMasteryNode`, không được làm mất thông tin môn `'hoa'` khi nộp bài! Phải giữ `examSubject: 'hoa'` bên trong `examMasteryRef` để `openExamSubmitBridge` và `openExamModal` luôn mở đúng môn Hóa.
2. **Xung đột event click trên `#btn-pomo-exam-submit`**: `mastery.js` đang gắn listener capture trên `#btn-pomo-exam-submit` (`openExamSubmitBridge`) và chặn handler mặc định của `pomodoro.js`. Phải đảm bảo cả luồng `openExamSubmitBridge` lẫn trường hợp fallback đều giữ nguyên `examMasteryRef`, không bị double-modal hay mất `categoryId`.
3. **Reload trang (F5) giữa giờ thi**: `sessionStorage` phải lưu được `examMasteryRef` dạng JSON thuần và kiểm tra tính hợp lệ của `nodeId` sau khi `restorePomoSession` chạy.
4. **Không cộng nhầm giờ**: khi người dùng bấm dừng/reset đề thi, gọi `flushUnsavedSeconds()` trước khi xóa `examMasteryRef`.

---

## Kế hoạch kiểm thử (Verification)

1. **Cú pháp JS**:
   ```bash
   node --check pomodoro.js && node --check mastery.js
   ```
2. **HTTP server cục bộ & Trình duyệt (Desktop `1280×800` & Mobile `360×800`)**:
   - Từ Tab **Chuyên đề** (cả chế độ Danh sách lẫn Lưới nhanh), bấm **`⏱ Thi`** trên `Đề số 02` (đặt thử thời gian 45p môn Hóa) → kiểm tra chuyển sang Tab Focus & Thi thử, đồng hồ 45:00 chạy, hiện pill bộ đề `Thực chiến luyện đề hóa › Đề số 02`.
   - Reload trang (F5) khi đồng hồ đang tạm dừng/chạy → xác nhận pill bộ đề & liên kết vẫn còn nguyên.
   - Bấm **`✓ Nộp bài & Lưu điểm`** → kiểm tra Bridge hiện đúng môn Hóa, tên bộ đề, bấm **Lưu Chờ chấm** → xác nhận `Đề số 02` chuyển `⏳ Chờ chấm` ở cả Chuyên đề, Bảng luyện đề (đúng Loại đề `"Thực chiến luyện đề hóa"`) và cây Tasks bên Pomodoro.
   - Mở lại `Đề số 02` từ cây Tasks bên Pomodoro (bấm **`⏱`** trên dòng hoặc mở Detail) → kiểm tra điểm/trạng thái hiển thị đúng, thử bấm `▶ Focus` chữa đề và để chạy > 12s → kiểm tra giờ `⏱` cộng lên cả Đề số 02, Bộ đề và Focus Streak.
   - Kiểm tra 0 tràn ngang trên `360×800` và 0 lỗi Console.
