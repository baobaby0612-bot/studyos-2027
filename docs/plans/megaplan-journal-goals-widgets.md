# Megaplan: Mục tiêu ngày thông minh · Nhật ký cuối ngày · Widget & App Android StudyOS 2027 (6 Phases)

Tài liệu tổng hợp lộ trình nâng cấp **StudyOS 2027** (`baobaby0612-bot/studyos-2027`) gồm **3 trụ cột liên kết chặt chẽ** — giữ nguyên 100% tương thích ngược với dữ liệu cũ, cầu nối Kho Bộ Đề HSG, `StudyOSModalStack`, chống lỗi gõ tiếng Việt VNI, Dark Pastel và Mobile `360px`:

1. **Mục tiêu ngày thông minh & Đồng bộ 2 chiều với Chuyên đề / Đề thi ([`goals-link.js`](../../goals-link.js), [`app.js`](../../app.js), [`mastery.js`](../../mastery.js))**:
   - Giữ mặc định 3 ô mục tiêu mỗi ngày, hỗ trợ nút **`+ Thêm mục tiêu`** linh hoạt tối đa **8 mục tiêu/ngày** (đồng bộ tức thì giữa Tab `Hôm nay` và `Lịch tuần`).
   - Mỗi mục tiêu cho phép gắn tối đa **1 đối tượng** (`Chuyên đề` / `Đề thi` / `Bộ đề`) từ `state.mastery` hoặc `state.exams`, hiển thị trạng thái sống (`Vững`, `Tạm ổn`, `Chờ chấm`, điểm số thực tế) và nút thao tác 1 chạm (`▶ Focus`, `⏱ Thi`, `📝 Chấm`, `↗ Mở`).
   - **Đồng bộ 2 chiều thông minh**: Đề chấm xong hoặc Chuyên đề đạt `Vững (3)` / `Done` → tự động tích `✓` Mục tiêu ngày; ngược lại khi người dùng bấm tích `✓` Mục tiêu gắn Đề/Chuyên đề → hiện thanh gợi ý không chặn để chấm điểm nhanh hoặc nâng mức độ (có nút Bỏ qua).

2. **Nhật ký cuối ngày có nhắc lịch cố định & Thống kê đều đặn ([`journal-store.js`](../../journal-store.js), [`journal.js`](../../journal.js), [`reminders.js`](../../reminders.js), [`sync.js`](../../sync.js))**:
   - **Mẫu cuối ngày thông minh**: tự động tổng hợp dữ liệu ngày (Mục tiêu xong/chưa xong, Đề thi & điểm, tổng phút Focus & số lần phân tâm, việc Lịch hoàn thành) + Cảm xúc/Năng lượng 5 mức (`😫 😕 😐 🙂 🔥`) + 3 ô ngắn (*Làm tốt gì / Cần rút kinh nghiệm / Ghi chú tự do*) + nút **`→ Chuyển N mục tiêu chưa xong sang ngày mai`** 1 chạm kèm **Hoàn tác (Undo) 5 giây**.
   - **Hai điểm chạm mượt mà**: thẻ viết nhanh **`📔 Nhật ký hôm nay`** ngay trên Tab `Hôm nay` + tab riêng **`📔 Nhật ký`** trên Sidebar (Lịch tháng tô màu cảm xúc, Dòng thời gian, tìm kiếm VNI an toàn, lọc cảm xúc, KPI Streak viết đều).
   - **Nhắc viết cuối ngày (`22:00` mặc định)**: tự chỉnh giờ, hiện mốc nhắc cố định trên Lịch tuần (có công tắc bật/tắt), và **tự động bỏ qua không làm phiền nếu hôm đó đã viết nhật ký**.

