# Phase 3: Chế độ Phòng thi thật — Trạng thái chờ sẵn, 5 phút Đọc đề & Điền Số báo danh (Tự phát chuông chuyển giờ thi)

- **Phạm vi**: Nâng cấp luồng bắt đầu **Thi thật** (`startExamTimerForMasteryNode`, `startStandaloneExamTimer` và nút chuyển/bắt đầu Thi thật trong tab Focus) theo đúng cảm giác phòng thi thực tế: vào thẳng màn hình Focus ở trạng thái **chờ sẵn (`staging`) chưa chạy giờ ngay**, hiện thẻ chọn **"📖 Đọc đề & ghi SBD (5p)"** (chỉnh được `3p / 5p / 10p`) hoặc **"▶ Vào làm bài ngay"**. Trong giai đoạn đọc đề (`reading`), hiện đồng hồ đếm ngược riêng màu vàng hổ phách dịu + **Phiếu thông tin thí sinh tương tác** (*Họ tên, Số báo danh, Phòng/Lớp*) — hết giờ đọc đề tự phát chuông phòng thi & tự động chuyển sang tính giờ làm bài chính thức.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn tất Phase 1 (nhưng không phụ thuộc vào Phase 2; có thể dùng song song nếu đi đúng thứ tự).

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. **Vào phòng thi ở trạng thái chờ sẵn (`staging`) — KHÔNG chạy giờ đột ngột**:
   - Khi nhấn nút `⏱` Thi thật từ **Chuyên đề & Luyện đề**, **Chi tiết đề**, **Lịch tuần**, **Hôm nay** hoặc **Mục tiêu ngày** (gọi `startExamTimerForMasteryNode` hoặc `startStandaloneExamTimer`), hệ thống chuyển sang tab `Focus & Thi thật` (`appMode = 'exam'`), hiển thị sẵn tên đề, môn thi, thời lượng chuẩn (VD: `HSG Toán · 120 phút`) nhưng **đồng hồ đứng yên ở trạng thái `staging`**.
   - Nếu đang có phiên `Focus` / `Flow ∞` chạy dở ở `bgNormalSession`, **chưa trừ/cộng giờ chồng lấn** khi còn ở `staging` hay `reading` (chỉ tính `examOverlapSeconds` khi đồng hồ bước vào `active` thực sự!).
2. **Thẻ chọn khởi động Phòng thi thật (`.pomo-exam-prep-card`)**:
   - Hiện gọn ngay dưới đồng hồ trong `staging`:
     - Chọn thời lượng đọc đề: `3p` · **`5p`** (mặc định) · `10p` (lưu `state.pomodoro.settings.examReadMinutes`).
     - Nút chính **`📖 Đọc đề & điền SBD (5p)`** (màu vàng hổ phách dịu `#fdd663`) và nút **`▶ Vào làm bài ngay`** (màu đỏ san hô `#f28b82`).
     - Kèm **Phiếu thông tin thí sinh mini** ngay trong thẻ: `Họ và tên`, `Số báo danh (SBD)`, `Phòng / Lớp`, checkbox `Nhớ Họ tên cho lần thi sau`.
3. **Giai đoạn Đọc đề & Điền SBD (`reading`)**:
   - Đồng hồ đổi sang đếm ngược `05:00` (hoặc `03:00`/`10:00`) với nhãn rõ ràng **`📖 ĐỌC ĐỀ & GHI SBD`** và tông màu nhấn vàng hổ phách `#fdd663` đồng bộ trên cả **3 kiểu đồng hồ** (`Ring / Flip / Minimal`) lẫn **Mini-Timer / Document PiP**.
   - Người dùng có thể **điền Họ tên, SBD, Phòng/Lớp** ngay trong lúc đếm ngược đọc đề (có hiệu ứng dấu `✓ Đã ghi thông tin` gọn đẹp), bấm **`Tạm dừng`** nếu cần, hoặc bấm **`⏭ Xong đọc đề · Làm bài ngay`** để vào thi sớm bất cứ lúc nào.
   - **Tự động chuyển sang Thi chính thức khi chạm `00:00`**: phát chuông phòng thi êm dịu (2 nhịp hồi chuông báo hiệu bắt đầu làm bài), hiện thông báo *"🔔 Hết giờ đọc đề — Bắt đầu tính giờ làm bài!"* (+ Desktop Notification nếu bật), tự động nạp lại thời lượng thi chính thức (VD: `120:00`), đổi `examPhase = 'active'` sang tông màu đỏ san hô `#f28b82` và **tự động đếm ngược làm bài ngay**.
