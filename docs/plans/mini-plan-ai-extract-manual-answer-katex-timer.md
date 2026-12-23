# Kế hoạch nhỏ: Tự động tách AI sau khi nhập điểm, Đáp án thủ công, Chuẩn hóa KaTeX/LaTeX & Kích thước Timer Thi thật

> **Phạm vi**: Chỉ repo `studyos-2027`.
> **Trạng thái**: ✅ Đã hoàn tất (đã kiểm thử Syntax, 16/16 unit tests & Browser QA Desktop/Mobile).
> **Nguyên tắc an toàn**: Tương thích ngược 100% với `studyos_2027_v1`, `studyos_exam_extracts_v1`, Firestore `exam_extracts` (`<= 700 KB/mảnh`) và file sao lưu `.json`; không làm vỡ VNI (`hardenVietnameseTextInputs`); đảm bảo responsive Desktop (`1280×800`) và Mobile (`360px` / `390px`).

---

## Mục tiêu (4 hạng mục gọn nhẹ)

1. **Tự động tách AI ngầm ngay khi Lưu kết quả đề + Hiển thị tiến độ trực tiếp**: Không cần bấm tay nút `✨ AI tách...` sau khi nhập điểm; nếu mở Chi tiết đề (`#modal-exam-detail`) ngay lúc AI đang chạy ngầm thì tự hiện thanh tiến độ và tự điền kết quả + render KaTeX khi hoàn tất.
2. **Ô nhập Đáp án thủ công ngay trong Form nhập điểm & Ưu tiên tuyệt đối trước AI**: Cho nhập đáp án đúng ngay bên cạnh ô ghi chú của từng câu sai / ⭐ lưu ý ở cả 4 phần (P1, P2, P3, HSG); AI tách lại không bao giờ ghi đè đáp án tay; hiển thị phân biệt rõ `✓ Đáp án của bạn` vs `🤖 Gợi ý AI (nên đối chiếu)`.
3. **Sửa triệt để lỗi font chữ & công thức phân số / căn thức LaTeX chưa đổi sang KaTeX**: Xử lý cả đề mới tách (escape kép JSON trong `automation.js` + nâng cấp prompt) lẫn dữ liệu các câu đã tách từ trước (khôi phục control chars bị `JSON.parse` ăn + tự bọc `$...$` cho lệnh LaTeX trần trong `exam-papers.js`).
4. **Khôi phục kích thước Timer phần Thi thật khi ẩn các tính năng khác**: Khi vào thi chính thức (`data-exam-phase="active"`, lúc `.pomo-exam-prep-host` đã ẩn) hoặc bật chế độ tập trung (`.pomo-zen`), vòng tròn đồng hồ `.pomo-ring-box` và không gian sân khấu quay về kích thước bình thường như chế độ Focus/Flow.

---

## Chi tiết kỹ thuật theo từng file

### Hạng mục 1 — Tự động tách AI ngầm & hiển thị tiến độ trực tiếp (`exam-papers.js`, `app.js`)

#### 1.1. Theo dõi job đang chạy trong `exam-papers.js`
- Thêm `const activeAiExtractJobs = new Map();` ánh xạ `examId -> { promise, startedAt, targetCount }`.
- Thêm helper phát sự kiện:
  ```js
  function emitExtractStatus(examId, status, detail = {}) {
    if (!isBrowser) return;
    window.dispatchEvent(new CustomEvent('studyos:extract-status', {
      detail: { examId: String(examId || ''), status, ...detail }
    }));
  }
  ```
- Thêm và export ra `window.StudyOSExamPapers`:
  - `isAiExtracting(examId)` → `boolean`
  - `getAiExtractJob(examId)` → `{ startedAt, targetCount } | null`
  - `getMissingExtractTargets(exam)` → trả về mảng các target câu sai / ⭐ lưu ý từ `extractTargetQuestions(exam)` **chưa có** `uid` tương ứng trong `getExtract(exam.id)?.questions` (hoặc toàn bộ targets nếu chưa từng tách).
