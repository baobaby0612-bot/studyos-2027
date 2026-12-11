# Megaplan: Đồng bộ 2 chiều Kho Bộ Đề Riêng HSG ↔ Toàn bộ Hệ sinh thái StudyOS 2027 (5 Phases)

Tài liệu tổng hợp lộ trình nâng cấp đồng thời **CẢ HAI REPO** — [`hsg_toan_tphcm`](../../../hsg_toan_tphcm) và [`studyos-2027`](../../) — để kết nối trực tiếp, đồng bộ **2 chiều toàn phần** **Kho Bộ Đề Riêng** (`examSets`) sang toàn bộ hệ sinh thái **StudyOS 2027**:

1. **Cây Chuyên đề & Luyện đề + Lưới nhanh `01..40` + Lịch sử đề**: Tự động đồng bộ từng Bộ đề HSG thành node cấp 1 (`nodeKind: 'exam_set'`, mặc định bật `viewMode: 'grid'`) trong môn `HSG Toán`, giữ nguyên vị trí nếu người dùng kéo thả (`⋮⋮`) sang nhánh khác, tự tạo `Loại đề` riêng, và nhận diện nối khớp thông minh các đề cũ từng gửi qua `hsg_exam_inbox`.
2. **Thang điểm & Cấu trúc đề linh hoạt ở cả 2 web**: Mặc định giữ chuẩn HSG TP.HCM 6 câu tự luận `4 - 4 - 3 - 3 - 3 - 3` (`20đ`), nhưng cho phép chọn preset nhanh hoặc tùy chỉnh tự do số câu/phần, tên câu, điểm tối đa từng câu/tổng điểm ở cả **cấp Bộ đề** lẫn **từng đề** tại cả hai trang; quy đổi mức độ thành thạo và vẽ Biểu đồ phong độ chính xác theo từng thang điểm thực tế.
3. **Đồng bộ 2 chiều toàn phần & Xóa an toàn**: Thêm/sửa bộ đề, điểm, cấu trúc chấm, trạng thái (`todo`/`review`/`done`/`Chờ chấm`), ghi chú, lỗi sai ở bên nào cũng cập nhật tức thì sang bên kia (qua cả **Firebase Firestore** đa thiết bị lẫn **Same-Origin `localStorage`** cùng máy khi offline/chưa đăng nhập). Xóa ở StudyOS chỉ ẩn & gỡ liên kết (kèm nút khôi phục); xóa ở HSG vẫn bảo toàn lịch sử điểm/lỗi sai đã chấm trong StudyOS.
4. **Deep-link 1 chạm 2 chiều**: Mở thẳng đúng đề, đúng tab Đề/Đáp án hoặc In đề bên `hsg_toan_tphcm` từ mọi nơi trên StudyOS (Cây chuyên đề, Lưới `01..40`, Chi tiết đề, Đồng hồ Thi thật, Lịch tuần, Hôm nay) để tiện chia đôi màn hình làm bài; và bấm `↗ Mở trên StudyOS` từ trang HSG để nhảy thẳng sang Chi tiết/Chấm điểm/Thi thật bên StudyOS.
5. **Tích hợp trọn vẹn hệ sinh thái StudyOS**: **Focus & Thi thật 120p** (bấm giờ + đồng bộ ngược tổng giờ Focus sang thẻ HSG), **Lịch tuần & Rải lịch bộ đề tự động** (tránh TKB 12A2, lịch cố định, TENS + nhắc lịch PWA + mở đề từ Chi tiết việc), **Auto-Scheduler ôn dạng yếu** (tự gom đề bị điểm yếu / đánh dấu `Xem lại`), **Biểu đồ phong độ đa thang điểm**, và **Tab Hôm nay** tối giản.

---

## Trạng thái

