# Phase 5: Đồng bộ 2 chiều với Ngân hàng đề HSG Toán (B1 — Sửa cả 2 Repo)

- **Phạm vi**: Kết nối trực tiếp **2 chiều** giữa [`studyos-2027`](../../) và repo chị em [`hsg_toan_tphcm`](../../../hsg_toan_tphcm) trên cùng dự án Firebase `studyos-2027-9e79b`:
  1. `hsg_toan_tphcm` → `studyos-2027`: Gửi thống kê tiến độ 6 chuyên đề HSG (`topicSummary` trong `hsg_progress`) hiển thị ngay trên tab **Hôm nay** & **Chuyên đề** (kèm nút đồng bộ vào danh sách chuyên đề HSG).
  2. `hsg_toan_tphcm` → `studyos-2027`: Nút **`↗ Gửi kết quả sang StudyOS`** ngay trong Trình tạo đề thi thử HSG, đẩy qua document trung gian `hsg_exam_inbox` (hoặc fallback qua URL `?quickAdd=exam` nếu chưa đăng nhập Google) để tự động nhập vào **Bảng luyện đề** của StudyOS.
- **Repo thay đổi**: **CẢ HAI REPO** (`/home/antigravity/baobaby0612-bot/hsg_toan_tphcm` và `/home/antigravity/baobaby0612-bot/studyos-2027`).
- **Điều kiện tiên quyết**: Đã hoàn thành Phase 1 & Phase 2 (và đọc thêm `/home/antigravity/baobaby0612-bot/hsg_toan_tphcm/AGENTS.md`).

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 5 theo đúng tài liệu dự án (lưu ý Phase này sửa CẢ HAI REPO):
1. Đọc AGENTS.md, docs/plans/megaplan-studyos-upgrade.md, docs/plans/phase-5-hsg-cross-app-sync.md ở repo studyos-2027 VÀ đọc AGENTS.md ở repo ../hsg_toan_tphcm.
2. Triển khai trọn vẹn Phase 5 trên cả hai repo:
   - hsg_toan_tphcm: cập nhật js/storage.js, js/sync.js, js/mock-exam.js, index.html (topicSummary, hsg_exam_inbox, nút & mini-modal Gửi kết quả sang StudyOS, tăng ?v=...).
   - studyos-2027: cập nhật sync.js, resources.js, mastery.js, mastery.css, app.js, index.html (đọc hsg_progress, tự nhập hsg_exam_inbox + ?quickAdd=exam, widget HSG ở Hôm nay & Chuyên đề, tăng ?v=...).
