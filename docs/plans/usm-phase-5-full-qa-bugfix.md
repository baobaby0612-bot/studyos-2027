# Phase 5: Kiểm tra tổng toàn diện, Hồi quy toàn hệ sinh thái & Sửa triệt để lỗi phát sinh

- **Phạm vi**: Phase kiểm thử tổng toàn diện bắt buộc cho toàn bộ 4 Phase trước (`usm-phase-1..4`), xác nhận ổn định cả tính năng mới lẫn toàn bộ tính năng cũ trên **Desktop `1280×800`** & **Mobile `360×800`**, kiểm tra tương thích dữ liệu cũ (`localStorage`, `.json`, Cloud Firestore, cầu nối `hsg_toan_tphcm`, `widget-bridge.js`), và sửa triệt để mọi lỗi phát sinh.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn tất trọn vẹn **Phase 1 → Phase 4**.

---

## Checklist Kiểm tra tổng toàn diện (8 Hạng mục QA)

### 1. Kiểm tra cú pháp, tham chiếu chết & Unit tests
- Chạy `node --check` cho toàn bộ file JS đang dùng trong `index.html`.
- Chạy toàn bộ các test script đang có trong `scripts/` (`test-focus-logic.mjs`, `test-goals-journal.mjs`, `test-mastery-upgrade.mjs`, `test-tenschool.mjs`, `test-exam-papers.mjs`, ...).
- Grep toàn repo xác nhận **không còn** tham chiếu chết tới `finance-store.js`, `finance.js`, `finance.css`, `StudyOSFinance`, `btn-mastery-auto-schedule`, `openAutoReviewModal` (trừ `docs/`).
- Kiểm tra mọi asset trong `index.html` đã được tăng `?v=N` hợp lý, không có request `404`.

### 2. Nhạc & Điều khiển (`music.js`)
- Mở tab `Focus` → mở popover `Nhạc & Âm thanh` ngay lần đầu vào trang.
- Bấm `Shuffle` đúng **1 lần**, bấm `Loop` 3 lần (`all` → `one` → `off` → `all`): trạng thái nút ăn ngay tức thì, không bị reset lại khi nền tải tên bài hoặc YouTube đổi state.
- Xác nhận tab `Âm thanh nền` (5 kênh offline) vẫn chuyển mượt qua Sliding Pill và phát bình thường.

### 3. Phòng Thi thật gọn vừa 1 màn hình (`pomodoro.js`)
- Chạy dở `Focus 60:00` → chuyển sang `Thi thật`:
  - Không còn form `Họ và tên / Số báo danh / Phòng / Lớp`.
  - Không còn thanh pill `#pomo-parallel-pill` ở giữa màn hình; nút/chấm nhỏ gọn ở góc hiện đúng trạng thái Focus giữ song song.
  - Ở `1280×800`, toàn bộ giao diện chuẩn bị Thi thật (`Học/Thi`, môn thi, Ring `02:00:00`, thẻ `Phòng thi sẵn sàng` với nút `Đọc đề` & `Vào làm bài ngay`) hiển thị vừa trọn **1 màn hình không cuộn**.
  - Quay lại `Học bình thường` → Focus chạy tiếp bình thường không mất giây, không cộng đúp log.
  - Tắt công tắc `Giữ Focus song song khi Thi thật` trong **Cài đặt trung tâm** → chuyển sang Thi thật → hỏi xác nhận đúng.

### 4. Cây chọn Mục tiêu 4 tầng (`goals-link.js`)
- Mở gắn Chuyên đề/Đề từ **Mục tiêu ngày** và từ **Nhiệm vụ lịch (`#modal-task`)**:
  - Cây 4 tầng hiển thị giống `Chuyên đề & Luyện đề`, bung/thu `▸ / ▾` không tích chọn nhầm.
  - Tìm kiếm tiếng Việt VNI (`Đề số`) không lỗi `"DĐề"`, tự bung đúng nhánh khớp.
  - Kéo chọn liên tiếp trên cột `⋮⋮` (Desktop & Mobile `360px`), `Shift+Click`, `Gộp chung 1 mục tiêu` & `Tách thành N dòng` (trần 8) đều đúng.

### 5. Sidebar, Cài đặt trung tâm, Gỡ tính năng & Gộp Lịch nhanh / TENS
- Sidebar không còn `💰 Chi tiêu`; góc dưới chỉ còn **1 nút `⚙ Cài đặt`** duy nhất (+ khối Cloud Sync gọn).
- Mở `#modal-settings-hub`: kiểm tra từng mục (TKB cố định, TKB 12A2, Nhắc lịch, Gemini AI, Hiệu ứng, Widget, Loại đề, Nguyên nhân lỗi, 2 công tắc Thi thật & AI trích đề, Xuất/Nhập `.json`, Nạp mẫu).
- Tab `Chuyên đề & Luyện đề`: không còn nút `⚡ Xếp lịch ôn dạng yếu`.
- Tab `Lịch tuần`: thanh công cụ gọn đẹp, bấm `📋 Lịch nhanh & TENS` mở **Tab 1 (`Dán lịch nhanh`) mặc định**, chuyển sang **Tab 2 (`TKB Toán TENS`)** mượt trong 1 modal duy nhất.
- Xác nhận dữ liệu cũ `studyos_finance_v1` (nếu có trong `localStorage`) không bị xóa.

