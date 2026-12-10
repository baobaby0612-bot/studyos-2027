# Megaplan: Xem & Cập nhật Thời khóa biểu Toán TENS 2K9 trực tiếp vào Lịch StudyOS 2027 (4 Phases)

Tài liệu tổng hợp lộ trình nâng cấp **StudyOS 2027** (`baobaby0612-bot/studyos-2027`) để tích hợp trực tiếp tính năng xem Thời khóa biểu môn Toán khóa TENS 2K9 (`https://lotrinh2k9.tenschool.vn/thoi-khoa-bieu`) và cập nhật thông minh vào **Lịch học tuần (`state.tasks`)** thông qua API chuẩn hóa từ `tenschool-api`:

1. **Kiến trúc Hybrid 2 nguồn (0đ GitHub Actions JSON + Cloudflare Worker / Local API)**:
   - **GitHub Actions định kỳ** chạy trực tiếp parser `tenschool-api` xuất ra file tĩnh [`data/tenschool-timetable.json`](../../data/tenschool-timetable.json) phục vụ ngay trên GitHub Pages — dùng được ngay cả trên PC lẫn điện thoại mà không cần cài đặt server.
   - **Cloudflare Worker (hoặc `node server.mjs` cục bộ)** cấu hình tùy chọn qua URL + `Refresh Secret` (chỉ lưu cục bộ ở `localStorage`), cho phép bấm **↻ Làm mới tức thì** bất cứ lúc nào mà không cần chờ chu kỳ GitHub Actions.
2. **Modal Xem TKB Tuần & Bảng Xem trước – Đối chiếu thông minh (`#modal-tenschool-timetable`)**:
   - Nút **`📅 TKB Toán TENS`** đặt gọn trên thanh công cụ `#view-calendar .header-right`.
   - **Tab 1 (`📅 Xem TKB Tuần`)**: Hiển thị đầy đủ lịch theo tuần, chuyển nhiều tuần (nếu có), nhấn mạnh ngày hôm nay & thẻ **Buổi tiếp theo** tính động theo múi giờ `Asia/Ho_Chi_Minh`, hiển thị trạng thái đồng bộ từng buổi và Panel cài đặt thu gọn.
   - **Tab 2 (`⇄ Xem trước & Đổ vào Lịch`)**: Chỉnh sửa trực tiếp ngày, giờ bắt đầu/kết thúc, môn học, tiêu đề từng dòng; cảnh báo **`⚠ Trùng giờ`** theo thời gian thực qua `StudyOSAuto.findConflicts`; tự động đối chiếu 3 tầng nhận diện buổi cũ bị đổi giờ/đổi tên để cập nhật tại chỗ (*in-place*), **không tạo trùng** và **bảo toàn trạng thái đã xong (`done`) + ghi chú người dùng**.
3. **Tùy chỉnh môn mặc định & thời lượng theo loại buổi**:
   - Cho phép chọn môn mặc định (`Toán TN` / `HSG Toán`) và thời lượng mặc định riêng cho 3 loại buổi (`TEST`, `LIVE`, `Thường`) vì trang nguồn chỉ cung cấp giờ bắt đầu.

---

## Trạng thái

