# Megaplan: Hợp nhất Luyện đề & Lỗi sai vào Chuyên đề + Thông báo Lịch học PWA (5 Phases)

Tài liệu tổng hợp lộ trình nâng cấp **StudyOS 2027** (`baobaby0612-bot/studyos-2027`) nhằm giải quyết đồng bộ 3 yêu cầu lớn:
1. Gỡ tab `Sổ tay lỗi sai`, tích hợp **Popup Chi tiết Đề thi & Lỗi sai đầy đủ** (`#modal-exam-detail`) khi nhấn vào bất kỳ đề nào trong hệ thống.
2. Gộp trọn tab `Bảng luyện đề` vào tab thống nhất **`Chuyên đề & Luyện đề`** dùng chung giao diện thẻ/nhóm hiện đại (gọn trên PC lẫn Mobile `360px`).
3. Bổ sung hệ thống **Thông báo Lịch học PWA** (Laptop & Điện thoại) cho Thời khóa biểu, hỗ trợ **tùy chỉnh thời gian báo trước cho từng lịch** (mặc định `15 phút`).

---

## Trạng thái

- [x] **Phase 1**: Popup Chi tiết Đề thi & Lỗi sai (`#modal-exam-detail`) + Gỡ tab `Sổ tay lỗi sai` ([`index.html`](../../index.html), [`app.js`](../../app.js), [`mastery.js`](../../mastery.js), [`style.css`](../../style.css), [`mastery.css`](../../mastery.css), [`mobile.css`](../../mobile.css)) → [uni-phase-1-exam-detail-remove-mistakes.md](./uni-phase-1-exam-detail-remove-mistakes.md)
- [x] **Phase 2**: Hợp nhất `Bảng luyện đề` vào tab thống nhất `Chuyên đề & Luyện đề` ([`index.html`](../../index.html), [`mastery.js`](../../mastery.js), [`app.js`](../../app.js), [`resources.js`](../../resources.js), [`sync.js`](../../sync.js), [`mastery.css`](../../mastery.css), [`mobile.css`](../../mobile.css)) → [uni-phase-2-merge-exams-into-mastery.md](./uni-phase-2-merge-exams-into-mastery.md)
- [x] **Phase 3**: Service Worker PWA (`sw.js`) & Engine Thông báo Lịch học (`reminders.js`, `reminders.css`) ([`sw.js`](../../sw.js), [`reminders.js`](../../reminders.js), [`reminders.css`](../../reminders.css), [`index.html`](../../index.html), [`app.js`](../../app.js)) → [uni-phase-3-pwa-reminders-engine.md](./uni-phase-3-pwa-reminders-engine.md)
- [x] **Phase 4**: Chỉnh thời gian báo trước cho từng lịch (Tasks · TKB cố định · Tiết trường 12A2) & Hiển thị badge nhắc lịch ([`index.html`](../../index.html), [`app.js`](../../app.js), [`reminders.js`](../../reminders.js), [`mastery.js`](../../mastery.js), [`style.css`](../../style.css), [`mobile.css`](../../mobile.css)) → [uni-phase-4-per-item-reminder-ui.md](./uni-phase-4-per-item-reminder-ui.md)
- [ ] **Phase 5**: Kiểm tra tổng toàn diện, rà soát hồi quy & sửa triệt để lỗi phát sinh (Desktop `1280×800` + Mobile `360×800` + JSON/Firestore) → [uni-phase-5-full-qa-bugfix.md](./uni-phase-5-full-qa-bugfix.md)

---

## Các quyết định thiết kế đã chốt cùng chủ dự án

1. **Gộp trọn thành 1 tab `Chuyên đề & Luyện đề` (Sidebar còn đúng 5 tab)**:
   - Thứ tự sidebar mới: `Hôm nay` · `Lịch tuần & TKB` · `Chuyên đề & Luyện đề` · `Focus & Thi thử` · `Biểu đồ phong độ`.
   - Bỏ hẳn tab `Sổ tay lỗi sai` và tab `Bảng luyện đề` (dạng `<table>` 8 cột).
   - Bên trong `#view-mastery` có **2 góc nhìn chuyển 1 chạm**:
     - **`🌳 Cây Chuyên đề & Bộ đề`**: giữ nguyên cây 4 tầng, chế độ Lưới `01..40`, Sách lai + tự gom thêm khối **`📝 Đề lẻ / Ngoài sách`** ngay cuối mỗi môn (gom theo `Loại đề`) cho các đề thi thử Sở/Trường hoặc đề nhận từ `hsg_toan_tphcm`.
     - **`📋 Lịch sử đề đã làm`** (kèm badge `⏳ N` nếu có đề chờ chấm): hiển thị mọi đề trong `state.exams` theo giao diện thẻ đồng bộ Chuyên đề, có pill **`⏳ Chờ chấm (N)`**, lọc Môn, lọc Loại đề (+ nút `⚙ Loại đề` giữ nguyên tính năng **Gộp loại đề 1 chạm**), bộ lọc lỗi sai, ô tìm kiếm tiếng Việt IME-safe, và chuyển chế độ *Mới nhất* ↔ *Gom theo Bộ đề / Loại đề*.
