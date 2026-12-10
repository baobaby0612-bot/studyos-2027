# Phase 1: Backend `tenschool-api` (Parser nâng cấp), Script đồng bộ & GitHub Actions

- **Phạm vi**: Đưa trọn bộ `tenschool-api` vào repo `studyos-2027/tenschool-api/` (sẵn sàng chạy local `node server.mjs` và deploy Cloudflare Workers), nâng cấp độ bền cho `src/parser.js`, tạo script `scripts/fetch-tenschool-timetable.mjs` dùng chung chính `parser.js` đó để xuất `data/tenschool-timetable.json`, và thiết lập GitHub Actions tự động cập nhật định kỳ mỗi 4 tiếng.
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Không (Phase khởi đầu).

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 1 của lộ trình Thời khóa biểu Toán TENS 2K9 theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-tenschool-timetable.md và docs/plans/ts-phase-1-api-parser-github-actions.md.
2. Triển khai trọn vẹn Phase 1:
   - Tạo thư mục tenschool-api/ (package.json, wrangler.toml, README.md, server.mjs, src/parser.js, src/api.js, src/worker.js, public/index.html) theo đúng mã nguồn tham chiếu và các nâng cấp parser trong tài liệu Phase 1 (map DAY_OFFSETS chống lệch ngày khi thiếu thứ, mở rộng regex giờ & địa điểm, thêm trường weeks/currentWeek).
   - Tạo scripts/fetch-tenschool-timetable.mjs (import trực tiếp tenschool-api/src/parser.js, timeout 20s, validate weeks.length > 0, cờ --only-if-changed so sánh contentHash, fail-soft giữ file JSON cũ nếu nguồn lỗi).
   - Tạo file seed data/tenschool-timetable.json (chạy fetch thật nếu mạng truy cập được, hoặc tạo seed JSON chuẩn hợp lệ).
   - Tạo .github/workflows/sync-tenschool-timetable.yml (cron 0 */4 * * * + workflow_dispatch, permissions contents: write, chỉ commit khi file đổi, không dùng [skip ci]).
3. Kiểm thử đầy đủ: chạy node --check cho mọi file JS/MJS, chạy Node unit test cho parseTimetable (đủ 7 ngày, thiếu thứ, nhiều định dạng giờ/địa điểm) và kiểm tra --only-if-changed + server.mjs cục bộ (GET/POST & REFRESH_SECRET 401/200), dọn file test tạm.
4. Cập nhật AGENTS.md (thêm tenschool-api/, scripts/fetch-tenschool-timetable.mjs, data/tenschool-timetable.json, .github/workflows/sync-tenschool-timetable.yml vào Bản đồ mã nguồn) và đánh dấu [x] Phase 1 trong docs/plans/megaplan-tenschool-timetable.md.
5. Tự động git commit và git push origin main, rồi in nguyên văn Prompt mở phiên của Phase 2 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. Thư mục `tenschool-api/` hoạt động độc lập hoàn chỉnh: chạy được `node tenschool-api/server.mjs` trên port `8788` và sẵn sàng `npx wrangler deploy` lên Cloudflare Workers.
2. `tenschool-api/src/parser.js` giải quyết triệt để lỗi lệch ngày nếu tuần thiếu thứ (dùng `DAY_OFFSETS` thay vì chỉ số mảng `idx`), nhận diện linh hoạt các biến thể giờ (`21h30`, `21:30`, `21g30`, `21H30`) và địa điểm (`Page`, `Live page`, `Web`, `Live web`, `Video web`, `Fanpage`, `Youtube`, `Zoom`, `Live Zoom`).
3. `scripts/fetch-tenschool-timetable.mjs` tái sử dụng trực tiếp `parseTimetable` từ `tenschool-api/src/parser.js`, hỗ trợ `--only-if-changed` dựa trên `contentHash` và giữ nguyên `data/tenschool-timetable.json` cũ khi trang nguồn lỗi mạng.
4. Workflow `.github/workflows/sync-tenschool-timetable.yml` hợp lệ YAML, chạy định kỳ 4h/lần + hỗ trợ `workflow_dispatch`, commit sạch không `[skip ci]` để GitHub Pages tự rebuild.

---

## Đặc tả kỹ thuật chi tiết

### 1. `[NEW] tenschool-api/` — Bộ API nguồn & Nâng cấp Parser
Tạo đủ các file trong `tenschool-api/` từ bản đặc tả gốc `tenschool-api` với các điểm nâng cấp bắt buộc sau:

- `tenschool-api/package.json`:
  ```json
  {
    "name": "tenschool-api",
    "private": true,
    "scripts": {
      "deploy": "wrangler deploy",
      "start": "node server.mjs"
    },
    "type": "module"
  }
  ```
