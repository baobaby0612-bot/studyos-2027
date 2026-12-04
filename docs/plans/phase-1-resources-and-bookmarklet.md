# Phase 1: Tự quản lý Khóa học & Tài nguyên + Bookmarklet lưu nhanh (Phần 1 + A2)

- **Phạm vi**: Chuyển mục **Khóa học & Tài nguyên** từ HTML cứng sang dữ liệu động tự quản lý (`state.resources`) đồng bộ Firestore, đồng thời xây dựng **Bookmarklet 1-Click Clip** và bộ nhận `?quickAdd=clip`.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Không (Phase đầu tiên).

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 1 theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-studyos-upgrade.md và docs/plans/phase-1-resources-and-bookmarklet.md.
2. Triển khai trọn vẹn Phase 1 (tạo resources.js, cập nhật index.html, app.js, sync.js, style.css, mobile.css), giữ nguyên 6 mục tài nguyên mặc định cũ để không mất dữ liệu và tăng ?v=... cache-busting.
3. Kiểm thử bằng node --check và HTTP server cục bộ trên Desktop + Mobile 360px (thêm/sửa/xóa/sắp xếp tài nguyên, JSON backup, và ?quickAdd=clip).
4. Cập nhật AGENTS.md (thêm resources.js vào Bản đồ mã nguồn và doc Firestore resources), đánh dấu [x] Phase 1 trong docs/plans/megaplan-studyos-upgrade.md.
5. Tự động git commit và git push origin main, sau đó in lại Prompt mở phiên cho Phase 2 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. Danh sách **Khóa học & Tài nguyên** trên sidebar render động từ `state.resources`, giữ nguyên 6 mục hiện tại khi khởi tạo lần đầu.
2. Nút nhỏ `⚙ Quản lý` ngay cạnh tiêu đề `KHÓA HỌC & TÀI NGUYÊN` mở modal `#modal-resources` cho phép Thêm / Sửa / Xóa / Sắp xếp `▲▼` cả **Link đơn** lẫn **Nhóm khóa học nhiều link con** (kèm chip nhãn nhanh & bảng chọn màu pastel), có nút `Khôi phục mặc định`.
3. Tab 2 trong `#modal-resources` cung cấp nút kéo-thả Bookmarklet **`📌 Lưu về StudyOS`** + nút sao chép mã + hướng dẫn 3 bước. Khi bấm Bookmarklet trên trang bài học (TenSchool, Mapstudy, Group FB...) sẽ mở StudyOS kèm `?quickAdd=clip&...` và bật Modal Quick-Clip điền sẵn để tạo nhanh Task / lưu Tài nguyên / lưu Dạng toán nhỏ.
4. Dữ liệu `state.resources` được đồng bộ 2 chiều qua document Firestore riêng `users/{uid}/studyos/resources` và bảo toàn trong file sao lưu `.json`.

---

## Cấu trúc dữ liệu & Hợp đồng API

### 1. Schema `state.resources` & 6 mục seed mặc định
Phải phân biệt `Array.isArray(state.resources)` (giữ nguyên nếu người dùng xóa về `[]`) với chưa từng có (`undefined` → nạp 6 mục mặc định dưới đây để không mất link cũ):

