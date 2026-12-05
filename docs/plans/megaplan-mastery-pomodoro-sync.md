# Megaplan: Cây Chuyên đề 4 tầng & Đồng bộ 2 chiều với Pomodoro Tasks (4 Phases)

Tài liệu tổng hợp kế hoạch nâng cấp **StudyOS 2027** (`baobaby0612-bot/studyos-2027`) để biến **Bản đồ làm chủ chuyên đề** thành cây phân cấp sâu linh hoạt (tới 4 tầng) và đồng bộ 2 chiều hoàn toàn với bảng **Tasks** bên **Focus & Thi thử (Pomodoro Timer)**.

---

## Trạng thái

- [x] **Phase 1**: Engine lõi Cây 4 tầng & Quy tắc đồng bộ 2 chiều (`mastery-store.js`) → [sync-phase-1-mastery-store.md](./sync-phase-1-mastery-store.md)
- [x] **Phase 2**: Nâng cấp Tab Chuyên đề 4 tầng, Giờ Focus & Liên kết Luyện đề → [sync-phase-2-mastery-tree-ui.md](./sync-phase-2-mastery-tree-ui.md)
- [x] **Phase 3**: Đồng bộ hoàn toàn 2 chiều bảng Tasks bên Pomodoro Timer → [sync-phase-3-pomodoro-sync.md](./sync-phase-3-pomodoro-sync.md)
- [x] **Phase 4**: Nhập nhanh cây 4 tầng (`📋 Dán mục lục thụt lề` + `✨ AI Tách mục lục 4 tầng`) → [sync-phase-4-multilevel-import-ai.md](./sync-phase-4-multilevel-import-ai.md)

---

## Các quyết định thiết kế đã chốt cùng chủ dự án

1. **Cấu trúc phân cấp linh hoạt tối đa 4 cấp trong mỗi Môn (`MAX_DEPTH = 4`)**:
   - Ví dụ: `Môn học (Toán TN)` → **Cấp 1** (`Cuốn sách / Khóa học / Chuyên đề lớn`) → **Cấp 2** (`Chương / Phần`) → **Cấp 3** (`Dạng toán / Bài giảng`) → **Cấp 4** (`Bài tập nhỏ / Mục con`).
   - Chuyên đề đơn giản vẫn dùng gọn 1–2 cấp như hiện tại.
   - **Tương thích ngược 100%**: giữ nguyên khóa `state.mastery` và giữ nguyên tên mảng con `subtopics` ở mọi tầng.
2. **Đồng bộ 2 chiều hoàn toàn (Single Source of Truth)**:
   - `state.mastery` là nguồn dữ liệu chung cho cả tab **Chuyên đề** lẫn bảng **Tasks** bên **Focus & Thi thử** (thêm/sửa/xóa/tick trạng thái/cộng giờ bên nào cũng tự cập nhật tức thì bên kia qua sự kiện `studyos:mastery-changed`).
   - Giữ 1 nhóm riêng **`⚡ Việc nhanh`** bên Pomodoro (lưu ở `state.pomodoro.tasks`) để bảo toàn 100% task cũ, giờ học cũ và việc kéo từ Lịch tuần (`calTaskId`), kèm nút tùy chọn **`↗ Chuyển vào Chuyên đề`** giữ nguyên toàn bộ số giây đã học.
3. **Quy tắc liên kết Trạng thái Pomodoro (`status`) ↔ Mức độ hiểu bài (`level`)**:
   - Mỗi mục lá lưu song song cả `status` (`backlog | todo | in_progress | done | canceled`) và `level` (`0 Chưa ôn | 1 Còn yếu | 2 Tạm ổn | 3 Vững`).
   - **Khi tick `Done` bên Pomodoro** trên 1 mục lá đang `Chưa ôn (0)` → tự nâng lên **`Tạm ổn (2)`**; nếu đang **`Còn yếu (1)`** → **giữ nguyên `Còn yếu`** để không ghi đè mất cảnh báo ôn tập.
   - **Khi bấm `▶ Focus`** vào mục đang `todo` hoặc `backlog` → tự động chuyển sang **`in_progress`**.
   - **Tự động rollup từ con lên cha**: khi tất cả mục con hoạt động (không tính `canceled`) đều `done` → mục cha tự chuyển **`done`**; khi có mục con đang `in_progress` hoặc `done` dở → cha tự **`in_progress`**.
   - **Khi đổi `level` bên Chuyên đề**: `Vững (3)` → tự đồng bộ `status = 'done'`; `Còn yếu (1)` / `Tạm ổn (2)` khi đang `todo`/`backlog` → nâng lên `in_progress`; `Chưa ôn (0)` khi đang `done` → trả về `todo`.