3. **Widget màn hình chính Android đa kích thước & App Companion `.apk` ([`widget-bridge.js`](../../widget-bridge.js), [`widget-studio.js`](../../widget-studio.js), [`android-app/`](../../android-app/), [`.github/workflows/build-android-apk.yml`](../../.github/workflows/build-android-apk.yml))**:
   - **Trung tâm Widget Studio trên Web (`📱 Widget Android`)**: xem trước live bằng dữ liệu thật cả 4 loại widget theo 3 cỡ (*Nhỏ `2×2` / Vừa `4×2` / Lớn `4×4`*), tùy chỉnh nội dung từng widget, tải thẳng file `StudyOS-2027.apk` và kết nối 1 chạm (`studyos://pair?...`).
   - **App Android Kotlin nhẹ tự build trên GitHub Actions (`.apk`)**:
     - Mở toàn màn hình StudyOS Web qua **Chrome Custom Tabs** (giữ nguyên Google Sign-In, KaTeX, Focus Studio, Chi tiêu).
     - **4 Home Screen Widgets** (`resizeMode="horizontal|vertical"`, cấu hình riêng từng widget): (1) **Mục tiêu ngày** (tích `✓` trực tiếp ngoài màn hình chính), (2) **Lịch trình hôm nay**, (3) **Thời khóa biểu Tuần T2–CN**, (4) **Widget Tổng hợp tùy biến** (Đếm ngược + Mục tiêu + Lịch sắp tới + Nhật ký).
     - **Thông báo Native đúng giờ (`AlarmManager`)**: nhắc lịch học và nhắc viết Nhật ký `22:00` chuẩn giờ ngay cả khi đóng app/khóa màn hình (tự bỏ qua nếu hôm đó đã viết Nhật ký).

---

## Trạng thái

- [x] **Phase 1**: Mục tiêu ngày thông minh (3→8 mục) gắn Chuyên đề / Đề / Bộ đề & Đồng bộ 2 chiều ([`goals-link.js`](../../goals-link.js), [`goals-link.css`](../../goals-link.css), [`app.js`](../../app.js), [`mastery.js`](../../mastery.js), [`style.css`](../../style.css), [`mastery.css`](../../mastery.css), [`mobile.css`](../../mobile.css), [`index.html`](../../index.html), [`scripts/test-goals-journal.mjs`](../../scripts/test-goals-journal.mjs)) → [jgw-phase-1-smart-goals-mastery-link.md](./jgw-phase-1-smart-goals-mastery-link.md)
- [x] **Phase 2**: Lõi Nhật ký hàng ngày (`journal-store.js`), Tự động tóm tắt ngày, Đồng bộ Firestore (`journal*`) & Nhắc lịch `22:00` ([`journal-store.js`](../../journal-store.js), [`reminders.js`](../../reminders.js), [`app.js`](../../app.js), [`sw.js`](../../sw.js), [`sync.js`](../../sync.js), [`style.css`](../../style.css), [`index.html`](../../index.html), [`scripts/test-goals-journal.mjs`](../../scripts/test-goals-journal.mjs)) → [jgw-phase-2-daily-journal-store-sync.md](./jgw-phase-2-daily-journal-store-sync.md)
- [ ] **Phase 3**: Giao diện Nhật ký cuối ngày — Thẻ trên Tab `Hôm nay` & Tab riêng `📔 Nhật ký` ([`journal.js`](../../journal.js), [`journal.css`](../../journal.css), [`mastery.js`](../../mastery.js), [`app.js`](../../app.js), [`resources.js`](../../resources.js), [`mobile.css`](../../mobile.css), [`index.html`](../../index.html)) → [jgw-phase-3-daily-journal-ui.md](./jgw-phase-3-daily-journal-ui.md)
- [ ] **Phase 4**: Cầu nối Dữ liệu Widget Cloud (`widget_snapshot` / `widget_actions`), Deep-Link Router & Trung tâm Widget Studio trên Web ([`widget-bridge.js`](../../widget-bridge.js), [`widget-studio.js`](../../widget-studio.js), [`widget-studio.css`](../../widget-studio.css), [`sync.js`](../../sync.js), [`resources.js`](../../resources.js), [`mobile.css`](../../mobile.css), [`index.html`](../../index.html), [`scripts/test-widget-bridge.mjs`](../../scripts/test-widget-bridge.mjs)) → [jgw-phase-4-widget-bridge-studio.md](./jgw-phase-4-widget-bridge-studio.md)
- [ ] **Phase 5**: App Android Kotlin (`android-app/`), 4 Home Screen Widgets đa kích thước, Thông báo Native `AlarmManager` & GitHub Actions Build `.apk` ([`android-app/`](../../android-app/), [`.github/workflows/build-android-apk.yml`](../../.github/workflows/build-android-apk.yml)) → [jgw-phase-5-android-app-widgets-ci.md](./jgw-phase-5-android-app-widgets-ci.md)
- [ ] **Phase 6**: Kiểm tra tổng toàn diện toàn bộ hệ thống (Web + Mobile `360px` + Sync + Android CI/APK), Rà soát hồi quy & Sửa triệt để lỗi phát sinh → [jgw-phase-6-full-qa-stabilization.md](./jgw-phase-6-full-qa-stabilization.md)

