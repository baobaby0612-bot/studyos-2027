# Megaplan: Hợp nhất Bộ đề luyện thi & Sách lai vào Bản đồ Chuyên đề (5 Phases)

Tài liệu tổng hợp kế hoạch nâng cấp **StudyOS 2027** (`baobaby0612-bot/studyos-2027`) để hợp nhất việc quản lý **Bộ đề / Sách luyện đề lớn** (như *Thực chiến luyện đề hóa — 40 đề*, *Bộ 18 đề cuối kì*) và **Sách lai** vừa có chuyên đề vừa có đề (như *Sách tư duy giải đề toán*) ngay trong cây **Bản đồ làm chủ chuyên đề 4 tầng**, đồng bộ 2 chiều **100%** với **Bảng luyện đề**, **Sổ tay lỗi sai**, **Biểu đồ phong độ** và **Focus & Thi thử**.

---

## Trạng thái

- [x] **Phase 1**: Engine lõi Bộ đề, Nhận diện thông minh & Đồng bộ 2 chiều ([`mastery-store.js`](../../mastery-store.js), [`app.js`](../../app.js)) → [exam-phase-1-store-sync.md](./exam-phase-1-store-sync.md)
- [x] **Phase 2**: Giao diện Chuyên đề + Bộ đề, Lưới nhanh `01..40` & Chuyển đổi 1 chạm ([`mastery.js`](../../mastery.js), [`mastery.css`](../../mastery.css), [`mobile.css`](../../mobile.css)) → [exam-phase-2-mastery-ui-grid.md](./exam-phase-2-mastery-ui-grid.md)
- [x] **Phase 3**: Nút `⏱ Thi thật` 1 chạm & Đồng bộ bảng Tasks bên Focus & Thi thử ([`pomodoro.js`](../../pomodoro.js), [`pomodoro.css`](../../pomodoro.css), [`mastery.js`](../../mastery.js)) → [exam-phase-3-pomodoro-exam-bridge.md](./exam-phase-3-pomodoro-exam-bridge.md)
- [x] **Phase 4**: Nhập nhanh nhiều tầng & AI Tách mục lục nhận diện Sách lai ([`mastery-store.js`](../../mastery-store.js), [`mastery.js`](../../mastery.js), [`automation.js`](../../automation.js), CSS) → [exam-phase-4-import-ai-hybrid.md](./exam-phase-4-import-ai-hybrid.md)
- [x] **Phase 5**: Kiểm tra tổng toàn diện toàn bộ tính năng, rà soát hồi quy & sửa lỗi phát sinh (Desktop + Mobile `360px` + JSON/Firestore) → [exam-phase-5-full-qa-bugfix.md](./exam-phase-5-full-qa-bugfix.md)

---

## Các quyết định thiết kế đã chốt cùng chủ dự án

1. **Giữ Bảng luyện đề gọn gàng — đề chưa làm nằm bên Chuyên đề**:
   - Các đề **chưa làm** trong Bộ đề chỉ quản lý gọn trong **Tab Chuyên đề** (và cây Tasks bên Pomodoro).
   - Một đề chỉ tự động xuất hiện bên **Bảng luyện đề / KPI / Biểu đồ** khi đã bắt đầu làm, lưu ở trạng thái **Chờ chấm**, hoặc đã có điểm.
   - **Bảng luyện đề** và các tab liên quan vẫn giữ nguyên toàn bộ chức năng cho **đề Sở / đề trường / đề lẻ**.
2. **Tự động phân loại `Loại đề` (`examCategory`) theo từng Bộ đề / Cuốn sách**:
   - Tự động tạo 1 **Loại đề riêng** theo tên Bộ đề / Cuốn sách (hỗ trợ cả Bộ đề **cấp 1** như *Thực chiến luyện đề hóa* lẫn nhánh Bộ đề **cấp 2** như *Bộ 18 đề cuối kì* nằm trong 1 khóa học).
   - Trước khi tạo mới luôn so khớp tên chuẩn hóa (`normOutlineName`) để không tạo trùng; người dùng vẫn có thể đổi hoặc gộp Loại đề tùy ý.
