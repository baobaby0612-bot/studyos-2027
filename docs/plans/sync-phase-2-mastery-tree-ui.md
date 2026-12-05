# Phase 2: Nâng cấp Tab Chuyên đề 4 tầng, Giờ Focus & Liên kết Luyện đề

- **Phạm vi**: Nâng cấp toàn diện tab **Chuyên đề** ([`mastery.js`](../../mastery.js), [`mastery.css`](../../mastery.css), [`mobile.css`](../../mobile.css), [`index.html`](../../index.html)) để hiển thị & chỉnh sửa cây đệ quy tối đa **4 cấp** (`Sách/Khóa học → Chương → Dạng/Bài giảng → Bài tập nhỏ`), hiện **tổng giờ Focus** cộng dồn và nút **`▶ Focus`** ở mọi cấp, hợp nhất modal sửa tổng quát, bổ sung tìm kiếm IME-safe và nâng cấp các cầu nối Luyện đề (`⚠ Sai N đề`, Chip Modal Đề thi, `⚡ Xếp lịch ôn dạng yếu`).
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành Phase 1 (`mastery-store.js`).

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 2 của lộ trình Cây Chuyên đề 4 tầng & Đồng bộ Pomodoro theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-mastery-pomodoro-sync.md và docs/plans/sync-phase-2-mastery-tree-ui.md.
2. Triển khai trọn vẹn Phase 2 trong mastery.js, mastery.css, mobile.css và tăng ?v=... trong index.html.
3. Kiểm thử bằng node --check và HTTP server cục bộ trên Desktop + Mobile 360px (tạo & sửa cây 4 cấp Sách → Chương → Dạng → Bài tập, di chuyển nhánh, tìm kiếm IME, hiển thị giờ Focus & nút ▶ Focus, lọc Còn yếu, kiểm tra ⚠ Sai N đề, chip Modal Đề thi và ⚡ Xếp lịch ôn dạng yếu).
4. Cập nhật AGENTS.md nếu cần và đánh dấu [x] Phase 2 trong docs/plans/megaplan-mastery-pomodoro-sync.md.
5. Tự động git commit và git push origin main, sau đó in lại nguyên văn Prompt mở phiên cho Phase 3 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. Tab **Chuyên đề** render đẹp, rõ ràng tối đa **4 cấp lồng nhau** (`depth 1..4`) trên cả Desktop lẫn Mobile `360px` (không tràn ngang).
2. Mọi cấp đều có: nút thu/mở nhánh (`▸/▾`), mũi tên đổi thứ tự `▲▼`, chấm trạng thái Pomodoro (`Todo / In Progress / Done`), pill mức độ làm chủ (`Chưa ôn / Còn yếu / Tạm ổn / Vững` hoặc `%` tự tính nếu có con), badge **tổng giờ đã Focus** (`⏱ 1h 20m` cộng dồn từ con lên cha), nút **`▶ Focus`** 1 chạm, nút sửa `✎` và nút xóa `✕`.
3. Mọi nhánh có `depth < 4` khi mở ra đều cho thêm nhanh mục con trực tiếp (`+ Thêm <Cấp kế tiếp>`) với tên cấp phù hợp (`Chương / Phần`, `Dạng / Bài học`, `Mục nhỏ`).
4. Modal sửa tổng quát `#modal-mastery-node-edit` cho phép sửa ở mọi cấp 1–4: Tên, Chuyển Môn hoặc Chuyển sang Mục cha khác (kiểm tra tự động để không vượt quá 4 tầng), Trạng thái, Mức độ (hoặc đặt hàng loạt cho con), Priority, Hạn chót (Due date), Ghi chú, Link bài giảng (chọn nhanh từ Tài nguyên).
5. Thanh tìm kiếm nhanh trong tab Chuyên đề (an toàn gõ tiếng Việt IME) + nút Mở rộng/Thu gọn tất cả.
6. Bộ lọc trạng thái (`Chưa ôn / Còn yếu / Tạm ổn / Vững`), huy hiệu `⚠ Sai N đề`, Chip chọn nhanh trong `#modal-exam`, cảnh báo sau lưu đề thi và **`⚡ Xếp lịch ôn dạng yếu`** hoạt động chính xác qua cả 4 cấp cây.

