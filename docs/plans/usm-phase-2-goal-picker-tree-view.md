# Phase 2: Nâng cấp bộ chọn gắn Chuyên đề / Bộ đề / Đề thi sang Sơ đồ cây 4 tầng

- **Phạm vi**: Thiết kế lại nội dung modal `#modal-goal-link-picker` (`goals-link.js` & `goals-link.css`) từ danh sách phẳng kèm chip lọc loại sang **Sơ đồ cây 4 tầng giống hệt tab `Chuyên đề & Luyện đề`**, giúp tìm đúng Bộ đề / Đề số cụ thể nhanh gọn mà vẫn giữ trọn khả năng chọn nhiều mục, kéo chọn liên tiếp PC/Mobile, `Shift+Click`, tìm kiếm VNI-safe và chế độ Gộp 1 mục tiêu / Tách dòng.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn tất Phase 1 (khuyến nghị, hoặc có thể chạy độc lập do khác file nguồn).

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. **Hiển thị Sơ đồ cây 4 tầng chuẩn `Chuyên đề & Luyện đề` (`#modal-goal-link-picker`)**:
   - Hàng **tab chọn môn học** trên đầu (`Tất cả môn` hoặc từng môn `Toán TN`, `Vật lí`, `Hóa học`, `HSG Toán`) — khi chọn **1 môn**, hiển thị trực tiếp cây 4 cấp của môn đó (không lặp lại nhãn tên môn rườm rà ở từng dòng); khi chọn **`Tất cả môn`**, gom gọn theo từng tiêu đề nhóm môn có thể thu/mở.
   - Mỗi node trong cây hiển thị thụt lề theo `depth` (`0..3`), có:
     - Nút mũi tên **`▸ / ▾`** để bung/thu nhánh con (hiển thị số lượng mục con gọn nếu có).
     - Ô chọn vuông + **cột kéo chọn `⋮⋮`** (giữ nguyên Pointer Sweep/Drag-to-Select trên PC & Mobile!).
     - Icon loại node (`📚` Chuyên đề, `🗂` Bộ đề, `📝` Đề thi) + Tên ngắn gọn + Badge trạng thái/điểm nhỏ bên phải (`Vững`, `Còn yếu`, `8.5đ`, `10/18`, ...).
   - **Mặc định thu gọn thông minh**: Khi mở modal lần đầu, các nhánh lớn (VD: `Bộ đề Cuối kì 1` gồm 18 đề) thu gọn ở cấp 1–2 để nhìn tổng quan gọn mắt, chỉ tự bung nhánh chứa mục đã đang được chọn sẵn (nếu có) — có thêm nút nhỏ `Mở hết` / `Thu gọn` tiện tra cứu.
2. **Tìm kiếm nhanh VNI-safe tự bung nhánh khớp**:
   - Ô tìm kiếm giữ `bindImeSafeInput` (không lỗi gõ `"DĐề"` trên UniKey/EVKey).
   - Khi có từ khóa tìm kiếm: giữ nguyên ngữ cảnh cha–con theo cây, **tự động bung tất cả các nhánh tổ tiên** dẫn tới node khớp từ khóa và tô nhẹ/làm nổi dòng khớp (các nhánh không liên quan tự ẩn gọn).
   - Vẫn giữ lọc nhanh theo trạng thái cần làm (nếu cần, dạng chip gọn 1 hàng tối giản: `Tất cả` / `Chưa làm & Yếu` — bỏ cảm giác rối như danh sách phẳng cũ).
