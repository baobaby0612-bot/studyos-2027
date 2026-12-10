// Abstracts lotrinh2k9.tenschool.vn HTML into small JSON shapes.
// The site is server-rendered, so the content is in the HTML — no JS needed.
// If the site redesigns, this is the only file you adjust.

const ENTITIES = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  "#39": "'", "#8211": "–", "#8212": "—", "#8217": "’", "#8220": "“", "#8221": "”",
};

export function decodeEntities(text) {
  return String(text ?? "")
    .replace(/&(#\d+|[a-z]+);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m)
    .replace(/[ \t]+/g, " ")
    .trim();
}

// HTML -> clean text lines, one block element per line.
export function htmlToLines(html) {
  const noScripts = String(html ?? "")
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
  let baseOrigin = null;
  try { baseOrigin = new URL(baseUrl).origin; } catch { return links; }
  while ((m = re.exec(html)) !== null) {
    const text = decodeEntities(m[2].replace(/<[^>]*>/g, " "));
    let url;
    try { url = new URL(m[1], baseUrl); } catch { continue; }
    if (url.origin !== baseOrigin) continue; // same-site only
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

const DAY_OFFSETS = {
  "Thứ 2": 0,
  "Thứ 3": 1,
  "Thứ 4": 2,
  "Thứ 5": 3,
  "Thứ 6": 4,
  "Thứ 7": 5,
  "CN": 6,
};

const TIME_RE = /^(\d{1,2})[hHg:](\d{2})?$/i;
const LOCATION_RE = /^(page|live\s*page|web|live\s*web|video\s*web|fanpage|youtube|zoom|live\s*zoom|meet)$/i;

const DAY_TOKEN_MAP = {
  "2": "Thứ 2",
  hai: "Thứ 2",
  "3": "Thứ 3",
  ba: "Thứ 3",
  "4": "Thứ 4",
  "tư": "Thứ 4",
  tu: "Thứ 4",
  "5": "Thứ 5",
  "năm": "Thứ 5",
  nam: "Thứ 5",
  "6": "Thứ 6",
  "sáu": "Thứ 6",
  sau: "Thứ 6",
  "7": "Thứ 7",
  "bảy": "Thứ 7",
  bay: "Thứ 7",
};

function normalizeDayName(raw) {
  const s = String(raw ?? "").replace(/\s+/g, " ").trim();
  if (/^(chủ nhật|chu nhat|cn)$/i.test(s)) return "CN";
  const m = s.match(/^(?:thứ|thu)\s*(hai|ba|tư|tu|năm|nam|sáu|sau|bảy|bay|[2-7])$/i);
  if (!m) return null;
  return DAY_TOKEN_MAP[m[1].toLowerCase()] ?? null;
}

function parseWeekStart(label) {
  const s = String(label ?? "");
  const full = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (!full) return null;
  const startFull = s.match(/^[^\d]*(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (startFull) {
    return new Date(Date.UTC(Number(startFull[3]), Number(startFull[2]) - 1, Number(startFull[1])));
  }
  const partial = s.match(/^[^\d]*(\d{1,2})\/(\d{1,2})(?![\/\d])/);
  if (partial) {
    return new Date(Date.UTC(Number(full[3]), Number(partial[2]) - 1, Number(partial[1])));
  }
  return new Date(Date.UTC(Number(full[3]), Number(full[2]) - 1, Number(full[1])));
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

    const weekMatch = line.match(/^Tuần\s+(.+)$/i);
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

    const normalizedDay = normalizeDayName(line);
    if (normalizedDay) {
      day = { day: normalizedDay, date: null, isRest: false, sessions: [] };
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
      const hour = Number(timeMatch[1]);
      const minute = Number(timeMatch[2] ?? "00");
      if (hour > 23 || minute > 59) continue;

      const title = lines[i + 1] ?? "";
      const after = lines[i + 2] ?? "";
      const location = LOCATION_RE.test(after) ? after : null;
      const teacherMatch = title.match(/\((Thầy|Cô)\s+([^)]+)\)/i);
      const teacher = teacherMatch
        ? `${teacherMatch[1]} ${teacherMatch[2]}`.replace(/\s+/g, " ").trim()
        : null;
      day.sessions.push({
        time: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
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

  // Attach real dates using DAY_OFFSETS so missing days never shift subsequent dates.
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
