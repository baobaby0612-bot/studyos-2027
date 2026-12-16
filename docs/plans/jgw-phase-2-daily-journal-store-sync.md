# Phase 2: Lõi Nhật ký hàng ngày (`journal-store.js`), Tự động tóm tắt ngày, Đồng bộ Firestore & Nhắc lịch `22:00`

- **Phạm vi**: Xây dựng kho dữ liệu Nhật ký hàng ngày [`journal-store.js`](../../journal-store.js) lưu độc lập tại `studyos_journal_v1` (có `tombstones` và `updatedAt`), bộ tự động tóm tắt dữ liệu học trong ngày (`computeDaySummary`), chuyển mục tiêu chưa xong sang ngày mai 1 chạm (`carryOverUnfinishedGoals`), tính Streak viết đều, tích hợp Xuất/Nhập `.json` tương thích ngược, đồng bộ Firestore (`journal_settings` + `journal` chia mảnh `<= 700 KB`), và tích hợp lịch + thông báo nhắc viết Nhật ký mặc định `22:00` (tự bỏ qua nếu hôm đó đã viết + hiện mốc trên Lịch tuần).
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành **Phase 1**.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 2 của lộ trình Mục tiêu ngày thông minh · Nhật ký cuối ngày · Widget & App Android StudyOS 2027 theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-journal-goals-widgets.md và docs/plans/jgw-phase-2-daily-journal-store-sync.md.
2. Triển khai trọn vẹn Phase 2:
   - Tạo journal-store.js (expose window.StudyOSJournal + module.exports) lưu tại localStorage key 'studyos_journal_v1' (tách khỏi state, có settings mặc định reminderEnabled: true, reminderTime: '22:00', showOnCalendar: true, skipIfWritten: true; tombstones; computeDaySummary; carryOverUnfinishedGoals; getStats streak; mergeRemote; getSyncSnapshot; exportData/importData).
   - Gắn journal-store.js vào index.html (sau goals-link.js, tăng ?v=... cho mọi file sửa/thêm).
   - Tích hợp Export/Import .json trong app.js (tương thích ngược 100% file cũ chưa có field journal) và vẽ mốc nhắc Nhật ký cố định trên Lịch tuần (.cal-event.journal-slot lúc reminderTime khi showOnCalendar = true).
   - Nâng cấp reminders.js & sw.js: thêm kind 'journal' vào getScheduleRemindersForDate(isoDate) dùng giờ reminderTime (mặc định 22:00), tự động bỏ qua nếu skipIfWritten && StudyOSJournal.isWritten(isoDate); bổ sung mục cài đặt "📔 Nhắc viết Nhật ký cuối ngày" trong #modal-reminder-settings; banner nổi hiện nút "📔 Viết ngay" & "⏰ +15p"; click notification nhảy thẳng tab journal đúng ngày (fallback mở tab Hôm nay nếu UI tab Nhật ký chưa nạp ở Phase 3).
   - Nâng cấp sync.js: đồng bộ Firestore 2 chiều doc journal_settings & journal (tự chia mảnh journal_c1.. <= 700 KB, áp dụng cơ chế tombstones/updatedAt giống finance_*).