4. **Trải nghiệm bảng Tasks bên Pomodoro (~360px) & Tab Chuyên đề**:
   - **Pomodoro Tasks**: đầu panel có thanh chọn **Môn học** + **`⚡ Việc nhanh`**; thanh tiến độ `done/total` tính theo **Môn/Nhóm đang chọn**; bên dưới là **cây Accordion xổ gọn tối đa 4 cấp** có nút **`▶`** Focus 1 chạm ngay trên dòng; bấm vào tên mục mở trang **Chi tiết** có thanh **Breadcrumb** (`Toán TN › Sách A › Chương 1 › Bài 1`) nhảy ngược mọi cấp.
   - **Tab Chuyên đề**: hiển thị **tổng thời gian đã Focus** (`⏱ ...`, cộng dồn từ cấp 4 → 3 → 2 → 1 → Môn) và nút **`▶ Focus`** 1 chạm ngay trên từng mục.
5. **Nhập nhanh cây 4 tầng (Phase 4)**:
   - Nâng cấp cả **`📋 Dán nhiều dòng`** (hiểu thụt lề Tab / khoảng trắng ở cấp Môn lẫn từng nhánh) lẫn **`✨ AI Tách mục lục`** (tách mục lục sách tối đa 4 tầng cho cả Gemini API và Copy Prompt 0đ).

---

## Kiến trúc hệ sinh thái & Hợp đồng dữ liệu chung

```mermaid
flowchart TB
  subgraph DATA["Single Source of Truth (localStorage + Firestore)"]
    MAS_DATA["state.mastery (doc: mastery)<br/>Môn → Cấp 1 → Cấp 2 → Cấp 3 → Cấp 4<br/>(subtopics đệ quy, level, status, directSeconds, priority, dueDate, note, link)"]
    POMO_DATA["state.pomodoro (doc: pomodoro)<br/>activeFocus (mastery | quick), dailyLogs, streak, challenges<br/>tasks[] (Nhóm Việc nhanh + Lịch tuần calTaskId)"]
  end

  STORE["mastery-store.js (window.StudyOSMastery)<br/>Đệ quy 4 cấp · Rollup % / level / status / seconds<br/>Quy tắc Done & Focus · Event studyos:mastery-changed"]

  subgraph UI["Các Module Giao diện & Tự động hóa"]
    TAB_MAS["mastery.js (Tab Chuyên đề)<br/>Cây 4 tầng · Giờ Focus · Nút ▶ Focus ngay<br/>Chip Đề thi · ⚠ Sai N đề · ⚡ Xếp lịch yếu"]
    TAB_POMO["pomodoro.js (Focus & Thi thử)<br/>Chọn Môn / Việc nhanh · Accordion 4 cấp<br/>Breadcrumb Detail · Cộng giây trực tiếp vào node"]
    AUTO["automation.js (Nhập nhanh 4 tầng)<br/>📋 Dán thụt lề · ✨ AI Tách mục lục 4 tầng"]
  end

  MAS_DATA <--> STORE
  POMO_DATA <--> TAB_POMO
  STORE <--> TAB_MAS
  STORE <--> TAB_POMO
  STORE <--> AUTO
  TAB_MAS -- "startFocusForMasteryNode(subId, nodeId)" --> TAB_POMO
```

### Thứ tự nạp `<script>` cuối `studyos-2027/index.html` (bắt buộc từ Phase 1)
```html
<script src="app.js?v=..."></script>
<script src="mastery-store.js?v=..."></script>
<script src="resources.js?v=..."></script>
<script src="automation.js?v=..."></script>
<script src="pomodoro.js?v=..."></script>
<script src="music.js?v=..."></script>
<script src="mastery.js?v=..."></script>
<script type="module" src="sync.js?v=..."></script>
```
> Đặt `mastery-store.js` ngay sau `app.js` và **trước** `automation.js`, `pomodoro.js`, `mastery.js` giúp loại bỏ hoàn toàn phụ thuộc vòng.

### Schema đệ quy 4 tầng trên `state.mastery`
```js
// state.mastery[subIdx] = { id, name, color, topics: MasteryNode[] }
// Mỗi MasteryNode ở cấp 1..4:
{
  id: 'tp_...' | 'st_...' | 'nd_...',
  name: 'Tên sách / chương / dạng / bài tập',
  level: 0,               // 0=Chưa ôn, 1=Còn yếu, 2=Tạm ổn, 3=Vững (giá trị tại node lá)
  status: 'todo',         // 'backlog'|'todo'|'in_progress'|'done'|'canceled' (giá trị tại node lá)
  priority: 'none',       // 'none'|'low'|'medium'|'high'
  dueDate: '',            // 'YYYY-MM-DD'
  note: '',               // ghi chú dùng chung giữa tab Chuyên đề & Pomodoro
  link: '',               // URL bài giảng / tài liệu
  directSeconds: 0,       // giây Focus trực tiếp vào node này (tổng = directSeconds + sum(children.totalSeconds))
  subtopics: []           // mảng con cùng kiểu (tối đa cấp 4: depth 1 → 2 → 3 → 4)
  // Giữ nguyên các field tùy chọn cũ như hsgTopicId nếu có
}
```

