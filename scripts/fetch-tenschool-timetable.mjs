import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseTimetable } from "../tenschool-api/src/parser.js";
import { SITE, todayAndNext } from "../tenschool-api/src/api.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_OUTPUT_PATH = resolve(__dirname, "../data/tenschool-timetable.json");
export const DEFAULT_SOURCE_URL = `${SITE}/thoi-khoa-bieu`;

function isValidTimetable(data) {
  return Boolean(
    data &&
    Array.isArray(data.weeks) &&
    data.weeks.length > 0 &&
    data.currentWeek &&
    Array.isArray(data.currentWeek.days) &&
    data.currentWeek.days.length > 0
  );
}

export async function syncTimetable({
  sourceUrl = process.env.TENSCHOOL_TIMETABLE_URL || DEFAULT_SOURCE_URL,
  canonicalSourceUrl = DEFAULT_SOURCE_URL,
  outputPath = DEFAULT_OUTPUT_PATH,
  onlyIfChanged = process.argv.includes("--only-if-changed"),
  timeoutMs = 20000,
  now = new Date(),
} = {}) {
  let prev = null;
  let hasValidPrev = false;
  try {
    const raw = await readFile(outputPath, "utf8");
    prev = JSON.parse(raw);
    hasValidPrev = isValidTimetable(prev);
  } catch {
    prev = null;
    hasValidPrev = false;
  }

  const prevHash = prev?.contentHash ?? null;

  try {
    const res = await fetch(sourceUrl, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: { "User-Agent": "studyos-2027-timetable-sync/1.0" },
    });
    if (!res.ok) {
      throw new Error(`Source site returned HTTP ${res.status} for ${sourceUrl}`);
    }
    const html = await res.text();
    const parsed = parseTimetable(html, canonicalSourceUrl);
    if (!isValidTimetable(parsed)) {
      throw new Error("Parsed timetable is empty or missing currentWeek.days");
    }

    if (onlyIfChanged && prevHash && prevHash === parsed.contentHash) {
      console.log(`No timetable content change (hash: ${parsed.contentHash})`);
      return { status: "unchanged", contentHash: parsed.contentHash, exitCode: 0 };
    }

    const output = {
      ...parsed,
      todayAndNext: todayAndNext(parsed, now),
      lastChecked: now.toISOString(),
    };

    await mkdir(dirname(outputPath), { recursive: true });
    await writeFile(outputPath, JSON.stringify(output, null, 2) + "\n", "utf8");
    console.log(`Updated ${outputPath} (hash: ${output.contentHash}, weeks: ${output.weeks.length})`);
    return { status: "updated", contentHash: output.contentHash, output, exitCode: 0 };
  } catch (err) {
    const msg = String(err?.message ?? err);
    if (hasValidPrev) {
      console.warn(`Warning: failed to sync timetable (${msg}). Keeping existing ${outputPath}.`);
      return { status: "kept-stale", error: msg, exitCode: 0 };
    }
    console.error(`Error: failed to sync timetable and no valid fallback exists: ${msg}`);
    return { status: "failed", error: msg, exitCode: 1 };
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isMain) {
  const result = await syncTimetable();
  process.exit(result.exitCode);
}
