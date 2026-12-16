# Megaplan: Nâng cấp Chuyên đề (Heatmap · Bulk · Mục tiêu), Focus Studio & Hệ thống Animation Dark Pastel (6 Phases)

Tài liệu tổng hợp lộ trình nâng cấp **StudyOS 2027** (`baobaby0612-bot/studyos-2027`) gồm **10 cụm tính năng & hiệu ứng mới** thuộc 3 trụ cột trọng tâm — giữ nguyên 100% tính tương thích ngược với dữ liệu cũ, cầu nối Kho Bộ Đề HSG, gõ tiếng Việt VNI, `StudyOSModalStack`, đồng bộ Firestore và giao diện Mobile `360px`:

1. **Chuyên đề & Luyện đề ([`mastery-store.js`](../../mastery-store.js), [`mastery.js`](../../mastery.js))**:
   - **Bản đồ nhiệt Chuyên đề (Heatmap Matrix) & Sửa hàng loạt (Bulk Mode)**: xem toàn bộ mục lá của môn gom theo từng Chương/Sách cấp 1, chạm xoay nhanh mức độ (`0→1→2→3`), chọn nhiều mục để đổi mức độ / gắn hạn / chuyển nhánh 1 lượt kèm nút **Hoàn tác (Undo) 5 giây**.
   - **Mục tiêu điểm & Nhịp độ hoàn thành (Goal & Pacing)**: đặt mục tiêu điểm + hạn chót cho cả **2 cấp** (từng **Bộ đề** lẫn từng **Môn học**, gợi ý sẵn theo ngày thi HSG `26/01/2027` & TN THPT), hiển thị thanh tiến độ mục tiêu và tính tốc độ cần làm (`~X đề/tuần`).
2. **Focus & Thi thử ([`pomodoro.js`](../../pomodoro.js), [`focus-extras.js`](../../focus-extras.js), [`music.js`](../../music.js))**:
   - **Flowmodoro (Đếm tiến) + `+5p` + Preset phiên nhanh**: chạy đếm tiến không giới hạn khi vào mạch giải toán sâu, tự gợi ý giờ nghỉ tỷ lệ `1/5` khi kết thúc; gia hạn `+5p` tức thì; bộ Preset phiên 1 chạm (`Sprint 25/5 · Chuẩn 50/10 · HSG 60/10 · Deep 90/15`).
   - **Đếm phân tâm (`+1`), Thẻ ghi chú 1 dòng sau phiên & Nhật ký phiên**: bấm ghi nhận phân tâm trong phiên; hiện thẻ nổi gọn không chặn màn hình dưới đồng hồ sau khi xong phiên (tự ẩn khi vào Break) để ghi nhanh 1 dòng nối thẳng vào ghi chú Chuyên đề; xem lại Session Timeline từng ngày trong Drawer Streak.
   - **Bộ trộn Âm thanh môi trường Offline**: 5 kênh Web Audio API 100% offline (*Mưa nhẹ, Brown Noise, White Noise, Gió đêm, Tích tắc phòng thi*) gộp thành tab thứ 2 (`▶ YouTube | 🌧 Âm thanh nền`) ngay trong nút **`Music`**, hỗ trợ phát song song với YouTube và tự fade-out khi hết phiên.
   - **Cửa sổ nổi Picture-in-Picture Hybrid**: kích hoạt nút PiP thật trên dock — dùng **Document PiP** trên trình duyệt desktop hỗ trợ (`Chrome/Edge`) và tự động fallback sang **Thanh Mini-Timer nổi trong StudyOS** (`#studyos-mini-timer-bar`) khi chuyển sang tab khác hoặc dùng Mobile.
   - **Phím tắt (`Space / R / Z / F / M / ?`), Fullscreen, 3 Kiểu đồng hồ (`Ring / Flip / Minimal`) & 4 Nền động siêu nhẹ** (`Mặc định / Aurora Dark Pastel / Sao đêm / Mưa nhẹ`).
