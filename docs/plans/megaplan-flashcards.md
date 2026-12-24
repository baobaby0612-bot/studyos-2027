# Megaplan: Hệ thống Flashcard Thông minh (`studyos-2027`)

> **Trạng thái**: 🟢 **Đã hoàn tất 3/6 Phase — sẵn sàng triển khai Phase 4** (`fc-phase-1`, `fc-phase-2` & `fc-phase-3` đã kiểm thử xanh & push `main`).
> **Phạm vi**: Duy nhất repo `studyos-2027` (không sửa đổi schema của `hsg_toan_tphcm`, bảo toàn tương thích ngược `state`/`studyos_2027_v1`, `widget-bridge.js`, Android App).

---

## 1. Mục tiêu & 5 Quyết định thiết kế đã chốt

Xây dựng tab **`🃏 Flashcard`** trong StudyOS 2027 theo đúng kiến trúc tách rời module (giống `journal-store.js` & `exam-papers.js`), cho phép học sinh ôn nhanh lý thuyết và lỗi sai theo từng bài học, từng mục nhỏ:

1. **Vị trí & Cây thư mục dùng chung**:
   - Tab riêng **`🃏 Flashcard`** (`data-tab="flashcards"`) trên Sidebar (ngay sau `Chuyên đề & Luyện đề`, kèm huy hiệu `#nav-fc-due-badge` báo số thẻ đến hạn hôm nay khi `> 0`).
   - Dùng chung 100% **cây 4 tầng** từ `StudyOSMastery` (`state.mastery`): **Môn → Chuyên đề / Sách (Tầng 1) → Chương / Phần (Tầng 2) → Dạng / Bài học (Tầng 3) → Mục nhỏ (Tầng 4)**.
   - Mở nhanh 2 chiều giữa `Chuyên đề & Luyện đề` ↔ `Flashcard`; cho phép thêm nhanh Bài học / Mục nhỏ ngay từ tab Flashcard (ghi thẳng vào `StudyOSMastery`).
   - Nếu một node bên Chuyên đề bị xóa, thẻ gắn vào node đó **không bị xóa theo** mà tự chuyển vào nhóm **`📦 Thẻ chưa gắn mục`** của môn tương ứng để dời sang nhánh khác.
2. **2 Bộ thẻ trong từng bài học / mục nhỏ**:
   - `deckType: 'theory'` (**📘 Lý thuyết**): định nghĩa, công thức, định lý, phương pháp giải, dấu hiệu nhận biết.
   - `deckType: 'mistake'` (**⚠️ Lỗi sai hay mắc**): mặt trước là *Bẫy / Tình huống dễ sai*, mặt sau là *Cách tránh & Cách làm đúng* + *Ví dụ minh họa*.
3. **Thuật toán ôn tập SM-2 (Anki) + Ôn tự do / Nhồi + Gộp nhánh**:
   - **SM-2**: 4 nút `1: Quên (Again)` · `2: Khó (Hard)` · `3: Ổn (Good)` · `4: Dễ (Easy)`, tự tính `interval`, `easeFactor` (sàn `1.3`), `repetitions`, `lapses`, `dueDate` (`YYYY-MM-DD`), hiển thị khoảng thời gian ôn dự kiến trên từng nút và ghi `dailyReviews[isoDate]` để tính Streak ôn thẻ.
   - **Ôn tự do / Nhồi trước thi (Cram Mode)**: ôn toàn bộ thẻ trong nhánh mà **không làm lệch lịch SM-2**; hỗ trợ đảo thứ tự, lọc riêng `Lỗi sai` / `Chưa vững`, đảo mặt `Sau → Trước`.
   - **Gộp ôn theo cây**: bật/tắt gộp toàn bộ thẻ của các mục con (ôn cả 1 Môn, 1 Chuyên đề, 1 Chương, hoặc riêng 1 Bài học / Mục nhỏ).
