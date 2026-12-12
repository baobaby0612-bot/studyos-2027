# Phase 3: Đồng bộ Firestore `finance_*` + Kiểm tra tổng toàn diện

- **Điều kiện tiên quyết**: Phase 1 & 2 hoàn tất.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 3 (Phase cuối) của lộ trình tích hợp module Quản lý Chi tiêu 4 ngăn vào StudyOS 2027 theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-finance-4-bucket.md, docs/plans/fin-phase-3-sync-qa.md; đọc finance-store.js, finance.js, sync.js.
2. Triển khai: trong sync.js thêm đồng bộ 2 chiều các doc finance_settings, finance_incomes, finance_expenses (users/{uid}/studyos/...), dùng getUserDocRef/onSnapshot theo mẫu hiện có, chống lặp theo updatedAt + clientId, sanitize dữ liệu, tự chia mảnh finance_incomes_c*/finance_expenses_c* khi > 700 KB, merge theo id + createdAt (không ghi đè doc học tập/HSG), đẩy khi nghe studyos:finance-changed (debounce). Tăng ?v= của sync.js.
3. Kiểm tra tổng toàn diện & sửa mọi lỗi phát sinh: node --check toàn bộ JS đã sửa, node scripts/test-finance.mjs, chạy trình duyệt Desktop 1280×800 & Mobile 360×800 (0 lỗi Console, 0 tràn ngang), hồi quy các tab cũ (Lịch, Chuyên đề, Pomodoro, Biểu đồ, HSG sync), kiểm tra xuất/nhập JSON/CSV, không có dữ liệu finance lọt vào state hoặc file .json cũ.
4. Cập nhật AGENTS.md (Stack, Bản đồ mã nguồn, schema Firestore finance_*) + Ghi chú quy tắc, đánh dấu [x] Phase 3 và hoàn tất megaplan.
5. Tự động git commit và git push origin main.
```

## Definition of Done
Sync 2 thiết bị đúng; mỗi doc <= 700 KB; không ảnh hưởng doc calendar/exams/pomodoro/mastery/resources/hsg_*; QA đạt.
