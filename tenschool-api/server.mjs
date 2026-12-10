// Local test server: same API as the Worker, plus serves the demo page.
// Run: node server.mjs   then open http://localhost:8788
// No dependencies — Node 18+ only.

import { createServer } from "node:http";
import { readFile, writeFile } from "node:fs/promises";
import { getResource, getGenericPage, todayAndNext, SITE } from "./src/api.js";

const PORT = Number(process.env.PORT ?? 8788);
const COOLDOWN_MS = Number(process.env.REFRESH_COOLDOWN_SECONDS ?? 0) * 1000; // 0 locally so you can test
const REFRESH_SECRET = process.env.REFRESH_SECRET ?? "";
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

  if (isRefresh && REFRESH_SECRET) {
    if ((req.headers.authorization ?? "") !== `Bearer ${REFRESH_SECRET}`) {
      return sendJson(res, { error: "Unauthorized" }, 401);
    }
  }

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
