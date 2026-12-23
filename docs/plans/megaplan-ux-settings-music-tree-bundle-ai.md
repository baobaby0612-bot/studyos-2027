# Megaplan: Sửa nút Nhạc, Cây chọn Mục tiêu, Gọn Thi thật, Cài đặt Trung tâm & PDF Bộ đề + AI Tự động trích (5 Phases)

Tài liệu tổng hợp lộ trình nâng cấp **StudyOS 2027** (`baobaby0612-bot/studyos-2027`) gồm **5 hạng mục trọng tâm** theo đúng các quyết định đã chốt cùng chủ dự án — giữ nguyên **100%** tính tương thích ngược với dữ liệu người dùng cũ (`localStorage` & Firestore), cầu nối Kho Bộ Đề HSG (`hsg_exam_sets_meta` / `studyos_hsg_sets_bridge`), bộ gõ tiếng Việt VNI, `StudyOSModalStack`, đồng bộ Firestore, App Android Hybrid (`android-app/`) và giao diện Mobile `360px`:

1. **Sửa triệt để nút điều khiển Nhạc (`music.js`)**: Khắc phục lỗi bấm `Shuffle` / `Loop` / `Loop 1` không ăn ngay ở lần đầu do `renderPanel()` ghi đè toàn bộ `innerHTML` giữa lúc `fetchTrackTitles()` / `onPlayerState()` chạy, lệch timing `setShuffle()` / `setLoop()` trên YouTube IFrame API, và xử lý chắc chắn `loop === 'one'` trên playlist.
2. **Sơ đồ cây 4 tầng trong `#modal-goal-link-picker` (`goals-link.js`)**: Chuyển danh sách phẳng thành cây 4 cấp giống hệt tab `Chuyên đề & Luyện đề`, vẫn giữ tab môn học, tìm kiếm nhanh VNI-safe tự bung nhánh khớp, chọn nhiều mục, kéo chọn liên tiếp PC/Mobile, `Shift+Click`, chế độ Gộp 1 mục tiêu / Tách dòng và tương thích `#modal-task`.
3. **Dọn gọn UI, Modal Cài đặt trung tâm & Gộp Lịch nhanh / TKB TENS**:
   - Gỡ chức năng **"Xếp lịch ôn dạng yếu"** (`mastery.js`, `mastery.css`).
   - Gỡ hoàn toàn **"Chi tiêu"** khỏi giao diện và mã nguồn (`index.html`, `app.js`, `sync.js`, xóa `finance.js`/`finance-store.js`/`finance.css`) — **giữ nguyên dữ liệu cũ** trong `localStorage` (`studyos_finance_v1`) và Firestore (`finance_*`), không xóa dữ liệu người dùng.
   - Tạo **Modal Cài đặt trung tâm (`#modal-settings-hub`)** mở từ **1 nút `⚙ Cài đặt` duy nhất** ở góc dưới Sidebar, gom hết các mục tùy chỉnh (TKB cố định, TKB 12A2, Nhắc lịch, Gemini AI, Hiệu ứng giao diện, Kho Widget, Loại đề, Nguyên nhân lỗi, Thi thật & AI trích đề, Sao lưu JSON).
   - Gộp **"Dán lịch nhanh"** (**Tab 1 mặc định**) và **"TKB Toán TENS"** (**Tab 2**) thành 1 modal 2 tab duy nhất trên thanh Lịch tuần.
4. **Phòng Thi thật gọn vừa 1 màn hình & Giữ Focus mặc định (`pomodoro.js`)**:
   - Bỏ form `Họ và tên / Số báo danh / Phòng / Lớp` ở giao diện chuẩn bị Thi thật, chỉ giữ bộ chọn thời gian `Đọc đề & điền SBD (3p / 5p / 10p)` và `▶ Vào làm bài ngay`.
   - Bật **mặc định** tính năng **Giữ Focus song song** (`state.pomodoro.settings.keepFocusDuringExam = true`, chỉnh được trong Modal Cài đặt trung tâm).
   - Ẩn hẳn thanh pill `#pomo-parallel-pill` ở giữa màn hình để giao diện Thi thật vừa khít 1 màn hình không cần cuộn; thay bằng nút/chấm nhỏ gọn ở góc (hoặc tự quay lại Focus khi thoát Thi thật).
