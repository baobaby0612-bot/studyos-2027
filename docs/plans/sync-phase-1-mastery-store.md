# Phase 1: Engine lõi Cây 4 tầng & Quy tắc đồng bộ 2 chiều (`mastery-store.js`)

- **Phạm vi**: Tạo module lõi [`mastery-store.js`](../../mastery-store.js) (`window.StudyOSMastery`) quản lý toàn bộ cấu trúc cây đệ quy 4 cấp trên `state.mastery`, quy tắc rollup tự động (tiến độ %, mức độ làm chủ, trạng thái Pomodoro, tổng giờ Focus), quy tắc liên kết `status ↔ level` và dọn dẹp liên kết khi xóa; nối vào [`index.html`](../../index.html), [`mastery.js`](../../mastery.js) và [`sync.js`](../../sync.js).
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Không (Phase khởi đầu).

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 1 của lộ trình Cây Chuyên đề 4 tầng & Đồng bộ Pomodoro theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-mastery-pomodoro-sync.md và docs/plans/sync-phase-1-mastery-store.md.
2. Triển khai trọn vẹn Phase 1 (tạo mastery-store.js, gắn vào index.html đúng thứ tự, nối ensureState trong mastery.js & sync.js, tăng ?v=... trong index.html).
3. Kiểm thử đầy đủ: chạy node --check cho mọi file JS đã tạo/sửa, chạy Node unit test xác minh cây 4 tầng, rollup %, derivedLevel, derivedStatus, quy tắc Done/Focus, cộng dồn giây và kiểm tra HTTP server cục bộ 0 lỗi Console.
4. Cập nhật AGENTS.md và đánh dấu [x] Phase 1 trong docs/plans/megaplan-mastery-pomodoro-sync.md.
5. Tự động git commit và git push origin main, sau đó in lại nguyên văn Prompt mở phiên cho Phase 2 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. `window.StudyOSMastery` có mặt toàn cục trước `automation.js`, `pomodoro.js` và `mastery.js`.
2. Chuẩn hóa & migration an toàn dữ liệu cũ (`ensureState()`): mọi node cũ (kể cả vừa đồng bộ từ Firestore hay import JSON) tự có đủ `{ id, name, level, status, priority, dueDate, note, link, directSeconds, subtopics }` mà **không làm mất** bất kỳ `id`, `name`, `level`, `note`, `link`, `hsgTopicId` hay dữ liệu nào trước đó.
3. Toàn bộ hàm duyệt cây (`findNode`, `getNodePath`, `walkSubject`, `getAllLeaves`), tính rollup 4 tầng (`getNodeMetrics`, `getSubjectMetrics`) và đột biến cây (`addNode`, `updateNode`, `deleteNode`, `moveNodeOrder`, `reparentNode`, `setNodeStatus`, `setNodeLevel`, `setSubtreeLevel`, `markNodeFocused`, `creditSeconds`) hoạt động chuẩn xác theo đúng hợp đồng quy tắc và phát sự kiện `studyos:mastery-changed`.
4. Tab Chuyên đề, Pomodoro, Lịch tuần và đồng bộ Firestore vẫn chạy trơn tru như trước (không lỗi Console, tương thích 100% với UI 2 tầng hiện tại của `mastery.js` trong khi chờ Phase 2 & 3).

---

## Đặc tả kỹ thuật `mastery-store.js` (`window.StudyOSMastery`)

### 1. Hằng số chuẩn
```js
const MAX_DEPTH = 4;
const SUBJECT_COLORS = ['#8ab4f8', '#fdd663', '#81c995', '#f28b82', '#c58af9', '#4dd0e1', '#ffab91', '#f48fb1'];
const MASTERY_LEVELS = [
  { val: 0, key: 'none',   label: 'Chưa ôn', weight: 0 },
  { val: 1, key: 'weak',   label: 'Còn yếu', weight: 0.2 },
  { val: 2, key: 'ok',     label: 'Tạm ổn',  weight: 0.6 },
  { val: 3, key: 'strong', label: 'Vững',    weight: 1.0 }
];
const TASK_STATUSES = [
  { key: 'backlog',     label: 'Backlog' },
  { key: 'todo',        label: 'Todo' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'done',        label: 'Done' },
  { key: 'canceled',    label: 'Canceled' }
];
const VALID_STATUS_SET = new Set(TASK_STATUSES.map(s => s.key));
const VALID_PRIORITY_SET = new Set(['none', 'low', 'medium', 'high']);
const DEPTH_LABELS = ['Chuyên đề / Sách', 'Chương / Phần', 'Dạng / Bài học', 'Mục nhỏ'];
```

