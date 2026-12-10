# Phase 2: Engine Client `tenschool.js` — Hybrid Fetcher, Thời lượng theo loại buổi & Diff 3 tầng

- **Phạm vi**: Xây dựng lõi client `tenschool.js` (`window.StudyOSTenschool` + hỗ trợ `module.exports` cho Node unit test): quản lý cấu hình `state.settings.tenschoolConfig`, tách biệt khóa bí mật `studyos_tenschool_secret_v1` & cache `studyos_tenschool_cache_v1`, bộ tải Hybrid (Worker API → fallback `data/tenschool-timetable.json` → fallback cache cục bộ), tính lại `todayAndNext` theo `Asia/Ho_Chi_Minh`, quy đổi thời lượng theo loại buổi (`TEST`, `LIVE`, `Thường`), Engine đối chiếu Diff 3 tầng (`matchExistingTask` & `buildCalendarSyncPlan`), và hàm đổ/cập nhật *in-place* vào `state.tasks`.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành **Phase 1**.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 2 của lộ trình Thời khóa biểu Toán TENS 2K9 theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-tenschool-timetable.md và docs/plans/ts-phase-2-client-engine-diff-settings.md.
2. Triển khai trọn vẹn Phase 2:
   - Tạo tenschool.js (IIFE module, expose window.StudyOSTenschool + module.exports cho Node test) cài đặt: cấu hình tenschoolConfig trong state.settings, tách riêng studyos_tenschool_secret_v1 & studyos_tenschool_cache_v1 khỏi state, Hybrid Fetcher (Worker GET/POST + Bearer secret -> fallback ./data/tenschool-timetable.json?t=... cache no-store -> fallback cache cục bộ), computeTodayAndNext theo Asia/Ho_Chi_Minh, quy đổi thời lượng TEST/LIVE/Thường & clamp [270, 1440], Engine Diff 3 tầng (new / update / same) + check xung đột StudyOSAuto.findConflicts loại trừ chính matchedTask, và applySyncPlanToCalendar cập nhật in-place bảo toàn status/notes/attachments/lessonLinks.
   - Cập nhật app.js (loadState() khởi tạo an toàn state.settings.tenschoolConfig mặc định nếu chưa có).
   - Nhúng <script src="tenschool.js?v=1"></script> ngay sau automation.js và trước pomodoro.js trong index.html, tăng ?v=... cho app.js.
3. Kiểm thử đầy đủ: chạy node --check cho tenschool.js và app.js; viết & chạy bộ Node unit test cho tenschool.js (Hybrid fallback, tính lại todayAndNext, clamp 24:00, Diff 3 tầng: mới -> khớp -> đổi giờ -> đổi tên -> bảo toàn status done & ghi chú, check không báo trùng chính mình, bảo mật secret không lọt vào state), rồi dọn file test tạm.
4. Cập nhật AGENTS.md (thêm tenschool.js vào Bản đồ mã nguồn) và đánh dấu [x] Phase 2 trong docs/plans/megaplan-tenschool-timetable.md.
5. Tự động git commit và git push origin main, rồi in nguyên văn Prompt mở phiên của Phase 3 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. `tenschool.js` chạy ổn định cả trong trình duyệt lẫn trong Node unit test (`module.exports`).
2. `state.settings.tenschoolConfig` được khởi tạo an toàn và tương thích ngược 100% với dữ liệu cũ (Export/Import `.json` & Firestore `calendar`).
3. `studyos_tenschool_secret_v1` và `studyos_tenschool_cache_v1` hoàn toàn nằm ngoài `state` (không bao giờ bị đẩy lên Firestore hay xuất vào `.json`).
4. `fetchTimetable({ forceRefresh })` xử lý mượt mọi tình huống: có Worker URL, Worker tắt/lỗi mạng/401/CORS (tự fallback sang `./data/tenschool-timetable.json`), hoặc ngoại tuyến (tự fallback sang cache cục bộ).
5. `buildCalendarSyncPlan()` & `applySyncPlanToCalendar()` xử lý chính xác cả 3 trường hợp: thêm mới, cập nhật buổi cũ đổi giờ/đổi tên (*in-place*, giữ `id`/`status`/`notes`/`attachments`), và phát hiện trùng giờ với lịch khác (mà không tự báo trùng với chính task đang cập nhật).

