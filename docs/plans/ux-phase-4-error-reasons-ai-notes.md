# Phase 4: Quản lý Nguyên nhân mất điểm (`state.errorReasons`) & Nâng cấp AI đọc ghi chú bảng điểm

- **Phạm vi**:
  1. Biến danh sách **Nguyên nhân mất điểm** thành **1 danh sách chung cho tất cả các môn** do người dùng tự quản lý (`state.errorReasons`): gắn nút **`⚙ Quản lý`** ngay cạnh khu vực chọn chip trong `#modal-exam`, mở modal `#modal-error-reasons` cho phép **Thêm / Đổi tên (cập nhật đồng bộ luôn các đề cũ) / Sắp xếp / Xóa (vẫn giữ nguyên dữ liệu lịch sử trên các đề cũ) / Khôi phục mặc định**, đồng bộ tức thì với `#modal-exam`, bộ lọc `#mh-reason-filter` ở Lịch sử đề, biểu đồ `#chart-error-reasons` ở Biểu đồ phong độ, `.json` backup và Firestore doc `exams` (`sync.js`).
  2. Nâng cấp **AI Quét ảnh bảng điểm** (cả **Gemini Vision API** lẫn **Copy Prompt 0đ**, cho cả **TN THPT** lẫn **HSG Toán**) để AI đọc hiểu cả phần ghi chú lỗi sai / lưu ý viết kế bên bảng điểm và tự điền tách bạch vào **`Những lỗi sai cần lưu ý (hiển thị trong Chi tiết đề)`** (`#exam-mistakes`) và **`Nhận xét chung về đề & Ghi chú`** (`#exam-comment`).
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành **Phase 1**, **Phase 2** và **Phase 3**.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 4 của lộ trình Nâng cấp UX Chuyên đề – Luyện đề, Kéo thả, Quản lý Lỗi sai & AI Đọc Ghi chú theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-ux-polish-workflow.md và docs/plans/ux-phase-4-error-reasons-ai-notes.md.
2. Triển khai trọn vẹn Phase 4 trong app.js, automation.js, mastery.js, sync.js, style.css, mobile.css và index.html (tăng ?v=... tương ứng trong index.html):
   - Thêm state.errorReasons (1 danh sách chung cho mọi môn, mặc định 7 loại lỗi, tương thích ngược loadState / Nhập .json / Firestore doc `exams` trong sync.js).
   - Gắn nút "⚙ Quản lý" cạnh "Nguyên nhân mất điểm (chọn nhanh)" trong #modal-exam mở modal #modal-error-reasons (Thêm, Đổi tên cập nhật đồng bộ sang mọi đề cũ, Sắp xếp lên/xuống, Xóa giữ nguyên lịch sử đề cũ, Khôi phục mặc định); đồng bộ tức thì sang chip chọn trong #modal-exam, dropdown lọc #mh-reason-filter trong mastery.js và biểu đồ #chart-error-reasons trong app.js.
   - Nâng cấp buildExamScanPrompt (cả TN THPT & HSG, cho cả Gemini Vision API và Copy Prompt 0đ) trong automation.js trả thêm 2 trường tách bạch "mistakes" và "comment" khi đọc ghi chú kế bên bảng điểm (không bịa khi ảnh không có ghi chú).
   - Nâng cấp applyScannedExamToModal trong app.js điền tách bạch "mistakes" -> #exam-mistakes và "comment" -> #exam-comment (nối thêm xuống dòng nếu ô đã có chữ trước, giữ fallback tương thích trường "notes" cũ).