4. **Hồ sơ thí sinh thu gọn trong lúc đang thi (`active`) & Khôi phục sau F5**:
   - Trong lúc `examPhase === 'active'`, thông tin `Họ tên · SBD · Phòng` thu gọn thành 1 dải pill tinh tế dưới tên đề (không làm rối không gian giải bài, nhấn vào xem/sửa nhanh nếu cần).
   - Toàn bộ trạng thái `examPhase` (`staging | reading | active`), thời gian đọc đề còn lại và dữ liệu phiếu thí sinh được lưu trong `studyos_pomo_session` — **F5 tải lại trang giữ nguyên đúng trạng thái**.
   - **Không** cộng phút đọc đề vào thống kê giờ giải đề thực (`dailyLogs` / `sessionLogs` chỉ tính thời gian thi chính thức `active`).
5. **Phím tắt an toàn**:
   - Đang gõ trong ô `Họ và tên / SBD / Phòng`: phím tắt `Space / R / Z / F / M / ?` bị bỏ qua an toàn (nhờ `isEditableTarget` ở `focus-extras.js`).
   - Khi ở `staging`: bấm `Space` ngoài ô nhập không tự bỏ qua bước đọc đề một cách bất ngờ mà ưu tiên người dùng nhấn nút rõ ràng (hoặc kích hoạt `Bắt đầu làm bài ngay` chỉ khi đã vào `reading`/`active`).

---

## Đặc tả kỹ thuật chi tiết

### 1. `[MODIFY] pomodoro.js`
- **Mở rộng `ensurePomoState()`**:
  - `p.settings.examReadMinutes`: chuẩn hóa về `3 | 5 | 10` (mặc định `5`).
  - `p.settings.candidateProfile`: `{ fullName: '', sbd: '', room: '', rememberName: true }`.
- **Mở rộng `pomoRuntime`**:
  - `examPhase`: `'idle' | 'staging' | 'reading' | 'active'` (mặc định `'idle'`).
  - `examReadTotalSec`: số giây đọc đề (VD: `300`).
  - `examReadRemainingSec`: số giây đọc đề còn lại.
  - `examReadPendingTargetMins`: thời lượng thi chính thức chờ nạp khi hết giờ đọc đề (VD: `120`).
  - `candidateDraft`: `{ fullName, sbd, room }` dùng riêng cho lượt thi hiện tại (chỉ lưu `fullName` & `room` vào `state.pomodoro.settings.candidateProfile` khi `rememberName === true`; **mỗi đề mới tự xóa trắng hoặc giữ tùy chọn SBD** hợp lý — có thể sinh SBD gợi ý nhẹ như `01`, `02` hoặc giữ rỗng cho người dùng tự ghi).
- **Cập nhật `startExamTimerForMasteryNode()` & `startStandaloneExamTimer()`**:
  - Không tự động gọi `await togglePomoTimer()` nữa!
  - Thay vào đó: đặt `pomoRuntime.appMode = 'exam'`, `pomoRuntime.examPhase = 'staging'`, `pomoRuntime.running = false`, `pomoRuntime.examReadPendingTargetMins = targetMins`, `pomoRuntime.totalSeconds = targetMins * 60`, `pomoRuntime.remainingSeconds = targetMins * 60`, `pomoRuntime.examReadTotalSec = readMins * 60`, `pomoRuntime.examReadRemainingSec = readMins * 60`, chuẩn bị `candidateDraft`.
  - Hỗ trợ tham số tùy chọn `{ skipPrep: true }` (nếu có chỗ đặc biệt muốn vào thẳng `active` trong unit test/tương thích ngược).
  - Sau khi chuyển sang tab `'pomodoro'`, render thẻ `.pomo-exam-prep-card` và hiện Toast ngắn gọn: *"Đã sẵn sàng phòng thi: [Tên đề] — Chọn Đọc đề 5p hoặc Bắt đầu làm bài ngay"*.