---

## Đặc tả kỹ thuật chi tiết

### 1. `[NEW] tenschool.js` — Thiết kế Module IIFE (`window.StudyOSTenschool`)

Viết theo khuôn mẫu IIFE dual-export giống [`reminders.js`](../../reminders.js) và [`calendar-layout.js`](../../calendar-layout.js):

#### A. Hằng số & Quản lý cấu hình
```js
const TENSCHOOL_SOURCE_URL = 'https://lotrinh2k9.tenschool.vn/thoi-khoa-bieu';
const STATIC_JSON_PATH = './data/tenschool-timetable.json';
const SECRET_STORAGE_KEY = 'studyos_tenschool_secret_v1';
const CACHE_STORAGE_KEY = 'studyos_tenschool_cache_v1';

const DEFAULT_TENSCHOOL_CONFIG = {
  apiBaseUrl: '',
  defaultSubject: 'toan', // 'toan' | 'hsg'
  durations: { test: 90, live: 120, session: 90 }
};
```
- `normalizeApiBaseUrl(raw)`:
  - Trim khoảng trắng, bỏ `/` thừa ở cuối (`url.replace(/\/+$/, '')`).
  - Chỉ chấp nhận `http://` hoặc `https://` (từ chối `javascript:`, URL rỗng trả về `''`).
- `clampDurationMin(val, fallback)`: ép số nguyên trong `[15, 360]`, làm tròn bước `5` hoặc giữ nguyên số phút hợp lệ.
- `getTenschoolConfig()`: đọc `state?.settings?.tenschoolConfig`, merge với `DEFAULT_TENSCHOOL_CONFIG` và kiểm tra `defaultSubject === 'hsg' ? 'hsg' : 'toan'`.
- `saveTenschoolConfig(partial)`: cập nhật `state.settings.tenschoolConfig`, gọi `saveState()`, và trả về bản config đã chuẩn hóa.
- `getTenschoolSecret()` / `saveTenschoolSecret(val)`: chỉ đọc/ghi `localStorage` tại `SECRET_STORAGE_KEY` (nếu rỗng thì `removeItem`).

#### B. Hybrid Fetcher (`fetchTimetable({ forceRefresh = false } = {})`)
1. Đọc `cfg = getTenschoolConfig()`, `base = normalizeApiBaseUrl(cfg.apiBaseUrl)`, `secret = getTenschoolSecret()`.
2. Nếu `base` khác rỗng:
   - Endpoint: `forceRefresh ? `${base}/api/timetable/refresh` : `${base}/api/timetable``.
   - Method: `forceRefresh ? 'POST' : 'GET'`.
   - Headers: chỉ đính `Authorization: Bearer ${secret}` khi `forceRefresh && secret`.
   - Timeout `12000ms` qua `AbortController`.
   - Nếu HTTP OK và `Array.isArray(json?.weeks)`: lưu vào `CACHE_STORAGE_KEY`, trả về `{ data: normalizeTimetablePayload(json), source: 'worker', warning: json.stale ? 'Nguồn TENS tạm không phản hồi, Worker đang trả bản lưu gần nhất.' : '' }`.
   - Nếu HTTP `401`: ghi nhận cảnh báo `'Worker yêu cầu Refresh Secret đúng (HTTP 401). Đã chuyển sang dữ liệu GitHub.'` và fallback bước 3.
   - Nếu lỗi mạng/CORS/5xx: ghi nhận cảnh báo `'Không kết nối được Worker (${err.message}). Đã tự động dùng bản GitHub Pages.'` và fallback bước 3.
3. Fallback đọc JSON tĩnh từ GitHub Pages:
   - `fetch(`${STATIC_JSON_PATH}?t=${Date.now()}`, { cache: 'no-store' })`.
   - Nếu OK và hợp lệ: lưu vào `CACHE_STORAGE_KEY`, trả về `{ data: normalizeTimetablePayload(json), source: 'github-json', warning }`.
