# Phase 4: Bộ Tạo Prompt AI Agent Tùy Biến & Trình Nhập JSON Flashcard Thông Minh

> **Thuộc lộ trình**: [`megaplan-flashcards.md`](./megaplan-flashcards.md) (Phase **4 / 6**)
> **Phụ thuộc**: Phase 1 (`parseAiFlashcardsJson`, `detectDuplicates`) & Phase 2 (`flashcards.js`, `flashcards.css`) đã hoàn tất.
> **Mục tiêu**: Xây dựng modal **`#modal-fc-ai-hub`** 2 tab Sliding Pill giúp chủ dự án: (1) sinh **câu Prompt lệnh cực đầy đủ, chặt chẽ JSON + KaTeX** tùy biến theo nguồn input (ảnh bài học, video/transcript, ảnh bài sai) để đưa cho AI Agent bên ngoài lọc kiến thức; (2) dán JSON kết quả AI trả về để xem trước KaTeX, loại trùng, tự tạo Mục nhỏ (`subtopic`) và lưu hàng loạt 1 chạm.

---

## 1. Phạm vi tệp chỉnh sửa

- **[MODIFY] `flashcards.js`** — bổ sung `buildAiFlashcardPrompt(options)` và modal `#modal-fc-ai-hub` (Tab 1 Prompt Builder + Tab 2 Import JSON & Preview).
- **[MODIFY] `flashcards.css`** — style giao diện 2 tab Sliding Pill, thẻ chọn nguồn/bộ/mức độ, khung xem trước Prompt monospace dễ đọc, bảng duyệt thẻ KaTeX & badge trùng lặp trên cả Desktop & Mobile `360px`.
- **[MODIFY] `index.html`** — tăng `?v=N` cho `flashcards.js` và `flashcards.css`.

---

## 2. Yêu cầu kỹ thuật chi tiết

### 2.1. Tab 1: `✨ Tạo Prompt cho AI Agent`
- **Ngữ cảnh tự điền** từ nhánh đang chọn trong tab Flashcard (cho phép sửa tay): `Môn học` · `Chuyên đề` · `Chương / Phần` · `Bài học` · `Mục nhỏ`.
- **Chọn Nguồn đầu vào (Input Source)** — 3 thẻ rõ ràng:
  1. `📸 Ảnh chụp vở / SGK / Slide bài giảng`: hướng dẫn AI OCR kỹ công thức, bảng biến thiên, điều kiện xác định, chú thích viết tay/bôi đỏ bên lề.
  2. `🎬 Video bài giảng / Transcript / Ghi chú dài`: hướng dẫn AI lọc ý cốt lõi theo dòng chảy bài giảng, bỏ lời dẫn thừa, tách các mẹo/nhấn mạnh "hay sai / lưu ý" của giáo viên thành thẻ `mistake`.
  3. `📝 Ảnh bài làm bị sai / Đề kiểm tra`: hướng dẫn AI đọc đề + bài làm sai của học sinh, tìm **đúng nguyên nhân sai** (thiếu điều kiện, nhầm dấu, sai đơn vị, đọc nhầm đề, chọn sai công thức) và tạo thẻ `mistake` theo cặp *Bẫy / Tình huống sai* → *Cách tránh & Cách làm đúng*.
- **Chọn Loại bộ thẻ**: `📘 Chỉ Lý thuyết` | `⚠️ Chỉ Lỗi sai hay mắc` | `✨ Cả 2 bộ (Lý thuyết + Lỗi sai)`.
- **Chọn Mức độ chi tiết**: `Cô đọng công thức` | `Chuẩn thi HSG / TN THPT` | `Phân tích sâu bẫy & mẹo`.
- **Tùy chọn nâng cao**:
  - Số lượng thẻ gợi ý (`Tự động` / `5` / `10` / `15` / `20` hoặc nhập số).
  - Checkbox **`Cho phép AI tự chia mục nhỏ (subtopic)`** (mặc định bật khi đang đứng ở Bài học/Chương).
  - Ô **`Ghi chú thêm cho AI`** (VD: *"Tập trung phần tham số m"*, *"Nhấn mạnh lỗi điều kiện xác định"*).
- **Khung xem trước Prompt thời gian thực** + nút **`📋 Copy Prompt (1 chạm)`** (kèm Toast xác nhận, fallback `execCommand('copy')` nếu trình duyệt chặn Clipboard API).
- **Nội dung bắt buộc trong mọi Prompt sinh ra**:
  - Vai trò chuyên gia sư phạm Toán / Vật lí / Hóa học luyện thi HSG TP.HCM & TN THPT 2027.
  - Quy tắc sư phạm **1 thẻ = 1 ý nguyên tử (Atomic Card)**, mặt trước phải hỏi trúng trọng tâm, mặt sau ngắn gọn dễ nhớ, không chép nguyên đoạn dài.
  - Quy tắc JSON nghiêm ngặt (`format: "studyos_flashcards_v1"`), chỉ xuất **1 khối JSON hợp lệ** duy nhất.
  - Quy tắc **LaTeX double-backslash** (`\\frac`, `\\sqrt`, `\\Rightarrow`...) nằm trong `$...$` hoặc `$$...$$`, không dùng Unicode lỗi.
  - Giải thích rõ cấu trúc bắt buộc của từng trường `deckType`, `subtopic`, `front`, `back`, `hint`, `tags`.
  - Kèm 1 ví dụ ngắn đúng chuẩn JSON để AI ngoài không bao giờ sai format.

