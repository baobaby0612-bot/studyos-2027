# Phase 5: AI Agent tách câu sai & câu lưu ý (Nguyên văn KaTeX + Đáp án đúng ngắn gọn) & Hiển thị trong Chi tiết đề

- **Phạm vi**: Kết nối **AI Agent** để tự động đọc file đề thi đính kèm (PDF hoặc nhiều ảnh chụp lưu trong IndexedDB ở Phase 4) và **chỉ trích xuất đúng các câu sai / câu đánh dấu `⭐ Lưu ý`** theo chuẩn gọn nhẹ, tiết kiệm token: **nguyên văn đề bài (công thức toán KaTeX) + các phương án (nếu có) + đáp án đúng ngắn gọn** (**không cần lời giải dài**). Hỗ trợ song song **Gemini API Key cục bộ** và chế độ dự phòng **Copy Prompt → Dán JSON (0đ)**. Hiển thị chi tiết đẹp mắt với **KaTeX lazy-load** ngay mỗi khi nhấn vào đề trong `Chuyên đề & Luyện đề` (`#modal-exam-detail`).
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn tất Phase 4 (`pme-phase-4-exam-paper-flagged-storage.md`).

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. **Nạp lười `KaTeX 0.16.9` & `PDF.js 3.11.174` (Zero startup cost, fail-soft offline)**:
   - Không nạp sẵn CDN KaTeX hay PDF.js khi mở trang — chỉ tải động khi người dùng mở xem câu trích xuất có công thức `$ ... $` hoặc khi cần đọc/hiển thị PDF.
   - Nếu đang offline hoặc bị chặn CDN (VD: trong Android WebView), fail-soft hiển thị văn bản toán gọn sạch, không bao giờ gây lỗi Console hay làm trắng modal.
2. **Mở rộng `callGeminiJson` hỗ trợ đa tệp đính kèm (`attachments[]`)**:
   - Trong `automation.js`, giữ nguyên tương thích 100% với lời gọi cũ (`imageBase64` + `mimeType`), đồng thời bổ sung tham số **`attachments: [{ mimeType, data }]`** để gửi trực tiếp **file PDF gốc** (`application/pdf`) hoặc **nhiều trang ảnh đề thi** (`image/jpeg`) trong 1 request Gemini duy nhất.
   - Nếu file PDF quá lớn (VD: `> 12 MB`), tự động fallback dùng `PDF.js` render ảnh các trang rõ nét vừa phải hoặc báo người dùng rõ ràng & gợi ý dùng **Copy Prompt → Dán JSON (0đ)** trên Gemini Web.
3. **AI Agent tách đúng câu Sai & câu Lưu ý — Ngắn gọn, tiết kiệm token**:
   - Xây dựng **`buildExtractQuestionsPrompt(exam, targetQuestions)`**:
     - Liệt kê đích danh từng câu cần tách (VD: `p1_5`, `p2_2`, `p3_4`, `hsg_3` kèm nhãn & lý do sai/lưu ý).
     - Ra chỉ thị nghiêm ngặt cho AI:
       - **Chỉ** trích xuất đúng những câu nằm trong danh sách yêu cầu (không tách cả đề gây tốn token).
       - Giữ nguyên văn đề bài tiếng Việt, bọc mọi công thức toán bằng `$ ... $` (inline) hoặc `$$ ... $$` (display) chuẩn KaTeX.
       - Với `p1` (Trắc nghiệm): kèm mảng `options: ["A. ...", "B. ...", "C. ...", "D. ..."]` và `answerShort: "B"`.
       - Với `p2` (Đúng/Sai): kèm `options: ["a) ...", "b) ...", "c) ...", "d) ..."]` và `answerShort: "a) Đúng, b) Sai, c) Đúng, d) Đúng"`.
       - Với `p3` (Trả lời ngắn) / `hsg` (Tự luận): `options: []` và `answerShort` là đáp số / kết quả ngắn gọn (tối đa 1–2 dòng, **không viết lời giải dài**).
   - Cung cấp 2 luồng sử dụng mượt mà ngay trong **`#modal-exam`** (sau khi có file đề + câu sai/lưu ý) lẫn **`#modal-exam-detail`**:
     1. **1 chạm `✨ AI tách N câu sai / lưu ý`** (dùng Gemini API Key cục bộ, hiện tiến trình rõ ràng, tự ghép `userNote`/`isWrong`/`isFlagged` và lưu vào `StudyOSExamPapers.upsertExtract`).
     2. **Chế độ 0đ `📋 Copy Prompt → Dán JSON`** (mở hộp dán JSON kết quả từ Gemini Web/ChatGPT, parse an toàn qua `StudyOSAuto.extractJsonFromText`, cho xem trước rồi lưu).
   - Cho phép người dùng **chỉnh sửa tay nhanh** 1 câu đã tách (đề bài, đáp án, ghi chú) hoặc **thêm câu thủ công** / **chạy lại AI** nếu chưa ưng ý.
