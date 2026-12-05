# Phase 4: Nhập nhanh nhiều tầng & AI Tách mục lục nhận diện Sách lai

- **Phạm vi**: Nâng cấp 2 công cụ nhập mục lục tốc độ cao — khung **`📋 Dán mục lục`** ([`mastery-store.js`](../../mastery-store.js), [`mastery.js`](../../mastery.js)) và modal **`✨ AI Tách mục lục`** ([`automation.js`](../../automation.js)) — để tự động nhận diện phân loại **Chuyên đề / Bộ đề / Đề thi** ngay từ mục lục văn bản hoặc ảnh chụp (xử lý chuẩn cả sách luyện đề thuần lẫn **sách lai** như *Sách tư duy giải đề toán*), cho phép chỉnh loại từng dòng ngay trên màn hình xem trước và tự tạo Loại đề tương ứng khi nhập.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành Phase 1, Phase 2 và Phase 3.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 4 của lộ trình Hợp nhất Bộ đề luyện thi vào Bản đồ Chuyên đề theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-mastery-exam-sets.md và docs/plans/exam-phase-4-import-ai-hybrid.md.
2. Triển khai trọn vẹn Phase 4 trong mastery-store.js, mastery.js, automation.js, style.css, mastery.css, mobile.css và tăng ?v=... trong index.html.
3. Chạy node --check mastery-store.js && node --check mastery.js && node --check automation.js và kiểm thử qua HTTP server cục bộ trên Desktop + Mobile 360px: dán mục lục sách lai ("Sách tư duy giải đề toán" gồm cả chương chuyên đề lẫn bộ đề), test AI Tách mục lục ở chế độ Copy Prompt → Dán JSON có trường "kind", đổi loại mục trực tiếp trên preview, nhập vào và xác nhận tự sinh Loại đề + đồng bộ 100% sang Bảng luyện đề & Pomodoro.
4. Cập nhật AGENTS.md và đánh dấu [x] Phase 4 trong docs/plans/megaplan-mastery-exam-sets.md.
5. Tự động git commit và git push origin main, rồi in nguyên văn Prompt mở phiên của Phase 5 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. **`📋 Dán mục lục`** (ở cấp Môn học lẫn từng nhánh `depth < 4`) tự động nhận diện `topic` / `exam_set` / `exam` chính xác theo cấu trúc thụt lề (có checkbox bật/tắt tùy chọn), xem trước trực tiếp số Bộ đề và Đề thi phát hiện được trước khi bấm Nhập.
2. **`✨ AI Tách mục lục`** (cả **Gemini API** lẫn **Copy Prompt → Dán JSON 0đ**) hướng dẫn AI trả về field tùy chọn `"kind": "topic" | "exam_set" | "exam"` khi gặp sách luyện đề hoặc sách lai (*Sách tư duy giải đề toán*), đồng thời vẫn tương thích 100% với JSON cũ không có `"kind"` nhờ hậu kiểm thông minh bằng `classifyNodeKind`.
3. Khung xem trước cây của `#modal-ai-syllabus` hiển thị chip loại mục (`📚 CĐ` / `🗂 Bộ đề` / `📝 Đề`) cho phép bấm xoay vòng đổi loại trực tiếp trên từng dòng trước khi nhập.
4. Khi bấm **Nhập**, toàn bộ cây (gồm `nodeKind`, `examDuration` nếu có) được gộp thông minh không trùng lặp và tự động sinh Loại đề (`examCategory`) cho các `exam_set` mới tạo (kể cả `exam_set` nằm ở cấp 2 bên trong 1 cuốn sách lai).

---

## Chi tiết thay đổi từng file

### 1. `[MODIFY] mastery-store.js`

#### A. Nâng cấp `parseIndentedOutline(rawText, maxDepth = 4, opts = {})`
- Tham số `opts`: `{ detectExamKinds: true, parentKind: 'topic' }`.
- Sau khi dựng cây `roots` như hiện tại:
  - Nếu `opts.detectExamKinds !== false`, chạy hàm đệ quy duyệt hậu tố (post-order: xác định các con trước rồi mới suy ra cha!) qua `classifyNodeKind`:
    1. Nếu là node lá: suy luận dựa vào `name` + `parentKind` (nếu có).
    2. Nếu là node nhánh: nhận mảng `childKinds` từ các con đã phân loại để quyết định nhánh là `'exam_set'` hay `'topic'` (giúp tự nhận diện chính xác cuốn *Thực chiến luyện đề hóa* 40 đề hay nhánh *Bộ 18 đề cuối kì* bên trong 1 sách lai!).
    3. Vòng thứ 2 từ trên xuống (top-down): nếu cha đã thành `'exam_set'`, các con lá không trúng guard chuyên đề (VD `"Đề tự luyện A"`, `"Đề cuối kì 1"`) tự chuẩn hóa thành `'exam'`.
- Trả về bổ sung thống kê: `{ nodes, countsByLevel, totalCount, clampedCount, examSetCount, examCount }`.