3. **Liên kết Điểm số ↔ Trạng thái & Mức độ làm chủ**:
   - Đang làm / **Chờ chấm** → trạng thái `in_progress` (hiển thị badge `⏳ Chờ chấm`).
   - **Đã chấm điểm** → tự chuyển trạng thái `done` và gợi ý `level` theo ngưỡng điểm:
     - **Thang 10** (Toán TN / Vật lí / Hóa học): `< 7.0` → `1 (Còn yếu)`, `7.0 – < 8.5` → `2 (Tạm ổn)`, `>= 8.5` → `3 (Vững)`.
     - **Thang 20** (HSG Toán): `< 13.0` → `1 (Còn yếu)`, `13.0 – < 16.5` → `2 (Tạm ổn)`, `>= 16.5` → `3 (Vững)`.
     - Luôn cho phép người dùng chỉnh tay mức độ bất cứ lúc nào.
   - Thống kê rollup trên **Bộ đề**: hiển thị riêng `Đã làm X/40 đề · TB Yđ · Cao nhất Zđ · ⏱ Giờ học`; với **Sách lai** hiển thị song song tiến độ Chuyên đề + tiến độ Đề thi.
4. **1 Đề = 1 Bản ghi kết quả**:
   - Mỗi đề trong Bộ đề ánh xạ 1-1 tới 1 bản ghi trong `state.exams` (khi giải lại hoặc sửa thì mở lên cập nhật trực tiếp).
   - Trong cây Chuyên đề giữ tên ngắn gọn (`Đề số 01`); khi mở modal đề thi, đồng hồ Thi thật hoặc hiện bên Bảng luyện đề, tự ghép dạng `${setName} — ${node.name}` (nếu tên đề chưa chứa `setName`) để nhận biết ngay thuộc bộ sách nào.
5. **Bộ 4 công cụ tự động hóa ưu tiên**:
   - **Tự nhận diện `Chuyên đề` / `Bộ đề` / `Đề thi`** khi dán mục lục thụt lề nhiều tầng & AI Tách mục lục (xử lý mượt sách lai như *Sách tư duy giải đề toán*, tuyệt đối không nhận nhầm *"Chuyên đề 1"*, *"Vấn đề 2"* thành đề thi).
   - **Nút `+ Bộ đề nhanh` (`+ Tạo nhanh bộ N đề`)**: nhập tiền tố, số lượng (VD 40), thời gian mặc định → sinh trọn bộ N đề + Loại đề trong 1 giây.
   - **Nút `🔄 Chuyển đổi dữ liệu có sẵn`**: quét cuốn đã nhập sẵn kiểu *Thực chiến luyện đề hóa* (40 mục thường) để nâng cấp thành Bộ đề 1 chạm mà không cần nhập lại.
   - **Nút `⏱ Thi thật` ngay trên từng đề**: nhảy sang tab Focus & Thi thử ở chế độ Thi thật, điền sẵn Môn + Tên đề + Thời gian, nộp bài lưu thẳng về đúng đề & Loại đề của bộ.
   - *(Không đưa chức năng tự động xếp lịch giải đề vào Lịch tuần trong đợt nâng cấp này.)*
6. **Bố cục hợp nhất trong Tab Chuyên đề (Desktop + Mobile `360px`)**:
   - Giữ **chung 1 cây thống nhất** trong từng Môn học kèm nhóm chip lọc nhanh (`Tất cả | 📚 Chuyên đề | 📝 Bộ đề / Đề thi`).
   - Dòng **Đề thi (`exam`)** hiển thị thẻ luyện đề gọn (bỏ hoàn toàn khung *"Chưa có dạng / bài học nào"*).
   - Mỗi **Bộ đề** có nút chuyển nhanh giữa **`☰ Danh sách`** và **`▦ Lưới nhanh (01..40)`** tối ưu cho cả PC lẫn điện thoại `360px`.

---

## Kiến trúc hệ sinh thái & Hợp đồng dữ liệu chung

