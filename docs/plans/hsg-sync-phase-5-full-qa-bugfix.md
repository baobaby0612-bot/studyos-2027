# Phase 5: Kiểm tra tổng toàn diện, Xác nhận ổn định 2 Repo & Sửa lỗi phát sinh (Cả 2 Repo)

- **Phạm vi**: Phase bắt buộc cuối cùng nhằm kiểm thử end-to-end (E2E) toàn bộ các tính năng đồng bộ 2 chiều Kho Bộ Đề Riêng HSG ↔ Toàn bộ hệ sinh thái StudyOS 2027, xác minh các file đã triển khai qua Phase 1–4 hoàn toàn ổn định, kiểm tra hồi quy toàn bộ tính năng cũ trên **CẢ HAI REPO** ở cả **Desktop** và **Mobile (`360×800` & `390×844`)**, và sửa triệt để mọi lỗi phát sinh trước khi bàn giao.
- **Repo kiểm thử & hoàn thiện**: **CẢ HAI REPO** (`/home/antigravity/baobaby0612-bot/hsg_toan_tphcm` và `/home/antigravity/baobaby0612-bot/studyos-2027`).
- **Điều kiện tiên quyết**: Đã hoàn thành Phase 1, Phase 2, Phase 3 và Phase 4.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 5 (Phase cuối cùng — Kiểm tra tổng toàn diện & Sửa triệt để mọi lỗi) của lộ trình Đồng bộ 2 chiều Kho Bộ Đề Riêng HSG ↔ Hệ sinh thái StudyOS 2027:
1. Đọc AGENTS.md ở cả studyos-2027 và ../hsg_toan_tphcm, đọc docs/plans/megaplan-hsg-exam-sets-ecosystem.md và docs/plans/hsg-sync-phase-5-full-qa-bugfix.md.
2. Thực hiện đầy đủ 10 hạng mục kiểm thử E2E trên CẢ HAI REPO (chạy node --check, Node unit tests, và HTTP server cục bộ + trình duyệt thật ở cả Desktop 1280×800 và Mobile 360×800 / 390×844):
   - Đồng bộ 2 chiều Firestore contract & Same-Origin localStorage không vòng lặp ping-pong.
   - Thang điểm & cấu trúc đề linh hoạt (mặc định 4-4-3-3-3-3, thang 10, TN+TL, tùy chỉnh) + Biểu đồ Split & Combined chuẩn hóa %.
   - Xóa an toàn 2 chiều & Khôi phục bộ đề đã ẩn + Khớp nối chống trùng đề cũ hsg_exam_inbox + Giữ nguyên vị trí kéo thả ⋮⋮.
   - Deep-link 1 chạm 2 chiều (cả mở ngay và deferred đợi sync) + Focus & Thi thật 120p + Đồng bộ giờ Focus ngược về HSG.
   - Lịch tuần + Rải lịch bộ đề tránh trùng TKB/TENS + Nhắc lịch PWA + Auto-Review đề Xem lại/yếu + Tab Hôm nay tối giản.
   - Hồi quy 100% tính năng cũ của cả HSG (6 chuyên đề Ngân hàng, Tách PDF 30 đề, In 2 mặt trang trắng, Hybrid KaTeX, Lazy CDN) và StudyOS (Google Overlap Calendar, TENS Timetable, PWA Reminders, Kéo thả cây, AI Gemini, Nguyên nhân mất điểm).
3. Nếu phát hiện bất kỳ lỗi logic, UI tràn ngang, lỗi Console hoặc 404 nào ở bất kỳ file nào thuộc Phase 1–4, sửa triệt để ngay và tăng ?v=... trong index.html tương ứng.
4. Cập nhật AGENTS.md của CẢ HAI REPO cho khớp hoàn toàn thực tế và đánh dấu [x] Phase 5 (5/5 hoàn tất) trong docs/plans/megaplan-hsg-exam-sets-ecosystem.md.
5. Tự động git commit và git push origin main sạch sẽ cho CẢ HAI REPO, rồi báo cáo kết quả kiểm thử tổng hợp cho chủ dự án.
```

---

## Danh mục 10 hạng mục kiểm tra tổng toàn diện (E2E QA Checklist)

1. **Cú pháp, Tải tài nguyên & Không lỗi Console / 404**:
   - Chạy `node --check` cho **tất cả** file `.js` đã thêm/sửa ở cả `hsg_toan_tphcm` và `studyos-2027`.
   - Mở cả hai app qua HTTP server cục bộ trên cùng origin (ví dụ phục vụ thư mục cha `/home/antigravity/baobaby0612-bot/` để `hsg_toan_tphcm` và `studyos-2027` chạy chung origin `http://localhost:PORT/` giống GitHub Pages!):
     - 0 lỗi `console.error`, 0 `pageerror`, 0 request HTTP `>= 400`.
     - Verify `hsg_toan_tphcm` vẫn nạp lười PDF.js / pdf-lib (0 tải lúc khởi động ở Ngân hàng).