---

## Chi tiết thay đổi từng file

### 1. `[MODIFY] mastery.js`
- **State giao diện mới**:
  - `const expandedNodeIds = new Set();` (thay thế `expandedTopicIds` để quản lý đóng/mở cho mọi nhánh ở cấp 1, 2, 3).
  - `let masterySearchQuery = '';` — chuỗi tìm kiếm trong tab Chuyên đề.
  - `let editingNodeRef = null;` — `{ subId, nodeId }` dùng cho modal sửa tổng quát.
- **Toolbar Tìm kiếm & Đóng/Mở nhanh**:
  - Trong `#view-mastery` (ngay cạnh bộ lọc `#mastery-level-filters`): thêm ô tìm kiếm `#input-mastery-search` (xử lý đúng `if (!e.isComposing)` + `compositionend`) và nút nhỏ `Thu gọn hết`.
- **Renderer cây đệ quy 4 cấp (`renderMasteryNode(sub, node, depth, ctx)`)**:
  - Helper kiểm tra khớp filter/search đệ quy `doesBranchMatch(node, filterLvl, normQuery)` để nhánh cha tự hiện và tự bung mở khi có bất kỳ con cháu nào ở sâu cấp 2–4 khớp bộ lọc hoặc từ khóa tìm kiếm!
  - **Cấp 1 (`.mastery-topic-card`)**: header rõ ràng gồm `▲▼`, nút mở rộng `▸/▾` (kèm số con trực tiếp nếu có), chấm trạng thái Pomodoro `data-mn-status="${node.id}"`, tên mục, `⚠ Sai N đề`, badge `⏱ ${formatFocusTime(m.totalSeconds)}` (khi `totalSeconds > 0`), link `↗` (nếu có), nút **`▶ Focus`** (`data-mn-focus="${node.id}"`), pill mức độ (`derivedLevel · pct%` nếu có con hoặc xoay vòng 0..3 nếu là lá), `✎`, `✕`.
  - **Cấp 2–4 (`.mastery-node-branch.depth-${depth}`)**: thụt lề vừa phải (`12px` trên Desktop, `8px` trên `<= 960px`) kèm đường kẻ trái tinh tế phân biệt tầng; đầy đủ chấm trạng thái, tên, badge Priority/DueDate nếu có, `⚠ Sai N đề`, `⏱ ...`, link `↗`, **`▶ Focus`**, pill mức độ, `▲▼`, `✎`, `✕`.
  - **Thanh thêm con inline** (chỉ render khi nhánh đang mở và `depth < 4`):
    - Form `[data-mn-add-form="${node.id}"]` với placeholder tự động theo `DEPTH_LABELS[depth]` (VD: *"Thêm Chương / Phần mới..."*, *"Thêm Dạng / Bài học mới..."*, *"Thêm Mục nhỏ mới..."*).
    - Giữ lại nút `📋 Dán nhiều dạng` (sẽ được nâng cấp nhập thụt lề 4 cấp ở Phase 4) và `✨ Tách từ ảnh/text` (ở cấp 1, mở `openAiSyllabusModal`).
- **Kết nối nút **`▶ Focus`** trên từng mục**:
  - Gọi `if (typeof window.startFocusForMasteryNode === 'function') window.startFocusForMasteryNode(curSub.id, node.id); else { window.switchTab('pomodoro'); showToast('Chức năng Focus trực tiếp mục chuyên đề sẽ kích hoạt hoàn chỉnh ở Phase 3!'); }`
  - *(Phase 3 sẽ cung cấp `window.startFocusForMasteryNode` hoạt động thật 100%.)*
