# Megaplan: Nâng cấp UX Chuyên đề – Luyện đề, Kéo thả, Quản lý Lỗi sai & AI Đọc Ghi chú (5 Phases)

Tài liệu tổng hợp lộ trình nâng cấp **StudyOS 2027** (`baobaby0612-bot/studyos-2027`) giải quyết trọn vẹn **8 yêu cầu UX & sửa lỗi thực tế** trên cả **Laptop (Windows + UniKey/EVKey VNI)** và **Điện thoại (`360px`)**:

1. **Thêm đề trực tiếp cạnh `📊 Biểu đồ`**: Gắn nút **`+ Thêm đề`** ở cả 3 vị trí (Bộ đề trong Cây Chuyên đề, từng nhóm trong `📝 Đề lẻ / Ngoài sách`, và từng nhóm trong `📋 Lịch sử đề đã làm`) — tự điền sẵn Môn + Loại đề (và tự tạo/gắn luôn node đề mới vào Bộ đề nếu bấm từ Bộ đề).
2. **Hiển thị gọn trên Mobile & Desktop**: Không tự mở rộng các mục chưa có con; thu gọn khung thêm mục con thành 1 thanh nút gọn **`+ Thêm mục con`** (chạm mới bung ô nhập) trên cả điện thoại và máy tính.
3. **Sửa triệt để lỗi Modal bị che phía sau**: Truy quét toàn bộ hệ thống modal, drawer, overlay và xây dựng **Modal Stack Manager (`z-index` động)** để mọi modal con (như `Quản lý loại đề`, `⚙ API Key`, `⚙ Quản lý lỗi sai`) luôn nổi lên trên cùng, không còn tình trạng phải đóng modal cha mới thấy modal con.
4. **Kéo thả sắp xếp & đổi nhánh Chuyên đề linh hoạt**: Thay cột nút `▲`/`▼` bằng tay cầm kéo **`⋮⋮`** chạy mượt trên cả **chuột PC** và **chạm-kéo điện thoại** (Pointer Events), hỗ trợ vừa đổi thứ tự cùng cấp vừa thả vào trong mục khác để đổi cha (có viền highlight phân biệt rõ 3 vùng thả).
5. **Gộp `AI tách mục lục` và `Dán mục lục` thành 1 nút & 1 Modal 2 Tab**: Gộp thành nút duy nhất **`📥 Nhập mục lục`** (trên đầu trang và bên trong nhánh con), mở modal có **Tab 1 (mặc định): `📋 Dán mục lục nhanh (Thụt lề)`** và **Tab 2: `✨ AI tách từ ảnh / văn bản`**, bỏ toàn bộ nút và hộp nhập trùng lặp.
6. **Sửa triệt để lỗi gõ VNI chữ `"Đề"` bị thành `"DĐề"`**: Khắc phục xung đột bộ gõ UniKey/EVKey VNI trên Windows tại ô Tên đề thi, Tiền tố tên đề, ô Tìm kiếm và toàn bộ các ô nhập văn bản trong app.
7. **Quản lý danh sách `Nguyên nhân mất điểm` của bản thân**: Dùng **1 danh sách chung cho tất cả các môn** (`state.errorReasons`), thêm nút **`⚙ Quản lý`** ngay cạnh khu vực chọn chip trong modal Đề thi (Thêm / Đổi tên đồng bộ sang đề cũ / Sắp xếp / Xóa vẫn giữ lịch sử đề cũ / Khôi phục mặc định), đồng bộ tức thì với bộ lọc Lịch sử đề và Biểu đồ phân tích lỗi sai.
8. **Nâng cấp AI Quét ảnh bảng điểm đọc ghi chú lỗi sai & lưu ý cạnh bảng điểm**: Nâng cấp cả Gemini Vision API và Prompt 0đ (cho cả TN THPT và HSG) để AI đọc hiểu ghi chú viết cạnh bảng điểm, tự điền tách bạch vào **`Những lỗi sai cần lưu ý (hiển thị trong Chi tiết đề)`** (`#exam-mistakes`) và **`Nhận xét chung về đề & Ghi chú`** (`#exam-comment`).

---

## Trạng thái

