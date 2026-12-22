# Phase 1: Hệ Animation toàn trang, Đại tu thẩm mỹ Focus & Aesthetics & Sửa lỗi UI/UX sau chạy thử thực tế

- **Phạm vi**: Nâng cấp trọn bộ hệ thống chuyển động mượt toàn trang (đặc biệt hiệu ứng **đóng** modal/drawer `.is-closing`, micro-stagger, tactile press, mở rộng Sliding Pills), đại tu thẩm mỹ **Focus & Aesthetics** (mini-preview 3 kiểu đồng hồ, swatch gradient 4 nền động, làm rõ `Aurora / Sao đêm / Mưa nhẹ` kèm thanh chỉnh độ rực nền, làm mờ tùy chọn ảnh nền khi chưa tải ảnh/video, **Flip Clock 3D**, đồng bộ màu nhấn đỏ san hô `#f28b82` khi **Thi thật** & cỡ chữ `02:00:00`), đồng thời sửa toàn bộ lỗi cắt/tràn, lệch trạng thái & trộn ngôn ngữ phát hiện khi chạy thử thực tế trên `1280×800`.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Không (Phase khởi đầu của lộ trình `megaplan-polish-multilink-examroom-ai.md`).

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. **Hiệu ứng mở & ĐÓNG mượt toàn trang (PC & Mobile)**:
   - Mọi modal tĩnh/động (`#modal-task`, `#modal-exam`, `#modal-confirm`, v.v.) và drawer/popover bên Focus (`Aesthetics`, `Settings`, `Streak`, `Music`, `Shortcuts`) đều có hiệu ứng **đóng mượt** (`140–180ms` fade/scale/slide-out) qua helper chung trong `window.StudyOSMotion`, không biến mất đột ngột `0ms`.
   - Bổ sung tactile press feedback (`scale(0.97)` nhẹ) cho nút chính/pill, micro-stagger rất ngắn (`25ms`/mục, tối đa 8 mục) khi mới mở danh sách/view chính, và mở rộng Sliding Pill cho thanh chuyển tab con trên `Music` popover (nếu chưa có), `Nhật ký` (`#journal-subview-switch`), và bộ chọn `Kiểu đồng hồ Focus` / `Nền động`.
   - Khi `body[data-motion="off"]` hoặc `prefers-reduced-motion: reduce`: mọi animation/exit delay bỏ qua ngay (`0ms`), không gây trễ click hay giữ element rác trong DOM.
2. **Đại tu thẩm mỹ Focus Studio & Drawer `Aesthetics`**:
   - Mục **Kiểu đồng hồ Focus** thay emoji hệ thống bằng 3 thẻ **mini-preview SVG/CSS trực quan** (`Vòng tròn`, `Flip Clock`, `Tối giản`).
   - Mục **Nền động Focus** hiển thị **4 ô swatch có nền gradient/minh họa thật** (`Tối mặc định`, `Aurora`, `Sao đêm`, `Mưa nhẹ`) kèm **thanh kéo `Độ rõ nền động` (`40%–140%`, mặc định `100%`)** lưu vào `state.pomodoro.settings.ambientIntensity`.
   - Nền động `Aurora`, `Sao đêm`, `Mưa nhẹ` được tăng độ sâu thị giác vừa mắt trên `#0a0a0f` (đảm bảo nhìn phân biệt rõ ngay khi chọn mà vẫn dịu mắt, không rối đồng hồ).
   - Các tùy chọn `Chế độ hiển thị hình nền`, `Độ tối lớp phủ nền`, `↺ Khôi phục nền tối mặc định` tự động thu gọn hoặc giảm tương phản (`is-disabled-group` + chú thích nhỏ *"Tải ảnh/video tùy chỉnh để dùng"*) khi đang ở nền tối mặc định.
   - **Flip Clock 3D**: tăng kích thước cân đối với Ring (`~360px` với `60:00`, `~420px` với `02:00:00`), chia đôi sắc độ nửa trên/nửa dưới thẻ, thêm rãnh & 2 chốt bản lề tinh tế, đổ bóng chồng nhẹ kiểu flip clock thật.
   - **Chế độ Thi thật đồng bộ màu đỏ san hô `#f28b82`**: không chỉ pill/tab/nút Nộp bài mà cả viền tiến độ Ring, thanh progress Minimal, nút `Start/Pause`, checkbox `Nhắc 15p/5p`, nút hành động modal `Tạm dừng làm bài thi?` và viền accent Flip Clock đều chuyển đồng bộ sang bảng màu coral dịu; chỉnh cỡ chữ `02:00:00` gọn đẹp, không bị teo nhỏ trong Ring.
