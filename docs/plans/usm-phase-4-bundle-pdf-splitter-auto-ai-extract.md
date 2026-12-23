# Phase 4: Đính kèm PDF toàn bộ Bộ đề / Chuyên đề, Quét tách trang từng đề & AI tự động trích ngầm mặc định

- **Phạm vi**: Cho phép đính kèm **file PDF lớn chứa toàn bộ nhiều đề** trực tiếp ở cấp **`Bộ đề` / `Chuyên đề`** (song song với cách đính kèm file từng đề lẻ hiện có); dùng `PDF.js` quét nhanh nhận diện số thứ tự & khoảng trang từng đề (cho sửa tay nếu lệch + gợi ý tạo thêm đề con nếu PDF nhiều đề hơn); liên kết với **AI tách câu sai & `⭐ Câu lưu ý`** (chỉ render/gửi đúng khoảng trang của đề đó sang Gemini); và bật **mặc định tự động chạy ngầm AI trích đề** ngay khi bấm lưu điểm đề có câu sai/lưu ý.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn tất Phase 3 (để dùng cài đặt `state.settings.autoAiExtractOnExamSave` từ Modal Cài đặt trung tâm).

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. **Đính kèm PDF lớn cấp `Bộ đề` / `Chuyên đề` (IndexedDB cục bộ)**:
   - Tái sử dụng IndexedDB `studyos_exam_papers_db_v1` (objectStore `papers`) hiện có bằng khóa phân biệt rõ:
     - Đề lẻ: `<examId>` (giữ nguyên 100% dữ liệu cũ).
     - Bộ đề / Chuyên đề: `node:<nodeId>`.
   - Tuyệt đối **không** đẩy binary PDF lên `localStorage`, `.json` hay Firestore.
   - Chỉ lưu metadata nhẹ `node.paperBundleMeta` (`fileName`, `fileSize`, `numPages`, `updatedAt`, `ranges[]`) trên node `exam_set` / `topic` trong `state.mastery` (đồng bộ Cloud bình thường qua doc `mastery`, giữ dung lượng cực nhỏ).
   - Nâng giới hạn kích thước cảnh báo khi chọn file PDF cấp bộ đề (VD: cho phép lưu file lớn 50–100+ MB tùy dung lượng ổ đĩa IndexedDB, hiển thị cảnh báo mềm nếu > 120 MB).
2. **Quét nhanh & Tách khoảng trang từng đề bằng `PDF.js` (`#modal-bundle-paper-manager`)**:
   - Nút **`📎 Tài liệu`** (hoặc badge nhỏ `📎 18 đề` khi đã gắn PDF) hiển thị gọn trên mỗi hàng `Bộ đề` và `Chuyên đề` trong `mastery.js`.
   - Khi tải file PDF lớn vào Bộ đề / Chuyên đề:
     - Chạy `scanBundlePdfBoundaries(pdfBlob, onProgress)` theo **lô 5 trang** (nhẹ RAM, có thanh tiến độ `Đang quét 15/72 trang...`, nút `Hủy`).
     - Nhận diện các tiêu đề bắt đầu đề bằng regex tiếng Việt chuẩn (`Đề số 01`, `ĐỀ SỐ 1`, `Đề 01`, `ĐỀ THI THỬ SỐ...`, `ĐỀ KIỂM TRA...`, `SỞ GD&ĐT...` kèm số hiệu; lọc header lặp giống nhau trên mọi trang).
     - Tự động ghép nối (map) các đề phát hiện được vào danh sách đề con hiện có của Bộ đề theo số thứ tự / tên tương ứng (`linkedExamNodeId`, `linkedExamId`).
     - Nếu PDF phát hiện **nhiều đề hơn** số đề con hiện có → hiện thanh gợi ý 1 chạm **`+ Tạo thêm N đề con còn thiếu`** (dùng `StudyOSMastery.generateBatchExams` hoặc `addNode`).
     - Nếu PDF là **file Scan (không có text layer)** → hiển thị thông báo rõ và cho phép chia nhanh theo số trang mỗi đề (`VD: 4 trang / đề`) hoặc chỉnh tay `Từ trang` – `Đến trang` cho từng đề.
   - Cho phép xem nhanh trang đầu (`Xem thử`) và **sửa tay `startPage` / `endPage` / đề liên kết** rồi lưu lại.
