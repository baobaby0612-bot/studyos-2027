# Phase 2: Giao diện Cây Chuyên đề, Lưới nhanh `01..40`, Chấm điểm linh hoạt & Biểu đồ đa thang điểm (`studyos-2027`)

- **Phạm vi**: Hiển thị trực quan các Bộ đề đồng bộ từ `hsg_toan_tphcm` bên trong tab **Chuyên đề & Luyện đề** của StudyOS (badge nguồn `🔗 Kho HSG`, Lưới `01..40`, nút deep-link 1 chạm sang trang HSG, Xóa an toàn & Khôi phục), nâng cấp **Modal Nhập/Sửa điểm (`#modal-exam`)** hỗ trợ chọn Preset & tùy chỉnh thang điểm/cấu trúc câu linh hoạt, hiển thị đúng điểm theo thang thực tế ở **Lịch sử đề** & **Popup Chi tiết đề (`#modal-exam-detail`)**, và nâng cấp **Biểu đồ phong độ (`renderAnalytics`)** theo từng thang điểm thực tế / chuẩn hóa `%`.
- **Repo thay đổi**: `studyos-2027` (chính). Kiểm tra tương thích ngược với payload Phase 1 của `hsg_toan_tphcm`.
- **Điều kiện tiên quyết**: Đã hoàn thành Phase 1 (`hsg-sets-sync.js`, `mastery-store.js`, `sync.js`).

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 2 của lộ trình Đồng bộ 2 chiều Kho Bộ Đề Riêng HSG ↔ Hệ sinh thái StudyOS 2027:
1. Đọc AGENTS.md, docs/plans/megaplan-hsg-exam-sets-ecosystem.md và docs/plans/hsg-sync-phase-2-mastery-analytics-ui.md ở repo studyos-2027.
2. Triển khai trọn vẹn đúng phạm vi Phase 2 trong studyos-2027 (app.js, mastery.js, mastery.css, style.css, mobile.css, index.html + tăng ?v=...):
   - Modal #modal-exam: chọn Preset thang điểm (mặc định 4-4-3-3-3-3 = 20đ), sửa tên câu/phần, sửa điểm tối đa từng câu/tổng điểm, thêm/bớt câu, nút "Lưu làm mẫu cho Bộ đề", lưu & gọi StudyOSHsgSetsSync.recordStudyOSExamChange().
   - Popup #modal-exam-detail: hiển thị đúng maxScore thực tế, badge 🔗 Kho HSG, nút deep-link 1 chạm 📄 Mở đề (HSG) ↗ / 🔑 Mở đáp án ↗ / 🖨 In đề.
   - Cây Chuyên đề & Lưới 01..40 (mastery.js): badge nguồn Kho HSG (PDF/KaTeX/Hybrid) & pill Thang điểm, nút mở đề/đáp án nhanh trên từng ô/hàng đề, hộp thoại Xóa an toàn & nút "↻ Khôi phục bộ đề HSG đã ẩn", chỉnh Thang điểm mặc định ở #modal-mastery-node-edit, và tùy chọn đồng bộ Bộ đề mới tạo từ StudyOS sang HSG.
   - Biểu đồ phong độ (renderAnalytics): chế độ Split dùng đúng maxScore của loại đề; chế độ Combined tự chuyển chuẩn hóa % (0-100%) kèm tooltip điểm gốc khi so sánh các bộ đề khác thang điểm.