#### B. Nâng cấp `mergeOutlineTree(subjectId, parentId, outlineNodes, opts)`
- Trong `mergeInto(...)`:
  - Khi tạo mới `newNode`: đọc `src.nodeKind || src.kind` (kiểm tra hợp lệ với `VALID_NODE_KINDS`, không gán `'exam'` nếu node đó có `rawChildren.length > 0 && canRecurse`), và giữ `examDuration` (nếu có số dương).
  - Nếu `existing` đã có từ trước nhưng `existing.nodeKind === 'topic'` và lần gộp mới bổ sung nhiều đề con khiến nhánh đó trở thành bộ đề thuần (khi `src.nodeKind === 'exam_set'`), giữ an toàn hoặc cho phép cập nhật khi nhánh rỗng; ghi nhận danh sách `createdExamSetIds` gồm các `exam_set` mới được tạo.
- Sau khi gộp xong: nếu `opts?.autoCreateCategories !== false` và có `exam_set` mới tạo, gọi `ensureExamCategoryForNode(sub.id, setId, { skipSave: true })` cho từng `exam_set` mới trước `commitMutation(...)` (và gọi `root.refreshCategorySelects?.()`).

### 2. `[MODIFY] mastery.js`
- Trong khung **`📋 Dán mục lục` cấp Môn học** (`#mastery-subject-outline-box`) và **cấp Nhánh** (`.mastery-bulk-box`):
  - Thêm checkbox nhỏ *"Tự nhận diện Bộ đề & Đề thi"* (mặc định `checked`).
  - Khi gọi `M.parseIndentedOutline(raw, maxDepth, { detectExamKinds, parentKind: node.nodeKind })`, cập nhật dòng live preview hiển thị thêm tóm tắt:
    `Sẽ tạo/gộp: 1 cấp 1 · 12 cấp 2 (gồm 1 Bộ đề, 8 Đề thi)` khi phát hiện được bộ đề/đề thi.
  - Khi bấm Nhập: gọi `M.mergeOutlineTree(curSub.id, parentId, parsed.nodes, { source: 'outline-import', autoCreateCategories: true })`, báo toast rõ số mục & số đề/bộ đề vừa tạo.

### 3. `[MODIFY] automation.js` (`#modal-ai-syllabus`)

#### A. Nâng cấp `buildSyllabusPrompt(subjectName, targetPathText, remainingDepth)`
- Bổ sung hướng dẫn phân loại `"kind"` rõ ràng vào prompt (áp dụng chung cho cả Gemini API và nút Copy Prompt 0đ):
  - Trường tùy chọn `"kind"`:
    - `"topic"`: Chương, chuyên đề, dạng toán, bài giảng, bài tập lý thuyết.
    - `"exam_set"`: Sách luyện đề hoặc một phần/chương chuyên chứa danh sách nhiều đề thi thử.
    - `"exam"`: Một đề thi cụ thể (chỉ dùng cho node lá như `"Đề số 01"`, `"Đề minh họa 02"`).
  - Quy tắc nhắc rõ cho AI:
    - Với **sách lai** (VD *Sách tư duy giải đề toán* có cả chương chuyên đề lẫn phần đề thi): gốc sách giữ `"kind": "topic"`, các chương chuyên đề giữ `"topic"`, phần/nhánh bộ đề gắn `"exam_set"`, từng đề gắn `"exam"`.
    - Tuyệt đối **không** gắn `"exam"` cho `"Chuyên đề 1"`, `"Vấn đề 2"`, `"Chương 3"`, `"Dạng 1"`.
    - Giữ gọn tên từng đề (`"Đề số 01"`, `"Đề số 02"...`), có thể trả thêm `"duration": 50` nếu mục lục ghi thời gian làm bài.

#### B. Nâng cấp `normalizeSyllabusAiData(parsed, remainingDepth)`
- Đọc thêm `raw.kind || raw.nodeKind` và `raw.duration || raw.examDuration`.
- Nếu AI có trả `kind` hợp lệ (`'topic' | 'exam_set' | 'exam'`):
  - Kiểm tra an toàn: nếu node có con thì không bao giờ cho phép là `'exam'`; nếu `curLevel >= maxLevels` (lá cuối ở depth 4) thì không cho phép là `'exam_set'`; nếu tên node trúng guard chuyên đề (`"Chuyên đề ..."`) thì ép về `'topic'` trừ khi user tự bấm đổi trên preview.
- Nếu AI không trả `kind` (hoặc dùng JSON cũ): tự động suy luận bằng `StudyOSMastery?.classifyNodeKind` (chạy bottom-up theo cấu trúc con).

