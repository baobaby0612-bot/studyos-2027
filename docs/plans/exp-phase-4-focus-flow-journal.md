# Phase 4: Focus Studio Core — Flowmodoro (Đếm tiến), `+5p`, Preset phiên nhanh, Đếm phân tâm & Nhật ký phiên

- **Phạm vi**: Nâng cấp lõi [`pomodoro.js`](../../pomodoro.js) thành Focus Studio linh hoạt hơn cho học chuyên sâu và luyện đề: thêm chế độ **Flowmodoro (`Flow ∞`)** đếm tiến + tự gợi ý giờ nghỉ theo tỷ lệ `1/5` (hoặc `1/4`, `1/6`), nút gia hạn **`+5p`**, bộ **Preset phiên nhanh** có thể tự chỉnh, bộ **Đếm phân tâm (`+1`)**, **Thẻ ghi chú 1 dòng không chặn màn hình** sau phiên (tự ẩn khi vào Break, nối thẳng vào ghi chú Chuyên đề), **Session Timeline** trong Drawer Streak, và expose cầu nối `window.StudyOSFocusBridge` chuẩn bị cho Phase 5.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành **Phase 3**.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 4 của lộ trình Nâng cấp Chuyên đề (Heatmap · Bulk · Mục tiêu), Focus Studio & Animation Dark Pastel theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-studyos-ux-focus-motion.md và docs/plans/exp-phase-4-focus-flow-journal.md.
2. Triển khai trọn vẹn Phase 4 trong pomodoro.js, pomodoro.css, mobile.css, index.html (tăng ?v=...) và scripts/test-focus-logic.mjs:
   - Mở rộng ensurePomoState() tương thích ngược 100%: p.settings.presets (mặc định Sprint 25/5, Chuẩn 50/10, HSG 60/10, Deep 90/15, cho phép thêm/xóa trong Settings Drawer), p.settings.flowBreakRatio (4/5/6, mặc định 5) và p.sessionLogs (mảng cuốn chiếu tối đa 400 bản ghi giữ payload Firestore pomodoro < 850 KB).
   - Bổ sung chế độ Flowmodoro ("Flow ∞") vào #pomo-normal-tabs: đếm tiến 00:00 -> ..., vòng tròn chạy theo chu kỳ 15 phút, creditFocusedSeconds mỗi 10s, lưu/khôi phục khi F5 reload, khi kết thúc (>= 60s) gợi ý Break = max(3, min(30, round((elapsed/60)/ratio))) phút kèm nút "☕ Nghỉ gợi ý X phút".
   - Thêm nút mini "+5p" (khi ở focus/exam), chip/popover Preset phiên nhanh khi chưa chạy normal mode, và nút đếm phân tâm "⚡ Phân tâm (N)" (khi đang chạy/tạm dừng focus/flow).
   - Tạo Thẻ ghi chú 1 dòng sau phiên (.pomo-post-session-card) nổi gọn dưới đồng hồ không chặn màn hình (tự đóng êm khi vào Break hoặc bắt đầu phiên mới), chống lỗi gõ VNI, lưu vào sessionLogs & tùy chọn nối vào ghi chú Chuyên đề/Task; cập nhật openStreakDrawer() hiển thị Session Timeline theo ngày (cho sửa ghi chú trực tiếp).
   - Expose window.StudyOSFocusBridge (getSnapshot, toggleTimer, resetTimer, addFiveMinutes, toggleZen) và phát sự kiện studyos:focus-tick / studyos:focus-session-end cho Phase 5.
3. Kiểm thử đầy đủ: chạy node scripts/test-focus-logic.mjs, node --check pomodoro.js; chạy HTTP server cục bộ trên Desktop 1280×800 và Mobile 360×800 (Flow đếm tiến + F5 reload giữ giờ + kết thúc gợi ý Break, +5p, Preset, +1 Phân tâm, ghi chú 1 dòng chống VNI nối sang Chuyên đề, Session Timeline trong Streak Drawer, Xuất/Nhập .json & payload buildPomoPayload < 850 KB, 0 lỗi Console, 0 tràn ngang).
4. Cập nhật AGENTS.md (nếu cần) và đánh dấu [x] Phase 4 trong docs/plans/megaplan-studyos-ux-focus-motion.md.
5. Tự động git commit và git push origin main, rồi in nguyên văn Prompt mở phiên của Phase 5 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. **Flowmodoro (`Flow ∞`) mượt mà và an toàn khi F5**:
   - Đếm tiến rõ ràng theo từng giây, vẫn cộng dồn giờ vào đúng node Chuyên đề/Đề thi đang Focus mỗi 10 giây và khi kết thúc/dừng phiên.
   - Bấm **Kết thúc phiên Flow** (khi chạy `>= 60s`) tự ghi log, đề xuất nút **`☕ Nghỉ gợi ý X phút`** theo công thức `1/flowBreakRatio` (`3..30p`), bấm vào là chuyển sang Break đúng `X` phút và chạy ngay.
