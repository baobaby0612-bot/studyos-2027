# Megaplan: Đại tu Animation & Focus Aesthetics, Gắn nhiều Chuyên đề/Đề (Kéo chọn), Phòng thi thật 5 phút đọc đề & AI Tách câu sai/lưu ý (6 Phases)

Tài liệu tổng hợp lộ trình nâng cấp **StudyOS 2027** (`baobaby0612-bot/studyos-2027`) gồm **4 trụ cột trọng tâm** theo đúng các quyết định đã chốt cùng chủ dự án — giữ nguyên **100%** tính tương thích ngược với dữ liệu cũ, cầu nối Kho Bộ Đề HSG (`hsg_exam_sets_meta` / `studyos_hsg_sets_bridge`), bộ gõ tiếng Việt VNI, `StudyOSModalStack`, đồng bộ Firestore, App Android Hybrid (`android-app/`) và giao diện Mobile `360px`:

1. **Animation toàn trang, Đại tu Focus & Aesthetics và Hoàn thiện UI sau chạy thử thực tế**:
   - Hiệu ứng đóng mượt (`.is-closing`) cho toàn bộ Modal & Drawer Focus (`StudyOSModalStack` + `closePomoOverlays()`), micro-stagger danh sách, tactile press, mở rộng Sliding Pills.
   - Đại tu drawer **Aesthetics**: preview trực quan 3 kiểu đồng hồ, swatch gradient cho 4 nền động, làm nổi bật `Aurora / Sao đêm / Mưa nhẹ` kèm thanh chỉnh độ rực nền (`ambientIntensity`), làm mờ/thu gọn cài đặt ảnh nền khi chưa dùng ảnh/video tùy chỉnh, nâng cấp **Flip Clock 3D** kích thước chuẩn có nửa sáng/tối & chốt bản lề, đồng bộ màu nhấn đỏ san hô `#f28b82` toàn phần cho chế độ **Thi thật** (cả cỡ chữ `02:00:00`).
   - Sửa trọn bộ lỗi cắt/tràn & Việt hóa phát hiện khi chạy thử thực tế tại `1280×800` (`Settings`, `Streak`, panel `Tasks`, popover `Music`, nút `☰`, Sidebar, `Chuyên đề & Luyện đề`, `Biểu đồ phong độ`, `Nhật ký`, `Chi tiêu`).
2. **Đính kèm nhiều Chuyên đề/Đề & Kéo chọn nhiều mục (Drag-to-Select)**:
   - Cho phép đính kèm nhiều chip **Chuyên đề / Bộ đề / Đề thi** trong cùng 1 **Nhiệm vụ học tập** (`#modal-task` & `#modal-task-view`).
   - Nâng cấp bộ chọn `#modal-goal-link-picker` hỗ trợ **kéo chọn liên tiếp (Pointer Sweep/Drag-to-Select trên PC & Mobile)**, `Shift+Click`, checkbox; riêng **Mục tiêu ngày** cho chọn ngay chế độ **"Gộp chung 1 mục tiêu"** hoặc **"Tách thành nhiều dòng mục tiêu"** (tôn trọng trần `8` mục/ngày).
3. **Phòng thi thật chuẩn: Chờ sẵn → 5 phút Đọc đề & Điền SBD → Tự động tính giờ thi**:
   - Bấm nút `⏱` Thi thật mở thẳng tab **Focus (Thi thật)** ở trạng thái chờ sẵn `staging` (**chưa chạy giờ ngay**), hiện thẻ chọn **"📖 Đọc đề & ghi SBD (5p)"** (tùy chỉnh `3p / 5p / 10p`) hoặc **"▶ Vào làm bài ngay"**.
   - Giai đoạn đọc đề có đồng hồ đếm ngược riêng màu vàng hổ phách dịu kèm **Phiếu thông tin thí sinh tương tác** (*Họ và tên, Số báo danh, Phòng thi/Lớp*, tùy chọn nhớ tên) + nút `⏭ Bắt đầu làm bài ngay`; hết giờ đọc đề tự phát chuông phòng thi & tự chuyển sang đếm ngược làm bài chính thức.