- Trong `runAiExtractForExam(exam, opts = {})`:
  - Chống gọi trùng: nếu `activeAiExtractJobs.has(exam.id)` thì trả về `activeAiExtractJobs.get(exam.id).promise` đang chạy (chỉ gọi thêm `opts.onDone` khi resolve nếu có).
  - Lưu job vào `activeAiExtractJobs`, phát `emitExtractStatus(exam.id, 'running', { targetCount: targets.length })`.
  - Khi xong: xóa khỏi `activeAiExtractJobs`, phát `emitExtractStatus(exam.id, 'done', { saved, count: questions.length })`.
  - Khi lỗi: xóa khỏi `activeAiExtractJobs`, phát `emitExtractStatus(exam.id, 'error', { message: err?.message || 'Lỗi tách AI' })`, rồi ném lại lỗi cho caller xử lý.

#### 1.2. Cập nhật trực tiếp Chi tiết đề trong `renderExamDetailExtractsSection(hostEl, exam, opts)` (`exam-papers.js`)
- Nếu `isAiExtracting(exam.id)` đang `true`:
  - Hiện ngay `#ep-ai-status` (bỏ class `hidden`) với nội dung: `⏳ AI đang tự động tách ${job.targetCount} câu sai / lưu ý từ tài liệu...`.
  - Tạm `disabled` nút `#btn-ep-run-ai`.
- Đăng ký listener `window.addEventListener('studyos:extract-status', handler)` (gắn cờ chống gắn trùng trên `hostEl` hoặc dọn qua `AbortController` / tự gỡ khi `!hostEl.isConnected`):
  - Nếu `e.detail?.examId !== exam.id` → bỏ qua.
  - Nếu `status === 'running'` → cập nhật `#ep-ai-status` và khóa nút.
  - Nếu `status === 'done'` → gọi `paint()` để render danh sách câu vừa tách + `renderMathInScope(listEl)` ngay lập tức.
  - Nếu `status === 'error'` → hiển thị cảnh báo lỗi trên `#ep-ai-status` (thêm class `is-error`) và mở khóa lại `#btn-ep-run-ai`.

#### 1.3. Kích hoạt thông minh khi bấm Lưu kết quả trong `app.js` (~dòng 6948–7016)
- Ngay sau `saveState()` trong handler submit `#form-exam`:
  - Gọi `window.StudyOSExamPapers?.syncManualAnswersFromExam?.(payload);` để đồng bộ tức thì đáp án thủ công vào `exam_extracts` (không cần đợi AI chạy).
- Khi `shouldAutoAiExtract` là `true` (`#exam-auto-ai-extract` đang tích và `!isPending`):
  - Đợi `commitPromise.catch(() => {})`.
  - Kiểm tra `targets = extractTargetQuestions(savedExamSnapshot)`, `geminiCfg.apiKey`, `resolveExamPaperSource(savedExamSnapshot)` (`kind !== 'none'`).
  - Kiểm tra `missing = getMissingExtractTargets(savedExamSnapshot)`: chỉ cần `missing.length > 0` (có ít nhất 1 câu sai / lưu ý chưa tách) thì tự động gọi `runAiExtractForExam(savedExamSnapshot, { silentIfNoSource: true, silentIfNoKey: true })`. (Không gọi thừa nếu tất cả câu sai/lưu ý đều đã được tách trước đó).
  - Bỏ qua đoạn `onDone` vẽ đúp vì `renderExamDetailExtractsSection` đã tự lắng nghe `studyos:extract-status`.

---

### Hạng mục 2 — Nhập đáp án thủ công & Ưu tiên tuyệt đối trước AI (`app.js`, `exam-papers.js`, `exam-papers.css`)

#### 2.1. Ô nhập đáp án thủ công trong `renderScoringEditor()` (`app.js`, ~dòng 3655–3790)
Thêm ô `<input type="text" class="ep-manual-ans-input ..." ...>` ngay bên cạnh ô ghi chú cho từng câu sai và từng câu ⭐ lưu ý ở cả 4 phần (tất cả đều được bảo vệ VNI bởi `hardenVietnameseTextInputs(container)`):
- **Tự luận HSG** (dòng ~3665):
  - Trong cả 2 nhánh `lost` và `isFlagged`: thêm `data-hsg-ans="${idx}"`, `value="${escapeHtml(q.manualAnswer || '')}"`, `placeholder="Đáp số đúng..."`.
