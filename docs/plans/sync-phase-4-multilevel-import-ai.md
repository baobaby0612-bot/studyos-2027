# Phase 4: Nhập nhanh cây 4 tầng (`📋 Dán mục lục thụt lề` & `✨ AI Tách mục lục 4 tầng`)

- **Phạm vi**: Hoàn thiện quy trình nhập sách/khóa học nhiều chương & bài tập chỉ trong vài giây bằng cách nâng cấp **2 công cụ nhập liệu**: (1) parser thụt lề nhiều tầng & khung **`📋 Dán mục lục nhiều tầng`** ở cấp Môn lẫn từng nhánh ([`mastery-store.js`](../../mastery-store.js), [`mastery.js`](../../mastery.js)), và (2) **`✨ AI Tách mục lục`** hỗ trợ cây đệ quy tối đa **4 tầng** cho cả Gemini API và Copy Prompt 0đ ([`automation.js`](../../automation.js)), đồng bộ tức thì sang Pomodoro Tasks.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành Phase 1, Phase 2 và Phase 3.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 4 của lộ trình Cây Chuyên đề 4 tầng & Đồng bộ Pomodoro theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-mastery-pomodoro-sync.md và docs/plans/sync-phase-4-multilevel-import-ai.md.
2. Triển khai trọn vẹn Phase 4 trong mastery-store.js, mastery.js, automation.js, mastery.css, style.css, mobile.css và tăng ?v=... trong index.html.
3. Kiểm thử bằng node --check và HTTP server cục bộ trên Desktop + Mobile 360px (dán mục lục thụt lề 4 tầng ở cấp Môn và cấp nhánh, kiểm tra AI Tách mục lục 4 tầng ở chế độ Copy Prompt → Dán JSON lẫn chọn đích nhập nhiều cấp, gộp thông minh không trùng lặp, xác nhận cây vừa nhập đồng bộ tức thì sang bảng Tasks bên Pomodoro).
4. Cập nhật AGENTS.md và đánh dấu [x] Phase 4 trong docs/plans/megaplan-mastery-pomodoro-sync.md.
5. Tự động git commit và git push origin main và tổng kết toàn bộ đợt nâng cấp.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. Chủ dự án có thể copy mục lục sách / đề cương nhiều tầng (thụt lề bằng `Tab` hoặc khoảng trắng) dán 1 lần ở **cấp Môn học** (nút `📋 Dán mục lục`) để tạo trọn bộ `Sách → Chương → Dạng → Bài tập` (tối đa 4 tầng), hoặc dán ở **bất kỳ nhánh cấp 1, 2, 3 nào** (tự giới hạn số tầng còn lại).
2. Modal **`✨ AI Tách mục lục`** (`#modal-ai-syllabus`) hỗ trợ tách ảnh chụp mục lục / văn bản thành **cây đệ quy tối đa 4 tầng** (cả **Gemini API** lẫn **Copy Prompt → Dán JSON 0đ**), cho chọn đích nhập ở **Gốc Môn học** hoặc bất kỳ **nhánh cấp 1, 2, 3** nào, có khung xem trước đệ quy (tick/bỏ tick nhánh, sửa tên, xóa nhánh, badge `Gộp vào có sẵn` / `Tạo mới`).
3. Mọi dữ liệu nhập qua cả 2 công cụ đều **gộp thông minh không tạo trùng lặp** trong cùng nhánh cha (chuẩn hóa tên bỏ dấu đầu dòng & khoảng trắng thừa) và **hiển thị tức thì ở cả tab Chuyên đề lẫn bảng Tasks bên Pomodoro Timer**.

---

## Đặc tả thuật toán & Cấu trúc dữ liệu