4. **Định dạng nhập AI chuẩn JSON + KaTeX + Ảnh minh họa**:
   - Tái sử dụng lazy-loader KaTeX trong `window.StudyOSExamPapers` (`ensureKatexLoaded()`, `renderMathInScope(el)`, `repairLatexText`, `autoWrapBareLatex`) với fallback tự nạp CDN KaTeX `0.16.9`.
   - Parser `parseAiFlashcardsJson`: tự trích khối JSON kể cả khi AI kèm văn bản thừa, tự sửa lỗi backslash LaTeX đơn (`\frac`, `\sqrt`, `\alpha`...) tránh lỗi `JSON.parse`, xem trước thẻ đã render KaTeX, phát hiện thẻ trùng lặp (`dedupe`), hỗ trợ tự tạo Mục nhỏ (`subtopic`) trong `StudyOSMastery` nếu AI gợi ý.
   - Hỗ trợ dán ảnh (`Ctrl+V`) hoặc tải file cho mặt trước/mặt sau từng thẻ, tự nén JPEG `<= 800px` nền trắng để không phình bộ nhớ.
5. **Bộ Tạo Prompt tùy biến cho AI Agent bên ngoài + Kéo lỗi sai từ Đề thi**:
   - Modal `#modal-fc-ai-hub` 2 tab (Sliding Pill): **Tab 1: `✨ Tạo Prompt cho AI Agent`** (tự điền ngữ cảnh 4 tầng; chọn nguồn đầu vào *Ảnh bài học / Video-Transcript / Ảnh bài sai*; chọn bộ *Lý thuyết / Lỗi sai / Cả 2*; chọn mức chi tiết *Cô đọng / Chuẩn HSG-THPT / Phân tích sâu bẫy & mẹo*; chọn số thẻ, tự chia `subtopic`, ghi chú thêm; bấm 1 chạm Copy) và **Tab 2: `📥 Dán JSON từ AI & Xem trước`**.
   - Nút **`🃏 Tạo Flashcard Lỗi sai`** ngay trên từng câu sai / câu lưu ý trong `#modal-exam-detail` & danh sách `exam_extracts`, tự điền mặt trước/mặt sau KaTeX với `deckType: 'mistake'` và `sourceRef` chống trùng.

---

## 2. Kiến trúc Module & Tệp liên quan

| File | Trạng thái | Vai trò |
|---|---|---|
| `flashcards-store.js` | **NEW (Phase 1)** | Expose `window.StudyOSFlashcards` (+ `module.exports`): `studyos_flashcards_v1`, CRUD, SM-2 Engine, rollup cây 4 tầng, fallback node bị xóa, parser & fixer JSON AI, dedupe, chunking `<= 700 KB`, `mergeRemote` với `tombstones`. |
| `scripts/test-flashcards.mjs` | **NEW (Phase 1)** | Bộ unit test Node kiểm tra SM-2, rollup cây, orphan fallback, parser JSON AI lỗi backslash, dedupe, chunking `<= 700 KB`, merge conflict. |
| `flashcards.js` | **NEW (Phase 2–4)** | Expose `window.StudyOSFlashcardsUI`, `window.openFlashcardsForNode`, inject tab/view `🃏 Flashcard`, cây 4 tầng, `#modal-fc-editor`, `#modal-fc-study` (3D Flip + SM-2 + Cram), `#modal-fc-ai-hub` (Prompt Builder + Import JSON Preview). |
| `flashcards.css` | **NEW (Phase 2–4)** | Giao diện Dark Pastel cho Workspace 2 cột, thẻ 3D Flip, Study Overlay, AI Prompt Builder, responsive Mobile `360px` không tràn ngang. |
| `sync.js` | **MODIFY (Phase 1)** | Đồng bộ 2 chiều Firestore `flashcards` (+ mảnh `flashcards_c1..cN <= 700 KB`), hỗ trợ cả Web SDK lẫn Android NativeBridge (theo đúng mẫu `exam_extracts`). |
| `app.js` | **MODIFY (Phase 1, 2, 5)** | Xuất/nhập field `flashcards` trong `.json` sao lưu; hỗ trợ `switchTab('flashcards')`; nút tạo Flashcard từ câu sai/lưu ý trong `#modal-exam-detail`. |
| `mastery.js` | **MODIFY (Phase 5)** | Badge số thẻ Flashcard & nút mở nhanh sang tab Flashcard trên node cây 4 tầng; thẻ/pill nhắc nhanh `🃏 Flashcard hôm nay` trên Tab `Hôm nay`. |
| `exam-papers.js` | **MODIFY (Phase 5)** | Nút `🃏 Tạo Flashcard Lỗi sai` trên từng câu sai/lưu ý của `exam_extracts`. |
| `resources.js` | **MODIFY (Phase 5)** | Deep-link `?tab=flashcards&subject=...&node=...`. |
| `index.html` | **MODIFY (Phase 1–5)** | Nạp `flashcards-store.js`, `flashcards.js`, `flashcards.css` đúng thứ tự và luôn tăng `?v=N` cho mọi asset đã sửa. |