- **Phần I & Phần III** (dòng ~3729 và ~3741):
  - Câu sai (`.wrong-editor-row`): thêm `data-wrong-ans="${meta.key}|${n}"`, `value="${escapeHtml(w.manualAnswer || '')}"`, class thêm `is-compact` nếu `meta.key === 'p1'`, `placeholder="${meta.key === 'p1' ? 'Đáp án (VD: B)' : 'Đáp án đúng...'}"`.
  - Câu lưu ý đúng (`.ep-flagged-row`): thêm `data-flag-ans="${meta.key}|${n}"`, `value="${escapeHtml((typeof f === 'object' ? f.manualAnswer : '') || '')}"`, class thêm `is-compact` nếu `meta.key === 'p1'`, `placeholder="${meta.key === 'p1' ? 'Đáp án (VD: B)' : 'Đáp án đúng...'}"`.
- **Phần II Đúng/Sai** (dòng ~3779 và ~3784):
  - Câu sai ý (`missed`): thêm `data-tf-ans="${n}"`, `value="${escapeHtml(q.manualAnswer || '')}"`, `placeholder="Đáp án (VD: Đ-S-Đ-Đ)"`.
  - Câu lưu ý đúng (`isFl`): thêm `data-flag-ans="p2|${n}"`, `value="${escapeHtml((typeof flObj === 'object' ? flObj.manualAnswer : '') || '')}"`, `placeholder="Đáp án (VD: Đ-S-Đ-Đ)"`.

#### 2.2. Listener `input` trên `scoringWrap` (`app.js`, ~dòng 6720–6794)
Bổ sung xử lý ghi `manualAnswer` vào `draftScoring`:
- `[data-wrong-ans]` → `draftScoring.parts[partKey].wrongs[qNum].manualAnswer = el.value`
- `[data-flag-ans]` → đảm bảo `part.flagged[qNum]` là object `{ note: '', manualAnswer: '' }` rồi gán `.manualAnswer = el.value`
- `[data-tf-ans]` → `draftScoring.parts.p2.questions[qNum].manualAnswer = el.value`
- `[data-hsg-ans]` → `draftScoring.questions[idx].manualAnswer = el.value`

#### 2.3. Schema & Ưu tiên tuyệt đối đáp án thủ công (`exam-papers.js`)
- **`normalizeQuestionItem(q)`**:
  - Giữ tương thích ngược 100% với bản ghi cũ chỉ có `answerShort`.
  - Bổ sung 3 trường:
    - `manualAnswer: string` (đã qua `repairLatexText`)
    - `aiAnswer: string` (đã qua `repairLatexText`)
    - `answerSource: 'manual' | 'ai' | ''`
  - Tính `answerShort = manualAnswer || aiAnswer || repairedRawAnswerShort`. Nếu không có `answerSource` rõ ràng: có `manualAnswer` → `'manual'`, có `aiAnswer` → `'ai'`, có `repairedRawAnswerShort` (dữ liệu cũ) → `'ai'` hoặc `''` tùy `sourceKind`.
- **`extractTargetQuestions(exam)`**:
  - Đọc thêm `manualAnswer` (lấy giá trị không rỗng đầu tiên, trim) từ:
    - HSG: `q.manualAnswer`
    - P1/P3: `w?.manualAnswer || (typeof f === 'object' ? f.manualAnswer : '')`
    - P2: `(isWrong ? q?.manualAnswer : '') || (typeof f === 'object' ? f.manualAnswer : '')`
