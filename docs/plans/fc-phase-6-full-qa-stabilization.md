# Phase 6: Kiểm thử Tổng Toàn Diện (QA E2E) & Ổn Định Hóa

> **Thuộc lộ trình**: [`megaplan-flashcards.md`](./megaplan-flashcards.md) (Phase **6 / 6 — Phase cuối**)
> **Mục tiêu**: Kiểm tra tổng toàn diện toàn bộ hệ thống Flashcard mới lẫn hồi quy các tính năng cũ của `studyos-2027` trên cả Desktop (`1280×800`) và Mobile (`360×800`), xác nhận mọi file từ Phase 1–5 ổn định, 0 lỗi Console, 0 tràn ngang, và sửa triệt để mọi lỗi phát sinh.

---

## 1. Kiểm tra tự động (CLI & Unit Tests)

Chạy đầy đủ:
1. `node --check flashcards-store.js flashcards.js sync.js app.js mastery.js exam-papers.js resources.js`
2. `node scripts/test-flashcards.mjs`
3. `node scripts/test-mastery-upgrade.mjs`
4. `node scripts/test-exam-papers.mjs`
5. `node scripts/test-goals-journal.mjs`
6. Kiểm tra cache-busting `?v=N` trong `index.html` cho mọi file CSS/JS đã thêm/sửa.

---

## 2. 10 Hạng mục QA E2E trên trình duyệt thật (Desktop `1280×800` & Mobile `360×800`)

1. **Điều hướng & Cây 4 tầng dùng chung**: mở tab `🃏 Flashcard`, duyệt Môn → Chuyên đề → Chương → Bài → Mục nhỏ, thêm mục nhanh từ Flashcard thấy ngay bên `Chuyên đề & Luyện đề`, kiểm tra Drawer chọn bài trên Mobile `360×800`.
2. **Fallback khi xóa node bên Chuyên đề**: xóa 1 node đang có thẻ → thẻ không mất, hiện gọn trong `📦 Thẻ chưa gắn mục` và dời sang nhánh khác thành công.
3. **CRUD, 2 Bộ thẻ, KaTeX & Ảnh nén**: thêm/sửa/xóa/undo 5s cho cả `📘 Lý thuyết` & `⚠️ Lỗi sai hay mắc`; dán/chọn ảnh nén JPEG `<= 800px` nền trắng; kiểm tra công thức KaTeX render đẹp, không vỡ khung.
4. **Bộ Tạo Prompt AI tùy biến**: kiểm tra đủ tổ hợp 3 nguồn input (`Ảnh bài học`, `Video/Transcript`, `Ảnh bài sai`) × 3 loại bộ (`Lý thuyết`, `Lỗi sai`, `Cả 2`) × 3 mức chi tiết + tùy chọn số thẻ & tự chia `subtopic` + nút Copy 1 chạm.
5. **Import JSON AI chịu lỗi & Dedupe**: dán văn bản thừa ngoài fence ```` ```json ```` có chứa LaTeX backslash đơn (`\frac`, `\sqrt`, `\Rightarrow`) → parser tự sửa & render KaTeX đúng; thẻ trùng bị gắn cờ & tự bỏ tích; sửa nhanh tại chỗ & tự tạo `subtopic` con trong `StudyOSMastery`.
6. **Phiên học 3D Flip + SM-2 + Phím tắt**: lật 3D mượt (và fade nhẹ khi `motion=light|off`), phân biệt rõ màu thẻ Lý thuyết vs Lỗi sai, 4 nút `1-4` tính đúng `interval`/`dueDate`, thẻ `Quên` lặp lại cuối hàng đợi, phím tắt `Space/Enter/1-4/H/E/Esc`, phóng to ảnh & confetti tổng kết.
7. **Ôn tự do / Nhồi (Cram) & Gộp nhánh**: ôn gộp toàn bộ 1 Chuyên đề / Môn, bật xáo trộn, đảo mặt `Sau → Trước`, lọc riêng `Lỗi sai` → xác nhận `srs`/`dueDate` không bị thay đổi.
8. **Liên kết 2 chiều Hệ sinh thái**: mở từ node Chuyên đề ↔ Flashcard; bấm `🃏 Tạo Flashcard Lỗi sai` từ câu sai/lưu ý trong `#modal-exam-detail` (chống trùng `sourceRef` & đổi nhãn `🃏 Đã tạo thẻ`); thẻ nhắc Tab `Hôm nay`; deep-link `?tab=flashcards&subject=...&node=...`.
9. **Export/Import `.json` & Cloud Sync chia mảnh `<= 700 KB`**: xác nhận `studyos_flashcards_v1` tách hoàn toàn khỏi `studyos_2027_v1`, xuất & nhập lại file `.json` giữ nguyên 100% thẻ + ảnh + lịch SM-2 + Streak; kiểm tra `packIntoChunks` luôn `<= 700 KB` UTF-8 và `mergeRemote` tôn trọng `tombstones`.
10. **Hồi quy các tab cũ & Sạch lỗi**: kiểm tra nhanh `Hôm nay`, `Lịch tuần & TKB`, `Chuyên đề & Luyện đề`, `Focus & Thi thử`, `Biểu đồ phong độ`, `📔 Nhật ký`, `⚙ Cài đặt`; xác nhận 0 lỗi Console, 0 request 404, 0 tràn ngang trên Mobile `360×800`.

---

## 3. Hoàn tất & Đóng gói

- Sửa triệt để mọi lỗi phát sinh trong quá trình kiểm thử và chạy lại bước kiểm chứng tương ứng.
- Tăng `?v=N` trong `index.html` nếu có bất kỳ chỉnh sửa CSS/JS nào.
- Cập nhật `AGENTS.md`: đánh dấu lộ trình `megaplan-flashcards.md` **đã hoàn tất 6/6 Phase** và rà soát đầy đủ `## Bản đồ mã nguồn` + `## Stack & Kiến trúc`.
- Tự động `git add`, `git commit`, `git push origin main` và báo cáo kết quả chi tiết cho chủ dự án.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy triển khai Phase 6 (Kiểm thử tổng toàn diện QA E2E & Ổn định hóa) của hệ thống Flashcard Thông minh cho StudyOS 2027.
Đọc AGENTS.md, docs/plans/megaplan-flashcards.md và docs/plans/fc-phase-6-full-qa-stabilization.md trước khi thực hiện.
Nhiệm vụ chính:
1. Chạy node --check cho mọi file liên quan và chạy đầy đủ các bộ unit test (test-flashcards.mjs, test-mastery-upgrade.mjs, test-exam-papers.mjs, test-goals-journal.mjs).
2. Kiểm thử toàn bộ 10 hạng mục QA E2E trên trình duyệt thật (Desktop 1280x800 & Mobile 360x800), đặc biệt chú ý hồi quy các tab hiện có, 0 lỗi Console, 0 request 404 và 0 tràn ngang.
3. Sửa triệt để mọi lỗi phát sinh, xác minh lại và tăng ?v=N trong index.html nếu có chỉnh sửa CSS/JS.
4. Cập nhật AGENTS.md đánh dấu hoàn tất 6/6 Phase, tự động git commit + git push origin main và báo cáo kết quả chi tiết kèm tóm tắt những lỗi đã sửa.
```