4. **Hiển thị chi tiết đẹp mắt mỗi khi nhấn vào đề (`#modal-exam-detail` & `Chuyên đề & Luyện đề`)**:
   - Trong `#modal-exam-detail`:
     - Thêm section **`📑 Câu sai & Câu lưu ý đã tách (N)`** với chip lọc **`Tất cả | ❌ Sai | ⭐ Lưu ý`**, nút chung **`👁 Hiện hết đáp án / 🙈 Ẩn hết đáp án`**, nút `✨ AI tách lại`, nút `📋 Dán JSON`, và nút `📄 Xem đề gốc` (nếu máy này có file IndexedDB).
     - Mỗi thẻ câu (`.ep-q-card`) hiển thị: nhãn câu (`Phần I · Câu 5`), badge (`❌ Sai` / `⭐ Lưu ý`), ghi chú cá nhân của bạn (`userNote`), nguyên văn đề bài đã render **KaTeX**, các phương án A/B/C/D hoặc a/b/c/d gọn đẹp, nút **`👁 Xem đáp án`** (mặc định thu gọn để tự nhẩm lại trước khi xem!), và nút `✎ Sửa`.
     - Toàn bộ chuỗi người dùng / AI phải đi qua `escapeHtml(...)` **trước** khi gọi `katex.renderMathInElement` để chống XSS tuyệt đối.
   - Trên danh sách đề ở **`Chuyên đề & Luyện đề`** (`mastery.js`): gắn badge nhỏ tinh tế (VD: `📑 4` hoặc `⭐ 2`) trên thẻ đề đã có dữ liệu câu tách / câu lưu ý để dễ nhận biết.

---

## Đặc tả kỹ thuật chi tiết

### 1. `[MODIFY] automation.js`
- Mở rộng `callGeminiJson({ prompt, imageBase64, mimeType, attachments, ... })`:
  - Nếu `Array.isArray(attachments) && attachments.length > 0`, đẩy từng `{ inline_data: { mime_type, data } }` vào `parts` (hỗ trợ cả `application/pdf` lẫn `image/jpeg` / `image/png` / `image/webp`).
  - Vẫn giữ tương thích 100% với cách gọi cũ `{ imageBase64, mimeType }` (C1 Quét bảng điểm, C2 Tách mục lục, A3 Lịch học).
  - Thêm timeout / thông báo lỗi thân thiện khi file PDF quá lớn hoặc HTTP 413/400 (hướng dẫn chuyển sang Copy Prompt → Dán JSON).
- Expose `window.StudyOSAuto.callGeminiJson` để `exam-papers.js` gọi tái sử dụng (không nhân đôi logic gọi API/fallback model!).

### 2. `[MODIFY] exam-papers.js` & `exam-papers.css`
- **Lazy CDN loaders** (tương tự `window.HsgLazyLibs` của `hsg_toan_tphcm`, có cache Promise tránh nạp trùng):
  - `ensureKatexLoaded()`: nạp `katex@0.16.9` CSS + JS + `auto-render.min.js` từ `cdn.jsdelivr.net`; fallback `false` nếu offline/error.
  - `ensurePdfJsLoaded()`: nạp `pdf.js@3.11.174` từ `cdnjs.cloudflare.com`; fallback `false` nếu offline/error.
  - `renderMathInScope(el)`: đảm bảo an toàn sau `escapeHtml(...)`, cấu hình delimiter `$$`, `$`, `\(`, `\[`, `throwOnError: false`.
- **Prompt & Parser chuẩn hóa** (thuần logic, test trong `scripts/test-exam-papers.mjs`):
  - `buildExtractQuestionsPrompt(exam, targetQuestions)`: ngắn gọn, rõ schema JSON `{ "questions": [ { "uid", "stemLatex", "options", "answerShort" } ] }`, cấm viết lời giải dài.
  - `normalizeExtractedQuestionsResponse(parsedJson, targetQuestions)`:
    - Khớp câu trả về theo `uid` (fallback khớp theo `part + num` hoặc thứ tự tương ứng nếu AI trả lệch nhẹ chữ hoa/thường).
    - Tự đính kèm lại `isWrong`, `isFlagged`, `userNote`, `label` từ `targetQuestions` (không tin mù cờ AI trả về).
    - Cắt giới hạn hợp lý `stemLatex`, `options`, `answerShort` để luôn gọn nhẹ cho Cloud Sync.