- `tenschool-api/wrangler.toml`: giữ nguyên cấu hình `name = "tenschool-api"`, `main = "src/worker.js"`, `compatibility_date = "2026-12-01"`, `REFRESH_COOLDOWN_SECONDS = "900"`.
- `tenschool-api/src/parser.js` (**Nâng cấp độ bền**):
  1. **Map thứ sang offset ngày chuẩn (`DAY_OFFSETS`)**:
     ```js
     const DAY_OFFSETS = {
       "Thứ 2": 0, "Thứ 3": 1, "Thứ 4": 2,
       "Thứ 5": 3, "Thứ 6": 4, "Thứ 7": 5, "CN": 6
     };
     ```
     Khi gán `d.date` cho từng tuần:
     ```js
     for (const w of uniqueWeeks) {
       const start = parseWeekStart(w.range);
       w.days.forEach((d) => {
         const offset = DAY_OFFSETS[d.day];
         if (start && Number.isInteger(offset)) {
           const date = new Date(start);
           date.setUTCDate(date.getUTCDate() + offset);
           d.date = isoDate(date);
         }
       });
       w.summary = summarizeWeek(w);
     }
     ```
  2. **Mở rộng regex giờ & địa điểm**:
     - `const TIME_RE = /^(\d{1,2})[hHg:](\d{2})?$/;`
     - `const LOCATION_RE = /^(page|live\s*page|web|live\s*web|video\s*web|fanpage|youtube|zoom|live\s*zoom|meet)$/i;`
     - Chuẩn hóa `day` (ví dụ `Chủ nhật` → `CN`, `Thứ Hai` → `Thứ 2`) trước khi đối chiếu `DAY_OFFSETS`.
  3. **Bảo toàn đầy đủ**: `parseTimetable`, `parseHome`, `parseGenericPage`, `decodeEntities`, `htmlToLines`, `extractLinks`, `hashContent`, `todayAndNext`.
- `tenschool-api/src/api.js`:
  - `SITE = "https://lotrinh2k9.tenschool.vn"`
  - `RESOURCES = { timetable: { path: "/thoi-khoa-bieu", parse: parseTimetable }, home: { path: "/", parse: parseHome } }`
  - `todayAndNext(timetable, now = new Date())` dùng `timeZone: "Asia/Bangkok"`.
  - Hỗ trợ `getResource`, `getGenericPage`, `resolveSitePath`.
- `tenschool-api/src/worker.js` & `tenschool-api/server.mjs`:
  - CORS đầy đủ (`Access-Control-Allow-Origin: *`, `GET, POST, OPTIONS`, `Content-Type, Authorization`).
  - Hỗ trợ `REFRESH_SECRET` (trả `401 Unauthorized` nếu sai hoặc thiếu Bearer token khi gọi `POST */refresh`).
  - Trong `server.mjs`, hỗ trợ cả `process.env.REFRESH_SECRET` để kiểm thử local auth dễ dàng.
- `tenschool-api/README.md` & `tenschool-api/public/index.html`: giữ đầy đủ tài liệu hướng dẫn deploy Cloudflare Worker và trang demo cục bộ.
- Lưu ý: thêm `.cache.json` vào `.gitignore` (tạo `.gitignore` nếu chưa có) để khi chạy thử `node tenschool-api/server.mjs` không bị tạo file rác trong Git.

### 2. `[NEW] scripts/fetch-tenschool-timetable.mjs`
- Yêu cầu Node 18+/20+ thuần ESM (`import` trực tiếp `parseTimetable` từ `../tenschool-api/src/parser.js` và `todayAndNext`, `SITE` từ `../tenschool-api/src/api.js`).
- Quy trình chạy:
  1. Đọc `data/tenschool-timetable.json` hiện có (nếu tồn tại) để lấy `prevHash = prev.contentHash`.
  2. `fetch('https://lotrinh2k9.tenschool.vn/thoi-khoa-bieu', { signal: AbortSignal.timeout(20000), headers: { 'User-Agent': 'studyos-2027-timetable-sync/1.0' } })`.
  3. Gọi `parseTimetable(html, url)` và gắn `lastChecked = new Date().toISOString()`, `todayAndNext = todayAndNext(parsed)`.
  4. Validate bắt buộc: `Array.isArray(parsed.weeks) && parsed.weeks.length > 0 && parsed.currentWeek?.days?.length > 0`. Nếu rỗng hoặc sai cấu trúc → coi như lỗi parse (không ghi đè file tốt đang có!).
  5. Nếu có cờ `--only-if-changed` và `prevHash && prevHash === parsed.contentHash`: giữ nguyên file hiện tại (không sửa cả `lastChecked` để tránh commit thừa mỗi 4 tiếng!), log rõ `No timetable content change (hash: ...)` và thoát mã `0`.
  6. Nếu `prevHash !== parsed.contentHash` hoặc chưa có file: ghi ra `data/tenschool-timetable.json` (format đẹp 2 khoảng trắng, kết thúc newline).
  7. Xử lý lỗi mạng / HTTP != 200: nếu đã có `data/tenschool-timetable.json` cũ hợp lệ, in cảnh báo `console.warn(...)` giữ nguyên bản cũ và thoát `0` (tránh báo đỏ workflow liên tục nếu web nguồn bảo trì); chỉ thoát `1` nếu chưa từng có file JSON nào.

