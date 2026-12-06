# Phase 2: Nút `+ Thêm đề` cạnh `📊 Biểu đồ`, Tối ưu gọn Mobile & Gộp Modal `📥 Nhập mục lục` 2 Tab

- **Phạm vi**:
  1. Gắn nút **`+ Thêm đề`** trực tiếp cạnh **`📊 Biểu đồ`** ở cả 3 vị trí: từng Bộ đề (`exam_set`) trong Cây Chuyên đề, từng nhóm Loại đề trong `📝 Đề lẻ / Ngoài sách`, và từng nhóm trong `📋 Lịch sử đề đã làm` (chế độ Gom nhóm) — điền sẵn Môn + Loại đề và tự tạo/gắn luôn node đề mới vào Bộ đề khi bấm Lưu.
  2. Tối ưu gọn giao diện Cây Chuyên đề trên Mobile (`360px`) & Desktop: không tự mở rộng các mục chưa có con; thu gọn khung thêm mục con mặc định thành 1 thanh nút gọn **`+ Thêm mục con`** (chạm mới bung ô nhập).
  3. Gộp **`✨ AI Tách mục lục`** và **`📋 Dán mục lục`** thành **1 nút duy nhất `📥 Nhập mục lục`** (trên đầu trang lẫn bên trong nhánh con), mở 1 modal có **2 tab** dùng chung Môn/Vị trí đích (*Tab 1 mặc định: `📋 Dán mục lục nhanh (Thụt lề)`*, *Tab 2: `✨ AI tách từ ảnh / văn bản`*).
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành **Phase 1**.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 2 của lộ trình Nâng cấp UX Chuyên đề – Luyện đề, Kéo thả, Quản lý Lỗi sai & AI Đọc Ghi chú theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-ux-polish-workflow.md và docs/plans/ux-phase-2-quick-exam-compact-import.md.
2. Triển khai trọn vẹn Phase 2 trong mastery-store.js, mastery.js, automation.js, app.js, mastery.css, style.css, mobile.css và index.html (tăng ?v=... tương ứng trong index.html):
   - Thêm StudyOSMastery.suggestNextExamNameInSet và hỗ trợ masteryRef.createInSet trong app.js (tạo node exam mới trong Bộ đề CHỈ khi bấm Lưu kết quả, bấm Hủy không sinh node rác).
   - Đặt nút "+ Thêm đề" cạnh "📊 Biểu đồ" ở cả 3 nơi: (1) từng Bộ đề trong Cây Chuyên đề (cả toolbar mở rộng lẫn header bộ đề), (2) từng nhóm Đề lẻ / Ngoài sách, (3) từng nhóm trong Lịch sử đề đã làm (chế độ Gom nhóm).
   - Không tự bung mở rộng các mục chưa có con (Mở rộng hết, thêm mục mới, nhập mục lục); thu gọn mặc định khung thêm mục con trong nhánh thành thanh 2 nút gọn (+ Thêm mục con & 📥 Nhập mục lục), chạm "+ Thêm mục con" mới mở form nhập.
   - Gộp "AI tách mục lục" và "Dán mục lục" thành 1 nút "📥 Nhập mục lục" (ở đầu trang & bên trong nhánh) mở modal 2 tab (Tab 1 mặc định: Dán mục lục nhanh thụt lề, Tab 2: AI tách từ ảnh / văn bản), xóa các nút & hộp nhập trùng lặp cũ.
3. Kiểm thử đầy đủ: chạy node --check cho toàn bộ JS đã sửa, kiểm tra thực tế qua HTTP server cục bộ trên Desktop 1280×800 và Mobile 360×800 (test + Thêm đề ở cả 3 nơi gồm Lưu & Hủy; test mở rộng hết/thêm chuyên đề không bung mục lá và khung thêm mục con gọn đẹp; test cả 2 tab của modal 📥 Nhập mục lục & chuyển văn bản giữa 2 tab & dán ảnh tự chuyển Tab 2; 0 lỗi Console, 0 tràn ngang).
4. Cập nhật AGENTS.md (nếu cần) và đánh dấu [x] Phase 2 trong docs/plans/megaplan-ux-polish-workflow.md.
5. Tự động git commit và git push origin main, rồi in nguyên văn Prompt mở phiên của Phase 3 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. Ở cả 3 nơi có nút **`📊 Biểu đồ`** (Bộ đề trong Cây, nhóm Đề lẻ cuối môn, nhóm trong Lịch sử đề gom nhóm) đều có ngay nút **`+ Thêm đề`** bên cạnh:
   - Bấm từ nhóm **Đề lẻ / Loại đề**: mở `#modal-exam` điền sẵn đúng **Môn** + **Loại đề**.
   - Bấm từ **Bộ đề**: mở `#modal-exam` điền sẵn **Môn** + **Loại đề** của Bộ đề + **Tên đề gợi ý kế tiếp** (VD `Đề số 19`), hiển thị banner `📘 Sẽ tự động thêm vào Bộ đề: <tên bộ>`. Nếu bấm **Lưu kết quả** → tự tạo node `exam` mới vào Bộ đề đó và đồng bộ điểm 2 chiều; nếu bấm **Hủy / Đóng** → không tạo node rác nào.