- **Chuyển file IndexedDB → `attachments[]` cho Gemini**:
  - `prepareAttachmentsForGemini(examId)`:
    - Nếu là `images`: chuyển từng Blob ảnh sang Base64 (đã nén `<= 1600px` JPEG chất lượng tốt).
    - Nếu là `pdf`: nếu `<= 12 MB` chuyển trực tiếp `application/pdf` Base64; nếu `> 12 MB` thử render từng trang qua `PDF.js` (tối đa `10` trang đầu hoặc cảnh báo).
- **Modal/Dialog nội bộ trong `exam-papers.js`**:
  - `#modal-ep-manual-json`: nút `📋 Copy Prompt` + ô dán JSON kết quả từ Gemini Web/ChatGPT + nút `Kiểm tra & Lưu` (hỗ trợ cả `StudyOSModalStack` & `hardenVietnameseTextInputs`).
  - `#modal-ep-edit-question`: chỉnh sửa nhanh 1 câu đã tách (`stemLatex`, `options`, `answerShort`, `userNote`) có xem trước KaTeX.
- **Hiển thị trong `#modal-exam-detail`**:
  - `renderExamDetailExtractsSection(hostEl, exam)`: chip lọc, nút ẩn/hiện đáp án, nút chạy AI 1 chạm (có trạng thái loading `Đang đọc đề & tách N câu...`), nút dán JSON 0đ, thẻ câu KaTeX đẹp mắt, nút sửa/xóa câu.

### 3. `[MODIFY] app.js`, `mastery.js`, `index.html`
- **`app.js`**:
  - Trong `#modal-exam`: sau khi lưu đề có đính kèm file + có câu sai/lưu ý, hiện banner/toast gợi ý 1 chạm **`✨ Tách N câu sai / lưu ý bằng AI ngay`** (không chặn màn hình). Đồng thời đặt sẵn nút **`✨ Tách ngay bằng AI`** ngay trong khối đính kèm đề thi ở `#modal-exam` khi đang sửa đề đã lưu.
  - Trong `openExamDetailModal()`: gọi `window.StudyOSExamPapers?.renderExamDetailExtractsSection(...)` (tự động render KaTeX lười khi section có dữ liệu).
  - Bổ sung kiểm tra `exam-extracts` listener (`studyos:exam-extracts-changed`) để cập nhật badge nếu đang mở.
- **`mastery.js`**:
  - Hiển thị badge nhỏ `📑 N` / `⭐ M` cạnh thẻ đề trong danh sách **Lịch sử đề** & **Bộ đề** (chỉ đọc lightweight từ `StudyOSExamPapers.getExtractSummary(exam.id)`).
- **`index.html`**:
  - Tăng `?v=...` cho `exam-papers.js`, `exam-papers.css`, `automation.js`, `app.js`, `mastery.js`.

### 4. `[MODIFY] scripts/test-exam-papers.mjs`
- Bổ sung test cho:
  - `buildExtractQuestionsPrompt()` chứa đúng `uid`, nhãn câu sai/lưu ý, và yêu cầu không sinh lời giải dài.
  - `normalizeExtractedQuestionsResponse()` khớp `uid` chính xác, giữ nguyên cờ `isWrong/isFlagged/userNote` từ nguồn, xử lý JSON thừa/thiếu field an toàn.

---

## Kế hoạch kiểm thử (Verification)

1. **Kiểm tra cú pháp & Unit test**:
   ```bash
   node --check automation.js && node --check exam-papers.js && node --check app.js && node --check mastery.js
   node scripts/test-exam-papers.mjs
   ```