### 3. `[NEW] data/tenschool-timetable.json`
- Thử chạy `node scripts/fetch-tenschool-timetable.mjs` lấy dữ liệu thật từ `https://lotrinh2k9.tenschool.vn/thoi-khoa-bieu` nếu môi trường sandbox cho phép kết nối.
- Nếu sandbox chặn outbound tới `lotrinh2k9.tenschool.vn`, tạo file seed chuẩn đúng schema của `parseTimetable` (gồm `title`, `weeks`, `currentWeek`, `todayAndNext`, `sourceUrl`, `contentHash`, `lastChecked`) để trang web có dữ liệu hiển thị ngay lập tức trước lần chạy Actions đầu tiên trên GitHub.

### 4. `[NEW] .github/workflows/sync-tenschool-timetable.yml`
```yaml
name: Sync TenSchool Math Timetable

on:
  schedule:
    - cron: '0 */4 * * *'
  workflow_dispatch:

permissions:
  contents: write

concurrency:
  group: sync-tenschool-timetable
  cancel-in-progress: false

jobs:
  sync:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'

      - name: Fetch and parse timetable
        run: node scripts/fetch-tenschool-timetable.mjs --only-if-changed

      - name: Commit and push if timetable changed
        run: |
          if git diff --quiet data/tenschool-timetable.json; then
            echo "Timetable unchanged — skipping commit."
            exit 0
          fi
          git config user.name "github-actions[bot]"
          git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
          git add data/tenschool-timetable.json
          git commit -m "chore(timetable): sync TenSchool Math 2K9 schedule"
          git pull --rebase origin main
          git push origin main
```

---

## Cạm bẫy & Edge cases cần tránh

1. **Không thêm `[skip ci]` vào commit của GitHub Actions**: Repo đang bật GitHub Pages legacy build trực tiếp từ nhánh `main`; thêm `[skip ci]` có thể làm GitHub Pages không deploy bản JSON mới.
2. **Không sửa `lastChecked` khi `contentHash` không đổi**: Nếu ghi đè `lastChecked` mỗi 4 tiếng dù TKB không đổi, `git diff` sẽ luôn thấy khác và spam lịch sử commit.
3. **Kiểm tra `.gitignore`**: Đảm bảo `tenschool-api/.cache.json` và `.wrangler/` được ignore nếu có chạy thử cục bộ.

---

## Kế hoạch kiểm thử (Verification)

1. **Cú pháp**:
   ```bash
   node --check tenschool-api/server.mjs && node --check tenschool-api/src/parser.js && node --check tenschool-api/src/api.js && node --check tenschool-api/src/worker.js && node --check scripts/fetch-tenschool-timetable.mjs
   ```
2. **Unit test Parser & Fetcher** (chạy script test tạm rồi xóa sạch sau khi pass):
   - Test tuần đủ 7 ngày → `date` đúng `YYYY-MM-DD` cho cả Thứ 2 đến CN.
   - Test tuần khuyết Thứ 4 & Thứ 6 → Thứ 5, Thứ 7, CN vẫn ra đúng ngày thật (không bị dồn `idx`).
   - Test nhiều định dạng giờ (`12h`, `21h30`, `19:45`, `20g15`), địa điểm (`Live page`, `Video web`, `Fanpage`), giáo viên (`(Thầy Đỗ Văn Đức)`).
   - Test `--only-if-changed`: lần 2 cùng `contentHash` không ghi đè file.
3. **Test Local Server & Secret**:
   - Khởi động `REFRESH_SECRET=testsecret PORT=8789 node tenschool-api/server.mjs`, xác nhận `POST /api/timetable/refresh` thiếu header trả `401` (nếu có auth check ở server), `GET /api/timetable` trả JSON chuẩn có CORS `Access-Control-Allow-Origin: *`, rồi tắt tiến trình nền.
4. **Kiểm tra YAML & Git status**: Xác nhận `.github/workflows/sync-tenschool-timetable.yml` hợp lệ, không còn file test tạm trong repo.

---

## Phụ lục tham chiếu: Mã nguồn gốc `tenschool-api` (dùng để dựng `tenschool-api/` trong Phase 1 kể cả ở phiên chat mới)

<details>
<summary>Bấm để xem trọn bộ mã nguồn gốc từ tenschool-api.txt</summary>

