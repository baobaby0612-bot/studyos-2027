# Phase 1: Lõi dữ liệu Chi tiêu 4 ngăn (`finance-store.js`) + Unit test Node

- **Phạm vi**: Xây dựng engine thuần logic `finance-store.js` (không UI, không Firestore) theo `SPEC_Quan_Ly_Chi_Tieu_4_Ngan.md` và test bằng Node.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Không (Phase khởi đầu).

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 1 của lộ trình tích hợp module Quản lý Chi tiêu 4 ngăn vào StudyOS 2027 theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-finance-4-bucket.md và docs/plans/fin-phase-1-finance-store.md (SPEC gốc nằm trong megaplan, mục "Tóm tắt SPEC").
2. Triển khai trọn vẹn Phase 1: tạo file finance-store.js (expose window.StudyOSFinance + module.exports) gồm settings mặc định, getWeekKey ISO (Thứ 2–CN), calculateSplit đúng SPEC (dedicated 100% ngăn 4; trần tuần cộng dồn nhiều đợt allowance trong cùng weekKey; ln làm tròn 1.000₫, mb = phần dư), recomputeWeekSplits khi sửa/xóa allowance (theo createdAt tăng, không hồi tố khi đổi settings), CRUD incomes/expenses, getBalances + nhãn trạng thái 4 ngăn, getWeeklyReport (loại dedicated khỏi trần & allowanceIn, capStatus), getCurrentWeekProgress (xanh/vàng >80%/đỏ >100%), category→bucket mặc định, exportJSON/exportCSV/importJSON có validate, lưu localStorage key studyos_finance_v1 (tách khỏi state & không đụng studyos_2027_v1), phát sự kiện studyos:finance-changed. Tạo scripts/test-finance.mjs phủ các ca: nhận 200k → 80/48/72, nhận lẻ 2 đợt cùng tuần không vượt 230k, dedicated, sửa/xóa allowance tính lại, đổi settings không đổi lịch sử, nhãn trạng thái từng ngăn, báo cáo tuần loại dedicated, tuần ISO biên năm.
3. Kiểm thử: node --check finance-store.js, node scripts/test-finance.mjs (tất cả pass). Chưa đụng UI/Firestore.
4. Cập nhật AGENTS.md (Bản đồ mã nguồn + Stack: finance-store.js, key studyos_finance_v1) và đánh dấu [x] Phase 1 trong docs/plans/megaplan-finance-4-bucket.md.
5. Tự động git commit và git push origin main, rồi in nguyên văn Prompt mở phiên của Phase 2 ở cuối câu trả lời.
```

---

## Definition of Done
1. `finance-store.js` chạy được cả trình duyệt lẫn Node; mọi hàm trong SPEC có test pass.
2. Không sửa `index.html`, `app.js`, `sync.js` ở Phase này.
3. Dữ liệu chỉ nằm ở `studyos_finance_v1`; không lẫn `state`.