3. **Liên kết chặt chẽ với Xem đề gốc & AI tách câu sai / `⭐ Câu lưu ý`**:
   - Với 1 đề `exam`, hàm `resolveExamPaperSource(exam)` tìm theo thứ tự:
     1. Có file đính kèm riêng (`getPaperFile(exam.id)`) → dùng file riêng.
     2. Không có file riêng → tra `findParentBundleForExam(exam)` xem node `exam_set` / `topic` cha có `paperBundleMeta` + PDF `node:<nodeId>` trong IndexedDB không → dùng đúng khoảng trang `[startPage..endPage]` của đề đó!
   - `openPaperViewerModal(examId, examName, ...)` hỗ trợ mở thẳng file PDF Bộ đề cha và **chỉ hiển thị / cuộn tới đúng khoảng trang `[startPage..endPage]`** của đề đó (kèm nút nhỏ `Xem toàn bộ PDF`).
   - `prepareAttachmentsForGemini(examId, opts)` mở rộng tham số `pageRange: { startPage, endPage }`:
     - Khi dùng file PDF Bộ đề cha có `pageRange`, **chỉ render đúng các trang `startPage..endPage`** thành ảnh JPEG chất lượng đọc rõ (`scale: 1.5`, `quality: 0.82`) để gửi sang Gemini — chạy nhanh, tiết kiệm token và xử lý tốt file PDF gốc rất lớn!
     - Khi dùng file PDF riêng của đề lớn (> 12 MB), nâng trần an toàn render hợp lý (`maxPages: 12`).
   - Trong `#modal-exam-detail`, nếu đề dùng nguồn PDF từ Bộ đề cha thì hiện rõ dòng chú thích nhỏ: `📎 Lấy từ Bộ đề Cuối kì 1 (tr. 5–8)`.
4. **Mặc định tự động trích ngầm câu sai / lưu ý khi lưu điểm (`app.js`)**:
   - Đọc cài đặt `state.settings.autoAiExtractOnExamSave !== false` (mặc định **`true`**).
   - Trong `#form-exam` (khi thêm/sửa điểm đề thi):
     - Thêm 1 checkbox nhỏ gọn (mặc định tích sẵn khi `autoAiExtractOnExamSave === true`): `✨ Tự động trích câu sai/lưu ý bằng AI sau khi lưu`.
     - Khi bấm **Lưu đề**:
       - Đóng modal ngay (không chặn thao tác của người dùng).
       - Nếu đề có ít nhất 1 câu sai hoặc `⭐ Câu lưu ý` **và** người dùng đã tích checkbox **và** đã có Gemini API key **và** có nguồn tài liệu (file riêng hoặc `pageRange` từ Bộ đề cha):
         - Chạy ngầm `runAiExtractForExam(savedExam, { silentIfNoSource: true })`.
         - Hiện Toast nhẹ `⏳ Đang tự động trích N câu sai/lưu ý từ tài liệu...`, xong báo `✨ Đã tự động trích xong N câu!` và tự làm mới `#modal-exam-detail` (nếu đang mở) + badge `📑` trên `mastery.js`.
         - Nếu chưa có Gemini key hoặc chưa gắn tài liệu: **im lặng bỏ qua** (không bắn popup lỗi làm phiền).

---

## Đặc tả kỹ thuật chi tiết

### 1. `[MODIFY] mastery-store.js`
- Trong `normalizeNode(node)`: bảo toàn trường tùy chọn `paperBundleMeta` (sanitize `fileName`, `fileSize`, `numPages`, `updatedAt`, `ranges[]` với `startPage >= 1`, `endPage >= startPage`).
- Thêm helper:
  - `setNodePaperBundleMeta(subjectId, nodeId, meta)` (phát `studyos:mastery-changed` & `saveState()`).
  - `clearNodePaperBundleMeta(subjectId, nodeId)`.
  - `findBundleMetaForExam(exam)` — tìm ngược từ `exam.masteryRef` hoặc duyệt `state.mastery` tìm node cha có `ranges[]` khớp `exam.id` hoặc `exam.masteryRef.examNodeId`.

### 2. `[MODIFY] exam-papers.js` & `exam-papers.css`
- Thêm helper khóa node:
  - `getBundleKey(nodeId)` → `'node:' + String(nodeId)`.
  - `saveBundlePaperFile(nodeId, fileOrBlob)` / `getBundlePaperFile(nodeId)` / `hasBundlePaperFile(nodeId)` / `deleteBundlePaperFile(nodeId)` dùng lại `savePaperFile`/`getPaperFile`/`hasPaperFile`/`deletePaperFile` (tăng `MAX_PDF_BYTES_BUNDLE = 150 * 1024 * 1024`, giữ nguyên bảo vệ cho file đề lẻ).