```text
================================================================
FILE: package.json
================================================================
{"name":"tenschool-api","private":true,"scripts":{"deploy":"wrangler deploy","start":"node server.mjs"},"type":"module"}

================================================================
FILE: wrangler.toml
================================================================
name = "tenschool-api"
main = "src/worker.js"
compatibility_date = "2026-12-01"

[vars]
REFRESH_COOLDOWN_SECONDS = "900"

# Optional: persistent cache. Create with `npx wrangler kv namespace create CACHE`,
# then uncomment and paste the id.
# [[kv_namespaces]]
# binding = "CACHE"
# id = "PASTE_KV_NAMESPACE_ID_HERE"

# Optional: refresh automatically once a day at 00:00 UTC (07:00 Vietnam).
# [triggers]
# crons = ["0 0 * * *"]


================================================================
FILE: server.mjs
================================================================
// Local test server: same API as the Worker, plus serves the demo page.
// Run: node server.mjs   then open http://localhost:8788
// No dependencies — Node 18+ only.

import { createServer } from "node:http";
import { readFile, writeFile } from "node:fs/promises";
import { getResource, getGenericPage, todayAndNext, SITE } from "./src/api.js";

const PORT = Number(process.env.PORT ?? 8788);
const COOLDOWN_MS = Number(process.env.REFRESH_COOLDOWN_SECONDS ?? 0) * 1000; // 0 locally so you can test
const CACHE_FILE = new URL("./.cache.json", import.meta.url);

let cacheData = null;
const store = {
  async get(key) {
    if (!cacheData) {
      try { cacheData = JSON.parse(await readFile(CACHE_FILE, "utf8")); } catch { cacheData = {}; }
    }
    return cacheData[key] ?? null;
  },
  async set(key, value) {
    if (!cacheData) cacheData = {};
    cacheData[key] = value;
    await writeFile(CACHE_FILE, JSON.stringify(cacheData, null, 2));
  },
};

function sendJson(res, body, status = 200) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
  });
  res.end(JSON.stringify(body, null, 2));
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (req.method === "OPTIONS") return sendJson(res, {});
  const isRefresh = req.method === "POST";

  try {
    if (url.pathname === "/" || url.pathname === "/index.html") {
      const html = await readFile(new URL("./public/index.html", import.meta.url), "utf8");
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      return res.end(html);
    }

    const resourceMatch = url.pathname.match(/^\/api\/(timetable|home)(\/refresh)?$/);
    if (resourceMatch) {
      const [, name, refreshSuffix] = resourceMatch;
      if (refreshSuffix && !isRefresh) return sendJson(res, { error: "Use POST to refresh" }, 405);
      const data = await getResource(name, { refresh: Boolean(refreshSuffix), cooldownMs: COOLDOWN_MS, store });
      if (name === "timetable") data.todayAndNext = todayAndNext(data);
      return sendJson(res, data);
    }

    if (url.pathname === "/api/refresh" && isRefresh) {
      const [timetable, home] = await Promise.all([
        getResource("timetable", { refresh: true, cooldownMs: COOLDOWN_MS, store }),
        getResource("home", { refresh: true, cooldownMs: COOLDOWN_MS, store }),
      ]);
      timetable.todayAndNext = todayAndNext(timetable);
      return sendJson(res, { timetable, home });
    }

    if (url.pathname === "/api/page" || url.pathname === "/api/page/refresh") {
      const refresh = url.pathname.endsWith("/refresh");
      if (refresh && !isRefresh) return sendJson(res, { error: "Use POST to refresh" }, 405);
      return sendJson(res, await getGenericPage(url.searchParams.get("path") ?? "/", { refresh, cooldownMs: COOLDOWN_MS, store }));
    }

    if (url.pathname === "/api") {
      return sendJson(res, {
        name: "tenschool-api",
        source: SITE,
        endpoints: [
          "GET  /api/timetable", "POST /api/timetable/refresh",
          "GET  /api/home", "POST /api/home/refresh",
          "POST /api/refresh",
          "GET  /api/page?path=/thoi-khoa-bieu",
          "POST /api/page/refresh?path=/thoi-khoa-bieu",
        ],
      });
    }

    return sendJson(res, { error: "Not found" }, 404);
  } catch (err) {
    return sendJson(res, { error: String(err.message ?? err) }, 502);
  }
});

server.listen(PORT, () => {
  console.log(`Demo page:  http://localhost:${PORT}`);
  console.log(`Timetable:  http://localhost:${PORT}/api/timetable`);
});


================================================================
FILE: src/parser.js
================================================================
// Abstracts lotrinh2k9.tenschool.vn HTML into small JSON shapes.
// The site is server-rendered, so the content is in the HTML — no JS needed.
// If the site redesigns, this is the only file you adjust.

const ENTITIES = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  "#39": "'", "#8211": "–", "#8212": "—", "#8217": "’", "#8220": "“", "#8221": "”",
};

