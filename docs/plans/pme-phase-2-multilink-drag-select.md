# Phase 2: Đính kèm nhiều Chuyên đề/Đề cho Nhiệm vụ học tập & Mục tiêu ngày (Kéo chọn nhiều mục PC/Mobile)

- **Phạm vi**: Nâng cấp liên kết dữ liệu giữa **Chuyên đề / Bộ đề / Đề thi** với **Nhiệm vụ học tập (`#modal-task`)** và **Mục tiêu ngày (`Today` & `Calendar`)** lên chế độ **đa lựa chọn**: hỗ trợ **kéo chọn liên tiếp (Pointer Sweep/Drag-to-Select)** trên cả PC & Mobile, `Shift+Click`, checkbox; **Nhiệm vụ học tập** gắn nhiều chip trong 1 việc, còn **Mục tiêu ngày** cho chọn ngay **"Gộp chung 1 mục tiêu"** hoặc **"Tách thành nhiều dòng mục tiêu"** (tôn trọng trần `8` mục/ngày).
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn tất Phase 1 (`pme-phase-1-motion-aesthetics-polish.md`).

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. **Bộ chọn đa mục dùng chung (`#modal-goal-link-picker`)**:
   - Hỗ trợ đồng thời `mode: 'goal' | 'task'` với checkbox rõ ràng trên từng hàng ứng viên.
   - **Kéo chọn nhiều mục liên tiếp (Drag / Sweep Select)**:
     - Trên PC: nhấn giữ chuột trên checkbox/dải chọn (`.glp-drag-check`) rồi kéo qua các dòng → tự chọn (hoặc bỏ chọn nếu dòng đầu đang được chọn) cả đoạn liên tiếp, có highlight mềm.
     - Trên Mobile/cảm ứng: hỗ trợ Pointer Events (`touch-action: none` chỉ đặt trên cột checkbox kéo `.glp-drag-col`, giữ cuộn trang tự nhiên trên phần thân chữ!).
     - Hỗ trợ **`Shift + Click`** để chọn cả khoảng giữa 2 dòng, nút `Chọn tất cả đang lọc` & `Bỏ chọn`.
   - Hiển thị thanh tóm tắt đáy modal (`Đã chọn N mục`) + nút xác nhận:
     - Khi **`mode === 'task'`**: nút **`Gắn N mục vào nhiệm vụ`**.
     - Khi **`mode === 'goal'`**: nếu `N === 1` gắn thẳng 1 chạm như cũ (vẫn hỗ trợ tích chọn trước); nếu `N >= 2` hiện rõ 2 nút cạnh nhau: **`Gộp vào 1 mục tiêu`** và **`Tách thành N dòng mục tiêu`** (nếu vượt trần `8` dòng/ngày sẽ cảnh báo & lấy tối đa số ô còn trống hoặc cho người dùng biết rõ).
2. **Nhiệm vụ học tập (`#modal-task` & `#modal-task-view`)**:
   - Thêm khu vực **`Chuyên đề / Đề liên kết (tùy chọn)`** ngay sau ô **Môn học** / **Ghi chú** trong `#modal-task` (đúng như ảnh chụp chủ dự án gửi): nút `+ Chọn Chuyên đề / Đề` (mở picker đa mục lọc sẵn theo môn đang chọn nếu phù hợp) + danh sách chip màu pastel có nút `×` gỡ từng mục.
   - Nếu ô **Tên việc cần làm** đang trống khi gắn mục, tự gợi ý tên ngắn gọn (VD: `Ôn Đạo hàm, Tích phân` hoặc tên đề đầu tiên + ` (+2 mục)`).
   - Trong popup xem chi tiết nhiệm vụ (`#modal-task-view`) và thẻ trên Lịch/Hôm nay: hiển thị gọn các chip liên kết (nhấn chip mở nhanh **Chuyên đề / Chi tiết đề / `▶ Focus` / `⏱ Thi`** cho từng mục).
   - Bảo toàn tương thích ngược `task.masteryExamRef`: tự đồng bộ bằng mục `exam` đầu tiên trong `task.linkedItems` (nếu có) để các tính năng cũ (Calendar badge, HSG sync `recordScheduleChange`, Focus) vẫn hoạt động trơn tru.
