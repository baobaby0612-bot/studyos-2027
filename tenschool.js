/* ============================================================================
   StudyOS 2027 — Thời khóa biểu Toán TENS 2K9 Engine (tenschool.js)
   Exposes: window.StudyOSTenschool (cùng module.exports cho Node unit test)
   - Hybrid Fetcher: Worker API (GET / POST + Bearer secret) -> ./data/tenschool-timetable.json -> localStorage cache
   - Secret & cache tách biệt hoàn toàn khỏi state (không sync Firestore / không export .json)
   - Engine tính lại todayAndNext theo Asia/Ho_Chi_Minh & quy đổi thời lượng [270, 1440]
   - Engine đối chiếu Diff 3 tầng & cập nhật in-place bảo toàn status/notes/attachments/lessonLinks
   ============================================================================ */
(function (root) {
  'use strict';

  const TENSCHOOL_SOURCE_URL = 'https://lotrinh2k9.tenschool.vn/thoi-khoa-bieu';
  const STATIC_JSON_PATH = './data/tenschool-timetable.json';
  const SECRET_STORAGE_KEY = 'studyos_tenschool_secret_v1';
  const CACHE_STORAGE_KEY = 'studyos_tenschool_cache_v1';
  const FETCH_TIMEOUT_MS = 12000;
  const MIN_CAL_MIN = 270;   // 04:30
  const MAX_CAL_MIN = 1440;  // 24:00
  const MAX_START_MIN = 1425; // 23:45

  const DEFAULT_TENSCHOOL_CONFIG = {
    apiBaseUrl: '',
    defaultSubject: 'toan', // 'toan' | 'hsg'
    durations: {
      test: 90,
      live: 120,
      session: 90
    }
  };

  // ================= SAFE ENVIRONMENT HELPERS =================

  function getGlobalState(explicitState) {
    if (explicitState && typeof explicitState === 'object') return explicitState;
    if (typeof state !== 'undefined' && state) return state;
    if (root && root.state) return root.state;
    return null;
  }

  function getStorage(explicitStorage) {
    if (explicitStorage) return explicitStorage;
    try {
      if (typeof localStorage !== 'undefined' && localStorage) return localStorage;
      if (root && root.localStorage) return root.localStorage;
    } catch (_) {}
    return null;
  }

  function safeSaveState(opts) {
    if (opts && typeof opts.saveStateFn === 'function') {
      opts.saveStateFn();
      return;
    }
    if (typeof saveState === 'function') {
      saveState();
    } else if (root && typeof root.saveState === 'function') {
      root.saveState();
    }
  }

  function safeUid(opts) {
    if (opts && typeof opts.uidFn === 'function') return opts.uidFn();
    if (typeof uid === 'function') return uid();
    if (root && typeof root.uid === 'function') return root.uid();
    return 'ts_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function safeFetch(opts) {
    if (opts && typeof opts.fetchFn === 'function') return opts.fetchFn;
    if (typeof fetch === 'function') return fetch;
    if (root && typeof root.fetch === 'function') return root.fetch.bind(root);
    return null;
  }

  // ================= CONFIG & SECRET MANAGEMENT =================

  function normalizeApiBaseUrl(raw) {
    const trimmed = String(raw == null ? '' : raw).trim().replace(/\/+$/, '');
    if (!trimmed) return '';
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
      const cleanPath = parsed.pathname.replace(/\/+$/, '');
      return `${parsed.origin}${cleanPath}`;
    } catch (_) {
      return '';
    }
  }

  function clampDurationMin(val, fallback = 90) {
    if (val === null || val === undefined || val === '') return fallback;
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(15, Math.min(360, Math.round(n)));
  }

  function normalizeTenschoolConfig(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const durs = src.durations && typeof src.durations === 'object' ? src.durations : {};
    return {
      apiBaseUrl: normalizeApiBaseUrl(src.apiBaseUrl),
      defaultSubject: src.defaultSubject === 'hsg' ? 'hsg' : 'toan',
      durations: {
        test: clampDurationMin(durs.test, DEFAULT_TENSCHOOL_CONFIG.durations.test),
        live: clampDurationMin(durs.live, DEFAULT_TENSCHOOL_CONFIG.durations.live),
        session: clampDurationMin(durs.session, DEFAULT_TENSCHOOL_CONFIG.durations.session)
      }
    };
  }

  function getTenschoolConfig(opts) {
    const st = getGlobalState(opts?.state);
    return normalizeTenschoolConfig(st?.settings?.tenschoolConfig);
  }

  function saveTenschoolConfig(partial, opts) {
    const current = getTenschoolConfig(opts);
    const p = partial && typeof partial === 'object' ? partial : {};
    const merged = normalizeTenschoolConfig({
      ...current,
      ...p,
      durations: {
        ...current.durations,
        ...(p.durations && typeof p.durations === 'object' ? p.durations : {})
      }
    });

    const st = getGlobalState(opts?.state);
    if (st) {
      if (!st.settings || typeof st.settings !== 'object') {
        st.settings = {};
      }
      st.settings.tenschoolConfig = merged;
      safeSaveState(opts);
    }
    return merged;
  }

  function getTenschoolSecret(opts) {
    const storage = getStorage(opts?.storage);
    if (!storage) return '';
    try {
      return String(storage.getItem(SECRET_STORAGE_KEY) || '');
    } catch (_) {
      return '';
    }
  }

  function saveTenschoolSecret(val, opts) {
    const storage = getStorage(opts?.storage);
    const clean = String(val == null ? '' : val).trim();
    if (!storage) return clean;
    try {
      if (!clean) {
        storage.removeItem(SECRET_STORAGE_KEY);
      } else {
        storage.setItem(SECRET_STORAGE_KEY, clean);
      }
    } catch (_) {}
    return clean;
  }

  function getCachedTimetable(opts) {
    const storage = getStorage(opts?.storage);
    if (!storage) return null;
    try {
      const raw = storage.getItem(CACHE_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && Array.isArray(parsed.weeks) ? parsed : null;
    } catch (_) {
      return null;
    }
  }

  function saveCachedTimetable(data, opts) {
    const storage = getStorage(opts?.storage);
    if (!storage || !data || !Array.isArray(data.weeks)) return;
    try {
      storage.setItem(CACHE_STORAGE_KEY, JSON.stringify(data));
    } catch (_) {}
  }

  // ================= TIMEZONE & DURATION HELPERS =================

  function parseTimeToMinutes(timeStr) {
    const s = String(timeStr || '').trim();
    const m = s.match(/^(\d{1,2})\s*[:hHg]\s*(\d{1,2})?$/i);
    if (!m) return null;
    const h = Number(m[1]);
    const min = m[2] !== undefined ? Number(m[2]) : 0;
    if (!Number.isInteger(h) || !Number.isInteger(min) || h < 0 || h > 23 || min < 0 || min > 59) {
      return null;
    }
    return h * 60 + min;
  }

  function normalizeTimeText(timeStr) {
    const mins = parseTimeToMinutes(timeStr);
    if (mins === null) return '';
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  function computeSessionWindow(timeStr, type, config) {
    const rawStart = parseTimeToMinutes(timeStr);
    if (rawStart === null) return null;

    const startMin = Math.max(MIN_CAL_MIN, Math.min(MAX_START_MIN, rawStart));
    const cfg = normalizeTenschoolConfig(config);
    const kind = type === 'test' || type === 'live' ? type : 'session';
    const dur = cfg.durations[kind] ?? cfg.durations.session ?? 90;

    let endMin = Math.min(MAX_CAL_MIN, startMin + dur);
    if (endMin <= startMin) {
      endMin = Math.min(MAX_CAL_MIN, startMin + 30);
    }
    return {
      startMin,
      endMin,
      durationMin: endMin - startMin
    };
  }

  function getHoChiMinhNowParts(now = new Date()) {
    const d = now instanceof Date && !isNaN(now.getTime()) ? now : new Date();
    const todayIso = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(d);

    const rawTime = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Ho_Chi_Minh',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23'
    }).format(d);

    const nowTime = rawTime.replace(/^24:/, '00:');
    return { todayIso, nowTime };
  }

  function computeTodayAndNext(timetable, now = new Date()) {
    const { todayIso, nowTime } = getHoChiMinhNowParts(now);
    const weeks = Array.isArray(timetable?.weeks) ? timetable.weeks : [];
    const allDays = [];
    weeks.forEach((w) => {
      if (Array.isArray(w?.days)) {
        w.days.forEach((d) => {
          if (d && d.date) allDays.push(d);
        });
      }
    });

    allDays.sort((a, b) => String(a.date).localeCompare(String(b.date)));

    const today = allDays.find((d) => d.date === todayIso) || null;

    let next = null;
    for (let i = 0; i < allDays.length; i++) {
      const day = allDays[i];
      if (!day || day.isRest || !Array.isArray(day.sessions) || !day.sessions.length) continue;

      const sortedSessions = day.sessions
        .slice()
        .sort((a, b) => normalizeTimeText(a?.time).localeCompare(normalizeTimeText(b?.time)));

      for (let j = 0; j < sortedSessions.length; j++) {
        const s = sortedSessions[j];
        const sTime = normalizeTimeText(s?.time);
        if (!sTime) continue;
        if (day.date > todayIso || (day.date === todayIso && sTime > nowTime)) {
          next = {
            date: day.date,
            day: day.day || '',
            ...s,
            time: sTime
          };
          break;
        }
      }
      if (next) break;
    }

    return { today, next, todayIso, nowTime };
  }

  function normalizeTimetablePayload(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const weeks = Array.isArray(src.weeks) ? src.weeks.map((w) => {
      const days = Array.isArray(w?.days) ? w.days.map((d) => {
        const sessions = Array.isArray(d?.sessions) ? d.sessions.map((s) => ({
          time: normalizeTimeText(s?.time) || String(s?.time || '').trim(),
          title: String(s?.title || '').normalize('NFC').trim(),
          type: s?.type === 'test' || s?.type === 'live' ? s.type : 'session',
          location: s?.location ? String(s.location).normalize('NFC').trim() : null,
          teacher: s?.teacher ? String(s.teacher).normalize('NFC').trim() : null
        })) : [];
        return {
          day: String(d?.day || '').normalize('NFC').trim(),
          date: d?.date ? String(d.date).trim() : null,
          isRest: Boolean(d?.isRest),
          sessions
        };
      }) : [];
      return {
        label: String(w?.label || '').normalize('NFC').trim(),
        range: String(w?.range || '').normalize('NFC').trim(),
        subtitle: w?.subtitle ? String(w.subtitle).normalize('NFC').trim() : null,
        summary: w?.summary ? String(w.summary).normalize('NFC').trim() : '',
        days
      };
    }) : [];

    const normalized = {
      title: String(src.title || 'Thời khóa biểu — TENS Toán 2K9').normalize('NFC').trim(),
      weeks,
      currentWeek: weeks[0] || null,
      sourceUrl: src.sourceUrl || TENSCHOOL_SOURCE_URL,
      contentHash: src.contentHash || null,
      lastChecked: src.lastChecked || null,
      stale: Boolean(src.stale),
      fromCache: Boolean(src.fromCache)
    };
    normalized.todayAndNext = computeTodayAndNext(normalized);
    return normalized;
  }

  // ================= HYBRID FETCHER =================

  async function fetchJsonWithTimeout(fetchFn, url, fetchOptions = {}, timeoutMs = FETCH_TIMEOUT_MS) {
    const hasAbort = typeof AbortController !== 'undefined';
    const ctrl = hasAbort ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
    try {
      const res = await fetchFn(url, {
        ...fetchOptions,
        ...(ctrl ? { signal: ctrl.signal } : {})
      });
      return res;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function fetchTimetable(options = {}) {
    const forceRefresh = Boolean(options.forceRefresh);
    const fetchFn = safeFetch(options);
    const cfg = getTenschoolConfig(options);
    const base = normalizeApiBaseUrl(cfg.apiBaseUrl);
    const secret = getTenschoolSecret(options);
    let warning = '';

    // 1. Ưu tiên Worker API nếu đã cấu hình URL
    if (base && fetchFn) {
      const endpoint = forceRefresh ? `${base}/api/timetable/refresh` : `${base}/api/timetable`;
      const method = forceRefresh ? 'POST' : 'GET';
      const headers = { Accept: 'application/json' };
      if (forceRefresh && secret) {
        headers.Authorization = `Bearer ${secret}`;
      }

      try {
        const res = await fetchJsonWithTimeout(fetchFn, endpoint, { method, headers });
        if (res && res.ok) {
          const json = await res.json();
          if (json && Array.isArray(json.weeks)) {
            const normalized = normalizeTimetablePayload(json);
            saveCachedTimetable(normalized, options);
            return {
              data: normalized,
              source: 'worker',
              warning: json.stale
                ? 'Nguồn TENS tạm không phản hồi, Worker đang trả bản lưu gần nhất.'
                : ''
            };
          }
          warning = 'Worker trả về dữ liệu không hợp lệ. Đã chuyển sang dữ liệu GitHub.';
        } else if (res && res.status === 401) {
          warning = 'Worker yêu cầu Refresh Secret đúng (HTTP 401). Đã chuyển sang dữ liệu GitHub.';
        } else {
          const status = res ? res.status : 'unknown';
          warning = `Worker phản hồi lỗi (HTTP ${status}). Đã tự động dùng bản GitHub Pages.`;
        }
      } catch (err) {
        const msg = err && err.name === 'AbortError'
          ? 'Quá thời gian phản hồi'
          : (err && err.message ? err.message : 'Lỗi mạng');
        warning = `Không kết nối được Worker (${msg}). Đã tự động dùng bản GitHub Pages.`;
      }
    }

    // 2. Fallback JSON tĩnh do GitHub Actions cập nhật
    if (fetchFn) {
      try {
        const staticUrl = `${STATIC_JSON_PATH}?t=${Date.now()}`;
        const res = await fetchJsonWithTimeout(fetchFn, staticUrl, { cache: 'no-store' });
        if (res && res.ok) {
          const json = await res.json();
          if (json && Array.isArray(json.weeks)) {
            const normalized = normalizeTimetablePayload(json);
            saveCachedTimetable(normalized, options);
            return {
              data: normalized,
              source: 'github-json',
              warning
            };
          }
        }
      } catch (_) {
        // rơi xuống local cache
      }
    }

    // 3. Fallback cuối: Cache cục bộ trên máy
    const cached = getCachedTimetable(options);
    if (cached) {
      const normalized = normalizeTimetablePayload(cached);
      return {
        data: normalized,
        source: 'local-cache',
        warning: warning
          ? `${warning} Đang ngoại tuyến — hiển thị bản đã lưu trên máy.`
          : 'Đang ngoại tuyến — hiển thị bản đã lưu trên máy.'
      };
    }

    throw new Error(
      warning
        ? `${warning} Không thể tải file GitHub JSON và chưa có bản lưu trên máy.`
        : 'Không thể tải thời khóa biểu Toán TENS (kiểm tra kết nối mạng hoặc file data/tenschool-timetable.json).'
    );
  }

  // ================= SEMANTIC KEY, SIMILARITY & 3-TIER DIFF =================

  function stripTenschoolPrefix(title) {
    return String(title || '')
      .normalize('NFC')
      .replace(/^\s*(?:test|live\s*ch[ữư]a|live)\s*[:\-–—]?\s*/i, '')
      .trim();
  }

  function buildSessionSemanticKey(date, type, title) {
    const cleanDate = String(date || '').trim() || 'unknown';
    const cleanType = type === 'test' || type === 'live' ? type : 'session';
    const stripped = stripTenschoolPrefix(title);
    const slug = stripped
      .replace(/[đĐ]/g, 'd')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48);

    return `tenschool:v1:${cleanDate}:${cleanType}:${slug || 'session'}`;
  }

  function tokenizeTitleForDiff(title) {
    const cleaned = stripTenschoolPrefix(title)
      .toLowerCase()
      .replace(/\b(?:bu[ổo]i|ch[ữư]a|live|test|video|b[àa]i|th[ầa]y|c[ôo])\b/giu, ' ')
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleaned) return [];
    return cleaned.split(' ').filter((w) => w.length >= 2 || /^\d+$/.test(w));
  }

  function titleSimilarity(titleA, titleB) {
    const tokA = tokenizeTitleForDiff(titleA);
    const tokB = tokenizeTitleForDiff(titleB);
    if (!tokA.length || !tokB.length) {
      const rawA = stripTenschoolPrefix(titleA).toLowerCase();
      const rawB = stripTenschoolPrefix(titleB).toLowerCase();
      return rawA && rawA === rawB ? 1 : 0;
    }
    const setA = new Set(tokA);
    const setB = new Set(tokB);
    let inter = 0;
    setA.forEach((w) => {
      if (setB.has(w)) inter += 1;
    });
    const union = setA.size + setB.size - inter;
    return union > 0 ? inter / union : 0;
  }

  function matchTier1(candidate, activeTasks, excludeIds) {
    for (let i = 0; i < activeTasks.length; i++) {
      const t = activeTasks[i];
      if (excludeIds && excludeIds.has(t.id)) continue;
      if (t.tenschoolKey && t.tenschoolKey === candidate.tenschoolKey) {
        return t;
      }
      if (
        t.tenschoolMeta?.source === 'tenschool' &&
        t.tenschoolMeta.originalDate === candidate.date &&
        t.tenschoolMeta.originalTime === candidate.originalTime &&
        t.tenschoolMeta.type === candidate.type
      ) {
        return t;
      }
    }
    return null;
  }

  function matchTier2(candidate, activeTasks, excludeIds) {
    for (let i = 0; i < activeTasks.length; i++) {
      const t = activeTasks[i];
      if (excludeIds && excludeIds.has(t.id)) continue;
      if (t.date !== candidate.date || t.tenschoolMeta?.source !== 'tenschool') continue;

      const sameType = t.tenschoolMeta.type === candidate.type;
      if (sameType && titleSimilarity(t.title, candidate.title) >= 0.55) {
        return t;
      }
      if (sameType && t.tenschoolMeta.originalTime && t.tenschoolMeta.originalTime === candidate.originalTime) {
        return t;
      }
    }
    return null;
  }

  function matchTier3(candidate, opts, excludeIds) {
    const dupFn = opts && typeof opts.findDuplicateFn === 'function'
      ? opts.findDuplicateFn
      : (typeof window !== 'undefined' && typeof window.StudyOSAuto?.findDuplicateCalendarTask === 'function'
        ? window.StudyOSAuto.findDuplicateCalendarTask
        : null);

    if (!dupFn) return null;
    const dup = dupFn(candidate);
    if (!dup || dup.status === 'canceled') return null;
    if (excludeIds && excludeIds.has(dup.id)) return null;
    return dup;
  }

  function matchExistingTask(candidate, tasksList, opts = {}) {
    const list = Array.isArray(tasksList) ? tasksList : [];
    const activeTasks = list.filter((t) => t && t.status !== 'canceled');
    const excludeIds = opts.excludeIds || null;

    return (
      matchTier1(candidate, activeTasks, excludeIds) ||
      matchTier2(candidate, activeTasks, excludeIds) ||
      matchTier3(candidate, opts, excludeIds)
    );
  }

  function resolveMatchedTaskObj(matchedOrId, tasksList) {
    if (!matchedOrId) return null;
    if (typeof matchedOrId === 'object') return matchedOrId;
    const list = Array.isArray(tasksList) ? tasksList : [];
    return list.find((t) => t && t.id === matchedOrId) || null;
  }

  function findConflictsExcluding(isoDate, startMin, endMin, matchedTaskOrId, opts = {}) {
    if (!isoDate || !Number.isFinite(startMin) || !Number.isFinite(endMin) || endMin <= startMin) {
      return [];
    }

    const findFn = typeof opts.findConflictsFn === 'function'
      ? opts.findConflictsFn
      : (typeof window !== 'undefined' && typeof window.StudyOSAuto?.findConflicts === 'function'
        ? window.StudyOSAuto.findConflicts
        : null);

    if (!findFn) return [];
    const rawConflicts = findFn(isoDate, startMin, endMin);
    if (!Array.isArray(rawConflicts) || !rawConflicts.length) return [];

    const st = getGlobalState(opts.state);
    const tasksList = Array.isArray(opts.tasks) ? opts.tasks : (Array.isArray(st?.tasks) ? st.tasks : []);
    const matched = resolveMatchedTaskObj(matchedTaskOrId, tasksList);
    if (!matched) return rawConflicts;

    const matchedLabel = String(matched.title || 'Nhiệm vụ').trim();
    const matchedStart = Number(matched.startMin);
    const matchedEnd = Number(matched.endMin);
    const sameDate = !matched.date || matched.date === isoDate;

    return rawConflicts.filter((c) => {
      if (!c) return false;
      if (sameDate && c.source === 'task' && c.startMin === matchedStart && c.endMin === matchedEnd && c.label === matchedLabel) {
        return false;
      }
      return true;
    });
  }

  function buildCandidateFromSession(weekObj, day, session, cfg) {
    const type = session?.type === 'test' || session?.type === 'live' ? session.type : 'session';
    const win = computeSessionWindow(session?.time, type, cfg);
    if (!win) return null;

    const title = String(session?.title || 'Buổi học TENS').normalize('NFC').trim() || 'Buổi học TENS';
    const originalTime = normalizeTimeText(session?.time) || String(session?.time || '').trim();
    const tenschoolKey = buildSessionSemanticKey(day.date, type, title);

    return {
      date: day.date,
      startMin: win.startMin,
      endMin: win.endMin,
      subject: cfg.defaultSubject,
      title,
      type,
      originalTime,
      location: session?.location ? String(session.location).normalize('NFC').trim() : null,
      teacher: session?.teacher ? String(session.teacher).normalize('NFC').trim() : null,
      tenschoolKey,
      tenschoolMeta: {
        source: 'tenschool',
        weekRange: weekObj?.range || weekObj?.label || '',
        originalDate: day.date,
        originalTime,
        originalTitle: title,
        type,
        location: session?.location ? String(session.location).normalize('NFC').trim() : null,
        teacher: session?.teacher ? String(session.teacher).normalize('NFC').trim() : null,
        syncedAt: null
      }
    };
  }

  function classifyDiffKind(candidate, matched) {
    if (!matched) return 'new';
    const sameFields =
      matched.date === candidate.date &&
      Number(matched.startMin) === candidate.startMin &&
      Number(matched.endMin) === candidate.endMin &&
      String(matched.title || '').normalize('NFC').trim() === candidate.title &&
      matched.subject === candidate.subject &&
      matched.tenschoolMeta?.source === 'tenschool' &&
      matched.tenschoolKey === candidate.tenschoolKey;
    return sameFields ? 'same' : 'update';
  }

  function buildCalendarSyncPlan(weekObj, configArg, optsArg = {}) {
    const opts = (configArg && (Array.isArray(configArg.tasks) || configArg.state || configArg.findConflictsFn || configArg.findDuplicateFn))
      ? configArg
      : optsArg;
    const cfg = normalizeTenschoolConfig(
      (configArg && !optsArg && configArg === opts) ? getTenschoolConfig(opts) : (configArg || getTenschoolConfig(opts))
    );

    const st = getGlobalState(opts.state);
    const tasksList = Array.isArray(opts.tasks) ? opts.tasks : (Array.isArray(st?.tasks) ? st.tasks : []);
    const activeTasks = tasksList.filter((t) => t && t.status !== 'canceled');

    const candidates = [];
    const days = Array.isArray(weekObj?.days) ? weekObj.days : [];
    days.forEach((day) => {
      if (!day || day.isRest || !day.date || !Array.isArray(day.sessions)) return;
      day.sessions.forEach((session) => {
        const cand = buildCandidateFromSession(weekObj, day, session, cfg);
        if (cand) candidates.push(cand);
      });
    });

    // Pass 1: Khớp Tầng 1 trước để buổi giữ nguyên không bị buổi khác chiếm nhầm
    const matchedByIdx = new Array(candidates.length).fill(null);
    const claimedTaskIds = new Set();

    candidates.forEach((cand, idx) => {
      const m1 = matchTier1(cand, activeTasks, claimedTaskIds);
      if (m1) {
        matchedByIdx[idx] = m1;
        if (m1.id) claimedTaskIds.add(m1.id);
      }
    });

    // Pass 2: Khớp Tầng 2 & Tầng 3 cho các buổi còn lại
    candidates.forEach((cand, idx) => {
      if (matchedByIdx[idx]) return;
      const m2 = matchTier2(cand, activeTasks, claimedTaskIds) || matchTier3(cand, opts, claimedTaskIds);
      if (m2) {
        matchedByIdx[idx] = m2;
        if (m2.id) claimedTaskIds.add(m2.id);
      }
    });

    const items = candidates.map((cand, idx) => {
      const matched = matchedByIdx[idx];
      const diffKind = classifyDiffKind(cand, matched);
      const conflicts = findConflictsExcluding(cand.date, cand.startMin, cand.endMin, matched, {
        ...opts,
        tasks: tasksList
      });

      return {
        ...cand,
        diffKind,
        matchedTask: matched || null,
        matchedTaskId: matched ? matched.id : null,
        conflicts,
        selected: diffKind !== 'same'
      };
    });

    const counts = {
      total: items.length,
      newCount: items.filter((i) => i.diffKind === 'new').length,
      updateCount: items.filter((i) => i.diffKind === 'update').length,
      sameCount: items.filter((i) => i.diffKind === 'same').length,
      conflictCount: items.filter((i) => i.conflicts && i.conflicts.length > 0).length,
      selectedCount: items.filter((i) => i.selected).length
    };

    return { items, counts };
  }

  function buildMetaNote(meta) {
    if (!meta || typeof meta !== 'object') return '';
    const parts = [];
    if (meta.location) parts.push(`Hình thức: ${meta.location}`);
    if (meta.teacher) parts.push(`Giáo viên: ${meta.teacher}`);
    return parts.join(' · ');
  }

  function ensureTenschoolLink(lessonLinks, opts) {
    const list = Array.isArray(lessonLinks) ? lessonLinks.slice() : [];
    const hasLink = list.some((l) => l && typeof l.url === 'string' && l.url.toLowerCase().includes('tenschool.vn'));
    if (!hasLink) {
      list.push({
        id: safeUid(opts),
        title: 'Thời khóa biểu TENS',
        url: TENSCHOOL_SOURCE_URL
      });
    }
    return list;
  }

  function applySyncPlanToCalendar(planItems, opts = {}) {
    const list = Array.isArray(planItems) ? planItems : [];
    const selected = list.filter((it) => it && it.selected);
    if (!selected.length) {
      return { added: 0, updated: 0, earliestDate: null };
    }

    for (let i = 0; i < selected.length; i++) {
      const it = selected[i];
      if (!it.date || !/^\d{4}-\d{2}-\d{2}$/.test(String(it.date))) {
        throw new Error(`Ngày không hợp lệ ở mục "${it.title || i + 1}".`);
      }
      const s = Number(it.startMin);
      const e = Number(it.endMin);
      if (!Number.isFinite(s) || !Number.isFinite(e) || s < MIN_CAL_MIN || e > MAX_CAL_MIN || e <= s) {
        throw new Error(`Khung giờ không hợp lệ ở mục "${it.title || i + 1}" (04:30–24:00, giờ kết thúc > bắt đầu).`);
      }
    }

    const st = getGlobalState(opts.state);
    if (!st) {
      throw new Error('Không tìm thấy state ứng dụng để cập nhật lịch.');
    }
    if (!Array.isArray(st.tasks)) {
      st.tasks = [];
    }

    const nowIso = new Date().toISOString();
    let added = 0;
    let updated = 0;
    let earliestDate = null;

    selected.forEach((it) => {
      const cleanTitle = String(it.title || 'Buổi học TENS').normalize('NFC').trim() || 'Buổi học TENS';
      const startMin = Number(it.startMin);
      const endMin = Number(it.endMin);
      const subject = (it.subject === 'hsg' || it.subject === 'toan' || it.subject === 'ly' || it.subject === 'hoa' || it.subject === 'other')
        ? it.subject
        : 'toan';
      const type = it.type === 'test' || it.type === 'live' ? it.type : (it.tenschoolMeta?.type || 'session');
      const tenschoolKey = it.tenschoolKey || buildSessionSemanticKey(it.date, type, cleanTitle);
      const nextMeta = {
        ...(it.tenschoolMeta && typeof it.tenschoolMeta === 'object' ? it.tenschoolMeta : {}),
        source: 'tenschool',
        originalDate: it.tenschoolMeta?.originalDate || it.date,
        originalTime: it.tenschoolMeta?.originalTime || it.originalTime || '',
        originalTitle: it.tenschoolMeta?.originalTitle || cleanTitle,
        type,
        location: it.location !== undefined ? it.location : (it.tenschoolMeta?.location ?? null),
        teacher: it.teacher !== undefined ? it.teacher : (it.tenschoolMeta?.teacher ?? null),
        syncedAt: nowIso
      };

      if (!earliestDate || it.date < earliestDate) {
        earliestDate = it.date;
      }

      let target = null;
      if (it.matchedTaskId) {
        target = st.tasks.find((t) => t && t.id === it.matchedTaskId) || null;
      }
      if (!target && it.matchedTask && st.tasks.includes(it.matchedTask)) {
        target = it.matchedTask;
      }

      if (!target || it.diffKind === 'new') {
        st.tasks.push({
          id: safeUid(opts),
          title: cleanTitle,
          date: it.date,
          startMin,
          endMin,
          subject,
          status: 'todo',
          notes: typeof it.notes === 'string' ? it.notes : buildMetaNote(nextMeta),
          lessonLinks: ensureTenschoolLink([], opts),
          attachments: [],
          tenschoolKey,
          tenschoolMeta: nextMeta
        });
        added += 1;
      } else {
        // Cập nhật in-place: giữ nguyên id, status, notes, attachments, reminder, và các lessonLinks đã có
        target.title = cleanTitle;
        target.date = it.date;
        target.startMin = startMin;
        target.endMin = endMin;
        target.subject = subject;
        target.tenschoolKey = tenschoolKey;
        target.tenschoolMeta = nextMeta;
        target.lessonLinks = ensureTenschoolLink(target.lessonLinks, opts);
        updated += 1;
      }
    });

    safeSaveState(opts);

    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      window.dispatchEvent(new CustomEvent('studyos:reminders-updated', { detail: { source: 'tenschool' } }));
    }

    if (!opts.skipCalendarRefresh) {
      if (earliestDate && typeof jumpCalendarToDate === 'function') {
        jumpCalendarToDate(earliestDate);
      } else if (typeof renderCalendar === 'function') {
        renderCalendar();
      }
    }

    return { added, updated, earliestDate };
  }

  // ================= PHASE 3: MODAL UI & INTERACTIVE PREVIEW =================

  const MODAL_ID = 'modal-tenschool-timetable';

  let uiState = {
    timetableData: null,
    dataSource: 'github-json', // 'worker' | 'github-json' | 'local-cache'
    dataWarning: '',
    loadError: '',
    isLoading: false,
    activeTab: 'week', // 'week' | 'preview'
    selectedWeekIdx: 0,
    settingsOpen: false,
    secretVisible: false,
    connStatus: null, // { type: 'success'|'error'|'info', text: '' }
    previewPlan: {
      items: [],
      counts: { total: 0, newCount: 0, updateCount: 0, sameCount: 0, conflictCount: 0, selectedCount: 0 }
    }
  };

  function safeEscapeHtml(str) {
    if (typeof escapeHtml === 'function') return escapeHtml(str == null ? '' : String(str));
    if (root && typeof root.escapeHtml === 'function') return root.escapeHtml(str == null ? '' : String(str));
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeMinToTime(mins) {
    if (!Number.isFinite(mins)) return '';
    if (typeof minToTimeStr === 'function') return minToTimeStr(mins);
    if (root && typeof root.minToTimeStr === 'function') return root.minToTimeStr(mins);
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  function safeParseTimeInput(str) {
    if (typeof parseFlexibleTime === 'function') return parseFlexibleTime(str);
    if (root && typeof root.parseFlexibleTime === 'function') return root.parseFlexibleTime(str);
    const mins = parseTimeToMinutes(str);
    if (mins === null || mins < MIN_CAL_MIN || mins > MAX_CAL_MIN) return null;
    return mins;
  }

  function safeToast(msg) {
    if (typeof showToast === 'function') showToast(msg);
    else if (root && typeof root.showToast === 'function') root.showToast(msg);
  }

  function safeHardenVni(targetEl) {
    if (!targetEl) return;
    if (typeof hardenVietnameseTextInputs === 'function') {
      hardenVietnameseTextInputs(targetEl);
    } else if (root && typeof root.hardenVietnameseTextInputs === 'function') {
      root.hardenVietnameseTextInputs(targetEl);
    }
  }

  function safeNormalizeUrl(raw) {
    if (typeof normalizeUrl === 'function') return normalizeUrl(raw);
    if (root && typeof root.normalizeUrl === 'function') return root.normalizeUrl(raw);
    const s = String(raw || '').trim();
    if (!s) return TENSCHOOL_SOURCE_URL;
    return /^https?:\/\//i.test(s) ? s : `https://${s}`;
  }

  function getSubjectsOptionsMap() {
    if (typeof SUBJECTS !== 'undefined' && SUBJECTS) return SUBJECTS;
    if (root && root.SUBJECTS) return root.SUBJECTS;
    return {
      toan: { name: 'Toán TN' },
      hsg: { name: 'HSG Toán' },
      ly: { name: 'Vật lí' },
      hoa: { name: 'Hóa học' },
      other: { name: 'Khác' }
    };
  }

  function formatDateShortVN(iso) {
    if (!iso || typeof iso !== 'string') return '';
    const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return iso;
    return `${m[3]}/${m[2]}`;
  }

  function formatDateFullVN(iso) {
    if (!iso || typeof iso !== 'string') return '';
    const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return iso;
    return `${m[3]}/${m[2]}/${m[1]}`;
  }

  function formatLastCheckedVN(iso) {
    if (!iso) return 'Vừa kiểm tra';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    try {
      return new Intl.DateTimeFormat('vi-VN', {
        timeZone: 'Asia/Ho_Chi_Minh',
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit'
      }).format(d);
    } catch (_) {
      return d.toLocaleString('vi-VN');
    }
  }

  function getSessionTypeLabel(type) {
    if (type === 'test') return 'TEST';
    if (type === 'live') return 'LIVE';
    return 'BUỔI';
  }

  function formatConflictListSummary(conflicts) {
    if (!Array.isArray(conflicts) || !conflicts.length) return '';
    return conflicts
      .slice(0, 3)
      .map((c) => {
        const src = c.source === 'school' ? 'Trường' : (c.source === 'fixed' ? 'TKB' : 'Lịch');
        return `${src}: ${c.label || 'Bận'} (${safeMinToTime(c.startMin)}–${safeMinToTime(c.endMin)})`;
      })
      .join(' · ') + (conflicts.length > 3 ? ` (+${conflicts.length - 3})` : '');
  }

  function getActiveWeekObj() {
    const weeks = uiState.timetableData?.weeks;
    if (!Array.isArray(weeks) || !weeks.length) return null;
    const idx = Math.max(0, Math.min(weeks.length - 1, uiState.selectedWeekIdx));
    uiState.selectedWeekIdx = idx;
    return weeks[idx] || weeks[0] || null;
  }

  function pickDefaultWeekIndex(data) {
    const weeks = Array.isArray(data?.weeks) ? data.weeks : [];
    if (!weeks.length) return 0;
    const { todayIso } = getHoChiMinhNowParts();
    const matchIdx = weeks.findIndex((w) =>
      Array.isArray(w?.days) && w.days.some((d) => d && d.date === todayIso)
    );
    return matchIdx >= 0 ? matchIdx : 0;
  }

  function recomputePlanCounts(items) {
    const list = Array.isArray(items) ? items : [];
    return {
      total: list.length,
      newCount: list.filter((i) => i.diffKind === 'new').length,
      updateCount: list.filter((i) => i.diffKind === 'update').length,
      sameCount: list.filter((i) => i.diffKind === 'same').length,
      conflictCount: list.filter((i) => i.conflicts && i.conflicts.length > 0).length,
      selectedCount: list.filter((i) => i.selected).length
    };
  }

  function buildOrRefreshPreviewPlan(preserveManualEdits) {
    const week = getActiveWeekObj();
    if (!week) {
      uiState.previewPlan = { items: [], counts: recomputePlanCounts([]) };
      return uiState.previewPlan;
    }

    const cfg = getTenschoolConfig();
    const fresh = buildCalendarSyncPlan(week, cfg);
    const oldItems = preserveManualEdits && Array.isArray(uiState.previewPlan?.items)
      ? uiState.previewPlan.items
      : [];

    if (preserveManualEdits && oldItems.length) {
      const oldByKey = new Map();
      oldItems.forEach((it) => {
        if (it && it.tenschoolKey && !oldByKey.has(it.tenschoolKey)) {
          oldByKey.set(it.tenschoolKey, it);
        }
      });

      fresh.items.forEach((nextItem, idx) => {
        const prev = oldByKey.get(nextItem.tenschoolKey) || oldItems[idx];
        if (!prev) return;
        const hadManualEdit = Boolean(
          prev._editedTitle || prev._editedDate || prev._editedStart ||
          prev._editedEnd || prev._editedSubject || prev._editedSelected
        );
        if (!hadManualEdit) return;

        if (prev._editedTitle) {
          nextItem.title = prev.title;
          nextItem._editedTitle = true;
        }
        if (prev._editedDate) {
          nextItem.date = prev.date;
          nextItem._editedDate = true;
        }
        if (prev._editedStart) {
          nextItem.startMin = prev.startMin;
          nextItem._editedStart = true;
        }
        if (prev._editedEnd) {
          nextItem.endMin = prev.endMin;
          nextItem._editedEnd = true;
        } else if (prev._editedStart && Number.isFinite(nextItem.startMin)) {
          const kind = nextItem.type === 'test' || nextItem.type === 'live' ? nextItem.type : 'session';
          const dur = cfg.durations[kind] ?? cfg.durations.session ?? 90;
          nextItem.endMin = Math.min(MAX_CAL_MIN, nextItem.startMin + dur);
        }
        if (prev._editedSubject) {
          nextItem.subject = prev.subject;
          nextItem._editedSubject = true;
        }

        nextItem.diffKind = classifyDiffKind(nextItem, nextItem.matchedTask);
        nextItem.conflicts = (nextItem.date && Number.isFinite(nextItem.startMin) && Number.isFinite(nextItem.endMin) && nextItem.endMin > nextItem.startMin)
          ? findConflictsExcluding(nextItem.date, nextItem.startMin, nextItem.endMin, nextItem.matchedTaskId || nextItem.matchedTask)
          : [];

        if (prev._editedSelected) {
          nextItem.selected = prev.selected;
          nextItem._editedSelected = true;
        } else {
          nextItem.selected = nextItem.diffKind !== 'same';
        }
      });
    }

    fresh.counts = recomputePlanCounts(fresh.items);
    uiState.previewPlan = fresh;
    return fresh;
  }

  let embeddedMode = false;

  function buildTenschoolInnerHtml() {
    return `
      <div class="ts-embedded-meta">
        <div class="ts-embedded-meta-left">
          <span class="ts-course-pill">TENS Toán 2K9</span>
          <span>Nguồn:</span>
          <a id="ts-source-link" class="ts-source-link" href="${TENSCHOOL_SOURCE_URL}" target="_blank" rel="noopener noreferrer">${TENSCHOOL_SOURCE_URL}</a>
        </div>
      </div>

      <div class="ts-toolbar">
        <div class="ts-toolbar-left">
          <span class="ts-source-badge is-github" id="ts-source-badge">GitHub Actions JSON</span>
          <span class="ts-last-checked" id="ts-last-checked">Chưa tải</span>
        </div>
        <div class="ts-toolbar-right">
          <div class="ts-week-nav" id="ts-week-nav">
            <button type="button" class="btn-icon" id="ts-btn-prev-week" title="Tuần trước">‹</button>
            <span class="ts-week-nav-label" id="ts-week-nav-label">—</span>
            <button type="button" class="btn-icon" id="ts-btn-next-week" title="Tuần sau">›</button>
          </div>
          <button type="button" class="btn-ghost btn-sm" id="ts-btn-refresh" title="Tải lại TKB mới nhất">↻ Làm mới</button>
          <button type="button" class="btn-ghost btn-sm ts-settings-toggle" id="ts-btn-toggle-settings">⚙ Cài đặt</button>
        </div>
      </div>

      <div class="ts-tabs-bar">
        <div class="ts-tabs" role="tablist">
          <button type="button" class="ts-tab-btn active" id="ts-tab-week" data-ts-tab="week" role="tab" aria-selected="true">
            <span>📅 Xem TKB Tuần</span>
          </button>
          <button type="button" class="ts-tab-btn" id="ts-tab-preview" data-ts-tab="preview" role="tab" aria-selected="false">
            <span>⇄ Xem trước &amp; Đổ vào Lịch</span>
            <span class="ts-tab-badge is-zero" id="ts-tab-preview-badge">0</span>
          </button>
        </div>
      </div>

      <div class="ts-modal-body" id="ts-modal-body">
        <div class="ts-warning-banner hidden" id="ts-warning-banner"></div>

        <section class="ts-settings-panel hidden" id="ts-settings-panel">
          <div class="ts-settings-head">
            <span class="ts-settings-title">⚙ Cài đặt đồng bộ &amp; Thời lượng mặc định</span>
          </div>
          <div class="ts-settings-grid-top">
            <div class="ts-field">
              <label for="ts-cfg-subject">Môn mặc định khi đổ lịch</label>
              <select id="ts-cfg-subject">
                <option value="toan">Toán TN (Toán THPT)</option>
                <option value="hsg">HSG Toán</option>
              </select>
            </div>
            <div class="ts-field">
              <label for="ts-cfg-dur-test">Thời lượng TEST</label>
              <div class="ts-dur-input-wrap">
                <input type="number" id="ts-cfg-dur-test" min="15" max="360" step="5" value="90" />
                <span class="ts-dur-unit">phút</span>
              </div>
            </div>
            <div class="ts-field">
              <label for="ts-cfg-dur-live">Thời lượng LIVE</label>
              <div class="ts-dur-input-wrap">
                <input type="number" id="ts-cfg-dur-live" min="15" max="360" step="5" value="120" />
                <span class="ts-dur-unit">phút</span>
              </div>
            </div>
            <div class="ts-field">
              <label for="ts-cfg-dur-session">Thời lượng Thường</label>
              <div class="ts-dur-input-wrap">
                <input type="number" id="ts-cfg-dur-session" min="15" max="360" step="5" value="90" />
                <span class="ts-dur-unit">phút</span>
              </div>
            </div>
          </div>

          <div class="ts-settings-grid-api">
            <div class="ts-field">
              <label for="ts-cfg-api-url">URL API Worker (tùy chọn để Làm mới tức thì)</label>
              <div class="ts-url-row">
                <input type="url" id="ts-cfg-api-url" placeholder="https://tenschool-api.&lt;subdomain&gt;.workers.dev" />
              </div>
              <div class="ts-url-actions">
                <button type="button" class="btn-ghost btn-sm" id="ts-btn-test-conn">Kiểm tra kết nối</button>
                <button type="button" class="btn-ghost btn-sm" id="ts-btn-clear-url">Xóa URL (dùng GitHub Actions)</button>
              </div>
            </div>
            <div class="ts-field">
              <label for="ts-cfg-secret">Refresh Secret (nếu Worker yêu cầu)</label>
              <div class="ts-secret-row">
                <input type="password" id="ts-cfg-secret" autocomplete="new-password" placeholder="Nhập Bearer Secret..." />
                <button type="button" class="btn-ghost btn-sm" id="ts-btn-toggle-secret" title="Ẩn/hiện Refresh Secret">👁</button>
              </div>
              <div class="ts-secret-hint">🔒 Chỉ lưu cục bộ trên máy này, không đồng bộ đám mây hay xuất .json.</div>
            </div>
          </div>

          <div class="ts-conn-status hidden" id="ts-conn-status"></div>
        </section>

        <div class="ts-state-box hidden" id="ts-loading-box">Đang tải thời khóa biểu Toán TENS...</div>
        <div class="ts-state-box is-error hidden" id="ts-error-box"></div>

        <div id="ts-pane-week" class="ts-pane"></div>
        <div id="ts-pane-preview" class="ts-pane hidden"></div>
      </div>

      <div class="ts-modal-footer" id="ts-modal-footer">
        <div class="ts-footer-hint" id="ts-footer-hint">Sẵn sàng</div>
        <div class="ts-footer-actions" id="ts-footer-actions">
          <button type="button" class="btn-ghost" data-close-modal="${MODAL_ID}">Đóng</button>
        </div>
      </div>
    `;
  }

  function mountEmbeddedUI(container) {
    if (typeof document === 'undefined' || !container) return null;
    const existing = container.querySelector('.ts-embedded-root');
    if (existing) {
      embeddedMode = true;
      return existing;
    }

    // Nếu trước đó có modal standalone rỗng thì gỡ bỏ để không trùng id DOM
    const standalone = document.getElementById(MODAL_ID);
    if (standalone) standalone.remove();

    const rootEl = document.createElement('div');
    rootEl.className = 'ts-embedded-root';
    rootEl.innerHTML = buildTenschoolInnerHtml();
    container.innerHTML = '';
    container.appendChild(rootEl);

    embeddedMode = true;
    safeHardenVni(rootEl);
    bindModalEvents(rootEl);
    return rootEl;
  }

  function activateEmbedded(options = {}) {
    syncSettingsInputsFromStorage();
    if (options && (options.tab === 'preview' || options.tab === 'week')) {
      uiState.activeTab = options.tab;
    } else {
      uiState.activeTab = 'week';
    }

    if (!uiState.timetableData || options?.forceRefresh) {
      loadTimetableIntoModal({ forceRefresh: Boolean(options?.forceRefresh), resetWeek: !uiState.timetableData });
    } else {
      buildOrRefreshPreviewPlan(false);
      renderModalContent();
    }
  }

  function injectModal() {
    if (typeof document === 'undefined') return null;
    const embedHost = document.getElementById('sched-hub-pane-tenschool');
    if (embedHost) {
      return mountEmbeddedUI(embedHost);
    }
    const existing = document.getElementById(MODAL_ID);
    if (existing) return existing;

    const backdrop = document.createElement('div');
    backdrop.id = MODAL_ID;
    backdrop.className = 'modal-backdrop hidden';
    backdrop.innerHTML = `
      <div class="modal-box ts-modal-box" role="dialog" aria-modal="true" aria-labelledby="ts-modal-title">
        <div class="ts-header">
          <div class="ts-header-main">
            <div class="ts-header-title-row">
              <h2 id="ts-modal-title">📅 Thời khóa biểu Toán TENS 2K9</h2>
            </div>
          </div>
          <button type="button" class="btn-icon" id="ts-btn-close" data-close-modal="${MODAL_ID}" title="Đóng">✕</button>
        </div>
        ${buildTenschoolInnerHtml()}
      </div>
    `;

    document.body.appendChild(backdrop);
    embeddedMode = false;
    safeHardenVni(backdrop);
    bindModalEvents(backdrop);
    return backdrop;
  }

  function syncSettingsInputsFromStorage() {
    const cfg = getTenschoolConfig();
    const secret = getTenschoolSecret();

    const subEl = document.getElementById('ts-cfg-subject');
    const testEl = document.getElementById('ts-cfg-dur-test');
    const liveEl = document.getElementById('ts-cfg-dur-live');
    const sessEl = document.getElementById('ts-cfg-dur-session');
    const urlEl = document.getElementById('ts-cfg-api-url');
    const secEl = document.getElementById('ts-cfg-secret');

    if (subEl) subEl.value = cfg.defaultSubject;
    if (testEl) testEl.value = String(cfg.durations.test);
    if (liveEl) liveEl.value = String(cfg.durations.live);
    if (sessEl) sessEl.value = String(cfg.durations.session);
    if (urlEl) urlEl.value = cfg.apiBaseUrl || '';
    if (secEl) secEl.value = secret || '';
  }

  function renderSettingsPanelState() {
    const panel = document.getElementById('ts-settings-panel');
    const toggleBtn = document.getElementById('ts-btn-toggle-settings');
    if (panel) panel.classList.toggle('hidden', !uiState.settingsOpen);
    if (toggleBtn) toggleBtn.classList.toggle('active', uiState.settingsOpen);

    const secEl = document.getElementById('ts-cfg-secret');
    const secBtn = document.getElementById('ts-btn-toggle-secret');
    if (secEl) secEl.type = uiState.secretVisible ? 'text' : 'password';
    if (secBtn) secBtn.textContent = uiState.secretVisible ? '🙈' : '👁';

    const statusEl = document.getElementById('ts-conn-status');
    if (statusEl) {
      if (uiState.connStatus && uiState.connStatus.text) {
        statusEl.textContent = uiState.connStatus.text;
        statusEl.className = `ts-conn-status is-${uiState.connStatus.type || 'info'}`;
      } else {
        statusEl.className = 'ts-conn-status hidden';
        statusEl.textContent = '';
      }
    }
  }

  function renderToolbarAndTabs() {
    const badge = document.getElementById('ts-source-badge');
    if (badge) {
      if (uiState.dataSource === 'worker') {
        badge.textContent = '⚡ Cloudflare Worker / API';
        badge.className = 'ts-source-badge is-worker';
      } else if (uiState.dataSource === 'local-cache') {
        badge.textContent = '💾 Cache cục bộ';
        badge.className = 'ts-source-badge is-cache';
      } else {
        badge.textContent = '🐙 GitHub Actions JSON';
        badge.className = 'ts-source-badge is-github';
      }
    }

    const lastEl = document.getElementById('ts-last-checked');
    if (lastEl) {
      lastEl.textContent = uiState.timetableData?.lastChecked
        ? `Cập nhật: ${formatLastCheckedVN(uiState.timetableData.lastChecked)}`
        : (uiState.isLoading ? 'Đang kiểm tra...' : 'Sẵn sàng');
    }

    const sourceLink = document.getElementById('ts-source-link');
    if (sourceLink && uiState.timetableData?.sourceUrl) {
      const safeHref = safeNormalizeUrl(uiState.timetableData.sourceUrl);
      sourceLink.href = safeHref;
      sourceLink.textContent = uiState.timetableData.sourceUrl;
    }

    const weeks = Array.isArray(uiState.timetableData?.weeks) ? uiState.timetableData.weeks : [];
    const activeWeek = getActiveWeekObj();
    const weekLabelEl = document.getElementById('ts-week-nav-label');
    const prevBtn = document.getElementById('ts-btn-prev-week');
    const nextBtn = document.getElementById('ts-btn-next-week');

    if (weekLabelEl) {
      weekLabelEl.textContent = activeWeek ? (activeWeek.label || activeWeek.range || 'Tuần hiện tại') : 'Chưa có tuần';
    }
    if (prevBtn) prevBtn.disabled = weeks.length <= 1 || uiState.selectedWeekIdx <= 0;
    if (nextBtn) nextBtn.disabled = weeks.length <= 1 || uiState.selectedWeekIdx >= weeks.length - 1;

    const refreshBtn = document.getElementById('ts-btn-refresh');
    if (refreshBtn) {
      refreshBtn.disabled = uiState.isLoading;
      refreshBtn.textContent = uiState.isLoading ? '↻ Đang tải...' : '↻ Làm mới';
    }

    const warnEl = document.getElementById('ts-warning-banner');
    if (warnEl) {
      if (uiState.dataWarning) {
        warnEl.textContent = `⚠ ${uiState.dataWarning}`;
        warnEl.classList.remove('hidden');
      } else {
        warnEl.classList.add('hidden');
        warnEl.textContent = '';
      }
    }

    const tabWeekBtn = document.getElementById('ts-tab-week');
    const tabPrevBtn = document.getElementById('ts-tab-preview');
    if (tabWeekBtn) {
      const active = uiState.activeTab === 'week';
      tabWeekBtn.classList.toggle('active', active);
      tabWeekBtn.setAttribute('aria-selected', String(active));
    }
    if (tabPrevBtn) {
      const active = uiState.activeTab === 'preview';
      tabPrevBtn.classList.toggle('active', active);
      tabPrevBtn.setAttribute('aria-selected', String(active));
    }

    const counts = uiState.previewPlan?.counts || {};
    const pendingDiff = (counts.newCount || 0) + (counts.updateCount || 0);
    const tabBadge = document.getElementById('ts-tab-preview-badge');
    if (tabBadge) {
      tabBadge.textContent = String(pendingDiff);
      tabBadge.classList.toggle('is-zero', pendingDiff === 0);
    }
  }

  function buildNextSessionBannerHtml() {
    const data = uiState.timetableData;
    const { todayIso, next } = data ? computeTodayAndNext(data) : { todayIso: '', next: null };

    if (!next) {
      return `
        <div class="ts-next-banner is-empty">
          <div class="ts-next-main">
            <div class="ts-next-kicker">⏳ Buổi học tiếp theo</div>
            <div class="ts-next-title">Hiện không còn buổi học sắp tới trong dữ liệu tuần này.</div>
            <div class="ts-next-meta">Bạn có thể bấm <strong>↻ Làm mới</strong> để kiểm tra tuần mới hoặc xem lại các buổi bên dưới.</div>
          </div>
        </div>
      `;
    }

    const isToday = next.date === todayIso;
    const typeLabel = getSessionTypeLabel(next.type);
    const metaParts = [];
    if (next.location) metaParts.push(`📍 ${safeEscapeHtml(next.location)}`);
    if (next.teacher) metaParts.push(`👨‍🏫 ${safeEscapeHtml(next.teacher)}`);

    return `
      <div class="ts-next-banner">
        <div class="ts-next-main">
          <div class="ts-next-kicker">
            <span>🔥 Buổi tiếp theo</span>
            <span class="ts-type-pill ${safeEscapeHtml(next.type)}">${typeLabel}</span>
            ${isToday ? '<span class="ts-today-pill">Hôm nay</span>' : ''}
          </div>
          <div class="ts-next-title">${safeEscapeHtml(next.title)}</div>
          <div class="ts-next-meta">
            <span>🗓 ${safeEscapeHtml(next.day)} (${safeEscapeHtml(formatDateFullVN(next.date))})</span>
            <span>⏰ ${safeEscapeHtml(next.time)}</span>
            ${metaParts.join(' · ')}
          </div>
        </div>
      </div>
    `;
  }

  function findPlanItemForSession(dayDate, session, cursor) {
    const items = Array.isArray(uiState.previewPlan?.items) ? uiState.previewPlan.items : [];
    const type = session?.type === 'test' || session?.type === 'live' ? session.type : 'session';
    const key = buildSessionSemanticKey(dayDate, type, session?.title);

    for (let i = cursor.idx; i < items.length; i++) {
      if (items[i] && items[i].tenschoolKey === key) {
        cursor.idx = i + 1;
        return items[i];
      }
    }
    return items.find((it) => it && it.tenschoolKey === key) || null;
  }

  function renderWeekPane() {
    const pane = document.getElementById('ts-pane-week');
    if (!pane) return;

    const week = getActiveWeekObj();
    if (!week || !Array.isArray(week.days)) {
      pane.innerHTML = '<div class="ts-state-box">Chưa có dữ liệu thời khóa biểu cho tuần này.</div>';
      return;
    }

    const cfg = getTenschoolConfig();
    const { todayIso } = getHoChiMinhNowParts();
    const cursor = { idx: 0 };

    const daysHtml = week.days.map((day) => {
      const isToday = day.date === todayIso;
      const isRest = Boolean(day.isRest) || !Array.isArray(day.sessions) || !day.sessions.length;
      const cardClasses = ['ts-day-card'];
      if (isToday) cardClasses.push('is-today');
      if (isRest) cardClasses.push('is-rest');

      let sessionsHtml = '';
      if (isRest) {
        sessionsHtml = '<div class="ts-rest-empty">Không có lịch học (Nghỉ)</div>';
      } else {
        sessionsHtml = day.sessions.map((s) => {
          const type = s?.type === 'test' || s?.type === 'live' ? s.type : 'session';
          const win = computeSessionWindow(s?.time, type, cfg);
          const timeText = s?.time ? safeEscapeHtml(s.time) : '--:--';
          const endText = win ? `–${safeEscapeHtml(safeMinToTime(win.endMin))}` : '';
          const planItem = findPlanItemForSession(day.date, s, cursor);
          const diffKind = planItem?.diffKind || 'new';

          let syncPill = '<span class="ts-sync-pill is-new">○ Chưa thêm</span>';
          if (diffKind === 'same') {
            syncPill = '<span class="ts-sync-pill is-same">✓ Đã có</span>';
          } else if (diffKind === 'update') {
            syncPill = '<span class="ts-sync-pill is-update">↻ Đổi lịch</span>';
          }

          const metaBits = [];
          if (s?.location) metaBits.push(safeEscapeHtml(s.location));
          if (s?.teacher) metaBits.push(safeEscapeHtml(s.teacher));

          return `
            <div class="ts-session-item type-${safeEscapeHtml(type)}">
              <div class="ts-session-top">
                <span class="ts-session-time">${timeText} <small>${endText}</small></span>
                <span class="ts-type-pill ${safeEscapeHtml(type)}">${getSessionTypeLabel(type)}</span>
              </div>
              <div class="ts-session-title">${safeEscapeHtml(s?.title || 'Buổi học TENS')}</div>
              <div class="ts-session-foot">
                <span class="ts-session-meta">${metaBits.join(' · ') || 'Toán TENS 2K9'}</span>
                ${syncPill}
              </div>
            </div>
          `;
        }).join('');
      }

      return `
        <div class="${cardClasses.join(' ')}">
          <div class="ts-day-head">
            <div>
              <span class="ts-day-name">${safeEscapeHtml(day.day || '')}</span>
              <span class="ts-day-date">${safeEscapeHtml(formatDateShortVN(day.date || ''))}</span>
            </div>
            ${isToday ? '<span class="ts-today-pill">Hôm nay</span>' : ''}
          </div>
          <div class="ts-day-sessions">${sessionsHtml}</div>
        </div>
      `;
    }).join('');

    const subtitleHtml = week.subtitle
      ? `<div class="ts-week-subtitle">${safeEscapeHtml(week.subtitle)}</div>`
      : `<div class="ts-week-subtitle">${safeEscapeHtml(week.label || week.range || '')}</div>`;

    pane.innerHTML = `
      ${buildNextSessionBannerHtml()}
      <div class="ts-week-top-bar">
        <div>
          ${subtitleHtml}
          <div class="ts-legend-row" style="margin-top:5px;">
            <span class="ts-sync-pill is-same">✓ Đã có</span>
            <span class="ts-sync-pill is-update">↻ Đổi lịch</span>
            <span class="ts-sync-pill is-new">○ Chưa thêm</span>
          </div>
        </div>
        <button type="button" class="btn-primary btn-sm" id="ts-btn-go-preview">⇄ Xem trước &amp; Đổ tuần này vào Lịch</button>
      </div>
      <div class="ts-week-grid">${daysHtml}</div>
    `;
  }

  function buildPreviewBadgesHtml(item) {
    const badges = [];
    if (item.diffKind === 'new') {
      badges.push('<span class="ts-diff-badge is-new">✨ Mới</span>');
    } else if (item.diffKind === 'update') {
      badges.push('<span class="ts-diff-badge is-update">↻ Cập nhật</span>');
    } else {
      badges.push('<span class="ts-diff-badge is-same">✓ Đã khớp</span>');
    }

    if (item.diffKind === 'update' && item.matchedTask) {
      if (item.matchedTask.status === 'done') {
        badges.push('<span class="ts-preserve-pill">🔒 Giữ trạng thái Done</span>');
      }
      if (typeof item.matchedTask.notes === 'string' && item.matchedTask.notes.trim()) {
        badges.push('<span class="ts-preserve-pill">📝 Giữ ghi chú cá nhân</span>');
      }
    }

    const invalidTime = !Number.isFinite(item.startMin) || !Number.isFinite(item.endMin) ||
      item.startMin < MIN_CAL_MIN || item.endMin > MAX_CAL_MIN || item.endMin <= item.startMin;
    if (invalidTime) {
      badges.push('<span class="conflict-pill">⚠ Giờ không hợp lệ (04:30–24:00, kết thúc &gt; bắt đầu)</span>');
    }

    if (Array.isArray(item.conflicts) && item.conflicts.length > 0) {
      badges.push(`<span class="conflict-pill">⚠ Trùng giờ: ${safeEscapeHtml(formatConflictListSummary(item.conflicts))}</span>`);
    }

    return badges.join('');
  }

  function updatePreviewSummaryAndFooter() {
    const items = Array.isArray(uiState.previewPlan?.items) ? uiState.previewPlan.items : [];
    const counts = recomputePlanCounts(items);
    uiState.previewPlan.counts = counts;

    const sumWrap = document.getElementById('ts-preview-summary');
    if (sumWrap) {
      sumWrap.innerHTML = `
        <span class="ts-summary-pill is-new">✨ ${counts.newCount} mới</span>
        <span class="ts-summary-pill is-update">↻ ${counts.updateCount} cập nhật</span>
        <span class="ts-summary-pill is-same">✓ ${counts.sameCount} đã khớp</span>
        ${counts.conflictCount > 0 ? `<span class="ts-summary-pill is-conflict">⚠ ${counts.conflictCount} trùng giờ</span>` : ''}
      `;
    }

    const pendingDiff = counts.newCount + counts.updateCount;
    const tabBadge = document.getElementById('ts-tab-preview-badge');
    if (tabBadge) {
      tabBadge.textContent = String(pendingDiff);
      tabBadge.classList.toggle('is-zero', pendingDiff === 0);
    }

    renderModalFooter();
  }

  function renderPreviewPane() {
    const pane = document.getElementById('ts-pane-preview');
    if (!pane) return;

    const items = Array.isArray(uiState.previewPlan?.items) ? uiState.previewPlan.items : [];
    if (!items.length) {
      pane.innerHTML = '<div class="ts-state-box">Tuần này không có buổi học nào để đổ vào Lịch.</div>';
      return;
    }

    const subjectsMap = getSubjectsOptionsMap();
    const subjectKeys = ['toan', 'hsg', 'ly', 'hoa', 'other'];

    const rowsHtml = items.map((item, idx) => {
      const subjectOptions = subjectKeys.map((key) => {
        const label = subjectsMap[key]?.name || key;
        return `<option value="${safeEscapeHtml(key)}" ${item.subject === key ? 'selected' : ''}>${safeEscapeHtml(label)}</option>`;
      }).join('');

      const rowClasses = ['ts-preview-row', `is-diff-${item.diffKind}`];
      if (!item.selected) rowClasses.push('is-unchecked');
      if (item.conflicts && item.conflicts.length > 0) rowClasses.push('has-conflict');

      const type = item.type === 'test' || item.type === 'live' ? item.type : 'session';

      return `
        <div class="${rowClasses.join(' ')}" data-ts-idx="${idx}">
          <div class="ts-preview-row-top">
            <label class="ts-prev-check-wrap" title="Chọn buổi này để áp dụng">
              <input type="checkbox" class="ts-prev-check" data-ts-idx="${idx}" ${item.selected ? 'checked' : ''} />
            </label>
            <span class="ts-type-pill ${safeEscapeHtml(type)}">${getSessionTypeLabel(type)}</span>
            <input type="text" class="ts-prev-title" data-ts-idx="${idx}" value="${safeEscapeHtml(item.title)}" placeholder="Tên buổi học..." />
          </div>
          <div class="ts-preview-row-fields">
            <input type="date" class="ts-prev-date" data-ts-idx="${idx}" value="${safeEscapeHtml(item.date || '')}" />
            <div class="ts-prev-time-pair">
              <input type="text" class="ts-prev-time ts-prev-start" data-ts-idx="${idx}" value="${safeEscapeHtml(safeMinToTime(item.startMin))}" maxlength="5" placeholder="21:30" />
              <span class="ts-prev-time-sep">–</span>
              <input type="text" class="ts-prev-time ts-prev-end" data-ts-idx="${idx}" value="${safeEscapeHtml(safeMinToTime(item.endMin))}" maxlength="5" placeholder="23:30" />
            </div>
            <select class="ts-prev-subject" data-ts-idx="${idx}">${subjectOptions}</select>
          </div>
          <div class="ts-preview-badges" data-ts-badges-idx="${idx}">
            ${buildPreviewBadgesHtml(item)}
          </div>
        </div>
      `;
    }).join('');

    pane.innerHTML = `
      <div class="ts-preview-toolbar">
        <div class="ts-preview-summary" id="ts-preview-summary"></div>
        <div class="ts-quick-select">
          <button type="button" class="btn-ghost btn-sm" id="ts-btn-select-diff">Mới &amp; cập nhật</button>
          <button type="button" class="btn-ghost btn-sm" id="ts-btn-select-all">Tất cả</button>
          <button type="button" class="btn-ghost btn-sm" id="ts-btn-select-none">Bỏ chọn</button>
        </div>
      </div>
      <div class="ts-preview-list" id="ts-preview-list">${rowsHtml}</div>
    `;

    safeHardenVni(pane);
    updatePreviewSummaryAndFooter();
  }

  function refreshPreviewRowInPlace(idx) {
    const items = Array.isArray(uiState.previewPlan?.items) ? uiState.previewPlan.items : [];
    const item = items[idx];
    if (!item) return;

    const validTimes = item.date &&
      Number.isFinite(item.startMin) && Number.isFinite(item.endMin) &&
      item.startMin >= MIN_CAL_MIN && item.endMin <= MAX_CAL_MIN &&
      item.endMin > item.startMin;

    item.diffKind = classifyDiffKind(item, item.matchedTask);
    item.conflicts = validTimes
      ? findConflictsExcluding(item.date, item.startMin, item.endMin, item.matchedTaskId || item.matchedTask)
      : [];

    const rowEl = document.querySelector(`#ts-preview-list .ts-preview-row[data-ts-idx="${idx}"]`);
    if (rowEl) {
      rowEl.classList.toggle('is-unchecked', !item.selected);
      rowEl.classList.toggle('has-conflict', item.conflicts.length > 0);
      rowEl.classList.toggle('is-diff-new', item.diffKind === 'new');
      rowEl.classList.toggle('is-diff-update', item.diffKind === 'update');
      rowEl.classList.toggle('is-diff-same', item.diffKind === 'same');

      const badgesEl = rowEl.querySelector(`[data-ts-badges-idx="${idx}"]`);
      if (badgesEl) {
        badgesEl.innerHTML = buildPreviewBadgesHtml(item);
      }
    }

    updatePreviewSummaryAndFooter();
  }

  function renderModalFooter() {
    const hintEl = document.getElementById('ts-footer-hint');
    const actionsEl = document.getElementById('ts-footer-actions');
    if (!hintEl || !actionsEl) return;

    const counts = uiState.previewPlan?.counts || { total: 0, newCount: 0, updateCount: 0, sameCount: 0, conflictCount: 0, selectedCount: 0 };

    if (uiState.isLoading || uiState.loadError || !uiState.timetableData) {
      hintEl.textContent = uiState.isLoading ? 'Đang tải dữ liệu TENS...' : 'Sẵn sàng';
      actionsEl.innerHTML = `<button type="button" class="btn-ghost" data-close-modal="${MODAL_ID}">Đóng</button>`;
      return;
    }

    if (uiState.activeTab === 'week') {
      hintEl.textContent = `${counts.total} buổi trong tuần · ${counts.newCount} mới, ${counts.updateCount} đổi lịch, ${counts.sameCount} đã có`;
      actionsEl.innerHTML = `
        <button type="button" class="btn-ghost" data-close-modal="${MODAL_ID}">Đóng</button>
        <button type="button" class="btn-primary" id="ts-footer-go-preview">⇄ Xem trước &amp; Đổ tuần này vào Lịch</button>
      `;
    } else {
      const sel = counts.selectedCount || 0;
      const conflictNote = counts.conflictCount > 0 ? ` · ${counts.conflictCount} trùng giờ` : '';
      hintEl.textContent = `Đã chọn ${sel}/${counts.total} buổi${conflictNote}`;
      actionsEl.innerHTML = `
        <button type="button" class="btn-ghost" id="ts-footer-back-week">← Xem TKB</button>
        <button type="button" class="btn-ghost" data-close-modal="${MODAL_ID}">Đóng</button>
        <button type="button" class="btn-primary" id="ts-btn-apply-calendar" ${sel === 0 ? 'disabled' : ''}>✓ Áp dụng ${sel} buổi vào Lịch tuần</button>
      `;
    }
  }

  function renderModalContent() {
    renderToolbarAndTabs();
    renderSettingsPanelState();

    const loadingEl = document.getElementById('ts-loading-box');
    const errorEl = document.getElementById('ts-error-box');
    const weekPane = document.getElementById('ts-pane-week');
    const previewPane = document.getElementById('ts-pane-preview');

    if (uiState.isLoading && !uiState.timetableData) {
      loadingEl?.classList.remove('hidden');
      errorEl?.classList.add('hidden');
      weekPane?.classList.add('hidden');
      previewPane?.classList.add('hidden');
      renderModalFooter();
      return;
    }

    loadingEl?.classList.add('hidden');

    if (uiState.loadError && !uiState.timetableData) {
      if (errorEl) {
        errorEl.innerHTML = `
          <div>✕ ${safeEscapeHtml(uiState.loadError)}</div>
          <button type="button" class="btn-ghost btn-sm" id="ts-btn-retry-load">↻ Thử tải lại</button>
        `;
        errorEl.classList.remove('hidden');
      }
      weekPane?.classList.add('hidden');
      previewPane?.classList.add('hidden');
      renderModalFooter();
      return;
    }

    errorEl?.classList.add('hidden');

    if (uiState.activeTab === 'week') {
      weekPane?.classList.remove('hidden');
      previewPane?.classList.add('hidden');
      renderWeekPane();
    } else {
      weekPane?.classList.add('hidden');
      previewPane?.classList.remove('hidden');
      renderPreviewPane();
    }

    renderModalFooter();
  }

  async function loadTimetableIntoModal(options = {}) {
    uiState.isLoading = true;
    uiState.loadError = '';
    renderModalContent();

    try {
      const res = await fetchTimetable({ forceRefresh: Boolean(options.forceRefresh) });
      uiState.timetableData = res.data;
      uiState.dataSource = res.source;
      uiState.dataWarning = res.warning || '';
      if (options.pickDefaultWeek !== false && (!uiState.timetableData?.weeks?.[uiState.selectedWeekIdx] || options.resetWeek)) {
        uiState.selectedWeekIdx = pickDefaultWeekIndex(res.data);
      } else {
        const len = Array.isArray(res.data?.weeks) ? res.data.weeks.length : 0;
        if (len > 0 && uiState.selectedWeekIdx >= len) {
          uiState.selectedWeekIdx = len - 1;
        }
      }
      buildOrRefreshPreviewPlan(false);
      if (options.forceRefresh && !res.warning) {
        safeToast(res.source === 'worker' ? 'Đã làm mới TKB Toán TENS từ Worker!' : 'Đã tải lại TKB Toán TENS mới nhất!');
      }
    } catch (err) {
      uiState.loadError = err && err.message ? err.message : 'Không thể tải thời khóa biểu Toán TENS.';
    } finally {
      uiState.isLoading = false;
      renderModalContent();
    }
  }

  async function handleTestWorkerConnection() {
    const urlInput = document.getElementById('ts-cfg-api-url');
    const rawUrl = urlInput ? urlInput.value : '';
    const base = normalizeApiBaseUrl(rawUrl);

    if (!base) {
      uiState.connStatus = {
        type: 'error',
        text: 'URL không hợp lệ. Nhập dạng https://tenschool-api.<subdomain>.workers.dev hoặc http://localhost:8788.'
      };
      renderSettingsPanelState();
      return;
    }

    const btn = document.getElementById('ts-btn-test-conn');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Đang kiểm tra...';
    }
    uiState.connStatus = { type: 'info', text: `Đang kết nối tới ${base}/api/timetable ...` };
    renderSettingsPanelState();

    const fetchFn = safeFetch();
    try {
      if (!fetchFn) throw new Error('Trình duyệt không hỗ trợ fetch');
      const res = await fetchJsonWithTimeout(fetchFn, `${base}/api/timetable`, {
        method: 'GET',
        headers: { Accept: 'application/json' }
      });

      if (!res || !res.ok) {
        throw new Error(`HTTP ${res ? res.status : 'unknown'}`);
      }
      const json = await res.json();
      if (!json || !Array.isArray(json.weeks)) {
        throw new Error('Dữ liệu JSON không đúng định dạng TKB');
      }

      saveTenschoolConfig({ apiBaseUrl: base });
      if (urlInput) urlInput.value = base;

      const normalized = normalizeTimetablePayload(json);
      saveCachedTimetable(normalized);
      uiState.timetableData = normalized;
      uiState.dataSource = 'worker';
      uiState.dataWarning = json.stale ? 'Nguồn TENS tạm không phản hồi, Worker đang trả bản lưu gần nhất.' : '';
      uiState.loadError = '';
      uiState.connStatus = {
        type: 'success',
        text: `✓ Kết nối thành công! Đã nhận ${normalized.weeks.length} tuần từ Worker.`
      };
      buildOrRefreshPreviewPlan(false);
      renderModalContent();
    } catch (err) {
      const msg = err && err.name === 'AbortError'
        ? 'Quá thời gian phản hồi'
        : (err && err.message ? err.message : 'Lỗi kết nối');
      uiState.connStatus = {
        type: 'error',
        text: `✕ Không kết nối được Worker (${msg}).`
      };
      renderSettingsPanelState();
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Kiểm tra kết nối';
      }
    }
  }

  function handleSettingsDurationOrSubjectChange() {
    const subEl = document.getElementById('ts-cfg-subject');
    const testEl = document.getElementById('ts-cfg-dur-test');
    const liveEl = document.getElementById('ts-cfg-dur-live');
    const sessEl = document.getElementById('ts-cfg-dur-session');

    const saved = saveTenschoolConfig({
      defaultSubject: subEl?.value === 'hsg' ? 'hsg' : 'toan',
      durations: {
        test: testEl?.value,
        live: liveEl?.value,
        session: sessEl?.value
      }
    });

    if (testEl) testEl.value = String(saved.durations.test);
    if (liveEl) liveEl.value = String(saved.durations.live);
    if (sessEl) sessEl.value = String(saved.durations.session);

    if (uiState.timetableData) {
      buildOrRefreshPreviewPlan(true);
      renderModalContent();
    }
  }

  function handleApplyPreviewToCalendar() {
    const items = Array.isArray(uiState.previewPlan?.items) ? uiState.previewPlan.items : [];
    const selected = items.filter((it) => it && it.selected);
    if (!selected.length) {
      safeToast('Chưa có buổi học nào được chọn!');
      return;
    }

    try {
      const result = applySyncPlanToCalendar(items);
      closeModal();
      const parts = [];
      if (result.added > 0) parts.push(`thêm mới ${result.added} buổi`);
      if (result.updated > 0) parts.push(`cập nhật ${result.updated} buổi`);
      safeToast(`Đã ${parts.join(' và ') || 'đồng bộ'} TKB Toán TENS vào Lịch tuần!`);
    } catch (err) {
      safeToast(err && err.message ? err.message : 'Không thể áp dụng lịch học.');
    }
  }

  function bindModalEvents(modal) {
    if (!modal || modal.dataset.boundTs) return;
    modal.dataset.boundTs = '1';

    modal.addEventListener('click', (e) => {
      if (e.target === modal || e.target.closest(`[data-close-modal="${MODAL_ID}"]`)) {
        closeModal();
        return;
      }

      const tabBtn = e.target.closest('[data-ts-tab]');
      if (tabBtn) {
        const nextTab = tabBtn.dataset.tsTab === 'preview' ? 'preview' : 'week';
        if (uiState.activeTab !== nextTab) {
          uiState.activeTab = nextTab;
          renderModalContent();
        }
        return;
      }

      if (e.target.closest('#ts-btn-toggle-settings')) {
        uiState.settingsOpen = !uiState.settingsOpen;
        renderSettingsPanelState();
        return;
      }

      if (e.target.closest('#ts-btn-refresh') || e.target.closest('#ts-btn-retry-load')) {
        const secEl = document.getElementById('ts-cfg-secret');
        if (secEl) saveTenschoolSecret(secEl.value);
        const urlEl = document.getElementById('ts-cfg-api-url');
        if (urlEl) {
          const cleanUrl = normalizeApiBaseUrl(urlEl.value);
          if (cleanUrl || !String(urlEl.value || '').trim()) {
            saveTenschoolConfig({ apiBaseUrl: cleanUrl });
          }
        }
        loadTimetableIntoModal({ forceRefresh: true, pickDefaultWeek: false });
        return;
      }

      if (e.target.closest('#ts-btn-prev-week')) {
        if (uiState.selectedWeekIdx > 0) {
          uiState.selectedWeekIdx -= 1;
          buildOrRefreshPreviewPlan(false);
          renderModalContent();
        }
        return;
      }

      if (e.target.closest('#ts-btn-next-week')) {
        const len = Array.isArray(uiState.timetableData?.weeks) ? uiState.timetableData.weeks.length : 0;
        if (uiState.selectedWeekIdx < len - 1) {
          uiState.selectedWeekIdx += 1;
          buildOrRefreshPreviewPlan(false);
          renderModalContent();
        }
        return;
      }

      if (e.target.closest('#ts-btn-go-preview') || e.target.closest('#ts-footer-go-preview')) {
        uiState.activeTab = 'preview';
        renderModalContent();
        return;
      }

      if (e.target.closest('#ts-footer-back-week')) {
        uiState.activeTab = 'week';
        renderModalContent();
        return;
      }

      if (e.target.closest('#ts-btn-test-conn')) {
        handleTestWorkerConnection();
        return;
      }

      if (e.target.closest('#ts-btn-clear-url')) {
        const urlEl = document.getElementById('ts-cfg-api-url');
        if (urlEl) urlEl.value = '';
        saveTenschoolConfig({ apiBaseUrl: '' });
        uiState.connStatus = { type: 'info', text: 'Đã xóa URL Worker — chuyển về dùng GitHub Actions JSON.' };
        loadTimetableIntoModal({ forceRefresh: false, pickDefaultWeek: false });
        return;
      }

      if (e.target.closest('#ts-btn-toggle-secret')) {
        uiState.secretVisible = !uiState.secretVisible;
        renderSettingsPanelState();
        return;
      }

      if (e.target.closest('#ts-btn-select-diff')) {
        const items = uiState.previewPlan?.items || [];
        items.forEach((it) => {
          it.selected = it.diffKind !== 'same';
          it._editedSelected = true;
        });
        renderPreviewPane();
        return;
      }

      if (e.target.closest('#ts-btn-select-all')) {
        const items = uiState.previewPlan?.items || [];
        items.forEach((it) => {
          it.selected = true;
          it._editedSelected = true;
        });
        renderPreviewPane();
        return;
      }

      if (e.target.closest('#ts-btn-select-none')) {
        const items = uiState.previewPlan?.items || [];
        items.forEach((it) => {
          it.selected = false;
          it._editedSelected = true;
        });
        renderPreviewPane();
        return;
      }

      if (e.target.closest('#ts-btn-apply-calendar')) {
        handleApplyPreviewToCalendar();
      }
    });

    // Settings inputs
    const settingsPanel = document.getElementById('ts-settings-panel');
    if (settingsPanel) {
      settingsPanel.addEventListener('change', (e) => {
        const id = e.target.id;
        if (id === 'ts-cfg-subject' || id === 'ts-cfg-dur-test' || id === 'ts-cfg-dur-live' || id === 'ts-cfg-dur-session') {
          handleSettingsDurationOrSubjectChange();
        } else if (id === 'ts-cfg-api-url') {
          const raw = String(e.target.value || '').trim();
          if (!raw) {
            saveTenschoolConfig({ apiBaseUrl: '' });
            uiState.connStatus = null;
            renderSettingsPanelState();
          } else {
            const norm = normalizeApiBaseUrl(raw);
            if (norm) {
              saveTenschoolConfig({ apiBaseUrl: norm });
              e.target.value = norm;
              uiState.connStatus = { type: 'info', text: 'Đã lưu URL Worker. Bấm "Kiểm tra kết nối" hoặc "↻ Làm mới" để lấy lịch từ Worker.' };
            } else {
              uiState.connStatus = { type: 'error', text: 'URL không hợp lệ (cần bắt đầu bằng http:// hoặc https://).' };
            }
            renderSettingsPanelState();
          }
        } else if (id === 'ts-cfg-secret') {
          saveTenschoolSecret(e.target.value);
          uiState.connStatus = {
            type: 'info',
            text: e.target.value.trim()
              ? 'Đã lưu Refresh Secret cục bộ trên máy này.'
              : 'Đã xóa Refresh Secret khỏi máy này.'
          };
          renderSettingsPanelState();
        }
      });
    }

    // Preview Pane inline editing (chỉ cập nhật badges & footer tại chỗ, không mất focus input)
    const previewPane = document.getElementById('ts-pane-preview');
    if (previewPane) {
      previewPane.addEventListener('change', (e) => {
        const idx = parseInt(e.target.dataset.tsIdx, 10);
        const items = uiState.previewPlan?.items;
        if (isNaN(idx) || !Array.isArray(items) || !items[idx]) return;
        const item = items[idx];

        if (e.target.classList.contains('ts-prev-check')) {
          item.selected = Boolean(e.target.checked);
          item._editedSelected = true;
          e.target.closest('.ts-preview-row')?.classList.toggle('is-unchecked', !item.selected);
          updatePreviewSummaryAndFooter();
        } else if (e.target.classList.contains('ts-prev-date')) {
          item.date = e.target.value;
          item._editedDate = true;
          refreshPreviewRowInPlace(idx);
        } else if (e.target.classList.contains('ts-prev-subject')) {
          item.subject = e.target.value;
          item._editedSubject = true;
          refreshPreviewRowInPlace(idx);
        } else if (e.target.classList.contains('ts-prev-start')) {
          const parsed = safeParseTimeInput(e.target.value);
          if (parsed !== null && parsed < MAX_CAL_MIN) {
            item.startMin = parsed;
            item._editedStart = true;
            e.target.value = safeMinToTime(parsed);
            e.target.classList.remove('is-invalid');
          } else {
            item.startMin = NaN;
            item._editedStart = true;
            e.target.classList.add('is-invalid');
          }
          refreshPreviewRowInPlace(idx);
        } else if (e.target.classList.contains('ts-prev-end')) {
          const parsed = safeParseTimeInput(e.target.value);
          if (parsed !== null && parsed > MIN_CAL_MIN) {
            item.endMin = parsed;
            item._editedEnd = true;
            e.target.value = safeMinToTime(parsed);
            e.target.classList.remove('is-invalid');
          } else {
            item.endMin = NaN;
            item._editedEnd = true;
            e.target.classList.add('is-invalid');
          }
          refreshPreviewRowInPlace(idx);
        } else if (e.target.classList.contains('ts-prev-title')) {
          item.title = e.target.value;
          item._editedTitle = true;
          refreshPreviewRowInPlace(idx);
        }
      });

      const handlePreviewInput = (e) => {
        const idx = parseInt(e.target.dataset.tsIdx, 10);
        const items = uiState.previewPlan?.items;
        if (isNaN(idx) || !Array.isArray(items) || !items[idx]) return;
        const item = items[idx];

        if (e.target.classList.contains('ts-prev-title')) {
          item.title = e.target.value;
          item._editedTitle = true;
          refreshPreviewRowInPlace(idx);
        } else if (e.target.classList.contains('ts-prev-start')) {
          const parsed = safeParseTimeInput(e.target.value);
          if (parsed !== null && parsed < MAX_CAL_MIN) {
            item.startMin = parsed;
            item._editedStart = true;
            e.target.classList.remove('is-invalid');
            refreshPreviewRowInPlace(idx);
          }
        } else if (e.target.classList.contains('ts-prev-end')) {
          const parsed = safeParseTimeInput(e.target.value);
          if (parsed !== null && parsed > MIN_CAL_MIN) {
            item.endMin = parsed;
            item._editedEnd = true;
            e.target.classList.remove('is-invalid');
            refreshPreviewRowInPlace(idx);
          }
        }
      };

      previewPane.addEventListener('input', (e) => {
        if (e.isComposing) return;
        handlePreviewInput(e);
      });
      previewPane.addEventListener('compositionend', handlePreviewInput);
    }
  }

  function openModal(options = {}) {
    if (typeof document === 'undefined') return;
    if (root.StudyOSAuto && typeof root.StudyOSAuto.openSmartScheduleModal === 'function') {
      root.StudyOSAuto.openSmartScheduleModal(undefined, { tab: 'tenschool', tenschoolOptions: options });
      return;
    }

    const modal = injectModal();
    if (!modal) return;

    if (embeddedMode) {
      const hostModal = document.getElementById('modal-smart-schedule');
      if (hostModal) hostModal.classList.remove('hidden');
      activateEmbedded(options);
      return;
    }

    syncSettingsInputsFromStorage();
    if (options.tab === 'preview' || options.tab === 'week') {
      uiState.activeTab = options.tab;
    } else {
      uiState.activeTab = 'week';
    }

    modal.classList.remove('hidden');

    if (!uiState.timetableData || options.forceRefresh) {
      loadTimetableIntoModal({ forceRefresh: Boolean(options.forceRefresh), resetWeek: !uiState.timetableData });
    } else {
      buildOrRefreshPreviewPlan(false);
      renderModalContent();
    }
  }

  function closeModal() {
    if (typeof document === 'undefined') return;
    const modal = embeddedMode
      ? document.getElementById('modal-smart-schedule')
      : document.getElementById(MODAL_ID);
    if (!modal || modal.classList.contains('hidden')) return;
    if (root.StudyOSModalStack && typeof root.StudyOSModalStack.hideModalSmooth === 'function') {
      root.StudyOSModalStack.hideModalSmooth(modal);
    } else {
      modal.classList.add('hidden');
    }
  }

  function initTenschoolModule() {
    if (typeof document === 'undefined') return;
    const embedHost = document.getElementById('sched-hub-pane-tenschool');
    if (embedHost) {
      mountEmbeddedUI(embedHost);
    }

    const triggerBtn = document.getElementById('btn-open-tenschool-timetable');
    if (triggerBtn && !triggerBtn.dataset.boundTsOpen) {
      triggerBtn.dataset.boundTsOpen = '1';
      triggerBtn.addEventListener('click', () => openModal());
    }

    if (root && typeof root.addEventListener === 'function' && !root.__tenschoolSyncedBound) {
      root.__tenschoolSyncedBound = true;
      root.addEventListener('studyos:synced', () => {
        const hostModal = embeddedMode
          ? document.getElementById('modal-smart-schedule')
          : document.getElementById(MODAL_ID);
        const tsPane = document.getElementById('sched-hub-pane-tenschool');
        const visible = hostModal && !hostModal.classList.contains('hidden') && (!embeddedMode || (tsPane && !tsPane.classList.contains('hidden')));
        if (visible) {
          syncSettingsInputsFromStorage();
          if (uiState.timetableData) {
            buildOrRefreshPreviewPlan(false);
            renderModalContent();
          }
        }
      });
    }
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initTenschoolModule);
    } else {
      initTenschoolModule();
    }
  }

  const api = {
    TENSCHOOL_SOURCE_URL,
    STATIC_JSON_PATH,
    SECRET_STORAGE_KEY,
    CACHE_STORAGE_KEY,
    DEFAULT_TENSCHOOL_CONFIG,
    normalizeApiBaseUrl,
    clampDurationMin,
    normalizeTenschoolConfig,
    getTenschoolConfig,
    saveTenschoolConfig,
    getTenschoolSecret,
    saveTenschoolSecret,
    getCachedTimetable,
    saveCachedTimetable,
    parseTimeToMinutes,
    computeSessionWindow,
    computeTodayAndNext,
    normalizeTimetablePayload,
    fetchTimetable,
    buildSessionSemanticKey,
    titleSimilarity,
    matchExistingTask,
    findConflictsExcluding,
    buildCalendarSyncPlan,
    applySyncPlanToCalendar,
    mountEmbeddedUI,
    activateEmbedded,
    openModal,
    closeModal
  };

  if (root) {
    root.StudyOSTenschool = api;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);