- **Thêm `syncManualAnswersFromExam(exam)` (export để unit test)**:
  - Nếu `exam?.id` chưa có bản ghi trong `exam_extracts` → trả về `null` (không tạo bản ghi rỗng không có đề bài).
  - Nếu đã có bản ghi: với từng câu trong `rec.questions`, nếu khớp `uid` với `extractTargetQuestions(exam)`:
    - Cập nhật `isWrong`, `isFlagged`, `userNote` (nếu có trong target).
    - Nếu `target.manualAnswer` khác rỗng → gán `manualAnswer = target.manualAnswer`, `answerSource = 'manual'`, `answerShort = target.manualAnswer` (giữ nguyên `aiAnswer` cũ nếu có).
    - Nếu người dùng xóa trắng `manualAnswer` ở form (`target.manualAnswer === ''` nhưng câu đó trước đó có `answerSource === 'manual'` và trong `exam.scoring` trường `manualAnswer` tồn tại dạng chuỗi rỗng) → khôi phục về `aiAnswer` (nếu có) với `answerSource = aiAnswer ? 'ai' : ''`.
  - Chỉ gọi `upsertExtract(...)` khi thực sự có thay đổi để tránh sync thừa.
- **Bảo toàn đáp án tay khi AI tách / tách lại (`normalizeExtractedQuestionsResponse` + `runAiExtractForExam`)**:
  - Truyền danh sách câu hiện có (`existingQuestions`) vào hàm gộp (hoặc gộp ngay trong `runAiExtractForExam` trước khi `upsertExtract`).
  - Quy tắc ưu tiên tuyệt đối cho từng `uid`:
    1. `target.manualAnswer` (đáp án mới nhất từ Form nhập điểm)
    2. `existingQ.manualAnswer` (đáp án đã lưu tay từ trước hoặc sửa ở modal `✎ Sửa`)
    3. `aiRawAnswer` (đáp án AI vừa tách → lưu vào `aiAnswer`, nếu không có đáp án tay thì đặt `answerSource = 'ai'`, `answerShort = aiRawAnswer`).
  - Nếu có đáp án tay (`1` hoặc `2`): vẫn lưu đáp án AI mới vào `aiAnswer` để tham khảo, nhưng **bắt buộc** `answerSource = 'manual'` và `answerShort = manualAnswer`.
  - Giữ lại các câu thủ công (`part === 'custom'`) đã thêm trước đó khi AI tách lại.
- **Đồng bộ ngược từ modal `✎ Sửa` (`#modal-ep-edit-question`)**:
  - Khi người dùng bấm Lưu trong modal `✎ Sửa`: đặt `manualAnswer = answerShort`, `answerSource = answerShort ? 'manual' : (existing.aiAnswer ? 'ai' : '')`, `answerShort = manualAnswer || existing.aiAnswer || ''`.
  - Nếu tìm thấy đề tương ứng trong `window.state?.exams` theo `examId` và khớp `uid` (`p1_n`, `p2_n`, `p3_n`, `hsg_n`), cập nhật ngược `manualAnswer` vào `exam.scoring` rồi gọi `window.saveState?.()`.
- **Hiển thị phân biệt nguồn đáp án trên `.ep-q-card` trong Chi tiết đề**:
  - Nếu `q.answerShort` có giá trị:
    - `q.answerSource === 'manual'` → nhãn `<span class="ep-ans-badge is-manual">✓ Đáp án của bạn</span>`
    - Ngược lại (`'ai'` hoặc chưa rõ) → nhãn `<span class="ep-ans-badge is-ai">🤖 Gợi ý AI (nên đối chiếu)</span>` và thêm class `is-ai` vào `.ep-q-ans-box`.
  - Nếu chưa có `q.answerShort` nào: hiển thị nút gọn `+ Nhập đáp án` mở thẳng `openEditQuestionModal(exam.id, origIdx, ...)` và focus vào `#ep-eq-answer`.

---

### Hạng mục 3 — Sửa triệt để lỗi font chữ & công thức LaTeX/KaTeX (`automation.js`, `exam-papers.js`, `exam-papers.css`)

