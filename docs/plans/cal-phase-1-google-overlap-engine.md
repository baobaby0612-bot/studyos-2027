# Phase 1: Engine Xếp chồng Google Calendar (`calendar-layout.js`), Gộp `TKB cố định` + `Nhiệm vụ` & Thẻ Nền Đặc Tách Lớp

- **Phạm vi**: Xây dựng engine thuật toán xếp chồng chuẩn Google Calendar (**bậc thang cascade + gối đầu layered columns**), gộp chung `TKB cố định` và `Nhiệm vụ` vào cùng hệ quy chiếu xếp lớp (giữ `Tiết học trường` làm nền nhẹ phía sau), đổi toàn bộ thẻ lịch sang **nền Dark Pastel đặc + viền tách lớp sắc nét**, sửa lỗi bẻ vụn ký tự và thu gọn chấm tròn trạng thái thông minh khi thẻ hẹp.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Không (Phase khởi đầu).

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 1 của lộ trình Nâng cấp Lịch học kiểu Google Calendar theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-calendar-google-overlap.md và docs/plans/cal-phase-1-google-overlap-engine.md.
2. Triển khai trọn vẹn Phase 1:
   - Tạo mới calendar-layout.js (window.StudyOSCalendarLayout + module.exports) cài đặt thuật toán Google Calendar (phân cụm liên thông -> chia đợt sóng bậc thang cascade khi lệch >= 30p hoặc >= 45p/gap >= 20p -> chia cột gối đầu layered columns -> tính exposedWidthPct, zIndex, isOverlapped, isCovered, isNarrow, expandLeft, groups).
   - Cập nhật app.js (renderCalendar đưa cả fixedTkb và dayTasks qua StudyOSCalendarLayout, giữ school-slot làm nền z-index 6, gắn style/class/data-cal-item-key và trừ 1px khe nối tiếp).
   - Cập nhật style.css & mobile.css (bảng màu nền đặc --cal-*-solid, bỏ xuyên thấu/opacity ở done/canceled, viền tách lớp Google Calendar, tắt bẻ vụn ký tự word-break: normal, rule .cal-event.is-narrow ẩn chấm trạng thái/icon phụ khi quá hẹp, nâng #cal-time-labels mobile lên z-index 55).
   - Nhúng calendar-layout.js?v=1 trước app.js và tăng ?v=... tương ứng trong index.html.
3. Kiểm thử đầy đủ: chạy node --check cho calendar-layout.js và app.js; viết & chạy bộ Node unit test >= 8 kịch bản hình học (gồm kịch bản Hình 1, Hình 2, cầu thang dài, 5 việc trùng giờ) rồi dọn file test tạm; chạy HTTP server cục bộ kiểm tra thực tế trên Desktop 1280×800 và Mobile 360×800 (0 lỗi Console, thẻ đọc rõ nét, không vỡ chữ/xuyên chữ, không tràn khung).
4. Cập nhật AGENTS.md (thêm calendar-layout.js vào Bản đồ mã nguồn) và đánh dấu [x] Phase 1 trong docs/plans/megaplan-calendar-google-overlap.md.
5. Tự động git commit và git push origin main, rồi in nguyên văn Prompt mở phiên của Phase 2 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. Kịch bản buổi tối Hình 1 (`19:30–21:30`, hai lịch `20:30–22:30`, `21:30–23:30`) không còn bị ép thành 4 thanh dọc `25%`:
   - Thẻ `19:30` rộng gần hết cột (`~96%`), phần tiêu đề trên hiện trọn vẹn.
   - Hai thẻ `20:30` thụt bậc thang nhẹ (`6%`) và chia **gối đầu** (`~65%` & `~45%` chiều rộng), chữ hiển thị rõ hơn gấp **2–2.5 lần**.
   - Thẻ `21:30` thụt bậc thang tiếp (`12%`), rộng **`~84%`**.
2. Thẻ dài hơn nằm trước/trái thẻ ngắn hơn khi cùng giờ bắt đầu (như cột Thứ 6 Hình 2) để phần đuôi thẻ dài vẫn lộ ra bên dưới.
3. `TKB cố định` (`state.fixedTkb`) khi bật (`showFixedTkb`) được xếp chồng chung cùng `Nhiệm vụ` (`state.tasks`), không còn bị nhiệm vụ đè kín chữ; `Tiết học trường` giữ ở lớp nền sau (`z-index: 6`).
4. Toàn bộ thẻ có **nền Dark Pastel đặc**, viền tách lớp sắc nét (hai thẻ cùng màu môn chồng nhau vẫn phân ranh giới rõ), chữ không bị bẻ vụn ký tự (`LIV / E`), trạng thái `done`/`canceled` không bị mờ xuyên chữ thẻ dưới.
5. Cột giờ cố định `#cal-time-labels` trên Mobile (`z-index: 55`) luôn nằm trên các thẻ lịch khi cuộn ngang; `node --check`, Node unit test >= 8 kịch bản, Desktop `1280×800` & Mobile `360×800` đạt 0 lỗi Console.

---

## Đặc tả kỹ thuật chi tiết

### 1. `[NEW] calendar-layout.js`
Viết theo mẫu IIFE chuẩn dual-export (`window.StudyOSCalendarLayout` & `module.exports`) như [`reminders.js`](../../reminders.js):

1. **Chuẩn hóa & Sắp xếp đầu vào**:
   - Clamp `s = Math.max(startMinBound, Number(it.startMin))` và `e = Math.min(endMinBound, Number(it.endMin))` (nếu `e <= s`, ép tối thiểu `e = Math.min(endMinBound, s + 15)`).
   - Sắp xếp mỗi item theo thứ tự ưu tiên:
     1. `s` tăng dần (bắt đầu sớm đứng trước).
     2. `(e - s)` giảm dần (sự kiện **dài hơn đứng trái/sau** sự kiện ngắn hơn khi cùng giờ bắt đầu, giống Google Calendar Hình 2).
     3. `kind === 'fixed' ? 0 : 1` (cùng giờ & cùng độ dài thì `TKB cố định` làm nền sau, `Nhiệm vụ` nổi trước).
     4. `String(id)` tăng dần để kết quả tất định.

2. **Tách Cụm liên thông (Connected Clusters)**:
   - Duyệt danh sách đã sắp xếp: mở cụm mới khi `cluster.length && it.s >= clusterMaxEnd`.
   - Lưu ý: nếu `it.s === prev.e` (hai việc nối đuôi vừa chạm giờ, VD `19:00–20:00` và `20:00–21:00`), chúng **không** thuộc cùng cụm trùng nhau (`isOverlapped = false`, cả 2 giữ full `left: 4px; right: 4px`).
   - Thẻ độc lập (`cluster.length === 1`) trả về `{ leftPct: 0, widthPct: 100, exposedWidthPct: 100, zIndex: 12, cascadeLevel: 0, waveIndex: 0, waveCols: 1, colInWave: 0, isOverlapped: false, isCovered: false, isNarrow: false, expandLeft: false, overlapGroupId: null, overlapCount: 1 }`.

3. **Chia Đợt sóng (Waves) bên trong mỗi Cụm (`cluster.length >= 2`)**:
   - Khởi tạo sóng đầu tiên `wave = { items: [first], anchorStart: first.s, lastStart: first.s, maxEnd: first.e }`.
   - Với mỗi item tiếp theo trong cụm: mở sóng mới nếu thỏa **một trong hai điều kiện**:
     - `(it.s - wave.lastStart) >= cascadeThresholdMin` (mặc định `30` phút — tiêu đề thẻ trên đã có ít nhất ~32px để đọc), **HOẶC**
     - `(it.s - wave.anchorStart) >= anchorThresholdMin && (it.s - wave.lastStart) >= minGapMin` (mặc định `45` phút so với đầu sóng và `>= 20` phút so với thẻ liền trước — tránh trường hợp 3 thẻ lệch nhau 25p–20p bị dồn chung 1 sóng hoặc bị đè kín tiêu đề).
   - Nếu không thỏa → đưa `it` vào sóng hiện tại, cập nhật `wave.lastStart = it.s`, `wave.maxEnd = Math.max(wave.maxEnd, it.e)`.

4. **Tính Bậc thụt `cascadeLevel` cho mỗi Sóng**:
   - Thay vì tăng tuyến tính `waveIndex * 6%` (sẽ bị trôi tít sang phải nếu 1 việc dài 6 tiếng chồng với nhiều việc nối đuôi nhau), duyệt các sóng trước `j < waveIdx`:
     - Chỉ xét những sóng **vẫn còn đang giao thời gian** tại điểm bắt đầu sóng hiện tại (`waves[j].maxEnd > waves[waveIdx].anchorStart`).
     - Nếu không có sóng trước nào còn hoạt động → `cascadeLevel = 0`; ngược lại `cascadeLevel = Math.min(4, maxActiveCascadeLevel + 1)`.
   - Độ thụt trái cơ sở: `baseLeft = Math.min(maxIndentPct, cascadeLevel * indentStepPct)` (`0%, 6%, 12%, 18%, 22%`).

5. **Chia Cột Gối đầu (Layered Columns) bên trong mỗi Sóng**:
   - Trong sóng có `k` phần tử, xếp tham lam theo thời gian rảnh (`colEnds[c] <= it.s`) để tái sử dụng cột khi một thẻ trong cùng sóng kết thúc sớm:
     - `waveCols = colEnds.length` (`>= 1`).
     - `usableEnd = 100 - rightGutterPct` (`96%`).
     - `span = Math.max(30, usableEnd - baseLeft)`.
     - `step = span / waveCols`.
     - Với cột `c` (`0 .. waveCols - 1`):
       - `leftPct = round2(baseLeft + c * step)`.
       - Nếu `waveCols === 1` hoặc `c === waveCols - 1`: `widthPct = round2(usableEnd - leftPct)`.
       - Ngược lại (cột bên trái được gối đầu lấn nhẹ dưới cột bên phải): `widthPct = round2(Math.min(usableEnd - leftPct, step * overlapExpandFactor))`.

6. **Tính `zIndex`, `exposedWidthPct`, `isCovered`, `isNarrow`, `expandLeft` và `groups`**:
   - `zIndex = 12 + Math.min(24, waveIndex * 4 + colInWave)` (luôn nằm trong `[12..36]`).
   - Tính **`exposedWidthPct`** thực tế của item `A`:
     - Tìm các item `B` trong cùng cụm có `B.zIndex > A.zIndex` và giao thời gian (`B.s < A.e && B.e > A.s`) đồng thời lấn lên phần mặt thẻ `A` (`B.leftPct < A.leftPct + A.widthPct && B.leftPct + B.widthPct > A.leftPct`).
     - Nếu có `B` che phía bên phải hoặc phần đầu `A`:
       - Kiểm tra riêng 2 vùng: khoảng lộ ngang không bị bất kỳ `B` nào che (hoặc phần chiều cao đầu thẻ `B.s - A.s >= 26` phút giúp tiêu đề `A` lộ hẳn 100% bề rộng `A.widthPct`).
       - Cụ thể an toàn: `minBlockingLeft = min(B.leftPct)` trong các `B` bắt đầu quá sát `A` (`B.s - A.s < 28` phút) hoặc phủ trọn phần trên; `exposedHorizontal = Math.max(0, minBlockingLeft - A.leftPct)`; nếu thẻ `B` bắt đầu trễ hơn `>= 28` phút (phần đầu `A` hoàn toàn lộ), `isCovered` vẫn được đánh dấu `true` nếu có `B` chồng > 35% diện tích `A`, nhưng `exposedWidthPct` phần đầu được tính đủ `A.widthPct` (để thẻ `CHỮA ĐỀ 5 và 6` lúc `19:30` không bị gắn nhầm `is-narrow` và vẫn giữ chấm tròn trạng thái!).
   - Tính `isNarrow`:
     - Nếu `viewCols >= 7`: `(minHorizontalBand < 44)` (tức là 2 thẻ cùng giờ chia đôi 1 cột 112–125px thì cột lộ ra ~46% hoặc nhỏ hơn nếu 3 thẻ → với 2 thẻ có `minHorizontalBand >= 44` vẫn giữ chấm tròn gọn, còn 3+ thẻ cùng sóng `< 44%` thì tự bật `is-narrow`). Kiểm tra chính xác trên 125px desktop & 112px mobile: 2 thẻ ở sóng 0 có `step = 48%` (`exposed = 48% >= 44`) -> giữ chấm tròn gọn; 3 thẻ có `step = 32% < 44` -> bật `is-narrow` ẩn chấm tròn!
     - Nếu `viewCols === 3`: `minHorizontalBand < 30`.
     - Nếu `viewCols <= 1`: `false` (chế độ 1 Ngày cực rộng, không bao giờ ẩn chấm tròn).
   - Tính `expandLeft = leftPct > 40`.
   - Tập hợp `groups[groupId] = { id: groupId, itemIds, minStart, maxEnd, maxSimultaneous }` (tính `maxSimultaneous` bằng sweep-line sự kiện start/end trong cụm).

---

### 2. `[MODIFY] app.js`
1. Tại [`renderCalendar`](../../app.js#L1734-L1929):
   - Với mỗi ngày trong `weekDates`, thu thập trước `fixedItems` (khi `state.settings.showFixedTkb`) và `dayTasks`.
   - Tạo mảng `layoutItems`:
     - Mỗi `f` trong `fixedItems`: `{ id: 'fixed:' + (f.id || idx), kind: 'fixed', startMin: Math.max(f.startMin, START_MIN), endMin: Math.min(f.endMin, END_MIN) }` (lọc bỏ item ngoài vùng hiển thị `endMin <= startMin`).
     - Mỗi `t` trong `dayTasks`: `{ id: 'task:' + t.id, kind: 'task', startMin: Math.max(t.startMin, START_MIN), endMin: Math.min(t.endMin, END_MIN) }`.
   - Gọi `window.StudyOSCalendarLayout.computeGoogleCalendarLayout(layoutItems, { startMinBound: START_MIN, endMinBound: END_MIN, viewCols: weekDates.length })` (fallback sang `computeOverlapLayout` nếu vì lý do nào đó module chưa tải).
   - Khi render HTML cho `.cal-event.fixed-tkb` và `.cal-event.task-card`:
     - Tính `rawHeight = ((e - s) / 60) * HOUR_HEIGHT`; nếu `rawHeight >= 26`, dùng `height = Math.max(24, rawHeight - 1)` để chừa khe 1px sắc nét giữa các thẻ nối tiếp nhau.
     - Nếu `lay && lay.isOverlapped`:
       - Gán inline style `left:${lay.leftPct}%; right:auto; width:${lay.widthPct}%; z-index:${lay.zIndex};` (hoặc `calc(${lay.leftPct}% + 1px)` / `calc(${lay.widthPct}% - 2px)`).
       - Gán các class: `is-overlapped`, `lay.isCovered ? 'is-covered' : ''`, `lay.isNarrow ? 'is-narrow' : ''`, `lay.expandLeft ? 'expand-left' : ''`.
       - Gán `data-overlap-group="${lay.overlapGroupId || ''}"`, `data-overlap-count="${lay.overlapCount || 1}"`, `data-cal-item-key="${itemKey}"`, `data-base-z="${lay.zIndex}"`.
     - Khi `lay` không overlap (`!lay.isOverlapped`): giữ nguyên `left: 4px; right: 4px;` (qua CSS `.cal-event`) và `z-index:${lay ? lay.zIndex : 12}`.
2. Tại [`computeOverlapLayout`](../../app.js#L2059-L2086): giữ hàm tương thích gọi nội bộ sang `StudyOSCalendarLayout` (nếu có chỗ ngoài gọi) kèm fallback thuật toán cũ.
3. Kiểm tra [`initCalendarMoveResize`](../../app.js#L2091-L2177): khi bắt đầu kéo thả (`.dragging`), tạm gỡ `right: auto; width: ...` hoặc set `left: 4px; right: 4px; width: ''; z-index: 50;` để thẻ bám toàn chiều rộng cột khi đang kéo qua ngày khác, sau đó `onUp` gọi `renderCalendar()` sẽ tính lại layout chuẩn.

---

### 3. `[MODIFY] style.css`, `mobile.css` & `index.html`
1. **`style.css`**:
   - Trong `:root` (`lines 18-35`): thêm nhóm biến `--cal-hsg-solid`, `--cal-toan-solid`, `--cal-ly-solid`, `--cal-hoa-solid`, `--cal-other-solid`, `--cal-done-solid`.
   - Cập nhật `.cal-event` (`lines 670-762`):
     - Bỏ `backdrop-filter: blur(4px);` trên `.cal-event`.
     - Áp dụng nền đặc cho `.cal-event.task-card.sub-*` (`background: var(--cal-*-solid)`) và `.cal-event.fixed-tkb.sub-*` (nền đặc pha sọc chéo mảnh rõ ràng hơn, không xuyên chữ).
     - Gắn viền tách lớp Google Calendar: `border: 1px solid rgba(255, 255, 255, 0.11); border-left-width: 3.5px; box-shadow: 0 0 0 1.5px var(--bg-card), 0 2px 6px rgba(0, 0, 0, 0.28);`.
     - Trạng thái `.cal-event.status-done` & `.cal-event.status-canceled`: bỏ `opacity: 0.55` / `0.4` (nguyên nhân làm xuyên chữ thẻ bên dưới), thay bằng `background: var(--cal-done-solid) !important; color: var(--text-muted);` + gạch ngang `.ev-title` & mờ riêng nội dung `.ev-title, .ev-meta-row` chứ không làm mờ nền thẻ!
     - Sửa `.ev-title`: đổi `word-break: break-word` thành `word-break: normal; overflow-wrap: break-word; line-height: 1.25;`.
     - Thu gọn `.status-dot` từ `14px` xuống `13px` (và `gap: 4px` trong `.ev-header`).
     - Thêm style `.cal-event.is-narrow`: ẩn `.status-dot`, `.ev-extra-icons`, `.ev-focus-done`; thu gọn `padding: 3px 5px`; `.ev-title { font-size: 11px; line-height: 1.2; }`; `.ev-time { font-size: 9.5px; }`.
     - Cập nhật đúng phân tầng `z-index`: `.cal-event.school-slot { z-index: 6; }` (hover `9`), `.now-line { z-index: 38; }`, `.cal-drag-preview { z-index: 48; }`, `.cal-event.task-card.dragging { z-index: 50 !important; }`.
2. **`mobile.css`**:
   - Nâng `#cal-time-labels { z-index: 55; }` (`line 281`) để cột giờ sticky luôn nằm trên toàn bộ thẻ lịch (`12..50`) khi cuộn ngang trên điện thoại.
   - Tối ưu `.cal-event` trong `@media (max-width: 960px)`: `padding: 3px 5px`, `.ev-title { font-size: 11px; }`, `.cal-event.is-narrow { padding: 2px 4px; }`.
3. **`index.html`**:
   - Chèn `<script src="calendar-layout.js?v=1"></script>` ngay trước `<script src="app.js?v=...">`.
   - Tăng `?v=...` cho `style.css`, `mobile.css`, `app.js`.

---

## Kế hoạch kiểm thử (Verification)

1. **Kiểm tra tĩnh**:
   ```bash
   node --check calendar-layout.js && node --check app.js
   ```
   Kiểm tra `index.html` đã nạp `calendar-layout.js?v=1` trước `app.js` và tăng `?v=...` cho mọi CSS/JS đã sửa.
2. **Unit test Node độc lập cho `calendar-layout.js`** (chạy script kiểm thử tạm rồi xóa trước khi commit):
   - Test 1 — Kịch bản tối Hình 1 (`19:30–21:30`, `20:30–22:30` x2, `21:30–23:30`): xác nhận 3 đợt sóng bậc thang, thẻ `19:30` `widthPct === 96` & `isNarrow === false`, 2 thẻ `20:30` `leftPct` từ `6%` & gối đầu `widthPct > 45%`, thẻ `21:30` `widthPct >= 80%`.
   - Test 2 — Kịch bản Google Calendar Hình 2 cột T6 (`19:30–23:30` dài + `19:30–21:00` ngắn): thẻ dài nằm trái/sau (`colInWave: 0`), thẻ ngắn nằm phải/trước (`colInWave: 1`), phần đuôi `21:00–23:30` của thẻ dài lộ hoàn toàn.
   - Test 3 — Kịch bản Hình 2 cột T7 (`19:15–21:00` + `19:30–23:30`): lệch `15p < 30p` nên xếp cùng sóng gối đầu thay vì bậc thang che tiêu đề.
   - Test 4 — Chuỗi `19:00`, `19:25`, `19:30`: kiểm tra rule `anchorThresholdMin = 45` & `minGapMin = 20` không gây lỗi kẹt hoặc tràn.
   - Test 5 — Cực đoan 5 lịch trùng sát đúng `20:30–22:00`: mọi item đều thỏa `0 <= leftPct < 100`, `leftPct + widthPct <= 100`, `12 <= zIndex <= 36`, `overlapCount === 5`, `maxSimultaneous === 5`.
   - Test 6 — 1 TKB dài `07:00–17:00` bao trùm 3 task nối tiếp nhau (`07:30–09:00`, `09:00–10:30`, `11:00–12:30`): xác nhận bậc thang reset về `cascadeLevel === 1` chứ không trôi sang `22%`.
   - Test 7 — 2 việc nối đuôi nhau (`19:00–20:00` và `20:00–21:00`): `isOverlapped === false`, `widthPct === 100`.
   - Test 8 — `Nhiệm vụ` trùng `TKB cố định` cùng giờ: `fixed` có `zIndex` thấp hơn `task`, cả 2 đọc được rõ.
3. **Kiểm thử trình duyệt thực tế (`python3 -m http.server`) trên Desktop `1280×800` & Mobile `360×800`**:
   - Nạp dữ liệu mẫu trùng giờ tương ứng Hình 1 & Hình 2 + TKB cố định + Tiết trường + thẻ `done`:
   - Xác nhận nền đặc không xuyên chữ, viền tách lớp rõ nét, không vỡ chữ từng ký tự, cột giờ sticky trên mobile nằm trên thẻ lịch khi cuộn ngang, kéo-thả/resize vẫn hoạt động bình thường, **0 lỗi Console**.

---

## Quy trình hoàn tất Phase 1
1. Dọn mọi script test tạm (`git status` sạch sẽ).
2. Cập nhật [`AGENTS.md`](../../AGENTS.md) (bổ sung `calendar-layout.js` vào `## Bản đồ mã nguồn`) và đánh dấu `- [x]` cho **Phase 1** trong [`docs/plans/megaplan-calendar-google-overlap.md`](./megaplan-calendar-google-overlap.md).
3. Tự động `git add`, `git commit` với thông điệp rõ nghĩa và `git push origin main`.
4. In nguyên văn khung **Prompt mở phiên của Phase 2** (copy từ [`cal-phase-2-views-and-interactions.md`](./cal-phase-2-views-and-interactions.md)) ở cuối câu trả lời.
