/* ============================================================================
   StudyOS 2027 — Daily Journal Store (Nhật ký cuối ngày)
   Exposes: window.StudyOSJournal (and module.exports for Node tests)
   Lưu độc lập tại localStorage key `studyos_journal_v1` — tách khỏi `state`.
   ============================================================================ */
(function (root) {
  const JOURNAL_KEY = 'studyos_journal_v1';
  const EVENT_NAME = 'studyos:journal-changed';
  const MAX_DAILY_GOALS = 8;
  const DEFAULT_DAILY_GOALS = 3;

  const MOOD_LEVELS = [
    { val: 1, icon: '😫', label: 'Rất mệt', color: '#f28b82' },
    { val: 2, icon: '😕', label: 'Hơi đuối', color: '#ffab91' },
    { val: 3, icon: '😐', label: 'Bình thường', color: '#fdd663' },
    { val: 4, icon: '🙂', label: 'Ổn / Tốt', color: '#81c995' },
    { val: 5, icon: '🔥', label: 'Bùng nổ', color: '#9f85f7' }
  ];

  function defaultSettings() {
    return {
      reminderEnabled: true,
      reminderTime: '22:00',
      showOnCalendar: true,
      skipIfWritten: true
    };
  }

  function defaultData() {
    return {
      version: 1,
      settings: defaultSettings(),
      settingsUpdatedAt: 0,
      tombstones: {},
      entries: {}
    };
  }

  let data = defaultData();
  let memStore = null;

  function getStorage() {
    try {
      if (root && root.localStorage) return root.localStorage;
    } catch {}
    if (!memStore) {
      const m = {};
      memStore = {
        getItem: (k) => (k in m ? m[k] : null),
        setItem: (k, v) => { m[k] = String(v); },
        removeItem: (k) => { delete m[k]; }
      };
    }
    return memStore;
  }

  function getGlobalState() {
    if (typeof state !== 'undefined' && state) return state;
    if (root && root.state) return root.state;
    return null;
  }

  function callSaveState() {
    if (typeof saveState === 'function') {
      saveState();
    } else if (root && typeof root.saveState === 'function') {
      root.saveState();
    }
  }

  function num(v, fb = 0) {
    const n = Number(v);
    return Number.isFinite(n) ? n : fb;
  }

  function round2(v) {
    return Math.round(num(v) * 100) / 100;
  }

  function clone(o) {
    return JSON.parse(JSON.stringify(o));
  }

  function pad(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  function parseDateISO(str) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(str || '').trim());
    if (!m) return null;
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    const dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
    return dt;
  }

  function isValidIsoDate(str) {
    return parseDateISO(str) !== null;
  }

  function formatUtcDateISO(dt) {
    return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
  }

  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function addDaysISO(isoDate, deltaDays) {
    const dt = parseDateISO(isoDate);
    if (!dt) return null;
    dt.setUTCDate(dt.getUTCDate() + Math.trunc(num(deltaDays)));
    return formatUtcDateISO(dt);
  }

  function diffDaysISO(fromISO, toISO) {
    const a = parseDateISO(fromISO);
    const b = parseDateISO(toISO);
    if (!a || !b) return NaN;
    return Math.round((b.getTime() - a.getTime()) / 86400000);
  }

  function normalizeReminderTime(raw, fallback = '22:00') {
    const s = String(raw || '').trim();
    if (/^([01]\d|2[0-3]):([0-5]\d)$/.test(s)) return s;
    return fallback;
  }

  function normalizeSettings(raw) {
    const d = defaultSettings();
    const s = raw && typeof raw === 'object' ? raw : {};
    return {
      reminderEnabled: typeof s.reminderEnabled === 'boolean' ? s.reminderEnabled : d.reminderEnabled,
      reminderTime: normalizeReminderTime(s.reminderTime, d.reminderTime),
      showOnCalendar: typeof s.showOnCalendar === 'boolean' ? s.showOnCalendar : d.showOnCalendar,
      skipIfWritten: typeof s.skipIfWritten === 'boolean' ? s.skipIfWritten : d.skipIfWritten
    };
  }

  function normalizeMood(val) {
    const m = Math.round(num(val, 0));
    return (m >= 1 && m <= 5) ? m : 0;
  }

  function normalizeSummarySnapshot(raw) {
    if (!raw || typeof raw !== 'object') return null;
    return {
      goalsDone: Math.max(0, Math.round(num(raw.goalsDone))),
      goalsTotal: Math.max(0, Math.round(num(raw.goalsTotal))),
      unfinishedGoalsCount: Math.max(0, Math.round(num(raw.unfinishedGoalsCount))),
      focusMinutes: Math.max(0, Math.round(num(raw.focusMinutes))),
      focusSessions: Math.max(0, Math.round(num(raw.focusSessions))),
      distractions: Math.max(0, Math.round(num(raw.distractions))),
      examsCount: Math.max(0, Math.round(num(raw.examsCount))),
      examsLabel: String(raw.examsLabel || '').trim().slice(0, 300),
      tasksDone: Math.max(0, Math.round(num(raw.tasksDone))),
      tasksTotal: Math.max(0, Math.round(num(raw.tasksTotal)))
    };
  }

  function normalizeEntry(raw, keyHint) {
    if (!raw || typeof raw !== 'object') return null;
    const isoDate = String(raw.isoDate || keyHint || '').trim();
    if (!isValidIsoDate(isoDate)) return null;
    const now = Date.now();
    const createdAt = num(raw.createdAt) > 0 ? num(raw.createdAt) : now;
    const updatedAt = Math.max(createdAt, num(raw.updatedAt) > 0 ? num(raw.updatedAt) : createdAt);
    return {
      isoDate,
      mood: normalizeMood(raw.mood),
      goodThings: String(raw.goodThings != null ? raw.goodThings : '').slice(0, 5000),
      improvements: String(raw.improvements != null ? raw.improvements : '').slice(0, 5000),
      freeNote: String(raw.freeNote != null ? raw.freeNote : '').slice(0, 8000),
      summarySnapshot: normalizeSummarySnapshot(raw.summarySnapshot),
      createdAt,
      updatedAt
    };
  }

  function normalizeTombstones(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object') return out;
    Object.keys(raw).forEach((iso) => {
      if (!isValidIsoDate(iso)) return;
      const ts = num(raw[iso]);
      if (ts > 0) out[iso] = ts;
    });
    return out;
  }

  function hasEntryContent(entry) {
    if (!entry || typeof entry !== 'object') return false;
    if (normalizeMood(entry.mood) > 0) return true;
    if (String(entry.goodThings || '').trim().length > 0) return true;
    if (String(entry.improvements || '').trim().length > 0) return true;
    if (String(entry.freeNote || '').trim().length > 0) return true;
    return false;
  }

  function notify(detail) {
    try {
      if (root && typeof root.dispatchEvent === 'function' && typeof root.CustomEvent === 'function') {
        root.dispatchEvent(new root.CustomEvent(EVENT_NAME, { detail: detail || {} }));
      }
    } catch {}
  }

  function notifyRemindersUpdated() {
    try {
      if (root && typeof root.dispatchEvent === 'function' && typeof root.CustomEvent === 'function') {
        root.dispatchEvent(new root.CustomEvent('studyos:reminders-updated', { detail: { source: 'journal' } }));
      }
    } catch {}
  }

  function persist() {
    try {
      getStorage().setItem(JOURNAL_KEY, JSON.stringify(data));
    } catch {}
  }

  function save(detail, alsoNotifyReminders = false) {
    persist();
    notify(detail);
    if (alsoNotifyReminders) notifyRemindersUpdated();
  }

  function load() {
    try {
      const raw = getStorage().getItem(JOURNAL_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          const entries = {};
          const rawEntries = parsed.entries && typeof parsed.entries === 'object' ? parsed.entries : {};
          Object.keys(rawEntries).forEach((k) => {
            const norm = normalizeEntry(rawEntries[k], k);
            if (norm) entries[norm.isoDate] = norm;
          });
          data = {
            version: 1,
            settings: normalizeSettings(parsed.settings),
            settingsUpdatedAt: Math.max(0, num(parsed.settingsUpdatedAt)),
            tombstones: normalizeTombstones(parsed.tombstones),
            entries
          };
          return data;
        }
      }
    } catch {}
    data = defaultData();
    return data;
  }

  function normSearch(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/gi, 'd')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  }

  function matchesQuery(entry, queryRaw) {
    const q = String(queryRaw || '').normalize('NFC').trim();
    if (!q) return true;
    const qLower = q.toLowerCase();
    const qNoAcc = normSearch(q);
    const hayNfc = [
      entry.isoDate,
      entry.goodThings,
      entry.improvements,
      entry.freeNote,
      entry.summarySnapshot?.examsLabel || ''
    ].join(' ').normalize('NFC').toLowerCase();
    const hasDiacritics = qLower !== qNoAcc;
    if (hasDiacritics) return hayNfc.includes(qLower);
    return hayNfc.includes(qLower) || normSearch(hayNfc).includes(qNoAcc);
  }

  function formatLocalDateISO(dt) {
    return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
  }

  // ---------- Auto Day Summary ----------
  function computeDaySummary(isoDate) {
    const iso = String(isoDate || '').trim();
    const st = getGlobalState();
    const empty = {
      goalsDone: 0,
      goalsTotal: 0,
      unfinishedGoalsCount: 0,
      focusMinutes: 0,
      focusSessions: 0,
      distractions: 0,
      examsCount: 0,
      examsLabel: '',
      tasksDone: 0,
      tasksTotal: 0
    };
    if (!st || !isValidIsoDate(iso)) return empty;

    // 1. Goals
    const rawGoals = Array.isArray(st.goals?.[iso]) ? st.goals[iso] : [];
    let goalsDone = 0;
    let goalsTotal = 0;
    let unfinishedGoalsCount = 0;
    for (let i = 0; i < rawGoals.length; i++) {
      const g = rawGoals[i];
      if (!g || typeof g !== 'object') continue;
      const hasContent = Boolean((g.text && String(g.text).trim()) || g.link);
      const isDone = Boolean(g.done);
      if (hasContent || isDone) {
        goalsTotal++;
        if (isDone) goalsDone++;
        else if (hasContent) unfinishedGoalsCount++;
      }
    }

    // 2. Pomodoro sessionLogs + dailyLogs fallback
    const pomo = st.pomodoro && typeof st.pomodoro === 'object' ? st.pomodoro : null;
    const logs = Array.isArray(pomo?.sessionLogs) ? pomo.sessionLogs : [];
    const dayLogs = logs.filter((l) => {
      if (!l || typeof l !== 'object') return false;
      if (typeof l.isoDate === 'string' && l.isoDate) return l.isoDate === iso;
      if (num(l.endedAt) > 0) return formatLocalDateISO(new Date(num(l.endedAt))) === iso;
      return false;
    });
    let focusMinutes = 0;
    let focusSessions = 0;
    let distractions = 0;
    if (dayLogs.length > 0) {
      let totalSec = 0;
      dayLogs.forEach((l) => {
        totalSec += Math.max(0, num(l.durationSec));
        distractions += Math.max(0, Math.round(num(l.distractions)));
      });
      focusMinutes = Math.round(totalSec / 60);
      focusSessions = dayLogs.length;
    } else if (pomo?.dailyLogs?.[iso]) {
      const dl = pomo.dailyLogs[iso];
      focusMinutes = Math.round(Math.max(0, num(dl.seconds)) / 60);
      focusSessions = Math.max(0, Math.round(num(dl.sessions)));
    }

    // 3. Exams
    const exams = Array.isArray(st.exams) ? st.exams : [];
    const dayExams = exams.filter((ex) => ex && ex.date === iso);
    const examsCount = dayExams.length;
    const examsLabel = dayExams.map((ex) => {
      const name = String(ex.name || 'Đề thi').trim();
      const maxScore = num(ex.maxScore) > 0 ? num(ex.maxScore) : (ex.subject === 'hsg' ? 20 : 10);
      if (!ex.pending && ex.totalScore !== null && ex.totalScore !== undefined) {
        return `${name} (${round2(ex.totalScore)}/${round2(maxScore)})`;
      }
      return `${name} (${ex.pending ? 'Chờ chấm' : 'Chưa chấm'})`;
    }).join(', ').slice(0, 300);

    // 4. Calendar Tasks (exclude canceled from total)
    const tasks = Array.isArray(st.tasks) ? st.tasks : [];
    let tasksTotal = 0;
    let tasksDone = 0;
    for (let i = 0; i < tasks.length; i++) {
      const t = tasks[i];
      if (!t || t.date !== iso || t.status === 'canceled') continue;
      tasksTotal++;
      if (t.status === 'done') tasksDone++;
    }

    return {
      goalsDone,
      goalsTotal,
      unfinishedGoalsCount,
      focusMinutes,
      focusSessions,
      distractions,
      examsCount,
      examsLabel,
      tasksDone,
      tasksTotal
    };
  }

  // ---------- Carry Over Unfinished Goals ----------
  function ensureGoalsArray(isoDate) {
    const GL = root && root.StudyOSGoalsLink;
    if (GL && typeof GL.normalizeGoalsForDate === 'function') {
      return GL.normalizeGoalsForDate(isoDate);
    }
    const st = getGlobalState();
    if (!st) return [];
    if (!st.goals || typeof st.goals !== 'object') st.goals = {};
    const raw = Array.isArray(st.goals[isoDate]) ? st.goals[isoDate] : [];
    const out = raw.slice(0, MAX_DAILY_GOALS).map((g) => ({
      id: (g && typeof g.id === 'string' && g.id.trim()) ? g.id.trim() : ('g_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6)),
      text: (g && g.text != null) ? String(g.text) : '',
      done: Boolean(g && g.done),
      link: (g && g.link && typeof g.link === 'object') ? clone(g.link) : null
    }));
    while (out.length < DEFAULT_DAILY_GOALS) {
      out.push({
        id: 'g_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
        text: '',
        done: false,
        link: null
      });
    }
    st.goals[isoDate] = out;
    return out;
  }

  function makeGoalId() {
    const GL = root && root.StudyOSGoalsLink;
    if (GL && typeof GL.genGoalId === 'function') return GL.genGoalId();
    return 'g_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
  }

  function carryOverUnfinishedGoals(fromISO, toISO, opts = {}) {
    if (!isValidIsoDate(fromISO) || !isValidIsoDate(toISO) || fromISO === toISO) {
      return { ok: false, error: 'Ngày chuyển không hợp lệ', movedCount: 0, skippedDuplicateCount: 0, skippedFullCount: 0 };
    }
    const st = getGlobalState();
    if (!st) {
      return { ok: false, error: 'Chưa có dữ liệu StudyOS', movedCount: 0, skippedDuplicateCount: 0, skippedFullCount: 0 };
    }

    const sourceGoals = ensureGoalsArray(fromISO);
    const targetGoals = ensureGoalsArray(toISO);
    const prevTargetGoals = clone(targetGoals);

    const unfinished = sourceGoals.filter((g) => g && !g.done && ((g.text && g.text.trim()) || g.link));
    if (!unfinished.length) {
      return {
        ok: true,
        fromISO,
        toISO,
        movedCount: 0,
        skippedDuplicateCount: 0,
        skippedFullCount: 0,
        prevTargetGoals,
        targetGoals: clone(targetGoals)
      };
    }

    const existingTexts = new Set();
    const existingNodeIds = new Set();
    const existingExamIds = new Set();

    targetGoals.forEach((g) => {
      if (!g) return;
      const nt = normSearch(g.text);
      if (nt) existingTexts.add(nt);
      if (g.link?.nodeId) existingNodeIds.add(String(g.link.nodeId));
      if (g.link?.examId) existingExamIds.add(String(g.link.examId));
    });

    let movedCount = 0;
    let skippedDuplicateCount = 0;
    let skippedFullCount = 0;

    for (let i = 0; i < unfinished.length; i++) {
      const u = unfinished[i];
      const uTextNorm = normSearch(u.text);
      const uNodeId = u.link?.nodeId ? String(u.link.nodeId) : '';
      const uExamId = u.link?.examId ? String(u.link.examId) : '';

      const isDup = Boolean(
        (uNodeId && existingNodeIds.has(uNodeId)) ||
        (uExamId && existingExamIds.has(uExamId)) ||
        (uTextNorm && existingTexts.has(uTextNorm))
      );
      if (isDup) {
        skippedDuplicateCount++;
        continue;
      }

      const emptyIdx = targetGoals.findIndex((g) => g && !g.done && !(g.text && g.text.trim()) && !g.link);
      const clonedItem = {
        id: makeGoalId(),
        text: String(u.text || ''),
        done: false,
        link: u.link ? clone(u.link) : null
      };

      if (emptyIdx !== -1) {
        targetGoals[emptyIdx] = clonedItem;
      } else if (targetGoals.length < MAX_DAILY_GOALS) {
        targetGoals.push(clonedItem);
      } else {
        skippedFullCount++;
        continue;
      }

      if (uTextNorm) existingTexts.add(uTextNorm);
      if (uNodeId) existingNodeIds.add(uNodeId);
      if (uExamId) existingExamIds.add(uExamId);
      movedCount++;
    }

    if (movedCount > 0 && !opts.skipSave) {
      callSaveState();
      const GL = root && root.StudyOSGoalsLink;
      if (GL && typeof GL.refreshAllGoalViews === 'function') {
        GL.refreshAllGoalViews();
      }
    }

    return {
      ok: true,
      fromISO,
      toISO,
      movedCount,
      skippedDuplicateCount,
      skippedFullCount,
      prevTargetGoals,
      targetGoals: clone(targetGoals)
    };
  }

  // ---------- Settings & Entry CRUD ----------
  function getSettings() {
    return clone(data.settings);
  }

  function updateSettings(patch) {
    patch = patch && typeof patch === 'object' ? patch : {};
    const merged = {
      ...data.settings,
      ...patch
    };
    data.settings = normalizeSettings(merged);
    data.settingsUpdatedAt = Date.now();
    save({ kind: 'settings' }, true);
    return clone(data.settings);
  }

  function getEntry(isoDate) {
    const iso = String(isoDate || '').trim();
    if (!isValidIsoDate(iso) || !data.entries[iso]) return null;
    return clone(data.entries[iso]);
  }

  function isWritten(isoDate) {
    const iso = String(isoDate || '').trim();
    if (!isValidIsoDate(iso) || !data.entries[iso]) return false;
    return hasEntryContent(data.entries[iso]);
  }

  function saveEntry(isoDate, patch, opts = {}) {
    const iso = String(isoDate || '').trim();
    if (!isValidIsoDate(iso)) {
      return { ok: false, error: 'Ngày nhật ký không hợp lệ' };
    }
    patch = patch && typeof patch === 'object' ? patch : {};
    const existing = data.entries[iso] || null;
    const now = Date.now();
    const tombTs = num(data.tombstones[iso]);
    const nextStamp = Math.max(now, tombTs > 0 ? tombTs + 1 : 0, existing ? num(existing.updatedAt) : 0);

    let summarySnapshot = existing ? existing.summarySnapshot : null;
    if (patch.summarySnapshot && typeof patch.summarySnapshot === 'object') {
      summarySnapshot = normalizeSummarySnapshot(patch.summarySnapshot);
    } else if (!existing || !existing.summarySnapshot || opts.refreshSummary !== false) {
      summarySnapshot = computeDaySummary(iso);
    }

    const entry = normalizeEntry({
      isoDate: iso,
      mood: patch.mood !== undefined ? patch.mood : (existing ? existing.mood : 0),
      goodThings: patch.goodThings !== undefined ? patch.goodThings : (existing ? existing.goodThings : ''),
      improvements: patch.improvements !== undefined ? patch.improvements : (existing ? existing.improvements : ''),
      freeNote: patch.freeNote !== undefined ? patch.freeNote : (existing ? existing.freeNote : ''),
      summarySnapshot,
      createdAt: existing ? existing.createdAt : nextStamp,
      updatedAt: nextStamp
    }, iso);

    const prevWritten = existing ? hasEntryContent(existing) : false;
    const nextWritten = hasEntryContent(entry);
    delete data.tombstones[iso];
    data.entries[iso] = entry;

    save({ kind: 'entry-save', isoDate: iso }, prevWritten !== nextWritten || nextWritten);
    return { ok: true, entry: clone(entry), isWritten: nextWritten };
  }

  function deleteEntry(isoDate) {
    const iso = String(isoDate || '').trim();
    if (!isValidIsoDate(iso)) {
      return { ok: false, error: 'Ngày nhật ký không hợp lệ' };
    }
    const existing = data.entries[iso];
    if (!existing) {
      return { ok: false, error: 'Không tìm thấy trang nhật ký' };
    }
    const now = Math.max(Date.now(), num(existing.updatedAt) + 1);
    delete data.entries[iso];
    data.tombstones[iso] = now;
    save({ kind: 'entry-delete', isoDate: iso }, true);
    return { ok: true, isoDate: iso };
  }

  function listEntries(opts = {}) {
    const query = opts && opts.query != null ? String(opts.query) : '';
    const moodFilter = opts && opts.mood != null ? Number(opts.mood) : 0;
    const limit = opts && Number.isInteger(opts.limit) && opts.limit > 0 ? opts.limit : 0;

    let list = Object.values(data.entries)
      .filter((e) => e && isValidIsoDate(e.isoDate))
      .sort((a, b) => b.isoDate.localeCompare(a.isoDate));

    if (moodFilter >= 1 && moodFilter <= 5) {
      list = list.filter((e) => e.mood === moodFilter);
    }
    if (query.trim()) {
      list = list.filter((e) => matchesQuery(e, query));
    }
    if (limit > 0) {
      list = list.slice(0, limit);
    }
    return list.map(clone);
  }

  // ---------- Stats & Streak ----------
  function getStats(todayISO) {
    const today = isValidIsoDate(todayISO) ? todayISO : todayStr();
    const writtenDates = Object.keys(data.entries)
      .filter((iso) => isValidIsoDate(iso) && hasEntryContent(data.entries[iso]))
      .sort();

    const writtenSet = new Set(writtenDates);
    const totalWritten = writtenDates.length;

    let currentStreak = 0;
    let cursor = writtenSet.has(today) ? today : addDaysISO(today, -1);
    while (cursor && writtenSet.has(cursor)) {
      currentStreak++;
      cursor = addDaysISO(cursor, -1);
    }

    let bestStreak = 0;
    let run = 0;
    let prev = null;
    for (let i = 0; i < writtenDates.length; i++) {
      const cur = writtenDates[i];
      if (prev && diffDaysISO(prev, cur) === 1) {
        run++;
      } else {
        run = 1;
      }
      if (run > bestStreak) bestStreak = run;
      prev = cur;
    }
    if (currentStreak > bestStreak) bestStreak = currentStreak;

    const min30d = addDaysISO(today, -29);
    const moodCounts30d = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    const moodDistribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

    writtenDates.forEach((iso) => {
      const m = normalizeMood(data.entries[iso]?.mood);
      if (m >= 1 && m <= 5) {
        moodDistribution[m]++;
        if (min30d && iso >= min30d && iso <= today) {
          moodCounts30d[m]++;
        }
      }
    });

    return {
      todayISO: today,
      currentStreak,
      bestStreak,
      totalWritten,
      moodCounts30d,
      moodDistribution,
      writtenDates
    };
  }

  // ---------- Cloud Sync & Export / Import ----------
  function mergeRemote(remoteParts) {
    remoteParts = remoteParts && typeof remoteParts === 'object' ? remoteParts : {};
    let changed = false;
    let settingsChanged = false;
    let entriesChanged = false;

    const tomb = data.tombstones || (data.tombstones = {});
    const rt = remoteParts.tombstones && typeof remoteParts.tombstones === 'object' ? remoteParts.tombstones : {};
    Object.keys(rt).forEach((iso) => {
      if (!isValidIsoDate(iso)) return;
      const t = num(rt[iso]);
      if (t > num(tomb[iso])) {
        tomb[iso] = t;
        changed = true;
      }
    });

    if (remoteParts.settings && num(remoteParts.settingsUpdatedAt) > num(data.settingsUpdatedAt)) {
      data.settings = normalizeSettings(remoteParts.settings);
      data.settingsUpdatedAt = num(remoteParts.settingsUpdatedAt);
      changed = true;
      settingsChanged = true;
    }

    const incomingList = [];
    if (Array.isArray(remoteParts.items)) {
      remoteParts.items.forEach((item) => incomingList.push(item));
    }
    if (remoteParts.entries && typeof remoteParts.entries === 'object' && !Array.isArray(remoteParts.entries)) {
      Object.keys(remoteParts.entries).forEach((k) => {
        const raw = remoteParts.entries[k];
        if (raw && typeof raw === 'object') {
          incomingList.push({ isoDate: raw.isoDate || k, ...raw });
        }
      });
    }

    incomingList.forEach((raw) => {
      const norm = normalizeEntry(raw);
      if (!norm) return;
      const tombTs = num(tomb[norm.isoDate]);
      if (tombTs > 0 && tombTs >= num(norm.updatedAt)) return;
      const cur = data.entries[norm.isoDate];
      if (!cur || num(norm.updatedAt) > num(cur.updatedAt)) {
        data.entries[norm.isoDate] = norm;
        changed = true;
        entriesChanged = true;
      }
    });

    Object.keys(data.entries).forEach((iso) => {
      const cur = data.entries[iso];
      const tombTs = num(tomb[iso]);
      if (tombTs > 0 && tombTs >= num(cur?.updatedAt)) {
        delete data.entries[iso];
        changed = true;
        entriesChanged = true;
      }
    });

    if (changed) {
      persist();
      notify({ kind: 'remote' });
      if (settingsChanged || entriesChanged) notifyRemindersUpdated();
    }
    return changed;
  }

  function getSyncSnapshot() {
    const items = Object.keys(data.entries)
      .sort()
      .map((iso) => clone(data.entries[iso]));
    return {
      settings: clone(data.settings),
      settingsUpdatedAt: num(data.settingsUpdatedAt),
      tombstones: clone(data.tombstones || {}),
      items
    };
  }

  function exportData() {
    return {
      version: 1,
      settings: clone(data.settings),
      settingsUpdatedAt: num(data.settingsUpdatedAt),
      tombstones: clone(data.tombstones || {}),
      entries: clone(data.entries || {})
    };
  }

  function importData(raw, opts = {}) {
    let p = raw;
    if (typeof raw === 'string') {
      try {
        p = JSON.parse(raw);
      } catch {
        return { ok: false, error: 'JSON nhật ký không hợp lệ' };
      }
    }
    if (!p || typeof p !== 'object') {
      return { ok: false, error: 'Dữ liệu nhật ký không hợp lệ' };
    }

    const now = Date.now();
    const nextEntries = {};
    const nextTomb = normalizeTombstones(p.tombstones);

    if (p.entries && typeof p.entries === 'object' && !Array.isArray(p.entries)) {
      Object.keys(p.entries).forEach((k) => {
        const norm = normalizeEntry(p.entries[k], k);
        if (norm) {
          if (opts.bumpTimestamps) norm.updatedAt = Math.max(now, norm.updatedAt);
          delete nextTomb[norm.isoDate];
          nextEntries[norm.isoDate] = norm;
        }
      });
    } else if (Array.isArray(p.entries) || Array.isArray(p.items)) {
      const arr = Array.isArray(p.entries) ? p.entries : p.items;
      arr.forEach((item) => {
        const norm = normalizeEntry(item);
        if (norm) {
          if (opts.bumpTimestamps) norm.updatedAt = Math.max(now, norm.updatedAt);
          delete nextTomb[norm.isoDate];
          nextEntries[norm.isoDate] = norm;
        }
      });
    } else if (p.settings == null) {
      return { ok: false, error: 'Thiếu trường entries hoặc settings nhật ký' };
    }

    // Preserve tombstones for previously local entries that are not in imported backup
    Object.keys(data.entries || {}).forEach((iso) => {
      if (!nextEntries[iso]) {
        nextTomb[iso] = Math.max(now, num(nextTomb[iso]));
      }
    });

    const prevSettingsUpdatedAt = num(p.settingsUpdatedAt);
    data = {
      version: 1,
      settings: normalizeSettings(p.settings),
      settingsUpdatedAt: opts.bumpTimestamps ? Math.max(now, prevSettingsUpdatedAt) : prevSettingsUpdatedAt,
      tombstones: nextTomb,
      entries: nextEntries
    };

    save({ kind: 'import' }, true);
    return {
      ok: true,
      count: Object.keys(nextEntries).length
    };
  }

  function reset(opts = {}) {
    const now = Date.now();
    if (opts && opts.hard) {
      data = defaultData();
      persist();
      notify({ kind: 'reset' });
      notifyRemindersUpdated();
      return;
    }
    const tomb = data.tombstones || {};
    Object.keys(data.entries || {}).forEach((iso) => {
      tomb[iso] = Math.max(now, num(data.entries[iso]?.updatedAt) + 1);
    });
    data = defaultData();
    data.tombstones = tomb;
    data.settingsUpdatedAt = now;
    save({ kind: 'reset' }, true);
  }

  function _setStorage(st) {
    memStore = st || null;
  }

  load();

  const api = {
    JOURNAL_KEY,
    EVENT_NAME,
    MOOD_LEVELS,
    defaultSettings,
    getSettings,
    updateSettings,
    getEntry,
    isWritten,
    saveEntry,
    deleteEntry,
    listEntries,
    getStats,
    computeDaySummary,
    carryOverUnfinishedGoals,
    mergeRemote,
    getSyncSnapshot,
    exportData,
    importData,
    load,
    reset,
    _setStorage,
    _isValidIsoDate: isValidIsoDate
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.StudyOSJournal = api;
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