4. Fallback cuối (khi ngoại tuyến):
   - Đọc `CACHE_STORAGE_KEY` từ `localStorage`. Nếu có → `{ data: normalizeTimetablePayload(cached), source: 'local-cache', warning: 'Đang ngoại tuyến — hiển thị bản đã lưu trên máy.' }`.
   - Nếu vẫn không có → ném `Error` mô tả rõ nguyên nhân.

#### C. Tính giờ `Asia/Ho_Chi_Minh` & Quy đổi thời lượng
- `computeTodayAndNext(timetable, now = new Date())`:
  - Luôn tính lại động từ `timetable.weeks` bằng `Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' })` và giờ `HH:MM` theo `Asia/Ho_Chi_Minh` (không dùng kết quả cũ đóng cứng trong file JSON).
- `parseTimeToMinutes(timeStr)`: `"21:30"` → `1290`. Clamp `startMin` vào `[270, 1425]`.
- `computeSessionWindow(timeStr, type, config)`:
  - `dur = config.durations[type] ?? config.durations.session ?? 90`.
  - `endMin = Math.min(1440, startMin + dur)` (đảm bảo không vượt quá `24:00` = `1440` phút của lưới Lịch).
  - Nếu `endMin <= startMin`, ép tối thiểu `endMin = Math.min(1440, startMin + 30)`.

#### D. Chuẩn hóa Key & Thuật toán Đối chiếu Diff 3 tầng
- `buildSessionSemanticKey(date, type, title)`:
  - Tạo slug không dấu chữ thường từ `title` (bỏ tiền tố `TEST:` / `LIVE CHỮA:` / `LIVE:` để ổn định khi thay đổi nhẹ cách viết), cắt tối đa 48 ký tự → `tenschool:v1:${date}:${type}:${slug}`.
- `matchExistingTask(candidate, tasksList)`:
  - Duyệt các `t` có `t && t.status !== 'canceled'`:
  - **Tầng 1**: `t.tenschoolKey === candidate.tenschoolKey` HOẶC (`t.tenschoolMeta?.source === 'tenschool'` && `t.tenschoolMeta.originalDate === candidate.date` && `t.tenschoolMeta.originalTime === candidate.originalTime` && `t.tenschoolMeta.type === candidate.type`).
  - **Tầng 2**: cùng `t.date === candidate.date` và `t.tenschoolMeta?.source === 'tenschool'`, thỏa:
    - `(t.tenschoolMeta.type === candidate.type && titleSimilarity(t.title, candidate.title) >= 0.55)` *(bắt đổi giờ)*, HOẶC
    - `(t.tenschoolMeta.originalTime === candidate.originalTime && t.tenschoolMeta.type === candidate.type)` *(bắt đổi tên)*.
  - **Tầng 3**: `window.StudyOSAuto?.findDuplicateCalendarTask?.(candidate) || null`.
- `buildCalendarSyncPlan(weekObj, config)`:
  - Với mỗi ngày không nghỉ (`!day.isRest && day.date`) và mỗi `session`:
  - Tạo `candidate` (`date`, `startMin`, `endMin`, `subject: config.defaultSubject`, `title`, `type`, `location`, `teacher`, `tenschoolKey`, `tenschoolMeta`).
  - Tìm `matched = matchExistingTask(candidate, state.tasks)`.
  - Phân loại `diffKind`:
    - `'new'` nếu `!matched`.
    - `'same'` nếu `matched` đã khớp `date`, `startMin`, `endMin`, `title`, `subject` (và đã có `tenschoolKey`).
    - `'update'` nếu `matched` có sai khác về giờ/tên/môn/hoặc là task dán tay cần gắn `tenschoolMeta`.
  - Tính `conflicts = findConflictsExcluding(date, startMin, endMin, matched?.id)` (gọi `window.StudyOSAuto.findConflicts` rồi lọc bỏ chính `matched` dựa trên `matched.startMin`, `matched.endMin`, `matched.title`).
  - Mặc định `selected = (diffKind !== 'same')`.