```js
function getDefaultResources() {
  return [
    {
      id: 'res_hsg_bank',
      name: 'Ngân hàng đề HSG Toán',
      color: '#f28b82',
      type: 'link',
      url: 'https://baobaby0612-bot.github.io/hsg_toan_tphcm/',
      links: []
    },
    {
      id: 'res_toan_te',
      name: 'Toán TE',
      color: '#8ab4f8',
      type: 'group',
      url: '',
      links: [
        { id: 'rl_te_web', title: 'Web khóa học', url: 'https://tenschool.vn/khoa-hoc/2k9-xuat-phat-som-toan-12-khoa-t-nen-tang-thay-do-van-duc-1763948725760#019f453bd02d7ed8832017d263193b1d' },
        { id: 'rl_te_tkb', title: 'Thời khóa biểu', url: 'https://docs.google.com/spreadsheets/d/1yATg703dh44yEdDzwPLXQdjq9Ms_nVvHUKr9Ck5HyZM/edit?gid=2044446692#gid=2044446692' },
        { id: 'rl_te_fb',  title: 'Group Facebook', url: 'https://www.facebook.com/groups/2k9nentang' }
      ]
    },
    {
      id: 'res_toan_ns',
      name: 'Toán NS (Web)',
      color: '#8ab4f8',
      type: 'link',
      url: 'https://tenschool.vn/khoa-hoc/2k9-xuat-phat-som-toan-12-khoa-ns-thuc-chien-luyen-de-tong-on-trong-diem-thay-do-van-duc-1773368678540#01a1806f9d327084a32f2770cfb87d9c',
      links: []
    },
    {
      id: 'res_hoa_t',
      name: 'Hóa T',
      color: '#81c995',
      type: 'group',
      url: '',
      links: [
        { id: 'rl_ht_web', title: 'Web khóa học', url: 'https://tenschool.vn/khoa-hoc/2k9-xuat-phat-som-hoa-12-khoa-t-nen-tang-thay-pham-van-trong-1763948804992#019f453bd06c7f37812a2f420cbbfe93' },
        { id: 'rl_ht_xls', title: 'Excel bài giảng', url: 'https://docs.google.com/spreadsheets/d/1GQR1BFUPQpdZvMfwrh3sRWW69XplZuIpfrU0ZpFPW4E/htmlview?ouid=100902022268335599832&usp=sheets_home&ths=true&pru=AAABoM6BUz8*E93BHbUz-dNiPa6KpTTshw' },
        { id: 'rl_ht_fb',  title: 'Group Facebook', url: 'https://www.facebook.com/groups/24553101114302935' }
      ]
    },
    {
      id: 'res_hoa_en',
      name: 'Hóa EN',
      color: '#81c995',
      type: 'group',
      url: '',
      links: [
        { id: 'rl_hen_web', title: 'Web khóa học', url: 'https://tenschool.vn/khoa-hoc/2k9-hoa-12-khoa-en-thuc-chien-luyen-de-tong-on-trong-diem-thay-pham-van-trong-1793071079672#01a10cb70e7f7c0b89569bc23364e84e' },
        { id: 'rl_hen_xls', title: 'Excel bài giảng', url: 'https://docs.google.com/spreadsheets/d/15le12uGpocI2Hnqmg56wI5omZlRuD1fzRflsw-s7qnI/edit?gid=0#gid=0' },
        { id: 'rl_hen_fb',  title: 'Group Facebook', url: 'https://www.facebook.com/groups/1873302866891976' }
      ]
    },
    {
      id: 'res_ly_map',
      name: 'Lý (Mapstudy)',
      color: '#fdd663',
      type: 'group',
      url: '',
      links: [
        { id: 'rl_ly_web', title: 'Web khóa học', url: 'https://mapstudy.edu.vn/ca-nhan/khoa-hoc' },
        { id: 'rl_ly_fb',  title: 'Group Facebook', url: 'https://www.facebook.com/groups/1254602582386835' }
      ]
    }
  ];
}
```

### 2. Helper dùng chung cho các Phase sau
- Expose `window.getResourceLinksFlat()`: trả về mảng phẳng `[{ groupName, title, url, color }]` từ tất cả link đơn và link con trong `state.resources` (để Phase 2 dùng trong dropdown chọn nhanh link cho Dạng toán nhỏ, hoặc tái sử dụng ở modal Task).
- Expose `window.openQuickClipModal(clipData)` để có thể mở lại form Quick-Clip bất kỳ lúc nào.

### 3. Firestore Payload (`users/{uid}/studyos/resources`)
```js
{
  resources: state.resources || [],
  updatedAt: Date.now(),
  clientId: CLIENT_ID
}
```

---

## Chi tiết thay đổi từng file

### 1. `[NEW] resources.js` (IIFE module)
- **State & Render Sidebar**:
  - `ensureResourcesState()`: nếu `!Array.isArray(state.resources)` → gán `getDefaultResources()` (lưu localStorage không làm ồn).
  - `renderResourceHub()`: render vào `#resource-hub-list`. Lưu lại `Set` các `res.id` đang có thuộc tính `open` trên `<details>` trước khi vẽ lại để người dùng bấm sửa không bị tự đóng nhóm đang mở.
  - Gán `style="--res-color: ${escapeHtml(item.color || '#9f85f7')}"` cho `.res-direct-link` và `.res-summary`.