- **Helper chuyển trạng thái thuần logic (export qua `window.StudyOSFocusBridge` & test trong `scripts/test-focus-logic.mjs`)**:
  - `enterExamReadingPhase(mins)`: đặt `examPhase = 'reading'`, set `totalSeconds`/`remainingSeconds` = `readMins * 60`, bắt đầu đếm ngược (không cộng vào `dailyLogs`/`sessionLogs`).
  - `transitionToActiveExamPhase({ fromAutoReadEnd })`:
    - Phát chuông phòng thi (`playExamStartBell()` — 2 âm chime mềm rõ nét khác tiếng kết thúc Focus).
    - Khôi phục `totalSeconds = targetMins * 60`, `remainingSeconds = targetMins * 60`, `examPhase = 'active'`, đặt mốc `sessionStartedAt` và chỉ **từ lúc này** mới đánh dấu `bgNormalSession` đang chạy song song cùng thi thật.
    - Bắt đầu chạy đồng hồ thi chính thức liên tục không ngắt quãng.
  - Xử lý trong `tickPomoTimer()`: khi `examPhase === 'reading'` và `remainingSeconds <= 0` → gọi `transitionToActiveExamPhase({ fromAutoReadEnd: true })` (kèm Desktop Notification).
  - Trong `recordStudySessionAndCard` & `flushUnsavedSeconds`: bỏ qua nếu `pomoRuntime.appMode === 'exam' && pomoRuntime.examPhase !== 'active'`.
- **Gắn `data-exam-phase="${examPhase}"`** lên `#view-pomodoro` và phát thêm `examPhase` trong snapshot của `window.StudyOSFocusBridge.getSnapshot()`.
- **UI `.pomo-exam-prep-card`** (render động bên trong `#view-pomodoro` dưới vòng tròn/đồng hồ khi `appMode === 'exam'`):
  - `staging`: dải pill chọn thời lượng đọc đề (`3p / 5p / 10p`), 2 nút CTA rõ ràng (`📖 Đọc đề & điền SBD` | `▶ Vào làm bài ngay`), form phiếu thí sinh (`Họ và tên`, `Số báo danh`, `Phòng / Lớp`, checkbox `Nhớ Họ tên`). Gắn `hardenVietnameseTextInputs()` chống lỗi gõ VNI.
  - `reading`: thanh trạng thái `📖 Đang đọc đề & kiểm tra giấy thi` + phiếu thí sinh đang mở để điền tiếp + nút `⏭ Bắt đầu làm bài ngay` + `Tạm dừng`.
  - `active`: ẩn thẻ lớn, chỉ hiện chip thu gọn `.pomo-candidate-badge` (nếu có điền tên/SBD/phòng) với icon bút sửa nhanh.

### 2. `[MODIFY] pomodoro.css`, `focus-extras.js`, `mobile.css`, `index.html`
- **`pomodoro.css`**:
  - Tông màu riêng cho `data-exam-phase="reading"`: `--pomo-active-accent: #fdd663` (vàng hổ phách dịu) cho viền Ring, thanh progress Minimal, viền Flip Clock & nhãn trạng thái.
  - Style cho `.pomo-exam-prep-card` (Dark Pastel kính mờ gọn đẹp, viền dịu, không đẩy đồng hồ lệch khỏi tầm nhìn trên `1280×800`) và `.pomo-candidate-badge`.
  - Responsive `360px` cho form phiếu thí sinh (xếp dọc gọn, nút đủ lớn để chạm).
- **`focus-extras.js`**:
  - `ClockRenderer` & `PiPController`: hiển thị nhãn `Đọc đề` / `Sẵn sàng` và màu `#fdd663` khi `snap.examPhase === 'reading'` trên Mini-Timer bar & Document PiP; bỏ rung cảnh báo đỏ `< 5p` khi đang ở giai đoạn `reading`! (Quan trọng: **không** báo khẩn cấp đỏ `is-exam-urgent` khi đồng hồ đọc đề `05:00` vừa bắt đầu!)
- **`scripts/test-focus-logic.mjs`**:
  - Bổ sung unit test cho `examPhase`: `staging → reading → active` tự chuyển khi chạm `00:00`, `staging → active` bỏ qua đọc đề, `reading` không kích hoạt cờ `examUrgent` `< 5p`, `reading` không cộng đúp `dailyLogs`/`bgNormalSession`.

---

## Kế hoạch kiểm thử (Verification)

1. **Kiểm tra tĩnh & Unit test**:
   ```bash
   node --check pomodoro.js && node --check focus-extras.js
   node scripts/test-focus-logic.mjs
   ```
