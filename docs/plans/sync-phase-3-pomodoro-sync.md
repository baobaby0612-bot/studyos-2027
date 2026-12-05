# Phase 3: Đồng bộ hoàn toàn 2 chiều bảng Tasks bên Pomodoro Timer

- **Phạm vi**: Nâng cấp bảng **Tasks** trong tab **Focus & Thi thử** ([`pomodoro.js`](../../pomodoro.js), [`pomodoro.css`](../../pomodoro.css), [`mobile.css`](../../mobile.css), [`mastery.js`](../../mastery.js), [`index.html`](../../index.html)) thành giao diện đồng bộ 2 chiều hoàn toàn với cây Chuyên đề 4 cấp (`state.mastery`), giữ nguyên nhóm **`⚡ Việc nhanh`** (`state.pomodoro.tasks` cũ & việc Lịch tuần `calTaskId`), hỗ trợ Breadcrumb Detail, cộng dồn giờ Focus trực tiếp vào node và Focus 1 chạm từ tab Chuyên đề.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành Phase 1 (`mastery-store.js`) & Phase 2 (Tab Chuyên đề 4 tầng).

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 3 của lộ trình Cây Chuyên đề 4 tầng & Đồng bộ Pomodoro theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-mastery-pomodoro-sync.md và docs/plans/sync-phase-3-pomodoro-sync.md.
2. Triển khai trọn vẹn Phase 3 trong pomodoro.js, pomodoro.css, mastery.js (nối nút ▶ Focus nếu cần), mobile.css và tăng ?v=... trong index.html.
3. Kiểm thử bằng node --check và HTTP server cục bộ trên Desktop + Mobile 360px (thanh chọn Môn + Việc nhanh, tiến độ theo môn, cây Accordion 4 cấp + Breadcrumb Detail, đồng bộ 2 chiều tức thì Chuyên đề ↔ Pomodoro, quy tắc Focus → In Progress & Done → Tạm ổn/giữ nguyên Còn yếu & cha tự Done, cộng dồn giây từ cấp 4 lên cấp 1, bảo toàn task cũ & thử nút Chuyển vào Chuyên đề, kiểm tra Zen mode và Chế độ Thi thật).
4. Cập nhật AGENTS.md nếu cần và đánh dấu [x] Phase 3 trong docs/plans/megaplan-mastery-pomodoro-sync.md.
5. Tự động git commit và git push origin main, sau đó in lại nguyên văn Prompt mở phiên cho Phase 4 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. Đầu bảng **Tasks** của Pomodoro có thanh chọn nguồn cuộn ngang: **từng Môn học** trong `state.mastery` + tab **`⚡ Việc nhanh`** (chứa task cũ & việc Lịch tuần).
2. Thanh tiến độ **`done / total`** phía trên bảng Tasks tự tính chính xác theo **Môn học hoặc nhóm Việc nhanh đang chọn**.
3. Khi đang chọn một **Môn học**:
   - Hiển thị **cây Accordion 4 cấp** xổ gọn tại chỗ, mỗi dòng có: mũi tên `▸/▾` (khi có con), chấm trạng thái bấm đổi nhanh qua popover, tên mục, chỉ báo mức độ hiểu bài nhỏ, thời gian Focus cộng dồn, và nút **`▶`** Focus 1 chạm ngay trên dòng.
   - Bấm vào tên mục → mở màn hình **Chi tiết** có thanh **Breadcrumb** (`Toán TN › Sách A › Chương 1 › Bài 1`) bấm nhảy ngược mọi cấp; sửa được Tiêu đề, Mức độ làm chủ (4 nấc), Trạng thái, Priority, Due date, Link (có `↗`), Ghi chú, danh sách mục con & nút Focus.
4. Quy tắc đồng bộ trạng thái & thời gian chạy trọn vẹn 2 chiều:
   - Tick `Done` trên lá đang `Chưa ôn (0)` → tự thành `Tạm ổn (2)`; đang `Còn yếu (1)` → giữ nguyên `Còn yếu`; tất cả con `Done` → cha tự thành `Done`.
   - Bấm **`▶ Focus`** vào mục đang `Todo`/`Backlog` → tự thành `In Progress`.
   - Thời gian Focus cộng vào `node.directSeconds` mỗi 10s (qua `StudyOSMastery.creditSeconds`), cộng dồn lên tổng giờ của mọi cấp cha & hiện ngay bên tab Chuyên đề, đồng thời **vẫn cộng đủ** vào `dailyLogs`, Focus Streak và Today's Challenge!
