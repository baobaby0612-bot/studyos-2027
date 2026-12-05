# Phase 5: Kiểm tra tổng toàn diện toàn bộ tính năng, rà soát hồi quy & sửa lỗi phát sinh

- **Phạm vi**: Rà soát tổng thể toàn bộ codebase `studyos-2027` sau 4 Phase (kiểm tra tĩnh, unit test tích hợp tự động, kiểm thử End-to-End qua HTTP server trên cả **Desktop `1280×800`** và **Mobile `360×800`**, kiểm tra hồi quy toàn bộ tính năng cũ, Sao lưu/Khôi phục `.json` và ngân sách dung lượng Firestore `sync.js`), **sửa triệt để mọi lỗi phát sinh hoặc chi tiết UI/UX chưa mượt** ở các file đã sửa từ Phase 1–4.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành Phase 1, Phase 2, Phase 3 và Phase 4.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 5 (Phase cuối kiểm tra tổng toàn diện & sửa lỗi phát sinh) của lộ trình Hợp nhất Bộ đề luyện thi vào Bản đồ Chuyên đề theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-mastery-exam-sets.md và docs/plans/exam-phase-5-full-qa-bugfix.md.
2. Chạy kiểm tra tĩnh (node --check toàn bộ các file JS, kiểm tra ?v=... trong index.html, kiểm tra bảo mật XSS/API key) và viết + chạy bộ test tích hợp Node bao phủ toàn bộ logic Phase 1–4.
3. Khởi chạy HTTP server cục bộ và kiểm thử thực tế toàn bộ 10 hạng mục trong Ma trận QA (trên cả Desktop 1280×800 và Mobile 360×800): dữ liệu cũ 40 đề, tạo nhanh bộ đề, đồng bộ 2 chiều 100% với Bảng luyện đề / Sổ tay lỗi sai / Biểu đồ phong độ, luồng ⏱ Thi thật + F5 + nộp bài, chế độ Lưới nhanh 01..40, Sách lai (Sách tư duy giải đề toán), Dán mục lục & AI Tách mục lục, hồi quy các tab cũ, Xuất/Nhập .json và kiểm tra kích thước payload Firestore.
4. Sửa sạch toàn bộ lỗi phát sinh hoặc điểm lệch UI/UX tìm được trong các file liên quan và tăng ?v=... tương ứng trong index.html, sau đó chạy lại kiểm thử xác nhận 100% pass (0 lỗi Console, 0 tràn ngang).
5. Cập nhật AGENTS.md và đánh dấu [x] Phase 5 trong docs/plans/megaplan-mastery-exam-sets.md, tự động git commit và git push origin main, rồi tổng kết chi tiết toàn bộ đợt nâng cấp.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. **100% file JS sạch lỗi cú pháp**: `node --check` pass toàn bộ các file JS trong repo (`app.js`, `mastery-store.js`, `resources.js`, `automation.js`, `pomodoro.js`, `music.js`, `mastery.js`, `sync.js`).
2. **Suite kiểm thử tích hợp tự động pass 100%**: bao phủ phân loại sách lai/bộ đề, sinh nhanh N đề, chuyển đổi dữ liệu cũ, đồng bộ 2 chiều `state.exams ↔ state.mastery`, rollup điểm, xóa an toàn, và parser/AI syllabus.
3. **Toàn bộ 10 hạng mục trong Ma trận QA trình duyệt pass 100%** trên cả `1280×800` và `360×800`: **0 lỗi Console**, **0 thanh cuộn ngang**, **0 mất đồng bộ**, **0 hỏng tính năng cũ**.
4. Mọi lỗi phát sinh (edge case, CSS lệch ở `360px`, đồng bộ trạng thái giữa các tab, IME gõ dấu tiếng Việt, giữ state khi F5) đều đã được sửa triệt để và kiểm thử lại sau khi sửa.
5. `index.html` đã cập nhật `?v=...` chuẩn xác cho mọi file JS/CSS được chỉnh sửa.

---

## Ma trận kiểm thử toàn diện (10 Hạng mục bắt buộc)

### Hạng mục 1 — Static Audit, Bảo mật & Cache-busting
- Chạy kiểm tra cú pháp toàn bộ 8 file JS:
  ```bash
  node --check app.js && node --check mastery-store.js && node --check resources.js && node --check automation.js && node --check pomodoro.js && node --check music.js && node --check mastery.js && node --check sync.js
  ```
- Kiểm tra mọi `<script>` và `<link rel="stylesheet">` trong [`index.html`](../../index.html) đều có `?v=...` mới nhất khớp các file đã sửa từ Phase 1–5.
- Kiểm tra mọi dữ liệu text người dùng nhập khi render HTML đi qua `escapeHtml(...)`; mọi liên kết đi qua `normalizeUrl(...)` + `rel="noopener noreferrer"`; không có API key nào lọt vào `state`, `.json` export hay payload `sync.js`.

