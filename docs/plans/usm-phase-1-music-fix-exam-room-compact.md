# Phase 1: Sửa lỗi nút điều khiển Nhạc (`Shuffle` / `Loop`) & Gọn hóa Phòng Thi thật vừa 1 màn hình

- **Phạm vi**: Sửa triệt để lỗi các nút điều khiển `Shuffle` (ngẫu nhiên), `Loop` (lặp tất cả / lặp 1 bài / tắt) trong `music.js` không ăn ngay lần bấm đầu tiên; đồng thời gọn hóa giao diện chuẩn bị **Thi thật** trong `pomodoro.js` / `pomodoro.css` (bỏ form Họ và tên / Số báo danh / Phòng / Lớp, đặt `keepFocusDuringExam: true` làm mặc định và ẩn thanh pill `#pomo-parallel-pill` ở giữa màn hình để vừa khít 1 màn hình không cần cuộn).
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Không (Phase khởi đầu của lộ trình `megaplan-ux-settings-music-tree-bundle-ai.md`).

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. **Nút điều khiển Nhạc ăn ngay từ lần bấm đầu tiên (`music.js`)**:
   - Xác định và xử lý triệt để 3 nguyên nhân gốc:
     1. **Re-render phá DOM lúc click**: `renderPanel()` ghi đè toàn bộ `ytPane.innerHTML` (kể cả `.music-bar`) mỗi khi `onPlayerState()` hoặc `fetchTrackTitles()` hoàn thành (`renderSoon` 500ms) — làm mất click/trạng thái nút giữa `mousedown` và `click`. Tách cấu trúc DOM thanh điều khiển (`.music-bar`, `.music-seek`, `.music-vol`, `.music-now`) cố định khi popover đang mở, **chỉ cập nhật tại chỗ (in-place)** trạng thái active/icon nút & `.music-lib`.
     2. **Timing YouTube IFrame API**: Khi mới mở web, `player` chưa sẵn sàng hoặc đang ở trạng thái `UNSTARTED`/`CUED` khiến `player.setShuffle()` / `player.setLoop()` bị YouTube bỏ qua. Lưu cờ `pendingPlayerModeSync` và luôn gọi lại `syncPlayerModes()` (áp `setShuffle` + `setLoop`) tại các mốc `onReady`, `CUED`, `PLAYING` và ngay khi bấm nút.
     3. **Xử lý chắc chắn `loop === 'one'` trên playlist**: Khi `m.loop === 'one'`, tắt `player.setLoop(false)` phía playlist để không xung đột và ở `onEnded()` phát lại đúng video hiện tại (ưu tiên `seekTo(0, true); playVideo();`, fallback `playVideoAt(activePlaylistIndex)`), tuyệt đối không nhảy sang bài kế.
   - Bổ sung cập nhật tức thì class `.on`, icon `IC.loop` / `IC.loopOne` và `title`/`aria-label` rõ ràng (`Lặp tất cả`, `Lặp 1 bài`, `Tắt lặp`, `Ngẫu nhiên: Bật/Tắt`) ngay trên nút được bấm, **không** cần chờ `onPlayerState` từ YouTube.