4. **Đính kèm đề thi (PDF / Nhiều ảnh), Đánh dấu `⭐ Câu lưu ý` & AI Agent tách đề bài KaTeX + Đáp án đúng ngắn gọn**:
   - Thêm nút đánh dấu **`⭐ Câu lưu ý`** cho từng câu (cả TN Phần I/II/III kể cả câu làm đúng lẫn HSG Tự luận) ngay trong `#modal-exam`.
   - Cho phép đính kèm **File PDF** hoặc **Nhiều ảnh chụp / `Ctrl+V`** ngay khi nhập điểm đề thi; file đề gốc lưu cục bộ trên máy qua **IndexedDB** (`studyos_exam_papers_db_v1`) tránh đầy `localStorage`/Firestore.
   - AI Agent (hỗ trợ song song **Gemini API Key cục bộ** và **Copy Prompt → Dán JSON 0đ**) chỉ tách **nguyên văn đề bài (KaTeX) + các phương án (nếu có) + đáp án đúng ngắn gọn** (không sinh lời giải dài để tiết kiệm token & chạy nhanh), lưu đồng bộ Cloud qua document Firestore riêng **`exam_extracts`** (tự chia mảnh `<= 700 KB`) và hiển thị chi tiết đẹp mắt mỗi khi nhấn vào đề trong `Chuyên đề & Luyện đề` (`#modal-exam-detail`).

---

## Trạng thái

- [x] **Phase 1**: Hệ Animation toàn trang, Đại tu thẩm mỹ Focus & Aesthetics & Sửa lỗi UI/UX sau chạy thử thực tế ([`motion.css`](../../motion.css), [`motion.js`](../../motion.js), [`pomodoro.js`](../../pomodoro.js), [`pomodoro.css`](../../pomodoro.css), [`focus-extras.js`](../../focus-extras.js), [`music.js`](../../music.js), [`app.js`](../../app.js), [`style.css`](../../style.css), [`mastery.css`](../../mastery.css), [`journal.css`](../../journal.css), [`finance.css`](../../finance.css), [`mobile.css`](../../mobile.css), [`index.html`](../../index.html)) → [pme-phase-1-motion-aesthetics-polish.md](./pme-phase-1-motion-aesthetics-polish.md)
- [ ] **Phase 2**: Đính kèm nhiều Chuyên đề/Đề cho Nhiệm vụ học tập & Mục tiêu ngày (Kéo chọn nhiều mục PC/Mobile) ([`goals-link.js`](../../goals-link.js), [`goals-link.css`](../../goals-link.css), [`app.js`](../../app.js), [`widget-bridge.js`](../../widget-bridge.js), [`style.css`](../../style.css), [`mobile.css`](../../mobile.css), [`index.html`](../../index.html), [`scripts/test-goals-journal.mjs`](../../scripts/test-goals-journal.mjs)) → [pme-phase-2-multilink-drag-select.md](./pme-phase-2-multilink-drag-select.md)
- [ ] **Phase 3**: Chế độ Phòng thi thật — Trạng thái chờ sẵn, 5 phút Đọc đề & Điền Số báo danh (tự phát chuông chuyển giờ thi) ([`pomodoro.js`](../../pomodoro.js), [`pomodoro.css`](../../pomodoro.css), [`focus-extras.js`](../../focus-extras.js), [`mobile.css`](../../mobile.css), [`index.html`](../../index.html), [`scripts/test-focus-logic.mjs`](../../scripts/test-focus-logic.mjs)) → [pme-phase-3-exam-room-prep-5min.md](./pme-phase-3-exam-room-prep-5min.md)
- [ ] **Phase 4**: Đánh dấu `⭐ Câu lưu ý`, Đính kèm Đề thi (PDF / Nhiều ảnh · IndexedDB) & Kho đồng bộ Cloud `exam_extracts` ([`exam-papers.js`](../../exam-papers.js), [`exam-papers.css`](../../exam-papers.css), [`app.js`](../../app.js), [`sync.js`](../../sync.js), [`index.html`](../../index.html), [`scripts/test-exam-papers.mjs`](../../scripts/test-exam-papers.mjs)) → [pme-phase-4-exam-paper-flagged-storage.md](./pme-phase-4-exam-paper-flagged-storage.md)
- [ ] **Phase 5**: AI Agent tách câu sai & câu lưu ý (Nguyên văn KaTeX + Đáp án đúng ngắn gọn) & Hiển thị trong Chi tiết đề ([`exam-papers.js`](../../exam-papers.js), [`exam-papers.css`](../../exam-papers.css), [`automation.js`](../../automation.js), [`app.js`](../../app.js), [`mastery.js`](../../mastery.js), [`index.html`](../../index.html), [`scripts/test-exam-papers.mjs`](../../scripts/test-exam-papers.mjs)) → [pme-phase-5-ai-question-extractor-katex.md](./pme-phase-5-ai-question-extractor-katex.md)
- [ ] **Phase 6**: Kiểm tra tổng toàn diện 12 hạng mục QA, Hồi quy toàn hệ sinh thái (Desktop `1280×800` + Mobile `360×800` + JSON/Firestore/Android) & Sửa triệt để lỗi phát sinh → [pme-phase-6-full-qa-bugfix.md](./pme-phase-6-full-qa-bugfix.md)

