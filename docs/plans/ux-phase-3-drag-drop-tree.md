# Phase 3: Kéo thả `⋮⋮` sắp xếp & đổi nhánh Chuyên đề linh hoạt PC + Mobile

- **Phạm vi**: Thay thế hoàn toàn cột nút `▲`/`▼` cứng nhắc trong Cây Chuyên đề bằng tay cầm kéo **`⋮⋮`** chạy bằng **Pointer Events** (mượt trên cả chuột PC và cảm ứng điện thoại `360px`), hỗ trợ **vừa đổi thứ tự cùng cấp vừa thả vào mục khác để đổi cha/nhánh** với 3 vùng highlight trực quan (mép trên / thả vào trong / mép dưới), kèm bảo vệ toàn vẹn cấu trúc 4 tầng và đồng bộ Pomodoro Tasks.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành **Phase 1** và **Phase 2**.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 3 của lộ trình Nâng cấp UX Chuyên đề – Luyện đề, Kéo thả, Quản lý Lỗi sai & AI Đọc Ghi chú theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-ux-polish-workflow.md và docs/plans/ux-phase-3-drag-drop-tree.md.
2. Triển khai trọn vẹn Phase 3 trong mastery-store.js, mastery.js, mastery.css, mobile.css và index.html (tăng ?v=... tương ứng trong index.html):
   - Bổ sung & expose StudyOSMastery.moveNodeToPosition(subId, nodeId, targetParentId, targetIndex, opts) hỗ trợ cả reorder cùng cấp và reparent sang nhánh/gốc khác tại đúng chỉ số, chặn triệt để vượt 4 cấp / thả vào chính nó hoặc con cháu / thả vào node lá exam, và tự đồng bộ masteryRef.setNodeId trên state.exams khi di chuyển đề giữa các Bộ đề.
   - Thay cột nút ▲/▼ trong mastery.js bằng tay cầm kéo "⋮⋮" (.mastery-drag-handle với touch-action: none), giữ truy cập bàn phím ArrowUp/ArrowDown trên tay cầm.
   - Xây dựng controller kéo thả Pointer Events dùng chung PC + Mobile (ngưỡng 6px, ghost card bám con trỏ, auto-scroll 2 mép, phân vùng 28% trên / 44% giữa vào trong / 28% dưới với viền highlight & nhãn "↳ Thả vào trong ...", auto-expand nhánh sau 650ms hover, cảnh báo nếu thả vào vị trí không hợp lệ).
3. Kiểm thử đầy đủ: chạy node --check cho mastery-store.js và mastery.js, viết & chạy Node unit test cho moveNodeToPosition (reorder lên/xuống cùng cấp, reparent vào nhánh mới tại index giữa, chặn depth>4, chặn tự chứa, chặn thả vào exam leaf, cập nhật masteryRef khi kéo đề sang Bộ đề khác); kiểm thử trình duyệt thực tế qua HTTP server cục bộ trên Desktop 1280×800 và Mobile 360×800 (kéo thả chuột + touch PointerEvent trên cả nhánh lẫn đề, kiểm tra Pomodoro Tasks tự cập nhật và cuộn trang trên mobile không bị kẹt; 0 lỗi Console, 0 tràn ngang).
4. Cập nhật AGENTS.md (nếu cần) và đánh dấu [x] Phase 3 trong docs/plans/megaplan-ux-polish-workflow.md.
5. Tự động git commit và git push origin main, rồi in nguyên văn Prompt mở phiên của Phase 4 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. Không còn cột nút `▲`/`▼` trên các dòng Chuyên đề / Bộ đề / Đề thi; thay vào đó là tay cầm **`⋮⋮`** gọn đẹp, dễ chạm trên điện thoại lẫn bấm kéo trên PC.
2. Kéo tay cầm `⋮⋮` di chuyển mượt:
   - **Thả vào vùng mép trên (28%) hoặc mép dưới (28%)** của một mục khác: hiện vạch ngang phát sáng rõ ràng, sắp xếp lại vị trí chính xác (cả ở cấp 1 lẫn cấp 2–4, kể cả chuyển sang nằm cạnh một mục thuộc nhánh khác).
   - **Thả vào vùng giữa (44%)** của một chuyên đề/bộ đề: hiện khung viền nổi + nhãn `↳ Thả vào trong "<tên>"`, chuyển hẳn mục đang kéo (cùng toàn bộ mục con của nó) làm con của mục đích và tự bung mở mục đích.
   - **Tự bảo vệ toàn vẹn cây**: không cho thả vào chính nó hoặc con cháu của nó, không cho thả vào trong node lá `exam`, và cảnh báo đỏ rõ ràng nếu thao tác làm tổng độ sâu vượt quá **4 cấp** (`MAX_DEPTH`).
