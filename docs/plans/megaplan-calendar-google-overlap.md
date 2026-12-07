# Megaplan: Nâng cấp Lịch học kiểu Google Calendar — Xếp chồng Bậc thang, 3 Góc nhìn & Tương tác Trùng lịch (3 Phases)

Tài liệu tổng hợp lộ trình nâng cấp **StudyOS 2027** (`baobaby0612-bot/studyos-2027`) nhằm giải quyết triệt để tình trạng các lịch trùng giờ / lồng nhau trên Lịch học tuần bị bóp hẹp còn ~25% bề rộng, xuyên chữ qua nền bán trong suốt và vỡ chữ từng ký tự (`LIV / E`, `CH / ỮA`), chuyển sang trải nghiệm trực quan, dễ đọc chuẩn **Google Calendar** trên cả **Laptop/PC** và **Điện thoại (`360px+`)**:

1. **Thuật toán xếp chồng Google Calendar (Cascade + Layered Columns)**: Thay thế [`computeOverlapLayout`](../../app.js#L2059-L2086) chia đều cứng `100% / cols` bằng module thuần `calendar-layout.js` (`window.StudyOSCalendarLayout`): tự động xếp **bậc thang (cascade)** khi lệch giờ đủ xa và **gối đầu (layered columns)** khi sát/cùng giờ, kết hợp gộp chung **Nhiệm vụ (`state.tasks`) + TKB cố định (`state.fixedTkb`)** (giữ `Tiết học trường` làm lớp nền nhẹ phía sau).
2. **Thẻ nền Dark Pastel đặc & Typography rõ nét**: Loại bỏ nền xuyên thấu gây lộn chữ thẻ dưới, bổ sung viền tách lớp sắc nét giữa các thẻ chồng nhau (kể cả khi cùng màu môn), sửa `word-break` không bẻ vụn ký tự, và ẩn/thu gọn thông minh chấm tròn trạng thái khi thẻ hẹp.
3. **3 Góc nhìn `Ngày / 3 ngày / Tuần` (lưu riêng từng thiết bị)**: Thêm bộ chuyển góc nhìn trên thanh công cụ lịch, cho phép bấm thẳng tiêu đề ngày để phóng to xem riêng ngày đó, không tràn ngang trên Mobile `360px` ở chế độ `Ngày` và `3 ngày`, giữ đồng bộ cuộn 3 tầng ở chế độ `Tuần` và bảo toàn 100% tương thích với Smart Paste (`currentWeekStart`).
4. **Tương tác đọc lịch trùng giờ mượt trên PC & Mobile**: PC hỗ trợ Hover Peek nổi + mở rộng gọn trong cột (không cản kéo-thả); Mobile hỗ trợ Tap-to-Peek chạm 1 lần nổi thẻ bị che kèm thanh hành động nhanh + nút **`⚡N`** mở Popup **`#modal-overlap-list`** xem đầy đủ cụm lịch trùng.

---

## Trạng thái

- [ ] **Phase 1**: Engine Xếp chồng Google Calendar (`calendar-layout.js`), Gộp `TKB cố định` + `Nhiệm vụ` & Thẻ Nền Đặc Tách Lớp ([`calendar-layout.js`](../../calendar-layout.js), [`app.js`](../../app.js), [`style.css`](../../style.css), [`mobile.css`](../../mobile.css), [`index.html`](../../index.html)) → [cal-phase-1-google-overlap-engine.md](./cal-phase-1-google-overlap-engine.md)
- [ ] **Phase 2**: Góc nhìn `Ngày / 3 ngày / Tuần` (lưu theo thiết bị) & Tương tác Trùng lịch PC Hover Peek + Mobile Tap-to-Peek + Popup Cụm trùng ([`index.html`](../../index.html), [`app.js`](../../app.js), [`style.css`](../../style.css), [`mobile.css`](../../mobile.css), [`sync.js`](../../sync.js)) → [cal-phase-2-views-and-interactions.md](./cal-phase-2-views-and-interactions.md)
- [ ] **Phase 3**: Kiểm tra tổng toàn diện 10 hạng mục QA, rà soát hồi quy & sửa triệt để lỗi phát sinh trên Desktop `1280×800` & Mobile `360×800` → [cal-phase-3-full-qa-bugfix.md](./cal-phase-3-full-qa-bugfix.md)

---

## Các quyết định thiết kế đã chốt cùng chủ dự án

1. **Phạm vi nâng cấp đầy đủ**:
   - Áp dụng xếp lớp kiểu Google Calendar (xếp bậc thang + gối đầu + nền tối đặc tách lớp + hover nổi) **KÈM** bộ chuyển nhanh góc nhìn **`Ngày` | `3 ngày` | `Tuần`**.
2. **Cách xử lý 3 loại sự kiện trên Lịch**:
   - Gộp **`TKB cố định` (`state.fixedTkb`)** xếp chồng cùng **`Nhiệm vụ` (`state.tasks`)** trong thuật toán mới để không còn bị đè kín chữ khi một buổi học thêm/livestream cố định trùng với nhiệm vụ tự học.
   - Giữ **`Tiết học trường` (`school-slot`)** làm lớp nền nhẹ phía sau (`z-index: 6`) vì khung tiết cố định phủ dày cả buổi sáng/chiều.
3. **Thao tác khi có nhiều lịch trùng sát nhau trên PC & Mobile**:
   - **Trên PC**: đưa chuột vào thẻ bị che (`:hover`) là nổi lên trên (`z-index: 44`) và mở rộng nhẹ trong phạm vi cột ngày để đọc trọn tiêu đề/giờ.
   - **Trên Mobile (cảm ứng)**:
     - Thẻ **không bị che**: chạm 1 lần mở thẳng Popup chi tiết như bình thường.
     - Thẻ **đang bị che** (`.is-covered` / `.is-narrow`): chạm lần 1 sẽ nổi lên trên cùng (`.is-peeked`) kèm thanh nhanh gọn (`Xem chi tiết`, đổi trạng thái, `Xem N lịch trùng`); chạm lần 2 mở chi tiết.
     - Các cụm có `>= 3` sự kiện trùng nhau có thêm huy hiệu gọn **`⚡N`** mở nhanh danh sách cụm trùng **`#modal-overlap-list`**, hoặc người dùng chuyển sang góc nhìn `Ngày` / `3 ngày` để đọc cực thoáng.
4. **Hiển thị chấm tròn trạng thái (`○ / ✓`) trên mặt thẻ**:
   - Giữ chấm tròn trạng thái nhỏ gọn (`13px`) khi thẻ đủ rộng (hoặc ở góc nhìn `Ngày` / `3 ngày`) để giữ thói quen tick hoàn thành 1 chạm.
   - Khi thẻ bị hẹp (`.is-narrow`, VD 3–4 lịch trùng sát cùng 1 giờ ở chế độ `Tuần`), tự động ẩn chấm tròn & icon phụ ngoài mặt thẻ để dành tối đa diện tích cho tiêu đề & khung giờ (đổi trạng thái qua Popup chi tiết hoặc thanh peek nhanh).
   - Tắt bẻ vụn ký tự (`word-break: normal; overflow-wrap: break-word`) để chữ luôn ngắt theo từ tự nhiên.

---

## Kiến trúc hệ sinh thái & Hợp đồng dữ liệu chung

```mermaid
flowchart TB
  subgraph DATA["Nguồn dữ liệu Lịch (state)"]
    TASKS["state.tasks (Nhiệm vụ)"]
    FIXED["state.fixedTkb (TKB cố định)"]
    SCHOOL["state.schoolSchedule (Tiết trường · nền z:6)"]
    VIEWCFG["localStorage: studyos_cal_view_mode_v1<br/>(day | 3day | week · riêng theo máy)"]
  end

  subgraph ENGINE["Tầng Thuật toán (Phase 1)"]
    LAYOUT["calendar-layout.js<br/>StudyOSCalendarLayout.computeGoogleCalendarLayout()<br/>Clusters -> Waves -> Cascade + Layered Columns"]
  end

  subgraph UI["Tầng Hiển thị & Tương tác (Phase 1 & 2)"]
    RENDER["app.js · renderCalendar()<br/>#cal-view-switch · #cal-days-header[data-zoom-date]<br/>Nền đặc --cal-*-solid · is-narrow / is-covered"]
    INTERACT["PC Hover Peek · Mobile Tap-to-Peek (#cal-peek-bar)<br/>Huy hiệu ⚡N -> #modal-overlap-list (ModalStack 500+)<br/>Drag Move / Resize / Create"]
  end

  subgraph INTEG["Liên kết Hệ sinh thái"]
    AUTO["automation.js (Smart Paste dùng currentWeekStart)"]
    REM["reminders.js (.cal-rem-badge & jumpCalendarToDate)"]
    MAST["mastery.js (jumpCalendarToDate)"]
    SYNC["sync.js (initMobileCalendarSync & Firestore)"]
  end

  TASKS --> LAYOUT
  FIXED --> LAYOUT
  LAYOUT --> RENDER
  SCHOOL --> RENDER
  VIEWCFG --> RENDER
  RENDER --> INTERACT
  AUTO --> RENDER
  REM --> RENDER
  MAST --> RENDER
  SYNC --> RENDER
```

### Hợp đồng kỹ thuật & Schema mở rộng (Tương thích ngược 100%)

#### 1. Hợp đồng API `window.StudyOSCalendarLayout` (`calendar-layout.js`)
- Xuất ra toàn cục qua `window.StudyOSCalendarLayout` (và `module.exports` cho môi trường Node test).
- Hàm chính: `computeGoogleCalendarLayout(items, options)`
  - `items`: mảng `{ id: string, kind: 'task'|'fixed', startMin: number, endMin: number }` (cho phép truyền `id` đã gắn tiền tố như `'task:' + t.id` hoặc `'fixed:' + (f.id || idx)`).
  - `options` (mặc định an toàn):
    ```js
    {
      startMinBound: 270,       // 04:30
      endMinBound: 1440,        // 24:00
      viewCols: 7,              // 1 | 3 | 7
      cascadeThresholdMin: 30,  // >= 30p so với thẻ liền trước -> mở sóng bậc thang mới
      anchorThresholdMin: 45,   // hoặc >= 45p so với đầu sóng hiện tại...
      minGapMin: 20,            // ...và >= 20p so với thẻ liền trước -> mở sóng mới (tránh che tiêu đề)
      indentStepPct: 6,         // mỗi bậc thang thụt thêm 6%
      maxIndentPct: 22,         // giới hạn thụt tối đa 22% để thẻ không trượt mất diện tích
      rightGutterPct: 4,        // chừa 4% mép phải để vẫn bấm/kéo tạo việc trên nền trống
      overlapExpandFactor: 1.5  // cột bên trái gối đầu rộng ~1.5x bước cột cơ sở
    }
    ```
  - Kết quả trả về `{ items: Record<string, LayoutMeta>, groups: Record<string, GroupMeta> }`:
    - `LayoutMeta`:
      ```js
      {
        leftPct: 0,           // 0..100
        widthPct: 100,        // >0..100 (invariant: leftPct + widthPct <= 100)
        exposedWidthPct: 100, // phần bề rộng không bị thẻ zIndex cao hơn trùng giờ che khuất
        zIndex: 12,           // 12..36
        cascadeLevel: 0,      // bậc thụt hiện tại
        waveIndex: 0,         // chỉ số đợt sóng trong cụm
        waveCols: 1,          // tổng cột trong cùng đợt sóng
        colInWave: 0,         // vị trí cột trong đợt sóng
        isOverlapped: false,  // thuộc cụm có >= 2 sự kiện trùng giờ
        isCovered: false,     // có sự kiện khác zIndex cao hơn trùng giờ & lấn lên diện tích
        isNarrow: false,      // true nếu diện tích lộ ra quá hẹp để hiện chấm trạng thái & icon phụ
        expandLeft: false,    // true nếu leftPct > 40 (hover/peek mở rộng sang trái thay vì tràn phải)
        overlapGroupId: null, // 'grp_0' | null
        overlapCount: 1       // số sự kiện trong cụm
      }
      ```
    - `GroupMeta`: `{ id, itemIds, minStart, maxEnd, maxSimultaneous }`.

#### 2. Bảng màu Dark Pastel đặc (Opaque) cho Thẻ Lịch (`style.css`)
```css
:root {
  --cal-hsg-solid: #3f282b;
  --cal-toan-solid: #24334a;
  --cal-ly-solid: #3d3623;
  --cal-hoa-solid: #233a2d;
  --cal-other-solid: #2c313b;
  --cal-done-solid: #22242d;
}
```
- Mọi thẻ `.task-card` và `.fixed-tkb` đều dùng nền đặc (không dùng `rgba` trong suốt, không dùng `backdrop-filter: blur(...)`, không dùng `opacity < 1` cho trạng thái `done`/`canceled`) để chữ thẻ dưới không bao giờ lọt xuyên lên thẻ trên.
- Ranh giới giữa 2 thẻ trùng màu môn được tách bằng viền Google Calendar:
  `border: 1px solid rgba(255, 255, 255, 0.11); border-left-width: 3.5px; box-shadow: 0 0 0 1.5px var(--bg-card), 0 2px 6px rgba(0, 0, 0, 0.28);`

#### 3. Hợp đồng phân tầng `z-index` khu vực Lịch (tất cả `< 100`, an toàn dưới `StudyOSModalStack` `500+`)
- `.cal-event.school-slot`: `6` (hover `9`)
- `.cal-event.task-card` & `.cal-event.fixed-tkb`: `12..36` (do `calendar-layout.js` tính theo thứ tự bậc thang + cột từ trái sang phải)
- `.now-line`: `38`
- `.cal-event.is-peeked` (Mobile tap lần 1): `42`
- `.cal-event:hover` (PC): `44`
- `.cal-overlap-badge` (nút `⚡N` cụm trùng): `46`
- `.cal-drag-preview`: `48`
- `.cal-event.task-card.dragging`: `50`
- `#cal-time-labels` (cột giờ cố định bên trái khi cuộn ngang trên Mobile): `55`
- `#cal-peek-bar` (thanh hành động nhanh Mobile khi đang peek): `90`
- Toàn bộ modal (bao gồm `#modal-overlap-list`): quản lý tự động bởi `window.StudyOSModalStack` từ `500` trở lên.

#### 4. Lưu góc nhìn `Ngày / 3 ngày / Tuần` độc lập theo từng thiết bị
- Key riêng trong `localStorage`: `studyos_cal_view_mode_v1` (`'week' | '3day' | 'day'`, mặc định `'week'`).
- **Không** đưa vào `state.settings` để người dùng có thể để Laptop ở chế độ `Tuần` và Điện thoại ở chế độ `Ngày` hoặc `3 ngày` độc lập nhau, không bị Firestore sync đè góc nhìn qua lại.
- Biến toàn cục `currentWeekStart` vẫn luôn được giữ đồng bộ `getMonday(calendarAnchorDate)` mỗi khi chuyển ngày/chuyển chế độ hoặc gọi `jumpCalendarToDate(isoDate)` để [`automation.js`](../../automation.js#L569) (Smart Paste) hoạt động chính xác 100%.

### Quy ước bất biến xuyên suốt 3 Phase
1. **Không đổi khóa dữ liệu gốc**: Giữ nguyên `STORAGE_KEY = 'studyos_2027_v1'` và đúng 5 Firestore documents (`calendar`, `exams`, `pomodoro`, `mastery`, `resources`); không đưa `studyos_cal_view_mode_v1` hay API key vào `state`, `.json` export hay Firestore.
2. **An toàn DOM & Tiếng Việt**: Luôn dùng `escapeHtml`, giữ `askConfirm`, `showToast`, tương thích `StudyOSModalStack`.
3. **Cache-busting & Kiểm thử**: Luôn tăng `?v=N` trong [`index.html`](../../index.html) cho mọi file CSS/JS đã sửa (và gắn `?v=1` khi thêm `calendar-layout.js`); chạy `node --check` và kiểm thử HTTP server trên cả Desktop `1280×800` & Mobile `360×800` (0 lỗi Console, 0 thanh cuộn ngang ở `Ngày`/`3 ngày` và cuộn đồng bộ 3 tầng mượt ở `Tuần`).

---

## Quy trình chuẩn khi chạy 1 Phase ở phiên chat mới

Mỗi lần mở phiên chat mới để thực hiện **Phase N**, AI phải làm đúng 6 bước:
1. Đọc [`AGENTS.md`](../../AGENTS.md) → [`docs/plans/megaplan-calendar-google-overlap.md`](./megaplan-calendar-google-overlap.md) → file `docs/plans/cal-phase-N-*.md` tương ứng.
2. Chỉ triển khai trọn vẹn đúng phạm vi **Phase N** (không làm lan sang Phase N+1).
3. Viết code sạch, tối ưu Desktop & Mobile `360px`, tăng `?v=...` trong [`index.html`](../../index.html) cho mọi CSS/JS vừa sửa.
4. Kiểm thử đầy đủ theo mục `Kế hoạch kiểm thử` của Phase N (`node --check`, Node unit test cho `calendar-layout.js`, HTTP server cục bộ trên Desktop `1280×800` + Mobile `360×800`, 0 lỗi Console).
5. Cập nhật [`AGENTS.md`](../../AGENTS.md) (nếu có file/quy tắc mới) và đánh dấu `- [x]` cho Phase N trong file này.
6. Tự động thực hiện trọn gói `git add` → `git commit` → `git push origin main`, rồi **in ra nguyên văn khung Prompt của Phase N+1** ở cuối câu trả lời (hoặc tổng kết toàn đợt khi hoàn tất Phase 3).