### 2. Migration & Chuẩn hóa (`ensureState`)
- Nếu `typeof state === 'undefined' || !state`, thoát an toàn.
- Nếu `!Array.isArray(state.mastery) || !state.mastery.length`, khởi tạo `getDefaultMasteryData()` (giống bộ 4 môn mặc định hiện tại trong `mastery.js`: `toan`, `ly`, `hoa`, `hsg`, bổ sung sẵn các field mới).
- Chuẩn hóa đệ quy từng node theo hàm `normalizeNode(node, depth)`:
  - `id`: giữ nguyên hoặc sinh `'tp_' + safeUid()` (depth 1) / `'st_' + safeUid()` (depth > 1).
  - `name`: string (trimmed fallback `''`).
  - `level`: clamp số nguyên `0..3`.
  - `status`: nếu hợp lệ trong `VALID_STATUS_SET` thì giữ nguyên; **nếu thiếu (dữ liệu cũ lần đầu migrate)** thì suy diễn 1 lần từ `level`:
    - `level === 3` → `'done'`
    - `level === 1 || level === 2` → `'in_progress'`
    - ngược lại → `'todo'`
  - `priority`: giữ nếu thuộc `VALID_PRIORITY_SET`, ngược lại `'none'`.
  - `dueDate`: string (mặc định `''`).
  - `note`: string (mặc định `''`).
  - `link`: string (mặc định `''`).
  - `directSeconds`: `Math.max(0, Number(node.directSeconds) || 0)`.
  - `subtopics`: nếu `depth >= MAX_DEPTH` thì ép `[]` (hoặc bảo toàn an toàn ở depth 4 không tạo sâu thêm), ngược lại chuẩn hóa đệ quy từng phần tử ở `depth + 1`.
  - **Không xóa** các thuộc tính bổ sung hợp lệ như `hsgTopicId`.

### 3. Hàm truy vấn & tính Rollup đệ quy

- **`findNode(nodeId, subIdHint)`**:
  - Tìm node theo `id` trong `state.mastery` (ưu tiên `subIdHint` nếu truyền vào).
  - Trả về `{ subject, node, parent, siblings, index, depth, path }` (với `path` là mảng `[nodeDepth1, ..., node]`, `parent = null` nếu `depth === 1`), hoặc `null` nếu không tìm thấy.
- **`getNodePath(nodeId, subIdHint)`**:
  - Trả về `{ subject, ancestors, node, depth, labels }` để hiển thị Breadcrumb (`Toán TN › Sách A › Chương 1 › Bài 1`).
- **`getSubtreeHeight(node)`**:
  - Node không có con → `1`; có con → `1 + max(getSubtreeHeight(child))`. Dùng để kiểm tra hợp lệ khi kéo/di chuyển nhánh (`targetDepth + subtreeHeight <= MAX_DEPTH`).
- **`walkSubject(sub, visitor)`** / **`walkNode(node, depth, parent, visitor)`**:
  - Duyệt pre-order qua mọi node ở mọi cấp `1..4`.
- **`getAllLeaves(subOrNodes)`**:
  - Trả về tất cả các node lá (node có `subtopics.length === 0`) kèm `{ subject, node, depth, pathNames }`.
