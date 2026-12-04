# Phase 2: Bản đồ Chuyên đề đa tầng — Dạng toán nhỏ & Chỉnh sửa toàn diện (Phần 2)

- **Phạm vi**: Nâng cấp tab **Chuyên đề** ([`mastery.js`](../../mastery.js) & [`mastery.css`](../../mastery.css)) hỗ trợ cấu trúc 2 tầng (**Chuyên đề → nhiều Dạng toán nhỏ**), chỉnh sửa tên/màu Môn học, chuyển môn cho chuyên đề, thêm/sửa/xóa/sắp xếp dạng toán nhỏ, và dán nhanh nhiều dòng.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Nên hoàn thành Phase 1 trước (để tận dụng `window.getResourceLinksFlat()` chọn nhanh link khóa học cho dạng toán nhỏ).

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 2 theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-studyos-upgrade.md và docs/plans/phase-2-mastery-subtopics.md.
2. Triển khai trọn vẹn Phase 2 trong mastery.js, mastery.css, mobile.css và tăng ?v=... trong index.html.
3. Kiểm thử bằng node --check và HTTP server cục bộ trên Desktop + Mobile 360px (sửa môn học, mở rộng accordion chuyên đề, thêm & dán nhiều dòng dạng toán nhỏ, kiểm tra % tiến độ tự tính và bộ lọc Còn yếu).
4. Cập nhật AGENTS.md nếu cần và đánh dấu [x] Phase 2 trong docs/plans/megaplan-studyos-upgrade.md.
5. Tự động git commit và git push origin main, sau đó in lại Prompt mở phiên cho Phase 3 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. Mỗi chuyên đề có thể bung/thu gọn (Accordion `▸/▾`) để quản lý danh sách **các dạng toán nhỏ (`subtopics`)** bên trong.
2. Mỗi dạng toán nhỏ có: tên, mức độ 4 nấc (`Chưa ôn / Còn yếu / Tạm ổn / Vững`), ghi chú bẫy/công thức, link bài giảng/tài liệu tùy chọn, nút đổi thứ tự `▲▼`, sửa `✎`, xóa `✕`.
3. Chuyên đề có dạng toán nhỏ tự động tính `%` tiến độ và tổng hợp trạng thái vào thẻ tổng quan môn học; bộ lọc (`Chưa ôn / Còn yếu / Tạm ổn / Vững`) lọc thông minh theo cả chuyên đề lẫn dạng con và tự bung các chuyên đề khớp bộ lọc.
4. Người dùng chỉnh sửa được **Môn học** (đổi tên + đổi màu pastel qua modal, bỏ `prompt()` cũ), **Chuyên đề** (đổi tên, ghi chú, chuyển sang môn khác, đặt nhanh mức độ), **Dạng toán nhỏ**, và có tính năng **📋 Dán nhiều dạng** cùng lúc.

---

## Cấu trúc dữ liệu & Hợp đồng tính toán

### 1. Schema mở rộng trong `state.mastery` (tương thích ngược 100%)
```js
// state.mastery[subIdx].topics[topicIdx]:
{
  id: 'tp_...',
  name: 'Ứng dụng đạo hàm & Khảo sát hàm số',
  level: 0,       // 0..3: Chỉnh tay khi subtopics.length === 0
  note: '',
  subtopics: [    // Tự bổ sung [] trong ensureMasteryState() nếu dữ liệu cũ chưa có
    {
      id: 'st_...',
      name: 'Dạng 1: Tính đơn điệu (hàm thường, hàm hợp, tham số m)',
      level: 1,   // 0=Chưa ôn, 1=Còn yếu, 2=Tạm ổn, 3=Vững
      note: 'Chú ý dấu = tại hữu hạn điểm',
      link: ''    // URL tùy chọn
    }
  ]
}
```