3. **Mục tiêu ngày (`Today` & `Calendar` — `goals-link.js`)**:
   - Mở rộng schema mỗi mục tiêu sang `links: LinkItem[]` (tối đa `10` mục/dòng), **luôn giữ `link = links[0] || null`** tương thích ngược 100% với dữ liệu cũ, `widget-bridge.js`, Android App & Nhật ký.
   - Hiển thị gọn danh sách chip (nếu > 2 chip trên thẻ Lịch thì gom `+N` mở chi tiết), mỗi chip trên tab `Hôm nay` có nút hành động 1 chạm (`▶`, `⏱`, `📝`, `↗`, `×`).
   - Đồng bộ 2 chiều thông minh: khi một **đề/chuyên đề** hoàn thành, kiểm tra lại toàn bộ `links` của mục tiêu — nếu tất cả mục gắn đều đã xong thì tự tích `✓` mục tiêu; tích `✓` mục tiêu thì gợi ý cập nhật cho các mục chưa hoàn thành.
4. **Tương thích `widget-bridge.js` & Kiểm thử tự động**:
   - Cập nhật `buildGoalsByDate()` trong `widget-bridge.js` đọc `links[0] || link` và thêm `linkCount` nhỏ gọn (giữ tổng snapshot `< 100 KB`).
   - Mở rộng `scripts/test-goals-journal.mjs` bao phủ `links[]`, Gộp/Tách mục tiêu, trần 8 dòng, và tương thích ngược dữ liệu `link` đơn cũ.

---

## Đặc tả kỹ thuật chi tiết

### 1. `[MODIFY] goals-link.js` & `goals-link.css`
- **Chuẩn hóa dữ liệu**:
  - `normalizeGoalItem(raw)`:
    - Nếu `Array.isArray(raw.links)`: lọc hợp lệ bằng `normalizeLink` (khử trùng theo khóa `type|nodeId|examId`, giới hạn `MAX_LINKS_PER_GOAL = 10`).
    - Nếu chỉ có `raw.link` cũ: nâng cấp thành `links = [normalizeLink(raw.link)]`.
    - Luôn gán `link = links[0] || null` để tương thích ngược tuyệt đối.
  - Helper CRUD: `getGoalLinks(goal)`, `setGoalLinks(isoDate, idx, linksArray)`, `addGoalLinks(isoDate, idx, linksArray)`, `removeGoalLinkAt(isoDate, idx, linkKey)`.
  - Hàm **`applyPickedLinksToGoals(isoDate, idx, pickedItems, strategy)`** (`strategy`: `'merge' | 'split'`):
    - `'merge'`: gộp vào `goals[idx].links` (khử trùng), nếu `goals[idx].text` trống thì tự điền tóm tắt đẹp (VD: `Ôn 3 mục: A, B, C`).
    - `'split'`: đặt mục đầu tiên vào `goals[idx]` (nếu ô hiện tại đang rỗng hoặc là ô người dùng vừa mở để chọn; nếu ô đã có chữ riêng thì giữ nguyên hoặc hỏi rõ trong nhãn nút), các mục tiếp theo điền vào các ô trống còn lại hoặc `push` thêm dòng mới tới trần `MAX_DAILY_GOALS = 8`. Trả `{ ok, appliedCount, skippedByCapCount, createdSlots }`.
- **Nâng cấp `#modal-goal-link-picker` sang đa lựa chọn + Kéo chọn**:
  - Thêm trạng thái trong `pickerState`: `mode` (`'goal' | 'task'`), `selectedMap` (`Map<key, candidate>`), `lastAnchorIdx` (hỗ trợ `Shift+Click`), `dragActive` (`boolean`), `dragTargetState` (`true | false`), `onConfirm` (callback cho `#modal-task`).
  - Mỗi dòng `.glp-item` gồm cột trái `.glp-drag-col` (checkbox + grip kéo nhỏ, `touch-action: none` để vuốt chọn mượt trên điện thoại mà không xung đột cuộn dọc) và phần thân thông tin (tên môn, loại, breadcrumb, trạng thái).
  - Bắt `pointerdown` trên `.glp-drag-col` → ghi `dragTargetState = !isSelected` → `setPointerCapture` hoặc lắng nghe `pointermove` (dùng `document.elementFromPoint(e.clientX, e.clientY)` để mượt cả trên cảm ứng Mobile!) → tô chọn/bỏ chọn liên tục toàn bộ hàng đi qua.
  - Bắt `click` thường trên hàng: toggle chọn 1 mục; nếu giữ `Shift` → chọn toàn bộ dải `[min(anchor, idx)..max(anchor, idx)]`.
  - Thanh action đáy `#glp-selection-footer`: hiện số lượng `Đã chọn N mục`, nút `Bỏ chọn`, và các nút xác nhận theo `mode`.