3. **Sửa toàn bộ lỗi chạy thử trên Focus & các tab khác (Audit 1280×800)**:
   - **Panel `Tasks` bên phải Focus**: dải chip lọc môn (`Toán TN`, `Vật lí`, `Hóa học`, `HSG Toán`, `⚡ Việc nhanh`) cuộn ngang mượt có fade edge/scroll cue hoặc xuống dòng gọn — tuyệt đối không bị cắt cụt `HSG Toán` hay mất `⚡ Việc nhanh`.
   - **Drawer `Settings` & `Streak`**: bỏ cắt nội dung ở đáy trên viewport `800px` (`overflow-y: auto` + padding chuẩn + scrollbar mảnh thẩm mỹ + fade gợi ý cuộn); thêm nhãn đơn vị `phút` rõ ràng bên ô nhập preset `45`/`10`; **Việt hóa 100%** các nhãn còn sót tiếng Anh (`Settings` → `Cài đặt Focus`, `Session lengths` → `Thời lượng phiên`, `Reset current counters` → `Đặt lại bộ đếm`, `Volume` → `Âm lượng`, `Desktop notifications` → `Thông báo máy tính`, `Your focus` → `Thống kê tập trung`, `Current streak` → `Chuỗi hiện tại`, `Best streak` → `Kỷ lục chuỗi`, `Challenges this month` → `Thử thách tháng này`, `TODAY'S CHALLENGE` → `THỬ THÁCH HÔM NAY`).
   - **Popover `Music`**: định vị gọn tránh đè trực diện lên giữa đồng hồ khi màn hình rộng (`>= 1100px`), chuẩn hóa nút `✕` theo `.btn-icon`, làm dịu màu nút seek bar YouTube khi đang disabled (`0:00 / --:--`).
   - **Nút `☰` (`#btn-pomo-sidebar`)**: đồng bộ chặt chẽ trạng thái class `.active` và `aria-pressed` với trạng thái ẩn/hiện thực tế của `.sidebar` mỗi khi đổi tab, bật/tắt `Thi thật`, hoặc nhấn `☰`.
   - **Drawer `Aesthetics`**: thu gọn chiều cao hợp lý (`max-height: calc(100vh - 32px)`), định vị thoáng hơn tránh lấn mất nửa trái đồng hồ ở `1280×800`.
   - **Sửa chi tiết nhỏ cross-tab**:
     - **Sidebar**: chống rớt 2 dòng cho `⚙ Quản lý`, `ĐỒNG BỘ ĐÁM MÂY` và `Chưa đăng nhập`.
     - **Chuyên đề & Luyện đề**: tinh gọn hàng bộ lọc (tách rõ cụm lọc Loại vs Mức độ, ô tìm kiếm thẳng hàng không lệch phải trống trải); ở `Bản đồ nhiệt`, chuyên đề 1 cấp không lặp lại thẻ con cụt tên trùng tiêu đề thẻ cha.
     - **Biểu đồ phong độ**: giới hạn `maxBarThickness` cho cột khi chỉ có 1 đề; hiển thị trạng thái rỗng thân thiện (*"Chưa có lỗi sai nào được ghi nhận"*) thay cho trục trống trơ trên biểu đồ nguyên nhân mất điểm / mức độ nhận thức.
     - **Nhật ký**: tối giản chú thích cảm xúc dưới lịch mini (không lặp cả chấm màu lẫn emoji, căn 1 dòng gọn gàng không rớt lẻ `🔥 Bùng nổ`); nới độ rộng/dòng hiển thị phụ đề cho 4 thẻ tóm tắt tự động tránh cắt chữ gắt.
     - **Chi tiêu**: bỏ viền tím sáng khi thẻ `Mục đích riêng` ở trạng thái `0₫ / Đã dùng hết`; cân bằng chiều cao & căn đáy thẳng hàng nút `Lưu khoản nhận` / `Lưu khoản chi`, giảm độ gắt của nút submit full-width cho hài hòa với toàn app.

---

## Đặc tả kỹ thuật chi tiết