2. **Màn hình chuẩn bị Thi thật gọn vừa khít 1 màn hình (`pomodoro.js`, `pomodoro.css`, `index.html`)**:
   - Bỏ hoàn toàn form `Họ và tên`, `Số báo danh`, `Phòng / Lớp`, checkbox `Nhớ Họ tên & Phòng cho lần thi sau`, và nút/chip sửa phiếu thí sinh ở cả 3 phase `staging`, `reading`, `active`. Chỉ giữ bộ chọn thời gian `Đọc đề: 3p | 5p | 10p`, nút `📖 Đọc đề & điền SBD (Xp)` và `▶ Vào làm bài ngay`.
   - Thêm cài đặt **`state.pomodoro.settings.keepFocusDuringExam`** (mặc định **`true`**):
     - Khi `true` (mặc định): chuyển sang Thi thật luôn giữ song song phiên `Focus` hoặc `Flow ∞` đang chạy vào `bgNormalSession` và tự khôi phục chạy tiếp khi quay lại Học bình thường.
     - Khi `false`: chuyển sang Thi thật sẽ hỏi xác nhận lưu/dừng phiên Focus/Flow đang chạy trước khi vào Thi thật (không tạo `bgNormalSession`).
   - **Ẩn hẳn thanh pill `#pomo-parallel-pill` ở giữa màn hình** trong chế độ Thi thật (giải phóng chiều cao để màn hình chuẩn bị Thi thật vừa trọn khung `1280×800` & Mobile `360×800` không bị cắt/cuộn). Thay bằng **1 nút/chấm nhỏ gọn ở góc trên** (cạnh thanh chuyển `Học bình thường | Thi thật` hoặc thanh top bar Focus) hiển thị tooltip/chữ ngắn gọn khi có `bgNormalSession`, nhấn vào để quay lại chạy tiếp Focus ngay.
   - Bổ sung công tắc `Giữ Focus song song khi Thi thật` vào drawer `Cài đặt Focus` (Phase 3 sẽ đồng bộ công tắc này vào Modal Cài đặt trung tâm `#modal-settings-hub`).

---

## Đặc tả kỹ thuật chi tiết

### 1. `[MODIFY] music.js`
- Tách `ensurePanelSkeleton()` và `updateControlsInPlace()`:
  - Khi `openPanel()` tạo `#music-tab-youtube`, chỉ dựng khung HTML (`.music-add`, `.music-msg`, `.music-now`, `.music-bar`, `.music-seek`, `.music-vol`, `.music-lib`) **1 lần duy nhất** và bind listener 1 lần cho `#music-shuffle`, `#music-prev`, `#music-play`, `#music-next`, `#music-loop`, `#music-seek`, `#music-mute`, `#music-volume`, `#music-add-btn`.
  - Khi `renderPanel()` chạy (từ `onPlayerState`, `fetchTrackTitles`, `savePlaybackProgress`, ...), **chỉ cập nhật text/class/icon/attribute tại chỗ** cho `.music-now`, `#music-play`, `#music-shuffle`, `#music-loop`, `#music-mute`, `#music-msg` và chỉ thay `innerHTML` bên trong `.music-lib` khi chữ ký dữ liệu thư viện thay đổi (`lastLibRenderSig`).
- Thêm helper `syncPlayerModes()`:
  ```js
  function syncPlayerModes() {
    const m = music();
    const it = currentItem();
    if (!m || !it || it.type !== 'playlist' || !player) return false;
    try {
      if (typeof player.setShuffle === 'function') player.setShuffle(Boolean(m.shuffle));
      if (typeof player.setLoop === 'function') player.setLoop(m.loop === 'all');
      return true;
    } catch (e) {
      return false;
    }
  }
  ```
- Gọi `syncPlayerModes()` trong `cueSavedTrack()`, `playItem()`, `onPlayerState()` (tại `YT.PlayerState.CUED` và `YT.PlayerState.PLAYING`, kèm `setTimeout(syncPlayerModes, 150)` cho trường hợp YouTube API nhận lệnh chậm ngay sau khi load playlist).
- Đảm bảo ở `#music-shuffle.onclick` và `#music-loop.onclick`:
  - Đổi state ngay, gọi `updateControlsInPlace()` tức thì, gọi `persist()`, gọi `syncPlayerModes()` (và bật cờ `needsModeResync = true` nếu `player` chưa ready hoặc chưa `PLAYING`/`CUED`).
  - Riêng `onEnded()` khi `m.loop === 'one'`: gọi `player.seekTo(0, true); player.playVideo();` cho cả video lẻ lẫn playlist (lưu ý guard chống nhảy sang bài kế nếu YouTube đã kịp đổi `video_id`).
- Ở `bindPanel()` cho `#music-prev` / `#music-next` khi đang `m.loop === 'one'`: vẫn cho phép chuyển bài thủ công bình thường (không khóa nút).
- Bảo toàn 100% tương thích với `window.StudyMusic` API và tab `Âm thanh nền` (`focus-extras.js`).