- [x] **Phase 1**: Hệ thống Xếp tầng Modal (`z-index`) Toàn App & Chống lỗi gõ VNI `"DĐề"` ([`app.js`](../../app.js), [`mastery.js`](../../mastery.js), [`pomodoro.js`](../../pomodoro.js), [`automation.js`](../../automation.js), [`style.css`](../../style.css), [`pomodoro.css`](../../pomodoro.css), [`mobile.css`](../../mobile.css), [`index.html`](../../index.html)) → [ux-phase-1-modal-stack-vni.md](./ux-phase-1-modal-stack-vni.md)
- [x] **Phase 2**: Nút `+ Thêm đề` cạnh `📊 Biểu đồ`, Tối ưu gọn Mobile & Gộp Modal `📥 Nhập mục lục` 2 Tab ([`mastery-store.js`](../../mastery-store.js), [`mastery.js`](../../mastery.js), [`automation.js`](../../automation.js), [`app.js`](../../app.js), [`mastery.css`](../../mastery.css), [`style.css`](../../style.css), [`mobile.css`](../../mobile.css), [`index.html`](../../index.html)) → [ux-phase-2-quick-exam-compact-import.md](./ux-phase-2-quick-exam-compact-import.md)
- [x] **Phase 3**: Kéo thả `⋮⋮` sắp xếp & đổi nhánh Chuyên đề linh hoạt PC + Mobile ([`mastery-store.js`](../../mastery-store.js), [`mastery.js`](../../mastery.js), [`mastery.css`](../../mastery.css), [`mobile.css`](../../mobile.css), [`index.html`](../../index.html)) → [ux-phase-3-drag-drop-tree.md](./ux-phase-3-drag-drop-tree.md)
- [x] **Phase 4**: Quản lý Nguyên nhân mất điểm (`state.errorReasons`) & Nâng cấp AI đọc ghi chú bảng điểm ([`app.js`](../../app.js), [`automation.js`](../../automation.js), [`mastery.js`](../../mastery.js), [`sync.js`](../../sync.js), [`style.css`](../../style.css), [`mobile.css`](../../mobile.css), [`index.html`](../../index.html)) → [ux-phase-4-error-reasons-ai-notes.md](./ux-phase-4-error-reasons-ai-notes.md)
- [x] **Phase 5**: Kiểm tra tổng toàn diện 10 hạng mục QA, rà soát hồi quy & sửa triệt để lỗi phát sinh (Desktop `1280×800` + Mobile `360×800` + JSON/Firestore) → [ux-phase-5-full-qa-bugfix.md](./ux-phase-5-full-qa-bugfix.md)

---

## Các quyết định thiết kế đã chốt cùng chủ dự án

1. **Nút `+ Thêm đề` cạnh `📊 Biểu đồ` đặt đủ ở cả 3 vị trí**:
   - Header & toolbar của từng **Bộ đề** trong Cây Chuyên đề: bấm mở `#modal-exam` điền sẵn Môn + Loại đề của Bộ đề + gợi ý tên đề kế tiếp; chỉ khi bấm **Lưu kết quả** mới tự tạo node `exam` mới bên trong Bộ đề đó (bấm Hủy không sinh node rác).
   - Header từng nhóm Loại đề trong **`📝 Đề lẻ / Ngoài sách`**: điền sẵn Môn + Loại đề đó.
   - Header từng nhóm trong **`📋 Lịch sử đề đã làm`** (chế độ Gom nhóm): nhóm Bộ đề gắn trực tiếp vào Bộ đề, nhóm Đề lẻ điền sẵn Môn + Loại đề.
2. **Hiển thị gọn trên Mobile & Desktop**:
   - Không tự bung mở rộng các mục chưa có mục con (cả khi bấm `Mở rộng hết`, khi nhập mục lục hay khi thêm mới).
   - Thu gọn toàn bộ khung thêm mục con thành 1 thanh nhỏ gọn **`+ Thêm mục con`** + **`📥 Nhập mục lục`** (chạm mới bung ô nhập) trên cả điện thoại và máy tính.