2. Khi thêm chuyên đề mới hoặc bấm `Mở rộng hết` hoặc nhập mục lục xong: các mục lá chưa có con **không tự động mở rộng**; mọi nhánh đang mở mặc định chỉ hiện thanh gọn 1 dòng gồm nút **`+ Thêm mục con`** và **`📥 Nhập mục lục`** (chạm `+ Thêm mục con` mới bung form nhập tên/ghi chú), tiết kiệm đáng kể diện tích trên Mobile `360px`.
3. Đầu trang `Chuyên đề & Luyện đề` và trong từng nhánh con chỉ còn duy nhất 1 nút **`📥 Nhập mục lục`**, mở 1 modal 2 tab mượt mà:
   - **Tab 1 (mặc định)**: `📋 Dán mục lục nhanh (Thụt lề)` — nhập/dán thụt lề 4 tầng 0đ, tự nhận diện Bộ đề/Đề thi, có nút đẩy sang Tab AI nếu văn bản lộn xộn.
   - **Tab 2**: `✨ AI tách từ ảnh / văn bản` — giữ đủ tính năng OCR/Gemini API, Copy Prompt 0đ, cây xem trước tương tác; nếu người dùng bấm `Ctrl+V` dán ảnh khi đang ở Tab 1 thì tự động chuyển sang Tab 2 và nạp ảnh.
4. Hiển thị sắc nét, không tràn ngang (`scrollWidth <= innerWidth`) trên cả Desktop `1280×800` và Mobile `360×800`, 0 lỗi Console.

---

## Đặc tả kỹ thuật chi tiết

### 1. `[MODIFY] mastery-store.js`
- Thêm và expose hàm `suggestNextExamNameInSet(subId, setNodeId)` trên `window.StudyOSMastery`:
  - Tìm `setNode` qua `findNode(setNodeId, subId)`.
  - Quét các con `nodeKind === 'exam'` hiện có:
    - Tìm hậu tố số cuối tên (VD: `"Đề số 01"`, `"Đề 6"`, `"Test 05"`) → lấy số lớn nhất `maxNum`, bảo toàn tiền tố (`prefix`) và độ dài đệm số `0` (`padLen`).
    - Trả về `${prefix}${String(maxNum + 1).padStart(padLen, '0')}` (nếu trùng tên đã có thì tăng tiếp `n + 1`).
    - Nếu Bộ đề chưa có đề nào → trả về `'Đề số 01'`.

### 2. `[MODIFY] app.js`
- Cập nhật `openExamModal(exam, preset)` & banner `#exam-mastery-link-banner`:
  - Hỗ trợ `preset.masteryRef` có `createInSet: true, setNodeId, setName`: hiển thị banner `📘 Sẽ tự động thêm vào Bộ đề: <strong>...</strong>` ngay đầu form để người dùng biết chắc đề sẽ được gắn vào Bộ đề khi lưu.
  - Điền sẵn `subject`, `categoryId`, `duration`, `name` từ `preset`.
- Cập nhật submit handler của `#form-exam`:
  - Nếu đang tạo mới (`!id`) và `activeExamMasteryRef?.createInSet && activeExamMasteryRef?.setNodeId`:
    - Gọi `window.StudyOSMastery.addNode(ref.subjectId, ref.setNodeId, { name, nodeKind: 'exam', examDuration: duration }, { skipSave: true, source: 'exam-modal-quick-add' })`.
    - Nếu tạo thành công (`res.ok && res.node`), cập nhật `examObj.masteryRef = { subjectId: ref.subjectId, nodeId: res.node.id, setNodeId: ref.setNodeId }`.
  - Lưu `state.exams`, gọi `syncExamToMasteryNode`, refresh giao diện và phát `studyos:exam-saved` như chuẩn.
  - Khi bấm Hủy / Đóng / `Esc` mà chưa lưu: `activeExamMasteryRef = null` nên không tạo node thừa.

