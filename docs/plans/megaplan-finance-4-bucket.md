# Megaplan: Module Quản lý Chi tiêu 4 ngăn trong StudyOS 2027

Quyết định đã chốt với chủ dự án: tab mới `💰 Chi tiêu` trong StudyOS · localStorage `studyos_finance_v1` + Firestore `finance_*` · Chart.js sẵn có · chưa làm widget tab Hôm nay · cho phép sửa giao dịch (tính lại split tuần đó) · tiền hiển thị `140.000₫`.

## Tóm tắt SPEC (nguồn: `SPEC_Quan_Ly_Chi_Tieu_4_Ngan.md`)
- 4 ngăn: `momo` (chi hằng ngày, trần tuần), `ln` (Light Novel/Manga), `mb` (MB Bank, giữ đáy), `dedicated` (mục đích riêng, không chia, không tính trần).
- `settings`: `caps {food:140000, transport:70000, print:20000}`, `lnRatio 0.4`, `mbFloor 300000`, `lnTarget 135000`; `weeklyCap = tổng caps`.
- `incomes`: `{id,date,weekKey,type:allowance|dedicated,note,amount,split{momo,ln,mb,dedicated},createdAt}` — `split` lưu cứng, không hồi tố.
- `expenses`: `{id,date,weekKey,title,category:food|transport|print|ln|dedicated|other,bucket,amount,createdAt}`; category→bucket mặc định (food/transport/print→momo, ln→ln, dedicated→dedicated).
- `calculateSplit`: dedicated → 100% ngăn 4. allowance → `momo = min(amount, weeklyCap - momo đã lấp cùng weekKey)`, `surplus = amount - momo`, `ln = round(surplus*lnRatio/1000)*1000`, `mb = surplus - ln`. Sửa/xóa allowance → tính lại các đợt còn lại cùng tuần theo `createdAt`.
- Số dư mỗi ngăn = tổng split vào − tổng chi; nhãn: momo (đỏ nếu <0), ln (xanh nếu ≥ lnTarget), mb (xanh nếu ≥ mbFloor), dedicated (0 xanh / >0 vàng / <0 đỏ).
- Báo cáo tuần ISO: `allowanceIn, foodSpent, transportSpent, printSpent` (đỏ nếu vượt cap), `momoTotalSpent, lnAndMbSpent, dedicatedSpent` (tím nhạt), `capStatus` (Chưa chi / Vượt X₫ / Đúng trần). Dedicated không tính vào trần.
- UI: 4 thẻ số dư, 3 thanh trần tuần (xanh→vàng>80%→đỏ>100%), form Nhận tiền (xem trước chia) & Chi tiền (chip, +15k/25k/35k/50k), báo cáo tuần + biểu đồ cột đôi, cài đặt + sao lưu JSON/CSV.
- Tiền tố `finance_*` cho mọi biến/đường dẫn DB.

## Các Phase
- [x] Phase 1 — `fin-phase-1-finance-store.md`: lõi dữ liệu + unit test.
- [x] Phase 2 — `fin-phase-2-finance-ui.md`: giao diện tab Chi tiêu.
- [x] Phase 3 — `fin-phase-3-sync-qa.md`: đồng bộ Firestore + QA tổng toàn diện.

## Hợp đồng bất biến
- Không đưa dữ liệu tài chính vào `state` / `studyos_2027_v1` / file xuất `.json` cũ.
- Không ghi đè doc Firestore của module khác; mỗi doc ≤ 700 KB (chia mảnh `_c*`).
- Tăng `?v=` mọi asset sửa; `node --check`; tự commit/push `main`.


> ✅ Megaplan hoàn tất 3/3 Phase.