- `applySyncPlanToCalendar(planItems)`:
  - Lọc các dòng `it.selected`, validate `date` (`YYYY-MM-DD`) & `270 <= startMin < endMin <= 1440`.
  - Với `'new'`: `state.tasks.push({ id: uid(), title, date, startMin, endMin, subject, status: 'todo', notes: metaNote, lessonLinks: [TENS_LINK], attachments: [], tenschoolKey, tenschoolMeta })`.
  - Với `'update'` (hoặc `'same'` nếu người dùng chủ động tick lại): cập nhật *in-place* trên `matched`:
    - Cập nhật `title`, `date`, `startMin`, `endMin`, `subject`, `tenschoolKey`, `tenschoolMeta`.
    - Ghép thêm `{ id: uid(), title: 'Thời khóa biểu TENS', url: TENSCHOOL_SOURCE_URL }` nếu chưa có link `tenschool.vn` trong `matched.lessonLinks`.
    - **Tuyệt đối giữ nguyên**: `matched.id`, `matched.status`, `matched.attachments`, `matched.reminder`, và `matched.notes` (nếu đã có ghi chú cá nhân).
  - Gọi `saveState()`, phát `window.dispatchEvent(new CustomEvent('studyos:reminders-updated', { detail: { source: 'tenschool' } }))`, gọi `jumpCalendarToDate(earliestDate)` hoặc `renderCalendar()`.

### 2. `[MODIFY] app.js` & `index.html`
- Trong [`app.js`](../../app.js) (`defaultState()` và `loadState()`): đảm bảo `settings.tenschoolConfig` luôn có giá trị mặc định chuẩn khi load hoặc sau khi nhập `.json`.
- Trong [`index.html`](../../index.html): nhúng `<script src="tenschool.js?v=1"></script>` sau `automation.js?v=10` và trước `pomodoro.js?v=14`; tăng `?v=...` cho `app.js`.

---

## Cạm bẫy & Edge cases cần tránh

1. **Tương thích Node test khi không có DOM/Global**: `tenschool.js` khi chạy trong Node để unit test có thể không có `window`, `document`, `state`, `localStorage`, `StudyOSAuto`. Cần viết helper an toàn (`typeof window !== 'undefined'`, chấp nhận truyền `tasks` / `findConflictsFn` vào options khi test) để unit test chạy độc lập sạch sẽ.
2. **Bảo toàn `tenschoolConfig` khi sync từ thiết bị cũ**: Trong [`sync.js`](../../sync.js#L344), `applyRemoteCalendar` thực hiện `{ ...state.settings, ...data.settings }`. Nếu đọc config luôn qua `getTenschoolConfig()` (merge với mặc định) và lắng nghe `studyos:synced`, giao diện không bao giờ bị `undefined` dù thiết bị kia chưa cập nhật.
3. **Không đụng tới `reminders.js` ngoài việc phát sự kiện chuẩn**: Phát `studyos:reminders-updated` như `automation.js` đang làm để hệ thống nhắc lịch sẵn có tự đọc đúng nhiệm vụ mới (nếu người dùng đang bật nhắc Tasks chung).

---

## Kế hoạch kiểm thử (Verification)

1. `node --check tenschool.js && node --check app.js`
2. Viết và chạy bộ Node unit test (>= 8 test cases) cho `tenschool.js`:
   - `computeTodayAndNext` với nhiều mốc giờ `Asia/Ho_Chi_Minh`.
   - `computeSessionWindow` cho `test` / `live` / `session` và trường hợp `22:45 + 120p` bị clamp về `1440` (`24:00`).
   - `buildCalendarSyncPlan` vòng 1 (`new`) → vòng 2 cùng dữ liệu (`same`, `selected: false`) → vòng 3 đổi giờ của buổi `live` (`update` Tầng 2, giữ nguyên `id` & `status: 'done'` & `notes: 'Đã làm bài tập'`) → vòng 4 đổi tiêu đề buổi (`update` Tầng 2) → vòng 5 trùng giờ với Smart Paste (`update` Tầng 3).
   - `findConflictsExcluding` không tự báo trùng chính task đang `update`, nhưng vẫn báo trùng nếu đè lên `TKB 12A2` hoặc task khác.
   - Xác minh `saveTenschoolSecret('my-secret')` chỉ nằm trong mock `studyos_tenschool_secret_v1`, hoàn toàn không xuất hiện trong `state`.
   - Dọn sạch file test tạm sau khi pass.