3. **Animation, Hiệu ứng & Trải nghiệm chung ([`motion.js`](../../motion.js), [`motion.css`](../../motion.css), [`app.js`](../../app.js))**:
   - **Hệ chuyển cảnh mượt & Toast 2.0**: Tab fade+slide `180ms`, Modal spring zoom/blur ăn khớp `StudyOSModalStack`, Toast phân màu ngữ nghĩa kèm thanh đếm ngược + nút **Hoàn tác (Undo) 5 giây**.
   - **Micro-interactions & Ăn mừng thành tích**: Accordion Cây Chuyên đề trượt mượt, nút mức độ/checkbox nảy nhẹ, Count-up KPI, bắn pháo giấy pastel khi đạt **Vững**, xong 100% Bộ đề hoặc lập **Kỷ lục điểm cá nhân (Personal Best)** / chạm **Mục tiêu điểm**.
   - **Hiệu ứng Dark Pastel & Công tắc mức hiệu ứng**: Sliding Pill mượt trên các thanh chuyển tab/chế độ, Breathing Glow trên vòng tròn Focus (và nhịp đỏ dịu khi Thi thật còn `< 5p`), Hover Glow chỉ bật trên PC con trỏ chuẩn, cùng công tắc 3 mức **`Đầy đủ / Nhẹ / Tắt`** lưu cục bộ theo máy (`studyos_motion_mode_v1`, mặc định tự nhẹ trên Mobile `<= 960px` & tôn trọng `prefers-reduced-motion`).

---

## Trạng thái

- [x] **Phase 1**: Nền tảng Animation Dark Pastel, Hệ Chuyển cảnh mượt, Toast 2.0 (có Undo) & Micro-interactions ([`motion.css`](../../motion.css), [`motion.js`](../../motion.js), [`app.js`](../../app.js), [`mastery.js`](../../mastery.js), [`style.css`](../../style.css), [`mastery.css`](../../mastery.css), [`mobile.css`](../../mobile.css), [`index.html`](../../index.html)) → [exp-phase-1-motion-toast-micro.md](./exp-phase-1-motion-toast-micro.md)
- [x] **Phase 2**: Chuyên đề & Luyện đề — Bản đồ nhiệt (Heatmap Matrix) & Sửa hàng loạt (Bulk Mode) ([`mastery-store.js`](../../mastery-store.js), [`mastery.js`](../../mastery.js), [`mastery.css`](../../mastery.css), [`mobile.css`](../../mobile.css), [`index.html`](../../index.html), [`scripts/test-mastery-upgrade.mjs`](../../scripts/test-mastery-upgrade.mjs)) → [exp-phase-2-mastery-heatmap-bulk.md](./exp-phase-2-mastery-heatmap-bulk.md)
- [x] **Phase 3**: Chuyên đề & Luyện đề — Mục tiêu điểm & Nhịp độ hoàn thành (Goal & Pacing) 2 cấp ([`mastery-store.js`](../../mastery-store.js), [`mastery.js`](../../mastery.js), [`mastery.css`](../../mastery.css), [`mobile.css`](../../mobile.css), [`index.html`](../../index.html), [`scripts/test-mastery-upgrade.mjs`](../../scripts/test-mastery-upgrade.mjs)) → [exp-phase-3-goal-pacing.md](./exp-phase-3-goal-pacing.md)
- [ ] **Phase 4**: Focus Studio Core — Flowmodoro (Đếm tiến), `+5p`, Preset phiên nhanh, Đếm phân tâm & Nhật ký phiên ([`pomodoro.js`](../../pomodoro.js), [`pomodoro.css`](../../pomodoro.css), [`mobile.css`](../../mobile.css), [`index.html`](../../index.html), [`scripts/test-focus-logic.mjs`](../../scripts/test-focus-logic.mjs)) → [exp-phase-4-focus-flow-journal.md](./exp-phase-4-focus-flow-journal.md)
- [ ] **Phase 5**: Focus Studio Sensory — Âm thanh nền Offline, Cửa sổ nổi PiP Hybrid, Phím tắt, Fullscreen & Kiểu đồng hồ / Nền động ([`focus-extras.js`](../../focus-extras.js), [`pomodoro.js`](../../pomodoro.js), [`music.js`](../../music.js), [`pomodoro.css`](../../pomodoro.css), [`mobile.css`](../../mobile.css), [`index.html`](../../index.html)) → [exp-phase-5-focus-audio-pip-themes.md](./exp-phase-5-focus-audio-pip-themes.md)
- [ ] **Phase 6**: Kiểm tra tổng toàn diện 12 hạng mục QA, Tối ưu hiệu năng, Rà soát hồi quy & Sửa triệt để lỗi phát sinh (Desktop `1280×800` + Mobile `360×800` + JSON/Firestore) → [exp-phase-6-full-qa-bugfix.md](./exp-phase-6-full-qa-bugfix.md)

