# Phase 3: Deep-link 1 chạm 2 chiều & Nâng cấp UI Kho Bộ Đề Riêng trên `hsg_toan_tphcm` (Cả 2 Repo)

- **Phạm vi**: Hoàn thiện trải nghiệm kết nối trực tiếp hai chiều trên trình duyệt:
  1. `studyos-2027` → `hsg_toan_tphcm`: nhận URL deep-link `?workspace=exam-sets&set=...&exam=...&tab=exam|answer&action=view|print` (cả khi load từ local lẫn chờ Cloud Sync tải xong), tự bật Kho Bộ Đề Riêng, chọn đúng Bộ đề, mở Trình xem Đề/Đáp án hoặc kích hoạt In/Xuất PDF ngay.
  2. Nâng cấp Kho Bộ Đề Riêng (`hsg_toan_tphcm`): giao diện chỉnh **Thang điểm & Cấu trúc đề linh hoạt** cấp Bộ đề (`⚙ Thang điểm`) & cấp từng đề (`✎ Chấm chi tiết`), bỏ hoàn toàn chữ `/20` cứng, hiển thị huy hiệu thống kê ngược từ StudyOS (`🎯 Focus`, `⏳ Chờ chấm`, `⚠ Lỗi sai`, `📅 Lịch hẹn`) và nút **`↗ Mở trên StudyOS`**.
  3. `hsg_toan_tphcm` → `studyos-2027`: nâng cấp `resources.js` xử lý `?openHsgSet=...&openHsgExam=...&action=detail|grade|timer` và nâng cấp `?quickAdd=exam` nhận trọn cấu trúc linh hoạt + `hsgSyncRef` chống trùng.