### 2. `[MODIFY] pomodoro.js`, `pomodoro.css`, `index.html`
- Trong `ensurePomoState()` / `DEFAULT_POMO_SETTINGS`: thêm `keepFocusDuringExam: true` (normalize `raw !== false` để mọi user cũ mặc định `true`).
- Trong `canCarryNormalSessionToExam()` / `switchAppMode('exam')`:
  - Nếu `p.settings.keepFocusDuringExam === false` thì trả về `false` (hỏi xác nhận lưu & dừng phiên đang chạy, không giữ `bgNormalSession`).
  - Nếu `true` (mặc định): giữ nguyên logic `stashNormalSessionForExam()` hiện có (không cộng đúp `dailyLogs`, trừ `examOverlapSeconds`).
- Trong `renderExamPrepHost()` (`pomodoro.js`):
  - Gỡ bỏ `formHtml` (`#pomo-cand-fullname`, `#pomo-cand-sbd`, `#pomo-cand-room`, `#pomo-cand-remember`), bỏ nhánh `editOpen` & `#btn-pomo-cand-edit`.
  - Làm gọn thẻ `.pomo-exam-prep-card.is-staging` chỉ gồm hàng tiêu đề `🏛 Phòng thi sẵn sàng` + chọn `Đọc đề: 3p | 5p | 10p` + 2 nút hành động `📖 Đọc đề & điền SBD (Xp)` và `▶ Vào làm bài ngay`.
  - Làm gọn `.pomo-exam-prep-card.is-reading` chỉ gồm trạng thái đọc đề + nút `⏸ Tạm dừng / ▶ Tiếp tục` & `⏭ Xong đọc đề · Làm bài ngay`.
  - Ở `examPhase === 'active'`: ẩn hẳn `#pomo-exam-prep-host` (không chiếm chiều cao).
  - Giữ lại đọc/ghi an toàn (không crash nếu state cũ còn `candidateProfile`), không xóa key cũ của người dùng.
- Trong HTML khung Focus (`pomodoro.js`):
  - Gỡ hoặc ẩn hẳn `#pomo-parallel-pill` khỏi luồng dọc giữa Ring và thẻ chuẩn bị thi.
  - Thêm nút/chấm siêu gọn `#btn-pomo-parallel-corner` ở thanh góc trên phải/cạnh switch `Học bình thường | Thi thật` (chỉ hiện khi `isExam && getLiveBgNormalSession()`, có chấm màu theo trạng thái + giờ ngắn gọn `3:54:40` + `title` chi tiết, bấm vào quay lại & chạy tiếp Focus/Flow).
- Trong `pomodoro.css`:
  - Tinh chỉnh khoảng cách dọc (`.pomo-center`, `.pomo-ring-wrap`, `.pomo-exam-prep-card`) để ở `1280×800` (và `1280×720`) toàn bộ cụm `Học bình thường | Thi thật` + presets + Ring `02:00:00` + thẻ `Phòng thi sẵn sàng` nằm trọn trong **1 màn hình không cần cuộn**.
  - Đảm bảo Responsive Mobile `360×800` không tràn ngang và nút góc `#btn-pomo-parallel-corner` không đè chữ.
- Trong `openSettingsDrawer()` (`pomodoro.js`): thêm toggle `Giữ Focus song song khi Thi thật` (`#pomo-set-keep-focus`).
- Tăng `?v=N` trong `index.html` cho `music.js`, `pomodoro.js`, `pomodoro.css`.

---

## Kế hoạch kiểm thử (Verification)

1. **Cú pháp & Unit test**:
   ```bash
   node --check music.js && node --check pomodoro.js
   node scripts/test-focus-logic.mjs
   ```
   (Cập nhật/bổ sung test case cho `keepFocusDuringExam: true/false` nếu phù hợp trong `scripts/test-focus-logic.mjs`.)