3. **Hệ thống xếp tầng Modal (`z-index`) tập trung**:
   - Quản lý động qua `window.StudyOSModalStack` + `MutationObserver` trên tất cả modal tĩnh lẫn modal tiêm động (`#modal-exam`, `#modal-exam-cats`, `#modal-gemini-settings`, `#modal-ai-syllabus`, `#modal-error-reasons`, `#modal-pomo-move-to-mastery`, v.v.) để modal mở sau luôn ở đỉnh, tự đóng Mobile drawer khi mở modal, và phím `Esc` chỉ đóng duy nhất modal trên cùng.
4. **Kéo thả `⋮⋮` thay `▲▼` trên cả PC & Mobile**:
   - Dùng **Pointer Events** trên tay cầm `⋮⋮` (`touch-action: none` để không cản cuộn trang trên điện thoại), hỗ trợ cả **đổi thứ tự cùng cấp** và **thả vào mục khác để đổi nhánh/cha** với 3 vùng highlight rõ ràng (mép trên / vùng giữa vào trong / mép dưới), kèm kiểm tra chống vượt 4 cấp, chống thả vào chính nó/con cháu và chống thả vào trong đề thi lá.
5. **Gộp `AI tách mục lục` + `Dán mục lục` thành 1 nút `📥 Nhập mục lục` & 1 Modal 2 Tab**:
   - **Tab 1 (mặc định)**: `📋 Dán mục lục nhanh (Thụt lề)` — nhập nhanh 0đ bằng `Tab` / dấu cách, hỗ trợ chuyển nhanh văn bản sang Tab AI nếu lộn xộn.
   - **Tab 2**: `✨ AI tách từ ảnh / văn bản` — giữ trọn vẹn Gemini API, Copy Prompt 0đ và cây xem trước tương tác.
6. **Chống lỗi gõ VNI `"Đề"` → `"DĐề"` trên Laptop Windows (UniKey/EVKey)**:
   - Tắt `autocomplete`, `autocorrect`, `autocapitalize`, `spellcheck` trên mọi ô nhập text/search + debounce `180ms` toàn bộ listener gây re-render DOM nặng hoặc gọi `saveState()` lúc đang gõ + bảo vệ tuyệt đối không ghi đè `.value` khi ô đang focus.
7. **1 danh sách `Nguyên nhân mất điểm` chung cho tất cả các môn**:
   - Lưu trong `state.errorReasons` (đồng bộ qua `localStorage`, xuất/nhập `.json` và Firestore doc `exams`), thêm nút `⚙ Quản lý` ngay cạnh chip trong `#modal-exam`. Đổi tên sẽ cập nhật đồng bộ cả các đề cũ; Xóa vẫn giữ nguyên dữ liệu lịch sử trên các đề cũ; đồng bộ ngay sang bộ lọc Lịch sử đề và Biểu đồ lỗi sai.
8. **AI Quét ảnh bảng điểm đọc ghi chú lỗi sai & nhận xét tách bạch**:
   - Áp dụng cho cả Gemini Vision API và Copy Prompt 0đ (cả TN THPT & HSG): tách rõ `"mistakes"` → **`Những lỗi sai cần lưu ý (hiển thị trong Chi tiết đề)`** và `"comment"` → **`Nhận xét chung về đề & Ghi chú`**, tự nối thêm nếu ô đã có sẵn chữ và tuyệt đối không bịa khi ảnh không có ghi chú.

---

## Kiến trúc hệ sinh thái & Hợp đồng dữ liệu chung

```mermaid
flowchart TB
  subgraph CORE["Tầng Nền tảng UI & Nhập liệu (Phase 1)"]
    STACK["window.StudyOSModalStack<br/>MutationObserver z-index 500+<br/>Confirm 950 · Popover 960 · Toast 1000"]
    VNI["hardenVietnameseTextInputs &<br/>bindImeSafeInput (180ms debounce)<br/>Chống lỗi UniKey/EVKey DĐề"]
  end

  subgraph TREE["Tầng Cây Chuyên đề & Bộ đề (Phase 2 & 3)"]
    STORE["mastery-store.js<br/>suggestNextExamNameInSet<br/>moveNodeToPosition (reorder + reparent)"]
    UI_TREE["mastery.js (#view-mastery)<br/>+ Thêm đề ở 3 nơi · Gọn Mobile<br/>Kéo thả ⋮⋮ Pointer Events"]
    IMP["automation.js (#modal-ai-syllabus)<br/>Modal 📥 Nhập mục lục 2 Tab<br/>Tab 1 Thụt lề · Tab 2 AI tách"]
  end

  subgraph EXAMS["Tầng Luyện đề, Lỗi sai & AI (Phase 4)"]
    REASONS["state.errorReasons (chung mọi môn)<br/>#modal-error-reasons (Thêm/Đổi tên/Xóa)<br/>Đồng bộ #modal-exam, Lọc, Chart, sync.js"]
    OCR["AI Quét bảng điểm v2<br/>mistakes -> #exam-mistakes<br/>comment -> #exam-comment"]
  end

  CORE --> TREE
  CORE --> EXAMS
  STORE <--> UI_TREE
  IMP --> STORE
  REASONS <--> EXAMS
  OCR --> EXAMS
```