---

## Các quyết định thiết kế đã chốt cùng chủ dự án

1. **Phạm vi duy nhất trên StudyOS 2027 (`studyos-2027`)**: Toàn bộ nâng cấp giao diện, animation, Heatmap, Mục tiêu và Focus Studio tập trung tại repo này (không động chạm mã nguồn `hsg_toan_tphcm`, vẫn bảo toàn 100% hợp đồng sync `hsg_exam_sets_meta` / `studyos_hsg_sets_bridge`).
2. **Bản đồ nhiệt Chuyên đề (Heatmap Matrix) ở mức Mục lá gom theo Chương/Sách**: Hiển thị toàn bộ mục lá (`subtopics.length === 0`) được gom theo từng nhánh cấp 1 (Chương/Sách/Bộ đề), hỗ trợ chạm xoay nhanh mức độ hoặc bật **Bulk Mode** sửa hàng loạt kèm **Undo 5 giây**.
3. **Mục tiêu điểm & Nhịp độ hoàn thành (Goal & Pacing) ở cả 2 cấp**: Cài đặt được cả ở **từng Bộ đề** (tính số đề/tuần) lẫn **tổng quan từng Môn** (có nút gợi ý sẵn ngày thi HSG `26/01/2027` và ngày thi TN THPT `state.settings.thptDate`).
4. **Thẻ ghi chú 1 dòng sau phiên Focus dạng nổi không chặn màn hình**: Hiện gọn dưới đồng hồ khi kết thúc phiên Focus/Flow/Thi thật (`>= 60s`), cho ghi nhanh 1 dòng nối vào Chuyên đề hoặc bấm nghỉ gợi ý — **tự đóng/ẩn êm** nếu bước vào Break hoặc bấm bắt đầu phiên mới.
5. **Bộ trộn Âm thanh môi trường gộp chung trong nút `Music` & PiP Hybrid**: Nút `Music` mở popover 2 tab (`YouTube | Âm thanh nền`) cho phép trộn chạy song song; nút **Picture-in-Picture** dùng Document PiP (PC hỗ trợ) và có fallback **Thanh Mini-Timer nổi trong app** khi chuyển tab hoặc trên Mobile.
6. **Chế độ hiệu ứng Dark Pastel thông minh + Toast Undo 5s**: Mượt đầy đủ trên PC, tự hạ về mức `Nhẹ` trên Mobile (`<= 960px`), có công tắc **`Đầy đủ / Nhẹ / Tắt`** lưu cục bộ theo máy (`studyos_motion_mode_v1`) và hỗ trợ **Hoàn tác (Undo) 5 giây** cho Sửa hàng loạt & đổi mức nhanh trên Chuyên đề.

---

## Kiến trúc hệ sinh thái & Hợp đồng dữ liệu chung