- **Repo thay đổi**: **CẢ HAI REPO** (`hsg_toan_tphcm` và `studyos-2027`).
- **Điều kiện tiên quyết**: Đã hoàn thành Phase 1 và Phase 2.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 3 của lộ trình Đồng bộ 2 chiều Kho Bộ Đề Riêng HSG ↔ Hệ sinh thái StudyOS 2027:
1. Đọc AGENTS.md ở studyos-2027, ../hsg_toan_tphcm/AGENTS.md, docs/plans/megaplan-hsg-exam-sets-ecosystem.md và docs/plans/hsg-sync-phase-3-deeplink-hsg-ui.md.
2. Triển khai trọn vẹn đúng phạm vi Phase 3 ở CẢ HAI REPO:
   - hsg_toan_tphcm (js/app.js, js/exam-sets-ui.js, js/exam-sets-store.js, css/exam-sets.css, css/mobile.css, index.html):
     * Xử lý deep-link ?workspace=exam-sets&set=...&exam=...&tab=...&action=... (hỗ trợ cả mở ngay và deferred đợi Cloud Sync xong).
     * Modal ⚙ Thang điểm mặc định cho Bộ đề (#es-scoring-template-modal) & Modal ✎ Chấm chi tiết từng câu/phần cho từng đề (#es-detailed-grade-modal), thay toàn bộ /20 cứng bằng /maxScore động.
     * Hiển thị huy hiệu StudyOS trên thẻ đề & Viewer (🎯 Focus, ⏳ Chờ chấm, ⚠ Lỗi sai, 📅 Lịch hẹn), nút "↗ Mở trên StudyOS", và nâng cấp #es-send-studyos-modal gửi kèm hsgSyncRef + cấu trúc linh hoạt.
   - studyos-2027 (resources.js, index.html):
     * Xử lý ?openHsgSet=...&openHsgExam=...&action=detail|grade|timer (hỗ trợ deferred sau cloud sync) và nâng cấp ?quickAdd=exam nhận scoring linh hoạt + hsgSyncRef.
   - Tăng ?v=... trong index.html của CẢ HAI REPO.
3. Kiểm thử node --check cho mọi file JS đã sửa, chạy HTTP server cục bộ test deep-link 2 chiều, thang điểm linh hoạt & mobile responsive (390×844 / 360×800), đảm bảo 0 lỗi Console và 0 tràn ngang.
4. Cập nhật AGENTS.md (nếu có điểm mới) và đánh dấu [x] Phase 3 trong studyos-2027/docs/plans/megaplan-hsg-exam-sets-ecosystem.md.
5. Tự động git commit và git push origin main ở CẢ HAI REPO, rồi in sẵn khung Prompt mở phiên Phase 4 ở cuối câu trả lời.
```

---

## Chi tiết thay đổi — Repo 1: `hsg_toan_tphcm`

### 1. `[MODIFY] hsg_toan_tphcm/js/app.js` & `js/exam-sets-ui.js`
- **Bộ nhận Deep-link (`handleExamSetsDeepLink`)**:
  - Đọc `URLSearchParams(window.location.search)` khi khởi động `initApp()` / `initExamSetsUI()`:
    - Tham số: `workspace`, `set`, `exam`, `tab` (`'exam' | 'answer'`), `action` (`'view' | 'print'`).
  - Hàm `resolveExamSetsDeepLink(params)`:
    - Nếu `workspace !== 'exam-sets'` và không có `set` → bỏ qua.
    - Chuyển sang view Kho Bộ Đề Riêng (`switchWorkspaceMode('exam-sets')`).
    - Nếu bộ đề `set` đã tồn tại trong `getVisibleExamSets()`:
      - Chọn `esSelectSet(set)`.
      - Nếu có `exam` hợp lệ:
        - Nếu `action === 'print'`: gọi `esExportSingleExamPdf(set, exam, 'print', tab === 'answer' ? 'answer' : 'exam')` (hoặc mở viewer nếu thiếu file PDF để hiện ngay banner Gắn lại PDF 1-click!).
        - Ngược lại: gọi `esOpenExamViewer(set, exam)` và chuyển tab `esSwitchViewerTab(tab === 'answer' ? 'answer' : 'exam')`.
      - Xóa query khỏi thanh địa chỉ bằng `history.replaceState(...)`, clear `window.__pendingExamSetDeepLink`.
    - Nếu chưa tìm thấy (VD mở từ link trên máy mới chưa kéo cloud xong): lưu vào `window.__pendingExamSetDeepLink = params`, hiển thị toast *"Đang tải dữ liệu Bộ đề từ đám mây..."* và gắn hook chạy lại ngay trong `mergeRemoteExamSets()` (ở `js/exam-sets-store.js`) khi có dữ liệu về.
- **Thang điểm linh hoạt & Chấm chi tiết trên Kho Bộ Đề Riêng**:
  - Trên header `.es-progress-card` (`es-set-tools`), thêm nút **`⚙ Thang điểm`**: mở modal **`#es-scoring-template-modal`** cho phép chọn Preset (`HSG TP.HCM 6 câu 4-4-3-3-3-3`, `5 câu 20đ`, `7 câu 20đ`, `Thang 10`, `TN + TL`, `Tùy chỉnh`), sửa/thêm/bớt từng câu/phần, chỉnh `Thời gian làm mặc định (phút)` của Bộ đề, và tùy chọn *"Áp dụng thang điểm mới cho các đề chưa chấm"*.
  - Trên từng thẻ đề (`.es-score-box`) và Viewer (`#es-viewer-score`):
    - Thay nhãn tĩnh `/20` và thuộc tính `max="20"` bằng `/${exMax}` và `max="${exMax}"` lấy từ `getExamEffectiveMaxScore(set, ex)`.
    - Thống kê bộ đề trên `.es-progress-card`: hiển thị `ĐTB` kèm thang điểm hoặc `ĐTB: X%` nếu bộ đề chứa nhiều thang điểm khác nhau.
    - Nút **`✎ Chấm chi tiết`** (icon nhỏ cạnh ô Điểm trên thẻ đề & trong Viewer): mở modal **`#es-detailed-grade-modal`** cho phép:
      - Chọn nhanh Preset hoặc tùy chỉnh số câu/tên câu/max câu riêng cho đề này.
      - Bật/tắt **`⏳ Chưa có điểm (Chờ chấm)`**.
      - Nhập điểm & ghi chú lỗi sai theo từng câu/phần, tự cộng tổng `score / maxScore`.
      - Lưu qua `setExamItemDetailedScoring(...)`, tự đồng bộ 2 chiều sang StudyOS!
- **Huy hiệu StudyOS & Nút `↗ Mở trên StudyOS`**:
  - Trên mỗi `.es-exam-card` và thanh thực hành `#exam-set-viewer-modal`, đọc `ex.studyosStats`:
    - Hiện badge gọn nếu có dữ liệu: `⏳ Chờ chấm`, `🎯 Focus ${formatDurationShort(focusSeconds)}`, `⚠ ${reasonsCount} lỗi`, `📅 Lịch ${formatShortDateTime(nextScheduledAt)}`.
    - Nút **`↗ Mở StudyOS`** (trên thẻ đề trong dropdown/hàng actions gọn & trên thanh Viewer): mở `?openHsgSet=${set.id}&openHsgExam=${ex.id}&action=detail` sang `studyos-2027`.
  - Cập nhật `#es-send-studyos-modal` (vẫn giữ cho trường hợp gửi thủ công hoặc khác trình duyệt chưa đăng nhập): điền sẵn cấu trúc `scoring` & `maxScore` linh hoạt hiện tại của đề, đính kèm `hsgSyncRef: { setId: set.id, examId: ex.id }` vào payload URL `?quickAdd=exam` để StudyOS nhận biết và gắn thẳng vào đúng node đề chứ không tạo đề trùng.

### 2. `[MODIFY] hsg_toan_tphcm/js/exam-sets-store.js`
- Trong `mergeRemoteExamSets()` và `applyStudyOSBridgeUpdates()`: kiểm tra nếu có `window.__pendingExamSetDeepLink` và `typeof window.tryResolvePendingExamSetDeepLink === 'function'`, gọi ngay để hoàn tất mở đề từ Deep-link sau khi Cloud Sync xong.
- Thêm helper `getExamEffectiveMaxScore(set, exam)` và cập nhật `computeExamSetStats(set)` trả về `{ ..., hasMixedScales, primaryMaxScore, avgPct }`.

### 3. `[MODIFY] hsg_toan_tphcm/css/exam-sets.css`, `css/mobile.css` & `index.html`
- Style modal `#es-scoring-template-modal`, `#es-detailed-grade-modal`, các huy hiệu StudyOS `.es-studyos-badges` (màu tím/xanh đồng bộ StudyOS, tối ưu trên màn hình `390×844` không vỡ hàng nút footer).
- Tăng `?v=...` cho các CSS & JS đã sửa trong `hsg_toan_tphcm/index.html`.

---

## Chi tiết thay đổi — Repo 2: `studyos-2027`

### 1. `[MODIFY] studyos-2027/resources.js`
- Mở rộng `handleQuickAddFromUrl()`:
  - **Nhánh mới `?openHsgSet=<setId>&openHsgExam=<examId>&action=detail|grade|timer`**:
    - Dọn URL params qua `history.replaceState(...)`.
    - Chuyển ngay sang tab `'mastery'` (`Chuyên đề & Luyện đề`) và chọn môn `'hsg'`.
    - Hàm `resolveDeepLinkTarget()`: tìm node qua `StudyOSMastery.walkSubject` theo `hsgSyncRef.setId === setId` (và `examId` nếu có).
      - Nếu tìm thấy: mở rộng cây tới node cha, cuộn mượt tới node/ô lưới, chọn ô trong Lưới `01..40`, rồi tùy `action`:
        - `'grade'` → gọi `openGradeModalForMasteryExamNode(subId, nodeId)`
        - `'timer'` → gọi `startExamTimerForMasteryNode(subId, nodeId)`
        - `'detail'` (mặc định) → gọi `openExamDetailForMasteryNode(subId, nodeId)` (hoặc chỉ highlight nếu chỉ truyền `openHsgSet`).
      - Nếu chưa tìm thấy (VD đang chờ `hsg_exam_sets_meta` tải từ Firebase) → lưu tạm vào `window.__pendingHsgStudyOSLink`, lắng nghe `studyos:mastery-changed` / `studyos:synced` trong tối đa 8 giây để tự kích hoạt ngay khi dữ liệu về.
  - **Nâng cấp nhánh `?quickAdd=exam&data=...`**:
    - Hỗ trợ nhận thêm `hsgSyncRef` (`{ setId, examId }`), `maxScore`, và `scoring.questions` có `label` + `max` tùy chỉnh.
    - Nếu `hsgSyncRef` khớp với một node đang có trong `state.mastery`, gán `masteryRef` thẳng tới node đó và gọi `openExamModal(linkedExam || null, ...)` để không tạo bản ghi trùng lặp.

### 2. `[MODIFY] studyos-2027/index.html`
- Tăng `?v=...` cho `resources.js`.

---

## Cạm bẫy & Edge cases cần tránh

1. **Deep-link khi trang HSG chưa nạp xong `examSets` từ Firestore**: Nếu người dùng mở link từ thiết bị khác vừa đồng bộ, lúc `DOMContentLoaded` mảng `examSets` có thể chưa chứa bộ mới — cơ chế `window.__pendingExamSetDeepLink` sẽ chờ `mergeRemoteExamSets()` xong rồi mở chính xác mà không báo lỗi sai.
2. **Deep-link mở Print cho đề PDF khi máy này chưa gắn file PDF gốc**: Nếu mở `?action=print` mà `getPdfArrayBufferForSet()` báo thiếu blob trong IndexedDB, thay vì fail âm thầm, tự động mở Viewer của đề đó để hiện rõ banner **"Gắn lại file PDF gốc (1 click)"**.
3. **Thay đổi thang điểm `maxScore` khi đề đã có điểm**: Khi người dùng hạ `max` câu trong modal Chi tiết trên HSG, tự động clamp `score = Math.min(score, newMax)` và hiển thị tổng `score / maxScore` realtime.

---

## Kế hoạch kiểm thử (Verification)

1. **Cú pháp JS**:
   ```bash
   node --check /home/antigravity/baobaby0612-bot/hsg_toan_tphcm/js/app.js
   node --check /home/antigravity/baobaby0612-bot/hsg_toan_tphcm/js/exam-sets-ui.js
   node --check /home/antigravity/baobaby0612-bot/hsg_toan_tphcm/js/exam-sets-store.js
   node --check /home/antigravity/baobaby0612-bot/studyos-2027/resources.js
   ```
2. **Kiểm thử trình duyệt thực tế (Desktop & Mobile `390×844` / `360×800`)**:
   - Mở `hsg_toan_tphcm/?workspace=exam-sets&set=...&exam=...&tab=answer` → tự động vào Kho Bộ Đề Riêng, chọn đúng bộ, mở Viewer tại Tab Đáp án.
   - Đổi thang điểm Bộ đề sang `Thang 10 (5 câu)` trong `#es-scoring-template-modal` → thẻ đề hiển thị `/10`; mở `#es-detailed-grade-modal` nhập điểm từng câu → kiểm tra `studyos_hsg_sets_bridge` / `hsg_exam_sets_meta_bridge_v1` cập nhật chính xác.
   - Mở `studyos-2027/?openHsgSet=...&openHsgExam=...&action=detail` → tự nhảy sang tab `Chuyên đề & Luyện đề`, chọn môn `HSG Toán`, bật đúng `#modal-exam-detail`.
   - Kiểm tra 0 lỗi Console, 0 tràn ngang trên Mobile.