2. **Kiểm thử trình duyệt thực tế (`python3 -m http.server`) ở Desktop `1280×800` & Mobile `360×800`**:
   - Bấm nút `⏱ Thi thật` từ `Chuyên đề & Luyện đề` (và từ 1 đề lẻ): xác nhận vào thẳng Focus ở trạng thái **`staging`**, đồng hồ **chưa đếm ngược**, thấy thẻ chọn `3p / 5p / 10p`, 2 nút `📖 Đọc đề & điền SBD` / `▶ Vào làm bài ngay` và phiếu thí sinh.
   - Bấm `📖 Đọc đề & điền SBD`: đồng hồ đổi màu vàng hổ phách `#fdd663`, **không** nhấp nháy đỏ khẩn cấp `examUrgent`; gõ Họ tên tiếng Việt VNI (*VD: "Nguyễn Minh Anh"*), SBD `012345` không nhảy chữ & không kích nhầm phím tắt `Space`/`M`/`R`.
   - Reload F5 giữa giai đoạn `reading`: giữ nguyên `examPhase`, số giây còn lại và thông tin đã gõ.
   - Test chuyển tự động `reading → active` (khi hết giờ đọc đề): phát chuông, chuyển sang đếm ngược làm bài chính thức màu đỏ san hô `#f28b82`, phiếu thí sinh thu gọn thành chip nhỏ tinh tế.
   - Test bắt đầu `Thi thật` khi đang chạy dở phiên `Focus` nền: xác nhận `Focus` nền **không** bị tính chồng giờ trong lúc `staging`/`reading`, chỉ chạy song song khi bước vào `active`.
   - Kiểm tra cả 3 kiểu đồng hồ (`Ring / Flip / Minimal`), Mini-Timer khi đổi tab, **0 lỗi Console**, **0 tràn ngang** ở `360px`.

---

## Quy trình hoàn tất Phase 3
1. Đảm bảo sạch file tạm (`git status`).
2. Cập nhật `AGENTS.md` (ghi nhận chế độ Phòng thi thật `examPhase` 5p đọc đề + phiếu thí sinh).
3. Đánh dấu `[x]` Phase 3 trong `docs/plans/megaplan-polish-multilink-examroom-ai.md`.
4. Tự động `git commit` và `git push origin main`.
5. In nguyên văn **Prompt mở phiên mới của Phase 4** ở cuối câu trả lời.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 3 của lộ trình "Đại tu Animation & Focus Aesthetics, Gắn nhiều Chuyên đề/Đề (Kéo chọn), Phòng thi thật 5 phút đọc đề & AI Tách câu sai/lưu ý" theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-polish-multilink-examroom-ai.md và docs/plans/pme-phase-3-exam-room-prep-5min.md.
2. Triển khai trọn vẹn Phase 3:
   - Thêm examReadMinutes (3 | 5 | 10, mặc định 5) và candidateProfile vào state.pomodoro.settings (pomodoro.js).
   - Cập nhật startExamTimerForMasteryNode và startStandaloneExamTimer mở Focus ở trạng thái chờ sẵn (examPhase = 'staging'), KHÔNG tự chạy giờ ngay.
   - Xây dựng thẻ chọn Phòng thi thật (.pomo-exam-prep-card): chọn 3p/5p/10p, nút "📖 Đọc đề & điền SBD" (màu vàng hổ phách #fdd663, KHÔNG bật cảnh báo đỏ examUrgent < 5p) và "▶ Vào làm bài ngay", kèm phiếu thí sinh tương tác (Họ tên, SBD, Phòng/Lớp, nhớ tên) an toàn tiếng Việt VNI và bỏ qua phím tắt khi đang gõ.
   - Hết giờ đọc đề tự phát chuông phòng thi & tự động chuyển sang thi chính thức (examPhase = 'active', màu đỏ san hô #f28b82), thu gọn phiếu thí sinh thành chip tinh tế; chỉ tính giờ vào dailyLogs và chạy song song bgNormalSession từ khi vào active.
   - Hỗ trợ đầy đủ cả 3 kiểu đồng hồ, Mini-Timer/PiP, F5 recovery, unit test trong scripts/test-focus-logic.mjs và tăng ?v=... trong index.html.
3. Kiểm thử đầy đủ: chạy node --check cho pomodoro.js & focus-extras.js, chạy scripts/test-focus-logic.mjs; chạy HTTP server cục bộ test staging → reading → active và staging → active trên Desktop 1280×800 & Mobile 360×800 (gõ tiếng Việt VNI, F5 recovery, song song Focus nền, 0 lỗi Console, 0 tràn ngang).
4. Cập nhật AGENTS.md và đánh dấu [x] Phase 3 trong docs/plans/megaplan-polish-multilink-examroom-ai.md.
5. Tự động git commit và git push origin main, rồi in nguyên văn Prompt mở phiên của Phase 4 ở cuối câu trả lời.
```
