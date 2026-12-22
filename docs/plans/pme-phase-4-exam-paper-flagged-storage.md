# Phase 4: Đánh dấu `⭐ Câu lưu ý`, Đính kèm Đề thi (PDF / Nhiều ảnh · IndexedDB) & Kho đồng bộ Cloud `exam_extracts`

- **Phạm vi**: Nâng cấp `#modal-exam` để đánh dấu **`⭐ Câu lưu ý`** cho từng câu (cả TN Phần I/II/III — kể cả câu làm đúng — lẫn HSG Tự luận), cho phép **đính kèm đề thi gốc** (1 File PDF hoặc nhiều ảnh chụp / dán `Ctrl+V` có sắp thứ tự & xem thumbnail); tạo module mới **`exam-papers.js`** + **`exam-papers.css`** quản lý **IndexedDB `studyos_exam_papers_db_v1`** (chỉ lưu file đề nặng cục bộ trên máy, tuyệt đối không đẩy binary lên Firestore hay `.json`) và kho **`studyos_exam_extracts_v1`** đồng bộ 2 chiều Firestore qua document riêng **`exam_extracts`** (tự chia mảnh `exam_extracts_c* <= 700 KB`) + Xuất/Nhập `.json`.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn tất Phase 1–3 (`megaplan-polish-multilink-examroom-ai.md`).

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. **Đánh dấu `⭐ Câu lưu ý` cho từng câu trong `#modal-exam`**:
   - Với **Trắc nghiệm (`toan / ly / hoa`)**:
     - Phần I & Phần III: ngay trong lưới số câu (`1..12`, `1..6`) và danh sách chi tiết, hỗ trợ đánh dấu **`⭐ Lưu ý`** độc lập với trạng thái Sai/Đúng (VD: nhấn icon `★` bên cạnh hoặc bật công tắc `Chế độ gắn sao ⭐` để chạm đánh dấu nhanh câu làm đúng nhưng hay/suýt sai/cần xem lại), kèm ô ghi chú ngắn.
     - Phần II (Đúng/Sai): mỗi câu `1..4` có nút `⭐` riêng (kể cả khi `4/4 ý` vẫn bật được) kèm ô ghi chú ngắn.
   - Với **HSG Tự luận (`hsg`)**: mỗi hàng câu/phần (`q`) có nút `⭐` bật/tắt (`flagged: boolean`) kèm ô ghi chú `flagNote` (hoặc tái sử dụng `note` thông minh nếu câu đã mất điểm).
   - Helper chung `extractFlaggedItemsFromExam(exam)` và **`extractTargetQuestionsForAI(exam)`** (hợp nhất danh sách câu **Sai** ∪ **Lưu ý**, khử trùng theo `uid = p1_<n> | p2_<n> | p3_<n> | hsg_<num>`).
2. **Đính kèm Đề thi gốc ngay trong `#modal-exam` (PDF & Nhiều ảnh / `Ctrl+V`)**:
   - Thêm khối **`.ep-paper-box`** gọn đẹp trong `#modal-exam`:
     - Chọn tải **1 File PDF** (giới hạn khuyến nghị `<= 25 MB`) hoặc **Nhiều ảnh chụp** (JPG/PNG/WEBP, hỗ trợ kéo thả vào dropzone và **dán ảnh `Ctrl+V`** trực tiếp khi `#modal-exam` đang mở!).
     - Với nhiều ảnh: hiển thị lưới thumbnail nhỏ có thứ tự trang (`Trang 1, 2, ...`), nút `◀` / `▶` sắp xếp, nút `×` xóa từng trang, và nút **`+ Thêm trang ảnh`**.
     - Với PDF: hiển thị thẻ file gọn (tên file, dung lượng, số trang nếu đọc được, nút **`👁 Xem đề`**, nút **`Đổi PDF`**, nút **`× Gỡ file`**).
   - Lưu file gốc **100% cục bộ bằng IndexedDB `studyos_exam_papers_db_v1`** (store `'papers'`, `keyPath: 'examId'`), **không** nhúng Base64/Blob vào `state`, `localStorage`, `.json` hay Firestore.
   - Lưu metadata nhẹ `exam.paperMeta = { hasLocalFile, fileKind, fileName, pageCount, updatedAt }` trên object đề thi (để trên thiết bị khác vẫn biết đề này đã từng được đính kèm file trên máy gốc).
   - **Dọn dẹp an toàn**: khi xóa 1 đề thi (`deleteExam`), tự động xóa luôn file IndexedDB tương ứng (nếu có) và ghi tombstone vào `exam_extracts` (nếu có dữ liệu câu đã tách).