- [x] **Phase 1**: Lõi đồng bộ 2 chiều (Cặp doc cầu nối nhẹ `hsg_exam_sets_meta` & `studyos_hsg_sets_bridge` + Same-Origin `localStorage` mirror), Thang điểm linh hoạt & Sửa `suggestLevelFromScore` theo tỷ lệ `%`, Xóa an toàn & Khớp nối chống trùng ([`hsg_toan_tphcm/js/exam-sets-store.js`](../../../hsg_toan_tphcm/js/exam-sets-store.js), [`hsg_toan_tphcm/js/sync.js`](../../../hsg_toan_tphcm/js/sync.js), [`studyos-2027/hsg-sets-sync.js`](../../hsg-sets-sync.js), [`studyos-2027/mastery-store.js`](../../mastery-store.js), [`studyos-2027/sync.js`](../../sync.js), `index.html` 2 repo) → [hsg-sync-phase-1-bridge-flexible-scoring.md](./hsg-sync-phase-1-bridge-flexible-scoring.md)
- [x] **Phase 2**: Giao diện Cây Chuyên đề, Lưới `01..40`, Lịch sử đề, Modal Chấm điểm linh hoạt & Biểu đồ đa thang điểm trên StudyOS ([`studyos-2027/app.js`](../../app.js), [`studyos-2027/mastery.js`](../../mastery.js), [`studyos-2027/mastery.css`](../../mastery.css), [`studyos-2027/style.css`](../../style.css), [`studyos-2027/mobile.css`](../../mobile.css), [`studyos-2027/index.html`](../../index.html)) → [hsg-sync-phase-2-mastery-analytics-ui.md](./hsg-sync-phase-2-mastery-analytics-ui.md)
- [x] **Phase 3**: Deep-link 1 chạm 2 chiều, Nâng cấp Kho Bộ Đề Riêng trên `hsg_toan_tphcm` (Thang điểm linh hoạt, Chấm chi tiết, Huy hiệu StudyOS & Nút mở sang StudyOS) ([`hsg_toan_tphcm/js/app.js`](../../../hsg_toan_tphcm/js/app.js), [`hsg_toan_tphcm/js/exam-sets-ui.js`](../../../hsg_toan_tphcm/js/exam-sets-ui.js), [`hsg_toan_tphcm/js/exam-sets-store.js`](../../../hsg_toan_tphcm/js/exam-sets-store.js), [`hsg_toan_tphcm/css/exam-sets.css`](../../../hsg_toan_tphcm/css/exam-sets.css), [`hsg_toan_tphcm/css/mobile.css`](../../../hsg_toan_tphcm/css/mobile.css), [`hsg_toan_tphcm/index.html`](../../../hsg_toan_tphcm/index.html), [`studyos-2027/resources.js`](../../resources.js), [`studyos-2027/index.html`](../../index.html)) → [hsg-sync-phase-3-deeplink-hsg-ui.md](./hsg-sync-phase-3-deeplink-hsg-ui.md)
- [x] **Phase 4**: Tích hợp Focus & Thi thật 120p, Lịch tuần + Rải lịch bộ đề tự động + Nhắc lịch PWA, Auto-Scheduler đề yếu/Xem lại & Nâng cấp Tab Hôm nay ([`studyos-2027/pomodoro.js`](../../pomodoro.js), [`studyos-2027/pomodoro.css`](../../pomodoro.css), [`studyos-2027/mastery.js`](../../mastery.js), [`studyos-2027/mastery.css`](../../mastery.css), [`studyos-2027/app.js`](../../app.js), [`studyos-2027/mobile.css`](../../mobile.css), [`studyos-2027/index.html`](../../index.html)) → [hsg-sync-phase-4-focus-calendar-today.md](./hsg-sync-phase-4-focus-calendar-today.md)
- [ ] **Phase 5**: Kiểm tra tổng toàn diện 10 hạng mục QA trên Desktop & Mobile (`360×800` / `390×844`), kiểm chứng đồng bộ 2 chiều không ping-pong, hồi quy toàn bộ tính năng cũ & sửa triệt để lỗi phát sinh ở CẢ HAI REPO → [hsg-sync-phase-5-full-qa-bugfix.md](./hsg-sync-phase-5-full-qa-bugfix.md)

---

## Các quyết định thiết kế đã chốt cùng chủ dự án

1. **Đồng bộ 2 chiều toàn phần & Xóa an toàn**:
   - Thêm/sửa bộ đề, đề con, điểm số, cấu trúc thang điểm, trạng thái, ghi chú ở bên nào cũng đồng bộ sang bên kia.
   - **Xóa ở StudyOS**: Chỉ ẩn/gỡ liên kết bên StudyOS (`state.settings.hsgDismissedSyncKeys`), **không bao giờ** xóa file PDF, mốc trang hay đề KaTeX bên `hsg_toan_tphcm`; vẫn giữ nguyên kết quả đã chấm trong `state.exams` và có nút khôi phục bộ đề đã ẩn.
   - **Xóa ở `hsg_toan_tphcm`**: Gỡ node đề chưa làm bên StudyOS; với đề đã có điểm/chờ chấm trong `state.exams`, StudyOS gỡ liên kết `hsgSyncRef` (`hsgDetached: true`) để **bảo toàn lịch sử điểm, lỗi sai & biểu đồ**.