- **Modal Sửa Mục Tổng Quát (`#modal-mastery-node-edit`)**:
  - Thay thế (hoặc hợp nhất) 2 modal `#modal-mastery-edit` và `#modal-mastery-subtopic-edit` thành 1 modal thống nhất cho mọi cấp `1..4`:
    - Input **Tên mục** `*`
    - Row **Thuộc Môn học** + **Nằm trong Mục cha** (`(Gốc môn học)` hoặc cây danh sách các mục hợp lệ có `depth < 4`, tự động loại bỏ chính nó & con cháu của nó và loại bỏ những mục cha làm vượt quá `MAX_DEPTH = 4` dựa trên `StudyOSMastery.getSubtreeHeight(node)`).
    - Nếu là **Lá** (`!hasChildren`): chọn **Trạng thái Pomodoro** (`backlog/todo/in_progress/done/canceled`) & **Mức độ làm chủ** (`0..3`).
    - Nếu là **Nhánh cha** (`hasChildren`): hiển thị thông báo tiến độ tự tính (`%`, `done/total`) kèm nút áp dụng hàng loạt cho toàn bộ con cháu bên dưới (cả Mức độ & Trạng thái).
    - Row **Độ ưu tiên (Priority)** + **Hạn chót (Due date)**.
    - **Ghi chú** (`textarea`) + **Link bài giảng / tài liệu** (kèm `<select>` chọn nhanh từ `window.getResourceLinksFlat()`).
- **Nâng cấp các cầu nối Luyện đề duyệt đủ 4 tầng**:
  - `computeMasteryMistakeStats()`: duyệt toàn bộ cây 4 cấp của từng môn (`StudyOSMastery.walkSubject`), thu thập mảng `Map<nodeId, Set<examId>>` — khi 1 mục con/lá khớp tên trong đề thi, tự động lan tỏa (bubble up) lên tất cả các node tổ tiên của nó để cha cũng hiện đúng tổng số đề từng sai (`⚠ Sai N đề`).
  - `renderExamTopicSuggestions()`: hiển thị chip cho các mục cấp 1 và phần nhóm các mục lá ở mọi cấp sâu (kèm nhãn đường dẫn ngắn như `Sách A › Ch.1`), bọc trong vùng cuộn gọn `max-height` để modal `#modal-exam` không bị phình quá dài.
  - `collectWeakReviewQueue(scope)`: duyệt tất cả **mục lá** (`StudyOSMastery.getAllLeaves`) đang có `level === 1` (`Còn yếu`) ở bất kỳ độ sâu `1..4` nào; gán `topicName` bằng breadcrumb cha (VD: `Sách Đại số › Chương 1`) để hiện rõ trong `#modal-auto-review` và lưu vào ghi chú khi đẩy sang Lịch tuần.
  - `handleExamSavedForMastery(exam)`: quét mọi mục lá ở cấp `1..4` (không bị ghi đè nếu đã `level === 1`) và gợi ý đánh dấu `Còn yếu` kèm đường dẫn cha nếu trùng tên.
- **Lắng nghe đồng bộ 2 chiều**:
  - `window.addEventListener('studyos:mastery-changed', (e) => { if (e.detail?.source !== 'mastery-render' && document.getElementById('view-mastery')?.classList.contains('active')) renderMastery(); })`

### 2. `[MODIFY] mastery.css` & `mobile.css`
- Style cây 4 tầng gọn nhẹ trong `mastery.css`:
  - `.mastery-toolbar-row` (search input + nút Thu gọn hết).
  - `.mastery-node-branch.depth-2`, `.depth-3`, `.depth-4` (border-left dẫn hướng mảnh theo tầng, padding-left gọn, nền phân lớp nhẹ).
  - `.mastery-focus-time-badge` (hiển thị `⏱ 1h 20m` kiểu monospace gọn), `.mastery-focus-btn` (`▶ Focus` nổi bật khi hover hoặc chạm trên mobile).
  - `.mastery-node-status-dot` (tái sử dụng hoặc đồng bộ chuẩn `.status-dot` của `style.css`/`pomodoro.css`).
  - Highlight `.is-search-match` khi tìm kiếm.