### 2. Hàm tính toán tiến độ `getTopicMetrics(topic)`
```js
function getTopicMetrics(topic) {
  const subs = Array.isArray(topic.subtopics) ? topic.subtopics : [];
  if (!subs.length) {
    const lvl = Math.max(0, Math.min(3, Number(topic.level) || 0));
    const w = MASTERY_LEVELS[lvl]?.weight || 0;
    return {
      hasSubs: false,
      totalSubs: 0,
      strongSubCount: lvl === 3 ? 1 : 0,
      weakSubCount: lvl === 1 ? 1 : 0,
      weight: w,
      pct: Math.round(w * 100),
      derivedLevel: lvl
    };
  }
  const totalSubs = subs.length;
  const strongSubCount = subs.filter(s => Number(s.level) === 3).length;
  const weakSubCount = subs.filter(s => Number(s.level) === 1).length;
  const untouchedCount = subs.filter(s => Number(s.level || 0) === 0).length;
  const weightSum = subs.reduce((acc, s) => acc + (MASTERY_LEVELS[Number(s.level) || 0]?.weight || 0), 0);
  const weight = weightSum / totalSubs;
  const pct = Math.round(weight * 100);

  let derivedLevel = 2;
  if (untouchedCount === totalSubs) derivedLevel = 0;
  else if (weakSubCount > 0 || pct < 45) derivedLevel = 1;
  else if (pct >= 85 && weakSubCount === 0 && untouchedCount === 0) derivedLevel = 3;

  return { hasSubs: true, totalSubs, strongSubCount, weakSubCount, weight, pct, derivedLevel };
}
```
- **Tổng quan Môn học (`#mastery-summary-card`)**:
  - `pct` của môn = trung bình `metrics.weight` trên toàn bộ `curSub.topics`.
  - Hiển thị cả số chuyên đề `Vững`, số chuyên đề/dạng `Còn yếu`, và tổng số dạng nhỏ đã chia (nếu có).

---

## Chi tiết thay đổi từng file

### 1. `[MODIFY] mastery.js`
- **Chuẩn hóa dữ liệu (`ensureMasteryState`)**:
  - Đảm bảo mọi `topic` có `Array.isArray(t.subtopics)` (nếu thiếu gán `[]`), mỗi subtopic có đủ `{ id, name, level, note, link }`.
- **Runtime UI State (không lưu vào Firestore)**:
  - `const expandedTopicIds = new Set();` — giữ trạng thái mở/đóng accordion khi re-render.
  - `const openBulkPasteIds = new Set();` — giữ trạng thái khung dán nhiều dạng của từng chuyên đề.
  - `let editingSubjectId = null;` — dùng cho modal Thêm/Sửa Môn học.
  - `let editingSubtopicRef = null;` — `{ subId, topicId, subtopicId }` cho modal Sửa Dạng toán nhỏ.
- **Modal Thêm / Sửa Môn học (`#modal-mastery-subject`)**:
  - Inject 1 modal gọn gồm: Input tên môn, bảng chọn 8 màu pastel (có preview active ring).
  - Bấm `+ Thêm môn` → mở modal ở chế độ Thêm mới (thay thế hoàn toàn `prompt()` cũ).
  - Trong `#mastery-summary-card`, thêm nút `✎ Sửa môn` ngay bên cạnh nút xóa môn `✕` → mở modal ở chế độ Sửa tên & màu môn đang chọn.