3. Kiểm thử node --check cho mọi file JS đã sửa ở cả 2 repo và chạy HTTP server cục bộ test luồng đẩy URL ?quickAdd=exam + giao diện Hôm nay/Chuyên đề trên Desktop + Mobile 360px.
4. Cập nhật AGENTS.md của CẢ HAI REPO nếu có file/doc mới và đánh dấu [x] Phase 5 trong studyos-2027/docs/plans/megaplan-studyos-upgrade.md.
5. Tự động git commit và git push origin main ở CẢ HAI REPO (studyos-2027 và hsg_toan_tphcm), sau đó in lại Prompt mở phiên cho Phase 6 ở cuối câu trả lời.
```

---

## Hợp đồng dữ liệu dùng chung trên Firebase (`studyos-2027-9e79b`)

Hai ứng dụng dùng chung collection `users/{uid}/studyos/`:

### 1. Bổ sung vào `users/{uid}/studyos/hsg_progress` (tương thích ngược)
Giữ nguyên mọi trường cũ (`problemStatus`, `problemNotes`, `mockExamCounter`, `customExamsJson`, `currentMockExamIds`, `updatedAt`, `clientId`), bổ sung thêm:
```js
topicSummary: {
  totalDone: 45,
  totalReview: 12,
  totalProblems: 135,
  topics: [
    { id: 'cd1', shortName: '1. Dãy số & CSC - CSN', done: 8, review: 2, total: 22 },
    { id: 'cd2', shortName: '2. Khảo sát hàm & Tối ưu', done: 10, review: 1, total: 25 }
    // đủ cd1..cd6 theo thứ tự TOPICS
  ]
}
```

### 2. Document trung gian mới: `users/{uid}/studyos/hsg_exam_inbox`
Tuyệt đối **KHÔNG** ghi thẳng từ `hsg_toan_tphcm` vào `users/{uid}/studyos/exams` để tránh race condition ghi đè. Dùng hộp thư trung gian:
```js
{
  items: [
    {
      inboxId: 'hsgexp_1733300000_ab12',
      createdAt: 1733300000000,
      name: 'Đề thi thử HSG TP.HCM số 04',
      date: '2026-12-04',
      duration: 120,
      pending: false,
      estimatedScore: null,
      questions: [
        { num: 1, max: 4, score: 3.5, note: 'Câu 1 (cd1): Sai trường hợp n=1' },
        { num: 2, max: 4, score: 4,   note: '' }
        // ... tối đa 6 câu thang 4-4-3-3-3-3
      ],
      topics: 'Dãy số & CSC - CSN, Khảo sát hàm & Tối ưu',
      comment: 'Cần luyện thêm phần trình bày Câu 4.'
    }
  ],
  updatedAt: 1733300000000,
  clientId: 'hsg_...'
}
```
- Giữ tối đa **20 phần tử mới nhất** trong `items` (`items.slice(-20)`) để kích thước doc luôn rất nhỏ (< 20 KB).
- Bên `studyos-2027` ghi nhận các `inboxId` đã nhập vào `state.settings.importedHsgInboxIds` (cũng cắt giữ 60 ID gần nhất) VÀ kiểm tra `state.exams.some(e => e.hsgInboxId === item.inboxId)`. Nhờ vậy nếu bạn xóa một đề đã nhập, lần sync sau **không bị tự nhập lại**!

---

## Chi tiết thay đổi — Repo 1: `hsg_toan_tphcm`

### 1. `[MODIFY] hsg_toan_tphcm/js/storage.js`
- Thêm hàm `computeHsgTopicSummary()`:
  ```js
  function computeHsgTopicSummary() {
    if (typeof TOPICS === 'undefined' || typeof PROBLEMS === 'undefined') return null;
    const topics = TOPICS.map((t) => {
      const list = PROBLEMS.filter((p) => p.topic === t.id);
      const done = list.filter((p) => problemStatus[p.id] === 'done').length;
      const review = list.filter((p) => problemStatus[p.id] === 'review').length;
      return { id: t.id, shortName: t.shortName, done, review, total: list.length };
    });
    const totalDone = PROBLEMS.filter((p) => problemStatus[p.id] === 'done').length;
    const totalReview = PROBLEMS.filter((p) => problemStatus[p.id] === 'review').length;
    return { totalDone, totalReview, totalProblems: PROBLEMS.length, topics };
  }
  ```
- Đưa `topicSummary: computeHsgTopicSummary()` vào object trả về của `window.getSyncState()`.

### 2. `[MODIFY] hsg_toan_tphcm/js/sync.js`
- Trong `buildProgressPayload(state)`: bổ sung `topicSummary: state.topicSummary || null`.
- Thêm `window.isHsgCloudSignedIn = () => Boolean(currentUser && db);`.
- Thêm `window.pushExamToStudyOSInbox = async (examItem) => { ... }`:
  - Đọc `getDoc(getUserDocRef('hsg_exam_inbox'))`, lấy mảng `items` hiện có, ghép `examItem` (loại trùng `inboxId`), giữ `.slice(-20)`, rồi ghi lại bằng `setDoc(getUserDocRef('hsg_exam_inbox'), { items, updatedAt: Date.now(), clientId: CLIENT_ID })`.

### 3. `[MODIFY] hsg_toan_tphcm/index.html` & `js/mock-exam.js`
- Trong `#exam-generator-modal` (cạnh nút `Đã làm xong` ở dòng ~437), thêm nút:
  ```html
  <button onclick="openSendExamToStudyOSModal()" class="btn-ghost btn-sm sky-outline" title="Gửi điểm hoặc trạng thái chờ chấm sang Bảng luyện đề StudyOS 2027">
    <i class="fa-solid fa-paper-plane"></i> Gửi sang StudyOS
  </button>
  ```
- Tạo modal `#hsg-export-studyos-modal` (inject qua JS hoặc viết gọn trong `index.html`):
  - Tên đề mặc định: nếu đang mở đề tự soạn dùng tên đề tự soạn, ngược lại dùng `Đề thi thử HSG TP.HCM số ${String(mockExamCounter || 1).padStart(2, '0')}`.
  - Thời gian làm thực tế (phút): tự tính từ đồng hồ 120p (`Math.max(1, Math.round((7200 - timerSeconds) / 60))` nếu `timerSeconds < 7200`, ngược lại mặc định `120`).
  - Checkbox `Chưa có điểm (Lưu Chờ chấm ở StudyOS)` (kèm ô Tự ước lượng).
  - Bảng điểm 6 câu chuẩn thang `4 - 4 - 3 - 3 - 3 - 3` (tự điền tên bài toán tương ứng từ `currentMockExam[i]` để khi có câu mất điểm sẽ tự gợi ý ghi chú `Câu i (cdX): ...`).
  - Ô nhận xét chung + tùy chọn `Đánh dấu 6 bài trong đề này là "Cần xem lại" / "Đã làm"`.