- **Expose API bổ sung trên `window.StudyOSGoalsLink`**:
  - `openMultiLinkPicker({ mode, initialLinks, defaultSubjectId, title, subtitle, onConfirm })`
  - `normalizeLinkList(rawList)`
  - `resolveGoalLinkState(link)` (đã có — giữ nguyên)
  - `applyPickedLinksToGoals`
  - `renderStaticLinkChipsHtml(links, opts)` (tái sử dụng cho `#modal-task-view` & `#modal-task`).

### 2. `[MODIFY] index.html`, `app.js`, `style.css`, `mobile.css`
- **`index.html`**:
  - Trong `#modal-task` (`#form-task`), ngay dưới `.form-row-2` (Môn học / Trạng thái), thêm khối `#task-links-picker-section`:
    - Label `Chuyên đề / Đề liên kết (có thể chọn nhiều)` + nút `+ Chọn Chuyên đề / Đề` (`#btn-open-task-link-picker`).
    - Container `#task-linked-items-chips` hiển thị các chip đã chọn (màu pastel môn học, icon loại, nút `×` xóa).
  - Tăng `?v=...` cho `goals-link.js`, `goals-link.css`, `app.js`, `widget-bridge.js`, `style.css`, `mobile.css`.
- **`app.js`**:
  - Biến tạm `activeTaskLinkedItems = []` khi mở `#modal-task`.
  - Trong `openTaskModal(task, presetExtra)`:
    - Nạp `activeTaskLinkedItems` từ `task.linkedItems` (fallback từ `task.masteryExamRef` nếu là task cũ chưa có `linkedItems`).
    - Render `#task-linked-items-chips` kèm nút `×` gỡ từng mục.
  - Nút `#btn-open-task-link-picker`: mở `StudyOSGoalsLink.openMultiLinkPicker({ mode: 'task', initialLinks: activeTaskLinkedItems, defaultSubjectId: subjectSelect.value, onConfirm: ... })`.
  - Khi lưu `#form-task`:
    - Lưu `payload.linkedItems = normalizeLinkList(activeTaskLinkedItems)`.
    - Tự đồng bộ `payload.masteryExamRef`: nếu có ít nhất 1 mục `nodeKind === 'exam'` (hoặc `type === 'exam'`) trong `linkedItems`, đồng bộ `masteryExamRef` từ mục đầu tiên (giữ nguyên `hsgSetId`/`hsgExamId` nếu có); nếu không còn mục exam nào mà task cũ vốn gắn tự động từ `mastery.js` thì giữ nguyên hoặc cập nhật sạch theo người dùng đã gỡ.
    - Nếu người dùng bỏ trống tiêu đề hoặc chọn từ nút gợi ý, điền tên gợi ý gọn.
  - Trong `openTaskViewModal(task)` (`#modal-task-view`): hiển thị khối các chip `Chuyên đề / Đề liên kết`, click chip `exam` mở `openExamDetailModal`/chuyển focus, click chip `topic`/`exam_set` nhảy thẳng tab `Chuyên đề & Luyện đề` đúng nhánh; giữ nguyên nút `⏱ Thi thật` cũ.

### 3. `[MODIFY] widget-bridge.js` & `scripts/test-goals-journal.mjs`
- **`widget-bridge.js`**: cập nhật `buildGoalsByDate` đọc `const firstLink = (Array.isArray(item.links) && item.links[0]) || item.link;` và thêm `linkCount: Array.isArray(item.links) ? item.links.length : (item.link ? 1 : 0)`.
- **`scripts/test-goals-journal.mjs`**: thêm test cases kiểm tra:
  - Dữ liệu legacy chỉ có `link` → chuẩn hóa ra `links: [link]` và giữ nguyên `link`.
  - `applyPickedLinksToGoals(..., 'merge')` gộp không trùng, giới hạn `10`.
  - `applyPickedLinksToGoals(..., 'split')` tách nhiều dòng, tôn trọng trần `MAX_DAILY_GOALS = 8` và báo `skippedByCapCount`.
  - `removeOrClearGoal` + `restoreGoalSnapshot` bảo toàn trọn mảng `links[]`.

---

## Kế hoạch kiểm thử (Verification)

1. **Kiểm tra tĩnh & Unit test**:
   ```bash
   node --check goals-link.js && node --check app.js && node --check widget-bridge.js
   node scripts/test-goals-journal.mjs
   node scripts/test-widget-bridge.mjs
   ```