### 3. `[MODIFY] mastery.js`
1. **Nút `+ Thêm đề` cạnh `📊 Biểu đồ` ở 3 vị trí**:
   - Tạo helper nội bộ `openQuickAddExamForSet(subId, setNodeId)`:
     - Tìm `found = M.findNode(setNodeId, subId)`.
     - Đảm bảo Bộ đề có `examCategoryId` (gọi `M.ensureExamCategoryForNode(subId, setNodeId)` nếu chưa có).
     - Lấy `eCtx = M.resolveExamContext(subId, setNodeId)` để xác định đúng `examSubject`, `duration`, `categoryId`.
     - Gọi `suggestName = M.suggestNextExamNameInSet(subId, setNodeId)`.
     - Gọi `openExamModal(null, { subject: eCtx.examSubject, categoryId, duration: eCtx.duration, name: suggestName, masteryRef: { subjectId: subId, setNodeId, setName: found.node.name, createInSet: true, nodeId: '' } })`.
   - **Vị trí 1 — Bộ đề trong Cây Chuyên đề (`renderMasteryNode`)**:
     - Trong `.mastery-set-toolbar-actions` (khi Bộ đề mở rộng): thêm `<button type="button" class="btn-primary btn-sm" data-mn-quick-add-exam="${node.id}" title="Thêm kết quả đề thi trực tiếp vào bộ đề này">+ Thêm đề</button>` ngay cạnh `+ Sinh thêm đề` và `📊 Biểu đồ`.
     - Trên header của node `exam_set` (`depth === 1` hoặc nhánh `exam_set` đang thu gọn): thêm nút gọn **`+ Đề`** (`data-mn-quick-add-exam="${node.id}"`) ngay trước nhóm pill/hành động để bấm thêm đề 1 chạm mà không nhất thiết phải mở rộng Bộ đề trước!
   - **Vị trí 2 — Nhóm `📝 Đề lẻ / Ngoài sách` (`renderStandaloneExamsBlock`)**:
     - Bọc nút bên phải `.ms-standalone-cat-head` trong `<div class="ms-standalone-cat-actions">`: đặt `<button type="button" class="btn-ghost btn-sm" data-ms-sa-add-cat="${escapeHtml(subKey)}|${escapeHtml(g.cat.id)}" title="Thêm đề vào loại đề này">+ Thêm đề</button>` ngay cạnh `📊 Biểu đồ`.
     - Trong click handler của standalone block: xử lý `[data-ms-sa-add-cat]` kèm `e.stopPropagation()` để mở `openExamModal(null, { subject: subKey, categoryId: catId })`.
   - **Vị trí 3 — Nhóm trong `📋 Lịch sử đề đã làm` (`renderExamHistoryView`, chế độ `grouped`)**:
     - Trong `.mastery-topic-actions` của `.mh-group-head` (ngay bên trái `📊 Biểu đồ`):
       - Nếu `g.isSet && g.setNodeId`: thêm nút `<button type="button" class="btn-ghost btn-sm" data-mh-group-add-set="${escapeHtml(g.setSubjectId)}|${escapeHtml(g.setNodeId)}">+ Thêm đề</button>` gọi `openQuickAddExamForSet`.
       - Nếu nhóm Đề lẻ: thêm nút `<button type="button" class="btn-ghost btn-sm" data-mh-group-add-cat="${escapeHtml(analyticsSub)}|${escapeHtml(g.catId)}">+ Thêm đề</button>` gọi `openExamModal(null, { subject: analyticsSub, categoryId: g.catId })`.
     - Lưu ý `e.stopPropagation()` trên các nút mới để không làm đóng/mở nhầm thẻ nhóm cha.