### 1. Parser thụt lề `parseIndentedOutline(rawText, maxDepth = 4)` trong `mastery-store.js`
- Quy trình xử lý từng dòng của `rawText.split(/\r?\n/)`:
  1. Bỏ qua dòng trống hoàn toàn.
  2. Tính khoảng thụt đầu dòng gốc: đổi `\t` thành 2 khoảng trắng (`leadingStr.replace(/\t/g, '  ').length`).
  3. Làm sạch nội dung dòng: bỏ dấu bullet ở đầu (`/^[-•*+▪◦]+\s+/`), giữ lại số thứ tự Chương/Bài/Dạng (`Chương 1: ...`, `1.1 ...`) vì hữu ích cho mục lục sách.
  4. Dùng stack `indentLevels` để ánh xạ mọi độ thụt lề hợp lệ (dù người dùng dùng 2 spaces, 4 spaces hay Tab) sang mức tương đối `0, 1, 2, ...`:
     - Nếu `indent > topIndent`: đẩy vào stack (`depth = stack.length`).
     - Nếu `indent < topIndent`: pop stack đến mức gần nhất `<= indent`.
     - Nếu `indent === topIndent`: giữ nguyên cấp hiện tại.
  5. Ràng buộc `maxDepth` (`1..4`): nếu độ sâu vượt quá `maxDepth`, kẹp vào mức `maxDepth` (vẫn giữ mục, đồng thời tăng `clampedCount` để hiện thông báo nhắc nhẹ cho người dùng biết).
- Giá trị trả về:
  ```js
  {
    nodes: [ { name: '...', note: '', subtopics: [ ... ] }, ... ],
    countsByLevel: [c1, c2, c3, c4], // số lượng node ở từng cấp tính từ gốc nhập
    totalCount: Number,
    clampedCount: Number
  }
  ```

### 2. Hàm gộp cây thông minh `mergeOutlineTree(subjectId, parentId, outlineNodes, opts)` trong `mastery-store.js`
- Tìm đích: nếu `parentId` là `null`/rỗng → `targetArr = curSub.topics`, `baseDepth = 1`; nếu có `parentId` → tìm node cha (`baseDepth = parentDepth + 1`), nếu `parentDepth >= MAX_DEPTH` thì trả về lỗi rõ ràng.
- So khớp trùng tên bằng `normName(raw)` (`toLowerCase()`, bỏ bullet đầu dòng, gom khoảng trắng):
  - Nếu node mới trùng tên (cùng `normName`) với 1 node đã có trong `targetArr` **và** node mới có `subtopics` bên trong → **gộp đệ quy** các con của nó vào node có sẵn đó (`mergedBranches++`), không tạo node cha bị nhân đôi!
  - Nếu trùng tên ở nút lá và không có con mới → tăng `skippedDups++`.
  - Nếu chưa có → tạo mới node chuẩn (kèm `status: 'todo'`, `level: 0`, `priority: 'none'`, `directSeconds: 0`, `subtopics: []`) và đệ quy tạo tiếp con cháu tới `MAX_DEPTH` (`addedNodes++`), ghi lại `touchedIds`.
- Lưu trạng thái 1 lần duy nhất (`saveState()`), phát `notifyChanged({ source: opts?.source || 'outline-import', subjectId })` để cả Chuyên đề lẫn Pomodoro cập nhật ngay!

---

## Chi tiết thay đổi từng file

### 1. `[MODIFY] mastery-store.js`
- Bổ sung và export trên `window.StudyOSMastery`:
  - `normOutlineName(raw)`
  - `parseIndentedOutline(rawText, maxDepth)`
  - `mergeOutlineTree(subjectId, parentId, outlineNodes, opts)`

### 2. `[MODIFY] mastery.js`
- **Cấp Môn học (`#view-mastery`)**:
  - Bên cạnh form `#form-mastery-add-topic`, thêm nút **`📋 Dán mục lục`** (`#btn-mastery-subject-outline`).
  - Bật khung `.mastery-subject-outline-box` ngay bên dưới: có hướng dẫn ngắn (*"Thụt đầu dòng bằng Tab hoặc dấu cách (2 hoặc 4 khoảng trắng) để tạo cây tới 4 cấp: Sách → Chương → Dạng → Bài tập"*), nút `Dán mẫu thử` (tùy chọn tiện kiểm tra) hoặc placeholder minh họa rõ ràng 4 tầng, nhãn xem trước trực tiếp số mục theo cấp (`Sẽ tạo/gộp: 1 cấp 1 · 3 cấp 2 · 8 cấp 3 · 12 cấp 4`), và nút `✓ Nhập mục lục`.