---

## Các quyết định thiết kế đã chốt cùng chủ dự án

1. **A1 — Animation toàn trang & Focus Aesthetics trọn bộ**: Nâng cấp đồng bộ cả chuyển động toàn trang (đóng modal/drawer mượt, micro-stagger, tactile press), đại tu giao diện Focus & drawer `Aesthetics` (mini-preview, swatch màu nền động, Flip Clock 3D, đồng bộ màu đỏ san hô khi Thi thật), và sửa sạch toàn bộ lỗi cắt/tràn/Việt hóa ở Focus cùng các chi tiết nhỏ trên các tab khác.
2. **A2 — Kéo chọn nhiều Chuyên đề/Đề linh hoạt**: Ở **Nhiệm vụ học tập (`#modal-task`)** gắn nhiều chip Chuyên đề/Đề trong cùng 1 việc; ở **Mục tiêu ngày** cho người dùng chọn ngay chế độ **"Gộp chung 1 mục tiêu"** hoặc **"Tách thành nhiều dòng mục tiêu"** (tôn trọng trần `8` dòng/ngày) khi kéo chọn nhiều mục.
3. **A3 — 5 phút đọc đề & điền SBD khi Thi thật**: Vào thẳng màn hình Focus (Thi thật) ở trạng thái chờ sẵn (**chưa chạy giờ ngay**), hiện thẻ chọn **"Đọc đề & ghi SBD (5p, chỉnh được 3p/5p/10p)"** hoặc **"Vào làm bài ngay"**; hết 5p đọc đề tự phát chuông & tự động chuyển sang tính giờ làm bài chính thức.
4. **A4 — Đính kèm PDF / Nhiều ảnh đề thi (IndexedDB cục bộ + Cloud cho dữ liệu đã tách)**: Hỗ trợ cả **1 File PDF** lẫn **Nhiều ảnh chụp / `Ctrl+V`**. File đề gốc nặng lưu cục bộ bằng **IndexedDB** (`studyos_exam_papers_db_v1`), không đẩy binary lên Firestore hay file `.json` sao lưu; danh sách câu sai & câu lưu ý đã tách lưu ở `localStorage` (`studyos_exam_extracts_v1`) và đồng bộ Cloud qua doc riêng `exam_extracts` (tự chia mảnh `<= 700 KB`).
5. **A5 — AI Agent tách đề ngắn gọn, tiết kiệm token**: **Chỉ tách nguyên văn đề bài (KaTeX) + các phương án (nếu có) + đáp án đúng ngắn gọn** để xem lại nhanh, **không cần lời giải dài**. Chạy song song qua **Gemini API Key cục bộ** (hỗ trợ đính kèm PDF + nhiều ảnh) và chế độ dự phòng **Copy Prompt → Dán JSON (0đ)**.
6. **Phạm vi repo**: Chỉ chỉnh sửa `baobaby0612-bot/studyos-2027`, giữ nguyên 100% hợp đồng liên kết với `hsg_toan_tphcm`, `widget-bridge.js` và App Android Hybrid.

---

## Kiến trúc hệ sinh thái & Hợp đồng dữ liệu chung