2. **Gia hạn `+5p` & Preset phiên nhanh**:
   - Nút `+5p` trên `.pomo-quick-actions` hoạt động ở cả `Focus` lẫn `Thi thật` mà không làm mất lịch sử giây đã tích lũy.
   - Người dùng chọn nhanh 1 chạm các Preset (*25/5 · 50/10 · 60/10 · 90/15*) hoặc tự thêm/xóa Preset trong Settings Drawer.
3. **Đếm phân tâm & Thẻ ghi chú 1 dòng không làm phiền**:
   - Nút `⚡ Phân tâm (N)` cho bấm tăng nhanh trong lúc đang Focus/Flow để tự nhắc giữ tập trung.
   - Thẻ `.pomo-post-session-card` hiện gọn ngay dưới đồng hồ sau khi hoàn tất phiên `>= 60s` — **không khóa màn hình**, tự thu gọn nếu bạn chuyển sang Break hay nhấn Start phiên tiếp theo; ghi chú gõ tiếng Việt VNI mượt và tự nối `[dd/mm] <nội dung>` vào ghi chú Chuyên đề đang gắn.
4. **Nhật ký phiên theo ngày (Session Timeline) & Đồng bộ gọn nhẹ**:
   - Trong `Focus streak` (`openStreakDrawer()`), bấm vào bất kỳ ngày nào sẽ thấy danh sách từng phiên học trong ngày (giờ bắt đầu–kết thúc, chế độ, thời lượng, tên Chuyên đề/Đề, số lần phân tâm, ghi chú).
   - Giới hạn cuốn chiếu `400` log giúp `buildPomoPayload()` luôn nằm xa dưới ngưỡng `850 KB` Firestore.

---

## Đặc tả kỹ thuật chi tiết

### 1. `[MODIFY] pomodoro.js`
1. **Mở rộng `ensurePomoState()`**:
   - Hằng số `MAX_SESSION_LOGS = 400`, `DEFAULT_POMO_PRESETS = [{ id: 'pr_25', name: 'Sprint 25/5', focusMinutes: 25, breakMinutes: 5 }, { id: 'pr_50', name: 'Chuẩn 50/10', focusMinutes: 50, breakMinutes: 10 }, { id: 'pr_60', name: 'HSG 60/10', focusMinutes: 60, breakMinutes: 10 }, { id: 'pr_90', name: 'Deep 90/15', focusMinutes: 90, breakMinutes: 15 }]`.
   - Khởi tạo mặc định nếu thiếu: `p.settings.presets`, `p.settings.flowBreakRatio` (`[4,5,6].includes(n) ? n : 5`), `p.settings.clockStyle` (`'ring'`), `p.settings.ambientTheme` (`'default'`), `p.settings.ambientSound` (`{ autoStopOnEnd: true, channels: { rain: 0, brown: 0, white: 0, wind: 0, tick: 0 } }`), và `p.sessionLogs = []`.