- **Cấp Nhánh (`depth 1..3`)**:
  - Nâng cấp khung `📋 Dán nhiều dạng` hiện tại thành **`📋 Dán nhiều dòng / nhiều tầng`**: tự gọi `parseIndentedOutline(raw, 4 - depth)` và `mergeOutlineTree(curSub.id, node.id, parsed.nodes)`, tự mở rộng các nhánh vừa nhập (`expandedNodeIds.add(...)`).
  - Vẫn hỗ trợ dán phẳng bình thường 100% như trước (không thụt lề = mọi dòng cùng cấp con trực tiếp).

### 3. `[MODIFY] automation.js`
- **Nâng cấp UI đích nhập trong `#modal-ai-syllabus`**:
  - Thay dropdown `Chế độ nhập` 2 lựa chọn cũ bằng chọn đích trực quan:
    - `<select id="ai-syl-subject">`: Chọn Môn học đích.
    - `<select id="ai-syl-target-parent">`: Chọn vị trí nhập đích trong môn đó — option đầu là `(Gốc môn học — tách tối đa 4 tầng)`, tiếp theo là các nhánh hiện có ở cấp 1, 2, 3 được trình bày dạng cây thụt lề (`Sách A (tối đa 3 tầng con)`, `  └─ Chương 1 (tối đa 2 tầng con)`, `    └─ Dạng 1 (tối đa 1 tầng con)`).
  - Hiển thị badge nhỏ `Độ sâu cho phép: tối đa N tầng` ngay trong header cấu hình.
- **Nâng cấp `buildSyllabusPrompt(subjectName, targetPathText, remainingDepth)`**:
  - Viết prompt rõ ràng cho cả Gemini API lẫn Copy Prompt 0đ, yêu cầu trả về JSON array đệ quy tối đa `remainingDepth` tầng theo mẫu:
    ```json
    [
      {
        "name": "Tên sách / Chuyên đề",
        "note": "",
        "subtopics": [
          {
            "name": "Chương 1: ...",
            "subtopics": [
              {
                "name": "Dạng 1: ...",
                "subtopics": [
                  { "name": "Bài tập 1–10: ..." }
                ]
              }
            ]
          }
        ]
      }
    ]
    ```
  - Nhắc rõ quy tắc: giữ đúng tiếng Việt có dấu, loại bỏ số trang/ký tự trang trí, chỉ dùng tối đa `remainingDepth` cấp (nếu mục lục sách ít cấp hơn thì không cần ép thêm tầng giả).
- **Nâng cấp `normalizeSyllabusAiData(parsed, remainingDepth)`**:
  - Hàm đệ quy chuẩn hóa dữ liệu AI trả về, tương thích ngược 100% với schema cũ (`topic`, `items`, `children`, mảng chuỗi phẳng `["Dạng 1", "Dạng 2"]`), tự kẹp khi vượt `remainingDepth`.
- **Nâng cấp khung xem trước đệ quy `#ai-syl-tree-preview`**:
  - Render cây đệ quy tối đa 4 cấp với `data-path="0.1.2"` cho mỗi node:
    - Checkbox cascade: bỏ tick nhánh cha tự làm mờ toàn bộ nhánh con; tick lại nhánh cha tự tick con (nếu tất cả con đều bỏ tick trước đó).
    - Input sửa tên trực tiếp trên từng node ở mọi cấp.
    - Badge `Gộp vào có sẵn` (kiểm tra khớp `normOutlineName` tại cấp gốc hoặc so với con trực tiếp của nhánh đích!) / `Tạo mới`.
    - Nút xóa `✕` node (xóa node khỏi bản preview).
  - Thanh đếm `#ai-syl-count-pill` thống kê số mục đang được chọn theo từng tầng (`VD: 1 mục cấp 1 · 3 cấp 2 · 10 cấp 3`) và nút `Chọn tất cả / Bỏ chọn tất cả`.
- **Nâng cấp `applyAiSyllabusToMastery()`**:
  - Lọc các nhánh được chọn thành cấu trúc cây sạch và gọi thẳng `window.StudyOSMastery.mergeOutlineTree(subId, targetParentId || null, selectedTree, { source: 'ai-syllabus' })`.
  - Đóng modal, gọi `onImported` để mở rộng các nhánh `touchedIds`, hiện toast báo chi tiết số mục thêm mới / gộp vào có sẵn / bỏ qua trùng.