3. Kiểm thử node --check mọi file JS đã sửa và chạy HTTP server cục bộ test đầy đủ trên Desktop 1280×800 & Mobile 360×800 (0 lỗi Console, 0 tràn ngang).
4. Cập nhật AGENTS.md (nếu có bổ sung) và đánh dấu [x] Phase 2 trong docs/plans/megaplan-hsg-exam-sets-ecosystem.md.
5. Tự động git commit và git push origin main ở studyos-2027, rồi in sẵn khung Prompt mở phiên Phase 3 ở cuối câu trả lời.
```

---

## Chi tiết thay đổi — `studyos-2027`

### 1. `[MODIFY] studyos-2027/app.js`
- **Modal Chấm điểm linh hoạt (`createEmptyScoring`, `openExamModal`, `renderScoringEditor`, `#form-exam`)**:
  - Mở rộng `createEmptyScoring(subject, scoringTemplate)`:
    - Khi `subject === 'hsg'`, nhận `scoringTemplate` từ `StudyOSHsgSetsSync.normalizeScoringTemplate(template)` (mặc định `4-4-3-3-3-3`).
    - Mỗi phần tử trong `questions[]` hỗ trợ `{ num, label, max, score, note }` (nhớ preserve `label`!).
  - Trong `openExamModal(exam, preset)`:
    - Nếu `preset` có `masteryRef?.setNodeId` hoặc `exam?.masteryRef?.setNodeId`, tự lấy `scoringTemplate` mặc định của Bộ đề đó qua `StudyOSMastery.resolveExamContext()`.
    - Lưu `activeExamHsgSyncRef = existingExam?.hsgSyncRef || preset?.hsgSyncRef || null`.
  - Trong `renderScoringEditor()` khi `subject === 'hsg'`:
    - Hiển thị thanh cấu trúc linh hoạt ngay đầu `.part-card`:
      - `<select id="hsg-scoring-preset-select">` chọn nhanh preset (`HSG TP.HCM 6 câu (4-4-3-3-3-3 = 20đ)`, `5 câu (20đ)`, `7 câu (20đ)`, `Thang 10 (5 câu)`, `TN + Tự luận (20đ)`, `Tùy chỉnh`). Khi đổi preset → xác nhận nhẹ nếu đang nhập dở điểm hoặc cập nhật lại `draftScoring.questions` và gọi `updateExamTotalBanner()`.
      - Nút **`+ Thêm câu/phần`** và nút **`💾 Lưu làm mẫu Bộ đề`** (khi đang mở đề thuộc 1 Bộ đề → lưu `scoringTemplate` hiện tại làm mẫu mặc định cho cả Bộ đề đó).
    - Mỗi dòng `.hsg-q-row` hiển thị:
      - `<input type="text" class="hsg-label-input" data-hsg-label="${idx}" value="${escapeHtml(q.label || 'Câu ' + q.num)}">` (bảo vệ qua `hardenVietnameseTextInputs` chống lỗi VNI!).
      - Ô nhập `score` (`0..q.max`, step `0.25`) `/` ô nhập `max` (`0.25..100`, step `0.25`).
      - Ô ghi chú lỗi mất điểm (khi `score < max`) và nút `✕` xóa dòng (nếu còn > 1 dòng).
  - Trong `calcDraftTotal('hsg', scoring)` và `updateExamTotalBanner()`:
    - Tính tổng `max` động hoàn toàn (không fallback cứng `20` nếu user đặt khác, trừ khi mảng rỗng).
    - Cập nhật `#exam-est-score` max động theo `maxScore` hiện tại khi bật `Chờ chấm`.
  - Trong submit `#form-exam`:
    - Bảo toàn `hsgSyncRef` vào `payload` (lấy từ `existingExam.hsgSyncRef`, `activeExamHsgSyncRef`, hoặc node `masteryRef.nodeId` nếu tìm thấy trong `state.mastery`).
    - Xóa `hsgDetached` nếu người dùng chấm lại từ node đã gắn.
    - Sau khi `saveState()` và phát `studyos:exam-saved`, gọi `window.StudyOSHsgSetsSync?.recordStudyOSExamChange?.(payload)`.
- **Popup Chi tiết đề (`openExamDetailModal` — `#modal-exam-detail`)**:
  - Đọc `hsgSyncRef` từ `exam` hoặc từ `node.hsgSyncRef` (kể cả ở chế độ đề *Chưa làm*, *Chờ chấm*, *Đã chấm*).
  - Hiển thị badge `🔗 Kho HSG · PDF / KaTeX / Hybrid` và số trang Đề/Đáp án (VD `Đề tr.1–3 · Đáp án tr.4–7`) nếu có.
  - Hiển thị điểm số với đúng `exam.maxScore` (chính xác cho thang 10, 20, 30...).
  - Thêm hàng nút 1 chạm ngay trong header/footer của `#modal-exam-detail`:
    - `📄 Mở đề (HSG) ↗` (gọi `StudyOSHsgSetsSync.buildExamDeepLink(setId, examId, { tab: 'exam' })`).
    - `🔑 Mở đáp án ↗` (khi có `answerPages` hoặc `type === 'katex'`).
    - `🖨 In đề (HSG)` (`action: 'print'`).