export function decodeEntities(text) {
  return text
    .replace(/&(#\d+|[a-z]+);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m)
    .replace(/[ \t]+/g, " ")
    .trim();
}

// HTML -> clean text lines, one block element per line.
export function htmlToLines(html) {
  const noScripts = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");
  const withBreaks = noScripts
    .replace(/<\/(p|div|li|h1|h2|h3|h4|tr|section|article|header|footer|a|span|button)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, " ");
  return withBreaks
    .split("\n")
    .map((l) => decodeEntities(l))
    .filter((l) => l.length > 0);
}

export function extractLinks(html, baseUrl) {
  const seen = new Set();
  const links = [];
  const re = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const text = decodeEntities(m[2].replace(/<[^>]*>/g, " "));
    let url;
    try { url = new URL(m[1], baseUrl); } catch { continue; }
    if (url.origin !== new URL(baseUrl).origin) continue; // same-site only
    if (!text || seen.has(url.href)) continue;
    seen.add(url.href);
    links.push({ text, path: url.pathname });
  }
  return links;
}

export function hashContent(data) {
  const { contentHash, lastChecked, ...rest } = data;
  const str = JSON.stringify(rest);
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}

// ---------- Timetable (/thoi-khoa-bieu) ----------

const DAY_NAMES = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "CN"];
const TIME_RE = /^(\d{1,2})h(\d{2})?$/;

function parseWeekStart(label) {
  const m = label.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (!m) return null;
  return new Date(Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1])));
}

function isoDate(d) {
  return d.toISOString().slice(0, 10);
}

function classify(title) {
  if (/^TEST\b/i.test(title)) return "test";
  if (/^LIVE\b/i.test(title)) return "live";
  return "session";
}

export function parseTimetable(html, sourceUrl) {
  const lines = htmlToLines(html);
  const weeks = [];
  let week = null;
  let day = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    const weekMatch = line.match(/^Tuần\s+(.+)$/);
    if (weekMatch) {
      week = { label: line, range: weekMatch[1], subtitle: null, days: [] };
      weeks.push(week);
      day = null;
      continue;
    }
    if (!week) continue;

    if (/THỜI KHÓA BIỂU/i.test(line) && !week.subtitle) {
      week.subtitle = line;
      continue;
    }

    if (DAY_NAMES.includes(line)) {
      day = { day: line, date: null, isRest: false, sessions: [] };
      week.days.push(day);
      continue;
    }
    if (!day) continue;

    if (/^Nghỉ$/i.test(line)) {
      day.isRest = true;
      continue;
    }

    const timeMatch = line.match(TIME_RE);
    if (timeMatch) {
      const title = lines[i + 1] ?? "";
      const after = lines[i + 2] ?? "";
      const location = /^(page|live page|web|live web|zoom|meet)$/i.test(after) ? after : null;
      const teacher = title.match(/\((Thầy|Cô)\s+([^)]+)\)/)?.[0].replace(/[()]/g, "") ?? null;
      day.sessions.push({
        time: `${timeMatch[1].padStart(2, "0")}:${timeMatch[2] ?? "00"}`,
        title,
        type: classify(title),
        location,
        teacher,
      });
      i += location ? 2 : 1;
    }
  }

  // The page renders the timetable twice (desktop + mobile) — drop exact duplicates.
  const seen = new Set();
  const uniqueWeeks = weeks.filter((w) => {
    if (w.days.length === 0) return false;
    const key = JSON.stringify(w);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  // Attach real dates: week label starts on Monday (Thứ 2).
  for (const w of uniqueWeeks) {
    const start = parseWeekStart(w.range);
    w.days.forEach((d, idx) => {
      if (start) {
        const date = new Date(start);
        date.setUTCDate(date.getUTCDate() + idx);
        d.date = isoDate(date);
      }
    });
    w.summary = summarizeWeek(w);
  }

  const data = {
    title: "Thời khóa biểu — TENS Toán 2K9",
    weeks: uniqueWeeks,
    currentWeek: uniqueWeeks[0] ?? null,
    sourceUrl,
  };
  data.contentHash = hashContent(data);
  return data;
}

function summarizeWeek(week) {
  const parts = week.days.map((d) => {
    if (d.isRest || d.sessions.length === 0) return `${d.day}: nghỉ`;
    const s = d.sessions.map((x) => `${x.time} ${x.title}`).join("; ");
    return `${d.day}: ${s}`;
  });
  return `${week.label} — ${parts.join(" | ")}`;
}

// ---------- Homepage (/) ----------

export function parseHome(html, sourceUrl) {
  const lines = htmlToLines(html);

  // Urgent announcements: "Thông báo gấp" + date, followed by the message.
  const urgent = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/Thông báo gấp\s*(\d{1,2}\/\d{1,2}\/\d{4})?/i);
    if (m) {
      const date = m[1] ?? (lines[i + 1]?.match(/^\d{1,2}\/\d{1,2}\/\d{4}$/) ? lines[i + 1] : null);
      const text = lines[i + (date && lines[i + 1] === date ? 2 : 1)] ?? "";
      if (text && !urgent.some((u) => u.text === text)) urgent.push({ date, text });
    }
  }

  const after = (heading) => {
    const idx = lines.findIndex((l) => l.toLowerCase() === heading.toLowerCase());
    return idx >= 0 ? lines[idx + 1] ?? null : null;
  };

  // Course cards render as three lines: "175" / "bài giảng Khóa TE" /
  // "Chinh phục môn Toán · 404 video, khoảng 422 giờ".
  const courses = [];
  for (let i = 0; i + 2 < lines.length; i++) {
    if (!/^\d+$/.test(lines[i]) || !/^bài giảng\s+/i.test(lines[i + 1])) continue;
    const m = lines[i + 2].match(/^(.+?)\s*·\s*(\d+)\s*video(?:,\s*khoảng\s*(.+))?$/i);
    if (!m) continue;
    courses.push({
      lessons: Number(lines[i]),
      name: `${lines[i + 1].replace(/^bài giảng\s+/i, "")} ${m[1]}`.trim(),
      videos: Number(m[2]),
      duration: m[3] ?? null,
    });
    i += 2;
  }

  // Recent items render as triplets: title / code / "· cập nhật 10/12/2026".
  const recentlyUpdated = [];
  const recentIdx = lines.findIndex((l) => l.toLowerCase() === "mới cập nhật");
  if (recentIdx >= 0) {
    for (let i = recentIdx + 1; i + 2 < lines.length; i += 3) {
      const m = lines[i + 2].match(/^(?:·\s*)?(?:(\d+)\s*video\s*·\s*)?cập nhật\s*(\d{1,2}\/\d{1,2}\/\d{4})$/i);
      if (!m) break;
      recentlyUpdated.push({
        title: lines[i],
        code: lines[i + 1],
        videos: m[1] ? Number(m[1]) : null,
        updated: m[2],
      });
    }
  }

  // Other announcements: status / date / text (text may span lines).
  const announcements = [];
  const otherIdx = lines.findIndex((l) => l.toLowerCase() === "thông báo khác");
  if (otherIdx >= 0) {
    let current = null;
    for (let i = otherIdx + 1; i < lines.length; i++) {
      const line = lines[i];
      if (/^Dấu tích đã học/i.test(line) || /^Cập nhật ngày/i.test(line)) break;
      const isStatus = /^(Bình thường|Đã hoàn thiện)/i.test(line);
      if (isStatus) {
        current = {
          status: /Đã hoàn thiện/i.test(line) ? "completed" : "normal",
          date: null,
          text: "",
        };
        announcements.push(current);
      } else if (current && !current.date && /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(line)) {
        current.date = line;
      } else if (current) {
        current.text = current.text ? `${current.text} ${line}` : line;
      }
    }
  }

  const data = {
    title: lines[0] ?? "Lộ Trình Học Khóa TENS 2K9 Toán 12",
    urgentAnnouncements: urgent,
    nearestRecommendation: after("Đề xuất học tập gần nhất"),
    courses,
    recentlyUpdated,
    announcements,
    links: extractLinks(html, sourceUrl).slice(0, 40),
    sourceUrl,
  };
  data.contentHash = hashContent(data);
  return data;
}