#### C. Nâng cấp Preview & Import trong `#modal-ai-syllabus`
- Trong `renderAiSyllabusPreview()`:
  - Thêm nút chip chuyển loại mục ngay trên dòng preview `[data-ai-syl-kind-path="${path}"]`:
    - `topic` → `<button class="ai-syl-kind-btn is-topic" ...>📚 CĐ</button>`
    - `exam_set` → `<button class="ai-syl-kind-btn is-exam-set" ...>🗂 Bộ đề</button>`
    - `exam` → `<button class="ai-syl-kind-btn is-exam" ...>📝 Đề</button>`
  - Bấm vào chip sẽ xoay vòng loại hợp lệ cho dòng đó (nếu node đang có con thì xoay `📚 CĐ` ↔ `🗂 Bộ đề`; nếu là lá thì xoay `📚 CĐ` ↔ `📝 Đề` ↔ `🗂 Bộ đề` tùy cấp) và cập nhật lại preview + `#ai-syl-count-pill`.
- Cập nhật `updateAiSyllabusSummary()`: đếm thêm số `examSetCount` và `examCount` đang chọn để hiển thị gọn trên `#ai-syl-count-pill`.
- Cập nhật `extractSelectedSyllabusTree()`: giữ lại `nodeKind: nd.nodeKind` và `examDuration: nd.examDuration || 0`.
- Cập nhật `applyAiSyllabusToMastery()`: truyền `{ source: 'ai-syllabus', autoCreateCategories: true }` cho `M.mergeOutlineTree(...)`, thông báo rõ số mục / đề thi vừa nhập.

### 4. `[MODIFY] style.css`, `mastery.css`, `mobile.css`, `index.html`
- Style `.ai-syl-kind-btn` (3 màu pastel phân biệt rõ `📚 CĐ`, `🗂 Bộ đề`, `📝 Đề`), tinh chỉnh dòng preview `.ai-syl-node-row` không tràn ngang trên `360px` (cho phép wrap gọn trên màn hình nhỏ).
- Style dòng checkbox *"Tự nhận diện Bộ đề & Đề thi"* trong `.mastery-outline-footer` / `.mastery-bulk-hint`.
- Tăng `?v=...` cho `mastery-store.js`, `mastery.js`, `automation.js`, `style.css`, `mastery.css`, `mobile.css`.

---

## Cạm bẫy & Edge cases cần tránh

1. **Sách lai có tên gốc chứa chữ "giải đề" (*Sách tư duy giải đề toán*)**:
   - Bên trong có `Chương 1: Tư duy hàm số` → `Vấn đề 1` (chuyên đề) VÀ `Phần II: Bộ 15 đề tinh túy` → `Đề số 01..15` (bộ đề).
   - Kết quả bắt buộc:
     - Gốc `Sách tư duy giải đề toán` → `'topic'` (tự hiện badge `📚+📝 Sách lai` nhờ metrics!).
     - `Chương 1` & `Vấn đề 1` → `'topic'`.
     - `Phần II: Bộ 15 đề tinh túy` → `'exam_set'` (tự sinh 1 Loại đề `"Phần II: Bộ 15 đề tinh túy"` hoặc cho đổi tên!).
     - `Đề số 01..15` → `'exam'`.
2. **Đổi loại mục bằng chip trên preview `#modal-ai-syllabus`**: nếu người dùng bấm đổi một node cha sang `🗂 Bộ đề`, các lá con bên dưới có thể gợi ý giữ nguyên hoặc cho người dùng đổi độc lập — không tự ý ghi đè mất lựa chọn người dùng vừa bấm trước đó.
3. **Mobile `360px`**: dòng `.ai-syl-node-row` có thêm chip loại mục + badge `Gộp vào có sẵn` + ô input tên — bắt buộc dùng `flex-wrap: wrap` ở `<= 560px` để ô nhập tên vẫn rộng rãi dễ sửa.

---

## Kế hoạch kiểm thử (Verification)

1. **Cú pháp JS**:
   ```bash
   node --check mastery-store.js && node --check mastery.js && node --check automation.js
   ```
2. **Unit test Node**:
   - Test `parseIndentedOutline` trên mẫu text **Sách lai** (*Sách tư duy giải đề toán* gồm chương chuyên đề + bộ đề + `Đề số 01..05`) và mẫu **Sách 40 đề** (*Thực chiến luyện đề hóa*): kiểm tra đúng `nodeKind` ở từng tầng.
3. **HTTP server cục bộ & Trình duyệt (Desktop `1280×800` & Mobile `360×800`)**:
   - Dán mục lục sách lai vào `📋 Dán mục lục` ở Tab Chuyên đề → kiểm tra live preview báo đúng số Bộ đề / Đề thi → bấm Nhập → kiểm tra sách hiển thị badge `📚+📝 Sách lai` với đủ chương chuyên đề lẫn thẻ đề mini.
   - Mở `✨ AI Tách mục lục` → test **Copy Prompt** xem nội dung prompt có hướng dẫn `"kind"` chuẩn → dán JSON mẫu sách lai vào ô JSON → thử bấm chip đổi loại mục trên preview → bấm Nhập → kiểm tra gộp không trùng lặp, tự sinh Loại đề và hiện đồng bộ bên **Bảng Tasks Pomodoro**.
   - Kiểm tra 0 tràn ngang trên `360×800`, 0 lỗi Console.