- **`getNodeMetrics(node, depth = 1)`** (hợp đồng tính toán trung tâm):
  - **Nếu là lá** (`!Array.isArray(node.subtopics) || node.subtopics.length === 0`):
    - `lvl = clamp(0..3, node.level)`, `st = normalizeStatus(node.status)`.
    - `w = MASTERY_LEVELS[lvl].weight`.
    - Trả về:
      ```js
      {
        hasChildren: false,
        depth,
        leafCount: 1,
        activeLeafCount: st === 'canceled' ? 0 : 1,
        doneLeafCount: st === 'done' ? 1 : 0,
        strongLeafCount: lvl === 3 ? 1 : 0,
        weakLeafCount: lvl === 1 ? 1 : 0,
        untouchedLeafCount: lvl === 0 ? 1 : 0,
        leafWeightSum: w,
        weight: w,
        pct: Math.round(w * 100),
        derivedLevel: lvl,
        derivedStatus: st,
        directSeconds: Math.max(0, Number(node.directSeconds) || 0),
        childrenSeconds: 0,
        totalSeconds: Math.max(0, Number(node.directSeconds) || 0)
      }
      ```
  - **Nếu có con** (`children.length > 0`):
    - Cộng dồn từ `getNodeMetrics(child, depth + 1)`:
      - `leafCount = sum(c.leafCount)`
      - `activeLeafCount = sum(c.activeLeafCount)`
      - `doneLeafCount = sum(c.doneLeafCount)`
      - `strongLeafCount = sum(c.strongLeafCount)`
      - `weakLeafCount = sum(c.weakLeafCount)`
      - `untouchedLeafCount = sum(c.untouchedLeafCount)`
      - `leafWeightSum = sum(c.leafWeightSum)`
      - `weight = leafCount > 0 ? leafWeightSum / leafCount : 0`
      - `pct = Math.round(weight * 100)`
      - `derivedLevel`:
        - `untouchedLeafCount === leafCount` → `0` (`Chưa ôn`)
        - `else if (weakLeafCount > 0 || pct < 45)` → `1` (`Còn yếu`)
        - `else if (pct >= 85 && weakLeafCount === 0 && untouchedLeafCount === 0)` → `3` (`Vững`)
        - `else` → `2` (`Tạm ổn`)
      - `derivedStatus`:
        - Lấy danh sách trạng thái con (`childStatuses = childMetrics.map(c => c.derivedStatus)`).
        - `activeStatuses = childStatuses.filter(s => s !== 'canceled')`.
        - Nếu `activeStatuses.length === 0` (toàn bộ con bị canceled) → `'canceled'`.
        - Nếu `activeStatuses.every(s => s === 'done')` → `'done'`.
        - Nếu `activeStatuses.some(s => s === 'in_progress' || s === 'done')` → `'in_progress'`.
        - Nếu `activeStatuses.some(s => s === 'todo')` → `'todo'`.
        - Ngược lại → `'backlog'`.
      - `childrenSeconds = sum(c.totalSeconds)`
      - `directSeconds = Math.max(0, Number(node.directSeconds) || 0)`
      - `totalSeconds = directSeconds + childrenSeconds`
- **`getSubjectMetrics(sub)`**:
  - Tổng hợp từ `sub.topics`: trả về `{ topicCount, strongTopicCount, weakTopicCount, leafCount, activeLeafCount, doneLeafCount, weakLeafCount, pct, totalSeconds }`.

### 4. Hàm đột biến & Quy tắc đồng bộ 2 chiều
Mọi hàm đột biến nhận tùy chọn cuối `opts = { silent: false, source: 'store' }` — mặc định gọi `saveState()` và `notifyChanged(opts)`:
- **`addNode(subId, parentId, data, opts)`**:
  - Nếu `parentId` là null/rỗng → thêm vào `sub.topics` (`depth = 1`).
  - Nếu có `parentId` → tìm node cha, kiểm tra `parentDepth < MAX_DEPTH` (nếu đang ở cấp 4 thì trả về `{ ok: false, reason: 'MAX_DEPTH' }`), thêm vào `parent.subtopics`.
- **`updateNode(subId, nodeId, patch, opts)`**:
  - Cập nhật các trường hợp lệ (`name`, `note`, `link`, `priority`, `dueDate`). Nếu có thay đổi `status` hoặc `level` thì đi qua `applyStatusRules` / `applyLevelRules`.
- **`deleteNode(subId, nodeId, opts)`**:
  - Thu thập toàn bộ `id` của node và tất cả con cháu (`collectSubtreeIds(node)`).
  - Xóa node khỏi mảng chứa nó.
  - **Dọn `activeFocus`**: nếu `state.pomodoro?.activeFocus?.source === 'mastery'` và `deletedIds.has(state.pomodoro.activeFocus.nodeId)` → gán `state.pomodoro.activeFocus = null`.