// ---------- Any page on the site ----------

export function parseGenericPage(html, sourceUrl) {
  const lines = htmlToLines(html);
  const headings = [];
  const re = /<h([1-3])\b[^>]*>([\s\S]*?)<\/h\1>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const text = decodeEntities(m[2].replace(/<[^>]*>/g, " "));
    if (text) headings.push({ level: Number(m[1]), text });
  }
  const title = decodeEntities(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "");
  const data = {
    title,
    headings,
    lines: lines.slice(0, 200),
    links: extractLinks(html, sourceUrl).slice(0, 60),
    sourceUrl,
  };
  data.contentHash = hashContent(data);
  return data;
}


================================================================
FILE: src/api.js
================================================================
// Shared API logic for the local Node server and the Cloudflare Worker.
// A "store" is { get(key), set(key, value) } — file locally, KV/memory on Workers.

import { parseTimetable, parseHome, parseGenericPage } from "./parser.js";

export const SITE = "https://lotrinh2k9.tenschool.vn";

export const RESOURCES = {
  timetable: { path: "/thoi-khoa-bieu", parse: parseTimetable },
  home: { path: "/", parse: parseHome },
};

async function fetchHtml(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": "tenschool-api/1.0 (personal timetable checker)" },
  });
  if (!res.ok) throw new Error(`Source site returned HTTP ${res.status} for ${url}`);
  return res.text();
}

// Only same-site paths are allowed — this must not become an open proxy.
export function resolveSitePath(path) {
  if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//")) return null;
  const url = new URL(path, SITE);
  if (url.origin !== SITE) return null;
  return url;
}

export async function getResource(name, { refresh = false, cooldownMs = 0, store }) {
  const resource = RESOURCES[name];
  if (!resource) throw new Error(`Unknown resource: ${name}`);
  const key = `tenschool:${name}:v1`;
  const cached = await store.get(key);

  if (!refresh && cached) return { ...cached, changed: false, fromCache: true };
  if (refresh && cached && Date.now() - Date.parse(cached.lastChecked) < cooldownMs) {
    return { ...cached, changed: false, fromCache: true, note: "Cooldown: checked recently" };
  }

  try {
    const url = SITE + resource.path;
    const fresh = { ...resource.parse(await fetchHtml(url), url), lastChecked: new Date().toISOString() };
    const changed = !cached || cached.contentHash !== fresh.contentHash;
    await store.set(key, fresh);
    return { ...fresh, changed, fromCache: false };
  } catch (err) {
    if (cached) {
      return { ...cached, changed: false, fromCache: true, stale: true, error: String(err.message ?? err) };
    }
    throw err;
  }
}