```mermaid
flowchart TB
  subgraph P1["Phase 1: Motion & Aesthetics Polish"]
    MOTION["motion.js + motion.css<br/>Exit animation · Micro-stagger · Sliding Pills"]
    FOCUS_UI["pomodoro.css + focus-extras.js + music.js<br/>Flip Clock 3D · Ambient Swatches · Exam Coral Theme<br/>Việt hóa & Sửa cắt/tràn Drawers"]
  end

  subgraph P2["Phase 2: Multi-Link Drag Select"]
    GL["goals-link.js + goals-link.css<br/>Pointer Sweep/Drag-Select · Shift+Click<br/>Gộp 1 mục tiêu / Tách nhiều dòng"]
    TASK["app.js (#modal-task / #modal-task-view)<br/>linkedItems[] + sync masteryExamRef"]
  end

  subgraph P3["Phase 3: Exam Room 5m Prep"]
    ROOM["pomodoro.js + focus-extras.js<br/>examPhase: idle | staging | reading | active<br/>Phiếu thí sinh (Họ tên, SBD, Phòng)"]
  end

  subgraph P45["Phase 4 & 5: Exam Papers + Flagged + AI KaTeX"]
    EP["exam-papers.js + exam-papers.css<br/>IDB: studyos_exam_papers_db_v1 (PDF/Ảnh)<br/>LS: studyos_exam_extracts_v1"]
    SYNC["sync.js<br/>Firestore: exam_extracts (+ _c1.. <= 700 KB)"]
    AI["automation.js<br/>callGeminiJson(attachments[]) + Copy Prompt 0đ<br/>Lazy KaTeX 0.16.9 & PDF.js 3.11.174"]
    DETAIL["app.js (#modal-exam & #modal-exam-detail)<br/>⭐ Câu lưu ý · Xem câu sai/lưu ý KaTeX<br/>Ẩn/Hiện đáp án · Xem đề gốc"]
  end

  MOTION --> FOCUS_UI
  GL <--> TASK
  FOCUS_UI --> ROOM
  EP <--> SYNC
  EP <--> AI
  EP <--> DETAIL
  AI --> DETAIL
```

### Hợp đồng schema mở rộng (Tương thích ngược 100%)

#### 1. `state.pomodoro.settings` (Phase 1 & Phase 3)
```js
{
  // ...các trường hiện có...
  ambientIntensity: 100,       // 40..140 (%), độ rõ/sáng nền động Aurora/Sao đêm/Mưa nhẹ
  examReadMinutes: 5,          // 3 | 5 | 10 (phút đọc đề & ghi SBD)
  candidateProfile: {          // Thông tin thí sinh phòng thi thật
    fullName: '',
    sbd: '',
    room: '',
    rememberName: true         // Nhớ Họ tên mặc định cho lần thi sau
  }
}
```
- Trong `pomoRuntime` / `studyos_pomo_session`: bổ sung `examPhase: 'idle' | 'staging' | 'reading' | 'active'`, `examReadTotalSec`, `examReadRemainingSec`, `examReadStartedAt`, `examReadPendingTargetMins`.

#### 2. `state.goals[isoDate][i]` & `state.tasks[i]` (Phase 2)
```js
// Mục tiêu ngày (giữ trường `link` tương thích ngược = links[0] || null)
{
  id: 'g_...',
  text: '...',
  done: false,
  link: LinkItem | null,       // alias đồng bộ với links[0] || null
  links: LinkItem[]            // tối đa 10 liên kết/mục tiêu
}

// Nhiệm vụ học tập (giữ trường `masteryExamRef` tương thích ngược với mục exam đầu tiên nếu có)
{
  // ...các trường hiện có...
  linkedItems: LinkItem[],     // tối đa 12 chip Chuyên đề / Bộ đề / Đề thi
  masteryExamRef: { ... } | null
}
```
- Quy tắc an toàn `widget-bridge.js`: khi xuất `widget_snapshot`, giữ nguyên `subjectColor`/`linkLabel` từ `links[0] || link` và thêm `linkCount` gọn nhẹ để `< 100 KB`.

#### 3. `exam.scoring` & `exam.paperMeta` (Phase 4)
```js
// TN (toan / ly / hoa): thêm `flagged` theo từng phần, độc lập với `wrongs` (đánh dấu được cả câu làm ĐÚNG)
scoring.parts.p1.flagged = { '5': { note: 'May mắn khoanh đúng, cần xem lại CT' } };
scoring.parts.p2.flagged = { '2': { note: 'Ý c dễ nhầm dấu' } };
scoring.parts.p3.flagged = { '4': { note: 'Cách bấm máy nhanh' } };

// HSG (tự luận): thêm cờ `flagged` & `flagNote` trực tiếp trên từng phần tử questions[i]
scoring.questions[i].flagged = false;
scoring.questions[i].flagNote = '';

// Metadata nhẹ về file đề gốc cục bộ (binary nằm ở IndexedDB, không sync binary!)
exam.paperMeta = {
  hasLocalFile: true,          // trạng thái lúc lưu trên máy tạo
  fileKind: 'pdf' | 'images',  // 'pdf' | 'images'
  fileName: 'De-So-GD-1.pdf',
  pageCount: 4,
  updatedAt: 1766416000000
};
```