- **`moveNodeOrder(subId, nodeId, dir, opts)`**: hoán đổi vị trí `idx` với `idx + dir` trong cùng mảng `siblings`.
- **`reparentNode(fromSubId, nodeId, toSubId, toParentId, opts)`**:
  - Chặn chuyển vào chính nó hoặc bất kỳ hậu duệ nào của nó (`CONTAINS_SELF`).
  - Tính `targetDepth = toParentId ? (targetParentDepth + 1) : 1` và `subtreeHeight = getSubtreeHeight(node)`.
  - Nếu `targetDepth + subtreeHeight - 1 > MAX_DEPTH` → từ chối với `{ ok: false, reason: 'DEPTH_EXCEEDED' }`.
  - Thực hiện `splice` từ nguồn và `push` sang đích.
- **`setNodeStatus(subId, nodeId, newStatus, opts)`**:
  - Hàm nội bộ `applyStatusToLeaf(leaf, st)`:
    - `leaf.status = st`
    - **Quy tắc chốt**: nếu `st === 'done'` và `Number(leaf.level || 0) === 0` (`Chưa ôn`) → tự nâng `leaf.level = 2` (`Tạm ổn`). Nếu đang `1` (`Còn yếu`) → **giữ nguyên `1`**.
  - Nếu `node` là lá → gọi `applyStatusToLeaf(node, newStatus)`.
  - Nếu `node` có con → áp dụng đệ quy `applyStatusToLeaf` lên toàn bộ các lá bên dưới (để cha tự rollup chuẩn xác).
- **`setNodeLevel(subId, nodeId, newLevel, opts)`**:
  - Áp dụng trên node lá:
    - `leaf.level = clamp(0..3, newLevel)`
    - Nếu `leaf.level === 3` (`Vững`) → `leaf.status = 'done'`.
    - Nếu `leaf.level === 1 || leaf.level === 2` (`Còn yếu` / `Tạm ổn`) và `leaf.status === 'todo' || leaf.status === 'backlog'` → nâng `leaf.status = 'in_progress'`.
    - Nếu `leaf.level === 0` (`Chưa ôn`) và `leaf.status === 'done'` → trả về `leaf.status = 'todo'`.
- **`setSubtreeLevel(subId, nodeId, newLevel, opts)`**: áp dụng `setNodeLevel` lên tất cả lá trong nhánh.
- **`markNodeFocused(subId, nodeId, opts)`**:
  - Nếu mục là lá và `status === 'todo' || status === 'backlog'` → chuyển sang `'in_progress'`.
  - Nếu mục là cha (có con) và tất cả con đang `todo`/`backlog` → giữ nguyên (hoặc khi người dùng Focus trực tiếp vào cha, tăng `directSeconds` cho cha).
- **`creditSeconds(subId, nodeId, secToAdd, opts)`**:
  - Tìm node bằng `findNode(nodeId, subId)`, cộng `secToAdd` vào `node.directSeconds`.
  - Phát `notifyChanged({ ...opts, kind: 'seconds', subjectId: found.subject.id, nodeId })` (không gọi lại `saveState()` thừa nếu caller đã tự lưu, hỗ trợ `{ skipSave: true }` để `pomodoro.js` không ghi `localStorage` 2 lần mỗi 10s).

---

## Chi tiết thay đổi từng file

### 1. `[NEW] mastery-store.js`
- Viết toàn bộ IIFE gắn lên `window.StudyOSMastery` với đầy đủ các API trên, hỗ trợ tốt môi trường trình duyệt lẫn test trong Node (`typeof window !== 'undefined'`).
- Lắng nghe `window.addEventListener('studyos:synced', () => ensureState())` để dữ liệu sau sync/import luôn được chuẩn hóa ngay.

### 2. `[MODIFY] index.html`
- Chèn `<script src="mastery-store.js?v=1"></script>` ngay sau `<script src="app.js?v=..."></script>` và **trước** `resources.js`.
- Tăng `?v=...` cho `mastery.js` và `sync.js`.