export async function getGenericPage(path, { refresh = false, cooldownMs = 0, store }) {
  const url = resolveSitePath(path);
  if (!url) throw new Error("Path must be a same-site path starting with /");
  const key = `tenschool:page:${url.pathname}:v1`;
  const cached = await store.get(key);

  if (!refresh && cached) return { ...cached, changed: false, fromCache: true };
  if (refresh && cached && Date.now() - Date.parse(cached.lastChecked) < cooldownMs) {
    return { ...cached, changed: false, fromCache: true, note: "Cooldown: checked recently" };
  }

  try {
    const fresh = { ...parseGenericPage(await fetchHtml(url.href), url.href), lastChecked: new Date().toISOString() };
    const changed = !cached || cached.contentHash !== fresh.contentHash;
    await store.set(key, fresh);
    return { ...fresh, changed, fromCache: false };
  } catch (err) {
    if (cached) {
      return { ...cached, changed: false, fromCache: true, stale: true, error: String(err.message ?? err) };
    }
    throw err;
  }
}

// Convenience for the demo page / your app: today's sessions + the next one.
export function todayAndNext(timetable, now = new Date()) {
  const todayIso = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(now);
  const nowTime = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit", hour12: false,
  }).format(now);

  const allDays = (timetable.weeks ?? []).flatMap((w) => w.days);
  const today = allDays.find((d) => d.date === todayIso) ?? null;

  let next = null;
  for (const day of allDays) {
    for (const s of day.sessions) {
      if (day.date > todayIso || (day.date === todayIso && s.time > nowTime)) {
        next = { date: day.date, day: day.day, ...s };
        break;
      }
    }
    if (next) break;
  }
  return { today, next };
}


================================================================
FILE: src/worker.js
================================================================
// Cloudflare Worker version. Deploy: npx wrangler deploy (see README.md)
// Optional KV binding named CACHE makes the cache survive between requests.

import { getResource, getGenericPage, todayAndNext, SITE } from "./api.js";

let memory = new Map();

function makeStore(env) {
  return {
    async get(key) {
      if (env.CACHE) {
        const raw = await env.CACHE.get(key);
        return raw ? JSON.parse(raw) : null;
      }
      return memory.get(key) ?? null;
    },
    async set(key, value) {
      memory.set(key, value);
      if (env.CACHE) await env.CACHE.put(key, JSON.stringify(value));
    },
  };
}

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body, null, 2), {
    status,
    headers: { "Content-Type": "application/json", ...cors },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });

    const store = makeStore(env);
    const cooldownMs = Number(env.REFRESH_COOLDOWN_SECONDS ?? 900) * 1000;
    const isRefresh = request.method === "POST";

    if (isRefresh && env.REFRESH_SECRET) {
      if ((request.headers.get("Authorization") ?? "") !== `Bearer ${env.REFRESH_SECRET}`) {
        return json({ error: "Unauthorized" }, 401);
      }
    }

    try {
      // GET /api/timetable        POST /api/timetable/refresh
      // GET /api/home             POST /api/home/refresh
      const resourceMatch = url.pathname.match(/^\/api\/(timetable|home)(\/refresh)?$/);
      if (resourceMatch) {
        const [, name, refreshSuffix] = resourceMatch;
        if (refreshSuffix && !isRefresh) return json({ error: "Use POST to refresh" }, 405);
        const data = await getResource(name, { refresh: Boolean(refreshSuffix), cooldownMs, store });
        if (name === "timetable") data.todayAndNext = todayAndNext(data);
        return json(data);
      }

      // POST /api/refresh — refresh timetable + home together
      if (url.pathname === "/api/refresh" && isRefresh) {
        const [timetable, home] = await Promise.all([
          getResource("timetable", { refresh: true, cooldownMs, store }),
          getResource("home", { refresh: true, cooldownMs, store }),
        ]);
        timetable.todayAndNext = todayAndNext(timetable);
        return json({ timetable, home });
      }

      // GET /api/page?path=/thoi-khoa-bieu   POST /api/page/refresh?path=...
      if (url.pathname === "/api/page" || url.pathname === "/api/page/refresh") {
        const refresh = url.pathname.endsWith("/refresh");
        if (refresh && !isRefresh) return json({ error: "Use POST to refresh" }, 405);
        return json(await getGenericPage(url.searchParams.get("path") ?? "/", { refresh, cooldownMs, store }));
      }

      return json({
        name: "tenschool-api",
        source: SITE,
        endpoints: [
          "GET  /api/timetable",
          "POST /api/timetable/refresh",
          "GET  /api/home",
          "POST /api/home/refresh",
          "POST /api/refresh",
          "GET  /api/page?path=/thoi-khoa-bieu",
          "POST /api/page/refresh?path=/thoi-khoa-bieu",
        ],
      });
    } catch (err) {
      return json({ error: String(err.message ?? err) }, 502);
    }
  },

  // Optional daily cron (uncomment [triggers] in wrangler.toml).
  async scheduled(event, env, ctx) {
    const store = makeStore(env);
    ctx.waitUntil(Promise.all([
      getResource("timetable", { refresh: true, cooldownMs: 0, store }),
      getResource("home", { refresh: true, cooldownMs: 0, store }),
    ]));
  },
};