2. **Deep-link 1 chạm mở đề bên trang HSG**:
   - Từ StudyOS (Cây chuyên đề, Lưới `01..40`, Chi tiết đề, Đồng hồ Thi thật, Lịch tuần, Hôm nay) mở đúng Bộ đề / Đề / Tab Đề hoặc Đáp án / In PDF bên `hsg_toan_tphcm` bằng URL query — giữ StudyOS nhẹ, tiện chia đôi cửa sổ làm bài và bấm giờ Focus 120p.
3. **Vị trí trên Cây Chuyên đề StudyOS**:
   - Mỗi Bộ đề đồng bộ từ HSG hiển thị trực tiếp ở **cấp 1** trong môn `HSG Toán` (`hsg`), bật sẵn chế độ **Lưới nhanh `01..40`**, có badge phân biệt `🔗 Kho HSG`, vẫn cho phép kéo thả `⋮⋮` vào nhánh con khác và tự giữ vị trí khi đồng bộ lại.
4. **Thang điểm & Cấu trúc đề linh hoạt**:
   - Mặc định vẫn là **6 câu tự luận `4 - 4 - 3 - 3 - 3 - 3 = 20đ`**.
   - Cả hai web đều cho phép chọn preset hoặc tùy chỉnh linh hoạt thang điểm (`10`, `20`, tùy chỉnh bất kỳ), số câu/phần, tên câu và điểm tối đa từng câu ở cả **cấp Bộ đề** (`scoringTemplate`) lẫn **từng đề** (`scoring` / `maxScore`).
   - Bảo toàn chi tiết từng câu & nguyên nhân mất điểm (`reasons`) bên StudyOS khi sửa nhanh bên HSG; vẽ Biểu đồ phong độ và tính mức độ làm chủ chính xác theo `%` (`score / maxScore`).
5. **Đồng bộ trọn vẹn hệ sinh thái StudyOS**:
   - Bao gồm Focus & Thi thật 120p (đẩy ngược tổng giờ Focus về thẻ đề HSG), Lịch tuần (xếp lịch 1 đề + Modal Rải lịch nhiều đề vào khe giờ trống tránh TKB 12A2/TENS + nhắc lịch PWA + nút mở đề/Thi thật từ Chi tiết việc), Auto-Scheduler ôn dạng yếu (gom cả đề `Xem lại` / điểm yếu), Biểu đồ phong độ tách theo Bộ đề, Tab Hôm nay tối giản, và cầu nối offline Same-Origin `localStorage` chạy song song Firebase Firestore.

---

## Kiến trúc hệ sinh thái & Hợp đồng dữ liệu dùng chung