2. **Popup Chi tiết Đề thi & Lỗi sai (`#modal-exam-detail`) khi nhấn vào bất kỳ đề nào**:
   - **Đề đã làm / Đề Chờ chấm**: mở popup đầy đủ gồm Hero điểm số (hoặc badge `⏳ Chờ chấm` + điểm ước lượng), điểm từng phần (**HSG**: Câu 1..6 kèm điểm/max & ghi chú từng câu; **TN THPT**: Phần I / II / III), **khu vực Lỗi sai & Bẫy đề** (Nguyên nhân mất điểm, Chuyên đề liên quan, Hộp ghi chú lỗi sai, Danh sách từng câu sai với badge mức độ `NB` / `TH` / `VDT` / `VDC` / `HSG` + ghi chú riêng từng câu, Nhận xét chung), thông tin ngày làm / thời gian / giờ Focus chữa đề / link tới Bộ đề gốc, cùng thanh thao tác (`✎ Sửa kết quả` / `✎ Nhập điểm ngay`, `⏱ Thi lại`, `▶ Focus chữa đề`, link tài liệu nếu có, `🗑 Xóa đề`).
   - **Đề chưa làm (node `'exam'` trong Bộ đề)**: mở popup tóm tắt gọn (tên đề, bộ sách, môn, thời gian chuẩn, trạng thái chưa làm, ghi chú mục, giờ Focus, link đề) với các nút hành động nổi bật: `⏱ Thi thật`, `✎ Nhập điểm ngay`, `▶ Focus`, `✎ Sửa mục`, `🗑 Xóa đề`.
3. **Thay thế Sổ tay lỗi sai bằng bộ lọc trực tiếp trong Lịch sử đề**:
   - Tích hợp thẳng bộ lọc **`Nguyên nhân mất điểm`** (`ALL_ERROR_REASONS`) và **`Mức độ câu sai`** (`NB`, `TH`, `VDT`, `VDC`) ngay trong subview `📋 Lịch sử đề đã làm`.
   - Ô tìm kiếm khớp đồng thời cả tên đề, chuyên đề, ghi chú lỗi sai (`mistakes`), ghi chú từng câu sai (`wrong.note`), và nhận xét (`comment`).
4. **Phạm vi nhắc lịch trên Thời khóa biểu**:
   - **Nhiệm vụ riêng (`state.tasks`)** và **TKB cố định lặp tuần (`state.fixedTkb`)**: mặc định **BẬT**, báo trước **`15 phút`**, cho phép chỉnh/tắt riêng từng lịch.
   - **Tiết học trường 12A2 (`state.schoolSchedule`)**: mặc định **TẮT** (tránh reo liên tục giữa các tiết trên lớp), nhưng cho phép **bật và chỉnh số phút báo trước riêng cho từng tiết** (VD bật nhắc cho tiết có lịch Kiểm tra).
5. **Cơ chế thông báo PWA trên Laptop & Điện thoại**:
   - Đăng ký **Service Worker (`sw.js`)** chuẩn PWA ở gốc dự án để gọi `registration.showNotification(...)` (bắt buộc để Chrome Android hiện thông báo hệ thống, fallback `new Notification` trên desktop).
   - Kết hợp **3 lớp nhắc đồng thời**:
     1. **OS Notification** (khi trình duyệt/PWA đang mở hoặc chạy nền trên laptop/Android).
     2. **Banner nhắc nổi trong app** (`#reminder-banner-stack`) có nút **`▶ Bắt đầu Focus`**, **`⏰ Báo lại 5p`** (Snooze), **`📅 Xem lịch`**, **`✕`**.
     3. **Chuông Web Audio dịu nhẹ** (tự cấu hình bật/tắt & âm lượng).