- Thêm **`scanBundlePdfBoundaries(pdfBlob, { onProgress, signal })`**:
  - Nạp lười `PDF.js` qua `ensurePdfJsLoaded()`.
  - Đọc text từng trang theo lô 5 trang (`Promise.all` mỗi lô, nhả CPU giữa lô để không đơ UI).
  - Loại bỏ dòng header/footer lặp giống nhau trên > 40% số trang để tránh nhầm.
  - Phát hiện mốc bắt đầu đề mới (regex số đề tiếng Việt `ĐỀ (?:SỐ|THI|KIỂM TRA|LUYỆN|THAM KHẢO|MINH HỌA)?\s*(?:SỐ\s*)?(\d{1,3})\b` ở vùng 35% đầu trang, kiểm tra số đề không bị nhảy lùi vô lý).
  - Trả về `{ numPages, isLikelyScan, detectedRanges: [{ index, label, startPage, endPage }] }`.
- Thêm **`resolveExamPaperSource(exam)`**: trả về `{ kind: 'exam' | 'bundle' | 'none', key, pageRange, bundleNode, bundleMeta }`.
- Mở rộng **`renderPdfPagesToAttachments(pdfBlob, maxPagesOrOpts)`** hỗ trợ `{ startPage, endPage, maxPages, scale, quality }` để chỉ render đúng các trang của 1 đề khi đọc từ PDF Bộ đề cha.
- Cập nhật **`prepareAttachmentsForGemini(examOrId, opts)`** nhận cả `exam` object hoặc `examId` string để tự resolve nguồn PDF Bộ đề cha + `pageRange`.
- Thêm **`openBundlePaperManagerModal(subjectId, nodeId)`** (`#modal-bundle-paper-manager`):
  - Chọn / kéo-thả / thay / gỡ file PDF toàn bộ Bộ đề.
  - Thanh tiến độ quét trang, công cụ chia đều `N trang / đề` (cho PDF scan), bảng chỉnh sửa `Nhãn đề` · `Từ trang` · `Đến trang` · `Gắn vào đề con` · nút `👁 Xem thử`.
  - Nút **`+ Tạo thêm N đề con còn thiếu`** nếu số đề trong PDF > số đề con hiện có.
  - Tương thích `StudyOSModalStack`, hiệu ứng đóng mượt, Mobile `360px` cuộn ngang bảng gọn không tràn trang.
- Mở rộng **`openPaperViewerModal`** nhận `{ pageRange, fullTitle }` để chỉ render/cuộn đúng phạm vi trang `[startPage..endPage]` khi xem từ đề con.
- Cập nhật **`renderExamDetailExtractsSection()`**: hiển thị nguồn tài liệu (`File riêng` vs `Từ Bộ đề ... tr. X–Y`), cho phép bấm `✨ AI Tách câu sai/lưu ý` ngay cả khi đề chỉ dùng PDF Bộ đề cha.

### 3. `[MODIFY] mastery.js` & `app.js`
- Trong `mastery.js`:
  - Thêm nút nhỏ `📎` (hoặc `📎 Tài liệu` / badge `📎 N đề` nếu đã có `paperBundleMeta`) trên hàng `exam_set` (và menu/hàng `topic` có thể đính kèm tài liệu cả chuyên đề). Bấm vào mở `StudyOSExamPapers.openBundlePaperManagerModal(subjectId, nodeId)`.
  - Cập nhật badge `📑` cho đề con nếu đề có file riêng **hoặc** có ánh xạ trong PDF Bộ đề cha.
- Trong `app.js` (`#form-exam` & submit handler):
  - Thêm checkbox `#exam-auto-ai-extract` (mặc định tích theo `state.settings.autoAiExtractOnExamSave !== false`).
  - Sau `commitDraftPaper(payload.id)` và `dispatchEvent('studyos:exam-saved')`: gọi `maybeAutoRunAiExtract(payload)` chạy ngầm (non-blocking, chống bắn lỗi khó chịu nếu chưa có key hoặc chưa có tài liệu).
- Tăng `?v=N` trong `index.html` cho `exam-papers.js`, `exam-papers.css`, `mastery-store.js`, `mastery.js`, `app.js`.

---

## Kế hoạch kiểm thử (Verification)

1. **Cú pháp & Unit test**:
   ```bash
   node --check exam-papers.js && node --check mastery-store.js && node --check mastery.js && node --check app.js
   node scripts/test-exam-papers.mjs
   node scripts/test-mastery-upgrade.mjs
   ```
   (Bổ sung unit test trong `scripts/test-exam-papers.mjs` cho `buildBundleRangeMap`, lọc khoảng trang `pageRange`, `findBundleMetaForExam` và tương thích `paperBundleMeta`.)