3. Kiểm thử đầy đủ: chạy node --check cho toàn bộ JS đã sửa, viết Node unit test cho quản lý state.errorReasons (thêm, đổi tên cascade sang đề cũ, xóa giữ lịch sử, fallback JSON cũ) và applyScannedExamToModal (mistakes + comment, nối tiếp không mất chữ cũ, legacy notes); kiểm thử thực tế qua HTTP server cục bộ trên Desktop 1280×800 và Mobile 360×800 (mở #modal-error-reasons từ trong #modal-exam, đổi tên/thêm/xóa lỗi và kiểm tra Lịch sử đề + Biểu đồ + Xuất/Nhập JSON; test dán JSON AI có mistakes & comment; 0 lỗi Console, 0 tràn ngang).
4. Cập nhật AGENTS.md (nếu cần) và đánh dấu [x] Phase 4 trong docs/plans/megaplan-ux-polish-workflow.md.
5. Tự động git commit và git push origin main, rồi in nguyên văn Prompt mở phiên của Phase 5 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. Ngay cạnh dòng nhãn `Nguyên nhân mất điểm (chọn nhanh)` trong `#modal-exam` có nút **`⚙ Quản lý`**:
   - Bấm vào mở ngay `#modal-error-reasons` nổi rõ trên `#modal-exam` (nhờ Modal Stack Phase 1).
   - Danh sách dùng **chung cho mọi môn** (`hsg`, `toan`, `ly`, `hoa`).
   - Có đủ các thao tác: **Thêm loại lỗi mới** (chống trùng hoa/thường), **Đổi tên** (tự động đổi tên tương ứng trong mọi đề đã lưu ở `state.exams` + giữ trạng thái chip đang chọn trong `#modal-exam`), **Sắp xếp lên/xuống**, **Xóa** (chỉ bỏ khỏi danh sách chip chọn nhanh, vẫn giữ dữ liệu trên đề cũ), và **Khôi phục mặc định** (7 loại gốc).
   - Mọi thay đổi phản ánh tức thì trên `#modal-exam`, dropdown lọc `#mh-reason-filter` ở tab `Chuyên đề & Luyện đề` (`Lịch sử đề`), biểu đồ `#chart-error-reasons` ở `Biểu đồ phong độ`, xuất/nhập `.json`, và Firestore (`sync.js`).
2. Khi chạy **AI Quét ảnh bảng điểm** (bằng Gemini API hoặc dán JSON từ Copy Prompt 0đ):
   - Prompt hướng dẫn AI đọc kỹ cả chữ viết tay/gõ máy ghi chú lỗi sai và nhận xét ở cạnh/lề bảng điểm, tách riêng rõ ràng thành `"mistakes"` và `"comment"` (trả `""` nếu ảnh không có ghi chú).
   - `applyScannedExamToModal` tự điền `"mistakes"` vào **`Những lỗi sai cần lưu ý (hiển thị trong Chi tiết đề)`** (`#exam-mistakes`) và `"comment"` vào **`Nhận xét chung về đề & Ghi chú`** (`#exam-comment`). Nếu ô đã có sẵn chữ người dùng gõ trước đó thì **nối thêm xuống dòng** (không ghi đè mất chữ).
3. Không lỗi cú pháp JS, 0 lỗi Console, 0 tràn ngang trên Desktop `1280×800` & Mobile `360×800`.

---

## Đặc tả kỹ thuật chi tiết

### 1. `[MODIFY] app.js` — Quản lý `state.errorReasons` & Mapper AI Notes
1. **Dữ liệu & Lưu trữ `state.errorReasons`**:
   - Giữ `DEFAULT_ERROR_REASONS = ['Tính nhầm', 'Đọc sót đề', 'Hiểu sai đề', 'Thiếu thời gian', 'Hổng kiến thức', 'Bẫy lý thuyết', 'Mất điểm trình bày']` (có thể giữ biến tương thích `ALL_ERROR_REASONS` trỏ fallback hoặc cập nhật động).
   - Trong `defaultState()`: bổ sung `errorReasons: [...DEFAULT_ERROR_REASONS]`.
   - Trong `loadState()` và `input-import-json` restore: hợp nhất an toàn — nếu `Array.isArray(parsed.errorReasons) && parsed.errorReasons.length`, lọc chuỗi rỗng & khử trùng theo chữ thường; nếu dữ liệu cũ chưa có thì gán `[...DEFAULT_ERROR_REASONS]`.
   - Expose 2 hàm toàn cục:
     - `window.getErrorReasons()`: trả về mảng danh sách đang quản lý (`state.errorReasons`), fallback `DEFAULT_ERROR_REASONS`.
     - `window.getAllKnownErrorReasons()`: gộp `getErrorReasons()` + mọi chuỗi nguyên nhân cũ vẫn đang xuất hiện trong `state.exams` (để bộ lọc Lịch sử & Biểu đồ không bao giờ bỏ sót dữ liệu lịch sử sau khi xóa 1 loại lỗi!).
2. **Nút `⚙ Quản lý` & Modal `#modal-error-reasons`**:
   - Trong `index.html` (hoặc `injectDynamicControls()` trong `app.js`): biến `<label>Nguyên nhân mất điểm (chọn nhanh)</label>` thành hàng flex `.reason-label-row` gồm label bên trái và nút `<button type="button" class="btn-ghost btn-xs" id="btn-open-error-reasons">⚙ Quản lý</button>` bên phải.
   - Inject modal `#modal-error-reasons` vào `document.body` (dùng Modal Stack Phase 1 nên luôn nổi trên `#modal-exam`):
     - Form thêm: input + `+ Thêm` (cắt khoảng trắng, chặn trống, chặn trùng không phân biệt hoa/thường NFC).
     - Danh sách `#error-reasons-manage-list`: mỗi dòng hiện tên nguyên nhân, số đề đang gắn (`N đề`), nút lên/xuống (`▲`/`▼` nhỏ), nút sửa tên `✎` (chuyển sang ô sửa inline + `✓ Lưu` + `Hủy`), nút xóa `✕`.
     - Footer có nút **`↺ Khôi phục mặc định`** (`askConfirm` rồi gán lại 7 mục mặc định, không xóa dữ liệu trong `state.exams`).
     - Khi **Đổi tên** từ `oldName` sang `newName`:
       - Kiểm tra trùng tên với mục khác.
       - Cập nhật `state.errorReasons[idx] = newName`.
       - Duyệt toàn bộ `state.exams`: nếu `Array.isArray(ex.reasons)` chứa `oldName`, thay thế bằng `newName` và khử trùng.
       - Cập nhật cả các nút chip đang `.active` trong `#exam-reasons-container` nếu đang mở `#modal-exam`.
     - Sau mọi thao tác Thêm / Đổi tên / Sắp xếp / Xóa / Khôi phục: `saveState()`, gọi `renderReasonChips(...)` bảo toàn danh sách đang chọn trên form `#modal-exam`, gọi `renderManageErrorReasonsList()`, gọi `renderAnalytics()`, gọi `renderExamsTable()` / phát `window.dispatchEvent(new CustomEvent('studyos:error-reasons-changed'))`.
3. **Cập nhật `renderReasonChips` & `#chart-error-reasons`**:
   - `renderReasonChips(subject, selectedReasons)`: lấy danh sách từ `getErrorReasons()` (dùng chung cho mọi môn!), đồng thời nếu `selectedReasons` có chứa một nhãn cũ đã bị xóa khỏi danh sách chính, vẫn hiển thị thêm chip đó (có class `.is-legacy-reason`) để khi sửa đề cũ không bị âm thầm mất tag lỗi đã lưu!
   - `renderAnalytics()` (`#chart-error-reasons`): gom đếm trên `errExams` theo `getErrorReasons()` + mọi nhãn cũ còn tồn tại trên `errExams` có `count > 0`, dùng bảng màu pastel xoay vòng để không bị giới hạn 7 màu.
4. **Nâng cấp `applyScannedExamToModal(parsed)`**:
   - Tạo helper `appendScanText(el, text)`:
     - `const clean = typeof text === 'string' ? text.trim() : ''; if (!el || !clean) return;`
     - Nếu `!el.value.trim()`: `el.value = clean;`
     - Ngược lại nếu `!el.value.includes(clean)`: `el.value = el.value.trim() + '\n' + clean;`
   - Đọc riêng `const mistakesText = typeof parsed.mistakes === 'string' ? parsed.mistakes.trim() : '';` → `appendScanText(mistakesEl, mistakesText);`
   - Đọc riêng `const commentText = typeof parsed.comment === 'string' ? parsed.comment.trim() : '';` → `appendScanText(commentEl, commentText);`
   - Tương thích ngược: nếu cả `mistakesText` lẫn `commentText` đều rỗng mà `typeof parsed.notes === 'string' && parsed.notes.trim()`, áp dụng `parsed.notes` vào `#exam-mistakes` (nếu trống) hoặc `#exam-comment` như trước.

### 2. `[MODIFY] mastery.js`
- Trong `syncHistoryFilterControls()` (`line 2945`): lấy danh sách cho `#mh-reason-filter` từ `window.getAllKnownErrorReasons?.() || []` thay vì `ALL_ERROR_REASONS` cứng.
- Lắng nghe thêm sự kiện `studyos:error-reasons-changed`: gọi `syncHistoryFilterControls()` và nếu Lịch sử đề đang mở thì `renderExamHistoryView()`.

### 3. `[MODIFY] sync.js`
- Trong `buildExamsPayload()` (`line 168`): bổ sung `errorReasons: Array.isArray(state.errorReasons) ? state.errorReasons : null`.
- Trong `applyRemoteExams(data)`: nếu `Array.isArray(data?.errorReasons) && data.errorReasons.length > 0`, cập nhật `state.errorReasons = data.errorReasons`; nếu payload từ thiết bị cũ không có trường này, giữ nguyên `state.errorReasons` cục bộ để không xóa mất tùy chỉnh.

### 4. `[MODIFY] automation.js`
- Trong `buildExamScanPrompt(subjectKey)` (`lines 2272-2313`) cho cả `hsg` và `tn`:
  - Nêu rõ nhiệm vụ: đọc kỹ **cả bảng điểm lẫn mọi chữ viết tay / gõ máy ghi chú lỗi sai, lưu ý câu làm nhầm hoặc nhận xét tổng quan ghi bên cạnh / dưới bảng điểm**.
  - Đổi/bổ sung schema JSON:
    - `"mistakes"`: chuỗi tổng hợp các lỗi sai cụ thể, câu mất điểm, kiến thức quên/nhầm hoặc lưu ý cần tránh rút ra từ ghi chú cạnh bảng điểm (ngăn cách mỗi ý bằng `\n`; để `""` nếu ảnh không có ghi chú lỗi).
    - `"comment"`: chuỗi nhận xét chung về đề (độ khó, thời gian, tâm lý, đánh giá tổng quan) nếu ảnh có ghi (để `""` nếu không có).
    - Quy tắc chống bịa: nếu ảnh chỉ có điểm số thuần túy mà không có chữ ghi chú lỗi hay nhận xét nào, **bắt buộc trả `""` cho `"mistakes"` và `"comment"`**.
- Cập nhật text mô tả ngắn trong `#exam-ai-scan-bar` (`automation.js:2340, 2358, 2437, 2448, 2531`) để nhắc tính năng AI tự đọc ghi chú lỗi sai & nhận xét bên cạnh bảng điểm.

### 5. `[MODIFY] style.css`, `mobile.css`, `index.html`
- Cập nhật markup `.reason-label-row` + `#btn-open-error-reasons` trong [`index.html`](../../index.html) (hoặc tiêm gọn trong `app.js`).
- Style cho `.reason-label-row`, `#modal-error-reasons`, `.err-reason-manage-row`, `.err-reason-edit-row`, `.reason-chip-btn.is-legacy-reason`, đảm bảo vừa vặn trên `360px` Mobile.
- Tăng `?v=...` trong [`index.html`](../../index.html).

---

## Kế hoạch kiểm thử (Verification)

1. **Kiểm tra tĩnh & Unit Test Node**:
   ```bash
   node --check app.js && node --check automation.js && node --check mastery.js && node --check sync.js
   ```
   - Chạy test Node kiểm chứng:
     - Thêm, đổi tên (kiểm tra tự cập nhật trên `state.exams` và khử trùng nếu đề đã có sẵn tên đích), xóa (kiểm tra `state.exams` cũ vẫn giữ nguyên), khôi phục mặc định, khôi phục JSON cũ thiếu `errorReasons`.
     - `applyScannedExamToModal`: JSON có cả `mistakes` và `comment` điền đúng 2 ô riêng; nối thêm không ghi đè khi ô đã có sẵn chữ; JSON kiểu cũ chỉ có `notes` vẫn fallback chuẩn.
2. **Kiểm thử trình duyệt thực tế (`python3 -m http.server`) trên Desktop `1280×800` & Mobile `360×800`**:
   - Mở `#modal-exam` → bấm `⚙ Quản lý` cạnh `Nguyên nhân mất điểm`:
     - Modal `#modal-error-reasons` nổi rõ trên `#modal-exam`.
     - Thử Thêm `"Quên điều kiện"` → thấy ngay chip mới trên `#modal-exam`, trong `#mh-reason-filter` ở Lịch sử đề và trong biểu đồ `#chart-error-reasons`.
     - Thử Đổi tên 1 mục đã gắn trên đề cũ → kiểm tra đề cũ trong Lịch sử đề & Biểu đồ tự đổi sang tên mới.
     - Thử Xóa 1 mục → không còn trong chip mới nhưng đề cũ vẫn giữ lịch sử.
     - Thử Khôi phục mặc định.
   - Mở `#modal-exam` → mở `📋 Copy Prompt / Dán JSON`:
     - Kiểm tra Prompt copy ra cho cả Toán TN và HSG Toán đã có rõ chỉ dẫn đọc ghi chú lỗi sai & nhận xét bên cạnh bảng điểm (`"mistakes"` & `"comment"`).
     - Dán JSON mẫu có `"mistakes"` & `"comment"` → bấm Áp dụng → kiểm tra `#exam-mistakes` và `#exam-comment` điền tách bạch chính xác; thử gõ sẵn 1 dòng vào `#exam-mistakes` rồi dán tiếp → dòng cũ vẫn còn, dòng mới nối xuống dưới.
   - Kiểm tra Xuất/Nhập `.json`, `buildExamsPayload()` (`sync.js`), F5 reload giữ nguyên `state.errorReasons`.
   - Đảm bảo **0 lỗi Console** và **0 tràn ngang** (`scrollWidth <= innerWidth`) trên Mobile `360×800`.

---

## Quy trình hoàn tất Phase 4
1. Đảm bảo sạch file tạm (`git status`).
2. Cập nhật [`AGENTS.md`](../../AGENTS.md) và đánh dấu `- [x]` cho **Phase 4** trong [`docs/plans/megaplan-ux-polish-workflow.md`](./megaplan-ux-polish-workflow.md).
3. Tự động `git add`, `git commit` và `git push origin main`.
4. In lại nguyên văn khung **Prompt mở phiên của Phase 5** ở cuối câu trả lời.