---

## 3. Hợp đồng Dữ liệu (Data Contract)

### 3.1. `localStorage`: `studyos_flashcards_v1` (tách hoàn toàn khỏi `state`)

```json
{
  "version": 1,
  "updatedAt": 1766563200000,
  "settings": {
    "dailyNewLimit": 20,
    "showHintByDefault": false,
    "cramShuffle": true,
    "lastSubjectKey": "toan",
    "lastNodeId": ""
  },
  "tombstones": {
    "fc_abc123": 1766563200000
  },
  "dailyReviews": {
    "2026-12-24": { "reviewed": 12, "again": 2, "hard": 3, "good": 5, "easy": 2 }
  },
  "cards": {
    "fc_abc123": {
      "id": "fc_abc123",
      "subjectKey": "toan",
      "nodeId": "node_xyz",
      "nodePathHint": "Hàm số > Cực trị > Điều kiện cần & đủ",
      "deckType": "theory",
      "front": "Nêu **định lý dấu hiệu 2** để tìm cực trị tại $x_0$?",
      "back": "Nếu $f'(x_0)=0$ và:\n- $f''(x_0) > 0 \\Rightarrow$ **cực tiểu**.\n- $f''(x_0) < 0 \\Rightarrow$ **cực đại**.",
      "hint": "Xét dấu đạo hàm cấp 2 tại điểm dừng",
      "frontImage": "",
      "backImage": "",
      "tags": ["dao-ham", "cuc-tri"],
      "sourceType": "ai_image",
      "sourceRef": "",
      "srs": {
        "interval": 1,
        "easeFactor": 2.5,
        "repetitions": 1,
        "lapses": 0,
        "dueDate": "2026-12-25",
        "lastReviewedAt": 1766563200000
      },
      "createdAt": 1766560000000,
      "updatedAt": 1766563200000
    }
  }
}
```

- `deckType`: `'theory' | 'mistake'`.
- `sourceType`: `'manual' | 'ai_image' | 'ai_video' | 'ai_mistake' | 'exam_extract'`.
- `sourceRef`: khóa chống trùng (ví dụ `exam:<examId>:<qKey>` khi kéo 1 chạm từ Đề thi).
- `frontImage` / `backImage`: data URL JPEG nén `<= 800px` (hoặc `""`).

### 3.2. Schema JSON chuẩn cho AI Agent bên ngoài

```json
{
  "format": "studyos_flashcards_v1",
  "context": {
    "subject": "Toán TN THPT",
    "topic": "Ứng dụng đạo hàm",
    "lesson": "Cực trị của hàm số"
  },
  "cards": [
    {
      "deckType": "theory",
      "subtopic": "Dấu hiệu 2 tìm cực trị",
      "front": "Câu hỏi / tình huống gợi nhớ (dùng $...$ cho công thức LaTeX)",
      "back": "Câu trả lời cô đọng, chính xác (dùng $...$ hoặc $$...$$)",
      "hint": "Gợi ý ngắn (có thể để rỗng)",
      "tags": ["cuc-tri", "cong-thuc"]
    },
    {
      "deckType": "mistake",
      "subtopic": "Điều kiện cần cực trị",
      "front": "Bẫy: Nếu $f'(x_0) = 0$ thì kết luận $x_0$ là điểm cực trị đúng không?",
      "back": "SAI! Ví dụ $f(x)=x^3$ có $f'(0)=0$ nhưng không có cực trị. Phải kiểm tra thêm $f'(x)$ **đổi dấu** qua $x_0$ (hoặc $f''(x_0)\\neq 0$).",
      "hint": "Kiểm tra điều kiện đủ",
      "tags": ["bay-thuong-gap"]
    }
  ]
}
```