---

## Các quyết định thiết kế đã chốt cùng chủ dự án

1. **Mục tiêu ngày linh hoạt (tối đa 8 mục, gắn tối đa 1 đối tượng/mục)**:
   - Giữ 3 ô mặc định để giao diện gọn như hiện tại, bấm `+ Thêm mục tiêu` mở thêm tối đa 8 mục/ngày.
   - Mỗi mục tiêu cho phép gắn 1 Chuyên đề, 1 Bộ đề hoặc 1 Đề thi từ `state.mastery` / `state.exams` và tương tác đồng bộ ở cả Tab `Hôm nay` lẫn `Lịch tuần`.
2. **Đồng bộ 2 chiều thông minh giữa Mục tiêu ngày ↔ Chuyên đề & Đề thi**:
   - Đề chấm xong (`pending === false` và có điểm) hoặc Chuyên đề chuyển lên `Vững (level === 3)` / `status === 'done'` → tự động đánh dấu `✓` Mục tiêu ngày tương ứng.
   - Khi người dùng bấm `✓` Mục tiêu có gắn Đề hoặc Chuyên đề → không tự ý ghi điểm hay ép đổi mức, mà hiện thanh gợi ý không chặn để thao tác nhanh (*Chấm điểm / Chờ chấm* với Đề, *Còn yếu / Tạm ổn / Vững* với Chuyên đề, kèm nút Bỏ qua).
3. **Nhật ký cuối ngày theo mẫu có cấu trúc + tự tóm tắt ngày**:
   - Tự kéo số liệu thật trong ngày (Mục tiêu, Đề thi, Focus, Lịch), chọn Cảm xúc/Năng lượng 5 mức, 3 khung ngắn (*Làm tốt / Cần rút kinh nghiệm / Ghi chú tự do*) và nút chuyển mục tiêu chưa xong sang ngày mai 1 chạm (có Undo 5s).
4. **Cả thẻ viết nhanh trên `Hôm nay` lẫn tab riêng `📔 Nhật ký` trên Sidebar**:
   - Viết nhanh ngay cuối ngày tại `Hôm nay` mà không cần chuyển tab; mở tab `📔 Nhật ký` để xem Lịch tháng cảm xúc, Dòng thời gian, tìm kiếm, lọc và theo dõi Streak.
5. **Nhắc viết Nhật ký mặc định `22:00` hằng ngày**:
   - Tự chỉnh giờ linh hoạt, hiện mốc nhắc cố định trên Lịch tuần (có thể ẩn/hiện), và **tự động bỏ qua không bắn nhắc nếu ngày đó đã viết nhật ký**.
6. **App Android `.apk` tự build bằng GitHub Actions + 4 Widget màn hình chính + Thông báo nền**:
   - Kiến trúc ghép nối 1 chạm (`studyos://pair?...`) đổi `refreshToken` qua Firestore REST API (không đòi hỏi cấu hình Firebase Console / SHA-1 thủ công).
   - 4 loại Widget Android (`Mục tiêu ngày tích ✓ trực tiếp`, `Lịch trình hôm nay`, `Thời khóa biểu tuần T2–CN`, `Widget Tổng hợp tùy biến`) đều cho phép kéo giãn tự do (`resizeMode="horizontal|vertical"`) và cấu hình nội dung riêng cho từng widget.

---

## Kiến trúc hệ sinh thái & Hợp đồng dữ liệu chung