### Hạng mục 2 — Migration & Chuyển đổi dữ liệu cũ (*Thực chiến luyện đề hóa* 40 đề)
- Nạp dữ liệu mẫu mô phỏng ảnh gốc của chủ dự án: 1 mục cấp 1 `"Thực chiến luyện đề hóa"` với 40 con `"Đề số 01"` .. `"Đề số 40"` có sẵn `nodeKind: 'topic'`, kèm 1 ít `directSeconds` và `note` mẫu trên `Đề số 01`.
- Mở Tab Chuyên đề → xác nhận thấy ngay banner gợi ý chuyển đổi 1 chạm *"Phát hiện 40 đề thi — 🔄 Chuyển thành Bộ đề"*.
- Bấm chuyển đổi → xác nhận:
  - Chuyển đủ 40 đề sang `nodeKind: 'exam'`, cha thành `nodeKind: 'exam_set'`.
  - Tạo đúng 1 `examCategory` tên `"Thực chiến luyện đề hóa"` (nếu bấm lại lần nữa không tạo trùng).
  - Bảo toàn nguyên vẹn `directSeconds` và `note` đã có trên `Đề số 01`.

### Hạng mục 3 — Tạo nhanh Bộ N đề, Bộ đề cấp 2 (*Bộ 18 đề cuối kì*) & Giới hạn độ sâu
- Dùng nút **`+ Bộ đề nhanh`** tạo mới bộ 40 đề ở cấp 1 và dùng **`+ Sinh thêm đề`** thêm tiếp `41..50` → không trùng tên.
- Tạo bộ **cấp 2** (`Khóa học A` → `Bộ 18 đề cuối kì` → `Đề số 01..18`) → xác nhận tạo riêng 1 Loại đề `"Bộ 18 đề cuối kì"` và vẫn tính đúng tiến độ lên cấp 1.
- Kiểm tra tại cấp 4 (lá sâu nhất): không cho phép chuyển thành `exam_set` hay tạo thêm con cấp 5.

### Hạng mục 4 — Đồng bộ 2 chiều 100% (Chuyên đề ↔ Bảng luyện đề ↔ Sổ tay lỗi sai ↔ Biểu đồ)
- Khi chưa làm đề nào: kiểm tra **Bảng luyện đề**, **KPI**, **Biểu đồ phong độ** không bị rác bởi 40 đề chưa làm.
- Chấm `Đề số 01` = `8.75/10` (sai vài câu P2/P3, chọn nguyên nhân lỗi) → kiểm tra tức thì:
  - Tab **Chuyên đề**: `Đề số 01` hiện `8.75 / 10đ`, `Done`, mức độ tự gợi ý `Vững` (thử thêm đề `6.0` → `Còn yếu`, `7.5` → `Tạm ổn`, HSG `17.0/20` → `Vững`, `12.0/20` → `Còn yếu`); Bộ đề hiện đúng `Đã làm`, `TB`, `Cao nhất`.
  - **Bảng luyện đề**: hiện dòng đề + đúng Loại đề + badge `📘 Tên bộ đề`; bấm vào badge nhảy thẳng về đúng đề trong Tab Chuyên đề.
  - **Sổ tay lỗi sai**: hiện đầy đủ câu sai & nguyên nhân.
  - **Biểu đồ phong độ**: tách riêng card biểu đồ cho bộ sách; bấm **`📊 Biểu đồ`** từ Bộ đề nhảy đúng tới card này.
- Sửa điểm hoặc đổi Loại đề trực tiếp bên **Bảng luyện đề** → quay lại Chuyên đề & Pomodoro kiểm tra cập nhật tức thì.
- Xóa kết quả 1 đề ở **Bảng luyện đề** → quay lại Chuyên đề xác nhận ô đề đó trở về `Chưa làm`, giữ nguyên vị trí trong bộ 40 đề và giữ nguyên `directSeconds`.
- Xóa 1 node đề có điểm ở Tab Chuyên đề → xác nhận bản ghi điểm bên **Bảng luyện đề** vẫn còn an toàn (chỉ gỡ `masteryRef`).

### Hạng mục 5 — Luồng `⏱ Thi thật`, F5 & Bảng Tasks bên Pomodoro
- Bấm **`⏱ Thi thật`** từ một đề có thời gian tùy chỉnh khác mặc định môn (VD Hóa 45p) ở cả Tab Chuyên đề lẫn bảng Tasks bên Pomodoro:
  - Đồng hồ Thi thật chạy đúng `45:00`, giữ đúng môn Hóa, hiện tên ghép + pill liên kết bộ đề.
  - Thử **F5 reload trang** khi đang tạm dừng → xác nhận vẫn còn pill liên kết & tên đề.
  - Bấm **`✓ Nộp bài & Lưu điểm`** → lưu ở chế độ **Chờ chấm** → kiểm tra hiện `⏳ Chờ chấm` ở cả 3 nơi (Chuyên đề, Bảng luyện đề, Pomodoro Tasks).
  - Thi lại hoặc bấm **`✎ Nhập điểm`** để chấm điểm thật → xác nhận cập nhật đè đúng **1 bản ghi duy nhất** (không tạo 2 dòng ở Bảng luyện đề!).
  - Chạy thời gian Thi thật và bấm **`▶ Focus`** chữa đề → xác nhận thời gian cộng đúng vào `directSeconds` của đề, rollup lên Bộ đề và cộng vào Focus Streak.