### 6. PDF toàn bộ Bộ đề & AI tự động trích ngầm (`exam-papers.js`)
- Đính kèm PDF tổng hợp nhiều đề vào `Bộ đề` qua nút `📎` → quét nhanh tách đúng số đề & khoảng trang `[startPage..endPage]`, chỉnh tay được, gợi ý tạo thêm đề con nếu thiếu.
- Xem đề gốc từ đề con mở đúng trang thuộc đề đó; kiểm tra `prepareAttachmentsForGemini()` chỉ render đúng khoảng trang của đề đó.
- Checkbox `✨ Tự động trích câu sai/lưu ý bằng AI` mặc định tích sẵn khi lưu đề; tắt công tắc mặc định trong `#modal-settings-hub` → checkbox đổi theo; im lặng bỏ qua khi chưa có Gemini key.

### 7. Hồi quy các tính năng cốt lõi & Tương thích hệ sinh thái
- Lịch tuần (kéo thả, đổi `Ngày / 3 ngày / Tuần`, TKB trường, trùng giờ), Tab `Hôm nay` (Mục tiêu ngày, Nhật ký cuối ngày), Tab `Biểu đồ phong độ`, Tab `Nhật ký`.
- Xuất `.json` và nhập lại `.json` giữ trọn `settings.autoAiExtractOnExamSave`, `pomodoro.settings.keepFocusDuringExam`, `mastery[].paperBundleMeta`.
- Xác nhận `sync.js` không còn đụng `finance_*` nhưng đồng bộ `calendar`, `exams`, `pomodoro`, `mastery`, `journal*`, `exam_extracts*`, `hsg_exam_sets_meta`, `studyos_hsg_sets_bridge`, `widget_*` hoạt động nguyên vẹn.
- Kiểm tra `widget-bridge.js` & cấu trúc Android WebEngine không phát sinh lỗi JS.

### 8. Responsive Mobile `360×800` & Sạch Console
- Duyệt toàn bộ tab chính và modal mới (`#modal-settings-hub`, `#modal-goal-link-picker` cây, `#modal-smart-schedule` 2 tab, `#modal-bundle-paper-manager`, Phòng Thi thật) ở `360×800`.
- Yêu cầu: **0 lỗi Console**, **0 warning/404 bất thường**, **0 tràn ngang (`document.documentElement.scrollWidth <= window.innerWidth + 1`)**.

---

## Quy trình sửa lỗi & Hoàn tất Phase 5
1. Mọi lỗi phát hiện trong 8 hạng mục QA phải được sửa triệt để ngay trong phiên này, tăng `?v=N` trong `index.html` và kiểm tra lại hạng mục đó.
2. Chạy lại `node --check` và toàn bộ test trong `scripts/` sau khi sửa xong.
3. Kiểm tra `git status` sạch file tạm.
4. Cập nhật `AGENTS.md` (tổng kết hoàn tất lộ trình 5/5 Phase `megaplan-ux-settings-music-tree-bundle-ai.md`).
5. Đánh dấu `[x]` Phase 5 trong `docs/plans/megaplan-ux-settings-music-tree-bundle-ai.md`.
6. Tự động `git commit` và `git push origin main`.
7. Báo cáo kết quả QA ngắn gọn, rõ ràng cho chủ dự án (kèm danh sách lỗi đã phát hiện & đã sửa nếu có).

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 5 (Kiểm tra tổng toàn diện & sửa triệt để lỗi phát sinh) của lộ trình "Sửa nút Nhạc, Cây chọn Mục tiêu, Gọn Thi thật, Cài đặt Trung tâm & PDF Bộ đề + AI Tự động trích" theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-ux-settings-music-tree-bundle-ai.md và docs/plans/usm-phase-5-full-qa-bugfix.md.
2. Chạy đầy đủ 8 hạng mục kiểm tra QA (node --check toàn bộ JS, toàn bộ scripts/test-*.mjs, grep tham chiếu chết, kiểm thử trực tiếp trên trình duyệt thật ở cả Desktop 1280×800 và Mobile 360×800 cho Nhạc, Phòng Thi thật, Cây chọn Mục tiêu, Modal Cài đặt trung tâm, Gỡ Chi tiêu & Xếp lịch ôn dạng yếu, Gộp Dán lịch nhanh + TKB TENS, PDF Bộ đề + AI tự động trích ngầm, và hồi quy toàn hệ sinh thái).
3. Sửa triệt để mọi lỗi phát sinh (nếu có), tăng ?v=N trong index.html, và kiểm thử lại cho tới khi 0 lỗi Console, 0 404, 0 tràn ngang.
4. Cập nhật AGENTS.md (hoàn tất 5/5 Phase), đánh dấu [x] Phase 5 trong Megaplan, tự động git commit và git push origin main.
5. Báo cáo kết quả QA tổng thể ngắn gọn cho chủ dự án.
```