3. **Kho `studyos_exam_extracts_v1` & Đồng bộ Cloud `exam_extracts` (Chia mảnh `<= 700 KB`)**:
   - Tạo `exam-papers.js` expose **`window.StudyOSExamPapers`** (+ `module.exports` cho Node test), theo đúng kiến trúc độc lập của `journal-store.js` & `finance-store.js`.
   - Lưu `localStorage` tại key **`studyos_exam_extracts_v1`**: `{ itemsByExamId, tombstones, updatedAt }`.
   - Phát sự kiện `studyos:exam-extracts-changed` (bỏ qua `detail.kind === 'remote'`).
   - Trong `sync.js`: đồng bộ 2 chiều document **`users/{uid}/studyos/exam_extracts`** (+ chia mảnh **`exam_extracts_c1..`** mỗi mảnh **`<= 700 KB`**, hỗ trợ cả **Web Firebase SDK** lẫn **Native Bridge Sync Mode** của Android App, chống lặp theo `updatedAt` + `clientId`, merge theo `examId` + `updatedAt` và xóa bằng `tombstones`).
   - Nhúng tương thích ngược qua field `examExtracts` khi **Xuất / Nhập `.json`** trong `app.js` (file `.json` cũ không có field này vẫn nhập bình thường 100%).
4. **Sẵn sàng đầu vào cho AI Agent (Phase 5)**:
   - Ngay trong `#modal-exam-detail`, nếu đề có câu sai hoặc câu lưu ý, hiển thị badge/section **Câu đánh dấu lưu ý (`⭐`)** tách bạch đẹp mắt (chưa cần gọi AI ở Phase 4 — phần AI + KaTeX sẽ nối vào ở Phase 5).

---

## Đặc tả kỹ thuật chi tiết

### 1. `[NEW] exam-papers.js` & `[NEW] exam-papers.css`
- **Hằng số & Store**:
  - `IDB_NAME = 'studyos_exam_papers_db_v1'`, `IDB_VERSION = 1`, `IDB_STORE = 'papers'`.
  - `EXTRACTS_STORAGE_KEY = 'studyos_exam_extracts_v1'`, `MAX_CHUNK_BYTES = 700 * 1024`.
- **IndexedDB API** (fail-soft nếu trình duyệt private mode không hỗ trợ IDB):
  - `savePaperFile(examId, record)` (tự nén nhẹ ảnh > `1800px` sang JPEG `0.85` giữ chữ toán sắc nét, không làm phình ổ đĩa; giữ nguyên binary PDF).
  - `getPaperFile(examId)` → `{ examId, kind, fileName, mimeType, pdfBlob, images, pageCount, totalBytes, updatedAt } | null`.
  - `hasPaperFile(examId)` → `Promise<boolean>`.
  - `deletePaperFile(examId)`.
  - `listPaperMetaSummary()` → map `{ [examId]: { kind, fileName, pageCount, totalBytes } }`.
- **Extracts Store API** (thuần logic, test được trong Node):
  - `ensureExtractsState()` / `getExtract(examId)` / `upsertExtract(examId, record, opts)` / `deleteExtract(examId, opts)`.
  - `getExtractsSyncSnapshot()` / `mergeRemoteExtracts(remoteData)` (merge theo `examId` dựa trên `updatedAt` và `tombstones`).
  - `exportExtractsData()` / `importExtractsData(raw)`.
  - `packExtractsIntoChunks(payload, maxBytes)` (tách theo `examId` đảm bảo mọi mảnh `<= 700 KB` UTF-8) & `unpackExtractsChunks(baseDoc, chunkDocs)`.
- **Helper Flagged / Target Questions**:
  - `normalizeScoringFlags(scoring, subject)`: bảo đảm `flagged` luôn là object/boolean hợp lệ cho cả dữ liệu cũ.
  - `extractFlaggedItems(exam)`: trả mảng `{ uid, part, num, label, note, isWrong }`.
  - `extractTargetQuestions(exam)`: hợp nhất câu sai + câu lưu ý, khử trùng theo `uid`, sắp xếp chuẩn thứ tự (`p1 → p2 → p3 → hsg`, tăng dần theo `num`).
- **UI Helpers cho `#modal-exam`**:
  - `renderPaperAttachmentSection(containerEl, draftState)`: quản lý drag-drop, chọn PDF/nhiều ảnh, dán `Ctrl+V`, đổi thứ tự ảnh, gỡ file, nút `👁 Xem đề` (mở `#modal-exam-paper-viewer` xem PDF bằng `<iframe/object>` blob URL hoặc xem gallery ảnh phóng to).
  - `commitDraftPaper(examId)` / `resetDraftPaper(examId)` (giữ nháp an toàn trong RAM khi người dùng đang thêm đề mới chưa có `examId`, chỉ ghi vào IndexedDB khi bấm `Lưu kết quả`).