- **Modal Quản lý `#modal-resources`** (inject vào `document.body`):
  - Có 2 tab nút chuyển: `📚 Danh sách tài nguyên` | `📌 Bookmarklet lưu nhanh (A2)`.
  - **Tab Danh sách**:
    - Vùng danh sách `#res-manage-list`: mỗi dòng có vạch màu, tên, badge (`Link đơn` hoặc `X link con`), nút `▲` `▼` (disabled ở đầu/cuối), `✎` (nạp vào form để sửa), `✕` (hỏi `askConfirm` rồi xóa).
    - Vùng form `#form-res-editor` (`#res-edit-id` ẩn để phân biệt Thêm mới vs Lưu sửa):
      - Input tên khóa học/tài nguyên.
      - Bảng chọn màu pastel (8 nút tròn: `#f28b82`, `#8ab4f8`, `#81c995`, `#fdd663`, `#9f85f7`, `#4dd0e1`, `#f48fb1`, `#ffab91`).
      - Radio/Segmented switch chọn kiểu: `Link mở thẳng` (`link`) hoặc `Nhóm nhiều link` (`group`).
      - Khi `link`: hiện ô nhập URL chính.
      - Khi `group`: hiện danh sách link con động `#res-sublinks-editor` (mỗi dòng có input Nhãn, input URL, nút `▲▼`, nút `✕`), nút `+ Thêm link con`, và hàng chip điền nhanh nhãn (`Web khóa học`, `Excel bài giảng`, `Thời khóa biểu`, `Group Facebook`, `Google Drive`).
      - Nút `Lưu tài nguyên` + nút `Hủy sửa` (khi đang sửa) + nút `↺ Khôi phục mặc định` (gọi `askConfirm` trước khi reset về 6 mục mặc định).
  - **Tab Bookmarklet (A2)**:
    - Tạo URL bookmarklet động dựa theo `window.location.origin + window.location.pathname`.
    - Logic bên trong bookmarklet (viết gọn tối đa, đóng gói trong `(function(){...})()`):
      - Lấy `sel = window.getSelection().toString().trim()`.
      - Lấy `title = (sel && sel.length < 90 ? sel : document.title || '').slice(0, 120)`.
      - Lấy `url = location.href`.
      - Quét các thẻ `<a>` trong vùng chọn hoặc bài viết (ưu tiên link `drive.google.com`, `docs.google.com`, `youtube.com`, `youtu.be`, `.pdf`), lấy tối đa 3 link dạng JSON `[[text, href], ...]` nhưng tự cắt bớt nếu tổng URL vượt `1800` ký tự.
      - Mở tab mới `window.open(baseUrl + '?quickAdd=clip&' + params.toString(), '_blank')`.
    - Hiển thị nút kéo-thả `<a id="bookmarklet-drag-btn" class="btn-primary">` (`📌 Lưu về StudyOS`) + nút `📋 Copy mã Bookmarklet` + hướng dẫn 3 bước ngắn gọn cho Chrome/Edge và điện thoại.
- **Bộ nhận URL Quick-Add (`handleQuickAddFromUrl()`)**:
  - Chạy khi khởi tạo sau `DOMContentLoaded`: kiểm tra `new URLSearchParams(window.location.search)`.
  - Nếu `quickAdd === 'clip'`:
    - Xóa query ngay bằng `window.history.replaceState({}, '', window.location.pathname)`.
    - Đọc `title`, `url`, `note`, `links` (parse JSON an toàn với `try/catch`).
    - Đoán môn (`guessSubject(title, url)`): `hsg` nếu có `hsg`, `toan` nếu có `toán|đức|tenschool.*toan`, `hoa` nếu có `hóa|trọng|hoa-12`, `ly` nếu có `lý|lí|mapstudy`, còn lại `toan`.
    - Mở Modal `#modal-quick-clip` cho phép chỉnh nhẹ Tiêu đề / Môn / Ghi chú / Danh sách link trích được, và chọn 1 trong 3 hành động:
      1. **`📅 Đưa vào Lịch tuần`**: đóng Quick-Clip và gọi `openTaskModal(null, formatDateISO(new Date()), null, null, { title, subject, notes, lessonLinks })`.
      2. **`📚 Lưu vào Khóa học & Tài nguyên`**: chọn lưu làm *Link đơn mới* (chọn màu) HOẶC *Thêm vào nhóm khóa học có sẵn* (dropdown các group đang có trong `state.resources`).
      3. **`▦ Lưu thành Dạng toán nhỏ`** *(khả dụng nếu đã có `state.mastery`)*: chọn Môn → Chuyên đề để tạo ngay một mục trong `topic.subtopics` kèm `link`! (tương thích sẵn với Phase 2; nếu chưa sang Phase 2 vẫn lưu được vào `topic.subtopics` hoặc `topic.note`).