2. **Kiểm thử trình duyệt thực tế (`python3 -m http.server`) ở Desktop `1280×800` & Mobile `360×800`**:
   - **Nhạc**: Mở popover Music ngay sau khi load trang, thêm/chọn playlist & video, bấm `Shuffle` và `Loop` **đúng 1 lần** (kể cả khi `fetchTrackTitles` đang tải song song) → xác nhận icon + class `.on` + tooltip đổi ngay lập tức, không bị reset ngược lại sau 500ms; kiểm tra nút `Loop` chuyển vòng `Lặp tất cả` → `Lặp 1 bài` → `Tắt lặp` → `Lặp tất cả`.
   - **Thi thật (từ Focus đang chạy)**: Chạy dở `Focus 60:00` → bấm `Thi thật`:
     - Không thấy form `Họ và tên / Số báo danh / Phòng / Lớp`.
     - Không thấy thanh pill `#pomo-parallel-pill` ở giữa màn hình.
     - Thấy nút/chấm nhỏ gọn trên góc giữ Focus song song.
     - Toàn bộ giao diện chuẩn bị Thi thật (`Học/Thi`, môn thi, Ring `02:00:00`, thẻ `Phòng thi sẵn sàng`) nằm vừa khít trong viewport `1280×800` (không phải cuộn dọc để bấm `Vào làm bài ngay`).
   - Quay lại `Học bình thường` → xác nhận Focus được khôi phục và chạy tiếp bình thường.
   - Đổi `Giữ Focus song song khi Thi thật` sang `Tắt` trong Cài đặt Focus → chuyển sang Thi thật → xác nhận hiện hộp thoại hỏi xác nhận thay vì giữ ngầm.
   - **0 lỗi Console**, **0 404**, **0 tràn ngang** trên Mobile `360×800`.

---

## Quy trình hoàn tất Phase 1
1. Kiểm tra `git status` sạch file tạm.
2. Cập nhật `AGENTS.md` (ghi nhận fix `music.js`, `keepFocusDuringExam` & gọn hóa Phòng Thi thật).
3. Đánh dấu `[x]` Phase 1 trong `docs/plans/megaplan-ux-settings-music-tree-bundle-ai.md`.
4. Tự động `git commit` và `git push origin main`.
5. In nguyên văn **Prompt mở phiên mới của Phase 2** ở cuối câu trả lời.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 1 của lộ trình "Sửa nút Nhạc, Cây chọn Mục tiêu, Gọn Thi thật, Cài đặt Trung tâm & PDF Bộ đề + AI Tự động trích" theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-ux-settings-music-tree-bundle-ai.md và docs/plans/usm-phase-1-music-fix-exam-room-compact.md.
2. Thực hiện trọn vẹn Phase 1:
   - Sửa triệt để lỗi nút Shuffle / Loop / Loop 1 không ăn lần đầu trong music.js (tách DOM thanh điều khiển khỏi .music-lib, cập nhật tại chỗ in-place, đồng bộ lại setShuffle/setLoop tại onReady/CUED/PLAYING, xử lý chắc chắn loop === 'one').
   - Gọn hóa Phòng Thi thật trong pomodoro.js & pomodoro.css: bỏ form Họ và tên / Số báo danh / Phòng / Lớp, thêm state.pomodoro.settings.keepFocusDuringExam (mặc định true, có công tắc trong Cài đặt Focus), ẩn hẳn thanh pill #pomo-parallel-pill ở giữa màn hình thay bằng nút/chấm nhỏ ở góc để vừa khít 1 màn hình 1280×800.
   - Tăng ?v=N trong index.html cho mọi file CSS/JS đã sửa.
3. Chạy node --check, node scripts/test-focus-logic.mjs và kiểm thử trực tiếp trên trình duyệt (Desktop 1280×800 & Mobile 360×800), đảm bảo 0 lỗi Console, 0 tràn ngang.
4. Cập nhật AGENTS.md, đánh dấu [x] Phase 1 trong Megaplan, tự động git commit và git push origin main.
5. In nguyên văn Prompt mở phiên mới của Phase 2 ở cuối câu trả lời.
```