### 3.3. Schema Firestore `users/{uid}/studyos/flashcards*`
- Chia mảnh giống `exam_extracts`:
  - `flashcards` (mảnh 0 / metadata): `{ chunkCount, updatedAt, clientId, settings, tombstones, dailyReviews, cards: [...] }`
  - `flashcards_c1`..`flashcards_cN` (nếu vượt `700 KB` UTF-8): `{ chunkIndex, updatedAt, clientId, cards: [...] }`
- Tuyệt đối không ghi đè sang `calendar`, `exams`, `mastery`, `exam_extracts`, hay bất kỳ doc nào của `hsg_toan_tphcm`.

---

## 4. Lộ trình 6 Phase

| Phase | File kế hoạch | Nội dung chính | Trạng thái |
|---|---|---|---|
| **Phase 1** | [`fc-phase-1-store-sm2-sync.md`](./fc-phase-1-store-sm2-sync.md) | Lõi `flashcards-store.js`, SM-2, Parser JSON AI + sửa backslash, dedupe, sync Firestore chia mảnh `<= 700 KB`, export/import `.json`, unit test `test-flashcards.mjs`. | ✅ Hoàn tất |
| **Phase 2** | [`fc-phase-2-workspace-tree-crud.md`](./fc-phase-2-workspace-tree-crud.md) | Tab `🃏 Flashcard`, cây 4 tầng dùng chung `StudyOSMastery`, nhóm thẻ chưa gắn mục, lọc 2 bộ Lý thuyết/Lỗi sai, `#modal-fc-editor` + dán ảnh nén `<= 800px` + KaTeX live preview. | ✅ Hoàn tất |
| **Phase 3** | [`fc-phase-3-study-session.md`](./fc-phase-3-study-session.md) | Trình học `#modal-fc-study`: lật 3D, SM-2 (`1-4`), Ôn tự do/Nhồi (Cram), gộp nhánh con, đảo mặt, phím tắt PC, tổng kết phiên & confetti pastel. | ✅ Hoàn tất |
| **Phase 4** | [`fc-phase-4-ai-prompt-import.md`](./fc-phase-4-ai-prompt-import.md) | Modal `#modal-fc-ai-hub` 2 tab: Bộ tạo Prompt tùy biến (3 nguồn × 3 loại bộ × 3 mức chi tiết + 1 chạm Copy) & Trình dán JSON AI + xem trước KaTeX + gắn cờ trùng + tự tạo `subtopic`. | 🟡 Sẵn sàng triển khai |
| **Phase 5** | [`fc-phase-5-ecosystem-links.md`](./fc-phase-5-ecosystem-links.md) | Kết nối 2 chiều `Chuyên đề & Luyện đề` ↔ `Flashcard`, nút 1 chạm tạo Flashcard Lỗi sai từ `#modal-exam-detail`/`exam_extracts`, thẻ nhắc nhanh trên Tab `Hôm nay`, deep-link URL. | ⚪ Chưa bắt đầu |
| **Phase 6** | [`fc-phase-6-full-qa-stabilization.md`](./fc-phase-6-full-qa-stabilization.md) | Kiểm thử tổng toàn diện E2E 10 hạng mục trên Desktop `1280×800` & Mobile `360×800`, kiểm chứng Cloud chunking & hồi quy toàn app, sửa triệt để lỗi phát sinh. | ⚪ Chưa bắt đầu |

---

## 5. Khung Prompt mở phiên nhanh cho từng Phase