- **Sync listener**: lắng nghe `window.addEventListener('studyos:synced', () => { ensureResourcesState(); renderResourceHub(); if (!modalOpen) ... })`.

### 2. `[MODIFY] index.html`
- Tại dòng 81–141, thay danh sách hardcode trong `.sidebar-section` bằng:
  ```html
  <div class="sidebar-section">
    <div class="sidebar-section-head">
      <div class="footer-label" style="margin:0;">Khóa học & Tài nguyên</div>
      <button type="button" class="btn-res-manage" id="btn-manage-resources" title="Quản lý khóa học & tài nguyên">⚙ Quản lý</button>
    </div>
    <div class="resource-hub" id="resource-hub-list"></div>
  </div>
  ```
- Thêm `<script src="resources.js?v=1"></script>` ngay sau `app.js` (trước `pomodoro.js`).
- Tăng `?v=...` cho `style.css`, `mobile.css`, `app.js`, `sync.js`.

### 3. `[MODIFY] app.js`
- Trong `defaultState()` và `loadState()`: thêm `resources: Array.isArray(parsed.resources) ? parsed.resources : getDefaultResourcesFallback` (hoặc để `resources.js` seed nếu `undefined`, nhưng `loadState()` PHẢI giữ nguyên `parsed.resources` chứ không xóa mất khi merge).
- Trong `#input-import-json` (`app.js` dòng ~3230):
  - Bảo toàn `resources: Array.isArray(imported.resources) ? imported.resources : state.resources`.
  - Sau `renderAnalytics()` ở dòng ~3247, bổ sung `window.dispatchEvent(new CustomEvent('studyos:synced'));` để `resources.js` và các module khác tự render lại khi khôi phục JSON!
- Mở rộng nhẹ hàm `openTaskModal(task = null, presetDate = null, presetStartMin = null, presetEndMin = null, presetExtra = null)` (dòng ~1335):
  - Khi `!task && presetExtra`: điền sẵn `#task-title` (`presetExtra.title`), `#task-subject` (`presetExtra.subject`), `#task-notes` (`presetExtra.notes`), và `draftTaskLinks` (`Array.isArray(presetExtra.lessonLinks) ? JSON.parse(JSON.stringify(presetExtra.lessonLinks)) : []`). Giữ nguyên 100% tương thích các lời gọi cũ chỉ truyền 1–4 tham số!

### 4. `[MODIFY] sync.js`
- Thêm `buildResourcesPayload()`:
  ```js
  function buildResourcesPayload() {
    return {
      resources: Array.isArray(state.resources) ? state.resources : [],
      updatedAt: Date.now(),
      clientId: CLIENT_ID
    };
  }
  ```
- Thêm `applyRemoteResources(data)`:
  ```js
  function applyRemoteResources(data) {
    if (Array.isArray(data?.resources)) {
      state.resources = data.resources;
    }
  }
  ```
- Đưa `getUserDocRef('resources')` vào `pushAllToCloud`, `startCloudSync` (initial `getDoc` + `onSnapshot`), và đảm bảo nếu doc `resources` chưa từng tồn tại trên cloud trong khi `calSnap` đã tồn tại từ trước → vẫn đẩy `buildResourcesPayload()` lên cloud lần đầu thay vì bỏ qua!

