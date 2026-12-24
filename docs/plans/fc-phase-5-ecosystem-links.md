# Phase 5: Kết nối 2 chiều Hệ sinh thái StudyOS (Chuyên đề, Câu sai Đề thi & Tab Hôm nay)

> **Thuộc lộ trình**: [`megaplan-flashcards.md`](./megaplan-flashcards.md) (Phase **5 / 6**)
> **Phụ thuộc**: Phase 1–4 đã hoàn tất.
> **Mục tiêu**: Liên kết mượt mà tab **`🃏 Flashcard`** với **`Chuyên đề & Luyện đề`**, danh sách **Câu sai / Câu lưu ý trong Đề thi (`#modal-exam-detail` & `exam_extracts`)**, **Tab `Hôm nay`** và deep-link URL trong `resources.js`.

---

## 1. Phạm vi tệp chỉnh sửa

- **[MODIFY] `mastery.js`** & **[MODIFY] `mastery.css`**:
  - Gắn huy hiệu nhẹ **`🃏 N`** (hoặc **`🃏 N đến hạn`** nếu > 0) trên các node cây 4 tầng khi có thẻ Flashcard; bấm vào mở thẳng đúng nhánh bên tab Flashcard (`window.openFlashcardsForNode(subjectKey, nodeId)`).
  - Thêm thẻ/pill nhắc nhanh **`🃏 Flashcard hôm nay`** trên Tab `Hôm nay` (hiện số thẻ đến hạn + nút `Ôn ngay →` mở thẳng phiên học SM-2).
- **[MODIFY] `flashcards.js`**:
  - Thêm nút **`↗ Mở bên Chuyên đề`** ở header nhánh đang chọn (gọi `window.jumpToMasteryNode(subjectKey, nodeId)`).
  - Expose **`window.openFlashcardEditorFromMistake(prefill)`** để `exam-papers.js`/`app.js` mở thẳng `#modal-fc-editor` với dữ liệu điền sẵn (`deckType: 'mistake'`, chống trùng qua `sourceRef`).
- **[MODIFY] `exam-papers.js`** & **[MODIFY] `app.js`**:
  - Thêm nút **`🃏 Tạo Flashcard Lỗi sai`** cạnh từng câu sai / câu lưu ý trong `#modal-exam-detail` (hiển thị từ `exam_extracts`).
  - Khi bấm: tự điền Mặt trước (đề bài/câu hỏi KaTeX + gắn ngữ cảnh đề), Mặt sau (đáp án đúng + nguyên nhân mất điểm / ghi chú lỗi sai), `sourceType: 'exam_extract'`, `sourceRef: 'exam:<examId>:<qKey>'`, chọn sẵn nhánh `subjectKey` / `nodeId` của đề thi (nếu có).
  - Nếu `sourceRef` đã tồn tại trong `StudyOSFlashcards.findBySourceRef(sourceRef)`, đổi nhãn nút thành **`🃏 Đã tạo thẻ`** và bấm vào sẽ mở sửa thẻ cũ thay vì tạo trùng.
- **[MODIFY] `resources.js`**:
  - Hỗ trợ deep-link URL `?tab=flashcards&subject=...&node=...` (chờ DOM & dữ liệu sẵn sàng rồi nhảy thẳng tới nhánh tương ứng).
- **[MODIFY] `index.html`**:
  - Tăng `?v=N` cho mọi file CSS/JS đã chỉnh sửa.

---

## 2. Quy tắc giữ giao diện tối giản & an toàn

- Giữ nguyên quy tắc **Tab `Hôm nay` tối giản**: thẻ nhắc Flashcard đặt gọn 1 dòng (compact pill/card), tự dịu màu khi `0` thẻ đến hạn và **không** thêm cảnh báo đề chờ nhập điểm.
- Không sửa schema của `state.exams`, `exam_extracts` hay `hsg_toan_tphcm`; mọi liên kết đều đọc an toàn (fail-soft nếu module Flashcard chưa nạp).
- Bảo đảm tất cả nút mới vẫn gọn gàng, không tràn dòng trên Mobile `360×800`.

---

## 3. Kế hoạch kiểm thử (Verification)

1. `node --check flashcards.js mastery.js exam-papers.js app.js resources.js`
2. Chạy các bộ unit test: `node scripts/test-flashcards.mjs`, `node scripts/test-mastery-upgrade.mjs`, `node scripts/test-exam-papers.mjs`.
3. Kiểm thử thực tế trên Desktop `1280×800` & Mobile `360×800`:
   - Mở từ node bên `Chuyên đề & Luyện đề` → nhảy đúng sang nhánh bên `Flashcard`, và chiều ngược lại `↗ Mở bên Chuyên đề`.
   - Mở `#modal-exam-detail` có câu sai/lưu ý → bấm `🃏 Tạo Flashcard Lỗi sai` → dữ liệu KaTeX + đáp án + nguyên nhân sai điền sẵn chuẩn → lưu xong đổi nhãn `🃏 Đã tạo thẻ` không tạo trùng.
   - Tab `Hôm nay` hiển thị đúng số thẻ đến hạn và bấm `Ôn ngay` vào thẳng phiên học SM-2.
   - Mở URL `?tab=flashcards&subject=...&node=...` nhảy thẳng đúng tab & nhánh.
   - 0 lỗi Console, 0 tràn ngang.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy triển khai Phase 5 của hệ thống Flashcard Thông minh cho StudyOS 2027.
Đọc AGENTS.md, docs/plans/megaplan-flashcards.md và docs/plans/fc-phase-5-ecosystem-links.md trước khi sửa code.
Nhiệm vụ chính:
1. mastery.js / mastery.css: hiển thị badge số thẻ Flashcard & nút mở nhanh sang đúng nhánh trên cây 4 tầng; thêm thẻ nhắc gọn "🃏 Flashcard hôm nay" trên Tab Hôm nay (bấm Ôn ngay vào thẳng SM-2).
2. flashcards.js: thêm nút "↗ Mở bên Chuyên đề" và expose window.openFlashcardEditorFromMistake(prefill).
3. exam-papers.js / app.js: thêm nút "🃏 Tạo Flashcard Lỗi sai" trên từng câu sai/câu lưu ý trong #modal-exam-detail, prefill KaTeX + đáp án + nguyên nhân sai với sourceRef chống trùng (đổi nhãn "🃏 Đã tạo thẻ" khi đã tồn tại).
4. resources.js: hỗ trợ deep-link ?tab=flashcards&subject=...&node=....
5. Tăng ?v=N trong index.html, chạy node --check + toàn bộ unit test liên quan, kiểm tra Desktop 1280x800 & Mobile 360x800.
Sau khi hoàn tất: cập nhật AGENTS.md, tự động git commit + git push origin main, và in sẵn nguyên văn Prompt mở phiên Phase 6.
```