```mermaid
flowchart TB
  subgraph STATE["Lưu trữ chuẩn (localStorage + Firestore hiện có — không đổi key)"]
    M_TREE["state.mastery (doc: mastery)<br/>Mỗi MasteryNode cấp 1..4 bổ sung:<br/>nodeKind: 'topic' | 'exam_set' | 'exam'<br/>examCategoryId, examId, examDuration, examSubject, viewMode"]
    E_LIST["state.exams & state.examCategories (doc: exams)<br/>Exam liên kết thêm: masteryRef { subjectId, nodeId, setNodeId }<br/>Category tự tạo thêm: masterySetNodeId, masterySubjectId"]
  end

  ENGINE["mastery-store.js (window.StudyOSMastery)<br/>Phân loại thông minh · Tạo nhanh N đề · Quét chuyển đổi<br/>Rollup examCount/avg/best · Đồng bộ 2 chiều exam ↔ node"]

  subgraph VIEWS["Các module giao diện đồng bộ tức thì"]
    V_MAS["mastery.js (Tab Chuyên đề)<br/>Lọc Tất cả / Chuyên đề / Đề thi<br/>Thẻ Bộ đề (Danh sách + Lưới 01..40) · Thẻ Đề mini"]
    V_EX["app.js (Bảng luyện đề · Sổ tay lỗi sai · Biểu đồ)<br/>Modal giữ masteryRef · Badge nhảy về Sách<br/>Phát studyos:exam-saved & studyos:exam-deleted"]
    V_POMO["pomodoro.js (Focus & Thi thử)<br/>startExamTimerForMasteryNode() · Nộp bài 1 chạm<br/>Cộng giờ vào node đề · Cây Tasks hiện điểm & nút ⏱"]
    V_AUTO["automation.js (Dán thụt lề & AI Tách mục lục)<br/>Nhận diện sách lai · Preview đổi loại mục từng dòng"]
  end

  M_TREE <--> ENGINE
  E_LIST <--> ENGINE
  ENGINE <--> V_MAS
  ENGINE <--> V_EX
  ENGINE <--> V_POMO
  ENGINE <--> V_AUTO
  V_MAS -- "⏱ Thi thật" --> V_POMO
  V_POMO -- "✓ Nộp bài & Lưu điểm" --> V_EX
  V_EX -- "studyos:exam-saved / deleted" --> ENGINE
```

### Schema mở rộng (Tương thích ngược 100%)

#### 1. `MasteryNode` trong `state.mastery[].topics` (mọi cấp `1..4`)
```js
{
  // Toàn bộ trường hiện có được giữ nguyên:
  id: 'tp_...' | 'st_...',
  name: 'Thực chiến luyện đề hóa' | 'Đề số 01' | 'Chương 1: ...',
  level: 0,               // 0=Chưa ôn, 1=Còn yếu, 2=Tạm ổn, 3=Vững
  status: 'todo',         // 'backlog' | 'todo' | 'in_progress' | 'done' | 'canceled'
  priority: 'none',
  dueDate: '',
  note: '',
  link: '',
  directSeconds: 0,
  subtopics: [],

  // Trường bổ sung tương thích ngược (mặc định node cũ -> nodeKind: 'topic'):
  nodeKind: 'topic',      // 'topic' | 'exam_set' | 'exam'
  examCategoryId: '',     // dùng cho 'exam_set' (hoặc sách lai chứa đề) trỏ tới state.examCategories[].id
  examId: '',             // dùng cho 'exam' trỏ tới state.exams[].id khi đã bắt đầu làm / có điểm
  examDuration: 0,        // thời gian mặc định (phút); 0 = kế thừa từ cha hoặc mặc định môn
  examSubject: '',        // '' = suy ra từ Môn chứa nó; hoặc 'hsg' | 'toan' | 'ly' | 'hoa'
  viewMode: 'list'        // 'list' | 'grid' — nhớ chế độ hiển thị cho Bộ đề
}
```

#### 2. `ExamRecord` trong `state.exams[]`
```js
{
  // Giữ nguyên mọi trường cũ (id, subject, categoryId, name, date, duration, pending, scoring, totalScore, maxScore, ...),
  // Chỉ bổ sung khi đề thuộc 1 Bộ đề trong Tab Chuyên đề:
  masteryRef: {
    subjectId: 'hoa',     // state.mastery[i].id
    nodeId: 'st_...',     // id của node 'exam'
    setNodeId: 'tp_...'   // id của Bộ đề / Sách chứa nó (nếu có)
  }
}
```

#### 3. `ExamCategory` trong `state.examCategories[]`
```js
{
  id: 'cat_...',
  name: 'Thực chiến luyện đề hóa',
  color: '#81c995',
  masterySetNodeId: 'tp_...',   // tùy chọn: id node Bộ đề nguồn (để đồng bộ tên/xóa an toàn)
  masterySubjectId: 'hoa'       // tùy chọn: môn nguồn
}
```

