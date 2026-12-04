# Megaplan Nâng Cấp StudyOS 2027 (6 Phases)

Tài liệu tổng hợp kế hoạch nâng cấp toàn diện cho hệ sinh thái **StudyOS 2027** (`baobaby0612-bot/studyos-2027`) và liên kết với **HSG Toán TP.HCM** (`baobaby0612-bot/hsg_toan_tphcm`), giải quyết 3 mục tiêu lớn đã chốt cùng chủ dự án:

1. **Tự quản lý mục "Khóa học & Tài nguyên"** (không còn hardcode cố định) + **Bookmarklet lưu nhanh 1-click** từ web khóa học / Group Facebook (**Phần 1 + A2**).
2. **Nâng cấp "Bản đồ làm chủ chuyên đề"** lên cấu trúc 2 tầng (**Chuyên đề → nhiều Dạng toán nhỏ**), hỗ trợ sửa môn/chuyên đề/dạng toán nhỏ & dán hàng loạt (**Phần 2**).
3. **Bộ tính năng Tự động hóa & Đồng bộ đa tầng**: Smart Paste lịch livestream (**A3**), liên kết tự động Luyện đề ↔ Chuyên đề ↔ Xếp lịch khe giờ trống (**A5**), đồng bộ 2 chiều với app Ngân hàng đề HSG Toán (**B1**), AI Gemini quét ảnh bảng điểm (**C1**) & tách mục lục khóa học (**C2**).

---

## Trạng thái

- [x] **Phase 1**: Tự quản lý Khóa học & Tài nguyên + Bookmarklet lưu nhanh *(Phần 1 + A2)* → [phase-1-resources-and-bookmarklet.md](./phase-1-resources-and-bookmarklet.md)
- [ ] **Phase 2**: Bản đồ Chuyên đề đa tầng — Dạng toán nhỏ & Chỉnh sửa toàn diện *(Phần 2)* → [phase-2-mastery-subtopics.md](./phase-2-mastery-subtopics.md)
- [ ] **Phase 3**: Smart Paste lịch livestream Group FB → Tự xếp Lịch tuần *(A3)* → [phase-3-smart-paste-schedule.md](./phase-3-smart-paste-schedule.md)
- [ ] **Phase 4**: Liên kết tự động Luyện đề ↔ Chuyên đề ↔ Xếp lịch khe trống *(A5)* → [phase-4-exam-mastery-calendar-link.md](./phase-4-exam-mastery-calendar-link.md)
- [ ] **Phase 5**: Đồng bộ 2 chiều với Ngân hàng đề HSG Toán *(B1 — Sửa cả 2 Repo)* → [phase-5-hsg-cross-app-sync.md](./phase-5-hsg-cross-app-sync.md)
- [ ] **Phase 6**: Trợ lý AI Gemini — Quét ảnh bảng điểm & Tách mục lục *(C1 + C2)* → [phase-6-ai-gemini-ocr-syllabus.md](./phase-6-ai-gemini-ocr-syllabus.md)

---

## Kiến trúc hệ sinh thái & Hợp đồng dữ liệu chung

```mermaid
flowchart TB
  subgraph HSG["Repo: hsg_toan_tphcm"]
    HSG_MOCK["js/mock-exam.js + index.html<br/>Nút ↗ Gửi kết quả sang StudyOS"]
    HSG_SYNC["js/sync.js + js/storage.js<br/>Xuất topicSummary + đẩy hsg_exam_inbox"]
  end

  subgraph FB["Firebase Firestore (studyos-2027-9e79b)"]
    DOC_RES["users/{uid}/studyos/resources (Phase 1)"]
    DOC_MAS["users/{uid}/studyos/mastery (Phase 2: subtopics)"]
    DOC_HSG["users/{uid}/studyos/hsg_progress (Phase 5: topicSummary)"]
    DOC_INBOX["users/{uid}/studyos/hsg_exam_inbox (Phase 5)"]
  end

  subgraph SOS["Repo: studyos-2027"]
    RES["resources.js (Phase 1)<br/>Resource Hub + A2 Bookmarklet/Clip"]
    AUTO["automation.js (Phase 3 & 6)<br/>A3 Smart Paste + C1 OCR + C2 Syllabus AI"]
    MAS["mastery.js (Phase 2, 4, 5)<br/>Subtopics + A5 Auto-Review + B1 HSG Widgets"]
    APP["app.js + sync.js<br/>Core State, JSON Backup, Cloud Sync"]
  end

  HSG_MOCK --> HSG_SYNC
  HSG_SYNC --> DOC_HSG
  HSG_SYNC --> DOC_INBOX
  DOC_RES <--> APP
  DOC_MAS <--> APP
  DOC_HSG --> APP
  DOC_INBOX --> APP
  APP <--> RES
  APP <--> AUTO
  APP <--> MAS
```