```mermaid
flowchart TD
    subgraph HSG["Repo 1: hsg_toan_tphcm (Kho Bộ Đề Riêng)"]
        HSG_STORE["js/exam-sets-store.js<br/>examSets + HsgPdfBlobStore (IndexedDB)<br/>+ scoringTemplate + studyosStats"]
        HSG_UI["js/exam-sets-ui.js & js/app.js<br/>Deep-link Receiver · Thang điểm linh hoạt<br/>Huy hiệu Focus/Lịch/Lỗi · ↗ Mở StudyOS"]
        HSG_SYNC["js/sync.js<br/>Ghi hsg_exam_sets (<=700KB) & hsg_exam_sets_meta<br/>Đọc/nghe studyos_hsg_sets_bridge"]
    end

    subgraph CLOUD["Firebase Firestore (studyos-2027-9e79b) & Same-Origin Mirror"]
        DOC_META["Firestore: users/{uid}/studyos/hsg_exam_sets_meta<br/>Local Mirror: hsg_exam_sets_meta_bridge_v1<br/>(Chi metadata nhe <150KB, 0 PDF, 0 Base64)"]
        DOC_BRIDGE["Firestore: users/{uid}/studyos/studyos_hsg_sets_bridge<br/>Local Mirror: studyos_hsg_sets_bridge_v1<br/>(Diem chi tiet, Trang thai, FocusSec, Lich hen)"]
    end

    subgraph SOS["Repo 2: studyos-2027 (Hệ sinh thái StudyOS)"]
        SOS_SYNC["hsg-sets-sync.js & sync.js<br/>Reconcile 2 chieu · Chong ping-pong<br/>Xoa an toan · Khop de cu hsg_exam_inbox"]
        SOS_MASTERY["mastery-store.js & mastery.js<br/>Cap 1 mon HSG (Luoi 01..40) · Lich su de<br/>Giu vi tri keo tha · Auto-Review de yeu"]
        SOS_ECO["app.js · pomodoro.js · reminders.js · resources.js<br/>Cham diem linh hoat · Bieu do da thang diem<br/>Focus 120p · Rai lich bo de · PWA Nhac lich · Tab Hom nay"]
    end

    HSG_STORE --> HSG_SYNC
    HSG_SYNC -->|"Chi hsg_toan_tphcm ghi"| DOC_META
    DOC_META -->|"studyos-2027 doc/onSnapshot/storage"| SOS_SYNC
    SOS_SYNC --> SOS_MASTERY --> SOS_ECO
    SOS_ECO -->|"Ghi patch khi doi"| SOS_SYNC
    SOS_SYNC -->|"Chi studyos-2027 ghi"| DOC_BRIDGE
    DOC_BRIDGE -->|"hsg_toan_tphcm doc/onSnapshot/storage"| HSG_SYNC
    HSG_UI <-->|"Deep-link URL ?workspace=exam-sets / ?openHsgSet="| SOS_ECO
```

### Hợp đồng kỹ thuật & Schema mở rộng (Tương thích ngược 100%)

#### 1. Chuẩn Thang điểm & Cấu trúc đề linh hoạt (`SCORING_PRESETS` & `scoringTemplate`)
Mặc định toàn hệ thống vẫn là `hsg_tphcm_6`:
```js
const SCORING_PRESETS = {
  hsg_tphcm_6: {
    key: 'hsg_tphcm_6',
    label: 'HSG TP.HCM 6 câu (4-4-3-3-3-3 = 20đ)',
    maxScore: 20,
    questions: [
      { num: 1, label: 'Câu 1', max: 4 },
      { num: 2, label: 'Câu 2', max: 4 },
      { num: 3, label: 'Câu 3', max: 3 },
      { num: 4, label: 'Câu 4', max: 3 },
      { num: 5, label: 'Câu 5', max: 3 },
      { num: 6, label: 'Câu 6', max: 3 }
    ]
  },
  hsg_5q_20:   { key: 'hsg_5q_20',   label: '5 câu tự luận đều (4-4-4-4-4 = 20đ)', maxScore: 20, questions: [/* 5 x 4 */] },
  hsg_7q_20:   { key: 'hsg_7q_20',   label: '7 câu tự luận (20đ)', maxScore: 20, questions: [/* 3,3,3,3,3,2.5,2.5 */] },
  essay_10_5q: { key: 'essay_10_5q', label: 'Thang 10 (5 câu x 2đ)', maxScore: 10, questions: [/* 5 x 2 */] },
  mixed_20:    { key: 'mixed_20',    label: 'TN + Tự luận (20đ: TN 6 + Đ/S 4 + TL 4-3-3)', maxScore: 20, questions: [/* Phần I TN:6, Phần II Đ/S:4, Câu 1 TL:4, Câu 2 TL:3, Câu 3 TL:3 */] },
  tn_10:       { key: 'tn_10',       label: 'Thang 10 chuẩn 3 phần (3-4-3)', maxScore: 10, questions: [/* Phần I:3, Phần II:4, Phần III:3 */] }
};
```
- **`scoringTemplate`** (lưu ở cấp Bộ đề và tùy chọn làm mặc định khi tạo đề mới):
  ```js
  scoringTemplate: {
    presetKey: 'hsg_tphcm_6', // hoặc 'custom'
    maxScore: 20,             // tổng các q.max
    questions: [
      { num: 1, label: 'Câu 1', max: 4 }
      // ...
    ]
  }
  ```