### Hạng mục 6 — Chế độ Danh sách ↔ Lưới nhanh `01..40` & Sách lai
- Chuyển Bộ 40 đề sang **`▦ Lưới nhanh`**, chọn ô `15`, reload F5 → vẫn nhớ chế độ Lưới.
- Kiểm tra trên `360×800`: các ô lưới 01..40 xếp đều không tràn, thẻ chi tiết bên dưới hiển thị đủ `⏱ Thi thật`, `✎ Nhập/Sửa điểm`, `▶ Focus`, không bị cắt chữ.
- Kiểm tra lọc loại mục (`Tất cả | 📚 Chuyên đề | 📝 Đề thi`), lọc mức độ (`Còn yếu`, `Chưa ôn`...) và gõ tìm kiếm tiếng Việt có dấu (IME) trên Sách lai (*Sách tư duy giải đề toán*).

### Hạng mục 7 — Nhập nhanh nhiều tầng & AI Tách mục lục Sách lai
- Dán mục lục Sách lai gồm chương chuyên đề (`Chuyên đề 1`, `Vấn đề 2`, `Chương 3`) và bộ đề (`Đề số 01..05`) vào `📋 Dán mục lục` → xác nhận không nhận nhầm chuyên đề thành đề thi, tự tạo Bộ đề & Loại đề.
- Mở `✨ AI Tách mục lục` → kiểm tra nút **Copy Prompt** có hướng dẫn `"kind"`, dán JSON sách lai (lẫn JSON không có `"kind"`), thử bấm chip xoay vòng loại mục trên preview (`📚 CĐ` ↔ `🗂 Bộ đề` ↔ `📝 Đề`), gộp lần 2 kiểm tra không tạo trùng lặp.

### Hạng mục 8 — Rà soát hồi quy tính năng cũ
- Thêm/sửa/xóa **đề lẻ** (Đề Sở / đề trường) ở **Bảng luyện đề** → hoạt động bình thường, không dính `masteryRef`.
- Kiểm tra `#modal-exam` khi thêm đề lẻ: chip gợi ý chuyên đề (`#exam-mastery-chips`) **không** liệt kê `Đề số 01..40`; badge `⚠ Sai N đề` chỉ gắn lên chuyên đề lý thuyết; hộp thoại *"Đánh dấu dạng bài còn yếu?"* và **`⚡ Xếp lịch ôn dạng yếu`** chỉ lấy chuyên đề lý thuyết; tab **Hôm nay**, **Lịch tuần**, và nhóm **`⚡ Việc nhanh`** bên Pomodoro chạy chuẩn như trước.

### Hạng mục 9 — Sao lưu `.json` & Ngân sách dung lượng Firestore (`sync.js`)
- Dùng nút **Xuất `.json`**, xóa sạch `localStorage`, dùng **Nhập `.json`** → xác nhận khôi phục nguyên vẹn 100% cây, bộ đề, điểm, `masteryRef`, `examId`, `examCategoryId`, `viewMode`.
- Kiểm tra giả lập 200 đề (5 cuốn 40 đề) + 100 kết quả thi: đo kích thước UTF-8 của `buildMasteryPayload()` và `buildExamsPayload()` tương ứng với ngưỡng `MAX_DOC_BYTES = 850 KB` trong [`sync.js`](../../sync.js) và xác nhận không bị nhân đôi `scoring` vào `mastery`.

### Hạng mục 10 — Mobile `360×800` & Polish cuối cùng
- Quét `document.documentElement.scrollWidth <= window.innerWidth` ở mọi view (`today`, `mastery`, `exams`, `pomodoro`, `mistakes`, `analytics`) và mọi modal mới/đã sửa (`#modal-mastery-batch-exams`, `#modal-mastery-node-edit`, `#modal-exam`, `#modal-exam-submit-bridge`, `#modal-ai-syllabus`).
- Sửa toàn bộ bug hoặc lỗi thẩm mỹ phát hiện được trong các file liên quan, sau đó chạy lại toàn bộ kiểm tra (`node --check`, test tự động, HTTP server kiểm tra xác nhận 100% pass).

---

## Quy trình hoàn tất Phase 5
1. Đảm bảo không còn file test tạm hay log thừa trong repo (`git status` sạch sẽ chỉ gồm các file mã nguồn/tài liệu hợp lệ).
2. Cập nhật [`AGENTS.md`](../../AGENTS.md) (`## Bản đồ mã nguồn` nếu có thay đổi, trạng thái hoàn thành).
3. Đánh dấu `- [x]` cho **Phase 5** trong [`docs/plans/megaplan-mastery-exam-sets.md`](./megaplan-mastery-exam-sets.md).
4. Tự động `git commit` và `git push origin main`, rồi tổng kết đầy đủ các thay đổi, kết quả kiểm thử và các lỗi đã phát hiện/xử lý trong toàn bộ 5 Phase.