### Custom Events liên module
- `studyos:exam-saved` (`detail: { exam }`): phát từ [`app.js`](../../app.js) khi lưu đề mới hoặc cập nhật đề — [`mastery-store.js`](../../mastery-store.js) tự đồng bộ về node đề (`examId`, `status`, `level`), [`mastery.js`](../../mastery.js) và [`pomodoro.js`](../../pomodoro.js) tự refresh UI.
- `studyos:exam-deleted` (`detail: { exam }`): phát từ [`app.js`](../../app.js) khi xóa đề — [`mastery-store.js`](../../mastery-store.js) reset ô đề trong Bộ đề về `Chưa làm` (giữ nguyên slot & `directSeconds`).
- `studyos:mastery-changed` (`detail: { source, subjectId, nodeId, action, kind }`): đồng bộ 2 chiều tức thì giữa [`mastery.js`](../../mastery.js) và [`pomodoro.js`](../../pomodoro.js).
- `studyos:synced`: phát sau đồng bộ Firestore hoặc khôi phục `.json` — `ensureState()` chuẩn hóa lại toàn bộ cây & liên kết.

### Quy ước bất biến xuyên suốt 5 Phase
1. **Không đổi khóa dữ liệu & Cấu trúc Firestore**:
   - Giữ nguyên `STORAGE_KEY = 'studyos_2027_v1'` và 5 document Firestore (`calendar`, `exams`, `pomodoro`, `mastery`, `resources`).
   - **Không nhân đôi** chi tiết `scoring` hay lỗi sai sang document `mastery` — dữ liệu điểm số chỉ lưu 1 nơi duy nhất trong `state.exams` để đảm bảo document `mastery` luôn nhẹ, xa dưới trần `MAX_DOC_BYTES = 850 KB`.
2. **Quy tắc Xóa an toàn (không mất dữ liệu oan)**:
   - Xóa kết quả đề ở **Bảng luyện đề** → chỉ **đặt lại** ô đề tương ứng trong Chuyên đề về trạng thái `Chưa làm` (`examId = ''`, `status = 'todo'`, `level = 0`), giữ nguyên vị trí `Đề số 01` trong cuốn 40 đề và bảo toàn `directSeconds`.
   - Xóa node `exam` / `exam_set` trong **Tab Chuyên đề** → gỡ `masteryRef` ở các bản ghi tương ứng trong `state.exams` và giữ nguyên lịch sử điểm số đã lưu bên Bảng luyện đề (báo rõ trong `askConfirm`).
3. **An toàn tiếng Việt, Bảo mật & Mobile**:
   - Mọi ô nhập tìm kiếm trực tiếp kiểm tra `if (!e.isComposing)` + `compositionend`.
   - Luôn dùng `askConfirm(...)` và `showToast(...)`.
   - Mọi chuỗi text ghép HTML đi qua `escapeHtml(...)`; mọi URL đi qua `normalizeUrl(...)` + `rel="noopener noreferrer"`.
   - Kiểm tra 0 tràn ngang trên viewport `360×800`.
   - Mỗi khi sửa file `.js`/`.css` phải tăng `?v=N` trong [`index.html`](../../index.html).

---

## Quy trình chuẩn khi chạy 1 Phase ở phiên chat mới

Mỗi lần mở phiên chat mới để thực hiện **Phase N**, AI phải làm đúng 6 bước:
1. Đọc [`AGENTS.md`](../../AGENTS.md) → [`docs/plans/megaplan-mastery-exam-sets.md`](./megaplan-mastery-exam-sets.md) → file `docs/plans/exam-phase-N-*.md` tương ứng.
2. Chỉ triển khai đúng phạm vi **Phase N** (không làm lan sang Phase N+1).
3. Viết code sạch, tối ưu Desktop & Mobile `360px`, tăng `?v=...` trong [`index.html`](../../index.html) cho mọi CSS/JS vừa sửa.
4. Kiểm thử đầy đủ theo đúng mục `Kế hoạch kiểm thử` của Phase N (`node --check`, Node unit test nếu có, HTTP server cục bộ trên Desktop + `360px`, 0 lỗi Console).
5. Cập nhật [`AGENTS.md`](../../AGENTS.md) (nếu có thay đổi kiến trúc/lưu ý mới) và đánh dấu `- [x]` cho Phase N trong file này.
6. Tự động thực hiện trọn gói `git add` → `git commit` → `git push origin main`, rồi **in ra nguyên văn khung Prompt của Phase N+1** ở cuối câu trả lời (hoặc tổng kết toàn đợt nếu đã hoàn tất Phase cuối kiểm tra tổng).