### 4. `[MODIFY] mastery.css`, `style.css`, `mobile.css`, `index.html`
- Style trong `mastery.css` & `style.css`:
  - `.mastery-subject-outline-box` và `.outline-live-preview`.
  - `.ai-syl-node` theo cấp thụt lề `.lvl-1`, `.lvl-2`, `.lvl-3`, `.lvl-4` gọn gàng, input sửa tên không bị hẹp trên `360px`.
- Mobile (`<= 960px` / `360px` trong `mobile.css` / `mastery.css`):
  - Form đầu tab Chuyên đề (`#form-mastery-add-topic` + nút `📋 Dán mục lục`) xuống dòng sạch sẽ không tràn ngang.
  - Khung preview cây AI trong `#modal-ai-syllabus` co giãn gọn trên `360px` (giảm indent mỗi cấp xuống `10px`).
- Tăng `?v=...` trong `index.html` cho `mastery-store.js`, `mastery.js`, `automation.js`, `mastery.css`, `style.css`, `mobile.css`.

---

## Cạm bẫy & Edge cases cần tránh

1. **Người dùng dán hỗn hợp dấu tab & 4 khoảng trắng**: `parseIndentedOutline` phải xử lý nhất quán bằng stack mức thụt (không chia cứng `indent / 2` vì 4 spaces sẽ nhảy cóc thành cấp 3 thay vì cấp 2!).
2. **Dữ liệu JSON cũ của Phase 6 (`{ "topic": "...", "subtopics": [...] }`)**: `normalizeSyllabusAiData` phải đọc cả `item.name`, `item.topic`, `item.title` và `item.subtopics || item.children || item.items` để người dùng có dùng prompt cũ hay JSON cũ vẫn import được 100%.
3. **Bỏ tick 1 nhánh con duy nhất rồi vẫn giữ tick cha**: nhánh cha vẫn phải giữ nguyên được nhập (như một mục không có con đó), chỉ những node nào `selected === true` và có toàn bộ tổ tiên `selected === true` mới được đưa vào `mergeOutlineTree`.
4. **Độ sâu khi chọn nhánh cấp 2 làm đích**: `remainingDepth = 4 - 2 = 2` → cây preview và `mergeOutlineTree` chỉ tạo tối đa thêm cấp 3 và cấp 4, tuyệt đối không tạo cấp 5.

---

## Kế hoạch kiểm thử (Verification)

1. **Cú pháp JS**:
   ```bash
   node --check mastery-store.js && node --check mastery.js && node --check automation.js
   ```
2. **Node unit test cho parser & gộp cây**:
   - Test `parseIndentedOutline` với mẫu 4 tầng dùng 2 spaces, 4 spaces, `\t`, bullet `-`/`•`/`*`, và test mẫu 5 tầng bị kẹp về 4 tầng (`clampedCount > 0`).
   - Test `mergeOutlineTree` nhập lần 1 → nhập lần 2 cùng cây + thêm 1 bài mới → xác nhận không nhân đôi Sách/Chương/Dạng cũ mà chỉ gộp đúng bài mới vào Chương tương ứng.
3. **HTTP server cục bộ & Kiểm thử trình duyệt (Desktop `1280px` & Mobile `360px`)**:
   - Mở tab **Chuyên đề**, bấm **`📋 Dán mục lục`** ở cấp Môn học, dán mục lục 4 tầng → kiểm tra đếm trước khớp và sau khi bấm Nhập hiện đủ 4 cấp ngay lập tức.
   - Mở tab **Focus & Thi thử** → chọn đúng Môn vừa nhập → kiểm tra thấy nguyên vẹn cây 4 tầng vừa dán!
   - Mở **`✨ AI Tách mục lục`** → test chọn `Gốc môn học` lẫn chọn 1 nhánh cấp 2 làm đích → mở chế độ 0đ dán JSON 4 tầng → thử bỏ tick 1 chương, sửa tên 1 bài, bấm Nhập → kiểm tra gộp đúng và đồng bộ sang Pomodoro.
   - Kiểm tra `360x800`: 0 thanh cuộn ngang, 0 lỗi Console, F5 reload giữ nguyên dữ liệu.