### Phase 1
```text
Hãy triển khai Phase 1 của hệ thống Flashcard Thông minh cho StudyOS 2027.
Đọc AGENTS.md, docs/plans/megaplan-flashcards.md và docs/plans/fc-phase-1-store-sm2-sync.md trước khi sửa code.
Sau khi code xong: chạy node --check cho mọi file JS đã sửa, chạy node scripts/test-flashcards.mjs, tăng ?v=N trong index.html, cập nhật AGENTS.md (trạng thái Phase 1 & file/schema mới), tự động git commit + git push origin main, và in sẵn nguyên văn Prompt mở phiên Phase 2.
```

### Phase 2
```text
Hãy triển khai Phase 2 của hệ thống Flashcard Thông minh cho StudyOS 2027.
Đọc AGENTS.md, docs/plans/megaplan-flashcards.md và docs/plans/fc-phase-2-workspace-tree-crud.md trước khi sửa code.
Sau khi code xong: chạy node --check, kiểm tra giao diện trên Desktop 1280x800 & Mobile 360x800 (0 lỗi Console, 0 tràn ngang), tăng ?v=N trong index.html, cập nhật AGENTS.md, tự động git commit + git push origin main, và in sẵn nguyên văn Prompt mở phiên Phase 3.
```

### Phase 3
```text
Hãy triển khai Phase 3 của hệ thống Flashcard Thông minh cho StudyOS 2027.
Đọc AGENTS.md, docs/plans/megaplan-flashcards.md và docs/plans/fc-phase-3-study-session.md trước khi sửa code.
Sau khi code xong: chạy node --check & node scripts/test-flashcards.mjs, kiểm tra luồng học 3D Flip + SM-2 + Cram + Phím tắt trên Desktop & Mobile 360x800, tăng ?v=N trong index.html, cập nhật AGENTS.md, tự động git commit + git push origin main, và in sẵn nguyên văn Prompt mở phiên Phase 4.
```

### Phase 4
```text
Hãy triển khai Phase 4 của hệ thống Flashcard Thông minh cho StudyOS 2027.
Đọc AGENTS.md, docs/plans/megaplan-flashcards.md và docs/plans/fc-phase-4-ai-prompt-import.md trước khi sửa code.
Sau khi code xong: chạy node --check & node scripts/test-flashcards.mjs, kiểm tra bộ tạo Prompt đủ tổ hợp + Import JSON lỗi LaTeX + dedupe + tự tạo subtopic trên Desktop & Mobile 360x800, tăng ?v=N trong index.html, cập nhật AGENTS.md, tự động git commit + git push origin main, và in sẵn nguyên văn Prompt mở phiên Phase 5.
```

### Phase 5
```text
Hãy triển khai Phase 5 của hệ thống Flashcard Thông minh cho StudyOS 2027.
Đọc AGENTS.md, docs/plans/megaplan-flashcards.md và docs/plans/fc-phase-5-ecosystem-links.md trước khi sửa code.
Sau khi code xong: chạy node --check & toàn bộ unit test liên quan, kiểm tra liên kết 2 chiều Chuyên đề ↔ Flashcard, nút tạo Flashcard từ câu sai Đề thi, thẻ nhắc Tab Hôm nay & deep-link URL trên Desktop & Mobile 360x800, tăng ?v=N trong index.html, cập nhật AGENTS.md, tự động git commit + git push origin main, và in sẵn nguyên văn Prompt mở phiên Phase 6.
```

### Phase 6
```text
Hãy triển khai Phase 6 (Kiểm thử tổng toàn diện QA E2E & Ổn định hóa) của hệ thống Flashcard Thông minh cho StudyOS 2027.
Đọc AGENTS.md, docs/plans/megaplan-flashcards.md và docs/plans/fc-phase-6-full-qa-stabilization.md trước khi thực hiện.
Kiểm tra trọn bộ 10 hạng mục QA trên Desktop 1280x800 & Mobile 360x800, sửa triệt để mọi lỗi phát sinh, chạy lại toàn bộ unit test + node --check, tăng ?v=N nếu có sửa CSS/JS, cập nhật AGENTS.md đánh dấu hoàn tất 6/6 Phase, tự động git commit + git push origin main và báo cáo kết quả chi tiết.
```
