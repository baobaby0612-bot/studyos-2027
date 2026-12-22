/* ============================================================================
   StudyOS 2027 — Widget Cloud Bridge (widget_snapshot / widget_actions)
   Tầng cầu nối dữ liệu gọn nhẹ (< 100 KB) giữa StudyOS Web & App Android
============================================================================ */
(function (root) {
  'use strict';

  const SCHEMA_VERSION = 1;
  const MAX_SNAPSHOT_BYTES = 100 * 1024;
  const MAX_APPLIED_ACTION_IDS = 100;

  const DEFAULT_DASHBOARD_MODULES = ['countdown', 'goals', 'schedule', 'journal'];
  const VALID_DASHBOARD_MODULES = new Set(DEFAULT_DASHBOARD_MODULES);
  const VALID_PREVIEW_TYPES = new Set(['goals', 'schedule', 'week', 'dashboard']);
  const VALID_PREVIEW_SIZES = new Set(['small', 'medium', 'large']);
  const VALID_WEEK_LAYOUT_MODES = new Set(['list_columns', 'session_grid']);
  const VALID_WEEK_THEMES = new Set(['dark_pastel', 'forest_dark', 'material_you']);

  function getGlobalState(opts) {
    if (opts && opts.state) return opts.state;
    if (typeof state !== 'undefined' && state) return state;
    if (typeof root !== 'undefined' && root.state) return root.state;
    return null;
  }

  function getJournalStore(opts) {
    if (opts && opts.journalStore) return opts.journalStore;
    if (typeof root !== 'undefined' && root.StudyOSJournal) return root.StudyOSJournal;
    return null;
  }

  function getSchoolPeriodsList(opts) {
    if (opts && Array.isArray(opts.schoolPeriods)) return opts.schoolPeriods;
    if (typeof SCHOOL_PERIODS !== 'undefined' && Array.isArray(SCHOOL_PERIODS)) return SCHOOL_PERIODS;
    if (typeof root !== 'undefined' && Array.isArray(root.SCHOOL_PERIODS)) return root.SCHOOL_PERIODS;
    return [];
  }

  function getSubjectsMap(opts) {
    if (opts && opts.subjects) return opts.subjects;
    if (typeof SUBJECTS !== 'undefined' && SUBJECTS) return SUBJECTS;
    if (typeof root !== 'undefined' && root.SUBJECTS) return root.SUBJECTS;
    return {};
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function toISODateLocal(d) {
    const dt = d instanceof Date ? d : new Date(d);
    if (Number.isNaN(dt.getTime())) {
      const now = new Date();
      return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
    }
    return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
  }

  function addDaysISO(baseISO, deltaDays) {
    const parts = String(baseISO || '').split('-').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) {
      return toISODateLocal(new Date());
    }
    const dt = new Date(parts[0], parts[1] - 1, parts[2] + Number(deltaDays || 0));
    return toISODateLocal(dt);
  }

  function utf8ByteLength(str) {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(str).length;
    }
    if (typeof Buffer !== 'undefined') {
      return Buffer.byteLength(str, 'utf8');
    }
    return unescape(encodeURIComponent(str)).length;
  }

  function trimText(val, maxLen) {
    const s = String(val == null ? '' : val).trim();
    if (!s) return '';
    // Tuyệt đối không cho lọt chuỗi data:image/ hay base64 dài
    if (/^data:[^;]+;base64,/i.test(s)) return '';
    return s.length > maxLen ? s.slice(0, maxLen) : s;
  }

  function normalizeReminderCompact(rem) {
    if (!rem || typeof rem !== 'object') return null;
    const out = { enabled: Boolean(rem.enabled) };
    if (rem.leadMinutes != null && Number.isFinite(Number(rem.leadMinutes))) {
      out.leadMinutes = Math.max(0, Math.min(1440, Math.round(Number(rem.leadMinutes))));
    }
    return out;
  }

  // ================= 1. WIDGET STUDIO SETTINGS =================
  function normalizeWidgetStudioSettings(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    let modules = Array.isArray(src.dashboardModules)
      ? src.dashboardModules.filter((m) => VALID_DASHBOARD_MODULES.has(m))
      : DEFAULT_DASHBOARD_MODULES.slice();
    // Khử trùng lặp giữ nguyên thứ tự
    modules = Array.from(new Set(modules));
    if (!modules.length) modules = ['goals'];

    const previewType = VALID_PREVIEW_TYPES.has(src.previewType) ? src.previewType : 'dashboard';
    const previewSize = VALID_PREVIEW_SIZES.has(src.previewSize) ? src.previewSize : 'large';
    const weekLayoutMode = VALID_WEEK_LAYOUT_MODES.has(src.weekLayoutMode) ? src.weekLayoutMode : 'list_columns';
    const weekTheme = VALID_WEEK_THEMES.has(src.weekTheme) ? src.weekTheme : 'dark_pastel';

    return {
      showSchoolTkb: src.showSchoolTkb !== false,
      showFixedTkb: src.showFixedTkb !== false,
      showTasks: src.showTasks !== false,
      dashboardModules: modules,
      previewType,
      previewSize,
      weekLayoutMode,
      weekTheme,
      compactSchoolPeriods: src.compactSchoolPeriods !== false,
      showFilterChips: src.showFilterChips !== false
    };
  }

  function getWidgetStudioSettings(opts) {
    const st = getGlobalState(opts);
    if (!st) return normalizeWidgetStudioSettings(null);
    if (!st.settings || typeof st.settings !== 'object') st.settings = {};
    const normalized = normalizeWidgetStudioSettings(st.settings.widgetStudio);
    st.settings.widgetStudio = normalized;
    return normalized;
  }

  function saveWidgetStudioSettings(patch, opts) {
    const st = getGlobalState(opts);
    const current = getWidgetStudioSettings(opts);
    const merged = normalizeWidgetStudioSettings({
      ...current,
      ...(patch && typeof patch === 'object' ? patch : {})
    });
    if (st) {
      if (!st.settings || typeof st.settings !== 'object') st.settings = {};
      st.settings.widgetStudio = merged;
      if (!(opts && opts.skipSave) && typeof root.saveState === 'function') {
        root.saveState();
      }
    }
    if (typeof root !== 'undefined' && typeof root.dispatchEvent === 'function' && typeof CustomEvent !== 'undefined') {
      try {
        root.dispatchEvent(new CustomEvent('studyos:widget-settings-changed', { detail: { settings: merged } }));
      } catch {}
    }
    return merged;
  }

  // ================= 2. BUILD WIDGET SNAPSHOT (< 100 KB) =================
  function buildGoalsByDate(st, todayISO, subjects) {
    const goalsByDate = {};
    const allGoals = st && st.goals && typeof st.goals === 'object' ? st.goals : {};
    for (let d = -1; d <= 5; d++) {
      const iso = addDaysISO(todayISO, d);
      const rawList = Array.isArray(allGoals[iso]) ? allGoals[iso] : [];
      goalsByDate[iso] = rawList.slice(0, 8).map((g, idx) => {
        const item = g && typeof g === 'object' ? g : { text: String(g || ''), done: false };
        const linksArr = Array.isArray(item.links) ? item.links.filter(Boolean) : [];
        const link = linksArr[0] || (item.link && typeof item.link === 'object' ? item.link : null);
        const linkCount = linksArr.length > 0 ? linksArr.length : (link ? 1 : 0);
        let subjectColor = '';
        let linkLabel = '';
        if (link) {
          subjectColor = trimText(link.subjectColor || (subjects[link.subjectId] && subjects[link.subjectId].color) || '', 24);
          linkLabel = trimText(link.titleSnapshot || '', 80);
        }
        return {
          id: trimText(item.id || `goal_${iso}_${idx}`, 64),
          text: trimText(item.text || '', 160),
          done: Boolean(item.done),
          subjectColor,
          linkLabel,
          linkCount
        };
      });
    }
    return goalsByDate;
  }

  function buildTasksWindow(st, minISO, maxISO) {
    const rawTasks = Array.isArray(st && st.tasks) ? st.tasks : [];
    const out = [];
    for (let i = 0; i < rawTasks.length; i++) {
      const t = rawTasks[i];
      if (!t || typeof t !== 'object') continue;
      const date = trimText(t.date || '', 16);
      if (!date || date < minISO || date > maxISO) continue;
      const item = {
        id: trimText(t.id || `task_${i}`, 64),
        title: trimText(t.title || 'Việc cần làm', 120),
        date,
        startMin: Number.isFinite(Number(t.startMin)) ? Math.round(Number(t.startMin)) : 480,
        endMin: Number.isFinite(Number(t.endMin)) ? Math.round(Number(t.endMin)) : 540,
        subject: trimText(t.subject || 'other', 32),
        status: trimText(t.status || 'todo', 24)
      };
      const rem = normalizeReminderCompact(t.reminder);
      if (rem) item.reminder = rem;
      out.push(item);
    }
    out.sort((a, b) => (a.date === b.date ? a.startMin - b.startMin : a.date.localeCompare(b.date)));
    return out;
  }

  function buildSchoolDayTasksWindow(st, todayISO) {
    const src = st && st.schoolDayTasks && typeof st.schoolDayTasks === 'object' ? st.schoolDayTasks : {};
    const out = {};
    const minISO = addDaysISO(todayISO, -1);
    const maxISO = addDaysISO(todayISO, 5);

    for (const [key, dayVal] of Object.entries(src)) {
      if (!dayVal) continue;

      // Định dạng chuẩn của app.js: "${isoDate}_${periodId}" (VD: "2026-12-16_s3")
      const slotMatch = /^(\d{4}-\d{2}-\d{2})_([a-zA-Z0-9]+)$/.exec(key);
      if (slotMatch) {
        const iso = slotMatch[1];
        const periodId = slotMatch[2];
        if (iso < minISO || iso > maxISO) continue;
        if (Array.isArray(dayVal)) {
          const cleaned = dayVal.slice(0, 12).map((x, idx) => {
            if (typeof x === 'string') {
              const text = trimText(x, 100);
              return text ? { id: `st_${idx}`, tag: '', text, done: false, period: periodId } : null;
            }
            if (x && typeof x === 'object') {
              const text = trimText(x.text || x.title || x.name || '', 100);
              if (!text) return null;
              return {
                id: trimText(x.id || '', 64),
                tag: trimText(x.tag || '', 24),
                text,
                done: Boolean(x.done),
                period: periodId
              };
            }
            return null;
          }).filter(Boolean);
          if (cleaned.length) out[key] = cleaned;
        }
        continue;
      }

      // Định dạng legacy theo isoDate: "YYYY-MM-DD"
      if (/^\d{4}-\d{2}-\d{2}$/.test(key)) {
        if (key < minISO || key > maxISO) continue;
        if (Array.isArray(dayVal)) {
          const cleaned = dayVal.slice(0, 12).map((x) => {
            if (typeof x === 'string') return { title: trimText(x, 100), done: false };
            if (x && typeof x === 'object') {
              const title = trimText(x.title || x.text || x.name || '', 100);
              if (!title) return null;
              const pVal = x.period != null
                ? (/^\d+$/.test(String(x.period).trim()) ? Number(x.period) : trimText(x.period, 16))
                : undefined;
              return {
                id: trimText(x.id || '', 64),
                tag: trimText(x.tag || '', 24),
                title,
                done: Boolean(x.done),
                period: pVal
              };
            }
            return null;
          }).filter((x) => x && x.title);
          if (cleaned.length) out[key] = cleaned;
        } else if (typeof dayVal === 'object') {
          const cleanedMap = {};
          for (const [k, v] of Object.entries(dayVal)) {
            const text = typeof v === 'string' ? trimText(v, 100) : trimText(v && (v.title || v.text || v.note), 100);
            if (text) cleanedMap[k] = text;
          }
          if (Object.keys(cleanedMap).length) out[key] = cleanedMap;
        }
      }
    }
    return out;
  }

  function buildJournalCompact(journalStore, todayISO) {
    const fallback = {
      reminderEnabled: true,
      reminderTime: '22:00',
      skipIfWritten: true,
      streak: 0,
      writtenDates: []
    };
    if (!journalStore) return fallback;
    try {
      const settings = typeof journalStore.getSettings === 'function' ? journalStore.getSettings() : {};
      const stats = typeof journalStore.getStats === 'function' ? journalStore.getStats(todayISO) : {};
      const writtenDates = [];
      for (let d = -14; d <= 1; d++) {
        const iso = addDaysISO(todayISO, d);
        if (typeof journalStore.isWritten === 'function' && journalStore.isWritten(iso)) {
          writtenDates.push(iso);
        }
      }
      return {
        reminderEnabled: settings.reminderEnabled !== false,
        reminderTime: trimText(settings.reminderTime || '22:00', 8) || '22:00',
        skipIfWritten: settings.skipIfWritten !== false,
        streak: Number(stats.currentStreak) || 0,
        writtenDates
      };
    } catch {
      return fallback;
    }
  }

  function buildWidgetSnapshot(nowOverride, opts) {
    const now = nowOverride instanceof Date
      ? nowOverride
      : (nowOverride != null ? new Date(nowOverride) : new Date());
    const safeNow = Number.isNaN(now.getTime()) ? new Date() : now;
    const todayISO = toISODateLocal(safeNow);

    const st = getGlobalState(opts) || { settings: {} };
    const journalStore = getJournalStore(opts);
    const schoolPeriodsRaw = getSchoolPeriodsList(opts);
    const subjects = getSubjectsMap(opts);
    const studio = getWidgetStudioSettings(opts);

    const schoolPeriods = schoolPeriodsRaw.map((p) => ({
      id: p.id,
      label: trimText(p.label || `Tiết ${p.id}`, 32),
      startMin: Number(p.startMin) || 0,
      endMin: Number(p.endMin) || 0,
      session: trimText(p.session || '', 16)
    }));

    const schoolSchedule = {};
    const rawSchool = st.schoolSchedule && typeof st.schoolSchedule === 'object' ? st.schoolSchedule : {};
    for (const [k, v] of Object.entries(rawSchool)) {
      if (!v || typeof v !== 'object') continue;
      const name = trimText(v.name || '', 60);
      if (!name) continue;
      const entry = { name, kind: trimText(v.kind || 'main', 20) };
      const rem = normalizeReminderCompact(v.reminder);
      if (rem) entry.reminder = rem;
      schoolSchedule[k] = entry;
    }

    const fixedTkb = (Array.isArray(st.fixedTkb) ? st.fixedTkb : []).map((f, idx) => {
      const item = {
        id: trimText(f.id || `tkb_${idx}`, 64),
        dayOfWeek: Number(f.dayOfWeek) || 1,
        startMin: Number(f.startMin) || 480,
        endMin: Number(f.endMin) || 540,
        title: trimText(f.title || 'Lịch cố định', 100),
        subject: trimText(f.subject || 'other', 32)
      };
      const rem = normalizeReminderCompact(f.reminder);
      if (rem) item.reminder = rem;
      return item;
    });

    const remSettings = (st.settings && st.settings.reminders && typeof st.settings.reminders === 'object')
      ? st.settings.reminders
      : {};

    const snapshot = {
      schemaVersion: SCHEMA_VERSION,
      generatedAt: safeNow.getTime(),
      todayISO,
      timezoneOffsetMin: -safeNow.getTimezoneOffset(),
      countdowns: {
        hsgDate: trimText((st.settings && st.settings.hsgDate) || '2027-01-26', 16) || '2027-01-26',
        thptDate: trimText((st.settings && st.settings.thptDate) || '2027-06-11', 16) || '2027-06-11'
      },
      widgetStudio: {
        showSchoolTkb: studio.showSchoolTkb,
        showFixedTkb: studio.showFixedTkb,
        showTasks: studio.showTasks,
        dashboardModules: studio.dashboardModules.slice(),
        weekLayoutMode: studio.weekLayoutMode,
        weekTheme: studio.weekTheme,
        compactSchoolPeriods: studio.compactSchoolPeriods,
        showFilterChips: studio.showFilterChips
      },
      goalsByDate: buildGoalsByDate(st, todayISO, subjects),
      fixedTkb,
      schoolPeriods,
      schoolSchedule,
      schoolDayTasks: buildSchoolDayTasksWindow(st, todayISO),
      tasks: buildTasksWindow(st, addDaysISO(todayISO, -3), addDaysISO(todayISO, 10)),
      journal: buildJournalCompact(journalStore, todayISO),
      reminders: {
        enabled: remSettings.enabled !== false,
        defaultLeadMinutes: Number.isFinite(Number(remSettings.defaultLeadMinutes)) ? Number(remSettings.defaultLeadMinutes) : 15,
        schoolDefaultEnabled: Boolean(remSettings.schoolDefaultEnabled),
        notifyTasks: remSettings.notifyTasks !== false,
        notifyFixedTkb: remSettings.notifyFixedTkb !== false
      }
    };

    // Guard kích thước < 100 KB
    let serialized = JSON.stringify(snapshot);
    if (utf8ByteLength(serialized) > MAX_SNAPSHOT_BYTES) {
      snapshot.tasks = buildTasksWindow(st, addDaysISO(todayISO, -1), addDaysISO(todayISO, 6));
      serialized = JSON.stringify(snapshot);
    }
    while (utf8ByteLength(serialized) > MAX_SNAPSHOT_BYTES && snapshot.tasks.length > 0) {
      snapshot.tasks.pop();
      serialized = JSON.stringify(snapshot);
    }

    return snapshot;
  }

  // ================= 3. APPLY INCOMING WIDGET ACTIONS (IDEMPOTENT) =================
  function resolveSlotKey(act) {
    const rawKey = trimText(act.slotKey || '', 40);
    const m = /^(\d{4}-\d{2}-\d{2})_([a-zA-Z0-9]+)$/.exec(rawKey);
    if (m) return { slotKey: rawKey, isoDate: m[1], periodId: m[2] };
    const isoDate = trimText(act.isoDate || '', 16);
    const periodId = trimText(act.periodId || '', 16);
    if (/^\d{4}-\d{2}-\d{2}$/.test(isoDate) && /^[a-zA-Z0-9]+$/.test(periodId)) {
      return { slotKey: `${isoDate}_${periodId}`, isoDate, periodId };
    }
    return null;
  }

  function applyIncomingWidgetActions(actionsDoc, opts) {
    const result = { appliedCount: 0, appliedIds: [], changedDates: [] };
    if (!actionsDoc || !Array.isArray(actionsDoc.actions) || !actionsDoc.actions.length) {
      return result;
    }

    const st = getGlobalState(opts);
    if (!st) return result;
    if (!st.settings || typeof st.settings !== 'object') st.settings = {};
    if (!st.goals || typeof st.goals !== 'object') st.goals = {};
    if (!Array.isArray(st.tasks)) st.tasks = [];
    if (!st.schoolDayTasks || typeof st.schoolDayTasks !== 'object') st.schoolDayTasks = {};

    const appliedList = Array.isArray(st.settings.appliedWidgetActionIds)
      ? st.settings.appliedWidgetActionIds.map(String)
      : [];
    const appliedSet = new Set(appliedList);
    const changedDateSet = new Set();

    const markApplied = (actId, dateStr) => {
      appliedSet.add(actId);
      appliedList.push(actId);
      result.appliedIds.push(actId);
      result.appliedCount += 1;
      if (dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        changedDateSet.add(dateStr);
      }
    };

    for (let i = 0; i < actionsDoc.actions.length; i++) {
      const act = actionsDoc.actions[i];
      if (!act || typeof act !== 'object') continue;
      const actId = trimText(act.id || '', 80);
      if (!actId || appliedSet.has(actId)) continue;

      if (act.type === 'toggle_goal') {
        const isoDate = trimText(act.isoDate || '', 16);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) continue;

        let list = null;
        if (root.StudyOSGoalsLink && typeof root.StudyOSGoalsLink.normalizeGoalsForDate === 'function' && !(opts && opts.state)) {
          list = root.StudyOSGoalsLink.normalizeGoalsForDate(isoDate);
        } else {
          if (!Array.isArray(st.goals[isoDate])) {
            st.goals[isoDate] = [
              { id: `goal_${isoDate}_0`, text: '', done: false, link: null },
              { id: `goal_${isoDate}_1`, text: '', done: false, link: null },
              { id: `goal_${isoDate}_2`, text: '', done: false, link: null }
            ];
          }
          list = st.goals[isoDate];
        }

        let target = null;
        if (act.goalId) {
          target = list.find((g) => g && g.id === act.goalId) || null;
        }
        if (!target && Number.isInteger(act.goalIndex) && act.goalIndex >= 0 && act.goalIndex < list.length) {
          target = list[act.goalIndex];
        }

        if (target && typeof target === 'object') {
          target.done = Boolean(act.done);
          markApplied(actId, isoDate);
        }
      } else if (act.type === 'toggle_task_status') {
        const taskId = trimText(act.taskId || (act.payload && act.payload.taskId) || '', 64);
        if (!taskId) continue;
        const target = st.tasks.find((t) => t && t.id === taskId);
        if (!target) continue;
        const nextStatus = trimText(act.status || (act.done === true ? 'done' : act.done === false ? 'todo' : ''), 24)
          || (target.status === 'done' ? 'todo' : 'done');
        target.status = nextStatus;
        markApplied(actId, target.date || '');
      } else if (act.type === 'upsert_task') {
        const src = (act.task && typeof act.task === 'object')
          ? act.task
          : ((act.payload && typeof act.payload === 'object') ? act.payload : act);
        const taskId = trimText(src.id || act.taskId || '', 64);
        if (!taskId) continue;

        const existing = st.tasks.find((t) => t && t.id === taskId) || null;
        if (existing) {
          if (src.title != null) {
            const title = trimText(src.title, 160);
            if (title) existing.title = title;
          }
          if (src.date != null) {
            const d = trimText(src.date, 16);
            if (/^\d{4}-\d{2}-\d{2}$/.test(d)) existing.date = d;
          }
          if (src.startMin != null && Number.isFinite(Number(src.startMin))) {
            existing.startMin = Math.max(0, Math.min(1440, Math.round(Number(src.startMin))));
          }
          if (src.endMin != null && Number.isFinite(Number(src.endMin))) {
            existing.endMin = Math.max(0, Math.min(1440, Math.round(Number(src.endMin))));
          }
          if (src.subject != null) {
            existing.subject = trimText(src.subject, 32) || existing.subject || 'other';
          }
          if (src.status != null) {
            existing.status = trimText(src.status, 24) || existing.status || 'todo';
          }
          if (src.notes !== undefined) {
            existing.notes = src.notes == null ? '' : String(src.notes);
          }
          if (src.reminder !== undefined) {
            existing.reminder = src.reminder === null
              ? null
              : (normalizeReminderCompact(src.reminder) || existing.reminder);
          }
          markApplied(actId, existing.date || '');
        } else {
          const date = trimText(src.date || '', 16);
          if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
          const startMin = Number.isFinite(Number(src.startMin))
            ? Math.max(0, Math.min(1440, Math.round(Number(src.startMin))))
            : 480;
          const endMinRaw = Number.isFinite(Number(src.endMin))
            ? Math.max(0, Math.min(1440, Math.round(Number(src.endMin))))
            : Math.min(1440, startMin + 60);
          const endMin = Math.max(startMin + 5, endMinRaw);
          const newTask = {
            id: taskId,
            title: trimText(src.title || 'Việc cần làm', 160) || 'Việc cần làm',
            date,
            startMin,
            endMin,
            subject: trimText(src.subject || 'other', 32) || 'other',
            status: trimText(src.status || 'todo', 24) || 'todo',
            notes: src.notes == null ? '' : String(src.notes),
            lessonLinks: [],
            attachments: []
          };
          const rem = normalizeReminderCompact(src.reminder);
          if (rem) newTask.reminder = rem;
          st.tasks.push(newTask);
          markApplied(actId, date);
        }
      } else if (act.type === 'delete_task') {
        const taskId = trimText(act.taskId || (act.payload && act.payload.taskId) || '', 64);
        if (!taskId) continue;
        const idx = st.tasks.findIndex((t) => t && t.id === taskId);
        if (idx !== -1) {
          const removedDate = st.tasks[idx]?.date || '';
          st.tasks.splice(idx, 1);
          markApplied(actId, removedDate);
        }
      } else if (act.type === 'add_school_day_task') {
        const slot = resolveSlotKey(act);
        if (!slot) continue;
        const src = (act.item && typeof act.item === 'object')
          ? act.item
          : ((act.payload && typeof act.payload === 'object') ? act.payload : act);
        const text = trimText(src.text || src.title || '', 200);
        if (!text) continue;
        const itemId = trimText(src.id || act.itemId || '', 64) || `st_${actId}`;
        const tag = trimText(src.tag || 'BTVN', 24) || 'BTVN';
        const done = Boolean(src.done);

        if (!Array.isArray(st.schoolDayTasks[slot.slotKey])) {
          st.schoolDayTasks[slot.slotKey] = [];
        }
        const list = st.schoolDayTasks[slot.slotKey];
        if (!list.some((x) => x && x.id === itemId)) {
          list.push({ id: itemId, tag, text, done });
        }
        markApplied(actId, slot.isoDate);
      } else if (act.type === 'toggle_school_day_task') {
        const slot = resolveSlotKey(act);
        if (!slot) continue;
        const list = Array.isArray(st.schoolDayTasks[slot.slotKey]) ? st.schoolDayTasks[slot.slotKey] : null;
        if (!list || !list.length) continue;
        const itemId = trimText(act.itemId || (act.payload && act.payload.itemId) || '', 64);
        let target = itemId ? list.find((x) => x && x.id === itemId) : null;
        if (!target && Number.isInteger(act.itemIndex) && act.itemIndex >= 0 && act.itemIndex < list.length) {
          target = list[act.itemIndex];
        }
        if (!target) continue;
        target.done = act.done !== undefined ? Boolean(act.done) : !target.done;
        markApplied(actId, slot.isoDate);
      } else if (act.type === 'delete_school_day_task') {
        const slot = resolveSlotKey(act);
        if (!slot) continue;
        const list = Array.isArray(st.schoolDayTasks[slot.slotKey]) ? st.schoolDayTasks[slot.slotKey] : null;
        if (!list || !list.length) continue;
        const itemId = trimText(act.itemId || (act.payload && act.payload.itemId) || '', 64);
        if (!itemId) continue;
        const nextList = list.filter((x) => x && x.id !== itemId);
        if (nextList.length !== list.length) {
          if (nextList.length) st.schoolDayTasks[slot.slotKey] = nextList;
          else delete st.schoolDayTasks[slot.slotKey];
          markApplied(actId, slot.isoDate);
        }
      }
    }

    if (result.appliedCount > 0) {
      // Giữ tối đa 100 ID gần nhất
      st.settings.appliedWidgetActionIds = appliedList.slice(-MAX_APPLIED_ACTION_IDS);
      result.changedDates = Array.from(changedDateSet);

      if (!(opts && opts.skipSave) && typeof root.saveState === 'function') {
        root.saveState();
      }
      if (!(opts && opts.skipRender)) {
        try {
          if (typeof root.renderCalendar === 'function') root.renderCalendar();
          if (typeof root.renderTodayDashboard === 'function') root.renderTodayDashboard();
          if (root.StudyOSJournalUI && typeof root.StudyOSJournalUI.render === 'function') {
            root.StudyOSJournalUI.render();
          }
        } catch {}
      }
    }

    return result;
  }

  const api = {
    SCHEMA_VERSION,
    MAX_SNAPSHOT_BYTES,
    MAX_APPLIED_ACTION_IDS,
    DEFAULT_DASHBOARD_MODULES,
    normalizeWidgetStudioSettings,
    getWidgetStudioSettings,
    saveWidgetStudioSettings,
    buildWidgetSnapshot,
    applyIncomingWidgetActions,
    utf8ByteLength
  };

  root.StudyOSWidgetBridge = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