5. Nút **`▶ Focus`** ở tab **Chuyên đề** (`window.startFocusForMasteryNode(subjectId, nodeId)`) hoạt động thật 1 chạm: nhảy sang tab Pomodoro, chọn đúng Môn, chọn Focus mục đó, tự chuyển sang `In Progress` và bắt đầu chạy đồng hồ.
6. Các task cũ trong **`⚡ Việc nhanh`** và việc kéo từ Lịch tuần giữ nguyên 100% dữ liệu & giờ học; có thêm nút tùy chọn **`↗ Chuyển vào Chuyên đề`** ở màn hình Chi tiết để chuyển sang cây Chuyên đề mà bảo toàn trọn vẹn số giây đã học.

---

## Chi tiết thay đổi từng file

### 1. `[MODIFY] pomodoro.js`
- **Mở rộng `pomoRuntime`** (runtime UI state, không lưu Firestore):
  - `activeSource: ''` — ID môn học đang xem trong `state.mastery` (mặc định môn đầu tiên, hoặc `'quick'` cho tab `⚡ Việc nhanh`).
  - `expandedMasteryIds: new Set()` — lưu các nhánh đang mở accordion trong panel Pomodoro.
  - `selectedMasteryNodeId: null` — `null` = đang xem cây Accordion; string = đang xem Breadcrumb Detail của node đó.
  - `showClosedMastery: false` — ẩn/hiện các nhánh cấp 1 đã `done`/`canceled`.
  - `masteryComposerOpen: false`, `masteryComposerDraft: { title: '', priority: 'none', dueDate: '', level: 0 }`.
  - `inlineAddParentId: null` — bật ô nhập nhanh con trực tiếp trong nhánh khi mở accordion.
- **Tương thích `activeFocus` kép (`ensurePomoState` & helper)**:
  - Chuẩn hóa đọc `activeFocus`:
    - Nếu `af.source === 'mastery'` → tra qua `StudyOSMastery.findNode(af.nodeId, af.subjectId)`. Nếu node không còn tồn tại thì tự dọn `p.activeFocus = null`.
    - Nếu không có `af.source` hoặc `af.source === 'quick'` → tìm trong `p.tasks` như cũ.
  - **`getActiveFocusLabel()`**:
    - Với `source === 'mastery'`: trả về chuỗi gọn dễ đọc trong pill đồng hồ, VD: nếu có đường dẫn `[Sách A, Chương 1, Bài 1]` thì hiện `Chương 1 · Bài 1` (hoặc `node.name` nếu cấp 1), kèm title đầy đủ khi hover.
  - **`creditFocusedSeconds(secToAdd)`**:
    - Vẫn luôn cộng vào `p.dailyLogs[iso].seconds`, `checkTodayChallengeCompletion()`, `updateRailBadges()`.
    - Nếu `p.activeFocus?.source === 'mastery'`: gọi `StudyOSMastery.creditSeconds(p.activeFocus.subjectId, p.activeFocus.nodeId, secToAdd, { skipSave: true, source: 'timer' })` trước khi `saveState()` (chỉ lưu `localStorage` + `scheduleCloudPush` 1 lần duy nhất!).
    - Nếu `source === 'quick'`: giữ nguyên logic cộng vào `t.directSeconds` / `st.seconds` và `calT.focusedSeconds`.
  - **`selectMasteryFocus(subjectId, nodeId)`**:
    - Gọi `flushUnsavedSeconds()`, gán `p.activeFocus = { source: 'mastery', subjectId, nodeId }`, gọi `StudyOSMastery.markNodeFocused(subjectId, nodeId, { source: 'pomo-ui' })`, cập nhật UI & hiện toast `Đã chọn Focus: ...`.
