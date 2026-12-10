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