- **Nâng cấp Danh sách chuyên đề (`#mastery-topic-list`)**:
  - Bọc mỗi chuyên đề trong `.mastery-topic-card` gồm:
    - **Header (`.mastery-topic-row`)**:
      - Cụm `▲▼` đổi vị trí chuyên đề.
      - Nút mở rộng `.mastery-expand-btn` (`▾` hoặc `▸` kèm số badge nhỏ nếu đã có dạng con, ví dụ `▸ 5`).
      - `.mastery-topic-info`: Tên chuyên đề + dòng phụ (khi có dạng con: hiện thanh mini progress bar + chữ `2/5 dạng vững · 56%`; hiện `topic.note` nếu có). Click vào info mở rộng accordion (thay vì bật thẳng modal edit, tránh bấm nhầm khi muốn xem dạng con!).
      - `.mastery-topic-actions`:
        - Pill trạng thái (`Chưa ôn / Còn yếu / Tạm ổn / Vững`): nếu chưa có dạng con thì bấm để xoay vòng 0→3 như cũ; nếu **đã có dạng con** thì hiển thị `derivedLevel` + phần trăm (bấm vào sẽ mở/đóng accordion & toast gợi ý *"Mức độ đang tự tính từ các dạng toán nhỏ bên trong"*).
        - Nút `✎` mở `#modal-mastery-edit`.
        - Nút `✕` hỏi `askConfirm` xóa chuyên đề.
    - **Thân Accordion (`.mastery-subtopics-panel`)** (render khi đang mở trong `expandedTopicIds` hoặc khi bộ lọc trạng thái khớp dạng con bên trong):
      - Danh sách từng dạng toán nhỏ (`.mastery-sub-row`):
        - Nút `▲▼` sắp xếp thứ tự trong `topic.subtopics`.
        - Thông tin: Tên dạng, ghi chú nhỏ nếu có, icon link `↗` (`target="_blank" rel="noopener noreferrer"`) nếu có `sub.link`.
        - Pill mức độ 1 chạm (`data-ms-cycle="${t.id}|${st.id}"`) xoay vòng 0→1→2→3→0 và cập nhật lại `%` tức thì!
        - Nút `✎` sửa dạng (`#modal-mastery-subtopic-edit`), nút `✕` xóa dạng (có `askConfirm`).
      - Thanh công cụ bên dưới danh sách dạng con:
        - Form inline thêm nhanh 1 dạng: `[ Tên dạng toán nhỏ mới... ]` + `[ Ghi chú ngắn (tùy chọn) ]` + `[ + Thêm dạng ]`.
        - Nút **`📋 Dán nhiều dạng`** bật/tắt khung `.mastery-bulk-box` có `<textarea>` hướng dẫn: *"Dán mỗi dòng 1 dạng toán (copy từ mục lục khóa học / PDF). Tự bỏ dấu `-`, `•`, `*` ở đầu dòng"*, nút `✓ Nhập tất cả`.
- **Nâng cấp `#modal-mastery-edit` (Sửa chuyên đề)**:
  - Thêm `<select id="edit-mastery-move-sub">` cho phép chuyển chuyên đề sang môn học khác (khi đổi môn thì `splice` sang môn đích và chuyển tab đang xem sang môn đó).
  - Nếu chuyên đề đang có `subtopics.length > 0`: hiển thị hộp nhắc *"Mức độ hiện đang tự tính theo X dạng con"* kèm nút tùy chọn **"Đặt tất cả dạng con về mức này"** thay vì select vô nghĩa.
- **Thêm Modal `#modal-mastery-subtopic-edit` (Sửa Dạng toán nhỏ)**:
  - Trường: Tên dạng `*`, Mức độ (`0..3`), Ghi chú công thức/bẫy, Link bài giảng/tài liệu (`#edit-subtopic-link`).
  - Nếu `typeof window.getResourceLinksFlat === 'function'` trả về danh sách link từ Phase 1 → hiển thị `<select>` nhỏ **"Chọn nhanh link từ Khóa học & Tài nguyên..."** để điền vào ô Link chỉ bằng 1 chạm!

### 2. `[MODIFY] mastery.css` & `mobile.css`
- Style mới trong `mastery.css`:
  - `.mastery-topic-card`, `.mastery-expand-btn`, `.mastery-mini-progress` (track 4px + fill theo màu trạng thái).
  - `.mastery-subtopics-panel` (thụt lề nhẹ bên trong card, nền `var(--bg-root)`, viền phân cách rõ ràng).
  - `.mastery-sub-row` (trái có vạch màu trạng thái 3px, bố cục flex gọn).
  - `.mastery-sub-add-form`, `.mastery-bulk-box`, `.color-swatch-picker`, `.color-swatch-opt.active`.
  - Highlight nhẹ `.mastery-sub-row.is-filter-match` khi đang lọc theo trạng thái.