### Thứ tự nạp `<script>` cuối `studyos-2027/index.html` (sau khi xong đủ 6 Phase)
```html
<script src="app.js?v=..."></script>
<script src="resources.js?v=..."></script>
<script src="automation.js?v=..."></script>
<script src="pomodoro.js?v=..."></script>
<script src="music.js?v=..."></script>
<script src="mastery.js?v=..."></script>
<script type="module" src="sync.js?v=..."></script>
```

### Quy ước bất biến xuyên suốt 6 Phase
1. **Biến `let` cấp cao vs `window.*` trong `app.js`**:
   - `state`, `currentWeekStart`, `draftScoring`, `draftTaskLinks`, `draftTaskAttachments` được khai báo bằng `let` ở top-level trong `app.js` → truy cập trực tiếp bằng tên biến giữa các `<script>` cổ điển, **KHÔNG** truy cập qua `window.state` hay `window.draftScoring`.
   - Các hàm (`saveState`, `openTaskModal`, `openExamModal`, `renderCalendar`, `renderExamsTable`, `renderMistakes`, `renderAnalytics`, `askConfirm`, `showToast`, `uid`, `escapeHtml`, `normalizeUrl`, `formatDateISO`, `parseDateISO`, `formatDateVN`, `getMonday`, `addDays`, `minToTimeStr`, `parseFlexibleTime`, `round2`, `createEmptyScoring`, `recalcTnPartScore`, `renderScoringEditor`, `updateExamTotalBanner`, `syncExamPendingUI`, `getDefaultCategoryIdForSubject`, `getGoalsForDate`) nằm trên `window`.
   - Khi module ngoài cần gán biến `let` trong `app.js` (như `draftTaskLinks`, `currentWeekStart`, `draftScoring`), luôn viết hàm helper tường minh trong `app.js` (ví dụ `setDraftTaskLinks`, `jumpCalendarToDate`, `applyScannedExamToModal`).
2. **An toàn đồng bộ Firestore**:
   - `sync.js` dùng `setDoc(...)` không có `{ merge: true }`. Do đó domain mới độc lập phải nằm ở document riêng (`resources`, `hsg_exam_inbox`), và mỗi document phải `< 850 KB`.
   - Không bao giờ để `hsg_toan_tphcm` ghi đè `studyos/exams`.
3. **Custom Events liên module**:
   - `studyos:synced`: phát sau khi nạp dữ liệu từ Firestore hoặc khôi phục file `.json`.
   - `studyos:exam-saved`: phát sau khi lưu đề thi trong `#form-exam` (detail: `{ exam }`).
   - `studyos:hsg-synced`: phát khi nhận được dữ liệu `hsg_progress` từ Firestore (Phase 5).
4. **Bảo mật API Key & XSS**:
   - Gemini API key chỉ nằm trong `localStorage` (`studyos_gemini_api_key`, fallback đọc `hsg_gemini_api_key`), **tuyệt đối không** đẩy vào `state`, không sync Firestore, không xuất `.json`, không commit.
   - Mọi chuỗi người dùng nhập khi render HTML đều đi qua `escapeHtml(...)`; mọi link ngoài đi qua `normalizeUrl(...)` + `rel="noopener noreferrer"`.
5. **Tiếng Việt & Mobile `360px+`**:
   - Dùng `if (!e.isComposing)` + `compositionend` trên các ô tìm kiếm/lọc gõ trực tiếp.
   - Luôn dùng `askConfirm(...)` và `showToast(...)` thay cho `confirm()`/`alert()`/`prompt()`.
   - Kiểm tra hiển thị ở `360px` không có thanh cuộn ngang.

---

## Quy trình chuẩn khi chạy 1 Phase ở phiên chat mới

Mỗi lần mở phiên chat mới để làm **Phase N**, trợ lý AI phải làm đúng 6 bước:
1. Đọc [`AGENTS.md`](../../AGENTS.md) → [`docs/plans/megaplan-studyos-upgrade.md`](./megaplan-studyos-upgrade.md) → file `docs/plans/phase-N-*.md` tương ứng (với Phase 5 đọc thêm `../hsg_toan_tphcm/AGENTS.md`).
2. Kiểm tra điều kiện tiên quyết trong mục `## Trạng thái` ở trên, chỉ triển khai đúng phạm vi **Phase N** (không làm lan sang Phase N+1).
3. Viết code sạch, tối ưu cả Desktop & Mobile `360px`, tăng `?v=...` trong `index.html` cho mọi CSS/JS vừa sửa.
4. Kiểm thử đầy đủ: chạy `node --check` cho mọi file JS đã tạo/sửa, chạy HTTP server cục bộ kiểm tra toàn bộ luồng test của Phase N trên cả Desktop và `360px`, đảm bảo 0 lỗi Console.
5. Cập nhật `AGENTS.md` (`## Bản đồ mã nguồn` / `## Stack & Kiến trúc` nếu có file/doc mới) và đánh dấu `- [x]` cho Phase N trong file này.
6. Tự động thực hiện trọn gói `git add` → `git commit` → `git push origin main` (cả 2 repo đối với Phase 5), rồi **in ra nguyên văn khung Prompt của Phase N+1** ở cuối câu trả lời để chủ dự án copy sang phiên mới.
