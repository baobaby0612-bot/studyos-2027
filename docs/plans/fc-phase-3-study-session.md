# Phase 3: Trình học Flashcard tương tác (3D Flip, SM-2, Ôn tự do/Nhồi, Gộp nhánh & Phím tắt)

> **Thuộc lộ trình**: [`megaplan-flashcards.md`](./megaplan-flashcards.md) (Phase **3 / 6**)
> **Phụ thuộc**: Phase 1 & Phase 2 đã hoàn tất.
> **Mục tiêu**: Xây dựng trải nghiệm học tập trung **`#modal-fc-study`** với thẻ lật 3D mượt mà, chế độ SM-2 (4 nút `Quên / Khó / Ổn / Dễ`), chế độ Ôn tự do / Nhồi trước thi (Cram Mode không làm lệch lịch SM-2), gộp ôn cả Môn/Chuyên đề/Chương/Bài, phím tắt PC, màn hình Tổng kết phiên & confetti pastel.

---

## 1. Phạm vi tệp chỉnh sửa

- **[MODIFY] `flashcards.js`** — bổ sung module Study Session & `#modal-fc-study`.
- **[MODIFY] `flashcards.css`** — thêm style 3D Flip (`perspective`, `transform-style: preserve-3d`, `backface-visibility: hidden`), fallback fade khi `data-motion="light|off"`, theme phân biệt `theory` / `mistake`, thanh tiến độ, nút SM-2, overlay phóng ảnh & màn hình Tổng kết.
- **[MODIFY] `index.html`** — tăng `?v=N` cho `flashcards.js` và `flashcards.css`.

---

## 2. Yêu cầu kỹ thuật chi tiết

### 2.1. Khởi tạo Phiên học (`openStudySession(options)`)
- Hỗ trợ 2 chế độ rõ ràng:
  1. **`mode: 'sm2'` (Ôn đến hạn SM-2)**: lấy hàng đợi `getDueQueue(...)`, cập nhật `reviewCard(card.id, quality)` sau mỗi lần đánh giá; nếu chọn **`1: Quên`**, tự động chèn thẻ lại vào cuối hàng đợi phiên (tối đa lặp lại cho tới khi nhớ) để người học ôn lại ngay trong buổi.
  2. **`mode: 'cram'` (Ôn tự do / Nhồi trước thi)**: mở thanh chọn nhanh trước khi bắt đầu hoặc bật công tắc nhỏ trong phiên:
     - Gộp toàn bộ mục con (`includeDescendants`).
     - Lọc bộ: `Tất cả` | `📘 Lý thuyết` | `⚠️ Lỗi sai`.
     - Lọc mức: `Tất cả` | `Chưa vững / Lỗi nhiều`.
     - Tùy chọn **`Xáo trộn thứ tự`** & **`Đảo mặt (Sau → Trước)`**.
     - Đánh giá trong Cram Mode **tuyệt đối không thay đổi `srs` / `dueDate`** (chỉ đánh dấu *Đã qua* / *Xem lại cuối phiên*).

### 2.2. Giao diện Thẻ 3D Flip (`#modal-fc-study`)
- Header gọn: tên nhánh đang ôn, pill chế độ (`SM-2` / `Ôn tự do`), bộ đếm `i / N`, thanh tiến độ mượt, nút `✎ Sửa thẻ`, nút `✕ Đóng`.
- Phân biệt màu sắc rõ ràng:
  - `📘 Lý thuyết`: viền xanh pastel `#8ab4f8`.
  - `⚠️ Lỗi sai hay mắc`: viền đỏ san hô / cam pastel `#f28b82` kèm nhãn **`BẪY HAY SAI`** ở mặt trước và **`CÁCH TRÁNH & LÀM ĐÚNG`** ở mặt sau.