5. **Đính kèm PDF toàn bộ Bộ đề / Chuyên đề & AI tự động trích câu sai/lưu ý mặc định (`exam-papers.js`, `mastery.js`, `app.js`)**:
   - Cho phép đính kèm **1 file PDF lớn chứa nhiều đề** ngay trên node `Bộ đề` / `Chuyên đề` (lưu cục bộ IndexedDB `studyos_exam_papers_db_v1` theo khóa `node:<nodeId>`, song song với file đề lẻ `<examId>`).
   - Quét nhanh bằng `PDF.js` để nhận diện số thứ tự & khoảng trang `[startPage..endPage]` từng đề (cho sửa tay nếu lệch + map vào các đề con hiện có + gợi ý tạo thêm đề con còn thiếu).
   - Khi nhập điểm đề có câu sai hoặc `⭐ Câu lưu ý`, **mặc định tự động trích ngầm** bằng Gemini (chỉ cắt/gửi đúng khoảng trang của đề đó sang Gemini; im lặng bỏ qua nếu chưa có tài liệu hoặc chưa cấu hình Gemini API key; bật/tắt mặc định được trong Cài đặt).

---

## Trạng thái

- [x] **Phase 1**: Sửa lỗi nút điều khiển Nhạc (`Shuffle` / `Loop`) & Gọn hóa Phòng Thi thật vừa 1 màn hình ([`music.js`](../../music.js), [`pomodoro.js`](../../pomodoro.js), [`pomodoro.css`](../../pomodoro.css), [`index.html`](../../index.html), [`scripts/test-focus-logic.mjs`](../../scripts/test-focus-logic.mjs)) → [usm-phase-1-music-fix-exam-room-compact.md](./usm-phase-1-music-fix-exam-room-compact.md)
- [x] **Phase 2**: Nâng cấp bộ chọn gắn Chuyên đề / Bộ đề / Đề thi sang Sơ đồ cây 4 tầng ([`goals-link.js`](../../goals-link.js), [`goals-link.css`](../../goals-link.css), [`index.html`](../../index.html), [`scripts/test-goals-journal.mjs`](../../scripts/test-goals-journal.mjs)) → [usm-phase-2-goal-picker-tree-view.md](./usm-phase-2-goal-picker-tree-view.md)
- [x] **Phase 3**: Gỡ "Xếp lịch ôn dạng yếu" & "Chi tiêu", Gom Modal Cài đặt trung tâm & Gộp "Dán lịch nhanh" + "TKB Toán TENS" ([`settings-hub.js`](../../settings-hub.js), [`settings-hub.css`](../../settings-hub.css), [`mastery.js`](../../mastery.js), [`mastery.css`](../../mastery.css), [`automation.js`](../../automation.js), [`tenschool.js`](../../tenschool.js), [`app.js`](../../app.js), [`sync.js`](../../sync.js), [`reminders.js`](../../reminders.js), [`motion.js`](../../motion.js), [`widget-studio.js`](../../widget-studio.js), [`index.html`](../../index.html)) → [usm-phase-3-settings-hub-cleanup-merge-schedule.md](./usm-phase-3-settings-hub-cleanup-merge-schedule.md)
- [ ] **Phase 4**: Đính kèm PDF toàn bộ Bộ đề / Chuyên đề, Quét tách trang từng đề & AI tự động trích ngầm mặc định ([`exam-papers.js`](../../exam-papers.js), [`exam-papers.css`](../../exam-papers.css), [`mastery-store.js`](../../mastery-store.js), [`mastery.js`](../../mastery.js), [`app.js`](../../app.js), [`index.html`](../../index.html), [`scripts/test-exam-papers.mjs`](../../scripts/test-exam-papers.mjs)) → [usm-phase-4-bundle-pdf-splitter-auto-ai-extract.md](./usm-phase-4-bundle-pdf-splitter-auto-ai-extract.md)
- [ ] **Phase 5**: Kiểm tra tổng toàn diện 5 hạng mục, Hồi quy toàn hệ sinh thái (Desktop `1280×800` + Mobile `360×800` + JSON/Firestore/HSG/Android) & Sửa triệt để lỗi phát sinh → [usm-phase-5-full-qa-bugfix.md](./usm-phase-5-full-qa-bugfix.md)

---

## Các quyết định thiết kế đã chốt cùng chủ dự án