3. Mở rộng scripts/test-goals-journal.mjs và kiểm thử đầy đủ: chạy node --check cho journal-store.js, reminders.js, app.js, sw.js, sync.js; chạy node scripts/test-goals-journal.mjs && node scripts/test-finance.mjs && node scripts/test-mastery-upgrade.mjs; chạy HTTP server cục bộ kiểm tra thực tế trên Desktop 1280×800 & Mobile 360×800 (mốc 22:00 trên Lịch tuần, #modal-reminder-settings đổi giờ nhắc, kiểm tra skipIfWritten khi tạo bản ghi thử qua console/API, Export/Import .json cũ và mới, 0 lỗi Console, 0 tràn ngang).
4. Cập nhật AGENTS.md (bổ sung journal-store.js, studyos_journal_v1, docs Firestore journal_settings & journal) và đánh dấu [x] Phase 2 trong docs/plans/megaplan-journal-goals-widgets.md.
5. Tự động git commit và git push origin main, rồi in nguyên văn Prompt mở phiên của Phase 3 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. **`window.StudyOSJournal` hoạt động độc lập, an toàn & không làm phình `state`**:
   - Dữ liệu lưu riêng ở `studyos_journal_v1` gồm `version: 1`, `settings`, `settingsUpdatedAt`, `tombstones`, `entries` (key `'YYYY-MM-DD'`).
   - `isWritten(isoDate)` trả về `true` khi entry tồn tại và có ít nhất 1 nội dung (`mood > 0` hoặc `goodThings`/`improvements`/`freeNote` không rỗng).
   - `computeDaySummary(isoDate)` tự tổng hợp chính xác số liệu từ `state.goals[isoDate]`, `state.exams`, `state.pomodoro.sessionLogs`, `state.tasks`.
   - `carryOverUnfinishedGoals(fromISO, toISO)` chuyển các mục tiêu chưa xong (có nội dung hoặc có `link`) sang `toISO`, chống trùng lặp theo `link` hoặc text chuẩn hóa, tôn trọng giới hạn `MAX_DAILY_GOALS = 8`, trả về snapshot trước đó để UI tạo Toast Undo 5s.
   - `getStats()` tính đúng `currentStreak`, `bestStreak`, `totalWritten`, `moodCounts30d`.
2. **Đồng bộ Cloud & Sao lưu JSON hoàn chỉnh**:
   - `sync.js` đồng bộ 2 chiều `journal_settings` và `journal` (chia mảnh `journal_c*` nếu `> 700 KB`), chống lặp theo `updatedAt`/`clientId`, tôn trọng `tombstones` khi xóa trang nhật ký.
   - Xuất/Nhập `.json` trong `app.js` giữ nguyên toàn bộ dữ liệu nhật ký, đồng thời nhập file `.json` cũ không báo lỗi.
3. **Nhắc viết Nhật ký cuối ngày (`22:00`) thông minh**:
   - Đến giờ `reminderTime` (mặc định `22:00`), hệ thống bắn thông báo (OS Notification + Banner nổi + Chuông) nhắc viết lại note ngày; **tự động bỏ qua không nhắc nếu hôm đó `isWritten(isoDate) === true`**.
   - Lịch tuần hiển thị mốc nhẹ cố định `.cal-event.journal-slot` vào khung giờ `reminderTime` (bật/tắt từ `#modal-reminder-settings`).

---

## Đặc tả kỹ thuật chi tiết

### 1. `[NEW] journal-store.js`
Bao trong IIFE `(function (root) { ... })(window);`, expose `window.StudyOSJournal` và `module.exports`:
- `JOURNAL_KEY = 'studyos_journal_v1'`, `EVENT_NAME = 'studyos:journal-changed'`.
- `MOOD_LEVELS`:
  1. `{ val: 1, icon: '😫', label: 'Rất mệt', color: '#f28b82' }`
  2. `{ val: 2, icon: '😕', label: 'Hơi đuối', color: '#ffab91' }`
  3. `{ val: 3, icon: '😐', label: 'Bình thường', color: '#fdd663' }`
  4. `{ val: 4, icon: '🙂', label: 'Ổn / Tốt', color: '#81c995' }`
  5. `{ val: 5, icon: '🔥', label: 'Bùng nổ', color: '#9f85f7' }`
- **Settings mặc định**: `{ reminderEnabled: true, reminderTime: '22:00', showOnCalendar: true, skipIfWritten: true }`. Chuẩn hóa `reminderTime` regex `/^([01]\d|2[0-3]):([0-5]\d)$/`.
- **CRUD & Helper**:
  - `getSettings()`, `updateSettings(patch)` (cập nhật `settingsUpdatedAt = Date.now()`, phát `studyos:journal-changed` & `studyos:reminders-updated`).
  - `getEntry(isoDate)`, `isWritten(isoDate)`, `saveEntry(isoDate, patch, opts)` (tự snapshot `summarySnapshot` nếu chưa có hoặc khi `opts.refreshSummary !== false`, gỡ khỏi `tombstones`, gán `updatedAt = Date.now()`, lưu và phát event).
  - `deleteEntry(isoDate)` (xóa khỏi `entries`, ghi `tombstones[isoDate] = Date.now()`).
  - `listEntries({ query, mood, limit })`: sắp xếp giảm dần theo `isoDate`, hỗ trợ lọc tiếng Việt chuẩn hóa NFC.
  - `getStats(todayISO)`: tính `currentStreak` (tính từ `todayISO`, nếu hôm nay chưa viết vẫn cho phép nối tiếp từ hôm qua để không gãy streak giữa ngày), `bestStreak`, `totalWritten`, `moodDistribution`.
  - `computeDaySummary(isoDate)`: trả về `{ goalsDone, goalsTotal, unfinishedGoalsCount, focusMinutes, focusSessions, distractions, examsCount, examsLabel, tasksDone, tasksTotal }`.
  - `carryOverUnfinishedGoals(fromISO, toISO)`: lấy các mục tiêu `!g.done && ((g.text && g.text.trim()) || g.link)` của `fromISO`, đẩy sang `toISO` (không chép đè nếu `toISO` đã có link trùng `nodeId/examId` hoặc text trùng chuẩn hóa, chèn vào các ô rỗng trước rồi mở thêm slot tới tối đa `8`), gọi `saveState()`.
  - `mergeRemote(parts)` & `getSyncSnapshot()`: hợp nhất `settings` theo `settingsUpdatedAt`, hợp nhất `tombstones`, hợp nhất từng `entry` theo `updatedAt` (bỏ qua entry bị tombstone mới hơn), phát event với `{ kind: 'remote' }` để `sync.js` không push ngược.
  - `exportData()` & `importData(raw)`: validate an toàn trước khi nạp.

### 2. `[MODIFY] reminders.js` & `[MODIFY] sw.js`
- **`reminders.js`**:
  - Trong `getScheduleRemindersForDate(isoDate, opts)`:
    - Đọc cài đặt từ `StudyOSJournal?.getSettings?.()` (nếu chưa có module thì bỏ qua an toàn).
    - Nếu `jCfg.reminderEnabled`: parse `reminderTime` thành `startMin` (`h * 60 + m`), `endMin = Math.min(1440, startMin + 30)`.
    - Kiểm tra `written = StudyOSJournal.isWritten(isoDate)`. Nếu `jCfg.skipIfWritten && written && !opts.includeDisabled` → không thêm vào danh sách bắn nhắc.
    - Thêm event `{ kind: 'journal', id: 'daily_journal', title: 'Viết Nhật ký cuối ngày', subject: 'other', isoDate, startMin, endMin, leadMinutes: 0, enabled: !written || !jCfg.skipIfWritten, isWritten: written, eventStartMs, triggerMs: eventStartMs, firedKey: 'journal:' + isoDate + ':' + jCfg.reminderTime }`.
  - Trong `renderFloatingBanner()` & `deliverReminderNotification()`:
    - Nếu `ev.kind === 'journal'`: tiêu đề `📔 Nhắc viết Nhật ký ngày`, nút chính là **`📔 Viết ngay`** (gọi `openJournalForDate(ev.isoDate)` nếu có, fallback chuyển tab `today`), nút **`⏰ +15p`** (`snoozeEvent(ev, 15 * 60000)`), nút **`✕`**.
  - Trong `#modal-reminder-settings`:
    - Thêm thẻ `.rem-section-card` **"📔 Nhắc viết Nhật ký cuối ngày"** gồm: công tắc bật/tắt nhắc Nhật ký, `<input type="time" id="rem-cfg-journal-time">` (mặc định `22:00`), checkbox **"Tự bỏ qua nếu hôm nay đã viết nhật ký"**, checkbox **"Hiện mốc nhắc trên Lịch tuần"**; mỗi thay đổi gọi `StudyOSJournal.updateSettings(...)`, `renderTodayPreviewList()`, và `renderCalendar?.()`.
  - Trong `handleNotificationNavigation(payload)`: nếu `payload.kind === 'journal'`, mở `window.openJournalForDate(payload.isoDate)` (hoặc `switchTab('journal')` / fallback `'today'`).

### 3. `[MODIFY] app.js` & `[MODIFY] style.css`
- **`app.js`**:
  - Trong `renderCalendar()`: cho từng ngày hiển thị, nếu `StudyOSJournal?.getSettings?.().showOnCalendar !== false`, thêm block `.cal-event.journal-slot` ở vị trí `reminderTime` (cao `26px`, `z-index: 8`, không tham gia kéo thả/overlap nặng hoặc render gọn cuối cột) hiển thị `📔 Nhật ký 22:00` (hoặc `📔 Đã viết ✓` nếu đã viết). Click vào gọi `window.openJournalForDate?.(iso)` (hoặc `switchTab('today')`).
  - Trong `btn-export-json` và `input-import-json`: nhúng/khôi phục `journal: StudyOSJournal.exportData()` tương thích ngược hoàn toàn.
- **`style.css`**:
  - Thêm style `.cal-event.journal-slot` (viền nét đứt tím pastel `--accent`, độ cao gọn, trạng thái `.is-written` xanh lá nhẹ `--sub-hoa` / `#81c995`).

### 4. `[MODIFY] sync.js`
- Thêm bộ đồng bộ `journal_settings` & `journal` (`journal_c1..` <= `700 KB`) theo đúng mẫu `startFinanceSync` / `pushFinanceToCloud`:
  - `JOURNAL_CHUNK_BYTES = 700 * 1024`, debounce `900ms` khi nghe `studyos:journal-changed` (bỏ qua `e?.detail?.kind === 'remote'`).
  - Đọc `journal_settings` và `journal` (gồm các mảnh `journal_c*`) trong `startCloudSync()`, gắn `onSnapshot` chống lặp theo `updatedAt` + `clientId`.
  - Bấm `#btn-sync-now` đẩy luôn cả `pushJournalToCloud()`.

---

## Kế hoạch kiểm thử (Verification)

1. **Kiểm tra tĩnh & Unit Test**:
   ```bash
   node --check journal-store.js && node --check reminders.js && node --check app.js && node --check sw.js && node --check sync.js
   node scripts/test-goals-journal.mjs && node scripts/test-finance.mjs && node scripts/test-mastery-upgrade.mjs
   ```
2. **Kiểm thử trình duyệt thực tế (`python3 -m http.server`) trên Desktop `1280×800` & Mobile `360×800`**:
   - Mở `Lịch tuần`: thấy mốc `📔 Nhật ký 22:00` trên các ngày.
   - Mở `🔔 Nhắc lịch` (`#modal-reminder-settings`): đổi giờ nhắc sang `21:45`, tắt/bật "Hiện mốc trên Lịch tuần", kiểm tra `Lịch sắp nhắc hôm nay` hiển thị đúng dòng `📔` và tự biến mất khỏi danh sách nhắc khi `StudyOSJournal.saveEntry(todayISO, { mood: 4, freeNote: 'Test' })` được gọi (`skipIfWritten = true`).
   - Kiểm tra **Xuất `.json` → Xóa `localStorage` → Nhập `.json`** khôi phục đầy đủ `studyos_journal_v1`, và nhập thử file `.json` cũ không có field `journal` vẫn thành công 100%.
   - Kiểm tra **0 lỗi Console** và **0 tràn ngang** trên `1280×800` & `360×800`.

---

## Quy trình hoàn tất Phase 2
1. Đảm bảo sạch file tạm (`git status`).
2. Cập nhật [`AGENTS.md`](../../AGENTS.md) (bổ sung `journal-store.js`, `studyos_journal_v1`, schema Firestore `journal_settings`/`journal`) và đánh dấu `- [x]` cho **Phase 2** trong [`docs/plans/megaplan-journal-goals-widgets.md`](./megaplan-journal-goals-widgets.md).
3. Tự động `git add`, `git commit` với thông điệp rõ nghĩa và `git push origin main`.
4. In lại nguyên văn khung **Prompt mở phiên của Phase 3** (copy từ [`jgw-phase-3-daily-journal-ui.md`](./jgw-phase-3-daily-journal-ui.md)) ở cuối câu trả lời.