3. Trên điện thoại (`360px`), vuốt tay ở bất kỳ vùng nào khác trên danh sách vẫn **cuộn trang mượt bình thường**; chỉ khi chạm đúng vào tay cầm `⋮⋮` (`touch-action: none`) mới kích hoạt kéo thả.
4. Khi kéo 1 đề `exam` sang Bộ đề khác (hoặc ra ngoài), `masteryRef.setNodeId` trên `state.exams` và cây Tasks bên **Focus & Thi thử** được đồng bộ tự động ngay lập tức.

---

## Đặc tả kỹ thuật chi tiết

### 1. `[MODIFY] mastery-store.js`
- Thêm và expose hàm `moveNodeToPosition(subId, nodeId, targetParentId, targetIndex, opts)`:
  1. Tìm `src = findNode(nodeId, subId)`. Nếu không thấy → `{ ok: false, reason: 'NOT_FOUND' }`.
  2. Xác định mảng đích `targetArr` và `targetDepth`:
     - Nếu `targetParentId`:
       - Kiểm tra `collectSubtreeIds(src.node).has(targetParentId)` → trả `{ ok: false, reason: 'CONTAINS_SELF' }`.
       - Tìm `dst = findNode(targetParentId, src.subject.id)`. Nếu không thấy → `{ ok: false, reason: 'TARGET_PARENT_NOT_FOUND' }`.
       - Nếu `dst.node.nodeKind === 'exam'` → trả `{ ok: false, reason: 'INVALID_TARGET_KIND' }`.
       - `targetDepth = dst.depth + 1`. Đảm bảo `Array.isArray(dst.node.subtopics)`. `targetArr = dst.node.subtopics`.
     - Nếu không có `targetParentId` (`null` / `''`) → `targetDepth = 1`, `targetArr = src.subject.topics`.
  3. Kiểm tra độ sâu: `const subtreeHeight = getSubtreeHeight(src.node); if (targetDepth + subtreeHeight - 1 > MAX_DEPTH) return { ok: false, reason: 'DEPTH_EXCEEDED' };`.
  4. Tính chỉ số chèn chuẩn xác:
     - `const sameParent = targetArr === src.siblings;`
     - `let insertIdx = Number.isInteger(targetIndex) ? targetIndex : targetArr.length;`
     - `insertIdx = Math.max(0, Math.min(targetArr.length, insertIdx));`
     - Nếu `sameParent && src.index < insertIdx`: `insertIdx -= 1;` (vì gỡ phần tử `src.index` trước sẽ làm các chỉ số sau dịch trái 1 bước!).
     - Nếu `sameParent && insertIdx === src.index`: trả `{ ok: true, unchanged: true, node: src.node, depth: targetDepth, index: insertIdx }`.
  5. Thực hiện gỡ khỏi `src.siblings` và `targetArr.splice(insertIdx, 0, moved)`.
  6. **Đồng bộ `masteryRef` nếu có node `exam` di chuyển sang Bộ đề khác**:
     - Xác định `newSetNodeId` bằng cách kiểm tra chuỗi cha mới (`targetParentId` lên gốc xem cha gần nhất có `nodeKind === 'exam_set'` không; hoặc chính node mới có cha trực tiếp là `exam_set`).
     - Duyệt `walkNode` trên `moved`: với mọi node có `nodeKind === 'exam'` và `examId` khớp trong `state.exams`, cập nhật `ex.masteryRef = { subjectId: src.subject.id, nodeId: examNode.id, setNodeId: resolvedSetId }`.
  7. Gọi `commitMutation({ action: sameParent ? 'reorder' : 'reparent', subjectId: src.subject.id, nodeId: moved.id, parentId: targetParentId || null }, opts)` và trả `{ ok: true, action: sameParent ? 'reorder' : 'reparent', node: moved, depth: targetDepth, index: insertIdx }`.
- Giữ nguyên `moveNodeOrder(subId, nodeId, dir, opts)` (có thể gọi lại `moveNodeToPosition` hoặc giữ logic swap) để bàn phím `ArrowUp`/`ArrowDown` và caller cũ vẫn chạy chuẩn.