- **Biểu đồ phong độ đa thang điểm (`renderAnalytics`)**:
  - Ở chế độ **Tách theo loại đề (`split`)**:
    - Với từng nhóm `g`, tính `groupMax = Math.max(...g.exams.map(e => Number(e.maxScore) || subInfo.maxScore))`.
    - Vẽ trục Y từ `0` đến `groupMax`; tooltip hiển thị đúng `Điểm: X / ${exam.maxScore}` thay vì dùng chung `subInfo.maxScore`.
    - Thống kê trên đầu card thêm nhãn thang điểm (VD `Thang 10đ` / `Thang 20đ` hoặc `ĐTB: X (Y%)`).
  - Ở chế độ **Gộp so sánh (`combined`)**:
    - Kiểm tra xem các nhóm trong môn đang chọn có dùng nhiều `maxScore` khác nhau không (`uniqueMaxes.size > 1`).
    - Nếu cùng 1 thang điểm → vẽ thẳng điểm gốc như cũ.
    - Nếu khác thang điểm (VD vừa có Bộ đề thang `10` vừa có Bộ đề thang `20`) → tự động chuẩn hóa trục Y theo **tỷ lệ `%` (`0% – 100%`)**, hiển thị nhãn `(Đã chuẩn hóa % giữa các thang điểm)` trên header biểu đồ, và tooltip hiển thị cả điểm thực lẫn `%` (`17.00/20đ · 85%`).

### 2. `[MODIFY] studyos-2027/mastery.js` & `mastery.css`
- **Hiển thị Bộ đề HSG đồng bộ trên Cây Chuyên đề (`renderMastery`)**:
  - Header của `exam_set` có `node.hsgSyncRef`:
    - Hiện badge nguồn `🔗 Kho HSG · PDF` / `🔗 Kho HSG · KaTeX` / `🔗 Kho HSG · Hybrid`.
    - Hiện pill thang điểm mặc định (`Thang ${tpl.maxScore}đ`) + nút mở nhanh Bộ đề bên trang HSG (`↗ Kho HSG`).
  - Trong **Lưới nhanh `01..40`** (`renderGridSelectedCardHtml`) và dòng đề danh sách (`renderExamNodeRow`):
    - Hiển thị đúng `exam.maxScore` (hoặc `eCtx.maxScore` của bộ đề).
    - Khi đề có `node.hsgSyncRef`: hiện các nút 1 chạm **`📄 Mở đề ↗`**, **`🔑 Đáp án ↗`** và **`🖨 In`** mở đúng đề bên `hsg_toan_tphcm`.
  - Trong **`#mastery-hsg-sync-panel`** (phía trên môn `HSG Toán`):
    - Hiển thị thêm 1 dòng tóm tắt Kho Bộ Đề Riêng đã đồng bộ (`X bộ đề · Y/Z đề xong`) + nếu `state.settings.hsgDismissedSyncKeys?.length > 0` thì hiện nút **`↻ Khôi phục bộ đề HSG đã ẩn (N)`** cho phép chọn khôi phục lại vào cây.
- **Xóa an toàn ở UI (`deleteMasteryNodeWithConfirm`)**:
  - Khi node là `exam_set` hoặc `exam` có `hsgSyncRef`, `askConfirm` hiển thị rõ thông báo: *"Mục này được đồng bộ từ Kho Bộ Đề Riêng HSG. Xóa ở đây chỉ ẩn khỏi StudyOS (không xóa file PDF/dữ liệu bên trang HSG và vẫn giữ lại lịch sử điểm đã chấm)."*
- **Chỉnh sửa Bộ đề (`#modal-mastery-node-edit`) & Tạo nhanh Bộ đề (`#modal-mastery-batch-exams`)**:
  - Trong `#edit-mn-exam-set-box` (khi node là `exam_set`): thêm dropdown chọn **Thang điểm mặc định (`scoringTemplate`)** + nút sửa nhanh max các câu → lưu gọi `StudyOSHsgSetsSync.recordStudyOSNodeChange()`.
  - Trong `#modal-mastery-batch-exams`: khi tạo bộ đề ở môn `hsg`, thêm checkbox tùy chọn `"Đồng bộ Bộ đề này sang Kho Bộ Đề Riêng (HSG)"` (tạo với `hsgSyncRef` & đẩy qua `studyos_hsg_sets_bridge`).