2. **Mở rộng `pomoRuntime` & Chế độ `Flow ∞`**:
   - Trong `pomoRuntime`: thêm `flowElapsedSec: 0`, `sessionStartedAt: 0`, `sessionDistractions: 0`, `postSessionCard: null`.
   - Trong `#pomo-normal-tabs`: thêm `<button type="button" class="pomo-mode-btn" data-pomo-mode="flow"><span>Flow ∞</span></button>`.
   - Cơ chế chạy `flow`:
     - Khi start: nếu `sessionStartedAt === 0`, đặt `sessionStartedAt = Date.now() - flowElapsedSec * 1000`.
     - Tick 1s: cập nhật `flowElapsedSec = Math.floor((Date.now() - flowStartBaseMs) / 1000)` (chính xác kể cả khi tab bị throttle nền!).
     - Đồng hồ hiển thị `formatPomoClock(flowElapsedSec)` (chuyển class `.long-fmt` nếu `>= 3600s`); vòng tròn SVG chạy theo tiến độ mỗi vòng 15 phút (`(flowElapsedSec % 900) / 900`).
     - Lưu session vào `sessionStorage` trong `savePomoSession()` (`mode: 'flow', flowElapsedSec, sessionStartedAt, sessionDistractions, running, savedAt`) và khôi phục chuẩn trong `restorePomoSession()`.
   - Khi hoàn thành/kết thúc phiên (`completeCurrentSession` hoặc `stopPomoSession` khi đã học `>= 60s`):
     - Tạo bản ghi `sessionLog` đẩy vào `p.sessionLogs` (cắt bớt nếu `> MAX_SESSION_LOGS`).
     - Tính `suggestedBreakMin = Math.max(3, Math.min(30, Math.round((durationSec / 60) / flowBreakRatio)))` (riêng với `flow`).
     - Mở `.pomo-post-session-card` với `{ logId, mode, durationSec, distractions, suggestedBreakMin, targetLabel, masteryRef }`.
3. **Nút `+5p`, `+1 Phân tâm` & Preset phiên nhanh**:
   - Trong `.pomo-quick-actions` (cùng dải với `#btn-pomo-finish-early` và `#btn-pomo-exam-submit`):
     - `#btn-pomo-plus5`: hiện khi `pomoRuntime.mode === 'focus' || pomoRuntime.appMode === 'exam'` và phiên đã có tiến độ (`running || hasTimerProgress()`). Bấm cộng `300` vào `remaining` & `totalSeconds` (và `endAt` nếu đang chạy), gọi `savePomoSession()`, `updatePomoTimerUI()`, Toast `+5 phút`.
     - `#btn-pomo-distract`: hiện khi `pomoRuntime.appMode === 'normal' && (pomoRuntime.mode === 'focus' || pomoRuntime.mode === 'flow')`. Bấm tăng `pomoRuntime.sessionDistractions++`, nảy nhẹ `.is-bumped`.
   - **Preset phiên nhanh**:
     - Thêm dải chip nhỏ `#pomo-preset-strip` (chỉ hiện ở `appMode === 'normal'` khi chưa bắt đầu phiên hoặc thu gọn bằng 1 nút `⚡ Preset` bên dưới/cạnh tabs). Bấm 1 preset tự cập nhật `p.settings.focusMinutes` & `p.settings.breakMinutes`, reset đồng hồ về `focusMinutes`, gọi `saveState()`.
     - Trong `openSettingsDrawer()`: thêm mục **Flowmodoro tỉ lệ nghỉ (`1/4`, `1/5`, `1/6`)** và mục **Quản lý Preset phiên nhanh** (thêm mới hoặc xóa preset tùy chọn, chặn nhập tên rỗng & dùng `hardenVietnameseTextInputs`).
4. **Thẻ `.pomo-post-session-card` & Session Timeline**:
   - Render thẻ `.pomo-post-session-card` bên dưới `.pomo-quick-actions` khi `pomoRuntime.postSessionCard` khác `null`:
     - Dòng header: `✓ Vừa xong 42p (1 phân tâm)` + nút `☕ Nghỉ gợi ý 8p` (nếu có) + nút `✕`.
     - Form nhỏ 1 dòng: input `#pomo-post-note-inp` (gắn `hardenVietnameseTextInputs`, chống VNI) + checkbox `#pomo-post-sync-note` (`Lưu vào ghi chú Chuyên đề/Task`, tự bật nếu có `masteryRef` hoặc Quick Task) + nút `Lưu ghi chú`.
     - Tự đặt `pomoRuntime.postSessionCard = null` nếu người dùng chuyển sang `break` hoặc bấm Start phiên mới.
   - Cập nhật `openStreakDrawer()`:
     - Dưới `.pomo-day-detail-box`: lọc `p.sessionLogs.filter(l => l.isoDate === selISO)` sắp xếp mới nhất lên trên; mỗi dòng `.pomo-log-item` hiển thị khung giờ `HH:MM`, pill màu chế độ (`Focus` / `Flow ∞` / `Thi thật`), thời lượng, tên mục tiêu, `⚡ N` nếu có phân tâm, và ghi chú (bấm `✎` sửa nhanh inline không mất focus).