3. **Giữ nguyên 100% tính năng Multi-Select & Đồng bộ 2 chiều**:
   - **Kéo chọn liên tiếp (Pointer Sweep/Drag-to-Select)** trên PC & Mobile (`elementFromPoint`, `touch-action: none` trên `.glp-drag-col`) hoạt động trên **danh sách các node đang hiển thị** theo đúng thứ tự trên cây (kể cả vừa bung nhánh con ra).
   - **`Shift+Click`** chọn khoảng liên tiếp giữa 2 dòng đang hiển thị trên cây.
   - Chế độ **Mục tiêu ngày** (`mode: 'goal'`): vẫn giữ lựa chọn **`Gộp chung 1 mục tiêu`** hoặc **`Tách thành N dòng mục tiêu`** (tôn trọng trần `8` mục/ngày).
   - Chế độ **Nhiệm vụ lịch** (`mode: 'task'` từ `#modal-task`): vẫn trả về `linkedItems[]` và đồng bộ `masteryExamRef` bình thường.
   - Lưu nhớ trạng thái nhánh đang mở (`expandedKeys`) theo phiên (trong RAM, không đẩy lên Firestore / không đổi `state`).

---

## Đặc tả kỹ thuật chi tiết

### 1. `[MODIFY] goals-link.js`
- Thêm helper dựng cấu trúc cây từ `state.mastery` (và các đề lẻ đứng độc lập không thuộc cây `mastery` nếu có, gom vào nhóm `📝 Đề lẻ chưa gắn bộ đề` dưới từng môn):
  - `buildPickerTreeBySubject(opts)` — tái sử dụng logic resolve trạng thái từ `resolveGoalLinkState` / `StudyOSMastery.getNodeMetrics` và `collectLinkCandidates` (giữ nguyên key định danh `getLinkKey(link)` để chọn/bỏ chọn tương thích 100%).
  - State nội bộ `pickerExpandedKeys = new Set()` (key dạng `sub:<id>`, `node:<subId>:<nodeId>`, `standalone:<subId>`).
  - Hàm `flattenVisibleTreeNodes(tree, expandedKeys, queryRaw)`:
    - Khi không tìm kiếm: duyệt DFS chỉ đi vào con của node có `expandedKeys.has(key)`.
    - Khi có tìm kiếm: duyệt DFS đệ quy, đánh dấu `hasMatchInSubtree` để giữ nhánh tổ tiên và tự động coi là expanded trong lúc lọc.
- Bổ sung listener delegate cho `[data-glp-toggle-key]` (bấm nút `▸ / ▾` **chỉ toggle bung/thu**, tuyệt đối không tích chọn ô checkbox và không kích hoạt drag-select).
- Thêm nút nhỏ `Mở hết` / `Thu gọn` ngay cạnh hàng `Chọn tất cả đang hiện` / `Bỏ chọn`.
- Cập nhật `updatePickerRowSelectionDom` & `renderPickerList()` render dòng `.glp-tree-row` với biến CSS `--glp-depth: <0..3>` và đường dẫn mảnh (tree guide line) giống tinh thần tab `Chuyên đề & Luyện đề`.
- Giữ nguyên toàn bộ API export của `window.StudyOSGoalsLink` (`openMultiLinkPicker`, `openLinkPicker`, `applyPickedLinksToGoals`, ...).

### 2. `[MODIFY] goals-link.css`
- Thêm style `.glp-tree-group`, `.glp-tree-group-head`, `.glp-tree-row`, `.glp-tree-indent`, `.glp-tree-toggle`, `.glp-tree-line`, `.glp-child-count`:
  - Thụt lề rõ ràng theo cấp (`calc(var(--glp-depth, 0) * 18px)` trên PC, `12px` trên Mobile `360px`).
  - Vạch dọc mờ nối nhánh con (tree guide line) theo bảng màu Dark Pastel (`rgba(255,255,255,0.08)`).
  - Dòng `.glp-tree-row` gọn hơn hẳn thẻ cũ (`padding: 7px 10px`), hiển thị nhiều đề cùng lúc trên 1 màn hình mà không bị cuộn dài mỏi tay.
  - Đảm bảo `.glp-drag-col` có `touch-action: none` và vùng bấm `▸ / ▾` tối thiểu `28×28px` dễ chạm trên điện thoại.
