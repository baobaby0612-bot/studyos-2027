# Phase 5: Focus Studio Sensory — Âm thanh nền Offline, Cửa sổ nổi PiP Hybrid, Phím tắt, Fullscreen & Kiểu đồng hồ / Nền động

- **Phạm vi**: Tạo module IIFE [`focus-extras.js`](../../focus-extras.js) kết nối qua `StudyOSFocusBridge` & nâng cấp [`music.js`](../../music.js) / [`pomodoro.js`](../../pomodoro.js): (1) **Bộ trộn Âm thanh môi trường Offline** 5 kênh Web Audio API gộp thành Tab 2 (`🌧 Âm thanh nền`) ngay trong popover của nút `Music` (chạy song song với YouTube); (2) **Cửa sổ nổi PiP Hybrid** kích hoạt thật nút Picture-in-Picture trên dock (Document PiP trên PC + Mini-Timer nổi `#studyos-mini-timer-bar` khi chuyển tab hoặc dùng Mobile); (3) **Phím tắt (`Space / R / Z / F / M / ?`) & Fullscreen** an toàn khi đang gõ text/mở modal; (4) **3 kiểu đồng hồ (`Ring / Flip / Minimal`)**, Breathing Glow + cảnh báo đỏ dịu `<5p` Thi thật, cross-fade quote, và **4 nền động siêu nhẹ** tự dừng `requestAnimationFrame` khi ẩn tab hoặc rời Focus.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành **Phase 4**.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 5 của lộ trình Nâng cấp Chuyên đề (Heatmap · Bulk · Mục tiêu), Focus Studio & Animation Dark Pastel theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-studyos-ux-focus-motion.md và docs/plans/exp-phase-5-focus-audio-pip-themes.md.
2. Triển khai trọn vẹn Phase 5:
   - Tạo focus-extras.js (expose window.StudyOSFocusExtras) và nạp vào index.html ngay sau pomodoro.js, trước music.js (tăng ?v=... cho mọi file sửa/thêm).
   - Bộ trộn Âm thanh môi trường Offline (Web Audio API lazy init khi bật kênh): 5 kênh (rain, brown, white, wind, tick), chỉnh âm lượng riêng, nút tự tắt khi hết phiên (fade-out 0.6s), lưu vào state.pomodoro.settings.ambientSound (không tự phát khi mới mở trang); tích hợp vào music.js để nút Music mở popover 2 tab (▶ YouTube | 🌧 Âm thanh nền) dùng Sliding Pill và chạy song song.
   - Kích hoạt nút PiP thật (#btn-pomo-pip thay placeholder cũ) theo mô hình Hybrid: Document Picture-in-Picture (320×176) trên Chrome/Edge hỗ trợ + Thanh Mini-Timer nổi trong app (#studyos-mini-timer-bar, z-index: 440 dưới StudyOSModalStack) tự hiện khi timer đang chạy mà chuyển tab khác hoặc fallback trên Mobile/Firefox/Safari, có nút Play/Pause, +5p, Về Focus, Ẩn.
   - Phím tắt an toàn (Space/R/Z/F/M/?, bỏ qua khi ngoài #view-pomodoro, đang focus input/textarea/select, giữ Ctrl/Alt/Meta hoặc có modal đang mở) + nút Fullscreen & ? gợi ý phím tắt ở góc trên phải Focus.
   - Mở rộng Aesthetics Drawer (pomodoro.js) cho chọn 3 kiểu đồng hồ (Ring / Flip / Minimal) và 4 nền động (Mặc định / Aurora / Sao đêm / Mưa nhẹ); thêm Breathing Glow khi Ring chạy + nhịp đỏ dịu khi Thi thật <5p, cross-fade câu quote, và tự dừng canvas rAF khi rời tab Focus, ẩn tab trình duyệt hoặc motionMode === 'off'.
3. Kiểm thử đầy đủ: chạy node --check focus-extras.js pomodoro.js music.js; chạy HTTP server cục bộ trên Desktop 1280×800 và Mobile 360×800 (bật tắt 5 kênh Ambient + chạy chung YouTube + hết phiên tự tắt, bấm PiP & chuyển tab kiểm tra Mini-bar z-index < 500 dưới modal, test phím tắt Space/R/Z/F/M/? cả lúc đang gõ #pomo-exam-name để xác nhận không cướp phím, đổi 3 kiểu đồng hồ & 4 nền động kiểm tra dừng canvas khi rời tab, 0 lỗi Console, 0 tràn ngang).
4. Cập nhật AGENTS.md (bổ sung focus-extras.js vào Bản đồ mã nguồn) và đánh dấu [x] Phase 5 trong docs/plans/megaplan-studyos-ux-focus-motion.md.
5. Tự động git commit và git push origin main, rồi in nguyên văn Prompt mở phiên của Phase 6 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. **Bộ trộn Âm thanh môi trường Offline gộp 2 tab trong `Music`**:
   - Bấm nút **`Music`** mở popover có 2 tab rõ ràng (`▶ YouTube` | `🌧 Âm thanh nền`) dùng Sliding Pill; người dùng có thể vừa nghe nhạc Lo-fi YouTube vừa trộn thêm `25%` tiếng Mưa nhẹ hoặc Brown Noise.
   - Hoàn toàn **100% offline** (tạo âm bằng Web Audio API buffer + filter + LFO êm tai, không chói), **không tự phát khi F5 mở trang**, và tự fade-out khi hết phiên Focus nếu bật tùy chọn `Tự tắt khi hết phiên`.
2. **Picture-in-Picture Hybrid (Desktop & Mobile đều dùng được)**:
   - Không còn thông báo *"Tính năng đang phát triển"* trên nút PiP.
   - Trên trình duyệt hỗ trợ `window.documentPictureInPicture`, bật được cửa sổ đồng hồ nổi ngoài trình duyệt; khi chuyển sang tab khác trong StudyOS hoặc dùng trên Mobile/trình duyệt chưa hỗ trợ Document PiP, `#studyos-mini-timer-bar` (`z-index: 440`) hiện gọn, tương tác được ngay (`▶/⏸`, `+5p`, `↗ Focus`) và không bao giờ đè lên Modal (`z-index >= 500`).
3. **Phím tắt chuẩn xác & Không cướp phím gõ tiếng Việt**:
   - `Space`, `R`, `Z`, `F`, `M`, `?` hoạt động tức thì khi đứng ở màn hình Focus, nhưng tuyệt đối im lặng nếu con trỏ đang nằm trong ô tìm kiếm, ô tên đề thi, ô ghi chú 1 dòng hay đang mở bất kỳ modal nào.
4. **3 Kiểu đồng hồ, Breathing Glow & Nền động tiết kiệm pin**:
   - Đổi tức thì giữa **Vòng tròn** (có Breathing Glow khi chạy và cảnh báo `<5p` ở Thi thật), **Flip Clock** (thẻ lật Dark Pastel), và **Minimal** (số lớn + thanh sáng mảnh).
   - 4 nền động (*Mặc định / Aurora / Sao đêm / Mưa nhẹ*) tự động dừng ngay khi có hình nền/video cá nhân, khi chuyển sang tab khác, khi ẩn cửa sổ trình duyệt, hoặc khi `motionMode === 'off'`.

---

## Đặc tả kỹ thuật chi tiết

### 1. `[NEW] focus-extras.js`
Bao trong IIFE, expose `window.StudyOSFocusExtras`:
1. **Engine Âm thanh môi trường Web Audio (`AmbientMixer`)**:
   - Khởi tạo `AudioContext` lazy khi có ít nhất 1 kênh chuyển từ `0` lên `> 0`.
   - Bộ tổng hợp âm dịu tai:
     - `rain`: buffer Pink noise dài 3s (Paul Kellet algorithm) lặp vòng qua `BiquadFilter(bandpass, 1100Hz, Q=0.45)` + một lớp thấp `lowpass 400Hz` giúp tiếng mưa trầm ấm không rít.
     - `brown`: buffer Brown noise tích phân mượt + `lowpass 280Hz`.
     - `white`: buffer White noise + `bandpass 1200Hz` giữ âm mềm thư giãn.
     - `wind`: buffer Pink noise + `lowpass` điều biến chậm bởi `OscillatorNode(0.08Hz)` tạo nhịp gió thổi thoảng.
     - `tick`: tạo 1 `setInterval(1000ms)` khi `tickGain > 0` phát xung rất ngắn (`5ms` noise burst qua `bandpass 1800Hz`) nhẹ như đồng hồ cơ phòng thi.
   - Hàm `setChannelVolume(key, 0..100)`, `toggleMuteAll()`, `stopAll(fadeMs = 600)`, `renderAmbientTabHtml(containerEl)`.
   - Lắng nghe `studyos:focus-session-end`: nếu `state.pomodoro.settings.ambientSound.autoStopOnEnd`, gọi `stopAll(600)`.
   - Cập nhật chấm sáng xanh/tím trên `#btn-pomo-music` khi có bất kỳ kênh nào `> 0` đang phát thực tế.
2. **Cửa sổ nổi PiP Hybrid (`PiPController`)**:
   - `openDocumentPiP()`: kiểm tra `'documentPictureInPicture' in window`. Tạo PiP window `width: 320, height: 176`, bơm CSS inline Dark Pastel tối giản + đồng hồ `#pip-clock`, thanh progress `#pip-bar`, label `#pip-label`, nút `▶/⏸`, `+5p`, `↗ App`. Đồng bộ qua `StudyOSFocusBridge.subscribe(...)`, tự dọn khi PiP `pagehide`.
   - `MiniTimerBar (#studyos-mini-timer-bar)`: gắn 1 lần vào `document.body`, `z-index: 440`.
     - Tự hiện khi: `(snap.running || manualMiniPinned) && activeTab !== 'pomodoro'`, hoặc khi người dùng bấm `#btn-pomo-pip` trên thiết bị không hỗ trợ Document PiP (hoặc đang đóng Document PiP để giữ mini bar).
     - Nút `✕ Ẩn` chỉ ẩn tới khi hết phiên hoặc bấm bật lại. Trên PC cho kéo thả di chuyển góc trái/phải nhẹ; trên Mobile `360px` giữ pill ngang gọn dưới cùng hoặc trên cùng không che nút header.
3. **Phím tắt nhanh & Fullscreen**:
   - Gắn trên `document.addEventListener('keydown', ...)`:
     - Điều kiện thoát sớm: `!document.getElementById('view-pomodoro')?.classList.contains('active')`, `e.ctrlKey || e.metaKey || e.altKey`, `StudyOSModalStack?.getTopModal?.()`, hoặc target là `input, textarea, select, [contenteditable]`.
     - `Space`: `e.preventDefault(); bridge.toggleTimer()` (chỉ khi không focus vào `<button>` khác ngoài body/stage).
     - `KeyR`: `bridge.resetTimer()`.
     - `KeyZ`: `bridge.toggleZen()`.
     - `KeyF`: toggle `document.fullscreenElement` trên `#view-pomodoro` (fallback Toast nhẹ nếu trình duyệt mobile chặn API fullscreen).
     - `KeyM`: toggle Mute nhanh cho cả Ambient lẫn YouTube (`StudyMusic?.toggleMute?.()`).
     - `?` (`Shift + /`): mở/đóng popup nhỏ `.pomo-shortcuts-card` liệt kê 6 phím tắt.
4. **Kiểu đồng hồ (`ClockRenderer`) & Nền động (`AmbientCanvasBg`)**:
   - Lắng nghe `studyos:focus-tick` và thay đổi settings:
     - Đổi attribute `data-clock-style="ring|flip|minimal"` trên `.pomo-ring-box` (hoặc wrapper đồng hồ) + thêm `#pomo-clock-alt` cho chế độ `flip` (từng cụm thẻ 2 chữ số lật CSS khi chữ số thay đổi) & `minimal` (typography `92px` + thanh progress glow).
     - Gắn class `.is-running` và `.is-exam-urgent` (`appMode === 'exam' && running && remainingSec > 0 && remainingSec <= 300`).
   - Nền động trong `#pomo-bg-layer`:
     - Nếu người dùng đã có wallpaper tùy chỉnh (IndexedDB), giữ nguyên wallpaper tùy chỉnh; chỉ hiển thị lớp nền động (`default | aurora | stars | rain`) khi chưa dùng ảnh/video tùy chỉnh.
     - `aurora`: 2 mảng radial/conic gradient CSS trôi chậm (tự dừng ở `data-motion="off"`).
     - `stars` / `rain`: 1 `<canvas class="pomo-ambient-canvas">`, dùng `requestAnimationFrame` nhưng **bắt buộc dừng loop** ngay khi: `!viewPomodoro.classList.contains('active')`, `document.hidden === true`, `document.body.dataset.motion === 'off'`, hoặc chuyển sang theme không dùng canvas.

### 2. `[MODIFY] music.js` & `pomodoro.js`
- **`music.js`**:
  - Expose thêm helper nhỏ kiểm tra trạng thái phát/mute (`isAudioPlaying()`, `toggleMute()`) để nút `Music` hiển thị chấm trạng thái gộp (YouTube hoặc Ambient đang chạy) và phím `M` mute nhanh.
  - Trong popover `.pomo-music-popover`: bổ sung thanh 2 tab trên đỉnh popover (`▶ YouTube` | `🌧 Âm thanh nền`) dùng `StudyOSMotion?.initSlidingPills`, chuyển tab giữ nguyên playback của cả 2 nguồn; tab `🌧 Âm thanh nền` ủy quyền render cho `window.StudyOSFocusExtras.renderAmbientTabHtml(...)`.
- **`pomodoro.js`**:
  - Thay nút `data-placeholder-btn="Picture-in-Picture"` bằng `#btn-pomo-pip` (title `"Cửa sổ nổi / Mini-Timer"`), bỏ listener placeholder cũ nếu không còn nút nào dùng.
  - Thêm cụm 2 nút nhỏ ở góc trên phải `#view-pomodoro` (`.pomo-topright-tools`, tự mờ trong Zen Mode): nút `?` (Phím tắt) và nút `⛶` (Fullscreen).
  - Mở rộng `openAestheticsDrawer()` thêm 2 bộ chọn pill đẹp:
    - **Kiểu đồng hồ**: `⭕ Vòng tròn` · `🕒 Flip Clock` · `✨ Tối giản`
    - **Nền động Focus** (khi không dùng ảnh/video): `Tối mặc định` · `Aurora` · `Sao đêm` · `Mưa nhẹ`
  - Thêm cross-fade mượt `220ms` khi click đổi câu `#pomo-quote-text`.

### 3. `[MODIFY] pomodoro.css`, `mobile.css`, `index.html`
- Style `.pomo-flip-wrap`, `.pomo-flip-card.is-flipping`, `.pomo-minimal-clock`, `.pomo-ring-progress.is-running` (Breathing Glow), `.pomo-ring-box.is-exam-urgent`, `#studyos-mini-timer-bar`, `.pomo-ambient-aurora`, `.pomo-ambient-controls`, `.pomo-music-tabs`, `.pomo-shortcuts-card`.
- Kiểm tra trên `mobile.css` (`<= 960px` & `360px`): Flip Clock, Minimal Clock, Mini-Timer Bar và Music 2-tab popover vừa khít `360px` không tràn ngang.

---

## Kế hoạch kiểm thử (Verification)

1. **Kiểm tra tĩnh**:
   ```bash
   node --check focus-extras.js && node --check pomodoro.js && node --check music.js
   ```
   - Kiểm tra `index.html` đã gắn `focus-extras.js` đúng thứ tự (sau `pomodoro.js`, trước `music.js`) và tăng `?v=...`.
2. **Kiểm thử trình duyệt thực tế (`python3 -m http.server`) trên Desktop `1280×800` & Mobile `360×800`**:
   - Bấm nút `Music` → thử chuyển 2 tab `YouTube | Âm thanh nền`; kéo thanh âm lượng cả 5 kênh (`Mưa nhẹ`, `Brown`, `White`, `Gió`, `Tích tắc`) xác nhận không lỗi AudioContext, dot báo phát sáng, reload F5 không tự phát âm thanh ồn ào.
   - Chạy timer Focus → chuyển sang tab `Hôm nay` / `Chuyên đề` → kiểm tra `#studyos-mini-timer-bar` xuất hiện chuẩn, bấm `+5p` và `⏸/▶` hoạt động, mở 1 modal bất kỳ xác nhận modal nổi đè trên Mini-bar (`500 > 440`); thử bấm nút PiP trên dock.
   - Đứng ở `#view-pomodoro`: bấm `Space`, `Z`, `R`, `M`, `?` → hoạt động chuẩn; click vào ô `#pomo-exam-name` và gõ `"Space R Z F M"` → xác nhận phím tắt không kích hoạt nhầm.
   - Mở `Aesthetics Drawer`: thử cả 3 kiểu đồng hồ (`Ring`, `Flip`, `Minimal`) và 4 nền động (`Mặc định`, `Aurora`, `Sao đêm`, `Mưa nhẹ`); thử bật `Thi thật` với thời gian `< 5p` để thấy nhịp đỏ dịu; chuyển sang tab khác xác nhận canvas nền động tự tạm dừng.
   - Đảm bảo **0 lỗi Console** và **0 tràn ngang** (`scrollWidth <= innerWidth`) trên `360×800`.

---

## Quy trình hoàn tất Phase 5
1. Đảm bảo sạch file tạm (`git status`).
2. Cập nhật [`AGENTS.md`](../../AGENTS.md) (`## Bản đồ mã nguồn`, `## Stack & Kiến trúc` thêm `focus-extras.js`) và đánh dấu `- [x]` cho **Phase 5** trong [`docs/plans/megaplan-studyos-ux-focus-motion.md`](./megaplan-studyos-ux-focus-motion.md).
3. Tự động `git add`, `git commit` với thông điệp rõ nghĩa và `git push origin main`.
4. In lại nguyên văn khung **Prompt mở phiên của Phase 6** (copy từ [`exp-phase-6-full-qa-bugfix.md`](./exp-phase-6-full-qa-bugfix.md)) ở cuối câu trả lời.