- **Trên từng `exam`** (trong cả `examSets[].exams[]` lẫn `state.exams[].scoring`):
  - `scoring.questions[]`: `{ num, label, max, score, note }` (giữ tương thích ngược với `state.exams` cũ không có `label` — fallback `` `Câu ${q.num}` ``).
  - `maxScore`: luôn bằng tổng `scoring.questions` hoặc `scoringTemplate.maxScore` (không còn khóa cứng `20`).
  - Quy đổi mức độ thành thạo theo **tỷ lệ phần trăm** (`ratio = score / maxScore`) trong `StudyOSMastery.suggestLevelFromScore`:
    - `ratio < 0.65` (`< 13/20` hoặc `< 6.5/10`) → Level `1` (*Còn yếu*).
    - `ratio < 0.825` (`< 16.5/20` hoặc `< 8.25/10`) → Level `2` (*Tạm ổn*).
    - `ratio >= 0.825` (`>= 16.5/20` hoặc `>= 8.25/10`) → Level `3` (*Vững*).

#### 2. Document Cầu nối 1: `users/{uid}/studyos/hsg_exam_sets_meta` (CHỈ `hsg_toan_tphcm` ghi)
- Cùng một bản sao cục bộ `localStorage` cùng origin: `hsg_exam_sets_meta_bridge_v1`.
- **Chỉ chứa metadata nhẹ (< 150 KB, không chia mảnh)**: Tuyệt đối không chứa nội dung `questions[]` đề KaTeX, không chứa ảnh Base64 `diagramImg`, không chứa binary PDF.
```js
{
  schemaVersion: 1,
  updatedAt: 1733900000000,
  clientId: 'hsg_...',
  sets: [
    {
      id: 'set_...',
      name: 'Bộ 30 Đề HSG TP.HCM 2026',
      description: '...',
      mode: 'pdf', // 'pdf' | 'katex' | 'hybrid'
      deleted: false,
      deletedAt: null,
      createdAt: 1733800000000,
      updatedAt: 1733900000000,
      defaultDuration: 120,
      scoringTemplate: { presetKey: 'hsg_tphcm_6', maxScore: 20, questions: [/* ... */] },
      pdfMeta: { fileName: '30-de.pdf', totalPages: 180 }, // chỉ tên & số trang để hiển thị
      lastOrigin: 'hsg' | 'studyos',
      exams: [
        {
          id: 'ex_...',
          order: 1,
          title: 'Đề số 01',
          subtitle: 'Sở GD&ĐT TP.HCM 2025',
          type: 'pdf', // 'pdf' | 'katex'
          examPages: { start: 1, end: 3 },
          answerPages: { start: 4, end: 7 },
          questionCount: 6,
          status: 'todo' | 'review' | 'done',
          pending: false,
          score: null,
          maxScore: 20,
          scoring: null, // hoặc { mode: 'hsg', presetKey, maxScore, questions: [{ num, label, max, score, note }] }
          note: '',
          duration: 120,
          doneAt: null,
          updatedAt: 1733900000000,
          lastOrigin: 'hsg' | 'studyos'
        }
      ]
    }
  ]
}
```

#### 3. Document Cầu nối 2: `users/{uid}/studyos/studyos_hsg_sets_bridge` (CHỈ `studyos-2027` ghi)
- Cùng một bản sao cục bộ `localStorage` cùng origin: `studyos_hsg_sets_bridge_v1`.
```js
{
  schemaVersion: 1,
  updatedAt: 1733900100000,
  clientId: 'dev_...',
  setPatches: {
    'set_...': {
      setId: 'set_...',
      name: 'Bộ 30 Đề HSG TP.HCM 2026',
      description: '...',
      defaultDuration: 120,
      scoringTemplate: { /* ... */ },
      createdFromStudyOS: false, // true nếu người dùng tạo mới từ StudyOS và bật đồng bộ sang HSG
      deletedInHsg: false,       // luôn false trừ khi tạo mới rồi muốn gợi ý
      updatedAt: 1733900100000,
      lastOrigin: 'studyos'
    }
  },
  examPatches: {
    'set_...::ex_...': {
      setId: 'set_...',
      examId: 'ex_...',
      order: 1,
      title: 'Đề số 01',
      status: 'done' | 'review' | 'todo',
      pending: false,
      score: 17.5,
      maxScore: 20,
      scoring: { mode: 'hsg', presetKey: 'hsg_tphcm_6', maxScore: 20, questions: [/* ... */] },
      note: 'Nhắc lại bài bất đẳng thức',
      reasons: ['Tính toán nhầm', 'Thiếu điều kiện'],
      mistakes: 'Câu 4 thiếu xét biên',
      comment: 'Làm chắc câu 1-3',
      duration: 115,
      doneAt: 1733900100000,
      // Các trường thống kê ngược từ StudyOS (chỉ hiển thị, không làm tăng updatedAt khi HSG đọc):
      focusSeconds: 5400,
      nextScheduledAt: '2026-12-14T19:30',
      studyosNodeId: 'st_...',
      studyosExamId: 'exam_...',
      createdFromStudyOS: false,
      updatedAt: 1733900100000,
      lastOrigin: 'studyos'
    }
  }
}
```