2. **Thu gọn khung thêm mục con & Không tự mở mục chưa có con**:
   - Tạo `const openAddChildIds = new Set();` thay thế cho `openBulkPasteIds` cũ.
   - Sửa các điểm thêm vào `expandedNodeIds`:
     - `#btn-mastery-toggle-all` (`mode === 'expand'`): chỉ `expandedNodeIds.add(node.id)` khi `Array.isArray(node.subtopics) && node.subtopics.length > 0`.
     - Sau khi thêm mới 1 mục (`#form-mastery-add-topic` hoặc `[data-mn-add-form]`): chỉ mở cha chứa nó (`expandedNodeIds.add(parentId)` nếu thêm con), tuyệt đối **không** add id của node con mới tạo chưa có con vào `expandedNodeIds`.
     - Sau khi nhập mục lục (`onImported`): chỉ add `id` trong `touchedIds` nếu `M.findNode(id)?.node?.subtopics?.length > 0` (cùng với `targetParentId` nếu đã có con).
   - Bên trong `panelHtml` của `renderMasteryNode`:
     - Thay khung `form.mastery-sub-add-form` + `bulkBoxHtml` cồng kềnh bằng:
       - Nếu `!openAddChildIds.has(node.id)`: render 1 thanh gọn `<div class="mastery-sub-footer-actions">` với nút `<button type="button" class="btn-ghost btn-sm" data-mn-toggle-add="${node.id}">+ Thêm ${escapeHtml(nextBtnShort)}</button>` (`+ Thêm đề` nếu `exam_set` hoặc `+ Thêm mục con`) + `<button type="button" class="btn-ghost btn-sm" data-mn-open-import="${node.id}">📥 Nhập mục lục</button>`.
       - Nếu `openAddChildIds.has(node.id)`: render `<form class="mastery-sub-add-form">` kèm nút `✕` đóng lại (`data-mn-toggle-add="${node.id}"`).
     - Rút gọn thông báo trống `.mastery-sub-empty` thành 1 dòng ngắn gọn khi mục chưa có con.
3. **Gỡ bỏ nút & hộp trùng lặp sau khi gộp `📥 Nhập mục lục`**:
   - Đầu trang `#view-mastery`: đổi nút `#btn-mastery-ai-syllabus` thành **`📥 Nhập mục lục`** (title rõ ràng: `"Dán mục lục nhanh hoặc dùng AI tách từ ảnh/văn bản"`).
   - Tại `#form-mastery-add-topic`: xóa nút `#btn-mastery-subject-outline` (`📋 Dán mục lục`) và xóa toàn bộ `<div id="mastery-subject-outline-box">` cùng các listener tương ứng (trước khi gộp đã làm thừa nút/hộp).
   - Xử lý `[data-mn-open-import]` trong `topicListEl`: gọi `window.StudyOSAuto.openAiSyllabusModal({ subjectId: curSub.id, targetParentId: nid, targetTopicId: nid, initialTab: 'paste', onImported: ... })`.

### 4. `[MODIFY] automation.js`
- Nâng cấp `#modal-ai-syllabus` thành **Modal Hợp nhất `📥 Nhập mục lục` 2 Tab** (giữ nguyên ID `#modal-ai-syllabus` và cả 2 tên hàm `StudyOSAuto.openAiSyllabusModal` & `StudyOSAuto.openImportOutlineModal` để không vỡ caller nào):
  - Header đổi tiêu đề thành `📥 Nhập mục lục (Dán nhanh & AI)` và phụ đề ngắn gọn.
  - Giữ phần chọn chung trên đầu: **Môn học đích** (`#ai-syl-subject`), **Vị trí nhập đích** (`#ai-syl-target-parent`) và badge **Độ sâu cho phép**.
  - Thêm thanh 2 tab `.ms-import-tabs`:
    - **Tab 1 (`#btn-imp-tab-paste`, `data-imp-tab="paste"`, mặc định active)**: **`📋 Dán mục lục nhanh (Thụt lề)`**
      - Chứa textarea `#imp-paste-textarea` (hỗ trợ `Tab`/`Shift+Tab`), nút `Dán mẫu thử`, checkbox `Tự nhận diện Bộ đề & Đề thi` (`#chk-imp-paste-detect`), dòng xem trước live số mục theo cấp & cảnh báo vượt quá 4 tầng (`#imp-paste-preview`), nút **`✨ Văn bản lộn xộn? Chuyển sang AI tách`** (chuyển nội dung sang `#ai-syl-text-input` và mở Tab 2), và footer **`✓ Nhập ngay vào Bản đồ`** (chỉ hiện khi Tab 1 active).
      - Thực thi qua `StudyOSMastery.parseIndentedOutline` + `StudyOSMastery.mergeOutlineTree` với `autoCreateCategories: true`.
    - **Tab 2 (`#btn-imp-tab-ai`, `data-imp-tab="ai"`)**: **`✨ AI tách từ ảnh / văn bản`**
      - Chứa toàn bộ phần Dropzone ảnh, văn bản lộn xộn, `✨ Phân tích bằng Gemini`, `📋 Dùng Gemini Web (Copy Prompt → Dán JSON)`, `⚙ API Key`, cây xem trước tương tác và footer `✓ Nhập vào Bản đồ chuyên đề`.
  - Xử lý `Ctrl+V` dán ảnh toàn cục khi `#modal-ai-syllabus` đang mở: nếu người dùng đang đứng ở Tab 1 mà dán ảnh từ clipboard, tự động chuyển ngay sang Tab 2 và nạp ảnh!
  - Tham số `opts.initialTab`: `'paste'` (mặc định khi bấm nút mới `📥 Nhập mục lục`) hoặc `'ai'`.