- [ ] **Phase 1**: Tích hợp `tenschool-api` (nâng cấp độ bền parser), script `fetch-tenschool-timetable.mjs`, seed JSON & GitHub Actions đồng bộ định kỳ ([`tenschool-api/`](../../tenschool-api/), [`scripts/fetch-tenschool-timetable.mjs`](../../scripts/fetch-tenschool-timetable.mjs), [`data/tenschool-timetable.json`](../../data/tenschool-timetable.json), [`.github/workflows/sync-tenschool-timetable.yml`](../../.github/workflows/sync-tenschool-timetable.yml)) → [ts-phase-1-api-parser-github-actions.md](./ts-phase-1-api-parser-github-actions.md)
- [ ] **Phase 2**: Engine Client `tenschool.js` — Hybrid Fetcher, tính giờ `Asia/Ho_Chi_Minh`, cấu hình & Secret tách biệt, Engine Diff 3 tầng & cập nhật `state.tasks` in-place ([`tenschool.js`](../../tenschool.js), [`app.js`](../../app.js), [`index.html`](../../index.html)) → [ts-phase-2-client-engine-diff-settings.md](./ts-phase-2-client-engine-diff-settings.md)
- [ ] **Phase 3**: Giao diện Modal Xem TKB, Bảng Xem trước & Diff, Panel Cài đặt & Responsive Mobile `360px` ([`index.html`](../../index.html), [`tenschool.css`](../../tenschool.css), [`tenschool.js`](../../tenschool.js), [`mobile.css`](../../mobile.css)) → [ts-phase-3-timetable-modal-ui.md](./ts-phase-3-timetable-modal-ui.md)
- [ ] **Phase 4**: Kiểm tra tổng toàn diện 10 hạng mục QA, rà soát hồi quy, bảo mật Secret & sửa triệt để lỗi phát sinh trên Desktop `1280×800` & Mobile `360×800` → [ts-phase-4-full-qa-bugfix.md](./ts-phase-4-full-qa-bugfix.md)

---

## Các quyết định thiết kế đã chốt cùng chủ dự án

1. **Ứng dụng đích**: Tích hợp trực tiếp vào **`baobaby0612-bot/studyos-2027`** (nơi chứa **Lịch học tuần** `state.tasks`), không sửa đổi repo `hsg_toan_tphcm`.
2. **Kết nối API Hybrid**:
   - Hỗ trợ chạy không cần server nhờ GitHub Actions xuất [`data/tenschool-timetable.json`](../../data/tenschool-timetable.json) trên GitHub Pages.
   - Hỗ trợ nhập URL Cloudflare Worker (hoặc `http://localhost:8788`) kèm `Refresh Secret` (tùy chọn) để gọi `GET /api/timetable` & `POST /api/timetable/refresh`.
3. **Trải nghiệm xem & cập nhật vào Lịch**:
   - Nút **`📅 TKB Toán TENS`** mở Modal xem TKB trọn tuần + nút chuyển sang **Xem trước & Đổ vào Lịch** (tự báo `⚠ Trùng giờ`, cho phép chỉnh sửa từng buổi, tự cập nhật buổi cũ đổi giờ/đổi tên không tạo trùng).
4. **Tùy chỉnh đi kèm (giữ gọn gàng)**:
   - Cho phép chỉnh **Môn mặc định** (`Toán TN` / `HSG Toán`) và **Thời lượng mặc định theo loại buổi** (`TEST`, `LIVE`, `Thường`).
   - Không thêm `/api/home`, không thêm widget mới ở Tab Hôm nay, không tự bật nhắc lịch mới.

---

## Kiến trúc hệ sinh thái & Hợp đồng dữ liệu chung

```mermaid
flowchart TD
    SRC["lotrinh2k9.tenschool.vn/thoi-khoa-bieu"] -->|"GitHub Actions cron 4h + workflow_dispatch"| GHA["scripts/fetch-tenschool-timetable.mjs<br/>(import tenschool-api/src/parser.js)"]
    GHA -->|"Chi commit khi doi contentHash"| JSON["data/tenschool-timetable.json<br/>(GitHub Pages main)"]

    SRC -->|"GET /api/timetable & POST /api/timetable/refresh"| WRK["tenschool-api/src/worker.js<br/>(Cloudflare Worker / node server.mjs)"]

    JSON -->|"Fallback khi rong URL hoac Worker loi"| FETCH["tenschool.js: Hybrid Fetcher<br/>(Worker -> JSON tinh -> localStorage cache)"]
    WRK -->|"Uu tien neu da nhap URL"| FETCH

    FETCH -->|"Tinh lai theo Asia/Ho_Chi_Minh"| TODAY["computeTodayAndNext() + Quy doi thoi luong TEST/LIVE/Thuong"]
    TODAY --> DIFF["Engine Diff 3 tang + StudyOSAuto.findConflicts()"]
    DIFF --> MODAL["Modal #modal-tenschool-timetable<br/>(Tab 1: Xem TKB + Cai dat | Tab 2: Xem truoc & Diff)"]
    MODAL -->|"In-place update / Them moi"| TASKS["state.tasks -> saveState() -> Firestore users/{uid}/studyos/calendar"]
```

