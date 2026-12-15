# Phase 1: Nền tảng Animation Dark Pastel, Hệ Chuyển cảnh mượt, Toast 2.0 (có Undo) & Micro-interactions

- **Phạm vi**: Xây dựng tầng hiệu ứng chuẩn Dark Pastel cho toàn bộ StudyOS 2027 — công tắc 3 mức (`Mượt / Nhẹ / Tắt`) lưu cục bộ theo máy (`studyos_motion_mode_v1`), chuyển cảnh Tab & Modal mượt (tương thích 100% `StudyOSModalStack`), nâng cấp **Toast 2.0** phân màu ngữ nghĩa + thanh đếm ngược + nút **Hoàn tác (Undo) 5 giây**, **Sliding Pill** cho các thanh chuyển chế độ, **Accordion mượt** cho Cây Chuyên đề, **Count-up KPI**, **Confetti pastel** khi đạt mốc Vững / hoàn thành 100% Bộ đề / Kỷ lục điểm, và micro-interactions an toàn trên PC & Mobile `360px`.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Không (Phase khởi đầu).

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 1 của lộ trình Nâng cấp Chuyên đề (Heatmap · Bulk · Mục tiêu), Focus Studio & Animation Dark Pastel theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-studyos-ux-focus-motion.md và docs/plans/exp-phase-1-motion-toast-micro.md.
2. Triển khai trọn vẹn Phase 1:
   - Tạo motion.css và motion.js (expose window.StudyOSMotion), gắn vào index.html ngay sau app.js và CSS trước mobile.css (tăng ?v=... cho mọi file vừa sửa/thêm).
   - Triển khai công tắc mức hiệu ứng 3 mức (Đầy đủ / Nhẹ / Tắt) lưu cục bộ tại studyos_motion_mode_v1 (mặc định auto: PC = full, Mobile <=960px = light, prefers-reduced-motion = off; tuyệt đối không đưa vào state, .json hay Firestore).
   - Nâng cấp window.showToast(msg, opts) lên Toast 2.0 dùng #toast-stack (z-index 1000, tối đa 3 toast, phân màu info/success/warn/error, thanh đếm ngược, nút Hoàn tác 5 giây với onUndo); gắn Undo 5 giây cho đổi mức nhanh 1 chạm trên Cây Chuyên đề và xóa nhanh mục tiêu ngày/nhiệm vụ nhanh phù hợp.
   - Bổ sung chuyển tab .view.active mượt (180ms), modal pop-in tương thích StudyOSModalStack, Sliding Pill trên các thanh chuyển chế độ (#mastery-subview-switch, #cal-view-switch, #mh-group-mode-switch, .pomo-appmode-switch), Accordion mượt cho nhánh Cây Chuyên đề, micro-interactions (@media (hover: hover) and (pointer: fine)), Count-up cho KPI (#kpi-total-exams & % môn học) và Confetti pastel (chúc mừng khi lên Vững, xong 100% Bộ đề hoặc lập kỷ lục điểm mới).
3. Kiểm thử đầy đủ: chạy node --check cho motion.js, app.js, mastery.js; chạy HTTP server cục bộ kiểm tra thực tế trên Desktop 1280×800 và Mobile 360×800 (3 mức Mượt/Nhẹ/Tắt, reload giữ nguyên, studyos_motion_mode_v1 không lọt vào file xuất .json, Toast 2.0 + Undo 5s, Sliding Pill, Modal Stack z-index không lệch, Accordion mượt, 0 lỗi Console, 0 tràn ngang).
4. Cập nhật AGENTS.md (bổ sung motion.js, motion.css, studyos_motion_mode_v1) và đánh dấu [x] Phase 1 trong docs/plans/megaplan-studyos-ux-focus-motion.md.
5. Tự động git commit và git push origin main, rồi in nguyên văn Prompt mở phiên của Phase 2 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. **`window.StudyOSMotion` hoạt động ổn định, nhẹ và tôn trọng thiết bị**:
   - Đọc/lưu `studyos_motion_mode_v1` (`'auto' | 'full' | 'light' | 'off'`) trong `localStorage`, tuyệt đối tách rời khỏi `state`, file sao lưu `.json` và Firestore.
   - Trên sidebar (khu vực `.sidebar-footer`), người dùng đổi nhanh được mức hiệu ứng (`Tự động` / `Đầy đủ` / `Nhẹ` / `Tắt`) hoặc qua pill 3–4 mức gọn 1 dòng; `document.body.dataset.motion` phản ánh tức thì mức hiệu ứng đang chạy (`full` / `light` / `off`).
2. **Chuyển cảnh mượt toàn App không gây giật hay kẹt Modal**:
   - Chuyển tab mượt `180ms`; mở modal bất kỳ có hiệu ứng fade + scale êm mà vẫn giữ nguyên thứ tự xếp tầng động của `StudyOSModalStack` và click backdrop / `Esc`.
   - Khi `motion === 'off'` (hoặc `prefers-reduced-motion: reduce`): toàn bộ animation/transition tắt về `0ms`, mọi chức năng vẫn hoạt động bình thường.
3. **Toast 2.0 + Undo 5 giây**:
   - Mọi lệnh gọi cũ `showToast('...')` vẫn chạy 100% bình thường, hiển thị đẹp ở `#toast-stack` (góc dưới phải Desktop, neo gọn trên Mobile `360px`).
   - Khi truyền `{ type: 'success'|'warn'|'error'|'info', durationMs: 5000, undoLabel: 'Hoàn tác', onUndo: fn }`, toast có màu viền/icon tương ứng, thanh đếm ngược co mượt và nút `↺ Hoàn tác` khôi phục ngay thao tác vừa làm.
4. **Sliding Pill, Accordion, Count-up & Confetti pastel**:
   - Thanh chuyển `#mastery-subview-switch`, `#cal-view-switch`, `#mh-group-mode-switch`, `.pomo-appmode-switch` có viên thuốc nền trượt mượt mỗi lần chuyển.
   - Đóng/mở nhánh Cây Chuyên đề trượt mượt; nút mức độ/checkbox nảy nhẹ; KPI tổng đề & % hoàn thành môn chạy count-up mượt; đạt `Vững (3)`, hoàn thành `100%` Bộ đề hoặc phá kỷ lục điểm cá nhân bắn pháo giấy pastel vừa mắt (`pointer-events: none`).

---

## Đặc tả kỹ thuật chi tiết

### 1. `[NEW] motion.js`
- Bao trong IIFE `(function (root) { ... })(window);`, expose `window.StudyOSMotion`:
  - `MOTION_MODE_KEY = 'studyos_motion_mode_v1'`, hợp lệ `'auto' | 'full' | 'light' | 'off'`.
  - `resolveEffectiveMode(rawMode)`:
    - Nếu `rawMode` là `'full' | 'light' | 'off'` → trả về đúng giá trị đó.
    - Nếu `'auto'`: kiểm tra `window.matchMedia('(prefers-reduced-motion: reduce)')?.matches` → `'off'`; kiểm tra `window.innerWidth <= 960` → `'light'`; mặc định PC → `'full'`.
  - `applyMotionDataset()`: cập nhật `document.body.dataset.motion = resolveEffectiveMode(getMode())`; gắn listener `resize` (debounce `150ms`) & `matchMedia(...).addEventListener('change', ...)` để tự thích nghi khi đổi kích thước cửa sổ hoặc chế độ hệ điều hành.
  - `injectMotionSwitcher()`: chèn `.motion-mode-box` gọn gàng vào `.sidebar-footer` (ngay trước `.backup-actions` hoặc ngay sau nút demo), gồm label `Hiệu ứng` + 4 pill mini `Tự động · Mượt · Nhẹ · Tắt` vừa khít `264px` sidebar & mobile drawer.
  - **Toast 2.0 (`showToastV2(msg, opts)`)**:
    - Tạo `<div class="toast-stack" id="toast-stack" aria-live="polite"></div>` gắn vào `document.body` (`z-index: 1000`); giữ nguyên `#toast` cũ ở trạng thái `.hidden` để không vỡ selector nào.
    - Tham số `opts = {}`: `type` (`'info' | 'success' | 'warn' | 'error'`), `durationMs` (mặc định `2800`, nếu có `onUndo` mặc định `5000`), `undoLabel` (mặc định `'Hoàn tác'`), `onUndo` (callback).
    - Giới hạn tối đa `3` toast đồng thời trên màn hình (toast cũ nhất tự đóng nếu vượt `3`).
    - Dùng `escapeHtml` cho toàn bộ text; thanh tiến độ dùng CSS animation `toastCountdown` khớp `durationMs` (tạm dừng khi hover vào toast trên PC). Bấm nút `↺ Hoàn tác` chạy `onUndo()` đúng 1 lần (chống double-click) rồi đóng toast.
  - **Sliding Pills (`initSlidingPills(container, btnSelector)`)**:
    - Chèn `<span class="sliding-pill-thumb" aria-hidden="true"></span>` vào container có `position: relative`.
    - Đo `offsetLeft`, `offsetWidth`, `offsetTop`, `offsetHeight` của nút `.active` (bỏ qua nếu container đang ẩn `offsetWidth === 0`), cập nhật qua `transform: translate3d(x, y, 0)` và `width/height`.
    - Dùng `ResizeObserver` + `MutationObserver` (theo dõi đổi class `.active` trên nút con) để thanh trượt tự cập nhật cả khi JS đổi tab bằng code (`switchTab`, `openMasteryHistoryView`, `switchAppMode`).
  - **Count-up (`animateCountUp(el, targetVal, opts)`)**:
    - Lưu giá trị cuối trên `el.dataset.countupVal`; nếu giá trị không đổi hoặc `motion === 'off'` hoặc `prefers-reduced-motion` thì gán thẳng text cuối.
    - Chạy `requestAnimationFrame` trong `360ms` (hàm `easeOutCubic`), hỗ trợ `decimals`, `prefix`, `suffix`.
  - **Confetti pastel (`celebrate(opts)`)**:
    - Nếu `effectiveMode === 'off'`, chỉ rung/lấp lánh nhẹ hoặc bỏ qua canvas.
    - Dùng 1 `<canvas class="pomo-confetti-canvas">` (`z-index: 1100`, `pointer-events: none`), bảng màu pastel StudyOS (`#9f85f7`, `#8ab4f8`, `#fdd663`, `#81c995`, `#f28b82`), `full`: ~55 hạt, `light`: ~24 hạt, tự dọn canvas khi xong.

### 2. `[NEW] motion.css`
- Chuyển tab mượt:
  - `@keyframes viewFadeSlideIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }`
  - `body[data-motion="full"] .view.active, body[data-motion="light"] .view.active { animation: viewFadeSlideIn 0.18s cubic-bezier(0.22, 1, 0.36, 1); }`
- Modal pop-in mượt (tôn trọng `.hidden`):
  - `body:not([data-motion="off"]) .modal-backdrop:not(.hidden) { animation: modalBackdropFade 0.16s ease; }`
  - `body:not([data-motion="off"]) .modal-backdrop:not(.hidden) .modal-box { animation: modalBoxPopIn 0.2s cubic-bezier(0.16, 1, 0.3, 1); }`
  - Ở `body[data-motion="light"]`: tắt `backdrop-filter: blur(...)` trên `.modal-backdrop` nặng nếu cần giữ mượt GPU mobile.
- Toast 2.0 styles: `.toast-stack`, `.toast-item` (`.is-info`, `.is-success`, `.is-warn`, `.is-error`, `.is-leaving`), `.toast-undo-btn`, `.toast-progress`.
- Sliding Pill styles: `.has-sliding-pill`, `.sliding-pill-thumb` (nền gradient pastel dịu, nằm dưới text của nút `z-index: 0`, nút con `position: relative; z-index: 1`).
- Accordion mượt cho Cây Chuyên đề (`.mastery-children-anim` trượt mượt khi mới mở nhánh) + nút mức độ `.mastery-lvl-btn.is-just-picked` nảy nhẹ `scale(1 -> 1.08 -> 1)`.
- Hover Glow PC: bọc trong `@media (hover: hover) and (pointer: fine)` cho `.mastery-node-card`, `.mh-exam-card`, `.today-tl-item`, `.countdown-card`.
- Quy tắc `body[data-motion="off"] *, @media (prefers-reduced-motion: reduce) { ... }`: ép `animation-duration: 0.001ms !important; transition-duration: 0.001ms !important;`.

### 3. `[MODIFY] app.js`, `mastery.js`, `style.css`, `mastery.css`, `mobile.css`, `index.html`
- **`app.js`**:
  - Cập nhật `window.showToast(msg, opts)` để gọi `window.StudyOSMotion.toast(msg, opts)` nếu đã nạp (fallback về `#toast` cũ).
  - Trong `renderAnalytics()`: dùng `StudyOSMotion?.animateCountUp(document.getElementById('kpi-total-exams'), totalCount)` (khi số đổi).
  - Khi lưu đề (`#form-exam` submit) có điểm mới cao hơn mọi đề trước trong cùng **Bộ đề** (hoặc cùng **Môn học** nếu là đề ngoài sách) → phát cờ `{ isNewRecord: true }` trong `studyos:exam-saved` hoặc gọi `StudyOSMotion.celebrate()` + Toast thành tích!
  - Khi xóa 1 nhiệm vụ trên Lịch tuần bằng nút nhanh (nếu xóa trực tiếp không confirm hoặc sau confirm xóa task / xóa mục tiêu ngày nếu có nút `✕`): gắn helper Undo nhanh nơi hợp lý (lưu bản sao item, hoàn tác gọi `saveState()` + `renderCalendar()`).
- **`mastery.js`**:
  - Gắn `StudyOSMotion.initSlidingPills` cho `#mastery-subview-switch` và `#mh-group-mode-switch`; đồng thời trong `app.js` gắn cho `#cal-view-switch` và trong `pomodoro.js` (hoặc observer từ `motion.js`) gắn cho `.pomo-appmode-switch`.
  - Khi bấm nhanh đổi mức độ 1 chạm (`.mastery-lvl-btn` hoặc `[data-mn-quick-level]`) trên Cây Chuyên đề:
    - Lưu `prevLevel` & `prevStatus`; nếu đổi thành công, gọi `showToast(..., { type: newLevel === 3 ? 'success' : 'info', durationMs: 5000, undoLabel: 'Hoàn tác', onUndo: ... })`.
    - Nếu chuyển từ `< 3` lên `3` (Vững), kích hoạt `StudyOSMotion?.celebrate({ originEl: btnEl })`.
  - Nếu một Bộ đề vừa đạt `100%` số đề đã chấm xong sau khi lưu đề, kích hoạt `StudyOSMotion?.celebrate()`.
  - Số `%` tổng quan ở `#mastery-summary-card`: gọi `StudyOSMotion?.animateCountUp(...)`.
  - Khi mở nhánh con trong Cây Chuyên đề (vừa thêm vào `expandedNodeIds`), gắn class đánh dấu nhánh vừa mở để chạy animation mở rộng đúng 1 lần, không chớp lại ở lần render khác.
- **`index.html`**:
  - Gắn `<link rel="stylesheet" href="motion.css?v=1" />` (trước `mobile.css`), `<script src="motion.js?v=1"></script>` ngay sau `app.js`, và tăng `?v=...` cho mọi CSS/JS đã sửa (`app.js`, `mastery.js`, `style.css`, `mastery.css`, `mobile.css`).

---

## Kế hoạch kiểm thử (Verification)

1. **Kiểm tra tĩnh**:
   ```bash
   node --check motion.js && node --check app.js && node --check mastery.js
   ```
   - Kiểm tra `index.html` đã nạp `motion.css?v=1`, `motion.js?v=1` và tăng `?v=...` cho mọi file đã sửa.
   - Kiểm tra không có tham chiếu `studyos_motion_mode_v1` lọt vào `exportJson` hay `sync.js`.
2. **Kiểm thử trình duyệt thực tế (`python3 -m http.server`) trên Desktop `1280×800` & Mobile `360×800`**:
   - Mở sidebar (PC & Mobile drawer): bấm chuyển 4 mức hiệu ứng (`Tự động / Mượt / Nhẹ / Tắt`), xác nhận `document.body.dataset.motion` đổi đúng, reload F5 vẫn giữ lựa chọn; xuất `.json` kiểm tra file JSON không chứa `studyos_motion_mode_v1`.
   - Chuyển qua lại các tab (`Hôm nay`, `Lịch tuần`, `Chuyên đề & Luyện đề`, `Focus & Thi thử`, `Biểu đồ phong độ`, `Chi tiêu`): kiểm tra chuyển cảnh mượt, Sliding Pill trượt đúng khớp vị trí nút active.
   - Mở chồng modal (`#modal-exam` → `+ Quản lý loại đề` → `#modal-confirm`): kiểm tra animation pop-in + `StudyOSModalStack` xếp lớp `z-index` chuẩn + `Esc` đóng đúng 1 lớp.
   - Đổi mức độ 1 chạm 1 chuyên đề từ `2` lên `3` (Vững): thấy pháo giấy pastel + Toast 2.0 màu xanh có thanh đếm ngược 5 giây + bấm `↺ Hoàn tác` khôi phục về mức `2` tức thì.
   - Kiểm tra **0 lỗi Console** và **0 thanh cuộn ngang** (`scrollWidth <= innerWidth`) trên cả Desktop `1280×800` lẫn Mobile `360×800`.

---

## Quy trình hoàn tất Phase 1
1. Đảm bảo sạch file tạm (`git status`).
2. Cập nhật [`AGENTS.md`](../../AGENTS.md) (`## Stack & Kiến trúc`, `## Bản đồ mã nguồn`, và đánh dấu `- [x]` cho **Phase 1** trong [`docs/plans/megaplan-studyos-ux-focus-motion.md`](./megaplan-studyos-ux-focus-motion.md)).
3. Tự động `git add`, `git commit` với thông điệp rõ nghĩa và `git push origin main`.
4. In lại nguyên văn khung **Prompt mở phiên của Phase 2** (copy từ [`exp-phase-2-mastery-heatmap-bulk.md`](./exp-phase-2-mastery-heatmap-bulk.md)) ở cuối câu trả lời.