### 2. `[MODIFY] mastery.js`
1. **Thay cột `▲▼` bằng tay cầm `⋮⋮`**:
   - Trong `renderExamNodeRow()` và `renderMasteryNode()` (cả `depth === 1` lẫn `depth >= 2`):
     - Thay `<div class="mastery-order-btns">...</div>` bằng:
       ```html
       <button type="button" class="mastery-drag-handle" data-mn-drag-handle="${node.id}" title="Kéo thả để sắp xếp hoặc đổi nhánh (phím ↑/↓)" aria-label="Kéo thả sắp xếp">⋮⋮</button>
       ```
     - Bổ sung keyboard handler trên `topicListEl` cho `[data-mn-drag-handle]`: `ArrowUp` / `ArrowDown` gọi `M.moveNodeOrder(curSub.id, nid, -1 | 1)` rồi `renderMastery()` và `.focus()` lại đúng handle đó!
2. **Engine Kéo thả Pointer Events (`initMasteryDragDrop(topicListEl)`)**:
   - Thiết kế chạy bằng `pointerdown`, `window.pointermove`, `window.pointerup`, `window.pointercancel` (hoạt động đồng nhất cả chuột PC, trackpad, và cảm ứng Mobile!).
   - **Khởi động kéo**:
     - Bắt `pointerdown` trên `[data-mn-drag-handle]` (`e.button === 0` với chuột). Lưu `startX`, `startY`, `nodeId`, `subId`, `pointerId`.
     - Chỉ khi khoảng cách di chuyển `Math.hypot(dx, dy) >= 6` mới chuyển sang trạng thái `isDragging = true` (tránh kéo nhầm khi chỉ chạm nhẹ). Nếu đang kéo thật, gọi `e.preventDefault()`, thêm `body.classList.add('mastery-is-dragging')`, đánh dấu thẻ đang kéo `.is-drag-source`, và tạo `.mastery-drag-ghost` gắn `body` bám theo tọa độ `clientX, clientY`.
   - **Auto-scroll mượt**:
     - Dùng `requestAnimationFrame` kiểm tra vị trí `lastClientY` so với khung cuộn `.mastery-scroll-wrap` (hoặc `window` trên mobile nơi trang cuộn ngoài): khi cách mép trên/dưới `< 56px`, tự cuộn đều để kéo được vượt màn hình.
   - **Tính vùng thả & Validation trực tiếp (`evaluateDropTarget`)**:
     - Gọi `document.elementsFromPoint(clientX, clientY)` tìm row gần nhất (`.mastery-topic-row` hoặc `.mastery-sub-row`) thuộc node không nằm trong cây con đang kéo (`!draggedSubtreeIds.has(targetNodeId)`).
     - Tính `ratio = (clientY - rect.top) / Math.max(1, rect.height)`:
       - Nếu `ratio < 0.28` → dự định **`before`** (cùng cha với target, `targetParentId = targetParentIdOfTarget`, `targetIndex = targetIndexInSiblings`).
       - Nếu `ratio > 0.72` → dự định **`after`** (cùng cha với target, `targetParentId = targetParentIdOfTarget`, `targetIndex = targetIndexInSiblings + 1`).
       - Nếu `0.28 <= ratio <= 0.72` → dự định **`inside`** (`targetParentId = targetNodeId`, `targetIndex = targetChildren.length`). Nếu `target.node.nodeKind === 'exam'` (node lá đề không thể chứa con), tự động quy đổi mượt sang `before` (nếu `ratio < 0.5`) hoặc `after` (nếu `ratio >= 0.5`) để việc kéo sắp xếp giữa các đề cực kỳ dễ chịu!
     - Kiểm tra hợp lệ độ sâu (`targetDepth + draggedSubtreeHeight - 1 <= MAX_DEPTH`):
       - Nếu hợp lệ: gắn class `.is-drop-before` | `.is-drop-after` | `.is-drop-inside` (với badge `↳ Thả vào trong "<tên>"`) lên row đích.
       - Nếu vượt quá 4 cấp: gắn class `.is-drop-invalid` kèm badge đỏ `⚠ Vượt quá 4 cấp`.
     - **Hover-to-expand**: nếu giữ ở chế độ `'inside'` hợp lệ trên một node đang thu gọn đủ `650ms`, tự thêm vào `expandedNodeIds` và `renderMastery()` rồi tiếp tục giữ kéo thả mượt mà!
   - **Hoàn tất (`pointerup` / `pointercancel`)**:
     - Xóa ghost, xóa class highlight, dừng `rAF` auto-scroll & timer expand.
     - Nếu có `dropPlan` hợp lệ → gọi `M.moveNodeToPosition(subId, nodeId, dropPlan.parentId, dropPlan.index, { source: 'mastery-drag' })`. Nếu vừa reparent vào cha mới, đảm bảo `expandedNodeIds.add(dropPlan.parentId)` và `showToast` ngắn gọn (`Đã chuyển "${name}" vào "${parentName}"` hoặc `Đã đưa lên cấp cao nhất`).
     - Nếu `dropPlan` không hợp lệ (`invalidReason === 'DEPTH_EXCEEDED'`) → `showToast('Không thể thả vào đây vì sẽ vượt quá 4 cấp!')`.
   - Lưu ý khi đang lọc/tìm kiếm (`hasSearch || isFiltered`): các con hiển thị là tập con của `siblings`, vì vậy `targetIndex` luôn phải lấy theo chỉ số thực `found.index` trong `found.siblings` của `M.findNode(targetId, subId)` (không dùng chỉ số trên DOM lọc!).