### Hợp đồng kỹ thuật & Schema mở rộng (Tương thích ngược 100%)

#### 1. Cấu hình đồng bộ trong `state.settings.tenschoolConfig`
```js
tenschoolConfig: {
  apiBaseUrl: '',          // '' = dùng GitHub Actions JSON; hoặc URL https://...workers.dev / http://localhost:8788
  defaultSubject: 'toan',  // 'toan' | 'hsg'
  durations: {
    test: 90,              // phút mặc định cho buổi loại 'test'
    live: 120,             // phút mặc định cho buổi loại 'live'
    session: 90            // phút mặc định cho buổi loại 'session'
  }
}
```
- Cho phép đồng bộ cấu hình này trong document `calendar` của Firestore và trong sao lưu `.json` (vì không chứa thông tin nhạy cảm).

#### 2. Các khóa `localStorage` cục bộ (TUYỆT ĐỐI TÁCH KHỎI `state`, KHÔNG SYNC FIRESTORE, KHÔNG EXPORT `.json`)
- `studyos_tenschool_secret_v1`: lưu chuỗi `Refresh Secret` (dùng làm header `Authorization: Bearer <secret>` khi gọi `POST /api/timetable/refresh` tới Worker có đặt `REFRESH_SECRET`).
- `studyos_tenschool_cache_v1`: lưu bản JSON thời khóa biểu tải thành công gần nhất (fallback khi ngoại tuyến).

#### 3. Trường mở rộng tương thích ngược trên mỗi task trong `state.tasks`
Mỗi nhiệm vụ tạo hoặc đồng bộ từ TKB TENS giữ nguyên mọi trường chuẩn (`id`, `title`, `date`, `startMin`, `endMin`, `subject`, `status`, `notes`, `lessonLinks`, `attachments`) và bổ sung:
```js
tenschoolKey: 'tenschool:v1:2026-12-07:live:dau-truong-thi-hk1-de-so-01',
tenschoolMeta: {
  source: 'tenschool',
  weekRange: '7/12/2026-13/12/2026',
  originalDate: '2026-12-07',
  originalTime: '21:30',
  originalTitle: 'LIVE CHỮA: Đấu trường thi HK1 | Đề số 01',
  type: 'live',            // 'test' | 'live' | 'session'
  location: 'Live page',   // string | null
  teacher: null,           // string | null
  syncedAt: '2026-12-10T08:00:00.000Z'
}
```

#### 4. Thuật toán Đối chiếu Diff 3 tầng (`matchExistingTask`)
Khi đối chiếu 1 buổi học từ API với `state.tasks` (bỏ qua `t.status === 'canceled'`):
1. **Tầng 1 (Khớp khóa nguồn chính xác)**: Trùng `t.tenschoolKey === candidate.tenschoolKey`, HOẶC trùng bộ `(t.tenschoolMeta?.originalDate, t.tenschoolMeta?.originalTime, t.tenschoolMeta?.type)`.
2. **Tầng 2 (Nhận diện buổi cũ bị đổi giờ hoặc đổi tên)**: Cùng `t.date === candidate.date`, có `t.tenschoolMeta?.source === 'tenschool'` và thỏa 1 trong 2 điều kiện:
   - Cùng `type` và độ tương đồng tiêu đề `>= 0.55` (bắt trường hợp đổi giờ học).
   - Cùng `originalTime` và cùng `type` (bắt trường hợp đổi tên buổi).