1. **Modal Cài đặt trung tâm ở góc dưới Sidebar**: Gom toàn bộ các mục tùy chỉnh (TKB cố định, TKB 12A2, Nhắc lịch, Gemini AI, Hiệu ứng giao diện, Widget, Loại đề, Nguyên nhân lỗi, Thi thật, AI tự động trích đề, Sao lưu JSON) vào **1 nút `⚙ Cài đặt` duy nhất** để Sidebar và thanh công cụ Lịch tuần thoáng gọn.
2. **Gỡ bỏ Chi tiêu nhưng bảo toàn dữ liệu cũ**: Xóa hoàn toàn tab/UI/code Chi tiêu (`finance.js`, `finance-store.js`, `finance.css`, hook trong `index.html`/`app.js`/`sync.js`), **tuyệt đối không xóa** dữ liệu cũ trong `localStorage` (`studyos_finance_v1`) hay Firestore (`finance_*`) phòng trường hợp cần tra lại sau này.
3. **Thi thật vừa khít 1 màn hình & Giữ Focus mặc định**: Ẩn hẳn thanh pill ở giữa màn hình Thi thật; chỉ giữ 1 nút/chấm nhỏ gọn ở góc (hoặc tự động trả về Focus khi thoát Thi thật); bỏ form `Họ và tên / Số báo danh / Phòng / Lớp`; bật `keepFocusDuringExam: true` mặc định và cho chỉnh trong Cài đặt.
4. **PDF toàn bộ Bộ đề quét nhanh bằng `PDF.js` + AI tự động trích ngầm**: Dùng `PDF.js` quét nhanh nhận diện số thứ tự & khoảng trang từng đề (cho sửa tay nếu lệch + gợi ý tạo thêm đề con nếu PDF có nhiều đề hơn), lưu cục bộ IndexedDB theo khóa `node:<nodeId>`; khi lưu điểm đề nào có câu sai / `⭐ Câu lưu ý`, tự động chạy ngầm Gemini và **chỉ gửi đúng trang của đề đó** (mặc định bật, chỉnh được trong Cài đặt).
5. **Gộp Dán lịch nhanh & TKB Toán TENS**: Đặt thành 1 modal 2 tab trên thanh Lịch tuần, với **`📋 Dán lịch nhanh` làm Tab 1 mặc định** và **`📅 TKB Toán TENS` làm Tab 2**.
6. **Phạm vi repo**: Chỉ chỉnh sửa `baobaby0612-bot/studyos-2027`, giữ nguyên 100% tương thích với `hsg_toan_tphcm`, `widget-bridge.js` và App Android Hybrid.

---

## Kiến trúc hệ sinh thái & Hợp đồng dữ liệu mở rộng

```mermaid
flowchart TB
  subgraph P1["Phase 1: Music & Exam Room"]
    MUSIC["music.js<br/>DOM Controls tách riêng · In-place toggle<br/>Re-apply Shuffle/Loop on CUED/PLAYING"]
    EXAMROOM["pomodoro.js + pomodoro.css<br/>Bỏ form thí sinh · keepFocusDuringExam=true<br/>Ẩn pill giữa màn hình → nút nhỏ góc"]
  end

  subgraph P2["Phase 2: Tree Goal Picker"]
    PICKER["goals-link.js + goals-link.css<br/>Cây 4 tầng ▸/▾ · Drag-Select PC/Mobile<br/>Tìm kiếm VNI tự bung nhánh · Gộp/Tách"]
  end

  subgraph P3["Phase 3: Settings Hub & Cleanup"]
    HUB["settings-hub.js + settings-hub.css<br/>#modal-settings-hub (1 nút ⚙ Cài đặt)"]
    SCHED["automation.js + tenschool.js<br/>Modal 2 tab: Dán lịch nhanh (mặc định) | TKB TENS"]
    CLEAN["Gỡ Xếp lịch ôn dạng yếu (mastery.js)<br/>Gỡ UI/code Chi tiêu (giữ data cũ)"]
  end

  subgraph P4["Phase 4: Bundle PDF & Auto AI Extract"]
    IDB["IndexedDB studyos_exam_papers_db_v1<br/>Khóa đề lẻ: examId | Khóa bộ đề: node:nodeId"]
    SCAN["exam-papers.js<br/>scanBundlePdfBoundaries() (PDF.js lô 5 trang)<br/>#modal-bundle-paper-manager"]
    AI["app.js (#form-exam submit)<br/>autoAiExtractOnExamSave=true<br/>Chỉ gửi [startPage..endPage] sang Gemini"]
  end

  HUB --> EXAMROOM
  HUB --> AI
  SCAN --> IDB
  IDB --> AI
  PICKER --> EXAMROOM
```