### 1. `[MODIFY] motion.js` & `motion.css`
- Bổ sung API trên `window.StudyOSMotion`:
  - `animateClose(el, { durationMs = 160, className = 'is-closing', onDone })`: gắn class `.is-closing` khi `resolveEffectiveMode() !== 'off'`, đợi `durationMs` (bảo đảm callback chạy đúng 1 lần bằng cờ guard + `setTimeout`), sau đó gọi `onDone()`. Hỗ trợ hủy nếu element được mở lại trước khi hết `160ms`.
  - `animateRemove(el, opts)`: wrapper tiện cho các overlay tạo động (`pomo-left-drawer`, `pomo-drawer-backdrop`, `pomo-shortcuts-card`, `pomo-music-popover`).
  - `markJustOpened(container)` cho micro-stagger nhẹ (`--stagger-i` `0..7`, `22ms` mỗi bước) trên danh sách chính khi chuyển tab.
- Trong `motion.css`:
  - `@keyframes modalBackdropFadeOut`, `@keyframes modalBoxPopOut`, `@keyframes drawerSlideOutLeft`, `@keyframes popoverScaleOut`.
  - `.modal-backdrop.is-closing`, `.modal-backdrop.is-closing .modal-box`, `.pomo-left-drawer.is-closing`, `.pomo-drawer-backdrop.is-closing`, `.pomo-music-popover.is-closing`.
  - Tactile press: `body:not([data-motion="off"]) :is(.btn-primary, .btn-ghost, .filter-pill, .pomo-primary-btn, .glp-chip):active { transform: scale(0.97); }`.
  - Tôn trọng `body[data-motion="off"]` và `@media (prefers-reduced-motion: reduce)`.

### 2. `[MODIFY] app.js` (Modal Exit & Cross-tab Polish)
- Tích hợp `StudyOSMotion.animateClose` nhẹ nhàng trong hàm đóng modal chung (`closeModalById` / listener `[data-close-modal]` / click backdrop / `Esc` của `StudyOSModalStack`) — chú ý giữ nguyên việc xóa `.hidden` đúng thời điểm và không phá test/luồng mở chồng modal liên tiếp (nếu mở lại ngay thì hủy timer closing cũ).
- Trong `renderAnalytics()` (`app.js`): thêm `maxBarThickness: 42` cho bar chart điểm đề, và khi mảng lỗi/nguyên nhân trống, hiển thị thẻ `.chart-empty-state` gọn đẹp thay vì canvas trục trống.

### 3. `[MODIFY] pomodoro.js`, `pomodoro.css`, `focus-extras.js`, `music.js`
- **`pomodoro.js`**:
  - Trong `ensurePomoState()`: bổ sung `ambientIntensity` (số `40..140`, mặc định `100`).
  - `closePomoOverlays()`: dùng `StudyOSMotion.animateRemove` để drawer & backdrop trượt đóng êm `160ms`.
  - `openAestheticsDrawer()`:
    - Thay nút chữ `Kiểu đồng hồ Focus` bằng 3 thẻ `.pomo-clock-preview-card` có đồ họa mini CSS/SVG riêng.
    - Thay lưới 2×2 `Nền động Focus` bằng 4 thẻ `.pomo-theme-swatch` có nền gradient mô phỏng thật + thanh kéo `#aes-intensity-range` (`40%–140%`) tự ẩn/mờ khi đang ở `default` hoặc đang dùng ảnh/video tùy chỉnh.
    - Nhóm cài đặt hình nền tùy chỉnh (`bgFit`, `bgDim`, `btn-aes-reset-bg`) gắn class `.is-wallpaper-inactive` (giảm opacity, `pointer-events: none`, kèm hint) khi `!savedBg`.
  - `openSettingsDrawer()` & `openStreakDrawer()`: Việt hóa toàn bộ tiêu đề/nhãn/placeholder, thêm đơn vị `phút` bên ô preset, bổ sung class `.pomo-drawer-scroll` để cuộn mượt không cắt mất dòng cuối trên `800px`.
  - Việt hóa `TODAY'S CHALLENGE` trong panel challenge của Focus.
  - Sửa đồng bộ class `.active` + `aria-pressed` cho `#btn-pomo-sidebar` bên trong `setupImmersiveSidebarSync()` mỗi lần `switchTab`, đổi `appMode`, hoặc bấm toggle sidebar.
  - Gắn `data-pomo-appmode="exam"` lên `#view-pomodoro` khi `pomoRuntime.appMode === 'exam'` để CSS đồng bộ màu đỏ san hô `#f28b82` toàn cục.
- **`focus-extras.js`**:
  - Nhân hệ số `ambientIntensity / 100` (clamp `0.4..1.4`) vào `alpha` của hạt `stars`, `rain`, và truyền biến CSS `--pomo-aurora-intensity` lên `.pomo-ambient-aurora`.
  - Cải thiện thông số mặc định của `stars` (thêm quầng sáng halo nhẹ + 2 kích cỡ sao) và `rain` (độ tương phản dịu rõ hơn + vài giọt gần dài hơn tạo chiều sâu parallax).