### 2.2. Tab 2: `📥 Dán JSON từ AI & Xem trước`
- Ô textarea lớn dán nguyên văn câu trả lời của AI (chịu được văn bản giải thích dư thừa, fence markdown và lỗi backslash LaTeX đơn).
- Nút **`🔍 Phân tích & Xem trước`** + nút **`📋 Dán nhanh`** + nút **`Nạp mẫu thử`** (dễ test format).
- Nếu parser phải tự sửa lỗi LaTeX nhẹ, hiển thị thông báo xanh dịu *Đã tự động sửa lỗi backslash LaTeX để đọc JSON*.
- **Bảng xem trước từng thẻ đã render KaTeX**:
  - Checkbox chọn/bỏ chọn từng thẻ + nút Chọn tất cả / Bỏ chọn.
  - Badge cảnh báo **`⚠ Có thể trùng`** (tự động bỏ tích các thẻ trùng mạnh `>= 0.85`).
  - Cho phép **đổi `deckType`** (`Lý thuyết` ↔ `Lỗi sai`) và **sửa nhanh Mặt trước / Mặt sau / `subtopic`** ngay trong bảng trước khi lưu.
- **Tùy chọn gắn cây khi lưu**:
  - Mặc định gắn vào nhánh đang chọn.
  - Checkbox **`Tự tạo Mục nhỏ (subtopic) con bên Chuyên đề nếu chưa có`** (nếu bật, tự gọi `StudyOSMastery` tạo node con cấp `<= 4` tương ứng và gắn thẻ đúng vào mục nhỏ đó).
- Nút **`💾 Lưu N thẻ vào Kho Flashcard`** (cập nhật tức thì danh sách, badge Sidebar và phát `studyos:flashcards-changed` để sync Cloud).

---

## 3. Kế hoạch kiểm thử (Verification)

1. `node --check flashcards.js && node scripts/test-flashcards.mjs`
2. Kiểm thử trên Desktop `1280×800` & Mobile `360×800`:
   - Kiểm tra cả 3 nguồn input × 3 loại bộ × 3 mức chi tiết đều sinh Prompt tiếng Việt mạch lạc, tự điền đúng đường dẫn `Môn → Chuyên đề → Bài`, đủ JSON schema & quy tắc double-backslash.
   - Copy Prompt 1 chạm hoạt động đúng.
   - Dán kết quả JSON mẫu có chữ thừa ngoài ```` ```json ```` và LaTeX single backslash `\frac{a}{b}` → parser vẫn đọc sạch, render KaTeX chuẩn.
   - Thẻ trùng lặp bị gắn cờ và tự bỏ tích.
   - Bật tự tạo `subtopic` → node con xuất hiện ngay trong cả tab Flashcard lẫn tab Chuyên đề & Luyện đề.
   - 0 lỗi Console, 0 tràn ngang trên Mobile `360×800`.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy triển khai Phase 4 của hệ thống Flashcard Thông minh cho StudyOS 2027.
Đọc AGENTS.md, docs/plans/megaplan-flashcards.md và docs/plans/fc-phase-4-ai-prompt-import.md trước khi sửa code.
Nhiệm vụ chính:
1. Xây dựng modal #modal-fc-ai-hub 2 tab Sliding Pill trong flashcards.js & flashcards.css.
2. Tab 1 (✨ Tạo Prompt cho AI Agent): tự điền ngữ cảnh 4 tầng, chọn 3 nguồn input (Ảnh bài học / Video-Transcript / Ảnh bài sai), 3 loại bộ (Lý thuyết / Lỗi sai / Cả 2), 3 mức chi tiết, số thẻ gợi ý, tự chia subtopic, ghi chú thêm, xem trước live & nút Copy 1 chạm với quy tắc JSON schema + LaTeX double-backslash chặt chẽ.
3. Tab 2 (📥 Dán JSON từ AI & Xem trước): dùng parseAiFlashcardsJson + detectDuplicates, xem trước KaTeX từng thẻ, tự bỏ tích thẻ trùng, sửa nhanh/đổi bộ tại chỗ, tùy chọn tự tạo Mục nhỏ (subtopic) trong StudyOSMastery khi lưu hàng loạt.
4. Tăng ?v=N trong index.html, chạy node --check + test-flashcards.mjs, kiểm tra Desktop 1280x800 & Mobile 360x800.
Sau khi hoàn tất: cập nhật AGENTS.md, tự động git commit + git push origin main, và in sẵn nguyên văn Prompt mở phiên Phase 5.
```
