# Phase 2: Giao diện tab 💰 Chi tiêu (`finance.js`, `finance.css`)

- **Điều kiện tiên quyết**: Phase 1 hoàn tất.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 2 của lộ trình tích hợp module Quản lý Chi tiêu 4 ngăn vào StudyOS 2027 theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-finance-4-bucket.md và docs/plans/fin-phase-2-finance-ui.md; đọc finance-store.js đã có từ Phase 1.
2. Triển khai trọn vẹn Phase 2: tạo finance.js + finance.css, inject nút nav data-tab="finance" và <section class="view" id="view-finance"> (theo mẫu mastery.js injectViewsAndNav), thêm hook render trong switchTab của app.js, thêm link/script vào index.html (tăng ?v=). UI gồm: 4 thẻ số dư + nhãn trạng thái + tổng (dedicated tông tím nhạt); 3 thanh trần tuần Ăn uống 140k/Đi lại 70k/In ấn 20k đổi màu xanh→vàng(>80%)→đỏ(>100%); form "+ Nhận tiền" (toggle Tự chia/Mục đích riêng, xem trước chia realtime); form "- Chi tiền" (chip nhóm, tự chọn ngăn, nút +15k/+25k/+35k/+50k, ghi chú, bàn phím số mobile); danh sách giao dịch có sửa/xóa (askConfirm); bảng báo cáo tuần tô đỏ vượt trần + biểu đồ cột đôi allowanceIn vs momoTotalSpent bằng Chart.js (destroy chart cũ trước khi vẽ lại); khu Cài đặt (caps, lnRatio, mbFloor, lnTarget) + xuất/nhập JSON/CSV. Dùng escapeHtml, showToast, askConfirm, bindImeSafeInput, StudyOSModalStack; tiếng Việt, tiền dạng 140.000₫; responsive <=960px, mục tiêu 360px không tràn ngang.
3. Kiểm thử: node --check mọi file JS đã sửa, node scripts/test-finance.mjs, chạy HTTP server cục bộ kiểm tra Desktop 1280×800 & Mobile 360×800 (0 lỗi Console, các tab cũ không hỏng).
4. Cập nhật AGENTS.md (Bản đồ mã nguồn) và đánh dấu [x] Phase 2 trong megaplan.
5. Tự động git commit và git push origin main, rồi in nguyên văn Prompt mở phiên của Phase 3 ở cuối câu trả lời.
```

## Definition of Done
Nhập thu/chi < 10 giây trên mobile; xem trước chia khớp bản lưu; 0 lỗi Console; 0 tràn ngang ở 360px.