### Hợp đồng kỹ thuật & Schema mở rộng (Tương thích ngược 100%)

#### 1. Hợp đồng phân tầng `z-index` toàn ứng dụng (`Phase 1`)
- Nền app & calendar events: `< 100`
- Mobile Tasks panel overlay (`#pomo-tasks-panel`): `120`
- Pomodoro drawers & panel (`#pomo-settings-drawer`, v.v.): `280–360`
- Mobile sidebar backdrop & drawer: `310` & `320`
- **Dynamic Modal Stack (`window.StudyOSModalStack`)**: mọi `.modal-backdrop:not(.confirm-backdrop)` khi bỏ `.hidden` được gán `z-index` tăng dần từ **`500`** (`500, 502, 504...`) và reset về rỗng khi thêm lại `.hidden`.
- `#modal-confirm`: **`950`**
- Floating popovers gắn vào `body` (`.pt-popover`): **`960`**
- `#toast`: **`1000`**
- `.pomo-confetti-canvas` (`pointer-events: none`): **`1100`**
- `#reminder-banner-stack`: **`1200`**

#### 2. Hợp đồng `masteryRef.createInSet` cho nút `+ Thêm đề` từ Bộ đề (`Phase 2`)
```js
// Khi bấm "+ Thêm đề" tại header/toolbar của một Bộ đề (exam_set):
masteryRef = {
  subjectId: subId,
  setNodeId: setNode.id,
  setName: setNode.name,
  createInSet: true,
  nodeId: '' // Chưa tạo node cho tới khi người dùng bấm "Lưu kết quả"
};
```
- Nếu người dùng bấm **Hủy / Đóng / Esc**: xóa `activeExamMasteryRef`, không tạo node rác trong Cây.
- Nếu người dùng bấm **Lưu kết quả**: `StudyOSMastery.addNode(ref.subjectId, ref.setNodeId, { name, nodeKind: 'exam', examDuration: duration }, { skipSave: true })`, gắn `node.id` vào `examObj.masteryRef.nodeId`, bỏ `createInSet`, lưu `state.exams` và gọi `syncExamToMasteryNode`.

#### 3. Hợp đồng `StudyOSMastery.moveNodeToPosition` (`Phase 3`)
```js
// moveNodeToPosition(subId, nodeId, targetParentId, targetIndex, opts)
// - targetParentId = null hoặc '' -> đặt ở gốc môn học (depth = 1)
// - Trả về: { ok: true, action: 'reorder'|'reparent', node, depth, index }
// - Hoặc lỗi: { ok: false, reason: 'NOT_FOUND'|'TARGET_PARENT_NOT_FOUND'|'CONTAINS_SELF'|'INVALID_TARGET_KIND'|'DEPTH_EXCEEDED' }
```
- Khi di chuyển 1 node `exam` (hoặc nhánh chứa `exam`) sang Bộ đề mới hoặc ra ngoài Bộ đề, tự động cập nhật `ex.masteryRef.setNodeId` trên `state.exams` tương ứng để Lịch sử đề & Biểu đồ luôn nhất quán.

