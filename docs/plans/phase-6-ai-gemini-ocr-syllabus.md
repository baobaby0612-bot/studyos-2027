# Phase 6: Trợ lý AI Gemini — Quét ảnh bảng điểm & Tách mục lục (C1 + C2)

- **Phạm vi**: Bổ sung bộ gọi Gemini API an toàn (API key chỉ lưu cục bộ + chế độ 0đ Copy Prompt / Dán JSON dự phòng) vào [`automation.js`](../../automation.js) để phục vụ 2 tính năng AI:
  - **C1**: Dán ảnh chụp kết quả thi (`Ctrl+V` / tải ảnh) trong Modal Thêm đề thi → Tự động đọc điểm & tick câu sai Phần I, II, III hoặc 6 câu HSG.
  - **C2**: Dán ảnh chụp mục lục / văn bản đề cương → AI tách thành cây **Chuyên đề & Dạng toán nhỏ** để nhập hàng loạt vào tab Chuyên đề (gộp thông minh không trùng lặp).
  - *(Tiện ích phụ)*: Nút `✨ Nhờ Gemini tách` trong Modal Smart Paste (Phase 3) cho các đoạn lịch viết quá rối.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành Phase 2, Phase 3 và Phase 4.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 6 theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-studyos-upgrade.md và docs/plans/phase-6-ai-gemini-ocr-syllabus.md.