2. **Đồng bộ 2 chiều Same-Origin Offline & Firestore Contract + Chống ping-pong**:
   - Trên `hsg_toan_tphcm`, tạo Bộ đề mới (gồm 5 đề PDF/KaTeX), nhập điểm 1 đề `16.5/20`, đánh dấu 1 đề `Xem lại`, 1 đề `Chờ chấm` → mở `studyos-2027` (cùng origin) → tự động xuất hiện Bộ đề cấp 1 ở môn `HSG Toán`, chế độ Lưới `01..40`, đúng badge `🔗 Kho HSG` và đúng trạng thái/điểm từng ô.
   - Từ `studyos-2027`, chấm điểm 1 đề khác (`18/20`), thêm nguyên nhân mất điểm `Tính toán nhầm`, ghi nhận xét → kiểm tra `studyos_hsg_sets_bridge_v1` và mở `hsg_toan_tphcm` xác nhận thẻ đề cập nhật đúng `18/20`, badge `⚠ 1 lỗi`, giữ nguyên không bắn vòng lặp ping-pong (số lần ghi `storage`/bridge giữ nguyên `0` khi đứng yên).
   - Kiểm tra kích thước payload `hsg_exam_sets_meta` & `studyos_hsg_sets_bridge` luôn rất nhỏ (`<< 700 KB`), không chứa ảnh Base64 hay binary PDF.
3. **Thang điểm & Cấu trúc đề linh hoạt ở CẢ HAI TRANG**:
   - Mặc định tạo đề mới là `4 - 4 - 3 - 3 - 3 - 3 = 20đ`.
   - Đổi thang điểm Bộ đề sang `Thang 10 (5 câu × 2đ)` hoặc `Tùy chỉnh` (thêm câu, sửa nhãn `Bài A`, đổi max `3.5`) ở cả bên HSG (`#es-scoring-template-modal`, `#es-detailed-grade-modal`) lẫn bên StudyOS (`#modal-exam`) → kiểm tra đồng bộ khớp 100% giữa 2 trang.
   - Xác minh `suggestLevelFromScore`: `9/10` → Vững (xanh), `6/10` → Còn yếu (đỏ), `17/20` → Vững.
   - Kiểm tra **Biểu đồ phong độ (`#view-analytics`)**: chế độ `Split` hiện đúng trần Y (`10` và `20`); chế độ `Combined` khi so sánh bộ thang `10` với bộ thang `20` tự động chuẩn hóa trục Y `0–100%` và tooltip hiển thị cả điểm thực lẫn `%`.
4. **Xóa an toàn 2 chiều, Khôi phục, Kéo thả giữ vị trí & Chống trùng `hsg_exam_inbox`**:
   - Kéo thả `⋮⋮` Bộ đề HSG vào 1 thư mục con bên StudyOS → thêm 1 đề mới từ HSG → kiểm tra Bộ đề vẫn nằm đúng trong thư mục con vừa kéo, chỉ thêm đề mới vào bên trong.
   - Xóa Bộ đề trên StudyOS → xác nhận biến mất khỏi Cây Chuyên đề, đề đã chấm vẫn giữ trong Lịch sử đề, dữ liệu bên `hsg_toan_tphcm` **không bị xóa**; bấm **`↻ Khôi phục bộ đề HSG đã ẩn`** → hiện lại đầy đủ.
   - Xóa 1 đề đã chấm bên `hsg_toan_tphcm` → kiểm tra bên StudyOS lịch sử điểm & lỗi sai trong `state.exams` vẫn được bảo toàn (`hsgDetached: true`).
   - Kiểm thử dữ liệu legacy có sẵn đề gửi từ `hsg_exam_inbox` trước đây → khớp nối đúng vào node đề, không bị tạo 2 thẻ trùng trong Lịch sử đề.