### 5. `[MODIFY] mastery.css`, `style.css`, `mobile.css`, `index.html`
- Style `.ms-import-tabs`, `.ms-import-tab-btn`, `.mastery-sub-footer-actions`, `.mastery-quick-exam-btn`, `.ms-standalone-cat-actions`.
- Đảm bảo ở Mobile `360px`: cụm nút `+ Thêm đề` & `📊 Biểu đồ` không bị vỡ dòng hay tràn ra ngoài thẻ; các tab của modal Nhập mục lục co vừa 360px; không có thanh cuộn ngang.
- Tăng `?v=...` cho mọi file CSS/JS đã sửa trong [`index.html`](../../index.html).

---

## Kế hoạch kiểm thử (Verification)

1. **Kiểm tra tĩnh**:
   ```bash
   node --check mastery-store.js && node --check mastery.js && node --check automation.js && node --check app.js
   ```
   - Chạy Node test cho `StudyOSMastery.suggestNextExamNameInSet(...)` với các mẫu `Đề số 01..18` → `Đề số 19`, `Đề 6` → `Đề 7`, bộ đề trống → `Đề số 01`, và tránh trùng tên đã tồn tại.
2. **Kiểm thử trình duyệt thực tế (`python3 -m http.server`) trên Desktop `1280×800` & Mobile `360×800`**:
   - **Mục 1 (`+ Thêm đề` ở 3 nơi)**:
     - Bấm `+ Thêm đề` trên Bộ đề trong Cây → điền sẵn Môn, Loại đề, tên gợi ý, banner Bộ đề; thử **Hủy** (không sinh node rác), thử **Lưu** (sinh đúng node mới trong Bộ đề & cập nhật điểm).
     - Bấm `+ Thêm đề` cạnh `📊 Biểu đồ` ở 1 nhóm trong `📝 Đề lẻ / Ngoài sách` → điền sẵn đúng Môn & Loại đề.
     - Chuyển sang `📋 Lịch sử đề đã làm` → `🗂 Gom theo Bộ đề / Loại đề` → bấm `+ Thêm đề` ở cả nhóm Bộ đề và nhóm Đề lẻ.
   - **Mục 2 (Gọn Mobile & Desktop)**:
     - Tạo chuyên đề mới / bấm `Mở rộng hết` / nhập mục lục → xác nhận node lá không tự bung, các nhánh mở chỉ hiện thanh 2 nút gọn `+ Thêm mục con` & `📥 Nhập mục lục`, chạm `+ Thêm mục con` mới bung form.
   - **Mục 5 (Modal hợp nhất `📥 Nhập mục lục`)**:
     - Xác nhận đầu trang và trong nhánh chỉ còn 1 nút `📥 Nhập mục lục`.
     - Mở modal: mặc định ở Tab 1 Dán thụt lề → thử Dán mẫu thử + Nhập ngay → cây tạo đúng; mở lại thử bấm "Chuyển sang Tab AI" → chữ chuyển mượt sang Tab 2; thử dán/nạp ảnh ở Tab 1 tự chuyển sang Tab 2.
   - Đảm bảo **0 lỗi Console** và **0 tràn ngang** (`scrollWidth <= innerWidth`) trên Mobile `360×800`.

---

## Quy trình hoàn tất Phase 2
1. Đảm bảo sạch file tạm (`git status`).
2. Cập nhật [`AGENTS.md`](../../AGENTS.md) (nếu có điểm mới) và đánh dấu `- [x]` cho **Phase 2** trong [`docs/plans/megaplan-ux-polish-workflow.md`](./megaplan-ux-polish-workflow.md).
3. Tự động `git add`, `git commit` và `git push origin main`.
4. In lại nguyên văn khung **Prompt mở phiên của Phase 3** ở cuối câu trả lời.