2. Triển khai trọn vẹn Phase 6 trong automation.js, app.js, mastery.js, style.css, mastery.css, mobile.css và tăng ?v=... trong index.html (đảm bảo Gemini API key chỉ lưu trong localStorage, tuyệt đối không sync Firestore hay xuất .json).
3. Kiểm thử bằng node --check và HTTP server cục bộ trên Desktop + Mobile 360px (cài đặt Gemini API key, C1 chế độ Paste-JSON dự phòng & applyScannedExamToModal vào #modal-exam, C2 chế độ Paste-JSON tách cây Chuyên đề + Dạng toán nhỏ và gộp vào tab Chuyên đề).
4. Cập nhật AGENTS.md (ghi chú hoàn tất hệ thống module mới) và đánh dấu [x] Phase 6 trong docs/plans/megaplan-studyos-upgrade.md.
5. Tự động git commit và git push origin main.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. Hộp cài đặt Gemini API dùng chung (lưu ở `localStorage` key `studyos_gemini_api_key`, tự động đọc fallback `hsg_gemini_api_key` nếu người dùng đã nhập bên trang HSG Toán; cho chọn model `gemini-2.5-flash` / `gemini-2.0-flash`, có nút test kết nối). **Không bao giờ** đẩy API key lên Firestore hoặc đưa vào file sao lưu `.json`.
2. **C1 (Quét ảnh bảng điểm)**: Trong `#modal-exam`, dán ảnh (`Ctrl+V`) hoặc chọn ảnh bảng điểm TenSchool / Mapstudy / Azota → AI trả về JSON → tự động điền Tên đề, Thời gian, và tick đúng câu sai Phần I, II, III (hoặc điểm 6 câu HSG) vào `draftScoring`, tự mở chi tiết các phần có lỗi để kiểm tra bằng mắt.
3. **C2 (Tách mục lục thành Chuyên đề & Dạng toán nhỏ)**: Trong tab Chuyên đề (và trong từng chuyên đề), mở modal `#modal-ai-syllabus` → dán ảnh mục lục sách/khóa học hoặc đoạn text dài → AI tách thành cây Chuyên đề + Dạng toán nhỏ → cho phép tick/sửa trước khi gộp thẳng vào `state.mastery`.
4. Cả C1, C2 và A3 đều hoạt động được ngay cả khi người dùng **chưa có API Key**, thông qua nút **"Dùng Gemini Web (Copy Prompt → Dán JSON)"**.

---

## Cấu trúc dữ liệu & Giao thức Gemini JSON

### 1. Lưu trữ API Key cục bộ (tuyệt đối tách khỏi `state`)
```js
const GEMINI_KEY_STORAGE = 'studyos_gemini_api_key';
const HSG_GEMINI_KEY_FALLBACK = 'hsg_gemini_api_key';
const GEMINI_MODEL_STORAGE = 'studyos_gemini_model';
```
- Đọc key: `localStorage.getItem(GEMINI_KEY_STORAGE) || localStorage.getItem(HSG_GEMINI_KEY_FALLBACK) || ''`.
- Không gắn biến key vào `state` để đảm bảo `sync.js` và `#btn-export-json` không bao giờ chạm tới nó.

### 2. Schema JSON trả về cho C1 (Quét bảng điểm)
```json
{
  "examName": "Đề thi thử số 05",
  "subject": "toan",
  "duration": 90,
  "p1WrongNums": [9, 11, 12],
  "p2CorrectCounts": { "1": 4, "2": 3, "3": 2, "4": 4 },
  "p3WrongNums": [5, 6],
  "partScoresFallback": { "p1": 2.25, "p2": 2.75, "p3": 2.0 },
  "hsgQuestions": [
    { "num": 1, "max": 4, "score": 3.5, "note": "" }
  ],
  "notes": "Ghi chú thêm nếu ảnh có nhận xét câu sai"
}
```

### 3. Schema JSON trả về cho C2 (Tách mục lục Chuyên đề & Dạng toán)
```json
[
  {
    "topic": "Ứng dụng đạo hàm & Khảo sát hàm số",
    "note": "",
    "subtopics": [
      { "name": "Dạng 1: Xét tính đơn điệu hàm số", "note": "" },
      { "name": "Dạng 2: Cực trị hàm hợp & chứa tham số", "note": "" }
    ]
  }
]
```

---

## Chi tiết thay đổi từng file

### 1. `[MODIFY] automation.js`
- **Tầng Gemini Client dùng chung**:
  - `getGeminiConfig()` / `saveGeminiConfig({ apiKey, model })`.
  - `compressImageFileToBase64(file, maxWidth = 1600, quality = 0.85)`: đọc ảnh (từ `File` / `Blob` clipboard) vẽ qua `<canvas>`, thu nhỏ tỷ lệ nếu rộng quá `1600px`, xuất `image/jpeg` Base64 (cắt phần prefix `data:image/jpeg;base64,`).
  - `extractJsonFromText(rawText)`: bóc tách khối ```json ... ``` hoặc tìm `{...}` / `[...]` đầu tiên và `JSON.parse` an toàn.
  - `callGeminiJson({ prompt, imageBase64, mimeType })`: gọi `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}` với `generationConfig: { responseMimeType: 'application/json', temperature: 0.1 }`, xử lý lỗi 400/401/403/429/mạng bằng thông báo tiếng Việt dễ hiểu.
  - Modal `#modal-gemini-settings`: nhập/ẩn-hiện API Key, chọn model, link mở Google AI Studio, nút `Kiểm tra kết nối`, nút `Xóa key`.
- **C1 — Thanh quét ảnh trong `#modal-exam`**:
  - Tự động inject `#exam-ai-scan-bar` vào đầu `#form-exam` (ngay phía trên `.exam-top-grid`).
  - Nút thu gọn/mở vùng dropzone & paste ảnh (`Ctrl+V` lắng nghe trên `document` khi `#modal-exam` không có class `hidden` và focus không nằm trong `<input type="file">`), nút `⚙ API Key`, nút `📋 Không có Key? Copy Prompt`.
  - Khi có ảnh: hiện thumbnail nhỏ + nút `✨ Quét ảnh điền điểm` (hoặc tự chạy quét ngay nếu đã có API key).
  - Chế độ dự phòng Copy Prompt → Dán JSON: cung cấp prompt chuẩn C1 chứa sẵn cấu trúc `TN_CONFIG` của môn đang chọn và ô dán JSON.
  - Khi nhận được JSON hợp lệ (từ API hoặc dán tay) → gọi `window.applyScannedExamToModal(parsed)`.
- **C2 — Modal Tách mục lục `#modal-ai-syllabus`**:
  - Expose `window.StudyOSAuto.openAiSyllabusModal({ subjectId, targetTopicId })`.
  - Chế độ nhập:
    1. `Tách nhiều Chuyên đề + Dạng toán nhỏ` (nạp vào môn đang chọn).
    2. `Chỉ tách các Dạng toán nhỏ` (nạp thẳng vào 1 Chuyên đề cụ thể).
  - Khu vực đầu vào: Vùng dán ảnh `Ctrl+V` / chọn file ảnh + Textarea dán mục lục văn bản + Nút `✨ Phân tích bằng Gemini` + Nút `📋 Dùng Gemini Web (Copy Prompt → Dán JSON)`.
  - Khu vực xem trước dạng cây có checkbox từng Chuyên đề và từng Dạng con (sửa tên trực tiếp được trên input), nút **`✓ Nhập vào Bản đồ chuyên đề`**:
    - Nếu là chế độ 1: với mỗi topic được tick, tìm xem trong môn đã có topic nào trùng tên chuẩn hóa chưa → nếu có rồi thì **gộp** các subtopic chưa trùng vào; nếu chưa có thì tạo topic mới.
    - Gọi `saveState()` và `renderMastery()` (qua callback hoặc dispatch `studyos:synced`).
- **Tích hợp thêm vào A3 (`#modal-smart-schedule`)**:
  - Gắn nút `✨ Nhờ Gemini tách (nếu khó đọc)` vào `#smart-schedule-ai-slot`: dùng chính `callGeminiJson` biến đoạn tin nhắn rối thành danh sách `{ date, start, end, subject, title, links }` rồi đổ thẳng vào bảng xem trước của A3!

### 2. `[MODIFY] app.js`
- Thêm hàm global `applyScannedExamToModal(parsed)`:
  - Nếu `parsed.subject` hợp lệ (`SUBJECTS[parsed.subject]`) và user đang tạo đề mới (`!document.getElementById('exam-id').value`) thì tự chuyển `#exam-subject` (và reset `draftScoring = createEmptyScoring(sub)` trước khi điền!).
  - Nếu `parsed.examName` có giá trị và `#exam-name` đang trống → điền tên đề.
  - Nếu `parsed.duration` hợp lệ → điền `#exam-duration`.
  - Với môn `hsg` (`subject === 'hsg'`): cập nhật `draftScoring.questions` theo `parsed.hsgQuestions`.
  - Với môn trắc nghiệm (`toan` / `ly` / `hoa`):
    - **Phần I**: nếu `Array.isArray(parsed.p1WrongNums)` (kể cả mảng `[]` nếu AI khẳng định không sai câu nào) → reset `wrongs = {}`, clamp từng số câu trong `1..cfg.p1Count`, đặt mặc định `level: 'TH'`, gọi `recalcTnPartScore(sub, 'p1')`, đặt `p1.open = wrongNums.length > 0`; ngược lại nếu có `partScoresFallback?.p1` thì gán điểm tay `p1.score`.
    - **Phần II**: nếu `parsed.p2CorrectCounts` hợp lệ → gán `correctItems` (clamp `0..4`) cho từng câu `1..cfg.p2Count`, gọi `recalcTnPartScore(sub, 'p2')`, đặt `p2.open = có câu < 4`; ngược lại dùng `partScoresFallback?.p2`.
    - **Phần III**: tương tự Phần I (`1..cfg.p3Count`, mặc định `level: 'VDT'`), đặt `p3.open = wrongNums.length > 0`.
  - Gọi `renderScoringEditor()`, `updateExamTotalBanner()`, `syncExamPendingUI()`, và nếu `parsed.notes` có giá trị & `#exam-mistakes` đang trống thì gợi ý điền hoặc ghi vào `#exam-comment`.

### 3. `[MODIFY] mastery.js`
- Trong `#view-mastery .header-right`: thêm nút `<button type="button" class="btn-ghost btn-sm" id="btn-mastery-ai-syllabus">✨ AI Tách mục lục</button>`.
- Trong phần thân mở rộng của từng chuyên đề (bên cạnh nút `📋 Dán nhiều dạng`): thêm nút nhỏ `✨ Tách từ ảnh/text` gọi `window.StudyOSAuto.openAiSyllabusModal({ subjectId: curSub.id, targetTopicId: t.id })`.
- Gắn sự kiện mở modal và đảm bảo `renderMastery()` chạy ngay sau khi C2 nhập xong dữ liệu.

### 4. `[MODIFY] style.css`, `mastery.css`, `mobile.css` & `index.html`
- Style khu vực `#exam-ai-scan-bar`, thumbnail xem trước, `#modal-gemini-settings`, `#modal-ai-syllabus`, cây xem trước C2.
- Tối ưu hiển thị responsive trên `360px` trong `mobile.css`.
- Tăng `?v=...` cho `automation.js`, `app.js`, `mastery.js`, `style.css`, `mastery.css`, `mobile.css` trong `index.html`.

---

## Cạm bẫy & Edge cases cần tránh

1. **Tuyệt đối không làm rò rỉ Gemini API Key**: Kiểm tra kỹ `JSON.stringify(state)` khi xuất `.json` và các payload trong `sync.js` — không được chứa chuỗi `studyos_gemini_api_key` hay bất kỳ key nào.
2. **Paste ảnh `Ctrl+V` trên `#modal-exam`**: Chỉ chặn và đọc ảnh khi clipboard có file `image/*` (`clipboardData.items`), không được chặn `Ctrl+V` văn bản bình thường vào các ô nhập Tên đề / Lỗi sai / Ghi chú!
3. **Số câu sai vượt giới hạn môn**: Ví dụ AI đọc nhầm câu `15` ở Phần I môn Toán TN (chỉ có 12 câu) → phải lọc/clamp `n >= 1 && n <= cfg.p1Count` để không làm âm điểm `recalcTnPartScore`.
4. **Dữ liệu JSON từ Gemini có dấu markdown ` ```json ` hoặc giải thích thừa**: `extractJsonFromText` phải bóc sạch trước khi `JSON.parse`, nếu lỗi thì báo rõ toast không làm sập modal.

---

## Kế hoạch kiểm thử (Verification)

1. **Cú pháp JS**:
   ```bash
   node --check automation.js && node --check app.js && node --check mastery.js
   ```
2. **Kiểm thử luồng hoàn chỉnh (`http://localhost:8080`)**:
   - **API Key Isolation**: Lưu thử 1 chuỗi giả `"TEST_KEY_123"` trong `#modal-gemini-settings` → kiểm tra `localStorage.getItem('studyos_gemini_api_key')` có giá trị, rồi bấm `Xuất .json` kiểm tra file tải về **KHÔNG** chứa `"TEST_KEY_123"`.
   - **Test C1 (chế độ Paste-JSON dự phòng)**: Mở `#modal-exam` chọn `Toán TN` → dán JSON mẫu `{ "examName": "Đề thử AI", "subject": "toan", "p1WrongNums": [9, 12], "p2CorrectCounts": {"1":4,"2":3,"3":2,"4":4}, "p3WrongNums": [6] }` → kiểm tra Phần I tự động = `2.5đ` (mở sẵn câu 9, 12 đỏ), Phần II = `2.75đ`, Phần III = `2.5đ`, Tổng = `7.75 / 10`.
   - **Test C2 (chế độ Paste-JSON dự phòng)**: Mở tab `Chuyên đề` → `✨ AI Tách mục lục` → dán JSON 2 chuyên đề + 4 dạng toán nhỏ → kiểm tra cây xem trước, bỏ tick 1 dạng, bấm Nhập → kiểm tra cây chuyên đề cập nhật đúng, F5 còn nguyên; thử nhập lại lần 2 xác nhận **gộp thông minh không tạo trùng**.
   - **Mobile `360px`**: Mở `#modal-exam`, `#modal-ai-syllabus`, `#modal-gemini-settings` ở `360x800` → 0 tràn ngang, 0 lỗi Console.