```mermaid
flowchart TB
  subgraph MOTION["Tầng Nền tảng Motion & Toast 2.0 (Phase 1)"]
    MJS["motion.js + motion.css<br/>window.StudyOSMotion (full/light/off)<br/>Toast 2.0 + Undo 5s · Sliding Pill · Confetti"]
  end

  subgraph MASTERY["Tầng Chuyên đề & Luyện đề (Phase 2 & 3)"]
    MSTORE["mastery-store.js<br/>getHeatmapGroups · bulkUpdateNodes<br/>bulkMoveNodes · restoreSubjectSnapshot<br/>normalizeGoal · computeGoalPacing"]
    MUI["mastery.js + mastery.css<br/>Heatmap Matrix · Bulk Action Bar<br/>Goal Banner 2 cấp + #modal-goal-editor"]
  end

  subgraph FOCUS["Tầng Focus Studio (Phase 4 & 5)"]
    POMO["pomodoro.js + pomodoro.css<br/>Flowmodoro (Flow ∞) · +5p · Presets<br/>+1 Phân tâm · Post-Session Card · Session Logs<br/>window.StudyOSFocusBridge"]
    EXTRAS["focus-extras.js + music.js<br/>Web Audio Ambient 5 kênh · Tab Music 2 ngăn<br/>PiP Hybrid (Doc PiP + #studyos-mini-timer-bar)<br/>Hotkeys · Fullscreen · Clock Styles · BG Canvas"]
  end

  subgraph CORE["Lõi Ứng dụng & Sync"]
    APP["app.js · StudyOSModalStack · .json"]
    SYNC["sync.js (Firestore users/{uid}/studyos/*)"]
  end

  MOTION --> MASTERY
  MOTION --> FOCUS
  MOTION --> APP
  MSTORE <--> MUI
  POMO <--> EXTRAS
  MASTERY --> APP
  FOCUS --> APP
  APP <--> SYNC
```

### Hợp đồng kỹ thuật & Schema mở rộng (Tương thích ngược 100%)

#### 1. Hợp đồng `window.StudyOSMotion` & `studyos_motion_mode_v1` (Phase 1)
- Khóa lưu cục bộ theo máy: `studyos_motion_mode_v1` (`'auto' | 'full' | 'light' | 'off'`, mặc định `'auto'`). **Tuyệt đối không** đưa vào `state`, file `.json` xuất ra hay Firestore.
- Quy tắc `resolveEffectiveMode()`:
  - Nếu người dùng chọn tường minh `'full' | 'light' | 'off'` → dùng đúng giá trị đó.
  - Nếu `'auto'`: kiểm tra `window.matchMedia('(prefers-reduced-motion: reduce)').matches` → `'off'`; ngược lại nếu `window.innerWidth <= 960` → `'light'`; còn lại → `'full'`.
- Gắn `document.body.dataset.motion = 'full' | 'light' | 'off'`.
- API công khai trên `window.StudyOSMotion`:
  - `getMode()`, `setMode(mode)`, `resolveEffectiveMode()`
  - `toast(msg, { type: 'info'|'success'|'warn'|'error', durationMs: 2800|5000, undoLabel, onUndo })` (được `window.showToast(msg, opts)` ủy quyền, giữ nguyên tương thích 100% cho mọi lời gọi 1 tham số `showToast('...')` hiện có).
  - `initSlidingPills(containerEl, btnSelector)`
  - `animateCountUp(el, targetValue, { suffix, decimals, durationMs })`
  - `celebrate({ originEl, title, intensity })`

#### 2. Mở rộng `StudyOSMastery` (Phase 2 & Phase 3)
- **Phase 2 (Heatmap & Bulk)**:
  - `getHeatmapGroups(subObj, { kind, level, query })`: gom toàn bộ mục lá theo từng node cấp 1 (`subObj.topics`), trả về nhóm Chương/Sách kèm `metrics` và mảng `cells`.
  - `bulkUpdateNodes(subId, nodeIds, patch)` → `{ ok, updatedCount, skippedCount, previousSnapshot }`.
  - `bulkMoveNodes(subId, nodeIds, targetParentId)` → `{ ok, movedCount, skippedCount, previousSnapshot }`.
  - `restoreSubjectSnapshot(subId, topicsSnapshot)` → `{ ok }`.