- **Lịch sử đề (`#mastery-history-pane`)**:
  - Hiển thị điểm theo đúng `ex.totalScore / ex.maxScore` và badge `🔗 Kho HSG` nhỏ gọn trên thẻ đề đồng bộ.

### 3. `[MODIFY] studyos-2027/style.css`, `mastery.css`, `mobile.css` & `index.html`
- Style các nút preset thang điểm, `.hsg-label-input`, badge `🔗 Kho HSG`, nút deep-link `📄 Đề ↗` / `🔑 Đáp án ↗` chuẩn Dark Pastel, wrap gọn trên Mobile `360px` (không tràn ngang trong `#modal-exam`, `#modal-exam-detail`, Quick Grid `01..40`, và `#analytics-trend-grid`).
- Đảm bảo `hardenVietnameseTextInputs()` bao phủ cả các ô `.hsg-label-input` và `.wrong-note-input` mới tạo động.
- Tăng `?v=...` cho `app.js`, `mastery.js`, `mastery.css`, `style.css`, `mobile.css` trong `studyos-2027/index.html`.

---

## Cạm bẫy & Edge cases cần tránh

1. **Quên gọi `hardenVietnameseTextInputs` trên input tạo động**: Các ô tên câu `.hsg-label-input` trong `#exam-scoring-container` được re-render mỗi khi đổi preset/thêm câu — phải đảm bảo có `autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"` và hàm `hardenVietnameseTextInputs` chạy sau render (nhưng không phá focus đang gõ!).
2. **Chart.js Y-axis vượt max hoặc bị kẹt ở 20**: Khi đề ở thang 30 hay thang 10, luôn set `y.max` động (`Math.ceil(groupMax)` ở Split và `100` ở Combined khi trộn thang điểm).
3. **Không làm phình giao diện Lưới `01..40` trên Mobile `360px`**: Các nút deep-link `📄 Đề ↗` / `🔑 Đáp án ↗` trên thẻ đề đã chọn phải dùng `flex-wrap: wrap` gọn gàng.

---

## Kế hoạch kiểm thử (Verification)

1. **Cú pháp JS**:
   ```bash
   node --check /home/antigravity/baobaby0612-bot/studyos-2027/app.js
   node --check /home/antigravity/baobaby0612-bot/studyos-2027/mastery.js
   ```
2. **Kiểm thử trình duyệt thực tế (HTTP server cục bộ, Desktop `1280×800` & Mobile `360×800`)**:
   - Nạp dữ liệu giả lập `hsg_exam_sets_meta_bridge_v1` gồm 2 Bộ đề (Bộ 1: PDF 5 đề thang 20 `4-4-3-3-3-3`; Bộ 2: KaTeX 3 đề thang 10 `5 câu × 2đ`).
   - Kiểm tra tab `Chuyên đề & Luyện đề` → môn `HSG Toán`: 2 Bộ đề nằm cấp 1 với chế độ Lưới `01..40`, hiện đúng badge `🔗 Kho HSG` và nút deep-link trỏ đúng URL `set` + `exam`.
   - Mở `#modal-exam` từ 1 đề → kiểm tra Preset & Thêm/Sửa/Xóa câu, đổi tên thành `Bài 1 (Giải tích)`, `max = 5`, nhập điểm `4.5/5`, lưu → kiểm tra Lưới, Lịch sử đề, `#modal-exam-detail` đều hiển thị đúng `maxScore` mới và ghi nhận vào `studyos_hsg_sets_bridge_v1`.
   - Kiểm tra Biểu đồ phong độ (`#view-analytics`) ở cả chế độ `Tách loại đề` (trục Y đúng `10` và `20`) lẫn `Gộp so sánh` (tự chuyển `%` 0–100% khi trộn thang `10` & `20`).
   - Thử Xóa an toàn 1 Bộ đề trên StudyOS → xác nhận biến mất ở Cây Chuyên đề, bản ghi đã chấm trong Lịch sử đề vẫn còn, nút `↻ Khôi phục bộ đề HSG đã ẩn (1)` đưa bộ đề quay lại bình thường.
   - Kiểm tra `document.documentElement.scrollWidth <= window.innerWidth` ở `360×800` và 0 lỗi Console.