6. **Tùy chỉnh linh hoạt thời gian báo trước**:
   - Bộ chọn chuẩn dùng chung cho mọi lịch: **`Mặc định (Xp)`** · **`Tắt`** · **`Đúng giờ (0p)`** · **`5p`** · **`10p`** · **`15p`** · **`30p`** · **`60p`** · **`Tùy chỉnh...`** (nhập số phút bất kỳ `1..720`).
   - Nút **`🔔 Nhắc lịch`** trên thanh đầu tab Lịch tuần mở Modal cài đặt tổng (trạng thái quyền + nút Cấp quyền + hướng dẫn nhanh cài PWA trên điện thoại, công tắc bật/tắt tổng, đổi mặc định 15p chung, bật/tắt theo từng loại lịch, âm thanh & âm lượng, nút **`🔔 Test thông báo ngay`**, danh sách **"Lịch sắp nhắc hôm nay"**).

---

## Kiến trúc hệ sinh thái & Hợp đồng dữ liệu chung

```mermaid
flowchart TB
  subgraph STORAGE["Lưu trữ chuẩn (localStorage + 5 doc Firestore hiện có — không đổi key)"]
    CAL["Doc: calendar<br/>settings.reminders { enabled, defaultLeadMinutes: 15, ... }<br/>tasks[].reminder · fixedTkb[].reminder · schoolSchedule[k].reminder"]
    EX["Doc: exams<br/>state.exams[] & state.examCategories[] (giữ nguyên 100%)"]
    MS["Doc: mastery<br/>state.mastery[] (giữ nguyên cấu trúc cây 4 tầng + Bộ đề)"]
    FIRED["localStorage cục bộ: studyos_reminders_fired_v1<br/>(KHÔNG đẩy Firestore, tự dọn ngày cũ)"]
  end

  subgraph UNIFIED["Nhóm 1 & 2: Tab thống nhất 'Chuyên đề & Luyện đề'"]
    UNI_UI["mastery.js (#view-mastery)<br/>🌳 Cây Chuyên đề & Bộ đề ⇄ 📋 Lịch sử đề đã làm<br/>Gom Đề lẻ · Lọc Chờ chấm / Nguyên nhân / NB-TH-VDT-VDC"]
    DET["#modal-exam-detail (app.js + mastery.js)<br/>Popup Chi tiết Đề thi & Lỗi sai đầy đủ"]
  end

  subgraph NOTIF["Nhóm 3: Hệ thống Thông báo Lịch học PWA"]
    SW["sw.js (Service Worker PWA)<br/>showNotification + notificationclick"]
    REM["reminders.js (window.StudyOSReminders)<br/>Quét 15s + visibilitychange · Grace window 5p<br/>Banner nổi + Chuông · Modal 🔔 Cài đặt"]
  end

  EX <--> UNI_UI
  MS <--> UNI_UI
  UNI_UI -- "Nhấn bất kỳ đề nào" --> DET
  DET -- "Sửa / Nhập điểm / Thi lại / Focus / Xóa" --> EX
  CAL <--> REM
  FIRED <--> REM
  REM <--> SW
```

### Schema mở rộng (Tương thích ngược 100%)

#### 1. `state.settings.reminders` (trong `studyos_2027_v1` & Firestore doc `calendar`)
```js
reminders: {
  enabled: true,              // Công tắc bật/tắt nhắc lịch tổng
  defaultLeadMinutes: 15,     // Phút báo trước mặc định (mặc định 15)
  soundEnabled: true,         // Bật chuông Web Audio
  soundVolume: 65,            // 0..100
  schoolDefaultEnabled: false,// Tiết trường 12A2 mặc định TẮT
  notifyTasks: true,          // Cho phép nhắc Tasks
  notifyFixedTkb: true        // Cho phép nhắc TKB cố định
}
```

#### 2. `reminder` tùy chọn trên từng lịch
```js
// Trên state.tasks[i] và state.fixedTkb[i]:
// - Không có trường reminder (undefined) => mặc định bật, dùng defaultLeadMinutes (15p)
// - { enabled: false } => tắt nhắc riêng cho lịch này
// - { enabled: true, minutesBefore: null } => bật và kế thừa defaultLeadMinutes
// - { enabled: true, minutesBefore: 30 } => bật, báo trước 30 phút (0 = đúng giờ)

// Trên state.schoolSchedule['2_s1']:
// - { name: 'Toán' } (không có reminder) => kế thừa schoolDefaultEnabled (mặc định false / TẮT)
// - { name: 'Toán', reminder: { enabled: true, minutesBefore: 10 } } => bật nhắc riêng 10p trước tiết này
```