- Trong `@media (max-width: 960px)` (ở cuối `mastery.css` hoặc `mobile.css`):
  - `.mastery-sub-add-form` xuống 1 cột gọn trên `360px`.
  - `.mastery-sub-row` wrap gọn hành động không tràn ngang `360px`.

### 3. `[MODIFY] index.html`
- Tăng `?v=...` cho `mastery.js` và `mastery.css` (và `mobile.css` nếu có sửa).

---

## Cạm bẫy & Edge cases cần tránh

1. **Dữ liệu cũ từ Firestore/LocalStorage**: Người dùng đang có sẵn các chuyên đề cũ chưa có trường `subtopics`. Mọi chỗ đọc `t.subtopics` đều phải dùng `(t.subtopics || [])` và `ensureMasteryState()` phải gán `subtopics = []` nếu thiếu (kể cả sau khi `studyos:synced` fired!).
2. **Dán nhiều dạng bị trùng hoặc dính dấu gạch đầu dòng**: Khi parse từng dòng trong `📋 Dán nhiều dạng`, cần trim, loại ký tự bullet đầu dòng (`/^\s*[-•*+]\s+/`), bỏ qua dòng trống, và kiểm tra không tạo trùng tên chính xác đã có trong `topic.subtopics` (có toast thông báo *"Đã thêm X dạng (bỏ qua Y dòng trùng)"*).
3. **Đổi bộ lọc mức độ (VD bấm `Còn yếu`)**: Nếu chuyên đề A có 4 dạng trong đó chỉ có 1 dạng `Còn yếu`, chuyên đề A vẫn phải xuất hiện khi lọc `Còn yếu`, tự mở phần accordion và vẫn hiện rõ tổng quan hoặc ưu tiên hiện dạng khớp bộ lọc để người dùng không bị nhầm là bộ lọc không chạy.
4. **Không dùng `prompt()` nữa**: Bỏ `prompt()` ở `#btn-mastery-add-sub`, dùng modal `#modal-mastery-subject`.

---

## Kế hoạch kiểm thử (Verification)

1. **Cú pháp JS**:
   ```bash
   node --check mastery.js && node --check app.js
   ```
2. **HTTP server cục bộ & Kiểm thử trình duyệt** (`python3 -m http.server 8080`):
   - **Môn học**: Sửa tên & màu môn `Toán TN` → kiểm tra thẻ tổng quan đổi ngay; thử `+ Thêm môn` qua modal rồi xóa môn vừa test (qua `askConfirm`).
   - **Dạng toán nhỏ & `%` tự động**:
     - Bung chuyên đề `Ứng dụng đạo hàm & Khảo sát hàm số` → dùng **`📋 Dán nhiều dạng`** dán 4 dòng mẫu (có `- ` ở đầu dòng và 1 dòng trống) → xác nhận tạo đúng 4 dạng sạch sẽ.
     - Bấm đổi 1 dạng thành `Vững`, 1 dạng thành `Còn yếu` → kiểm tra `%` chuyên đề (30%) và `%` môn học tự nhảy khớp, bộ lọc `Còn yếu` tự bung chuyên đề và hiện đúng dạng yếu.
     - Sửa tên, ghi chú, link (thử chọn nhanh link từ Tài nguyên) cho 1 dạng → bấm icon `↗` kiểm tra mở đúng tab mới; đổi thứ tự `▲▼`, F5 reload kiểm tra dữ liệu lưu nguyên vẹn.
   - **Chuyển môn cho chuyên đề**: Sửa 1 chuyên đề thử chuyển sang môn khác → kiểm tra chuyển thành công.
   - **Mobile `360px`**: Mở tab Chuyên đề, bung accordion, mở modal sửa chuyên đề & dạng toán ở `360x800` → 0 tràn ngang, 0 lỗi Console.