#### 4. Schema `state.errorReasons` (`Phase 4`)
```js
// Trong state (studyos_2027_v1) và Firestore doc `exams` (sync.js):
errorReasons: [
  'Tính nhầm',
  'Đọc sót đề',
  'Hiểu sai đề',
  'Thiếu thời gian',
  'Hổng kiến thức',
  'Bẫy lý thuyết',
  'Mất điểm trình bày'
]
```
- Tương thích ngược: file `.json` cũ hoặc doc cloud cũ chưa có `errorReasons` tự nhận danh sách mặc định 7 mục khi `loadState()` / `applyRemoteExams()`.
- Khi **Đổi tên** 1 nguyên nhân mất điểm trong `#modal-error-reasons`, tự động cập nhật lại chuỗi tên mới trên `ex.reasons` của mọi đề trong `state.exams`. Khi **Xóa**, chỉ gỡ khỏi danh sách chip chọn nhanh `state.errorReasons` và giữ nguyên dữ liệu lịch sử trên các đề cũ.

#### 5. Schema JSON AI Quét bảng điểm v2 (`Phase 4`)
```json
{
  "examName": "",
  "subject": "toan",
  "duration": 90,
  "p1WrongNums": [9, 12],
  "p2CorrectCounts": { "1": 4, "2": 3, "3": 2, "4": 4 },
  "p3WrongNums": [6],
  "partScoresFallback": { "p1": null, "p2": null, "p3": null },
  "mistakes": "Câu 12: quên ĐKXĐ logarit; Phần II câu 2c: nhầm dấu đạo hàm",
  "comment": "Đề phân hóa tốt ở cuối Phần III, cần làm nhanh Phần I trong 20 phút",
  "notes": ""
}
```
- Điền `parsed.mistakes` → `#exam-mistakes` và `parsed.comment` → `#exam-comment` (nối thêm xuống dòng nếu ô đã có sẵn chữ, giữ fallback `parsed.notes` nếu chỉ có trường cũ).

### Quy ước bất biến xuyên suốt 5 Phase
1. **Không đổi khóa dữ liệu gốc**: Giữ nguyên `STORAGE_KEY = 'studyos_2027_v1'` và đúng 5 Firestore documents (`calendar`, `exams`, `pomodoro`, `mastery`, `resources`) với `MAX_DOC_BYTES = 850 KB`.
2. **Bảo mật khóa API**: Tuyệt đối không đưa Gemini API Key hay `studyos_reminders_fired_v1` vào `state`, `.json` export hay Firestore.
3. **Cache-busting & Bảo mật DOM**: Luôn tăng `?v=N` trong [`index.html`](../../index.html) cho mọi file CSS/JS đã sửa ở từng Phase; luôn dùng `escapeHtml`, `normalizeUrl` + `rel="noopener noreferrer"`, `askConfirm`, `showToast`.
4. **An toàn tiếng Việt & Mobile `360px`**: Kiểm tra `node --check`, 0 lỗi Console, 0 thanh cuộn ngang (`scrollWidth <= innerWidth`) trên viewport `360×800`.

---

## Quy trình chuẩn khi chạy 1 Phase ở phiên chat mới

Mỗi lần mở phiên chat mới để thực hiện **Phase N**, AI phải làm đúng 6 bước:
1. Đọc [`AGENTS.md`](../../AGENTS.md) → [`docs/plans/megaplan-ux-polish-workflow.md`](./megaplan-ux-polish-workflow.md) → file `docs/plans/ux-phase-N-*.md` tương ứng.
2. Chỉ triển khai trọn vẹn đúng phạm vi **Phase N** (không làm lan sang Phase N+1).
3. Viết code sạch, tối ưu Desktop & Mobile `360px`, tăng `?v=...` trong [`index.html`](../../index.html) cho mọi CSS/JS vừa sửa.
4. Kiểm thử đầy đủ theo mục `Kế hoạch kiểm thử` của Phase N (`node --check`, Node unit test nếu có, HTTP server cục bộ trên Desktop `1280×800` + Mobile `360×800`, 0 lỗi Console).
5. Cập nhật [`AGENTS.md`](../../AGENTS.md) (nếu có file/quy tắc mới) và đánh dấu `- [x]` cho Phase N trong file này.
6. Tự động thực hiện trọn gói `git add` → `git commit` → `git push origin main`, rồi **in ra nguyên văn khung Prompt của Phase N+1** ở cuối câu trả lời (hoặc tổng kết toàn đợt khi hoàn tất Phase 5).