- Hỗ trợ hiển thị công thức KaTeX (gọi `renderMathInScope` cho cả 2 mặt ngay khi đổi thẻ), ảnh minh họa bấm vào phóng to (`#modal-fc-img-zoom`), nút **`💡 Gợi ý`** (chỉ hiện khi thẻ có `hint`).
- Tương thích `StudyOSMotion`: lật 3D `rotateY(180deg)` ở `full`, chuyển fade nhanh ở `light`/`off` (giảm mỏi mắt trên Mobile & `prefers-reduced-motion`).
- Tự cuộn mượt khi nội dung mặt sau dài trên màn hình Mobile `360×800`.

### 2.3. Phím tắt PC (bỏ qua khi đang gõ trong input/textarea)
- `Space` / `Enter`: Lật thẻ (hoặc chuyển câu tiếp khi ở Cram).
- `1` / `2` / `3` / `4`: Chọn `Quên` / `Khó` / `Ổn` / `Dễ` (khi thẻ đã lật ở SM-2).
- `H`: Bật/tắt gợi ý.
- `E`: Mở sửa thẻ hiện tại (`#modal-fc-editor`).
- `Esc`: Đóng overlay phóng ảnh hoặc phiên học (ưu tiên qua `StudyOSModalStack`).

### 2.4. Màn hình Tổng kết phiên học
- Hiển thị số thẻ đã ôn, phân bố `Quên / Khó / Ổn / Dễ`, thời lượng buổi học, Streak hiện tại.
- Gọi `window.StudyOSMotion?.celebrate?.()` (confetti pastel nhẹ) khi hoàn thành 100% thẻ đến hạn trong phiên SM-2.
- Nút **`Ôn lại thẻ vừa quên`**, **`Chuyển sang Ôn tự do`**, và **`Đóng`**.

---

## 3. Kế hoạch kiểm thử (Verification)

1. `node --check flashcards.js && node scripts/test-flashcards.mjs`
2. Kiểm thử thực tế trên Desktop `1280×800` & Mobile `360×800`:
   - Lật 3D mượt, phân biệt rõ thẻ Lý thuyết vs Lỗi sai, ảnh phóng to đúng.
   - Đánh giá SM-2 cập nhật `dueDate` & nhãn dự kiến chuẩn xác; chọn `Quên` thẻ quay lại cuối hàng đợi.
   - Chế độ Cram xáo trộn + đảo mặt + lọc riêng `Lỗi sai` không làm lệch `dueDate` trong `localStorage`.
   - Phím tắt `Space / 1-4 / H / E / Esc` hoạt động chuẩn và không ăn phím khi đang sửa thẻ.
   - 0 lỗi Console, 0 tràn ngang trên Mobile `360×800`.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy triển khai Phase 3 của hệ thống Flashcard Thông minh cho StudyOS 2027.
Đọc AGENTS.md, docs/plans/megaplan-flashcards.md và docs/plans/fc-phase-3-study-session.md trước khi sửa code.
Nhiệm vụ chính:
1. Xây dựng trình học #modal-fc-study trong flashcards.js & flashcards.css (tương thích StudyOSModalStack & StudyOSMotion).
2. Hỗ trợ thẻ lật 3D (fallback nhẹ khi motion=light/off), phân biệt rõ bộ Lý thuyết / Lỗi sai, KaTeX 2 mặt, gợi ý & phóng to ảnh minh họa.
3. Hoàn thiện 2 chế độ: SM-2 (4 nút 1-4 kèm nhãn thời gian dự kiến, Quên quay lại cuối hàng đợi) & Ôn tự do/Nhồi (Cram Mode không lệch lịch SM-2, gộp nhánh con, xáo trộn, đảo mặt, lọc riêng Lỗi sai).
4. Hỗ trợ phím tắt PC (Space/Enter, 1-4, H, E, Esc), màn hình Tổng kết phiên & confetti pastel khi hoàn thành 100% thẻ đến hạn.
5. Tăng ?v=N trong index.html, chạy node --check + test-flashcards.mjs, kiểm tra Desktop 1280x800 & Mobile 360x800.
Sau khi hoàn tất: cập nhật AGENTS.md, tự động git commit + git push origin main, và in sẵn nguyên văn Prompt mở phiên Phase 4.
```