```mermaid
flowchart TB
  subgraph GOALS["Tầng Mục tiêu thông minh (Phase 1)"]
    GL["goals-link.js + goals-link.css<br/>window.StudyOSGoalsLink · #modal-goal-link-picker<br/>Max 8 goals · Sync 2 chiều Chuyên đề & Đề"]
  end

  subgraph JOURNAL["Tầng Nhật ký & Nhắc cuối ngày (Phase 2 & 3)"]
    JSTORE["journal-store.js (window.StudyOSJournal)<br/>studyos_journal_v1 · Auto-Summary · Carry-Over · Tombstones"]
    JUI["journal.js + journal.css<br/>Thẻ trên Hôm nay · Tab 📔 Nhật ký · Lịch tháng & Timeline"]
    REM["reminders.js + sw.js<br/>Nhắc 22:00 · Skip-if-written · Mốc Lịch tuần"]
  end

  subgraph CORE["Lõi StudyOS Web & Đồng bộ"]
    APP["app.js · mastery.js · resources.js<br/>state.goals · Deep-link Router · JSON Backup"]
    SYNC["sync.js (Firestore users/{uid}/studyos/*)<br/>journal_settings · journal(_c*) · widget_snapshot · widget_actions"]
  end

  subgraph WIDGET_WEB["Tầng Cầu nối & Studio (Phase 4)"]
    WB["widget-bridge.js<br/>buildWidgetSnapshot (<80KB) · applyIncomingWidgetActions"]
    WS["widget-studio.js + widget-studio.css<br/>Live Preview 4×3 cỡ · Pairing Link"]
  end

  subgraph ANDROID["App Companion Android & CI (Phase 5)"]
    APP_AND["android-app/ (Kotlin + WorkManager + AlarmManager)<br/>4 Home Widgets (Tích ✓ goal) · Native 22:00 Alarm · Chrome Custom Tabs"]
    CI[".github/workflows/build-android-apk.yml<br/>JUnit + Build & Release StudyOS-2027.apk"]
  end

  GL <--> APP
  GL <--> JSTORE
  JSTORE <--> JUI
  JSTORE <--> REM
  APP <--> SYNC
  JSTORE <--> SYNC
  WB <--> SYNC
  WB <--> WS
  SYNC <-- "widget_snapshot (REST GET)\nwidget_actions (REST PATCH)" --> APP_AND
  APP_AND --> CI
```

### Hợp đồng kỹ thuật & Schema mở rộng (Tương thích ngược 100%)

#### 1. Mở rộng `state.goals[isoDate]` (Phase 1)
- Giữ nguyên key `state.goals` trong `studyos_2027_v1` và trong doc Firestore `calendar`.
- Mỗi ngày chứa tối thiểu `3` phần tử, tối đa `8` phần tử (`MAX_DAILY_GOALS = 8`):
  ```js
  {
    id: 'goal_m9abc1_xy',     // tự sinh an toàn nếu bản ghi cũ chưa có
    text: 'Làm xong Đề số 05',
    done: false,
    link: null /* hoặc {
      type: 'mastery_node' | 'exam',
      subjectId: 'hsg',
      nodeId: 'tp_...',      // có khi trỏ tới node trong state.mastery
      examId: 'ex_...',      // có khi trỏ tới đề trong state.exams
      nodeKind: 'topic' | 'exam_set' | 'exam',
      titleSnapshot: 'Đề số 05 — Sở TP.HCM',
      subjectColor: '#9f85f7'
    } */
  }
  ```
- Dữ liệu cũ `{ text: '...', done: false }` (chưa có `id` và `link`) được `normalizeGoalsForDate()` nâng cấp trong bộ nhớ mà không làm mất chữ hay trạng thái `done`.

#### 2. Kho dữ liệu Nhật ký `studyos_journal_v1` & Firestore `journal_*` (Phase 2)
- Lưu cục bộ tại `localStorage` key **`studyos_journal_v1`** (tách biệt khỏi `state`, giống `studyos_finance_v1` để thiết bị cũ không ghi đè mất nhật ký).
- Cấu trúc lưu trữ:
  ```js
  {
    version: 1,
    settings: {
      reminderEnabled: true,
      reminderTime: '22:00',  // HH:MM (00:00..23:59)
      showOnCalendar: true,
      skipIfWritten: true
    },
    settingsUpdatedAt: 0,
    tombstones: { /* 'YYYY-MM-DD': deletedTimestampMs */ },
    entries: {
      '2026-12-16': {
        isoDate: '2026-12-16',
        mood: 4,                // 1..5 (1=Rất mệt, 2=Hơi đuối, 3=Bình thường, 4=Tốt, 5=Bùng nổ), 0 nếu chưa chọn
        goodThings: '...',
        improvements: '...',
        freeNote: '...',
        summarySnapshot: {
          goalsDone: 2,
          goalsTotal: 3,
          focusMinutes: 115,
          distractions: 2,
          examsCount: 1,
          examsLabel: 'Đề 04 HSG (18.25/20)',
          tasksDone: 4,
          tasksTotal: 5
        },
        createdAt: 1765890000000,
        updatedAt: 1765890600000
      }
    }
  }
  ```
