# Phase 6: Kiểm tra tổng toàn diện 12 hạng mục QA, Hồi quy toàn hệ sinh thái & Sửa triệt để lỗi phát sinh

- **Phạm vi**: Phase cuối cùng bắt buộc của lộ trình `megaplan-polish-multilink-examroom-ai.md` — kiểm tra tổng toàn diện toàn bộ 5 Phase trước trên cả **Desktop `1280×800`** lẫn **Mobile `360×800`**, xác nhận hồi quy 100% tính năng cũ, tính toàn vẹn **JSON / Firestore chunking / IndexedDB / Widget Bridge / HSG Sync**, sửa triệt để mọi lỗi phát sinh (nếu có) và chốt sổ 6/6 Phase sạch sẽ.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn tất Phase 1–5 (`megaplan-polish-multilink-examroom-ai.md`).

---

## Danh mục 12 hạng mục QA bắt buộc

1. **Kiểm tra cú pháp & toàn bộ Unit Tests tự động**:
   - Chạy `node --check` trên mọi file JS đã sửa/thêm trong lộ trình (`motion.js`, `pomodoro.js`, `focus-extras.js`, `music.js`, `goals-link.js`, `app.js`, `mastery.js`, `journal.js`, `finance.js`, `widget-bridge.js`, `exam-papers.js`, `automation.js`, `sync.js`).
   - Chạy trọn bộ test Node:
     - `node scripts/test-mastery-upgrade.mjs`
     - `node scripts/test-focus-logic.mjs`
     - `node scripts/test-goals-journal.mjs`
     - `node scripts/test-widget-bridge.mjs`
     - `node scripts/test-finance.mjs`
     - `node scripts/test-exam-papers.mjs`
   - Mục tiêu: **100% PASS, 0 lỗi**.
2. **Cache-busting & Không có asset thừa khi mở trang**:
   - Kiểm tra `index.html`: toàn bộ CSS/JS mới (`exam-papers.css`, `exam-papers.js`) được nạp đúng thứ tự, mọi file đã sửa đều tăng `?v=...`.
   - Khi mới mở trang (`/`): **0 request** tải `katex` hay `pdf.js`, **0 lỗi 404**.
3. **Animation toàn trang & Chế độ hiệu ứng (`Đầy đủ / Nhẹ / Tắt`)**:
   - Kiểm tra mở & **đóng mượt** modal (`#modal-task`, `#modal-exam`, `#modal-confirm`, `#modal-goal-link-picker`, `#modal-exam-detail`) và drawer/popover Focus (`Aesthetics`, `Settings`, `Streak`, `Music`).
   - Đổi `Hiệu ứng` sang `Tắt`: đóng/mở tức thì `0ms`, không kẹt element vô hình chặn click.
   - Đảm bảo `studyos_motion_mode_v1` **không** lọt vào file `.json` xuất ra.
4. **Focus & Aesthetics (`1280×800` & `360×800`)**:
   - Kiểm tra 3 mini-preview kiểu đồng hồ, 4 swatch nền động, thanh kéo `ambientIntensity`, nhóm tùy chọn ảnh nền mờ/vô hiệu hóa khi chưa tải ảnh.
   - Kiểm tra `Flip Clock 3D` (`60:00` và `02:00:00`), `Aurora / Sao đêm / Mưa nhẹ` rõ dịu mắt, màu đỏ san hô `#f28b82` đồng bộ toàn phần khi `Thi thật`.
   - Kiểm tra `Tasks` chip strip, `Settings`, `Streak`, `Music` popover, `#btn-pomo-sidebar` đều không cắt/tràn, **100% tiếng Việt** sạch.