#### 4. IndexedDB & Firestore `exam_extracts` (Phase 4 & Phase 5)
- **IndexedDB cục bộ**: `DB_NAME = 'studyos_exam_papers_db_v1'`, objectStore `'papers'`, `keyPath: 'examId'`:
  ```js
  {
    examId: 'ex_...',
    kind: 'pdf' | 'images',
    fileName: '...',
    mimeType: 'application/pdf',
    pdfBlob: Blob | null,
    images: [{ id, name, mimeType, blob, width, height }],
    pageCount: 4,
    totalBytes: 1234567,
    updatedAt: 1766416000000
  }
  ```
  *Tuyệt đối KHÔNG đưa Blob/Base64 đề thi vào `state`, `localStorage`, file `.json` xuất ra hay Firestore.*
- **`localStorage` tách riêng**: `studyos_exam_extracts_v1` (`{ itemsByExamId, tombstones, updatedAt }`), đồng bộ 2 chiều qua document Firestore riêng `users/{uid}/studyos/exam_extracts` (tự động chia mảnh `exam_extracts_c1..` mỗi mảnh `<= 700 KB` giống mẫu `journal`), và nhúng qua field `examExtracts` khi Xuất/Nhập `.json` (tương thích ngược file cũ).
- **Schema mỗi bản ghi trích xuất (`itemsByExamId[examId]`)**:
  ```js
  {
    examId: 'ex_...',
    updatedAt: 1766416000000,
    sourceKind: 'gemini' | 'manual_json' | 'manual_edit',
    model: 'gemini-...',       // rỗng nếu thủ công
    questions: [
      {
        uid: 'p1_5',           // p1_<n> | p2_<n> | p3_<n> | hsg_<num>
        part: 'p1' | 'p2' | 'p3' | 'hsg',
        num: 5,
        label: 'Phần I · Câu 5',
        isWrong: true,
        isFlagged: true,
        userNote: '...',       // ghi chú lỗi/lưu ý lấy từ exam.scoring
        stemLatex: 'Cho hàm số $f(x) = ...$',
        options: ['A. ...', 'B. ...', 'C. ...', 'D. ...'], // hoặc ý a/b/c/d với p2, [] với p3/hsg
        answerShort: 'B'       // Đáp án đúng ngắn gọn (không lời giải dài!)
      }
    ]
  }
  ```

---

## Quy tắc bất biến xuyên suốt 6 Phases

1. **Tương thích ngược 100%**: Không đổi `STORAGE_KEY = 'studyos_2027_v1'`, không xóa/đổi tên field cũ (`link`, `masteryExamRef`, `scoring.parts.*.wrongs`, `scoring.questions`).
2. **Bảo toàn kích thước Firestore**: Mọi document `users/{uid}/studyos/*` luôn dưới `MAX_DOC_BYTES` (`850 KB`), riêng `exam_extracts` chia mảnh `<= 700 KB`.
3. **Bảo mật API Key & chống XSS**: Gemini API Key chỉ lưu ở `localStorage` (`studyos_gemini_api_key` / fallback `hsg_gemini_api_key`). Mọi text render HTML đi qua `escapeHtml(...)` trước khi để KaTeX tự render math node.
4. **Hiệu năng & Offline-First**: Nạp lười `KaTeX` và `PDF.js` qua CDN chỉ khi người dùng mở xem câu trích xuất / xử lý PDF; khi offline hoặc trong Android WebView bị chặn CDN, fail-soft hiển thị văn bản sạch dễ đọc và không gây lỗi Console.
5. **An toàn tiếng Việt (IME/VNI) & Modal Stack**: Mọi modal/ô nhập mới dùng `StudyOSModalStack` và `hardenVietnameseTextInputs()` / `bindImeSafeInput()`.
6. **Cache-busting & Quy trình Git**: Tăng `?v=N` trong `index.html` cho mọi file CSS/JS đã sửa, kiểm thử cả Desktop `1280×800` & Mobile `360×800`, đánh dấu `- [x]` trong file Megaplan này, cập nhật `AGENTS.md`, tự động `git commit` + `git push origin main` và in nguyên văn Prompt Phase kế tiếp.