- Tăng `?v=N` trong `index.html` cho `goals-link.js` và `goals-link.css`.

---

## Kế hoạch kiểm thử (Verification)

1. **Cú pháp & Unit test**:
   ```bash
   node --check goals-link.js
   node scripts/test-goals-journal.mjs
   ```
2. **Kiểm thử trình duyệt thực tế (`python3 -m http.server`) ở Desktop `1280×800` & Mobile `360×800`**:
   - Mở `Mục tiêu ngày` → bấm gắn Chuyên đề/Đề → xác nhận hiển thị **cây 4 tầng** giống tab `Chuyên đề & Luyện đề`.
   - Kiểm tra bấm `▸ / ▾` bung/thu nhánh `Bộ đề Cuối kì 1` mà **không** vô tình tích chọn ô checkbox.
   - Kiểm tra đổi tab môn (`Toán TN`, `Vật lí`, `Hóa học`, `HSG Toán`, `Tất cả môn`) và nút `Mở hết` / `Thu gọn`.
   - Gõ từ khóa tiếng Việt VNI (VD: `Đề số 05`) → không bị lỗi `"DĐề"`, nhánh cha tự bung và thấy đúng `Đề số 05`.
   - Thử kéo chọn liên tiếp trên cột `⋮⋮` (sweep-select) và `Shift+Click` qua nhiều đề con đang mở → xác nhận chọn chính xác, bấm `Gộp chung 1 mục tiêu` & `Tách thành N dòng` đều đúng.
   - Mở `#modal-task` → bấm gắn nhiều chuyên đề/đề → xác nhận cây hoạt động y hệt và lưu `linkedItems[]` chính xác.
   - **0 lỗi Console**, **0 tràn ngang** trên Mobile `360×800`.

---

## Quy trình hoàn tất Phase 2
1. Kiểm tra `git status` sạch file tạm.
2. Cập nhật `AGENTS.md` (cập nhật mô tả `goals-link.js` sang cây 4 tầng).
3. Đánh dấu `[x]` Phase 2 trong `docs/plans/megaplan-ux-settings-music-tree-bundle-ai.md`.
4. Tự động `git commit` và `git push origin main`.
5. In nguyên văn **Prompt mở phiên mới của Phase 3** ở cuối câu trả lời.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 2 của lộ trình "Sửa nút Nhạc, Cây chọn Mục tiêu, Gọn Thi thật, Cài đặt Trung tâm & PDF Bộ đề + AI Tự động trích" theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-ux-settings-music-tree-bundle-ai.md và docs/plans/usm-phase-2-goal-picker-tree-view.md.
2. Thực hiện trọn vẹn Phase 2:
   - Nâng cấp #modal-goal-link-picker trong goals-link.js & goals-link.css sang Sơ đồ cây 4 tầng giống tab Chuyên đề & Luyện đề (nút ▸/▾ bung/thu, vạch dọc nối cấp, nút Mở hết/Thu gọn, mặc định thu gọn nhánh lớn và tự bung nhánh khớp tìm kiếm VNI-safe).
   - Giữ trọn tính năng kéo chọn liên tiếp PC/Mobile trên cột ⋮⋮, Shift+Click, Gộp 1 mục tiêu / Tách dòng, và tương thích #modal-task (linkedItems[]).
   - Tăng ?v=N trong index.html cho goals-link.js và goals-link.css.
3. Chạy node --check goals-link.js, node scripts/test-goals-journal.mjs và kiểm thử trên trình duyệt thật (Desktop 1280×800 & Mobile 360×800), đảm bảo 0 lỗi Console, 0 tràn ngang.
4. Cập nhật AGENTS.md, đánh dấu [x] Phase 2 trong Megaplan, tự động git commit và git push origin main.
5. In nguyên văn Prompt mở phiên mới của Phase 3 ở cuối câu trả lời.
```