- **`pomodoro.css`**:
  - Flip Clock 3D mới: thẻ lớn cân đối (`min-width: 112px` / `font-size: 74px` cho `MM:SS`; `min-width: 84px` / `font-size: 54px` cho `HH:MM:SS`), nền 2 nửa sáng/tối tách lớp, 2 chốt bản lề bên trái/phải, bóng đáy chồng lớp; Mobile `360px` thu gọn vừa khít không tràn ngang.
  - Khi `#view-pomodoro[data-pomo-appmode="exam"]`: chuyển `--pomo-active-accent: #f28b82` cho Ring stroke, Minimal bar, nút `Start/Pause`, checkbox `Nhắc 15p/5p`, nút modal `Tạm dừng làm bài thi?` (riêng Ring text `02:00:00` nới `font-size` rõ nét hơn `48px`–`50px`).
  - Panel `Tasks`: sửa dải chip môn (`.pomo-source-pills`) cho phép cuộn ngang có scrollbar ẩn + nút/gradient fade cue 2 bên hoặc flex-wrap sạch để thấy đủ `HSG Toán` và `⚡ Việc nhanh`.
  - Drawer `Aesthetics`: gọn gàng (`width: 316px`, `max-height: calc(100vh - 32px)`, `overflow-y: auto`).
  - `Music` popover: chuẩn hóa `.btn-icon` cho nút `✕`, làm dịu thumb seek bar disabled, định vị thoáng trên PC.
  - Aurora CSS nâng độ sâu & tương phản (dùng `var(--pomo-aurora-intensity, 1)`).

### 4. `[MODIFY] style.css`, `mastery.css`, `journal.css`, `finance.css`, `mobile.css`, `index.html`
- **Sidebar (`style.css`)**: `white-space: nowrap` & nới gọn padding/font-size cho `⚙ Quản lý`, `ĐỒNG BỘ ĐÁM MÂY`, `Chưa đăng nhập`.
- **Chuyên đề (`mastery.css` & `mastery.js`)**: sắp lại flex toolbar bộ lọc để 2 cụm pill gọn và ô tìm kiếm căn đều không bỏ trống trái; trong `getHeatmapGroups`/render Heatmap, với nhánh chỉ có 1 cấp tự lá trùng tên thẻ cha hiển thị gọn badge mức độ ngay trên thẻ cha hoặc trải full width thay vì ô hẹp lặp tên.
- **Nhật ký (`journal.css` & `journal.js`)**: chú thích cảm xúc 1 dòng gọn dùng emoji/màu thống nhất không lặp đôi, nới line-clamp/layout 4 thẻ tóm tắt tự động.
- **Chi tiêu (`finance.css` & `finance.js`)**: chỉ bật viền tím active cho thẻ có mục tiêu/hoạt động còn dư, cân chân nút `Lưu khoản nhận`/`Lưu khoản chi` bằng `display: flex; flex-direction: column; margin-top: auto`, giảm độ gắt nút submit.
- **`index.html`**: tăng `?v=...` cho toàn bộ CSS/JS đã chỉnh sửa.

---

## Kế hoạch kiểm thử (Verification)

1. **Kiểm tra cú pháp & Unit test hiện có**:
   ```bash
   node --check motion.js && node --check app.js && node --check pomodoro.js && node --check focus-extras.js && node --check music.js && node --check mastery.js && node --check journal.js && node --check finance.js
   node scripts/test-focus-logic.mjs
   node scripts/test-mastery-upgrade.mjs
   node scripts/test-goals-journal.mjs
   ```