2. **Kiểm thử trình duyệt thực tế (`python3 -m http.server`) ở Desktop `1280×800` & Mobile `360×800`**:
   - Xác nhận khi **mới mở trang**: **0 request** tải `katex` hay `pdf.js`.
   - Mở `#modal-exam-detail` của đề có câu sai & câu lưu ý:
     - Test luồng **`📋 Copy Prompt → Dán JSON (0đ)`** với dữ liệu JSON mẫu chứa công thức KaTeX (`$\int_0^1 x^2\,dx$`, `$\frac{a+b}{2}$`, phương án `A..D`, `a..d`, đáp án ngắn gọn).
     - Xác nhận KaTeX được nạp lười và render công thức sắc nét, nút **`👁 Xem đáp án`** mặc định ẩn và bấm mở/đóng mượt.
     - Test chip lọc **`Tất cả | ❌ Sai | ⭐ Lưu ý`** và **`Hiện hết / Ẩn hết đáp án`**.
     - Test **chỉnh sửa nhanh 1 câu** và lưu → reload F5 vẫn giữ nguyên & xuất hiện badge `📑 N` trên `Chuyên đề & Luyện đề`.
   - Kiểm tra trường hợp mock payload XSS (`<img src=x onerror=alert(1)>`) trong `stemLatex`/`answerShort`: phải bị escape hoàn toàn, không thực thi JS.
   - Kiểm tra hồi quy C1 (Quét bảng điểm) & C2 (Tách mục lục) trong `automation.js` vẫn hoạt động chuẩn, **0 lỗi Console**, **0 tràn ngang** ở `360px`.

---

## Quy trình hoàn tất Phase 5
1. Đảm bảo sạch file tạm (`git status`).
2. Cập nhật `AGENTS.md` (ghi nhận `callGeminiJson` hỗ trợ `attachments[]`, nạp lười KaTeX/PDF.js, AI tách câu sai/lưu ý ngắn gọn + UI trong `#modal-exam-detail`).
3. Đánh dấu `[x]` Phase 5 trong `docs/plans/megaplan-polish-multilink-examroom-ai.md`.
4. Tự động `git commit` và `git push origin main`.
5. In nguyên văn **Prompt mở phiên mới của Phase 6 (Kiểm tra tổng toàn diện)** ở cuối câu trả lời.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 5 của lộ trình "Đại tu Animation & Focus Aesthetics, Gắn nhiều Chuyên đề/Đề (Kéo chọn), Phòng thi thật 5 phút đọc đề & AI Tách câu sai/lưu ý" theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-polish-multilink-examroom-ai.md và docs/plans/pme-phase-5-ai-question-extractor-katex.md.
2. Triển khai trọn vẹn Phase 5:
   - Mở rộng callGeminiJson trong automation.js hỗ trợ attachments[] (nhiều ảnh + PDF trực tiếp) và giữ nguyên 100% tương thích ngược cho C1/C2/A3; expose StudyOSAuto.callGeminiJson.
   - Hoàn thiện exam-papers.js & exam-papers.css: nạp lười KaTeX 0.16.9 & PDF.js 3.11.174 (0 request lúc mở trang, fail-soft khi offline), buildExtractQuestionsPrompt (CHỈ tách nguyên văn đề bài KaTeX + các phương án + đáp án đúng ngắn gọn, KHÔNG lời giải dài), normalizeExtractedQuestionsResponse, chạy AI 1 chạm từ file IndexedDB, chế độ 0đ Copy Prompt → Dán JSON (#modal-ep-manual-json), và chỉnh sửa nhanh từng câu (#modal-ep-edit-question).
   - Hiển thị section 📑 Câu sai & Câu lưu ý đã tách trong #modal-exam-detail (app.js): chip lọc Tất cả/Sai/Lưu ý, nút Ẩn/Hiện đáp án từng câu & toàn bộ, chống XSS (escapeHtml trước KaTeX), nút Xem đề gốc / Chạy lại AI; thêm badge 📑/⭐ trên thẻ đề ở mastery.js.
   - Bổ sung unit test prompt/parser vào scripts/test-exam-papers.mjs và tăng ?v=... trong index.html.
3. Kiểm thử đầy đủ: chạy node --check cho automation.js, exam-papers.js, app.js, mastery.js; chạy scripts/test-exam-papers.mjs; chạy HTTP server cục bộ kiểm tra thực tế trên Desktop 1280×800 & Mobile 360×800 (0 request KaTeX/PDF.js lúc khởi động, dán JSON KaTeX render đẹp, lọc Sai/Lưu ý, ẩn/hiện đáp án, chống XSS, sửa tay + F5 giữ nguyên, badge Chuyên đề, 0 lỗi Console, 0 tràn ngang).
4. Cập nhật AGENTS.md và đánh dấu [x] Phase 5 trong docs/plans/megaplan-polish-multilink-examroom-ai.md.
5. Tự động git commit và git push origin main, rồi in nguyên văn Prompt mở phiên của Phase 6 ở cuối câu trả lời.
```