- **Firestore (`users/{uid}/studyos/`)**:
  - `journal_settings`: `{ settings, settingsUpdatedAt, tombstones, updatedAt, clientId }`
  - `journal` (+ `journal_c1`, `journal_c2`... nếu vượt `700 KB`): `{ items: [entry, ...], chunkCount, updatedAt, clientId }`
- **Sao lưu `.json` (`app.js`)**: Khi Export bổ sung `journal: StudyOSJournal.exportData()`; khi Import nếu file cũ không có `journal` thì giữ nguyên nhật ký cục bộ hoặc bỏ qua an toàn, nếu có thì gọi `StudyOSJournal.importData(imported.journal)`.

#### 3. Cầu nối Cloud cho Android Widget (`widget_snapshot` & `widget_actions`, Phase 4 & 5)
- **Tách quyền ghi tuyệt đối**:
  - **StudyOS Web chỉ ghi** `users/{uid}/studyos/widget_snapshot` (kích thước luôn `< 100 KB`, lược bỏ hoàn toàn `attachments[].dataUrl`, ghi chú dài hay cây `mastery` nặng):
    ```js
    {
      schemaVersion: 1,
      generatedAt: 1765890600000,
      timezoneOffsetMin: 420,
      clientId: 'dev_...',
      countdowns: { hsgDate: '2027-01-26', thptDate: '2027-06-11' },
      widgetStudio: {
        showSchoolTkb: true,
        showFixedTkb: true,
        showTasks: true,
        dashboardModules: ['countdown', 'goals', 'schedule', 'journal']
      },
      goalsByDate: { /* 7 ngày quanh hôm nay: { id, text, done, subjectColor, linkLabel } */ },
      fixedTkb: [ /* { id, dayOfWeek, startMin, endMin, title, subject } */ ],
      schoolPeriods: [ /* SCHOOL_PERIODS rút gọn */ ],
      schoolSchedule: { /* key '${dow}_${pid}': { name, kind } */ },
      schoolDayTasks: { /* 7 ngày */ },
      tasks: [ /* 14 ngày quanh hôm nay, không mang dataUrl */ ],
      journal: {
        reminderEnabled: true,
        reminderTime: '22:00',
        skipIfWritten: true,
        streak: 5,
        writtenDates: ['2026-12-15', '2026-12-16']
      },
      reminders: { enabled: true, defaultLeadMinutes: 15, schoolDefaultEnabled: false, notifyTasks: true, notifyFixedTkb: true }
    }
    ```
  - **App Android chỉ ghi** `users/{uid}/studyos/widget_actions` (cùng đọc `widget_snapshot` qua Firestore REST API):
    ```js
    {
      updatedAt: 1765890700000,
      actions: [
        { id: 'wa_...', type: 'toggle_goal', isoDate: '2026-12-16', goalId: 'goal_...', goalIndex: 0, done: true, createdAt: 1765890700000 }
      ]
    }
    ```
  - StudyOS Web lắng nghe `widget_actions`, chỉ xử lý các `action.id` chưa có trong `state.settings.appliedWidgetActionIds` (giữ tối đa `100` ID gần nhất), cập nhật `state.goals`, lưu `calendar` và phát lại `widget_snapshot` mới.

#### 4. Quy ước Deep-Link & Ghép nối
- **Web Deep-Link URL** (xử lý trong `resources.js`):
  - `?tab=today`
  - `?tab=calendar&view=day|3day|week&date=YYYY-MM-DD`
  - `?tab=journal&date=YYYY-MM-DD`
  - `?tab=mastery`
  - `?tab=pomodoro`
  - `?action=add-task`
- **Android Pairing Deep-Link**:
  - `studyos://pair?payload=<base64url({ uid, email, rt, apiKey, projectId })>`
  - `refreshToken` chỉ truyền qua Intent khi người dùng bấm nút ghép nối và lưu trong `EncryptedSharedPreferences` trên Android; **tuyệt đối không** lưu `refreshToken` vào `localStorage`, `state`, file `.json`, Firestore hay Git.