### 2. `[MODIFY] app.js`, `index.html`, `sync.js`
- **`app.js`**:
  - Trong `createEmptyScoring(sub)` & `openExamModal()`: bổ sung `flagged: {}` cho `p1/p2/p3` (TN) và `flagged: false, flagNote: ''` cho `questions[i]` (HSG).
  - Trong `renderScoringEditor()`:
    - Thêm công tắc chế độ chọn **`❌ Câu sai` | `⭐ Câu lưu ý`** trên lưới câu Phần I & III (hoặc icon sao nhỏ góc trên phải từng ô `.q-btn.is-flagged`) để thao tác cực nhanh không rối mắt.
    - Thêm nút `⭐` bên cạnh từng câu Phần II & từng hàng HSG Tự luận.
    - Khi bật `⭐` cho câu chưa mất điểm, hiện dòng nhập ghi chú lưu ý ngắn (`flagNote`).
  - Trong `#modal-exam`: gắn container `#exam-paper-attach-host` ngay dưới phần điểm (trước hoặc ngay trong `.reflection-section`).
  - Khi submit `#form-exam`: lưu `paperMeta` (nếu có file nháp hoặc file đang gắn), gọi `StudyOSExamPapers.commitDraftPaper(savedExam.id)`.
  - Khi xóa đề: gọi `StudyOSExamPapers.deletePaperFile(examId)` và `StudyOSExamPapers.deleteExtract(examId)`.
  - Trong `openExamDetailModal()`: thêm section hiển thị danh sách **Câu đánh dấu lưu ý (`⭐`)** tách rõ (kèm trạng thái đã làm đúng hay mất điểm) và nút **`📄 Xem đề gốc`** (nếu có file trong IndexedDB máy này).
  - Trong Xuất/Nhập `.json`: nhúng `examExtracts: StudyOSExamPapers.exportExtractsData()` khi xuất, và gọi `StudyOSExamPapers.importExtractsData(parsed.examExtracts)` khi nhập (bỏ qua an toàn nếu file cũ không có field này).
- **`sync.js`**:
  - Đẩy `exam_extracts` (debounce `900ms` khi nghe `studyos:exam-extracts-changed`, tự chia mảnh `exam_extracts_c1.. <= 700 KB`) theo đúng mẫu `journal` / `finance_*`.
  - Bổ sung kéo & lắng nghe `exam_extracts` (+ mảnh `c*`) trong cả `startCloudSync()` lẫn Native Bridge Sync Mode (`pullAllDocs`).
  - Tuyệt đối KHÔNG chạm vào `calendar`, `exams`, `pomodoro`, `mastery`, `resources`, `hsg_*`.
- **`index.html`**:
  - Gắn `<link rel="stylesheet" href="exam-papers.css?v=1" />` (trước `mobile.css`) và `<script src="exam-papers.js?v=1"></script>` (sau `app.js`, trước `sync.js`).
  - Tăng `?v=...` cho `app.js`, `sync.js`.

### 3. `[NEW] scripts/test-exam-papers.mjs`
- Unit test chạy bằng `node scripts/test-exam-papers.mjs`:
  - Kiểm tra `extractFlaggedItems` & `extractTargetQuestions` trên cả đề **TN (`toan/ly/hoa`)** và **HSG (`hsg`)**, gồm cả trường hợp câu vừa sai vừa gắn sao (không trùng), câu làm đúng nhưng gắn sao.
  - Kiểm tra tương thích ngược đề cũ chưa có `flagged` / `paperMeta`.
  - Kiểm tra `mergeRemoteExtracts` (merge theo `updatedAt`, xóa qua `tombstones`).
  - Kiểm tra `packExtractsIntoChunks` / `unpackExtractsChunks` với payload lớn > `700 KB` (đảm bảo mọi mảnh `<= 700 KB` UTF-8 và tái tạo lại không mất dữ liệu).

---

## Kế hoạch kiểm thử (Verification)

1. **Kiểm tra cú pháp & Unit test**:
   ```bash
   node --check exam-papers.js && node --check app.js && node --check sync.js
   node scripts/test-exam-papers.mjs
   node scripts/test-mastery-upgrade.mjs
   node scripts/test-goals-journal.mjs
   ```