- **Phase 3 (Goal & Pacing)**:
  - Bổ sung trường tùy chọn `goal` vào cấp **Môn học** (`subject.goal`) và cấp **Bộ đề** (`node.goal` với `nodeKind === 'exam_set'`):
    ```js
    goal: {
      targetScore: 18.5,          // number | null
      targetDeadline: '2027-01-26', // 'YYYY-MM-DD' | ''
      targetNote: ''              // string
    }
    ```
  - Nếu chưa đặt mục tiêu, không sinh field thừa (bảo toàn kích thước doc `mastery` dưới `MAX_DOC_BYTES = 850 KB`).
  - `setSubjectGoal(subId, goalPatch)`, `setNodeGoal(subId, nodeId, goalPatch)`, `getSuggestedDeadlineForSubject(subId)`, `computeGoalPacing({ subjectObj, nodeObj, exams })`.

#### 3. Mở rộng `state.pomodoro` & `window.StudyOSFocusBridge` (Phase 4 & Phase 5)
- Bổ sung vào `state.pomodoro.settings` (giá trị mặc định an toàn trong `ensurePomoState()`):
  ```js
  presets: [
    { id: 'pr_25', name: 'Sprint 25/5', focusMinutes: 25, breakMinutes: 5 },
    { id: 'pr_50', name: 'Chuẩn 50/10', focusMinutes: 50, breakMinutes: 10 },
    { id: 'pr_60', name: 'HSG 60/10',   focusMinutes: 60, breakMinutes: 10 },
    { id: 'pr_90', name: 'Deep 90/15',  focusMinutes: 90, breakMinutes: 15 }
  ],
  flowBreakRatio: 5,       // 4 | 5 | 6 (mặc định 1/5 thời gian Flow)
  clockStyle: 'ring',      // 'ring' | 'flip' | 'minimal'
  ambientTheme: 'default', // 'default' | 'aurora' | 'stars' | 'rain'
  ambientSound: {
    autoStopOnEnd: true,
    channels: { rain: 0, brown: 0, white: 0, wind: 0, tick: 0 } // 0..100, không tự phát khi load trang
  }
  ```
- Bổ sung `state.pomodoro.sessionLogs` (tối đa `MAX_SESSION_LOGS = 400` bản ghi cuốn chiếu, tự cắt bỏ bản ghi cũ nhất để giữ doc `pomodoro` luôn gọn nhẹ dưới `MAX_DOC_BYTES = 850 KB`):
  ```js
  {
    id: 'ses_...',
    isoDate: '2026-12-15',
    startedAt: 1765792800000,
    endedAt: 1765796400000,
    mode: 'focus' | 'flow' | 'exam',
    durationSec: 3600,
    distractions: 1,
    note: 'Xong 3 bài hệ phương trình đối xứng',
    targetLabel: 'Hệ phương trình & Đa thức',
    masteryRef: { subjectId: 'hsg', nodeId: 'st_...' } // hoặc null
  }
  ```
- `window.StudyOSFocusBridge` (do `pomodoro.js` expose cho `focus-extras.js`):
  - `getSnapshot()`: trả về `{ appMode, mode, running, remainingSec, flowElapsedSec, totalSec, clockText, label, distractions, examUrgent }`.
  - `toggleTimer()`, `resetTimer()`, `addFiveMinutes()`, `toggleZen()`.
  - `subscribe(listener)` / phát sự kiện `studyos:focus-tick` & `studyos:focus-session-end`.

#### 4. Quy ước phân tầng `z-index` toàn ứng dụng
- Nền app, lịch tuần & `#pomo-bg-layer`: `< 100`
- `.pomo-post-session-card` (trong stage Pomodoro): `24`
- `.ms-bulk-bar` (thanh hành động nổi Bottom): `420`
- `#studyos-mini-timer-bar` (Mini-Timer nổi fallback PiP trong app): `440` (luôn dưới Modal Stack!)
- `.pomo-music-popover`: `460`
- `StudyOSModalStack` (mọi `.modal-backdrop:not(.confirm-backdrop)`): từ `500` trở lên
- `#modal-confirm`: `950`
- Floating popovers (`.pt-popover`, popover Heatmap): `960`
- `#toast-stack` (Toast 2.0): `1000`
- `.pomo-confetti-canvas` (`pointer-events: none`): `1100`
- `#reminder-banner-stack`: `1200`