5. **Audit Cross-tab (Sidebar · Chuyên đề · Biểu đồ · Nhật ký · Chi tiêu)**:
   - Xác nhận toàn bộ lỗi nhỏ ở Phase 1 không bị hồi quy sau Phase 2–5: Sidebar không rớt dòng xấu, Chuyên đề Filter & Heatmap gọn, Biểu đồ 1 đề / 0 lỗi đẹp, Nhật ký legend 1 dòng & tóm tắt thoáng, Chi tiêu viền & chân nút cân.
6. **Gắn nhiều Chuyên đề/Đề & Kéo chọn (Phase 2)**:
   - Kiểm tra kéo chọn liên tiếp (Drag/Sweep-Select) & `Shift+Click` trên `#modal-goal-link-picker` cho cả **Mục tiêu ngày** (`Gộp vào 1 mục tiêu` & `Tách thành N dòng`, tôn trọng trần `8`) lẫn **Nhiệm vụ học tập** (`#modal-task` & `#modal-task-view`).
   - Kiểm tra tương thích ngược: mục tiêu/task cũ chỉ có `link`/`masteryExamRef` vẫn mở, hiển thị & đồng bộ chuẩn.
7. **Phòng thi thật 5 phút đọc đề & điền SBD (Phase 3)**:
   - Kiểm tra cả `startExamTimerForMasteryNode` & `startStandaloneExamTimer` đều dừng ở `staging` chưa chạy giờ.
   - Chọn `3p / 5p / 10p`, chạy `reading` (màu `#fdd663`, **không** bật đỏ khẩn cấp `examUrgent`), gõ VNI Họ tên/SBD/Phòng không nhảy dấu & không kích phím tắt.
   - Kiểm tra F5 recovery giữa `reading`, chuyển tự động `reading → active` (chuông + đổi màu `#f28b82`), và phiên Focus/Flow nền chỉ chạy song song khi bước vào `active`.
8. **Đánh dấu `⭐ Câu lưu ý` & Đính kèm đề thi IndexedDB (Phase 4)**:
   - Test cả đề **TN (`toan/ly/hoa`)** lẫn **HSG Tự luận (`hsg`)**: gắn sao cho cả câu đúng lẫn câu sai + ghi chú.
   - Test đính kèm **PDF** & **nhiều ảnh / `Ctrl+V`** + sắp thứ tự + xem đề gốc + reload F5 giữ nguyên file trong IndexedDB + `localStorage` (`studyos_2027_v1`) không chứa dữ liệu binary.
   - Test xóa đề dọn sạch IndexedDB + ghi tombstone `exam_extracts`.
9. **AI Agent tách câu sai/lưu ý & Render KaTeX (Phase 5)**:
   - Test chế độ **`📋 Copy Prompt → Dán JSON (0đ)`** (prompt yêu cầu ngắn gọn, không lời giải dài).
   - Test render **KaTeX** trong `#modal-exam-detail`, lọc `Tất cả | ❌ Sai | ⭐ Lưu ý`, `Ẩn/Hiện đáp án`, sửa nhanh câu, badge `📑`/`⭐` trên `Chuyên đề & Luyện đề`, và chống XSS (`<img src=x onerror=...>`).
   - Kiểm tra hồi quy C1 (Quét ảnh bảng điểm), C2 (Tách mục lục) và A3 (Smart Paste lịch) trong `automation.js`.
10. **Xuất / Nhập `.json`, Firestore Chunking & Cầu nối hệ sinh thái**:
    - Xuất `.json` → xác nhận có `links[]`, `linkedItems[]`, `flagged`, `paperMeta`, `examExtracts`; **không** có binary PDF/ảnh, **không** có `studyos_motion_mode_v1`, **không** có `studyos_gemini_api_key`.
    - Kiểm tra logic nhập `.json` cũ (thiếu các trường mới) vẫn chạy êm 100%.
    - Kiểm tra `widget_snapshot` vẫn `< 100 KB`, cầu nối HSG (`hsg_exam_sets_meta` / `studyos_hsg_sets_bridge`) không bị phá vỡ.