5. **Expose `window.StudyOSFocusBridge`**:
   - Cung cấp `getSnapshot()`, `toggleTimer()`, `resetTimer()`, `addFiveMinutes()`, `toggleZen()`, đồng thời phát `CustomEvent('studyos:focus-tick', { detail: snapshot })` mỗi giây (hoặc khi đổi trạng thái) và `CustomEvent('studyos:focus-session-end', { detail })`.

### 2. `[MODIFY] pomodoro.css`, `mobile.css`, `index.html` & `[NEW] scripts/test-focus-logic.mjs`
- **`pomodoro.css` & `mobile.css`**:
  - Style cho `.pomo-preset-strip`, `.pomo-preset-chip`, `.pomo-post-session-card` (glassmorphic dark pastel gọn dưới đồng hồ, không che `.pomo-dock` ở bất kỳ màn hình nào kể cả `360×800`), `.pomo-log-list` & `.pomo-log-item` trong Streak Drawer.
- **`scripts/test-focus-logic.mjs`**:
  - Tách hoặc test trực tiếp các hàm helper tính `suggestedBreakMin`, giới hạn `MAX_SESSION_LOGS = 400`, tính `+5p`, và tương thích ngược `ensurePomoState()` với dữ liệu JSON cũ thiếu trường mới.

---

## Kế hoạch kiểm thử (Verification)

1. **Kiểm tra tĩnh & Unit test**:
   ```bash
   node scripts/test-focus-logic.mjs && node --check pomodoro.js
   ```
   - Kiểm tra `?v=...` trong `index.html` cho `pomodoro.js`, `pomodoro.css`, `mobile.css`.
2. **Kiểm thử trình duyệt thực tế (`python3 -m http.server`) trên Desktop `1280×800` & Mobile `360×800`**:
   - Chọn Preset `Sprint 25/5` → đồng hồ nhảy về `25:00`; thêm/xóa Preset trong Settings Drawer và đổi tỷ lệ Flow `1/5`.
   - Chọn 1 Chuyên đề → chuyển sang **`Flow ∞`** → bấm Start → để chạy (hoặc đẩy mock thời gian >= 60s), bấm `+1 Phân tâm` 2 lần, thử **F5 reload** xác nhận vẫn khôi phục đúng số giây Flow & số lần phân tâm!
   - Bấm kết thúc phiên Flow → xác nhận hiện thẻ `.pomo-post-session-card` không chặn thao tác xung quanh → gõ ghi chú tiếng Việt `"Đề 01 phần hệ phương trình"` (chống VNI `"DĐề"`) → bấm `Lưu ghi chú` → kiểm tra bên Cây Chuyên đề ghi chú được nối `[dd/mm]` chuẩn xác; bấm `☕ Nghỉ gợi ý Xp` xác nhận chạy Break đúng số phút gợi ý và thẻ post-session tự đóng.
   - Bấm mở **Focus streak Drawer** → chọn ngày hôm nay → thấy danh sách Session Timeline đầy đủ, sửa ghi chú trực tiếp OK.
   - Thử `+5p` ở `Focus` và `Thi thật`, kiểm tra Xuất/Nhập `.json` & `buildPomoPayload()` `< 850 KB`, **0 lỗi Console**, **0 tràn ngang** trên `360×800`.

---

## Quy trình hoàn tất Phase 4
1. Đảm bảo sạch file tạm (`git status`).
2. Cập nhật [`AGENTS.md`](../../AGENTS.md) và đánh dấu `- [x]` cho **Phase 4** trong [`docs/plans/megaplan-studyos-ux-focus-motion.md`](./megaplan-studyos-ux-focus-motion.md).
3. Tự động `git add`, `git commit` với thông điệp rõ nghĩa và `git push origin main`.
4. In lại nguyên văn khung **Prompt mở phiên của Phase 5** (copy từ [`exp-phase-5-focus-audio-pip-themes.md`](./exp-phase-5-focus-audio-pip-themes.md)) ở cuối câu trả lời.