#### 5. Thứ tự tải Script cuối [`index.html`](../../index.html) (sau hoàn tất cả 6 Phase)
```html
<script src="calendar-layout.js?v=..."></script>
<script src="app.js?v=..."></script>
<script src="motion.js?v=..."></script>
<script src="mastery-store.js?v=..."></script>
<script src="hsg-sets-sync.js?v=..."></script>
<script src="resources.js?v=..."></script>
<script src="automation.js?v=..."></script>
<script src="tenschool.js?v=..."></script>
<script src="pomodoro.js?v=..."></script>
<script src="focus-extras.js?v=..."></script>
<script src="music.js?v=..."></script>
<script src="mastery.js?v=..."></script>
<script src="finance-store.js?v=..."></script>
<script src="finance.js?v=..."></script>
<script src="reminders.js?v=..."></script>
<script type="module" src="sync.js?v=..."></script>
```

---

## Quy ước bất biến xuyên suốt 6 Phase

1. **Không đổi khóa dữ liệu gốc**: Tuyệt đối giữ nguyên `STORAGE_KEY = 'studyos_2027_v1'` và toàn bộ các key gốc trong `state`. Mọi trường mới thêm vào `state.mastery` / `state.pomodoro` phải có giá trị mặc định an toàn khi đọc file `.json` cũ hoặc doc Firestore cũ.
2. **Tách biệt dữ liệu cục bộ theo máy**: `studyos_motion_mode_v1` (cùng API keys, `studyos_reminders_fired_v1`, `studyos_tenschool_secret_v1`) **tuyệt đối không** đẩy lên Firestore hay xuất ra `.json`.
3. **Cache-busting & Bảo mật DOM**: Luôn tăng `?v=N` trong [`index.html`](../../index.html) cho mọi CSS/JS mới hoặc đã sửa; luôn dùng `escapeHtml`, `normalizeUrl` + `rel="noopener noreferrer"`, `askConfirm`, `showToast`, `hardenVietnameseTextInputs` / `bindImeSafeInput`.
4. **Hiệu năng & Mobile `360px`**: Giữ 0 thanh cuộn ngang (`scrollWidth <= innerWidth`) trên `360×800`, 0 lỗi Console, và mọi vòng lặp animation (`stars` / `rain`) phải tự dừng khi rời tab Focus, tab trình duyệt ẩn hoặc `motionMode === 'off'`.

---

## Quy trình chuẩn khi chạy 1 Phase ở phiên chat mới

Mỗi lần mở phiên chat mới để thực hiện **Phase N**, AI phải làm đúng 6 bước:
1. Đọc [`AGENTS.md`](../../AGENTS.md) → [`docs/plans/megaplan-studyos-ux-focus-motion.md`](./megaplan-studyos-ux-focus-motion.md) → file `docs/plans/exp-phase-N-*.md` tương ứng.
2. Chỉ triển khai trọn vẹn đúng phạm vi **Phase N** (không làm lan sang Phase N+1).
3. Viết code sạch, tối ưu Desktop & Mobile `360px`, tăng `?v=...` trong [`index.html`](../../index.html) cho mọi CSS/JS vừa sửa.
4. Kiểm thử đầy đủ theo mục `Kế hoạch kiểm thử` của Phase N (`node --check`, Node unit test nếu có, HTTP server cục bộ trên Desktop `1280×800` + Mobile `360×800`, 0 lỗi Console).
5. Cập nhật [`AGENTS.md`](../../AGENTS.md) (file mới, quy tắc mới nếu có) và đánh dấu `- [x]` cho Phase N trong file này.
6. Tự động thực hiện trọn gói `git add` → `git commit` → `git push origin main`, rồi **in ra nguyên văn khung Prompt của Phase N+1** ở cuối câu trả lời (hoặc tổng kết toàn đợt khi hoàn tất Phase 6).
