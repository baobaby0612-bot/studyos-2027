# Phase 1: Hệ thống Xếp tầng Modal (`z-index`) Toàn App & Chống lỗi gõ VNI `"DĐề"`

- **Phạm vi**: Truy quét và sửa triệt để mọi lỗi modal con bị che khuất phía sau modal cha hoặc drawer (PC & Mobile) bằng **Modal Stack Manager (`z-index` động)** tập trung; đồng thời khắc phục tận gốc lỗi bộ gõ tiếng Việt Windows UniKey/EVKey kiểu gõ VNI biến `"Đề"` thành `"DĐề"` tại ô Tên đề thi, Tiền tố tên đề, ô Tìm kiếm và các ô nhập văn bản khác.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Không (Phase khởi đầu).

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 1 của lộ trình Nâng cấp UX Chuyên đề – Luyện đề, Kéo thả, Quản lý Lỗi sai & AI Đọc Ghi chú theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-ux-polish-workflow.md và docs/plans/ux-phase-1-modal-stack-vni.md.
2. Triển khai trọn vẹn Phase 1:
   - Xây dựng window.StudyOSModalStack trong app.js dùng MutationObserver tự quản lý z-index động (từ 500 trở lên) cho mọi .modal-backdrop tĩnh lẫn tiêm động; gỡ bỏ các z-index cứng xung đột (#modal-exam 220 trong pomodoro.css, style="z-index:340" trong pomodoro.js); giữ #modal-confirm ở 950, popover ở 960, #toast ở 1000, #reminder-banner-stack ở 1200; tự đóng mobile drawer khi mở modal; chuẩn hóa phím Esc chỉ đóng duy nhất modal trên cùng (giữ nguyên cleanup activeExamMasteryRef).
   - Triển khai hardenVietnameseTextInputs & bindImeSafeInput (debounce 180ms + cờ compositionstart/compositionend + isComposing) chống lỗi gõ VNI UniKey/EVKey "Đề" -> "DĐề" trên toàn bộ các ô nhập (app.js, mastery.js, pomodoro.js, automation.js, index.html); đảm bảo không bao giờ ghi đè .value khi input đang focus.
   - Tăng ?v=... tương ứng trong index.html.
3. Kiểm thử đầy đủ: chạy node --check cho toàn bộ file JS đã sửa, chạy HTTP server cục bộ kiểm tra thực tế trên Desktop 1280×800 và Mobile 360×800 (mở chồng #modal-exam -> + Quản lý loại đề / ⚙ API Key, #modal-ai-syllabus -> ⚙ API Key, Pomodoro panel -> các modal, bất kỳ modal -> #modal-confirm, Esc đóng đúng 1 lớp trên cùng; mô phỏng gõ VNI / compositionend trên #exam-name, #batch-ex-prefix, #input-mastery-search, #mh-search-input, #pomo-exam-name; 0 lỗi Console, 0 tràn ngang).
4. Cập nhật AGENTS.md (nếu cần) và đánh dấu [x] Phase 1 trong docs/plans/megaplan-ux-polish-workflow.md.
5. Tự động git commit và git push origin main, rồi in nguyên văn Prompt mở phiên của Phase 2 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. Mở bất kỳ modal nào từ bên trong một modal hoặc drawer khác đều **luôn hiển thị rõ ràng ở lớp trên cùng**:
   - `#modal-exam` → **`+ Quản lý loại đề`** (`#modal-exam-cats`) nổi lên trên `#modal-exam` ngay lập tức, click bên ngoài hoặc nút `✕` chỉ đóng `#modal-exam-cats`, giữ nguyên dữ liệu đang nhập ở `#modal-exam`.
   - `#modal-exam` → **`⚙ API Key`** (`#modal-gemini-settings`) nổi lên trên `#modal-exam`.
   - `#modal-ai-syllabus` → **`⚙ API Key`** (`#modal-gemini-settings`) nổi lên trên `#modal-ai-syllabus` (dù `#modal-gemini-settings` nằm trước trong DOM).
   - `#modal-exam-detail` → Sửa kết quả (`#modal-exam`) → `+ Quản lý loại đề` / `#modal-confirm` xếp tầng chuẩn xác.
   - Tab `Focus & Thi thử` (kể cả khi mở Pomodoro Settings/Aesthetics drawer hoặc `#pomo-tasks-panel` overlay mobile) → mọi modal (`#modal-pomo-labels`, `#modal-pomo-move-to-mastery`, `#modal-mastery-node-edit`, `#modal-exam-submit-bridge`, `#modal-exam`, `#modal-confirm`) đều nổi lên trên drawer/panel.
   - Nhấn phím **`Escape`** chỉ đóng duy nhất modal đang nằm trên cùng; khi mở modal trên Mobile, thanh sidebar drawer tự đóng gọn nếu đang mở.
2. Gõ tiếng Việt kiểu **VNI trên Laptop Windows (UniKey/EVKey)** hoặc **telex/IME** với các từ có chữ `Đ`/`đ` (như `"Đề"`, `"Đề thi thử"`, `"Đề số"`, `"Độ thị"`, `"Đạo hàm"`) tại `#exam-name`, `#batch-ex-prefix`, `#input-mastery-search`, `#mh-search-input`, `#pomo-exam-name`, `#pt-m-detail-title`, `#pt-detail-title` và mọi ô nhập khác **không còn bị nhảy/nhân đôi thành `"DĐề"`**.
3. Toàn bộ hàm và file JS sạch lỗi cú pháp (`node --check` pass), 0 lỗi Console, 0 tràn ngang trên Desktop `1280×800` & Mobile `360×800`.

---

## Đặc tả kỹ thuật chi tiết

### 1. `[MODIFY] app.js`
1. **Xây dựng `window.StudyOSModalStack` (Modal Stack Manager dùng `MutationObserver`)**:
   - Đặt ngay phần tiện ích đầu app (trước `injectDynamicControls` / `init`):
     - Quy ước: `BASE_Z = 500`, `STEP = 2`, giữ danh sách `openStack` các `.modal-backdrop:not(.confirm-backdrop)` đang mở (không có class `hidden`).
     - `bringToFront(modalEl)`: gỡ `modalEl` khỏi vị trí cũ (nếu có) và đẩy lên cuối `openStack`, gán `modalEl.style.zIndex = String(BASE_Z + idx * STEP)` cho từng phần tử trong stack; đồng thời tự đóng mobile sidebar (`document.body.classList.remove('mobile-menu-open')`).
     - `syncModalStack()`: dọn bỏ các node đã bị ẩn (`.hidden`) hoặc bị xóa khỏi DOM (reset `el.style.zIndex = ''`), và với mọi `.modal-backdrop:not(.confirm-backdrop):not(.hidden)` mới mở mà chưa có trong `openStack` thì tự động `bringToFront(el)`.
     - Dùng 1 `MutationObserver` trên `document.body` (`{ subtree: true, childList: true, attributes: true, attributeFilter: ['class'] }`) để tự động bắt **mọi** modal tĩnh lẫn modal tiêm động (`#modal-exam`, `#modal-exam-cats`, `#modal-gemini-settings`, `#modal-ai-syllabus`, `#modal-smart-schedule`, `#modal-resources`, `#modal-quick-clip`, `#modal-reminder-settings`, `#modal-pomo-labels`, `#modal-pomo-move-to-mastery`, `#modal-mastery-subject`, `#modal-mastery-node-edit`, `#modal-mastery-batch-exams`, `#modal-exam-submit-bridge`, `#modal-auto-review`, `#modal-exam-detail`, v.v.) mà không bỏ sót modal nào.
     - Ngoài ra, chuẩn hóa click backdrop ngoài để đóng cho các modal thiếu click-outside (như `#modal-exam-cats`): gắn event delegation hoặc listener đóng đúng cách trên `#modal-exam-cats`.
     - **Xử lý phím `Escape` tập trung**:
       - Nếu `#modal-confirm` đang mở → `closeConfirm(false)`.
       - Ngược lại, lấy modal trên cùng từ `StudyOSModalStack.getTopModal()`: kích hoạt đúng nút đóng của modal đó (ưu tiên `[data-close-modal="<id>"]`, nút đóng riêng như `#btn-close-exam-cats`, `#btn-close-exam-detail`, `#btn-close-pomo-labels`, `#btn-close-pomo-move`, hoặc fallback thêm `.hidden` + dọn `activeExamMasteryRef` nếu là `modal-exam`).
       - Sửa listener `Escape` riêng của `#modal-exam-detail` (`app.js:2915`) để không chạy đè khi có modal khác nằm trên `#modal-exam-detail`.
2. **Xây dựng cặp helper chống lỗi gõ VNI (`hardenVietnameseTextInputs` & `bindImeSafeInput`)**:
   - `window.hardenVietnameseTextInputs(root = document)`:
     - Quét tất cả `form`, `input:not([type="password"]):not([type="date"]):not([type="number"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="hidden"]):not([type="range"]):not([type="color"])`, và `textarea` trong `root`.
     - Nếu chưa có thì đặt `autocomplete="off"`, `autocorrect="off"`, `autocapitalize="off"`, `spellcheck="false"`.
     - Gọi khi `DOMContentLoaded`, và gọi lại cho node mới khi `MutationObserver` phát hiện modal/DOM mới được chèn.
   - `window.bindImeSafeInput(el, handler, debounceMs = 180)`:
     - Gắn cờ cục bộ `let composing = false;` qua `compositionstart` (`composing = true`) và `compositionend` (`composing = false`, hủy timer cũ và gọi `handler(e)` ngay sau `0ms` hoặc `16ms`).
     - Trong sự kiện `input`: `if (composing || e.isComposing) return;` — nếu `debounceMs > 0`, dùng `clearTimeout` + `setTimeout(() => handler(e), debounceMs)`; nếu `debounceMs === 0`, gọi trực tiếp.
     - Lưu ý: trên Windows UniKey/EVKey VNI, `D` + `9` gửi keystrokes tổng hợp `[Backspace][Đ]` với `isComposing === false`. Việc tắt autofill/spellcheck của trình duyệt + debounce `180ms` cho các callback nặng giúp trình duyệt không bao giờ cắt ngang hoặc nuốt phím `Backspace` giữa lúc bộ gõ chèn `Đ`.

### 2. `[MODIFY] style.css`, `pomodoro.css`, `mobile.css`
- **`pomodoro.css`**: Xóa rule cứng `#modal-exam, #modal-exam-submit-bridge { z-index: 220; }` (`lines 1506-1508`). Kiểm tra lại `z-index` của `.pomo-confetti-canvas` (nâng từ `500` lên `1100` để pháo hoa `pointer-events: none` vẫn đẹp trên cả modal nếu có, không che click vì `pointer-events: none`) và `.pomo-music-popover` (`700` → giữ hoặc đặt `460` để không đè lên modal đang mở!).
- **`style.css`**:
  - Đặt mặc định `.modal-backdrop { z-index: 500; }`.
  - Đặt `.modal-backdrop.confirm-backdrop { z-index: 950; }`.
  - Đặt `#toast { z-index: 1000; }`.
  - Kiểm tra `.time-combo-dropdown, .subject-combo-dropdown` (`z-index: 260`): vì nằm **bên trong** `.modal-box` (tạo stacking context theo từng `.modal-backdrop`), `z-index: 260` bên trong modal vẫn nổi trên các input khác của chính modal đó và không bao giờ xuyên qua modal con nằm ở trên (`z-index: 502`).
- **`pomodoro.css` / `pomodoro.js`**: Đảm bảo `.pt-popover` (gắn vào `document.body`) có `z-index: 960` để nếu mở trong modal hoặc trong panel đều hiện đúng; xóa `style="z-index:340;"` cứng trên `#modal-pomo-move-to-mastery` (`pomodoro.js:2297`).

### 3. `[MODIFY] mastery.js`, `pomodoro.js`, `automation.js`, `index.html`
- **`index.html`**:
  - Gắn `autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"` cho `#form-task`, `#task-title`, `#form-exam`, `#exam-name`, `#exam-topics`, `#exam-mistakes`, `#exam-comment`, `#tkb-title`.
  - Tăng `?v=...` cho mọi CSS/JS đã sửa (`style.css`, `pomodoro.css`, `mobile.css`, `app.js`, `mastery.js`, `pomodoro.js`, `automation.js`).
- **`mastery.js`**:
  - Chuyển các input handler sang `window.bindImeSafeInput(..., 180)`:
    - `#input-mastery-search` (`line 4225`): chỉ gọi `renderMastery()` sau khi hết debounce; tại `renderMastery()`, không bao giờ chạm `.value` của `#input-mastery-search` nếu `document.activeElement === inp`.
    - `#mh-search-input` (`line 3959`): dùng `bindImeSafeInput(..., 180)`.
    - `#batch-ex-prefix` (`line 4166`): dùng `bindImeSafeInput(..., 120)` thay vì chạy `updateBatchExamsPreview()` đồng bộ mỗi ký tự; gắn `autocomplete="off" spellcheck="false"` cho `#batch-ex-prefix`, `#batch-ex-set-name`, `#input-mastery-topic-name`, `#input-mastery-search`, `#mh-search-input`.
    - `#exam-topics` (`line 5222`), `#input-mastery-subject-outline` (`line 4482`), `[data-mn-bulk-text]` (`line 4566`): dùng `bindImeSafeInput(..., 180)`.
- **`pomodoro.js`**:
  - `#pomo-exam-name` (`line 3435`): dùng `bindImeSafeInput(..., 180)` thay vì gọi `updatePomoTimerUI()` ngay từng ký tự; tại `updatePomoTimerUI()` đảm bảo không bao giờ gán lại `nameInp.value` (chỉ đọc `pomoRuntime.examName` để cập nhật `document.title`).
  - `#pt-m-search` (`line 3557`), `#pt-m-detail-title` (`line 3767`), `#pt-m-detail-notes` (`line 3862`), `#pt-detail-title` (`line 4010`), `#pt-detail-notes` (`line 4059`), `.pt-lbl-search` (`line 2190`): đều dùng `bindImeSafeInput(..., 180)` + bổ sung `if (!e.isComposing)` ở các listener `keydown` phím `Enter` (`#pt-m-new-title`, `#pt-new-title`).
  - Lưu ý quan trọng trong `pomodoro.js` khi render lại cây trong lúc người dùng đang gõ ở `#pomo-exam-name` hay detail inputs: kiểm tra `shouldSkipPanelFullRerender()` còn bao phủ đủ `#pomo-exam-name` khi timer tick `setInterval` 10 giây!
- **`automation.js`**:
  - Chuyển các listener `input` lớn (`#smart-sched-text`, `#ai-syl-tree-preview`) dùng `bindImeSafeInput(..., 180)`.

---

## Kế hoạch kiểm thử (Verification)

1. **Kiểm tra tĩnh**:
   ```bash
   node --check app.js && node --check mastery.js && node --check pomodoro.js && node --check automation.js
   ```
   - Kiểm tra không còn `style="z-index:340"` ở `pomodoro.js` và không còn `#modal-exam ... z-index: 220` ở `pomodoro.css`.
   - Kiểm tra `?v=...` đã tăng ở `index.html` cho tất cả file đã sửa.
2. **Kiểm thử trình duyệt thực tế (`python3 -m http.server`) trên Desktop `1280×800` & Mobile `360×800`**:
   - **Kiểm tra Modal Stack**:
     - Mở `#modal-exam` → bấm `+ Quản lý loại đề`: kiểm tra `getComputedStyle(modalExamCats).zIndex > getComputedStyle(modalExam).zIndex`, thao tác thêm/gộp loại đề bình thường; bấm `Esc` → chỉ đóng `#modal-exam-cats`, `#modal-exam` vẫn còn nguyên.
     - Mở `#modal-exam` → bấm `⚙ API Key`: kiểm tra `#modal-gemini-settings` nổi trên `#modal-exam`.
     - Mở `✨ AI Tách mục lục` → bấm `⚙ API Key`: kiểm tra `#modal-gemini-settings` nổi trên `#modal-ai-syllabus`.
     - Trên Mobile `360×800`: mở sidebar drawer rồi kích hoạt modal hoặc mở bảng Tasks Pomodoro overlay (`#pomo-tasks-panel`) rồi mở `#modal-pomo-move-to-mastery` / `#modal-mastery-node-edit` / `#modal-confirm` → xác nhận mọi modal nổi rõ trên cùng và không bị che.
   - **Kiểm tra chống lỗi gõ VNI `"DĐề"`**:
     - Xác nhận `#exam-name`, `#batch-ex-prefix`, `#input-mastery-search`, `#mh-search-input`, `#pomo-exam-name` đều có `autocomplete="off"` và `spellcheck="false"`.
     - Mô phỏng chuỗi sự kiện gõ kiểu VNI (`D` → `Backspace` + `Đ` → `ề` hoặc `compositionstart` → `compositionend`) trên `#exam-name`, `#batch-ex-prefix`, `#input-mastery-search`, `#mh-search-input`, `#pomo-exam-name`: xác nhận giá trị giữ nguyên `"Đề"` chính xác, không bị nhân đôi `"DĐề"`, không mất focus khi timer tick hoặc khi kết quả lọc/preview render.
   - Đảm bảo **0 lỗi Console** và **0 thanh cuộn ngang** (`scrollWidth <= innerWidth`) ở `360×800`.

---

## Quy trình hoàn tất Phase 1
1. Đảm bảo sạch file tạm (`git status`).
2. Cập nhật [`AGENTS.md`](../../AGENTS.md) (nếu có chi tiết cần bổ sung) và đánh dấu `- [x]` cho **Phase 1** trong [`docs/plans/megaplan-ux-polish-workflow.md`](./megaplan-ux-polish-workflow.md).
3. Tự động `git add`, `git commit` với thông điệp rõ nghĩa và `git push origin main`.
4. In lại nguyên văn khung **Prompt mở phiên của Phase 2** (copy từ [`ux-phase-2-quick-exam-compact-import.md`](./ux-phase-2-quick-exam-compact-import.md)) ở cuối câu trả lời.
