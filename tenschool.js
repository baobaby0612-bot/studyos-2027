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

  // Modal stubs (được hoàn thiện giao diện ở Phase 3)
  function openModal() {}
  function closeModal() {}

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