### 5. `[MODIFY] style.css` & `mobile.css`
- Sửa `.res-direct-link::before, .res-summary::before` dùng `background: var(--res-color, var(--accent));` (giữ các class `.sub-dot-*` cũ cho backward-compat).
- Style `.sidebar-section-head`, `.btn-res-manage`, modal `#modal-resources`, tab switch, `.res-color-picker`, `.res-sublink-edit-row`, `.res-quick-chips`, `#modal-quick-clip`.
- Trong `mobile.css` `@media (max-width: 960px)`: đảm bảo hàng sublink editor wrap gọn 1 cột trên `360px`, không tràn ngang.

---

## Cạm bẫy & Edge cases cần tránh

1. **Không làm mất 6 mục mặc định của người dùng đang dùng bản cũ**: người dùng đã có dữ liệu trong `localStorage` (`studyos_2027_v1`) nhưng chưa có field `resources` → `loadState()` hoặc `ensureResourcesState()` phải tự nạp đúng 6 mục mặc định lần đầu; ngược lại nếu người dùng chủ động xóa hết chỉ còn `[]`, không được tự nạp đè lại khi F5.
2. **Thiết bị cũ chưa có doc `resources` trên Firestore**: Trong `startCloudSync()` của `sync.js`, hiện kiểm tra `const hasCloudData = calSnap.exists() || ...`. Nếu user cũ đã có 4 doc kia trên cloud nhưng chưa có `resSnap.exists()`, cần chủ động đẩy `setDoc(getUserDocRef('resources'), buildResourcesPayload())` một lần để tạo doc trên cloud.
3. **Bookmarklet giới hạn độ dài URL & ký tự đặc biệt**: Trên trình duyệt cũ hoặc Facebook URL rất dài, phải cắt gọn `title`, `note` và số link kèm để tổng URL `< 1800` ký tự; luôn `encodeURIComponent` an toàn và `decodeURIComponent` có `try/catch`.
4. **URL Normalization**: Nhớ bọc qua `normalizeUrl(url)` và `escapeHtml(...)` trước khi render `<a href="...">` với `rel="noopener noreferrer"`.

---

## Kế hoạch kiểm thử (Verification)

1. **Cú pháp JS**:
   ```bash
   node --check app.js && node --check resources.js && node --check sync.js
   ```
2. **HTTP server cục bộ & Kiểm thử trình duyệt** (`python3 -m http.server 8080`):
   - **Kiểm tra seed mặc định**: xóa hoặc mở profile mới (hoặc kiểm tra khi chưa có `state.resources`) → sidebar hiển thị đúng 6 mục y hệt ảnh gốc (`Ngân hàng đề HSG Toán`, `Toán TE`, `Toán NS (Web)`, `Hóa T`, `Hóa EN`, `Lý (Mapstudy)`), click link/xổ nhóm hoạt động chuẩn.
   - **Quản lý CRUD**: bấm `⚙ Quản lý` → thêm 1 Link đơn màu tím, sửa tên & thêm 1 link con vào `Toán TE`, đổi thứ tự `▲▼`, xóa link vừa thêm (hiện `askConfirm`), F5 tải lại trang kiểm tra thay đổi giữ nguyên; test `Khôi phục mặc định`.
   - **Bookmarklet & Quick-Add URL**:
     - Mở URL test: `http://localhost:8080/?quickAdd=clip&title=B%C3%A0i%20gi%E1%BA%A3ng%20T%C3%ADch%20ph%C3%A2n&url=https%3A%2F%2Ftenschool.vn%2Ftest&note=Ghi%20ch%C3%BA%20m%E1%BA%ABu`
     - Kiểm tra URL tự làm sạch về `/`, Modal `#modal-quick-clip` tự bật, điền sẵn thông tin, thử lưu vào Lịch tuần (kiểm tra `#modal-task` có sẵn title + link) và lưu vào Nhóm khóa học.
   - **JSON Backup**: Xuất `.json`, kiểm tra file có chứa `"resources"`, xóa thử 1 mục rồi Nhập lại `.json` → sidebar cập nhật ngay mà không cần F5.
   - **Mobile `360px`**: Mở DevTools `360x800` → mở sidebar `☰`, vào `⚙ Quản lý` kiểm tra không tràn ngang, các nút bấm rõ ràng; 0 lỗi Console.