- Khi bấm **Gửi sang StudyOS**:
  - Tạo object `inboxItem` với `inboxId: 'hsgexp_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6)`.
  - Nếu `window.isHsgCloudSignedIn?.()` là `true`: gọi `await window.pushExamToStudyOSInbox(inboxItem)` → hiện toast thành công *"Đã gửi đề sang StudyOS 2027!"*.
  - Nếu **chưa đăng nhập Google**: nén payload gọn nhẹ (`name`, `date`, `duration`, `pending`, `estimatedScore`, `questions`, `topics`, `comment`) thành Base64/JSON URL-safe và mở `https://baobaby0612-bot.github.io/studyos-2027/?quickAdd=exam&data=...` (hoặc path tương đối nếu đang test local? Dùng `https://baobaby0612-bot.github.io/studyos-2027/` mặc định trên production).
- Tăng `?v=...` cho `js/storage.js`, `js/mock-exam.js`, `js/sync.js` trong `hsg_toan_tphcm/index.html`.

---

## Chi tiết thay đổi — Repo 2: `studyos-2027`

### 1. `[MODIFY] studyos-2027/sync.js`
- Thêm listener trong `startCloudSync()`:
  - **Đọc tiến độ HSG (`hsg_progress`)**:
    - Gọi `getDoc(getUserDocRef('hsg_progress'))` và đăng ký `onSnapshot(getUserDocRef('hsg_progress'), ...)`.
    - Khi có dữ liệu: gán `window.hsgRemoteProgress = data` (lưu cache nhẹ vào `state.settings.hsgTopicSummaryCache = data.topicSummary` để khi reload offline vẫn thấy số liệu gần nhất!), rồi phát `window.dispatchEvent(new CustomEvent('studyos:hsg-synced'))`.
  - **Nhập tự động từ `hsg_exam_inbox`**:
    - Tạo hàm `processHsgExamInbox(data)`:
      - Đảm bảo `Array.isArray(state.settings.importedHsgInboxIds)`.
      - Duyệt `data.items`: nếu `!item.inboxId` bỏ qua; nếu đã có trong `importedHsgInboxIds` hoặc `state.exams.some(e => e.hsgInboxId === item.inboxId)` thì bỏ qua.
      - Ngược lại tạo bản ghi `exam` chuẩn cấu trúc StudyOS (`subject: 'hsg'`, `categoryId: getDefaultCategoryIdForSubject('hsg')`, `scoring: { mode: 'hsg', questions: ... }`, `totalScore`, `maxScore: 20`, `hsgInboxId: item.inboxId`).
      - Đẩy vào `state.exams`, ghi `item.inboxId` vào `importedHsgInboxIds` (cắt giữ 60 ID cuối), gọi `saveState()` (chỉ đẩy doc `exams` và `calendar/settings`), gọi `renderExamsTable()`, `renderMistakes()`, `renderAnalytics()`, và `showToast("Đã nhận đề thi thử từ Ngân hàng đề HSG Toán!")`.

### 2. `[MODIFY] studyos-2027/resources.js` & `app.js`
- Trong `handleQuickAddFromUrl()` của `resources.js`:
  - Hỗ trợ thêm trường hợp `quickAdd === 'exam'`: parse param `data` (JSON/UTF-8 Base64 an toàn), xóa query khỏi URL, chuyển sang tab `'exams'`, gọi `openExamModal(null, { subject: 'hsg', name, duration, date, pending, estimatedScore, scoring, topics, comment })`.
- Trong `openExamModal(exam, preset)` của `app.js`:
  - Cho phép `preset` truyền thêm `date`, `scoring`, `topics`, `comment`, `pending`, `estimatedScore` (để nhận đầy đủ từ `?quickAdd=exam`!).

