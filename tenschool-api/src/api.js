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
    signal: AbortSignal.timeout(20000),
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

  const allDays = (timetable?.weeks ?? []).flatMap((w) => w.days ?? []);
  const today = allDays.find((d) => d.date === todayIso) ?? null;

  let next = null;
  for (const day of allDays) {
    for (const s of day.sessions ?? []) {
      if (day.date > todayIso || (day.date === todayIso && s.time > nowTime)) {
        next = { date: day.date, day: day.day, ...s };
        break;
      }
    }
    if (next) break;
  }
  return { today, next };
}