2. **Kiểm thử trình duyệt thực tế (`python3 -m http.server`) ở Desktop `1280×800` & Mobile `360×800`**:
   - Mở `#modal-task` (`+ Thêm việc`): bấm `+ Chọn Chuyên đề / Đề` → giữ chuột kéo qua 3–4 hàng liên tiếp để chọn nhanh (thử thêm `Shift+Click`) → xác nhận gắn nhiều chip hiển thị đẹp → Lưu → mở `#modal-task-view` kiểm tra click mở từng chip → F5 reload kiểm tra dữ liệu còn nguyên.
   - Mở Mục tiêu ngày trên tab `Hôm nay`: bấm nút gắn liên kết → kéo chọn 3 mục → thử cả 2 chế độ **`Gộp vào 1 mục tiêu`** và **`Tách thành 3 dòng mục tiêu`** (kiểm tra thêm trường hợp gần chạm trần `8` dòng/ngày).
   - Trên Mobile `360×800`: kéo chọn trên cột checkbox không bị cuộn trang tranh chấp, vuốt trên vùng chữ vẫn cuộn danh sách bình thường, không tràn ngang.
   - Kiểm tra file Xuất `.json` chứa đúng `links[]` & `linkedItems[]` và nhập lại hoạt động hoàn hảo, **0 lỗi Console**.

---

## Quy trình hoàn tất Phase 2
1. Đảm bảo sạch file tạm (`git status`).
2. Cập nhật `AGENTS.md` (cập nhật mô tả `goals-link.js`, `app.js` hỗ trợ `links[]` / `linkedItems[]` + kéo chọn đa mục).
3. Đánh dấu `[x]` Phase 2 trong `docs/plans/megaplan-polish-multilink-examroom-ai.md`.
4. Tự động `git commit` và `git push origin main`.
5. In nguyên văn **Prompt mở phiên mới của Phase 3** ở cuối câu trả lời.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 2 của lộ trình "Đại tu Animation & Focus Aesthetics, Gắn nhiều Chuyên đề/Đề (Kéo chọn), Phòng thi thật 5 phút đọc đề & AI Tách câu sai/lưu ý" theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-polish-multilink-examroom-ai.md và docs/plans/pme-phase-2-multilink-drag-select.md.
2. Triển khai trọn vẹn Phase 2:
   - Mở rộng schema links[] (giữ link = links[0] || null) cho Mục tiêu ngày và linkedItems[] (giữ đồng bộ masteryExamRef với mục exam đầu tiên) cho Nhiệm vụ học tập.
   - Nâng cấp #modal-goal-link-picker (goals-link.js / goals-link.css) thành bộ chọn đa mục dùng chung cho cả Goal và Task, hỗ trợ KÉO CHỌN LIÊN TIẾP (Pointer Drag/Sweep-Select mượt cả PC & Mobile bằng elementFromPoint), Shift+Click, checkbox, Chọn tất cả/Bỏ chọn.
   - Với Mục tiêu ngày khi chọn nhiều mục, cho chọn ngay 2 chế độ "Gộp vào 1 mục tiêu" hoặc "Tách thành N dòng mục tiêu" (tôn trọng trần 8 dòng/ngày).
   - Gắn khu vực chọn nhiều Chuyên đề/Đề vào #modal-task và hiển thị các chip nhấn mở nhanh trong #modal-task-view (index.html, app.js, style.css, mobile.css).
   - Giữ tương thích widget-bridge.js (snapshot < 100 KB), bổ sung unit test vào scripts/test-goals-journal.mjs, và tăng ?v=... trong index.html.
3. Kiểm thử đầy đủ: chạy node --check cho các file JS đã sửa, chạy test-goals-journal.mjs & test-widget-bridge.mjs; chạy HTTP server cục bộ kiểm tra kéo chọn liên tiếp, Shift+Click, Gộp/Tách mục tiêu, gắn nhiều chip Task trên Desktop 1280×800 và Mobile 360×800, reload F5 + Xuất/Nhập JSON, 0 lỗi Console, 0 tràn ngang.
4. Cập nhật AGENTS.md và đánh dấu [x] Phase 2 trong docs/plans/megaplan-polish-multilink-examroom-ai.md.
5. Tự động git commit và git push origin main, rồi in nguyên văn Prompt mở phiên của Phase 3 ở cuối câu trả lời.
```