2. **Kiểm thử trình duyệt thực tế (`python3 -m http.server`) ở Desktop `1280×800` & Mobile `360×800`**:
   - Mở & đóng modal (`#modal-task`, `#modal-confirm`) và cả 3 drawer Focus (`Aesthetics`, `Settings`, `Streak`): xác nhận có hiệu ứng **đóng mượt** và không bị kẹt element hay sai `z-index` của `StudyOSModalStack`.
   - Đổi `Hiệu ứng` sang `Tắt`: xác nhận đóng/mở tức thì `0ms`.
   - Kiểm tra drawer `Aesthetics`: thấy 3 mini-preview kiểu đồng hồ, 4 swatch nền động, thanh chỉnh độ rõ nền động; khi chưa tải ảnh nền thì nhóm `bgFit/bgDim/reset` mờ/vô hiệu hóa rõ ràng.
   - Chuyển thử `Aurora`, `Sao đêm`, `Mưa nhẹ`: nhìn khác biệt rõ ràng và dịu mắt trên nền `#0a0a0f`.
   - Chuyển `Flip Clock` (`60:00` và `Thi thật 02:00:00`): thẻ 3D sắc nét, cân đối, không tràn ngang ở Mobile `360px`.
   - Kiểm tra chế độ `Thi thật`: toàn bộ màu nhấn (Ring/Minimal/Start/Checkbox/Modal) đồng bộ đỏ san hô `#f28b82`; chữ `02:00:00` dễ đọc trong Ring.
   - Kiểm tra panel `Tasks`, `Settings`, `Streak`, `Music` popover, `#btn-pomo-sidebar` đều không cắt chữ, không trộn tiếng Anh, đồng bộ trạng thái chính xác.
   - Duyệt lần lượt Sidebar, `Chuyên đề & Luyện đề` (Filter + Heatmap), `Biểu đồ phong độ` (1 đề + 0 lỗi), `Nhật ký`, `Chi tiêu`: xác nhận toàn bộ điểm audit đã được xử lý sạch, **0 lỗi Console**, **0 tràn ngang**.

---

## Quy trình hoàn tất Phase 1
1. Đảm bảo sạch file tạm (`git status`).
2. Cập nhật `AGENTS.md` (ghi nhận `ambientIntensity` & cải tiến `motion.js`/`focus-extras.js`).
3. Đánh dấu `[x]` Phase 1 trong `docs/plans/megaplan-polish-multilink-examroom-ai.md`.
4. Tự động `git commit` và `git push origin main`.
5. In nguyên văn **Prompt mở phiên mới của Phase 2** ở cuối câu trả lời.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 1 của lộ trình "Đại tu Animation & Focus Aesthetics, Gắn nhiều Chuyên đề/Đề (Kéo chọn), Phòng thi thật 5 phút đọc đề & AI Tách câu sai/lưu ý" theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-polish-multilink-examroom-ai.md và docs/plans/pme-phase-1-motion-aesthetics-polish.md.
2. Triển khai trọn vẹn Phase 1:
   - Nâng cấp motion.js & motion.css: bổ sung animateClose / animateRemove cho hiệu ứng ĐÓNG mượt (140–180ms) của mọi modal (StudyOSModalStack) và drawer/popover Focus, tactile press, micro-stagger nhẹ, tôn trọng data-motion="off" & prefers-reduced-motion.
   - Đại tu thẩm mỹ Focus & Aesthetics (pomodoro.js, pomodoro.css, focus-extras.js, music.js): mini-preview 3 kiểu đồng hồ, swatch gradient 4 nền động, làm rõ Aurora/Sao đêm/Mưa nhẹ + thanh kéo ambientIntensity (40%–140%), làm mờ nhóm tùy chọn ảnh nền khi chưa tải ảnh/video tùy chỉnh, Flip Clock 3D kích thước chuẩn, đồng bộ màu đỏ san hô #f28b82 toàn phần cho chế độ Thi thật (kèm cỡ chữ 02:00:00 dễ đọc).
   - Sửa toàn bộ lỗi cắt/tràn, lệch trạng thái & Việt hóa drawer Focus (Tasks strip, Settings, Streak, Music popover, #btn-pomo-sidebar, Aesthetics width/height) và các chi tiết nhỏ cross-tab (Sidebar, Chuyên đề Filter/Heatmap, Biểu đồ 1 đề/0 lỗi, Nhật ký legend/tóm tắt, Chi tiêu viền & chân nút).
   - Tăng ?v=... cho mọi file CSS/JS đã chỉnh sửa trong index.html.
3. Kiểm thử đầy đủ: chạy node --check cho các file JS đã sửa, chạy test-focus-logic.mjs / test-mastery-upgrade.mjs / test-goals-journal.mjs; chạy HTTP server cục bộ kiểm tra thực tế trên Desktop 1280×800 và Mobile 360×800 (mở/đóng mượt modal & drawer, 3 kiểu đồng hồ, 4 nền động, màu đỏ san hô Thi thật, Việt hóa, không cắt/tràn, 0 lỗi Console, 0 tràn ngang).
4. Cập nhật AGENTS.md và đánh dấu [x] Phase 1 trong docs/plans/megaplan-polish-multilink-examroom-ai.md.
5. Tự động git commit và git push origin main, rồi in nguyên văn Prompt mở phiên của Phase 2 ở cuối câu trả lời.
```