#### 5. Thứ tự tải CSS & Script trong [`index.html`](../../index.html) (sau hoàn tất cả 6 Phase)
- CSS (trước `mobile.css`): `style.css` → `pomodoro.css` → `motion.css` → `goals-link.css` → `journal.css` → `widget-studio.css` → `mobile.css` → `mastery.css` → `reminders.css` → `tenschool.css` → `finance.css`.
- Scripts cuối body:
  ```html
  <script src="calendar-layout.js?v=..."></script>
  <script src="app.js?v=..."></script>
  <script src="motion.js?v=..."></script>
  <script src="mastery-store.js?v=..."></script>
  <script src="hsg-sets-sync.js?v=..."></script>
  <script src="goals-link.js?v=..."></script>
  <script src="journal-store.js?v=..."></script>
  <script src="resources.js?v=..."></script>
  <script src="automation.js?v=..."></script>
  <script src="tenschool.js?v=..."></script>
  <script src="pomodoro.js?v=..."></script>
  <script src="focus-extras.js?v=..."></script>
  <script src="music.js?v=..."></script>
  <script src="mastery.js?v=..."></script>
  <script src="journal.js?v=..."></script>
  <script src="finance-store.js?v=..."></script>
  <script src="finance.js?v=..."></script>
  <script src="reminders.js?v=..."></script>
  <script src="widget-bridge.js?v=..."></script>
  <script src="widget-studio.js?v=..."></script>
  <script type="module" src="sync.js?v=..."></script>
  ```

---

## Quy ước bất biến xuyên suốt 6 Phase

1. **Tương thích ngược 100%**: Không đổi `STORAGE_KEY = 'studyos_2027_v1'` hay xóa field gốc của `state`; mọi file `.json` xuất từ phiên bản cũ và mọi dữ liệu cũ trên Firestore đều phải đọc lên mượt mà không lỗi.
2. **Bảo mật tuyệt đối khóa cá nhân & token**: Không bao giờ ghi `refreshToken`, `studyos_gemini_api_key`, `studyos_tenschool_secret_v1`, `studyos_reminders_fired_v1`, `studyos_motion_mode_v1` vào `state`, file `.json` export, Firestore hay Git.
3. **An toàn DOM, VNI & `StudyOSModalStack`**: Mọi text người dùng nhập phải qua `escapeHtml(...)`; mọi modal mới (`#modal-goal-link-picker`, `#modal-widget-studio`) đăng ký qua `StudyOSModalStack`; mọi ô nhập tiếng Việt áp dụng `hardenVietnameseTextInputs(...)` & `bindImeSafeInput(...)` chống lỗi VNI.
4. **Cache-busting & Mobile `360px`**: Mọi CSS/JS mới hoặc đã sửa đều phải tăng `?v=...` trong [`index.html`](../../index.html); giữ `0` lỗi Console và `scrollWidth <= innerWidth` trên `360×800`.

---

## Quy trình chuẩn khi chạy 1 Phase ở phiên chat mới

Mỗi lần mở phiên chat mới để thực hiện **Phase N**, AI phải làm đúng 6 bước:
1. Đọc [`AGENTS.md`](../../AGENTS.md) → [`docs/plans/megaplan-journal-goals-widgets.md`](./megaplan-journal-goals-widgets.md) → file `docs/plans/jgw-phase-N-*.md` tương ứng.
2. Chỉ triển khai trọn vẹn đúng phạm vi **Phase N** (không làm lan sang Phase N+1).
3. Viết code sạch, tối ưu Desktop & Mobile `360px`, tăng `?v=...` trong [`index.html`](../../index.html) cho mọi CSS/JS vừa sửa.
4. Kiểm thử đầy đủ theo mục `Kế hoạch kiểm thử` của Phase N (`node --check`, Node unit test, HTTP server cục bộ trên Desktop `1280×800` + Mobile `360×800`, 0 lỗi Console, 0 tràn ngang; riêng Phase 5 & 6 kiểm tra cả GitHub Actions build `.apk`).
5. Cập nhật [`AGENTS.md`](../../AGENTS.md) (file mới, key mới, trạng thái mới) và đánh dấu `- [x]` cho Phase N trong file này.
6. Tự động thực hiện trọn gói `git add` → `git commit` → `git push origin main`, rồi **in ra nguyên văn khung Prompt của Phase N+1** ở cuối câu trả lời (hoặc báo cáo tổng kết toàn đợt khi hoàn tất Phase 6).