- Trong `mobile.css` / `@media (max-width: 960px)` của `mastery.css`:
  - Giảm thụt lề mỗi tầng xuống `8px` để cấp 4 vẫn còn đủ chỗ đọc tên trên màn hình `360px`.
  - Bố cục 2 dòng gọn trên mỗi node ở màn hình nhỏ (`<= 560px`): dòng 1 là status dot + tên + nút mở; dòng 2 là giờ Focus + pill mức độ + nút `▶ Focus` + `✎` + `✕` (không bao giờ tràn ngang `360px`).

### 3. `[MODIFY] index.html`
- Tăng `?v=...` cho `mastery.js`, `mastery.css`, `mobile.css`.

---

## Cạm bẫy & Edge cases cần tránh

1. **Khác biệt `status` vs `level` khi đổi từ UI Chuyên đề**: bấm vào pill mức độ (`Chưa ôn → Còn yếu → Tạm ổn → Vững`) phải gọi `StudyOSMastery.setNodeLevel(...)`; bấm vào chấm tròn trạng thái (`Todo / In Progress / Done`) phải gọi `StudyOSMastery.setNodeStatus(...)` để quy tắc đồng bộ luôn nhất quán.
2. **IME tiếng Việt ở `#input-mastery-search`**: kiểm tra `if (!e.isComposing)` và lắng nghe `compositionend`, không làm mất focus ô input khi `renderMastery()` chạy (chỉ render lại `#mastery-topic-list`, không ghi đè toàn bộ header chứa ô tìm kiếm!).
3. **Di chuyển nhánh (`reparentNode`) qua nhiều tầng**: khi đổi Môn học đích trong `#modal-mastery-node-edit`, danh sách `<select>` mục cha phải cập nhật động theo môn đích và vô hiệu hóa (`disabled`) các mục cha sẽ làm tổng độ sâu vượt quá 4.

---

## Kế hoạch kiểm thử (Verification)

1. **Cú pháp JS**:
   ```bash
   node --check mastery-store.js && node --check mastery.js
   ```
2. **HTTP server cục bộ & Kiểm thử trình duyệt (Desktop `1280px` & Mobile `360px`)**:
   - Tạo 1 cây đủ 4 tầng: `Sách Tổng ôn` (C1) → `Chương 1: Hàm số` (C2) → `Dạng 1: Đơn điệu` (C3) → `Bài tập trắc nghiệm mức 3` (C4). Xác nhận ở cấp 4 **không** cho thêm cấp 5.
   - Đổi tên, Priority, Due date, Link từ Tài nguyên; thử chuyển nhánh Cấp 3 sang một Chương khác và xác nhận kiểm tra độ sâu hoạt động đúng.
   - Đánh dấu 1 bài cấp 4 là `Còn yếu`, 1 bài khác là `Vững` → kiểm tra cấp 3, 2, 1 và tổng quan Môn tự tính `%` đúng; bật bộ lọc `Còn yếu` thấy tự mở nhánh đến tận cấp 4.
   - Gõ từ khóa tiếng Việt có dấu (Telex/VNI) vào ô tìm kiếm thấy lọc chuẩn, không mất focus, không nhảy dấu.
   - Mở `#modal-exam` kiểm tra chip gợi ý cả 4 cấp gọn gàng; lưu 1 đề sai vào bài cấp 4 → kiểm tra huy hiệu `⚠ Sai 1 đề` lan lên tận cấp 1; mở `⚡ Xếp lịch ôn dạng yếu` kiểm tra hiển thị breadcrumb cha và xếp lịch vào Lịch tuần bình thường.
   - Kiểm tra viewport `360x800`: toàn bộ 4 tầng, thanh tìm kiếm, modal sửa đều hiển thị gọn, **0 thanh cuộn ngang**, **0 lỗi Console**.