### 3. `[MODIFY] mastery.js`
- Cập nhật `ensureMasteryState()` để ủy quyền cho `window.StudyOSMastery.ensureState()` (vẫn giữ cập nhật `activeMasterySubId` nếu môn hiện tại không còn tồn tại).
- Cập nhật `getTopicMetrics(topic)` gọi `window.StudyOSMastery.getNodeMetrics(topic)` (trả về đủ các trường `hasSubs` tương thích ngược để không vỡ code render 2 tầng hiện tại của `mastery.js` trước Phase 2).

### 4. `[MODIFY] sync.js`
- Trong `applyRemoteMastery(data)`: sau khi gán `state.mastery = data.mastery`, gọi `if (window.StudyOSMastery) window.StudyOSMastery.ensureState();` để dữ liệu nhận từ cloud luôn hợp chuẩn 4 tầng ngay lập tức.
- Trong `buildMasteryPayload()`: kiểm tra dung lượng `new Blob([JSON.stringify(payload)]).size`; nếu gần/vượt `MAX_DOC_BYTES` thì ghi `console.warn` rõ ràng (và thông báo toast cảnh báo nhẹ nếu vượt).

---

## Cạm bẫy & Edge cases cần tránh

1. **Dữ liệu cũ chưa có trường `status` và `directSeconds`**: phải đảm bảo chạy `ensureState()` 1 lần ở startup, sau `applyRemoteMastery` và sau `studyos:synced` mà không làm đổi `level` cũ (VD bài cũ đang `level = 1` phải giữ `level = 1` và chỉ gán `status = 'in_progress'`).
2. **Tránh vòng lặp vô hạn event `studyos:mastery-changed`**: dùng `opts.source` (`'mastery-ui'`, `'pomo-ui'`, `'timer'`, `'ai-import'`) để các listener biết nguồn phát sinh.
3. **Node đã có `directSeconds > 0` sau này thêm con**: công thức `totalSeconds = directSeconds + childrenSeconds` bảo toàn trọn vẹn 100% thời gian đã học trên cha trước khi chia nhỏ tiếp.
4. **`reparentNode` làm vượt 4 tầng**: nếu nhánh đang có chiều cao 2 (cha + con) mà định chuyển vào làm con của node cấp 3 → tổng chiều sâu thành 5 → bắt buộc chặn và trả lỗi rõ ràng.

---

## Kế hoạch kiểm thử (Verification)

1. **Kiểm tra cú pháp JS**:
   ```bash
   node --check mastery-store.js && node --check mastery.js && node --check sync.js
   ```
2. **Unit test Node cho toàn bộ logic `mastery-store.js`**:
   - Chạy script Node nạp `mastery-store.js` trong ngữ cảnh `vm` giả lập `state`, `saveState`, `uid`, `window`:
     - Test migration dữ liệu cũ (thiếu `status`, thiếu `directSeconds`, thiếu `subtopics`).
     - Test tạo cây 4 cấp (Sách → Chương → Dạng → Bài tập), chặn cấp 5 (`MAX_DEPTH`).
     - Test cộng dồn `directSeconds` ở cấp 4 → kiểm tra `totalSeconds` ở cấp 3, 2, 1 và `getSubjectMetrics` khớp tuyệt đối.
     - Test quy tắc `setNodeStatus(..., 'done')`: lá `Chưa ôn (0)` → lên `Tạm ổn (2)`; lá `Còn yếu (1)` → vẫn là `1`; tất cả con `done` → cha `derivedStatus === 'done'`.
     - Test quy tắc `markNodeFocused`: `todo` / `backlog` → `in_progress`.
     - Test `reparentNode` chặn chuyển vào chính mình / hậu duệ và chặn vượt độ sâu 4.
     - Test `deleteNode` tự xóa `activeFocus` nếu đang focus nút bị xóa.
3. **Kiểm thử trình duyệt (HTTP server cục bộ `python3 -m http.server`)**:
   - Mở cả tab **Chuyên đề** và tab **Focus & Thi thử**, kiểm tra 0 lỗi Console, dữ liệu mẫu cũ hiển thị nguyên vẹn, reload F5 bình thường.