2. **Kiểm thử trình duyệt thực tế (`python3 -m http.server`) ở Desktop `1280×800` & Mobile `360×800`**:
   - Mở `#modal-exam` (cả **Toán TN** và **HSG Toán**): đánh dấu `⭐ Câu lưu ý` cho 1 câu **đúng** và 1 câu **sai**, ghi chú ngắn.
   - Đính kèm **2 ảnh chụp / `Ctrl+V`**: kiểm tra lưới thumbnail, đổi thứ tự ảnh `◀`/`▶`, xóa ảnh, Lưu → mở lại `#modal-exam-detail` thấy section **`⭐ Câu lưu ý`**, nhấn **`📄 Xem đề gốc`** mở viewer sắc nét.
   - Đính kèm **1 File PDF**: kiểm tra lưu IndexedDB, reload F5 vẫn mở xem được PDF bình thường, `localStorage` (`studyos_2027_v1`) **không** chứa dữ liệu binary PDF.
   - Xóa đề → xác nhận file IndexedDB của đề đó được dọn sạch.
   - Kiểm tra Xuất/Nhập `.json` (file cũ không có `examExtracts` vẫn nhập sạch, file mới có `examExtracts` khôi phục đầy đủ), **0 lỗi Console**, **0 tràn ngang** ở `360px`.

---

## Quy trình hoàn tất Phase 4
1. Đảm bảo sạch file tạm (`git status`).
2. Cập nhật `AGENTS.md` (thêm `exam-papers.js`, `exam-papers.css`, `scripts/test-exam-papers.mjs`, key `studyos_exam_papers_db_v1`, `studyos_exam_extracts_v1`, doc Firestore `exam_extracts`).
3. Đánh dấu `[x]` Phase 4 trong `docs/plans/megaplan-polish-multilink-examroom-ai.md`.
4. Tự động `git commit` và `git push origin main`.
5. In nguyên văn **Prompt mở phiên mới của Phase 5** ở cuối câu trả lời.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 4 của lộ trình "Đại tu Animation & Focus Aesthetics, Gắn nhiều Chuyên đề/Đề (Kéo chọn), Phòng thi thật 5 phút đọc đề & AI Tách câu sai/lưu ý" theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-polish-multilink-examroom-ai.md và docs/plans/pme-phase-4-exam-paper-flagged-storage.md.
2. Triển khai trọn vẹn Phase 4:
   - Tạo exam-papers.js (window.StudyOSExamPapers + module.exports) & exam-papers.css: IndexedDB studyos_exam_papers_db_v1 lưu PDF / nhiều ảnh đề thi cục bộ (tuyệt đối KHÔNG đẩy binary vào state/localStorage/.json/Firestore), và kho studyos_exam_extracts_v1 kèm chunking <= 700 KB + tombstones/merge.
   - Nâng cấp #modal-exam (app.js): bổ sung đánh dấu ⭐ Câu lưu ý độc lập cho từng câu (cả TN Phần I/II/III kể cả câu đúng lẫn HSG Tự luận) và khung đính kèm đề thi (PDF, nhiều ảnh, dán Ctrl+V, đổi thứ tự trang, xem trước, xóa) lưu IndexedDB khi submit & dọn sạch khi xóa đề.
   - Hiển thị section ⭐ Câu lưu ý và nút 📄 Xem đề gốc (mở viewer ảnh/PDF) trong #modal-exam-detail.
   - Tích hợp đồng bộ 2 chiều Firestore doc riêng exam_extracts (+ mảnh exam_extracts_c* <= 700 KB) trong sync.js (cả Web SDK lẫn Native Bridge) và Xuất/Nhập .json tương thích ngược trong app.js.
   - Tạo unit test scripts/test-exam-papers.mjs, gắn CSS/JS và tăng ?v=... trong index.html.
3. Kiểm thử đầy đủ: chạy node --check cho exam-papers.js, app.js, sync.js; chạy scripts/test-exam-papers.mjs; kiểm thử trình duyệt thực tế trên Desktop 1280×800 & Mobile 360×800 (gắn sao câu đúng/sai, đính kèm PDF & nhiều ảnh Ctrl+V, F5 giữ file IDB, localStorage không chứa binary, xem đề gốc, xóa đề dọn IDB, Xuất/Nhập JSON, 0 lỗi Console, 0 tràn ngang).
4. Cập nhật AGENTS.md và đánh dấu [x] Phase 4 trong docs/plans/megaplan-polish-multilink-examroom-ai.md.
5. Tự động git commit và git push origin main, rồi in nguyên văn Prompt mở phiên của Phase 5 ở cuối câu trả lời.
```