### 3. `[MODIFY] studyos-2027/mastery.js` & `mastery.css`
- **Widget trên Tab Hôm nay (`renderTodayDashboard`)**:
  - Đọc `const hsgSummary = window.hsgRemoteProgress?.topicSummary || state.settings?.hsgTopicSummaryCache;`.
  - Nếu có `hsgSummary`: hiển thị thẻ nhỏ gọn `.today-hsg-card` với số `totalDone / totalProblems` bài đã thành thạo, `totalReview` bài cần xem lại, thanh tiến độ màu `--sub-hsg`, và link `Mở Ngân hàng đề ↗`.
- **Panel 6 chuyên đề HSG trên Tab Chuyên đề (`renderMastery`)**:
  - Khi `activeMasterySubId === 'hsg'` và có `hsgSummary`: hiển thị khối thu gọn phía trên danh sách chuyên đề hiện tiến độ 6 chuyên đề `cd1`–`cd6` từ Ngân hàng đề HSG, kèm nút **`↻ Đồng bộ 6 chuyên đề vào danh sách bên dưới`**.
  - Khi bấm đồng bộ: đối chiếu 6 chuyên đề chuẩn `cd1`–`cd6` vào `state.mastery` (mục `hsg`), nếu chưa có thì thêm mới, nếu có rồi thì cập nhật ghi chú tiến độ (`X/Y bài xong`) và tính mức độ tương ứng (`0% → 0`, `< 50% → 1`, `< 85% → 2`, `>= 85% → 3`) nếu chuyên đề đó chưa có `subtopics` chi tiết.
- Lắng nghe `window.addEventListener('studyos:hsg-synced', ...)` để tự cập nhật UI ngay lập tức.

### 4. `[MODIFY] studyos-2027/index.html`
- Tăng `?v=...` cho `app.js`, `resources.js`, `mastery.js`, `mastery.css`, `sync.js`.

---

## Cạm bẫy & Edge cases cần tránh

1. **Không bao giờ ghi đè `studyos/exams` từ `hsg_toan_tphcm`**: Luôn đi qua `hsg_exam_inbox` và để `studyos-2027` là bên duy nhất quản lý ghi vào `studyos/exams`.
2. **Xóa đề đã nhận ở StudyOS không được tự mọc lại**: Nhờ lưu `state.settings.importedHsgInboxIds`, khi user xóa một đề vừa nhận từ inbox, lần sau `onSnapshot` không nhập trùng lại nữa.
3. **Tính `totalScore` cho đề HSG có thể khác 20 nếu người dùng đổi max câu**: Luôn tính `maxScore = sum(q.max)` và `totalScore = sum(q.score)` giống hàm `calcDraftTotal('hsg', scoring)` trong `app.js`.
4. **Cả hai repo phải được commit & push cùng lúc**: Nếu đẩy `hsg_toan_tphcm` mà quên `studyos-2027` thì nút gửi sang StudyOS sẽ không nhận được.

---

## Kế hoạch kiểm thử (Verification)

1. **Cú pháp JS ở cả 2 repo**:
   ```bash
   node --check /home/antigravity/baobaby0612-bot/hsg_toan_tphcm/js/storage.js
   node --check /home/antigravity/baobaby0612-bot/hsg_toan_tphcm/js/mock-exam.js
   node --check /home/antigravity/baobaby0612-bot/hsg_toan_tphcm/js/sync.js
   node --check /home/antigravity/baobaby0612-bot/studyos-2027/sync.js
   node --check /home/antigravity/baobaby0612-bot/studyos-2027/mastery.js
   node --check /home/antigravity/baobaby0612-bot/studyos-2027/resources.js
   node --check /home/antigravity/baobaby0612-bot/studyos-2027/app.js
   ```
2. **Kiểm thử luồng không cần đăng nhập (Local HTTP Server)**:
   - Mở `hsg_toan_tphcm` trên local server → mở Trình tạo đề thi thử → bấm **`↗ Gửi sang StudyOS`** → thử nhập điểm 6 câu (VD `4, 3.5, 3, 2, 3, 1.5` = `17.0/20`) → kiểm tra tạo payload hợp lệ (có thể test URL `?quickAdd=exam&data=...` trực tiếp trên `studyos-2027` local server để xác nhận `#modal-exam` bật lên với đúng tên đề, thời gian, 6 câu điểm chi tiết!).
   - Kiểm tra giả lập `window.hsgRemoteProgress` trong Console của `studyos-2027` + phát `studyos:hsg-synced` → xác nhận widget HSG hiện trên Tab Hôm nay & Tab Chuyên đề (`hsg`), bấm nút Đồng bộ 6 chuyên đề hoạt động chuẩn.
   - Kiểm tra Mobile `360px` ở cả 2 app: nút không tràn modal, 0 lỗi Console.