#### 3.1. Tiền xử lý JSON escape trong `automation.js` (`extractJsonFromText`, ~dòng 2030–2078)
- Thêm helper `repairLatexJsonEscapes(rawJson)`:
  - Quét chuỗi JSON theo state machine (`inString`, vị trí ký tự).
  - Chỉ biến đổi khi đang ở **bên trong string literal** (`"..."`) và gặp `\`:
    - Nếu là `\\` → giữ nguyên `\\` và nhảy 2 ký tự.
    - Nếu là `\"` hoặc `\/` → giữ nguyên và nhảy 2 ký tự.
    - Nếu là `\u` theo sau đúng 4 chữ số hex (`[0-9a-fA-F]{4}`) → giữ nguyên và nhảy 6 ký tự.
    - Nếu là `\f`, `\t`, `\r`, `\b`, `\n` và phần chữ tiếp theo khớp lệnh LaTeX phổ biến:
      - `f`: `frac|forall`
      - `t`: `times|ext|heta|an|o|au|frac|riangle|ilde`
      - `r`: `ight|ho|angle|arrow`
      - `b`: `eta|egin|ar|inom|ig|oldsymbol|ot`
      - `n`: `eq|abla|otin|u`
      → xuất `\\` + ký tự đó (để `JSON.parse` giữ lại 1 dấu `\`).
    - Nếu ký tự kế tiếp **không phải** escape JSON hợp lệ (`b, f, n, r, t, u, ", \, /`) — VD `\sqrt`, `\dfrac`, `\alpha`, `\pi`, `\le`, `\ge`, `\int`, `\sum`, `\vec`, `\overline`, `\(`, `\)`, `\[`, `\]`, `\{`, `\}` → xuất `\\` + ký tự đó.
- Trong `extractJsonFromText()`: thử `JSON.parse` bình thường trước, nếu lỗi hoặc nếu phát hiện control char lỗi LaTeX (`[\u0008\u000c]` hoặc `\t(imes|ext|heta|frac)`...) thì chạy `JSON.parse(repairLatexJsonEscapes(slice))` (ưu tiên dùng bản `repairLatexJsonEscapes` ngay để tránh `JSON.parse` ăn `\frac` thành `\u000crac` ngay cả khi cú pháp JSON hợp lệ!).

#### 3.2. Bộ phục hồi & tự bọc KaTeX trong `exam-papers.js` (cả dữ liệu cũ và mới)
- Thêm và export 2 hàm thuần `repairLatexText(text)` và `autoWrapBareLatex(text)`:
  1. **Khôi phục control chars bị `JSON.parse` ăn mất (dành cho cả dữ liệu cũ đã lưu)**:
     - `/\u000c(rac|orall)\b/g` → `'\\f$1'` (chú ý `\u000crac` có thể đi liền `{`, dùng `(?=[a-zA-Z]|$|\{)` hoặc bỏ `\b` sau `rac|orall` → `/\u000c(rac|orall)/g` → `'\\f$1'`).
     - `/\u0008(egin|eta|ar|inom|ig|oldsymbol|ot|ullet)/g` → `'\\b$1'`.
     - `/\r(ight|ho|angle|arrow)/g` → `'\\r$1'`.
     - `/\t(imes|ext|heta|an|au|frac|riangle|ilde|op|herefore)/g` → `'\\t$1'`, `/\to(?=[\s$\\(\[{0-9a-zA-Z])/` → cẩn thận không biến `\t` + chữ thường tiếng Việt thành `\to` (chỉ áp dụng khi đứng cạnh `$` hoặc ngữ cảnh toán như `\u0009o` / `\to ` trước ký tự toán).
     - `/\n(eq|abla|otin)/g` → `'\\n$1'` (chỉ thay thế khi không phải xuống dòng trước từ tiếng Việt bình thường; dùng danh sách chính xác `eq|abla|otin` theo sau bởi không phải chữ cái Latin tiếp nối).
  2. **Xóa sạch ký tự điều khiển rác còn sót** gây ô vuông lỗi font: `.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')`.
  3. **Chuẩn hóa lệnh LaTeX không chuẩn KaTeX**:
     - `\sen` → `\sin`, `\tg` → `\tan`, `\cotg` → `\cot`, `\arctg` → `\arctan`.
  4. **Hàm `autoWrapBareLatex(str)`**:
     - Tách chuỗi thành các đoạn xen kẽ: đoạn **đã bọc toán** (`$$...$$`, `$...$`, `\(...\)`, `\[...\]`) giữ nguyên 100%, và đoạn **chữ thường bên ngoài**.
     - Ở đoạn chữ thường bên ngoài, quét tìm các lệnh LaTeX trần (`\\(?:frac|dfrac|tfrac|sqrt|vec|overline|widehat|int|sum|lim|infty|pi|alpha|beta|gamma|delta|theta|lambda|mu|sigma|omega|phi|varphi|le|leq|ge|geq|neq|approx|pm|mp|times|cdot|div|in|notin|subset|subseteq|cup|cap|forall|exists|rightarrow|Rightarrow|Leftrightarrow|leftrightarrow)`):
       - Với lệnh có đối số ngoặc nhọn/vuông (`\frac{...}{...}`, `\dfrac{...}{...}`, `\tfrac{...}{...}`, `\sqrt[...]{...}`, `\sqrt{...}`, `\vec{...}`, `\overline{...}`, `\widehat{...}`), dùng hàm đếm độ sâu ngoặc `{}` (hỗ trợ lồng nhau như `\frac{\sqrt{x+1}}{2}`) để lấy trọn toàn bộ biểu thức rồi bọc vào `$...$`.
       - Với ký hiệu/toán tử trần đơn lẻ (`\times`, `\le`, `\ge`, `\neq`, `\pi`, `\alpha`...) bọc gọn vào `$...$`.
- Áp dụng `repairLatexText()` cho `stemLatex`, `options[]`, `answerShort`, `manualAnswer`, `aiAnswer` trong **cả**:
  - `normalizeQuestionItem(q)` (tự sửa ngay khi đọc dữ liệu cũ từ `localStorage` / Firestore!)
  - `normalizeExtractedQuestionsResponse(parsedJson, targetQuestions)` (sửa dữ liệu mới tách).
- Mở rộng điều kiện kiểm tra trong `renderMathInScope(el)`:
  ```js
  if (!/\$|\\\(|\\\[|\\(?:frac|dfrac|tfrac|sqrt|vec|overline|widehat|int|sum|lim|alpha|beta|pi|le|ge|neq|times|cdot)/.test(text)) return false;
  ```
- Cập nhật `buildExtractQuestionsPrompt()` (`exam-papers.js`):
  - Nhắc rõ quy tắc **escape kép `\\` trong JSON** cho mọi lệnh LaTeX (`"\\frac{1}{2}"`, `"\\sqrt{3}"`, `"\\times"`, `"\\text{...}"`, `"\\right)"`, `"\\beta"`, `"\\neq"`).
  - Bắt buộc bọc mọi công thức toán/lý/hóa vào `$...$` (inline) hoặc `$$...$$` (display).

#### 3.3. CSS hiển thị đáp án thủ công, huy hiệu nguồn & KaTeX (`exam-papers.css`)
- Thêm `.ep-manual-ans-input` (và `.ep-manual-ans-input.is-compact` cho P1 ~`115px`), đồng nhất Dark Pastel với `.wrong-note-input`, responsive `width: 100%` ở `@media (max-width: 640px)`.
- Thêm `.ep-ans-badge.is-manual` (xanh ngọc pastel) và `.ep-ans-badge.is-ai` (vàng hổ phách pastel), cùng `.ep-q-ans-box.is-ai` viền hổ phách nhẹ.
- Tăng `line-height: 1.75` cho `.ep-q-stem`, `.ep-q-opt`, `.ep-q-ans-box` để phân số & căn thức thoáng, không chạm dòng trên/dưới.
- Bổ sung `.ep-extracts-section .katex { font-size: 1.04em; line-height: 1.3; }` và `.ep-extracts-section .katex-display { margin: 0.5em 0; overflow-x: auto; overflow-y: hidden; }`.

---

### Hạng mục 4 — Khôi phục kích thước Timer phần Thi thật (`pomodoro.css`)

#### Nguyên nhân gốc rễ
Trong `pomodoro.css` (~dòng 3704–3783), khối rule `/* Compact vertical rhythm for Exam mode */` đang áp cho **mọi trạng thái** của `#view-pomodoro[data-pomo-appmode="exam"]`, làm thu nhỏ `.pomo-ring-box` (từ kích thước chuẩn xuống `316px` desktop, `280px` màn thấp, `244px` tablet, `232px` mobile) ngay cả khi đang thi chính thức (`data-exam-phase="active"`, lúc `.pomo-exam-prep-host` đã ẩn hoàn toàn) hoặc khi bật Zen mode (`.pomo-zen`).

#### Cách sửa (chính xác, ít rủi ro)
Trong `pomodoro.css` (~dòng 3705–3782), đổi selector thu gọn của `.pomo-stage`, `.pomo-stage-top`, `.pomo-center-wrap`, `.pomo-ring-box`, `.pomo-ring-box[data-clock-style="flip|minimal"]`, `.pomo-quote` (bao gồm cả bên trong `@media (max-height: 760px)`, `@media (max-width: 960px)`, `@media (max-width: 640px)`) từ:
```css
#view-pomodoro[data-pomo-appmode="exam"] ...
```
thành:
```css
#view-pomodoro[data-pomo-appmode="exam"]:not([data-exam-phase="active"]):not(.pomo-zen) ...
```
- **Giữ nguyên** rule cho `.pomo-exam-prep-host` và `.pomo-exam-prep-card` vì thẻ này chỉ hiển thị ở `staging`/`reading`.
- Kết quả:
  - Ở `staging` & `reading` (khi có thẻ đọc đề & chọn 3p/5p/10p): giữ gọn vừa khít 1 màn hình `1280×800` & `360×800`.
  - Ở `active` (khi đã ẩn thẻ chọn đọc đề) và `.pomo-zen`: `.pomo-ring-box` và khoảng cách quay về **đúng kích thước bình thường** như Focus/Flow!

---

## Cache-busting & Kiểm thử

### 1. Tăng `?v=N` trong `index.html`
- `pomodoro.css?v=21` → `?v=22`
- `exam-papers.css?v=4` → `?v=5`
- `app.js?v=45` → `?v=46`
- `exam-papers.js?v=5` → `?v=6`
- `automation.js?v=12` → `?v=13`

### 2. Bổ sung Unit Test (`scripts/test-exam-papers.mjs`)
- Kiểm thử `repairLatexText` & `autoWrapBareLatex`:
  - `\u000crac{1}{2}` → `$\frac{1}{2}$`
  - `\times` bị thành `\t` + `imes` → `$\times$`
  - `\right)` bị thành `\r` + `ight)` → `\right)`
  - `\beta` bị thành `\u0008` + `eta` → `$\beta$`
  - `\neq` bị thành `\n` + `eq` → `$\neq$`
  - Tự bọc `\frac{\sqrt{x+1}}{2}` trần bên ngoài `$...$` mà **không** bọc đúp công thức đã nằm trong `$...$` / `$$...$$`.
- Kiểm thử `extractTargetQuestions` đọc đúng `manualAnswer` từ P1/P2/P3/HSG (cả câu sai & lưu ý đúng).
- Kiểm thử ưu tiên đáp án thủ công: `normalizeExtractedQuestionsResponse` + `syncManualAnswersFromExam` không bao giờ để AI ghi đè `manualAnswer`, gắn đúng `answerSource: 'manual' | 'ai'`.
- Kiểm thử `getMissingExtractTargets` nhận diện đúng câu sai/lưu ý chưa tách vs đã tách đủ.

### 3. Lệnh kiểm tra & QA trình duyệt
- `node --check app.js && node --check exam-papers.js && node --check automation.js`
- `node scripts/test-exam-papers.mjs` (pass 100%).
- Chạy HTTP server cục bộ (`python3 -m http.server`) kiểm thử Desktop (`1280×800`) và Mobile (`390×844` / `360×800`):
  1. Form nhập điểm `#modal-exam`: nhập đáp án tay cho câu sai & câu lưu ý (P1/P2/P3/HSG), lưu lại.
  2. Chi tiết đề `#modal-exam-detail`: kiểm tra hiển thị `⏳ AI đang tự động tách...` khi job đang chạy và tự điền kết quả khi xong; kiểm tra huy hiệu `✓ Đáp án của bạn` vs `🤖 Gợi ý AI (nên đối chiếu)`; nạp bản ghi cũ chứa lỗi `\u000crac{1}{2}`, `\sqrt{3}` trần, `\times` lỗi → xác nhận KaTeX render đẹp phân số/căn thức, 0 ô vuông lỗi font.
  3. Phòng Thi thật: so sánh kích thước `.pomo-ring-box` giữa `staging` (compact) vs `active` (kích thước bình thường như Focus/Flow) vs `.pomo-zen`.
  4. Xác nhận 0 lỗi Console, 0 tràn ngang Mobile.
- Cập nhật `AGENTS.md` (nếu có thay đổi chi tiết cần ghi chú), rồi tự động `git commit` và `git push origin main`.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Bạn đang làm việc trên dự án StudyOS 2027 (repo `studyos-2027`, thuần HTML/CSS/Vanilla JS).

Hãy thực hiện trọn vẹn kế hoạch nhỏ trong file:
`docs/plans/mini-plan-ai-extract-manual-answer-katex-timer.md`

Bắt đầu bằng việc:
1. Đọc `AGENTS.md` và `docs/plans/mini-plan-ai-extract-manual-answer-katex-timer.md`.
2. Triển khai đủ cả 4 hạng mục trong kế hoạch (không làm lan sang phần khác):
   - Hạng mục 1: Tự động tách AI ngầm ngay khi Lưu kết quả đề + hiển thị thanh tiến độ trực tiếp & tự cập nhật Chi tiết đề (`activeAiExtractJobs`, `studyos:extract-status`, `isAiExtracting`, `getMissingExtractTargets`).
   - Hạng mục 2: Ô nhập Đáp án thủ công (`ep-manual-ans-input`) ngay cạnh ghi chú câu sai / ⭐ lưu ý trong Form nhập điểm `#modal-exam` cho cả 4 phần (P1, P2, P3, HSG); ưu tiên tuyệt đối đáp án thủ công (AI tách lại không bao giờ ghi đè), đồng bộ 2 chiều với modal `✎ Sửa` và gắn nhãn `✓ Đáp án của bạn` vs `🤖 Gợi ý AI (nên đối chiếu)`.
   - Hạng mục 3: Sửa triệt để lỗi font chữ & công thức phân số/căn thức LaTeX chưa đổi sang KaTeX cho cả đề mới lẫn dữ liệu cũ (`repairLatexJsonEscapes` trong `automation.js`, `repairLatexText` & `autoWrapBareLatex` trong `exam-papers.js`, nâng cấp prompt Gemini, mở rộng regex `renderMathInScope`, tinh chỉnh CSS KaTeX trong `exam-papers.css`).
   - Hạng mục 4: Trong `pomodoro.css`, đổi các selector thu gọn `#view-pomodoro[data-pomo-appmode="exam"]` sang `#view-pomodoro[data-pomo-appmode="exam"]:not([data-exam-phase="active"]):not(.pomo-zen)` (ở cả desktop & media queries) để khi thi chính thức (`active`) hoặc Zen mode, vòng tròn `.pomo-ring-box` quay về kích thước bình thường như Focus/Flow.
3. Tăng `?v=N` trong `index.html` cho đúng các file đã sửa (`pomodoro.css?v=22`, `exam-papers.css?v=5`, `app.js?v=46`, `exam-papers.js?v=6`, `automation.js?v=13`).
4. Bổ sung unit test vào `scripts/test-exam-papers.mjs` và chạy kiểm thử đầy đủ:
   - `node --check app.js && node --check exam-papers.js && node --check automation.js`
   - `node scripts/test-exam-papers.mjs`
   - Kiểm thử giao diện trên HTTP server cục bộ (Desktop `1280×800` & Mobile `360×800`/`390×844`): xác nhận 0 lỗi Console, 0 tràn ngang, KaTeX render sạch phân số/căn thức, nhãn nguồn đáp án đúng, và kích thước `.pomo-ring-box` quay về bình thường khi `data-exam-phase="active"` hoặc `.pomo-zen`.
5. Cập nhật `AGENTS.md` (cập nhật trạng thái kế hoạch / ghi chú liên quan), rồi tự động `git add`, `git commit` và `git push origin main`.
```