#### 4. Các trường bổ sung tương thích ngược trong `studyos-2027`
- **`state.mastery` (`exam_set` & `exam` node)**:
  ```js
  hsgSyncRef: {
    source: 'hsg_exam_sets',
    setId: 'set_...',
    examId: 'ex_...',          // chỉ có ở nodeKind === 'exam'
    mode: 'pdf' | 'katex' | 'hybrid',
    examPages: { start: 1, end: 3 },
    answerPages: { start: 4, end: 7 },
    pdfFileName: '30-de.pdf',
    totalPdfPages: 180,
    lastSyncedAt: 1733900100000
  },
  scoringTemplate: { /* trên node exam_set */ },
  examMaxScore: 20             // trên node exam / exam_set
  ```
- **`state.exams[]`**:
  - `hsgSyncRef: { setId, examId }` và `hsgDetached: true` (nếu đề gốc đã bị xóa ở HSG nhưng lịch sử điểm vẫn được giữ lại).
- **`state.tasks[]`**:
  - `masteryExamRef: { subjectId, nodeId, setNodeId, hsgSetId, hsgExamId, mode: 'exam' | 'review' }`.
- **`state.settings`**:
  - `hsgDismissedSyncKeys: []` (danh sách `setId` hoặc `${setId}::${examId}` người dùng đã ẩn khỏi StudyOS, giới hạn tối đa 200 phần tử).
  - `hsgExamSetsMetaCache: null` (bản cache nhẹ cho lần mở trang offline).

#### 5. Quy tắc chống vòng lặp ping-pong & Xóa an toàn
1. **Chống lặp tuyệt đối**:
   - Mọi bản ghi đổi từ *bên nhận* sang *bên gửi* chỉ cập nhật nếu `incoming.updatedAt > local.updatedAt` **VÀ** phần giá trị cốt lõi thực sự khác biệt (so sánh `payloadHash`).
   - Khi áp dữ liệu từ cầu nối (`isApplyingBridge`), hệ thống **không ghi ngược lại** bridge timestamp; các trường thống kê hiển thị thuần túy (`focusSeconds`, `nextScheduledAt`, `studyosStats`) nằm tách khỏi `contentUpdatedAt` để không kích hoạt đồng bộ lại.
2. **Ma trận Xóa an toàn**:
   - Xóa ở **StudyOS** → thêm key vào `hsgDismissedSyncKeys`, gỡ node khỏi `state.mastery`, **giữ nguyên** bản ghi điểm `state.exams` (nếu có) và **tuyệt đối không** phát lệnh xóa sang `hsg_toan_tphcm`. Người dùng có thể bấm **`↻ Khôi phục bộ đề HSG đã ẩn`** bất kỳ lúc nào.
   - Xóa ở **`hsg_toan_tphcm`** → `set.deleted = true` (hoặc bỏ `examId` khỏi `set.exams` trong `hsg_exam_sets_meta`). StudyOS xóa node `exam` chưa làm; với đề đã có điểm/chờ chấm trong `state.exams`, StudyOS **giữ lại** bản ghi `state.exams` (đặt `hsgDetached: true`, gỡ `masteryRef` nếu node bị xóa) để không mất phong độ & lỗi sai.

#### 6. Hợp đồng Deep-link 2 chiều (cùng origin `https://baobaby0612-bot.github.io/`)
- **StudyOS → HSG**:
  - `https://baobaby0612-bot.github.io/hsg_toan_tphcm/?workspace=exam-sets&set=<setId>&exam=<examId>&tab=<exam|answer>&action=<view|print>`
  - Hỗ trợ `window.HSG_BANK_BASE_URL` để test trên local server đa cổng/cùng cổng.
  - Bên `hsg_toan_tphcm`: Nếu Cloud Sync chưa tải xong lúc vừa mở URL, lưu vào `window.__pendingExamSetDeepLink` và tự động thực thi ngay khi `mergeRemoteExamSets()` hoàn tất.