3. **Tầng 3 (Fallback trùng từ Smart Paste / nhập tay)**: Gọi `window.StudyOSAuto?.findDuplicateCalendarTask?.(candidate)` (nếu có).

Khi áp dụng cập nhật lên `matchedTask` (*in-place update*):
- Cập nhật `title`, `date`, `startMin`, `endMin`, `subject`, `tenschoolKey`, `tenschoolMeta`; tự ghép thêm link `https://lotrinh2k9.tenschool.vn/thoi-khoa-bieu` vào `lessonLinks` nếu chưa có.
- **Bảo toàn tuyệt đối dữ liệu người dùng**: giữ nguyên `id`, `status` (VD: `'done'`), `attachments`, các `lessonLinks` khác đã gắn thêm, và `notes` cá nhân đã viết.

#### 5. API công khai của `tenschool.js` (`window.StudyOSTenschool`)
```js
window.StudyOSTenschool = {
  getTenschoolConfig,
  saveTenschoolConfig,
  getTenschoolSecret,
  saveTenschoolSecret,
  fetchTimetable,          // ({ forceRefresh }) -> { data, source: 'worker'|'github-json'|'local-cache', warning }
  computeTodayAndNext,     // (data, nowDate) -> { today, next } theo Asia/Ho_Chi_Minh
  buildCalendarSyncPlan,   // (weekObj, config) -> { items, counts }
  applySyncPlanToCalendar, // (items) -> { added, updated, earliestDate }
  openModal,
  closeModal
};
```

### Quy ước bất biến xuyên suốt 4 Phase
1. **Không đổi khóa dữ liệu gốc**: Giữ nguyên `STORAGE_KEY = 'studyos_2027_v1'` và đúng 5 Firestore documents (`calendar`, `exams`, `pomodoro`, `mastery`, `resources`).
2. **Bảo mật & Chống XSS**: `studyos_tenschool_secret_v1` và `studyos_tenschool_cache_v1` **tuyệt đối không** lọt vào `state`, `.json` export hay Firestore; mọi chuỗi HTML từ nguồn ngoài đi qua `escapeHtml(...)`.
3. **Chuẩn UI/UX StudyOS 2027**: Dùng `askConfirm`, `showToast`, `StudyOSModalStack`, `hardenVietnameseTextInputs`, không tràn ngang Mobile `360px`, và tăng `?v=N` trong [`index.html`](../../index.html) cho mọi file sửa đổi.
4. **Cập nhật GitHub Pages sạch sẽ**: Workflow GitHub Actions chỉ commit `data/tenschool-timetable.json` khi đổi `contentHash`, không dùng `[skip ci]`.

---

## Quy trình chuẩn khi chạy 1 Phase ở phiên chat mới

Mỗi lần mở phiên chat mới để thực hiện **Phase N**, AI phải làm đúng 6 bước:
1. Đọc [`AGENTS.md`](../../AGENTS.md) → [`docs/plans/megaplan-tenschool-timetable.md`](./megaplan-tenschool-timetable.md) → file `docs/plans/ts-phase-N-*.md` tương ứng.
2. Chỉ triển khai trọn vẹn đúng phạm vi **Phase N** (không làm lan sang Phase N+1).
3. Viết code sạch, tối ưu Desktop & Mobile `360px`, tăng `?v=...` trong [`index.html`](../../index.html) cho mọi CSS/JS vừa sửa.
4. Kiểm thử đầy đủ theo mục `Kế hoạch kiểm thử` của Phase N.
5. Cập nhật [`AGENTS.md`](../../AGENTS.md) (nếu có file/quy tắc mới) và đánh dấu `- [x]` cho Phase N trong file này.
6. Tự động thực hiện trọn gói `git pull --rebase origin main` (khi cần) → `git add` → `git commit` → `git push origin main`, rồi **in ra nguyên văn khung Prompt của Phase N+1** ở cuối câu trả lời (hoặc tổng kết toàn đợt khi hoàn tất Phase 4).