### Schema `state.pomodoro.activeFocus` (tương thích ngược 100%)
```js
// 1. Focus vào 1 mục trong cây Chuyên đề (mới):
{ source: 'mastery', subjectId: 'toan', nodeId: 'nd_...' }

// 2. Focus vào task trong nhóm ⚡ Việc nhanh / Lịch tuần (cũ — giữ nguyên):
{ source: 'quick', taskId: 'pt_...', subtaskId: 'ps_...' | null }
// (Dữ liệu cũ không có thuộc tính `source` mặc định được hiểu là 'quick')
```

### Quy ước bất biến xuyên suốt 4 Phase
1. **Không làm mất dữ liệu cũ / Không vượt giới hạn Firestore**:
   - Giữ nguyên `STORAGE_KEY = 'studyos_2027_v1'`, giữ nguyên `state.pomodoro.tasks` cho nhóm `⚡ Việc nhanh`, giữ nguyên `hsgTopicId` của Phase 5 trước đó.
   - Mảng object lồng tối đa 4 cấp hợp lệ hoàn toàn trên Firestore (không dùng array-of-arrays); vẫn giữ tổng document `mastery` dưới `MAX_DOC_BYTES = 850 KB`.
   - Khi xóa một node trong cây Chuyên đề (`deleteNode`), luôn kiểm tra và dọn `state.pomodoro.activeFocus` nếu đang trỏ tới node đó hoặc bất kỳ hậu duệ nào của nó.
2. **Custom Events liên module**:
   - `studyos:mastery-changed` (`detail: { source, subjectId, nodeId, action }`): phát mỗi khi `window.StudyOSMastery` thay đổi dữ liệu hoặc cộng giờ. Listener trên UI phải tránh phá vỡ ô input đang gõ hoặc re-render toàn DOM khi tab đó đang ẩn.
   - `studyos:synced`: phát sau khi đồng bộ Firestore hoặc khôi phục `.json`. Cả `mastery-store.js`, `mastery.js`, `pomodoro.js` phải đảm bảo chuẩn hóa lại dữ liệu ngay sau khi `studyos:synced` xảy ra.
3. **Tiếng Việt (IME), Dialog & Mobile `360px+`**:
   - Mọi ô tìm kiếm gõ trực tiếp phải kiểm tra `if (!e.isComposing)` và bắt `compositionend`.
   - Luôn dùng `askConfirm(...)` và `showToast(...)`.
   - Kiểm tra 0 tràn ngang trên viewport `360x800`.
   - Mọi link ngoài qua `normalizeUrl(...)` + `rel="noopener noreferrer"`; mọi chuỗi text vào HTML qua `escapeHtml(...)`.
   - Mỗi khi sửa JS/CSS phải tăng `?v=N` trong `index.html`.

---

## Quy trình chuẩn khi chạy 1 Phase ở phiên chat mới

Mỗi lần mở phiên chat mới để thực hiện **Phase N**, AI phải làm đúng 6 bước:
1. Đọc [`AGENTS.md`](../../AGENTS.md) → [`docs/plans/megaplan-mastery-pomodoro-sync.md`](./megaplan-mastery-pomodoro-sync.md) → file `docs/plans/sync-phase-N-*.md` tương ứng.
2. Chỉ triển khai đúng phạm vi **Phase N** (không làm lan sang Phase N+1).
3. Viết code sạch, tối ưu Desktop & Mobile `360px`, tăng `?v=...` trong `index.html` cho mọi CSS/JS vừa sửa.
4. Kiểm thử đầy đủ: chạy `node --check` cho mọi file JS đã tạo/sửa, chạy Node unit test (nếu Phase có yêu cầu), chạy HTTP server cục bộ kiểm tra toàn bộ luồng test của Phase N trên Desktop + `360px`, đảm bảo 0 lỗi Console.
5. Cập nhật `AGENTS.md` (`## Bản đồ mã nguồn` / `## Stack & Kiến trúc` nếu có file/thay đổi mới) và đánh dấu `- [x]` cho Phase N trong file này.
6. Tự động thực hiện trọn gói `git add` → `git commit` → `git push origin main`, rồi **in ra nguyên văn khung Prompt của Phase N+1** ở cuối câu trả lời để chủ dự án copy sang phiên mới.