- **HSG → StudyOS**:
  - `https://baobaby0612-bot.github.io/studyos-2027/?openHsgSet=<setId>&openHsgExam=<examId>&action=<detail|grade|timer>`
  - Hỗ trợ `window.STUDYOS_TARGET_URL`; tự mở đúng tab `Chuyên đề & Luyện đề` → môn `HSG Toán` → Bộ đề/Đề tương ứng và bật popup Chi tiết / Chấm điểm / Thi thật 120p.

---

### Quy ước bất biến xuyên suốt 5 Phase

1. **Không phá dữ liệu gốc của cả 2 ứng dụng**:
   - `hsg_toan_tphcm`: giữ nguyên `PROBLEMS`, `TOPICS`, `problemStatus`, `hsg_toan12_tphcm_state_v1`, `hsg_exam_sets_v1`, `HsgPdfBlobStore` (IndexedDB). Tiến độ Kho Bộ Đề Riêng tuyệt đối tách khỏi 6 chuyên đề Ngân hàng (`computeHsgTopicSummary`).
   - `studyos-2027`: giữ nguyên `STORAGE_KEY = 'studyos_2027_v1'` và 5 doc gốc (`calendar`, `exams`, `pomodoro`, `mastery`, `resources`). Hai ứng dụng **không bao giờ ghi đè** vào các document Firestore thuộc quyền sở hữu của nhau — chỉ giao tiếp qua cặp cầu nối `hsg_exam_sets_meta` (HSG ghi) và `studyos_hsg_sets_bridge` (StudyOS ghi).
2. **Kích thước Firestore & Ảnh**: `hsg_exam_sets_meta` và `studyos_hsg_sets_bridge` luôn dưới `MAX_DOC_BYTES` (`700 KB`), không chứa chuỗi `data:image` hay binary PDF; `hsg_exam_sets` vẫn chia mảnh tới 120 doc như cũ.
3. **Bảo mật & Chống XSS**: Không đồng bộ/export Gemini API Key hay TENS Secret; mọi chuỗi tên đề/ghi chú từ nguồn cầu nối đi qua `escapeHtml(...)` và URL qua `normalizeUrl(...)`.
4. **Chuẩn UI/UX, IME & Cache-busting**: Dùng `askConfirm`, `showToast`, `StudyOSModalStack`, `hardenVietnameseTextInputs`, không tràn ngang `360×800` / `390×844`, và luôn tăng `?v=N` trong `index.html` ở **cả hai repo** cho mọi JS/CSS vừa sửa.
5. **Tự động Git & GitHub ở CẢ HAI REPO**: Sau khi kiểm thử xong mỗi Phase, AI tự động `git commit` và `git push origin main` cho cả hai repo liên quan và in sẵn Prompt Phase kế tiếp.

---

## Quy trình chuẩn khi chạy 1 Phase ở phiên chat mới

Mỗi lần mở phiên chat mới để thực hiện **Phase N**, AI phải làm đúng 6 bước:
1. Đọc [`AGENTS.md`](../../AGENTS.md) ở `studyos-2027`, [`../../../hsg_toan_tphcm/AGENTS.md`](../../../hsg_toan_tphcm/AGENTS.md) ở `hsg_toan_tphcm`, file Megaplan này và file `docs/plans/hsg-sync-phase-N-*.md` tương ứng.
2. Chỉ triển khai trọn vẹn đúng phạm vi **Phase N** (không làm lan sang Phase N+1).
3. Viết code sạch, tương thích Desktop & Mobile (`360px` / `390px`), tăng `?v=...` trong `index.html` của những repo có sửa JS/CSS.
4. Kiểm thử đầy đủ theo mục `Kế hoạch kiểm thử` của Phase N (`node --check`, unit test Node khi có, kiểm tra trình duyệt thật HTTP server cục bộ).
5. Cập nhật `AGENTS.md` (nếu có module/doc/quy tắc mới) và đánh dấu `- [x]` cho Phase N trong file Megaplan này.
6. Tự động thực hiện trọn gói `git pull --rebase origin main` (khi cần) → `git add` → `git commit` → `git push origin main` ở **CẢ HAI REPO** có thay đổi, rồi **in nguyên văn khung Prompt mở phiên Phase N+1** ở cuối câu trả lời (hoặc báo cáo tổng kết toàn đợt khi hoàn tất Phase 5).