11. **Kiểm tra Responsive Mobile `360×800` & Khả năng cuộn chạm**:
    - Lướt toàn bộ 7 tab chính + mở `#modal-task`, `#modal-goal-link-picker` (kéo chọn cột checkbox), `#modal-exam`, `#modal-exam-detail`, `Focus & Thi thật` (`staging`, `reading`, `active`, `Flip Clock`), drawer `Aesthetics/Settings/Streak`: xác nhận **0 thanh cuộn ngang** (`document.documentElement.scrollWidth <= window.innerWidth`).
12. **Sửa triệt để lỗi phát sinh & Kiểm tra sạch trước khi push**:
    - Mọi lỗi UI/logic/Console phát hiện trong 11 mục trên đều phải sửa dứt điểm, tăng `?v=...` cho file vừa chạm và chạy lại đúng bài kiểm tra liên quan để xác nhận 100% PASS.
    - Xác nhận **0 lỗi JS Console**, `git status` sạch sẽ không sót file tạm hay ảnh chụp test.

---

## Quy trình hoàn tất Phase 6 (Đóng Megaplan)
1. Đảm bảo sạch file tạm (`git status`).
2. Cập nhật `AGENTS.md` (cập nhật trạng thái **6/6 Phase — đã hoàn tất** cho `megaplan-polish-multilink-examroom-ai.md`, rà soát `## Bản đồ mã nguồn` và `## Stack & Kiến trúc` khớp thực tế).
3. Đánh dấu `[x]` Phase 6 trong `docs/plans/megaplan-polish-multilink-examroom-ai.md`.
4. Tự động `git commit` và `git push origin main`.
5. Gửi báo cáo tổng kết ngắn gọn cho chủ dự án (kết quả 12/12 hạng mục QA, các lỗi đã sửa triệt để và những điểm cần lưu ý nếu có khi dùng trên GitHub Pages / App Android).

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 6 (Kiểm tra tổng toàn diện & Sửa triệt để lỗi phát sinh) của lộ trình "Đại tu Animation & Focus Aesthetics, Gắn nhiều Chuyên đề/Đề (Kéo chọn), Phòng thi thật 5 phút đọc đề & AI Tách câu sai/lưu ý" theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-polish-multilink-examroom-ai.md và docs/plans/pme-phase-6-full-qa-bugfix.md.
2. Chạy toàn bộ kiểm tra tĩnh & unit test tự động: node --check cho mọi file JS đã sửa/thêm, và chạy trọn bộ scripts/test-mastery-upgrade.mjs, test-focus-logic.mjs, test-goals-journal.mjs, test-widget-bridge.mjs, test-finance.mjs, test-exam-papers.mjs.
3. Chạy HTTP server cục bộ kiểm thử E2E đầy đủ 12 hạng mục QA trên cả Desktop 1280×800 và Mobile 360×800 (animation mở/đóng, Focus & Aesthetics, sửa lỗi cross-tab, kéo chọn nhiều Chuyên đề/Đề cho Task & Goal, phòng thi thật 5p đọc đề + SBD, ⭐ Câu lưu ý + đính kèm PDF/ảnh IndexedDB, AI Copy Prompt/Dán JSON + KaTeX lazy-load + chống XSS, Xuất/Nhập JSON cũ & mới, widget_snapshot < 100 KB, hồi quy HSG Sync & C1/C2/A3, 0 lỗi Console, 0 tràn ngang).
4. Sửa triệt để mọi lỗi phát sinh (nếu có), tăng ?v=... trong index.html và chạy lại kiểm tra xác nhận 100% PASS.
5. Cập nhật AGENTS.md (đánh dấu 6/6 Phase đã hoàn tất), đánh dấu [x] Phase 6 trong docs/plans/megaplan-polish-multilink-examroom-ai.md, tự động git commit và git push origin main, rồi gửi báo cáo tổng kết ngắn gọn cho chủ dự án.
```