5. **Deep-link 1 chạm 2 chiều**:
   - Từ StudyOS (Lưới `01..40`, `#modal-exam-detail`, `#pomo-exam-link-pill`, `#modal-task-view`) bấm `📄 Mở đề (HSG) ↗` / `🔑 Mở đáp án ↗` → mở đúng `hsg_toan_tphcm`, đúng Bộ đề, đúng đề, đúng Tab Đề/Đáp án (test cả trường hợp deferred chờ sync).
   - Từ `hsg_toan_tphcm` bấm `↗ Mở StudyOS` → mở đúng `studyos-2027` vào `Chuyên đề & Luyện đề` → `HSG Toán` → bật đúng `#modal-exam-detail`.
6. **Focus & Thi thật 120p + Đồng bộ ngược thời gian Focus**:
   - Bắt đầu **Thi thật** từ một đề đồng bộ → thấy nút `📄 Mở đề (HSG) ↗` ngay trong pill của đồng hồ → cho chạy thời gian Focus/Thi → nộp bài 1 chạm → quay lại `hsg_toan_tphcm` xác nhận thẻ đề hiển thị badge **`🎯 Focus ...`**.
7. **Lịch tuần, Rải lịch bộ đề tự động, Nhắc lịch PWA & Auto-Scheduler**:
   - Bấm **`📅 Xếp lịch`** trên 1 đề và **`📅 Rải lịch`** cho Bộ đề (chọn 4 đề, 2 buổi/tuần, khung Tối + Cuối tuần) → xác nhận lịch rải **né 100%** tiết TKB 12A2, TKB cố định, và các task có sẵn (gồm TENS) với đệm 15 phút.
   - Mở việc vừa tạo trên Lịch tuần (`#modal-task-view`) → test nút `⏱ Thi thật`, `📄 Mở đề (HSG) ↗`, `🔍 Chi tiết`.
   - Kiểm tra `StudyOSReminders` nhận diện các task đề thi vừa rải trong danh sách *Lịch sắp nhắc hôm nay*.
   - Kiểm tra `hsg_toan_tphcm` hiện badge `📅 Lịch dd/mm HH:mm` trên đề đã xếp lịch.
   - Đánh dấu 1 đề là `Xem lại` ở HSG → mở **`⚡ Xếp lịch ôn dạng yếu`** ở StudyOS thấy đề đó xuất hiện với tag `🔧 Chữa đề`.
8. **Tab Hôm nay & Sao lưu / Khôi phục `.json` + F5 Persistence**:
   - Tab **Hôm nay** gọn gàng, không có cảnh báo đề chờ chấm, `.today-hsg-card` hiển thị thêm dòng tóm tắt Kho Bộ Đề Riêng và nút `Làm đề kế tiếp →` chạy đúng.
   - Xuất `.json` → xóa trống / nạp lại `.json` → F5 reload ở **CẢ HAI APP**: dữ liệu, liên kết `hsgSyncRef`, `masteryExamRef`, `scoringTemplate`, `hsgDismissedSyncKeys` còn nguyên 100%, không chứa API Key/Secret.
9. **Hồi quy toàn bộ tính năng cũ ở CẢ HAI REPO**:
   - **`hsg_toan_tphcm`**: Ngân hàng 6 chuyên đề + Tìm kiếm + Lazy Hint KaTeX + Tạo đề thi thử + Xuất PDF Vector + Tách PDF bộ đề + Gộp in 2 mặt chèn trang trắng + Hybrid KaTeX; xác nhận tiến độ Kho Bộ Đề Riêng **không** làm sai lệch số liệu `6 chuyên đề cốt lõi`.
   - **`studyos-2027`**: Google Overlap Lịch tuần (3 góc nhìn Ngày/3 ngày/Tuần + Peek), TKB Toán TENS, Nhắc lịch PWA, Kéo thả cây chuyên đề 4 cấp, Nhập mục lục 2 Tab (Thụt lề + AI), Quản lý Nguyên nhân mất điểm, Nhạc YouTube Pomodoro.
10. **Responsive Mobile (`360×800` StudyOS & `390×844` HSG) & Dọn dẹp**:
    - Kiểm tra mọi màn hình & modal mới (`#modal-schedule-exam-set`, `#modal-exam` với preset/câu linh hoạt, `#modal-exam-detail`, `#es-scoring-template-modal`, `#es-detailed-grade-modal`, `#modal-task-view`) ở viewport mobile → `scrollWidth <= innerWidth`, nút bấm dễ chạm, không vỡ layout.
    - Xóa mọi file/script test tạm nếu có; rà soát tất cả `?v=...` trong cả hai `index.html`; đánh dấu `[x]` toàn bộ 5 Phase trong `megaplan-hsg-exam-sets-ecosystem.md`; cập nhật `AGENTS.md` ở cả 2 repo; commit & push sạch sẽ `origin/main` ở cả hai repo.