- **Nâng cấp `renderPomoTasksPanel()`**:
  - Header trên cùng:
    - Thanh nguồn cuộn ngang (`.pt-source-tabs`): mỗi môn học trong `state.mastery` (chấm màu + tên môn) + pill `⚡ Việc nhanh` (kèm số lượng task đang mở nếu muốn).
    - Thanh tiến độ `.pt-progress-wrap`:
      - Nếu `activeSource !== 'quick'`: lấy `m = StudyOSMastery.getSubjectMetrics(curSub)` → hiển thị `${m.doneLeafCount}/${m.activeLeafCount}` và độ rộng `%`.
      - Nếu `activeSource === 'quick'`: giữ cách đếm task + subtask của `p.tasks`.
    - Thanh tìm kiếm (an toàn IME: `if (!e.isComposing)` + `compositionend`). Ghi nhớ giữ focus & vị trí con trỏ khi đang gõ tìm kiếm!
  - Nếu `activeSource === 'quick'`:
    - Giữ toàn bộ `buildListViewHtml(p)` và `buildDetailViewHtml(p)` cũ (sử dụng labels, quick task, calendar task).
    - Trong `buildDetailViewHtml(p)` (chỉ ở cấp task lớn, không phải subtask lẻ): thêm nút **`↗ Chuyển vào Chuyên đề`** ở thanh action trên hoặc cuối thẻ chi tiết → mở modal `#modal-pomo-move-to-mastery`.
  - Nếu `activeSource` là một Môn học:
    - Nếu `pomoRuntime.selectedMasteryNodeId` có giá trị → render **`buildMasteryDetailViewHtml(curSub)`**:
      - Thanh Breadcrumb: nút `‹` quay lại 1 cấp + các mắt xích clickable `[Môn học] › [Cấp 1] › [Cấp 2] › ...` + nút xóa `🗑` (hỏi `askConfirm`).
      - Input sửa Tên mục (`input` cập nhật `node.name` với `{ source: 'pomo-title-input' }` để không làm mất focus khi gõ!).
      - Nút `Focus` / `● Đang Focus mục này`.
      - Breakdown thời gian: tổng `totalSeconds` = `directSeconds` ở mục này + `childrenSeconds` từ mục con.
      - Grid thuộc tính: Status (`openStatusPopover` → `StudyOSMastery.setNodeStatus`), Mức độ hiểu bài (`openMasteryLevelPopover` → `setNodeLevel` hoặc áp dụng cho toàn bộ lá nếu là cha), Priority (`openPriorityPopover`), Due date (`input[type="date"]`).
      - Ô Link bài giảng (input + nút mở `↗` nếu có link) + Ghi chú (`textarea`, đồng bộ `node.note` không mất focus khi gõ).
      - Phần mục con (khi `depth < 4`): danh sách các con trực tiếp (chấm status, tên click đi sâu tiếp, giờ Focus, nút `▶` Focus 1 chạm) + form `+ Thêm <tên cấp kế tiếp>...`.
    - Nếu `pomoRuntime.selectedMasteryNodeId === null` → render **`buildMasteryTreeViewHtml(curSub)`**:
      - Composer `+ Thêm chuyên đề / sách...` (tạo mới ở cấp 1 môn đang chọn).
      - Hàm đệ quy `renderPomoTreeBranch(node, depth, curSub, searchQ)`:
        - Kiểm tra tìm kiếm đệ quy: nếu đang search, tự động bung các nhánh có con khớp từ khóa.
        - Dòng `.pt-task-row.pt-tree-row.depth-${depth}`: mũi tên mở rộng `▸/▾` (chỉ khi có con hoặc `depth < 4` để bấm mở thêm con), chấm `status-dot` bấm đổi nhanh, tên mục (bấm vào mở Detail Breadcrumb), pill mức độ nhỏ (`.pt-mlvl-tag`), thời gian Focus cộng dồn, nút **`▶` Focus 1 chạm** (`data-pm-focus="${node.id}"`).
        - Khi nhánh đang mở (`expandedMasteryIds.has(node.id)`): render các node con ở `depth + 1`, và nếu `depth < 4` hiện dòng `+ Thêm con` gọn.
      - Nhóm `Show closed (N)` cho các mục cấp 1 có `derivedStatus === 'done' || 'canceled'`.