================================================================
FILE: public/index.html
================================================================
<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Thời khóa biểu TENS Toán 2K9</title>
<style>
  body { font-family: system-ui, sans-serif; margin: 0; background: #fff8f0; color: #1c1917; }
  main { max-width: 860px; margin: 0 auto; padding: 40px 20px; }
  .bar { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
  button { background: #ea580c; color: #fff; border: 0; border-radius: 999px;
           padding: 10px 22px; font-size: 15px; font-weight: 600; cursor: pointer; }
  button:disabled { opacity: .55; cursor: wait; }
  .meta { color: #78716c; font-size: 13px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 14px; margin-top: 20px; }
  .day { background: #fff; border: 1px solid #f0e2d0; border-radius: 16px; padding: 16px; }
  .day.today { border-color: #ea580c; box-shadow: 0 0 0 2px #fed7aa; }
  .day h3 { margin: 0 0 4px; }
  .date { color: #78716c; font-size: 13px; margin-bottom: 10px; }
  .session { padding: 8px 0; border-top: 1px dashed #f0e2d0; }
  .time { font-weight: 700; color: #c2410c; }
  .tag { font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 999px; margin-left: 6px; }
  .test { background: #fef3c7; color: #92400e; }
  .live { background: #dcfce7; color: #166534; }
  .rest { color: #a8a29e; }
  .next { background: #ffedd5; border-radius: 12px; padding: 12px 16px; margin-top: 16px; }
</style>
</head>
<body>
<main>
  <div class="bar">
    <div>
      <h1 id="title">Thời khóa biểu</h1>
      <p class="meta" id="weekLabel">Đang tải…</p>
    </div>
    <button id="refresh">↻ Refresh</button>
  </div>
  <div class="next" id="next" hidden></div>
  <div class="grid" id="grid"></div>
  <p class="meta" id="meta"></p>
</main>

<script>
  // When you deploy the Worker, change this to its URL, e.g.
  // const API_BASE = "https://tenschool-api.<your-subdomain>.workers.dev";
  const API_BASE = ""; // empty = same origin (local test server)
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function render(data) {
    const week = data.currentWeek;
    $("weekLabel").textContent = week ? `${week.label} · ${week.subtitle ?? ""}` : "Chưa có dữ liệu";

    const next = data.todayAndNext?.next;
    $("next").hidden = !next;
    if (next) {
      $("next").innerHTML = `Buổi tiếp theo: <b>${esc(next.day)} ${esc(next.date)} · ${esc(next.time)}</b> — ${esc(next.title)}`;
    }

    const todayIso = data.todayAndNext?.today?.date;
    $("grid").innerHTML = (week?.days ?? []).map((d) => `
      <div class="day ${d.date === todayIso ? "today" : ""}">
        <h3>${esc(d.day)}${d.date === todayIso ? " · hôm nay" : ""}</h3>
        <div class="date">${esc(d.date ?? "")}</div>
        ${d.isRest || d.sessions.length === 0
          ? `<div class="rest">Nghỉ</div>`
          : d.sessions.map((s) => `
            <div class="session">
              <span class="time">${esc(s.time)}</span>
              <span class="tag ${esc(s.type)}">${esc(s.type.toUpperCase())}</span>
              <div>${esc(s.title)}</div>
              <div class="meta">${esc([s.location, s.teacher].filter(Boolean).join(" · "))}</div>
            </div>`).join("")}
      </div>`).join("");

    $("meta").textContent =
      `Last checked: ${new Date(data.lastChecked).toLocaleString("vi-VN")}` +
      (data.changed ? " · content changed" : " · no change") +
      (data.stale ? " · source unreachable, showing cached copy" : "");
  }

  async function load() {
    render(await fetch(`${API_BASE}/api/timetable`).then((r) => r.json()));
  }

  $("refresh").addEventListener("click", async () => {
    const btn = $("refresh");
    btn.disabled = true; btn.textContent = "Refreshing…";
    try {
      render(await fetch(`${API_BASE}/api/timetable/refresh`, { method: "POST" }).then((r) => r.json()));
    } catch {
      $("meta").textContent = "Refresh failed — is the API running?";
    } finally {
      btn.disabled = false; btn.textContent = "↻ Refresh";
    }
  });

  load();
</script>
</body>
</html>
```

</details>