2. **Kiểm thử trình duyệt thực tế (`python3 -m http.server`) ở Desktop `1280×800` & Mobile `360×800`**:
   - Tạo 1 file PDF tổng hợp nhiều đề (VD: 12 trang, 3 đề × 4 trang có tiêu đề `ĐỀ SỐ 01`, `ĐỀ SỐ 02`, `ĐỀ SỐ 03` + header lặp).
   - Mở `Bộ đề Cuối kì 1` → bấm `📎` → tải PDF 12 trang vào → xác nhận `PDF.js` quét & tách đúng 3 khoảng trang `1–4`, `5–8`, `9–12` (không bị nhầm header lặp), cho sửa tay và gợi ý tạo thêm đề nếu thiếu.
   - Xác nhận file PDF lưu vào IndexedDB khóa `node:<nodeId>`, **không** phình `localStorage` (`state.mastery` chỉ giữ metadata nhẹ vài trăm byte).
   - Mở 1 đề con (`Đề số 02`) → bấm `Xem đề gốc` → xác nhận chỉ hiện trang `5–8` từ PDF Bộ đề cha.
   - Kiểm tra checkbox `✨ Tự động trích câu sai/lưu ý bằng AI` mặc định tích sẵn trong `#modal-exam`; mock/chạy thử hàm `prepareAttachmentsForGemini` xác nhận chỉ tạo ảnh JPEG cho đúng trang `5–8` (4 ảnh, không render cả 12 trang).
   - Khi chưa có Gemini key → lưu đề vẫn mượt, không hiện popup lỗi.
   - **0 lỗi Console**, **0 tràn ngang** trên Mobile `360×800`.

---

## Quy trình hoàn tất Phase 4
1. Kiểm tra `git status` sạch file tạm.
2. Cập nhật `AGENTS.md` (bổ sung mô tả `node:<nodeId>`, `paperBundleMeta`, `autoAiExtractOnExamSave` và `#modal-bundle-paper-manager`).
3. Đánh dấu `[x]` Phase 4 trong `docs/plans/megaplan-ux-settings-music-tree-bundle-ai.md`.
4. Tự động `git commit` và `git push origin main`.
5. In nguyên văn **Prompt mở phiên mới của Phase 5** ở cuối câu trả lời.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 4 của lộ trình "Sửa nút Nhạc, Cây chọn Mục tiêu, Gọn Thi thật, Cài đặt Trung tâm & PDF Bộ đề + AI Tự động trích" theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-ux-settings-music-tree-bundle-ai.md và docs/plans/usm-phase-4-bundle-pdf-splitter-auto-ai-extract.md.
2. Thực hiện trọn vẹn Phase 4:
   - Mở rộng exam-papers.js & exam-papers.css: lưu PDF lớn cấp Bộ đề/Chuyên đề trong IndexedDB (khóa node:<nodeId>), hàm scanBundlePdfBoundaries() quét nhanh lô 5 trang bằng PDF.js (lọc header lặp, hỗ trợ PDF scan chia đều trang), modal #modal-bundle-paper-manager chỉnh khoảng trang + gợi ý tạo thêm đề con, resolveExamPaperSource() ưu tiên file riêng rồi tới Bộ đề cha theo pageRange, và prepareAttachmentsForGemini() chỉ render đúng [startPage..endPage].
   - Mở rộng mastery-store.js (paperBundleMeta, findBundleMetaForExam) và mastery.js (nút 📎 Tài liệu trên Bộ đề / Chuyên đề).
   - Trong app.js (#form-exam): mặc định bật tự động trích ngầm AI khi lưu đề có câu sai/lưu ý (state.settings.autoAiExtractOnExamSave !== false, checkbox mặc định tích, im lặng bỏ qua nếu chưa có key hoặc tài liệu).
   - Tăng ?v=N trong index.html cho mọi file CSS/JS đã sửa.
3. Chạy node --check, node scripts/test-exam-papers.mjs, node scripts/test-mastery-upgrade.mjs và kiểm thử trình duyệt thật với PDF nhiều đề tổng hợp (Desktop 1280×800 & Mobile 360×800), đảm bảo 0 lỗi Console, 0 tràn ngang.
4. Cập nhật AGENTS.md, đánh dấu [x] Phase 4 trong Megaplan, tự động git commit và git push origin main.
5. In nguyên văn Prompt mở phiên mới của Phase 5 ở cuối câu trả lời.
```