- **Modal chuyển task cũ sang Chuyên đề (`#modal-pomo-move-to-mastery`)**:
  - Chọn Môn đích + Mục cha đích (lọc những mục cha có `depth <= 2` nếu task có `subtasks`, hoặc `depth <= 3` nếu không có `subtasks`).
  - Khi xác nhận: chuyển `title`, `notes`, `status`, `priority`, `dueDate`, `directSeconds` và toàn bộ `subtasks` (mỗi subtask giữ nguyên `seconds`, `status`, `priority`, `dueDate`, `notes`) thành node mới trong `state.mastery`; cập nhật lại `p.activeFocus` nếu đang focus task đó; xóa task khỏi `p.tasks`; chuyển `activeSource` sang Môn đích; gọi `saveState()` + `StudyOSMastery.notifyChanged({ source: 'pomo-migrate' })`.
- **Expose `window.startFocusForMasteryNode(subjectId, nodeId)`**:
  - Kiểm tra node tồn tại qua `StudyOSMastery.findNode(nodeId, subjectId)`.
  - Nếu đang ở chế độ `Thi thật` → toast nhắc chuyển về Học bình thường (giống `startFocusForCalendarTask`).
  - Bật panel (`pomoRuntime.panelOpen = true`, nút `#btn-pomo-toggle-tasks` active), đặt `pomoRuntime.activeSource = found.subject.id`, thêm tất cả ancestor IDs vào `expandedMasteryIds`, đóng `selectedMasteryNodeId = null` (hoặc mở đúng node), gọi `selectMasteryFocus(found.subject.id, nodeId)`.
  - Chuyển tab sang `'pomodoro'`; nếu timer chưa chạy thì đặt về `'focus'` (nếu đang ở `'break'`) và gọi `togglePomoTimer()` bắt đầu đếm giờ!
- **Lắng nghe sự kiện `studyos:mastery-changed`**:
  - Nếu `e.detail?.source` là `'pomo-title-input'` hoặc `'pomo-note-input'`, chỉ cập nhật `updatePomoTimerUI()` (tránh re-render phá mất con trỏ textarea/input đang gõ!).
  - Nếu `e.detail?.source === 'timer'` (tick mỗi 10s): chỉ cập nhật nhẹ panel nếu không đang focus vào ô nhập liệu nào bên trong `#pomo-tasks-panel`.
  - Mọi nguồn khác (VD thay đổi từ tab Chuyên đề hoặc `studyos:synced`) → gọi `updatePomoTimerUI()` và `renderPomoTasksPanel()`.

### 2. `[MODIFY] mastery.js`
- Cập nhật listener `studyos:mastery-changed`: khi có thay đổi từ Pomodoro (`source !== 'mastery-ui'`), nếu tab Chuyên đề đang active (hoặc lần chuyển tab kế tiếp) đảm bảo hiển thị mới nhất (vì `switchTab('mastery')` đã gọi `renderMastery()`). Đặc biệt nếu `e.detail?.kind !== 'seconds'` (hoặc đang xem `#view-mastery`), tự refresh tức thì.
- Xác nhận nút `▶ Focus` ở tab Chuyên đề gọi thẳng `window.startFocusForMasteryNode(curSub.id, node.id)` (bỏ placeholder toast ở Phase 2).

### 3. `[MODIFY] pomodoro.css` & `mobile.css`
- Style trong `pomodoro.css`:
  - `.pt-source-tabs` (thanh pill cuộn ngang không thanh cuộn thô, `.pt-source-pill.active`, badge `⚡ Việc nhanh`).
  - `.pt-tree-row` với đường dẫn phân tầng tinh tế `.depth-2`, `.depth-3`, `.depth-4`, nút `▸/▾` nhỏ, `.pt-quick-focus-btn` (`▶`), `.pt-mlvl-tag` (chip mức độ 1-2px màu pastel gọn), `.pt-inline-add-row`.
  - `.pt-breadcrumb` (thanh Breadcrumb bọc dòng gọn, từng đoạn có hover).
  - `.pt-link-row` (input link + nút `↗` trong chi tiết).