### Hợp đồng schema mở rộng (Tương thích ngược 100%)

#### 1. `state.pomodoro.settings.keepFocusDuringExam` (Phase 1)
```js
{
  // ...các trường hiện có...
  keepFocusDuringExam: true   // boolean — mặc định true (bật giữ Focus/Flow song song khi Thi thật)
}
```
- Khi `keepFocusDuringExam === false`: chuyển sang Thi thật sẽ **không** giữ song song `bgNormalSession` (hỏi xác nhận dừng/lưu phiên Focus/Flow đang chạy trước khi vào Thi thật).

#### 2. `state.settings.autoAiExtractOnExamSave` (Phase 4)
```js
{
  // ...các trường hiện có...
  autoAiExtractOnExamSave: true   // boolean — mặc định true (tự động trích ngầm câu sai/lưu ý khi lưu đề)
}
```

#### 3. `node.paperBundleMeta` trên node `exam_set` hoặc `topic` trong `state.mastery` (Phase 4)
```js
{
  fileName: 'Bo-de-CK1-Toan-12.pdf',
  fileSize: 28412930,
  numPages: 72,
  updatedAt: 1735000000000,
  // Bảng ánh xạ từng đề trong PDF -> khoảng trang (1-indexed, inclusive)
  ranges: [
    {
      index: 1,                     // Số thứ tự đề phát hiện trong PDF
      label: 'Đề số 01',            // Nhãn tiêu đề nhận diện được
      startPage: 1,
      endPage: 4,
      linkedExamNodeId: 'mn_...',   // ID node đề con trong cây (nếu đã khớp)
      linkedExamId: 'ex_...'        // ID đề trong state.exams (nếu đã tạo)
    }
  ]
}
```
- Binary PDF gốc **chỉ lưu cục bộ trên máy** trong IndexedDB `studyos_exam_papers_db_v1` (objectStore `papers`) với khóa `examId = 'node:' + nodeId` (không đẩy binary lên Firestore hay `.json`).
- Thứ tự ưu tiên nguồn tài liệu khi xem đề gốc hoặc AI trích câu sai/lưu ý cho 1 đề `exam`:
  1. File đính kèm **riêng của đề** (`getPaperFile(exam.id)`).
  2. Nếu không có → tìm `node` Bộ đề / Chuyên đề cha có `paperBundleMeta` & khóa `node:<nodeId>` trong IndexedDB → dùng đúng khoảng trang `[startPage..endPage]` đã gắn với đề đó.

---

## Tổng hợp Prompt mở phiên từng Phase

Mỗi file Phase đều chứa sẵn khối `## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)` ở cuối file. Có thể mở lần lượt từ Phase 1 → Phase 5 theo đúng thứ tự:

1. **Phase 1**: [usm-phase-1-music-fix-exam-room-compact.md](./usm-phase-1-music-fix-exam-room-compact.md) — Sửa lỗi nút Nhạc & Gọn hóa Phòng Thi thật vừa 1 màn hình.
2. **Phase 2**: [usm-phase-2-goal-picker-tree-view.md](./usm-phase-2-goal-picker-tree-view.md) — Nâng cấp bộ chọn gắn Chuyên đề / Bộ đề / Đề thi sang Sơ đồ cây 4 tầng.
3. **Phase 3**: [usm-phase-3-settings-hub-cleanup-merge-schedule.md](./usm-phase-3-settings-hub-cleanup-merge-schedule.md) — Gỡ Xếp lịch ôn dạng yếu & Chi tiêu, Modal Cài đặt trung tâm & Gộp Dán lịch nhanh + TKB TENS.
4. **Phase 4**: [usm-phase-4-bundle-pdf-splitter-auto-ai-extract.md](./usm-phase-4-bundle-pdf-splitter-auto-ai-extract.md) — Đính kèm PDF toàn bộ Bộ đề / Chuyên đề, quét tách trang & AI tự động trích ngầm.
5. **Phase 5**: [usm-phase-5-full-qa-bugfix.md](./usm-phase-5-full-qa-bugfix.md) — Kiểm tra tổng toàn diện & sửa triệt để mọi lỗi phát sinh.