#### 3. Khóa `localStorage` cục bộ chống bắn trùng thông báo (KHÔNG đưa vào `state`)
- `studyos_reminders_fired_v1`: JSON map `{ "task:id:2026-12-05:19:00:15": timestampMs, ... }`.
- Chỉ lưu cục bộ trên từng thiết bị để tránh reo lại khi F5; tự dọn các mục cũ hơn hôm qua khi khởi chạy. Tuyệt đối không đồng bộ lên Firestore hay xuất ra `.json`.

### Quy ước bất biến xuyên suốt 5 Phase
1. **Giữ nguyên khóa dữ liệu cũ & 5 document Firestore**:
   - Giữ `STORAGE_KEY = 'studyos_2027_v1'` và 5 doc `calendar`, `exams`, `pomodoro`, `mastery`, `resources` trong `users/{uid}/studyos/`.
   - Tuyệt đối không xóa hay sửa đè tính năng **Gộp loại đề 1 chạm** (`mergeExamCategories` trong `#modal-exam-cats`) vừa hoàn thiện ở commit `e74cadb`.
   - Khi lưu `#btn-save-school-slot` hoặc `#btn-save-school-matrix` trong [`app.js`](../../app.js), **bắt buộc giữ lại thuộc tính `reminder`** đang có trên `state.schoolSchedule[key]`.
2. **Tương thích ngược các điểm gọi cũ**:
   - Giữ shim an toàn cho `window.renderExamsTable()` (gọi refresh `#view-mastery` nếu đang mở), `window.renderMistakes()` (no-op an toàn), và `window.switchTab('exams' | 'mistakes')` (tự chuyển sang `mastery` ở subview `'history'`).
   - Đảm bảo [`sync.js`](../../sync.js) (`hsg_exam_inbox`), [`resources.js`](../../resources.js) (`?quickAdd=exam`), tab **Hôm nay** (alert `⏳ Đề Chờ chấm`), và cầu nối nộp bài bên **Focus & Thi thử** hoạt động trơn tru 100%.
3. **An toàn Service Worker & Cache-busting**:
   - [`sw.js`](../../sw.js) tuyệt đối **không** cache cứng HTML/JS/CSS làm kẹt bản cập nhật `?v=N` trên GitHub Pages.
   - Luôn tăng `?v=N` trong [`index.html`](../../index.html) cho mọi CSS/JS sửa ở từng Phase.
4. **An toàn tiếng Việt, Bảo mật & Mobile `360px`**:
   - Mọi ô tìm kiếm dùng `!e.isComposing` + `compositionend`.
   - Luôn dùng `escapeHtml(...)`, `normalizeUrl(...)` + `rel="noopener noreferrer"`, `askConfirm(...)`, `showToast(...)`.
   - Kiểm tra 0 thanh cuộn ngang (`scrollWidth <= innerWidth`) trên viewport `360×800`.

---

## Quy trình chuẩn khi chạy 1 Phase ở phiên chat mới

Mỗi lần mở phiên chat mới để thực hiện **Phase N**, AI phải làm đúng 6 bước:
1. Đọc [`AGENTS.md`](../../AGENTS.md) → [`docs/plans/megaplan-unified-exams-reminders.md`](./megaplan-unified-exams-reminders.md) → file `docs/plans/uni-phase-N-*.md` tương ứng.
2. Chỉ triển khai đúng phạm vi **Phase N** (không làm lan sang Phase N+1).
3. Viết code sạch, tối ưu Desktop & Mobile `360px`, tăng `?v=...` trong [`index.html`](../../index.html) cho mọi CSS/JS vừa sửa.
4. Kiểm thử đầy đủ theo đúng mục `Kế hoạch kiểm thử` của Phase N (`node --check`, Node test nếu có, HTTP server cục bộ trên Desktop `1280×800` + Mobile `360×800`, 0 lỗi Console).
5. Cập nhật [`AGENTS.md`](../../AGENTS.md) (nếu có file mới/quy tắc mới) và đánh dấu `- [x]` cho Phase N trong file này.
6. Tự động thực hiện trọn gói `git add` → `git commit` → `git push origin main`, rồi **in ra nguyên văn khung Prompt của Phase N+1** ở cuối câu trả lời (hoặc tổng kết toàn đợt khi hoàn tất Phase 5).