- Responsive trên `mobile.css` / `pomodoro.css` (`<= 960px` và `360px`):
  - Panel Tasks trên mobile hiển thị đầy đủ thanh nguồn Môn, Breadcrumb không tràn ngang, các dòng cây 4 cấp vẫn chừa đủ chỗ cho tên + nút `▶` Focus.

### 4. `[MODIFY] index.html`
- Tăng `?v=...` cho `pomodoro.js`, `pomodoro.css`, `mastery.js`, `mobile.css`.

---

## Cạm bẫy & Edge cases cần tránh

1. **Mất focus khi gõ Tiêu đề / Ghi chú trong Breadcrumb Detail hoặc đang tìm kiếm**: tuyệt đối không gọi lại `renderPomoTasksPanel()` đè lên phần tử đang có `document.activeElement` trong lúc người dùng đang gõ!
2. **Tick 10 giây khi đang kéo scroll hoặc mở popover**: khi `creditFocusedSeconds` chạy mỗi 10 giây, nếu đang có `.pt-popover` mở thì không đóng/phá popover của người dùng (hoặc chỉ cập nhật text thời gian + timer pill).
3. **Chế độ Thi thật & Zen Mode**: giữ nguyên hành vi tự thu gọn bảng Tasks khi vào Thi thật (`switchAppMode('exam')`) và Zen mode tự ẩn UI sau 5 giây không thao tác vẫn hoạt động mượt.
4. **Lịch tuần `startFocusForCalendarTask`**: việc từ Lịch tuần vẫn đẩy vào nhóm `⚡ Việc nhanh` (`source: 'quick'`) như cũ và không làm hỏng tính năng đồng bộ giờ về `state.tasks[].focusedSeconds`.

---

## Kế hoạch kiểm thử (Verification)

1. **Cú pháp JS**:
   ```bash
   node --check pomodoro.js && node --check mastery.js
   ```
2. **HTTP server cục bộ & Kiểm thử trình duyệt (Desktop `1280px` & Mobile `360px`)**:
   - **Thanh chọn Môn & Tiến độ**: chuyển qua lại giữa `Toán TN`, `HSG Toán`, `⚡ Việc nhanh` → kiểm tra thanh tiến độ `done/total` nhảy đúng theo từng môn/nhóm.
   - **Đồng bộ 2 chiều tức thì**:
     - Tạo cây 3–4 tầng ở Chuyên đề → qua Pomodoro thấy ngay trong đúng Môn.
     - Tick `Done` 1 bài `Chưa ôn` ở Pomodoro → qua Chuyên đề thấy thành `Tạm ổn` & `Done`; tick `Done` 1 bài `Còn yếu` → qua Chuyên đề vẫn giữ `Còn yếu`!
     - Tick `Done` hết tất cả con → kiểm tra cha tự thành `Done` ở cả 2 tab.
     - Sửa tên/ghi chú/link ở Breadcrumb Detail bên Pomodoro → kiểm tra sang Chuyên đề cập nhật ngay; bấm các mắt xích Breadcrumb nhảy ngược từng cấp chuẩn xác.
   - **Bấm Focus & Cộng dồn giờ**:
     - Bấm `▶ Focus` ở tab Chuyên đề trên 1 bài cấp 4 đang `Todo` → nhảy sang Pomodoro, bài chuyển `In Progress`, đồng hồ chạy.
     - Đợi > 12 giây (hoặc kiểm tra `creditFocusedSeconds`) → dừng phiên, xác nhận giờ học tăng ở cả bài cấp 4, các cấp cha 3–2–1, tab Chuyên đề lẫn Focus Streak & Today's Challenge!
   - **Bảo toàn task cũ & Chuyển vào Chuyên đề**:
     - Kiểm tra các task cũ và `startFocusForCalendarTask` vẫn chạy bình thường ở `⚡ Việc nhanh`.
     - Dùng `↗ Chuyển vào Chuyên đề` trên 1 task cũ có thời gian Focus → xác nhận toàn bộ giờ học & subtasks chuyển sang cây Chuyên đề không mất giây nào.
   - **Thi thật, Zen mode & Mobile `360px`**: F5 reload giữ nguyên trạng thái, 0 tràn ngang trên `360x800`, 0 lỗi Console.