### 3. `[MODIFY] mastery.css`, `mobile.css`, `index.html`
- Style `.mastery-drag-handle` (`touch-action: none; cursor: grab; display: inline-flex; align-items: center; justify-content: center; color: var(--text-dim); border-radius: 6px; padding: 4px 5px;`, active `cursor: grabbing; color: var(--accent);`). Trên Mobile `360px` tăng vùng chạm tối thiểu `min-width: 26px; min-height: 34px;`.
- Style trạng thái kéo thả:
  - `.mastery-drag-ghost`: thẻ nổi `position: fixed; pointer-events: none; z-index: 980;` nền tối kính mờ viền accent.
  - `.is-drag-source`: `opacity: 0.42;`
  - `.is-drop-before::before` & `.is-drop-after::after`: vạch ngang phát sáng `2.5px` màu `--accent` kèm chấm tròn đầu vạch.
  - `.is-drop-inside`: viền `2px dashed var(--accent)` + nền nhấn nhẹ `rgba(159, 133, 247, 0.14)` + nhãn nổi `.mastery-drop-inside-badge`.
  - `.is-drop-invalid`: viền đỏ `#f28b82` cảnh báo quá 4 cấp.
- Tăng `?v=...` cho `mastery.css`, `mobile.css`, `mastery-store.js`, `mastery.js` trong [`index.html`](../../index.html).

---

## Kế hoạch kiểm thử (Verification)

1. **Kiểm tra tĩnh & Unit Test Node**:
   ```bash
   node --check mastery-store.js && node --check mastery.js
   ```
   - Viết và chạy script test Node cho `StudyOSMastery.moveNodeToPosition`:
     - Đổi thứ tự cùng cấp (kéo item 0 xuống sau item 2, kéo item 3 lên đầu).
     - Kéo item cấp 2 sang làm con của một item cấp 1 khác (`reparent`).
     - Kéo item cấp 2 ra gốc (`targetParentId = null`).
     - Từ chối thả vào chính nó / con cháu (`CONTAINS_SELF`).
     - Từ chối thả vào node `exam` (`INVALID_TARGET_KIND`).
     - Từ chối thả khi tổng độ sâu vượt quá 4 (`DEPTH_EXCEEDED`).
     - Kéo 1 node `exam` từ Bộ đề A sang Bộ đề B → xác nhận `ex.masteryRef.setNodeId` trên `state.exams` tự cập nhật sang Bộ đề B.
2. **Kiểm thử trình duyệt thực tế (`python3 -m http.server`) trên Desktop `1280×800` & Mobile `360×800`**:
   - Xác nhận không còn nút `▲`/`▼` trên các card/nhánh chuyên đề, chỉ còn tay cầm `⋮⋮`.
   - Thử kéo thả chuột trên Desktop: đổi thứ tự 2 chương, kéo 1 dạng toán thả vào trong chương khác (kiểm tra highlight `↳ Thả vào trong`), thử kéo vào nhánh sâu cấp 4 để xác nhận cảnh báo đỏ chặn vượt cấp.
   - Thử Pointer Events cảm ứng trên Mobile `360×800`: kéo từ `⋮⋮` mượt mà, vuốt vùng tên/nền ngoài vẫn cuộn danh sách bình thường.
   - Chuyển sang tab `Focus & Thi thử` xác nhận thứ tự và cấu trúc cây Tasks đồng bộ ngay lập tức; F5 reload xác nhận lưu bền vững.
   - Đảm bảo **0 lỗi Console** và **0 tràn ngang** (`scrollWidth <= innerWidth`).

---

## Quy trình hoàn tất Phase 3
1. Đảm bảo sạch file tạm (`git status`).
2. Cập nhật [`AGENTS.md`](../../AGENTS.md) và đánh dấu `- [x]` cho **Phase 3** trong [`docs/plans/megaplan-ux-polish-workflow.md`](./megaplan-ux-polish-workflow.md).
3. Tự động `git add`, `git commit` và `git push origin main`.
4. In lại nguyên văn khung **Prompt mở phiên của Phase 4** ở cuối câu trả lời.
