/* ============================================================================
   StudyOS 2027 — Hệ thống Thông báo Lịch học PWA (reminders.js)
   Exposes: window.StudyOSReminders (cùng module.exports cho Node unit test)
   ============================================================================ */
(function (root) {
  const FIRED_KEY = 'studyos_reminders_fired_v1';
  const GRACE_AFTER_START_MS = 5 * 60 * 1000;
  const CHECK_INTERVAL_MS = 15000;
  const SNOOZE_MS = 5 * 60 * 1000;
  const FIRED_RETENTION_MS = 24 * 60 * 60 * 1000;
  const BANNER_AUTO_HIDE_MS = 60000;
  const PRESET_LEAD_MINUTES = [0, 5, 10, 15, 30, 60];

  const DEFAULT_REMINDER_SETTINGS = {
    enabled: true,
    defaultLeadMinutes: 15,
    soundEnabled: true,
    soundVolume: 65,
    schoolDefaultEnabled: false,
    notifyTasks: true,
    notifyFixedTkb: true
  };

  let swRegistration = null;
  let checkTimer = null;
  let initialized = false;
  let snoozedQueue = [];

  function getGlobalState() {
    if (typeof state !== 'undefined' && state) return state;
    if (root && root.state) return root.state;
    return null;
  }

  function getSubjectsMap() {
    if (typeof SUBJECTS !== 'undefined' && SUBJECTS) return SUBJECTS;
    if (root && root.SUBJECTS) return root.SUBJECTS;
    return {};
  }

  function getSchoolPeriodsList() {
    if (typeof SCHOOL_PERIODS !== 'undefined' && Array.isArray(SCHOOL_PERIODS)) return SCHOOL_PERIODS;
    if (root && Array.isArray(root.SCHOOL_PERIODS)) return root.SCHOOL_PERIODS;
    return [];
  }

  function safeSaveState() {
    if (typeof saveState === 'function') saveState();
    else if (root && typeof root.saveState === 'function') root.saveState();
  }

  function safeToast(msg) {
    if (typeof showToast === 'function') showToast(msg);
    else if (root && typeof root.showToast === 'function') root.showToast(msg);
  }

  function safeEscapeHtml(str) {
    if (typeof escapeHtml === 'function') return escapeHtml(str);
    if (root && typeof root.escapeHtml === 'function') return root.escapeHtml(str);
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getStorage() {
    try {
      if (typeof localStorage !== 'undefined' && localStorage) return localStorage;
      if (root && root.localStorage) return root.localStorage;
    } catch {}
    return null;
  }

  function clampLeadMinutes(val, fallback = 15) {
    if (val === null || val === undefined || val === '') return fallback;
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(0, Math.min(720, Math.round(n)));
  }

  function clampVolume(val, fallback = 65) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(0, Math.min(100, Math.round(n)));
  }

  function localFormatDateISO(d) {
    if (typeof formatDateISO === 'function') return formatDateISO(d);
    if (root && typeof root.formatDateISO === 'function') return root.formatDateISO(d);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function localParseDateISO(str) {
    if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return null;
    const [y, m, d] = str.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    if (Number.isNaN(dt.getTime())) return null;
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
    return dt;
  }

  function localMinToTimeStr(m) {
    if (typeof minToTimeStr === 'function') return minToTimeStr(m);
    if (root && typeof root.minToTimeStr === 'function') return root.minToTimeStr(m);
    const mins = Math.max(0, Math.round(Number(m) || 0));
    const h = Math.floor(mins / 60);
    const mm = mins % 60;
    return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }

  function ensureReminderSettings() {
    const st = getGlobalState();
    const raw = (st && st.settings && typeof st.settings.reminders === 'object' && st.settings.reminders)
      ? st.settings.reminders
      : {};

    const normalized = {
      enabled: typeof raw.enabled === 'boolean' ? raw.enabled : DEFAULT_REMINDER_SETTINGS.enabled,
      defaultLeadMinutes: clampLeadMinutes(raw.defaultLeadMinutes, DEFAULT_REMINDER_SETTINGS.defaultLeadMinutes),
      soundEnabled: typeof raw.soundEnabled === 'boolean' ? raw.soundEnabled : DEFAULT_REMINDER_SETTINGS.soundEnabled,
      soundVolume: clampVolume(raw.soundVolume, DEFAULT_REMINDER_SETTINGS.soundVolume),
      schoolDefaultEnabled: typeof raw.schoolDefaultEnabled === 'boolean' ? raw.schoolDefaultEnabled : DEFAULT_REMINDER_SETTINGS.schoolDefaultEnabled,
      notifyTasks: typeof raw.notifyTasks === 'boolean' ? raw.notifyTasks : DEFAULT_REMINDER_SETTINGS.notifyTasks,
      notifyFixedTkb: typeof raw.notifyFixedTkb === 'boolean' ? raw.notifyFixedTkb : DEFAULT_REMINDER_SETTINGS.notifyFixedTkb
    };

    if (st) {
      if (!st.settings || typeof st.settings !== 'object') st.settings = {};
      st.settings.reminders = normalized;
    }
    return normalized;
  }

  function resolveItemReminder(kind, item, settingsOverride) {
    const cfg = settingsOverride ? { ...DEFAULT_REMINDER_SETTINGS, ...settingsOverride } : ensureReminderSettings();
    const defaultMins = clampLeadMinutes(cfg.defaultLeadMinutes, 15);
    const rem = item && typeof item.reminder === 'object' ? item.reminder : null;

    if (!cfg.enabled) {
      return {
        enabled: false,
        minutesBefore: defaultMins,
        isCustom: false,
        isOverriddenOff: true
      };
    }

    if (kind === 'school') {
      if (rem && rem.enabled === true) {
        const hasCustomNum = rem.minutesBefore !== null && rem.minutesBefore !== undefined && rem.minutesBefore !== '' && Number.isFinite(Number(rem.minutesBefore));
        const mins = hasCustomNum ? clampLeadMinutes(rem.minutesBefore, defaultMins) : defaultMins;
        return {
          enabled: true,
          minutesBefore: mins,
          isCustom: hasCustomNum && mins !== defaultMins,
          isOverriddenOff: false
        };
      }
      if (rem && rem.enabled === false) {
        return {
          enabled: false,
          minutesBefore: defaultMins,
          isCustom: false,
          isOverriddenOff: true
        };
      }
      if (cfg.schoolDefaultEnabled === true) {
        return {
          enabled: true,
          minutesBefore: defaultMins,
          isCustom: false,
          isOverriddenOff: false
        };
      }
      return {
        enabled: false,
        minutesBefore: defaultMins,
        isCustom: false,
        isOverriddenOff: false
      };
    }

    if (kind === 'task' && !cfg.notifyTasks) {
      return { enabled: false, minutesBefore: defaultMins, isCustom: false, isOverriddenOff: true };
    }
    if (kind === 'fixed' && !cfg.notifyFixedTkb) {
      return { enabled: false, minutesBefore: defaultMins, isCustom: false, isOverriddenOff: true };
    }

    if (rem && rem.enabled === false) {
      return {
        enabled: false,
        minutesBefore: defaultMins,
        isCustom: false,
        isOverriddenOff: true
      };
    }

    if (rem && rem.minutesBefore !== null && rem.minutesBefore !== undefined && rem.minutesBefore !== '' && Number.isFinite(Number(rem.minutesBefore))) {
      const mins = clampLeadMinutes(rem.minutesBefore, defaultMins);
      return {
        enabled: true,
        minutesBefore: mins,
        isCustom: mins !== defaultMins,
        isOverriddenOff: false
      };
    }

    return {
      enabled: true,
      minutesBefore: defaultMins,
      isCustom: false,
      isOverriddenOff: false
    };
  }

  function getPickerState(kind, reminderObj, settingsOverride) {
    const cfg = settingsOverride ? { ...DEFAULT_REMINDER_SETTINGS, ...settingsOverride } : ensureReminderSettings();
    const defaultMins = clampLeadMinutes(cfg.defaultLeadMinutes, 15);
    const rem = reminderObj && typeof reminderObj === 'object' ? reminderObj : null;
    let customMin = kind === 'school' ? 10 : 25;
    let mode = 'inherit';

    if (!rem) {
      mode = 'inherit';
    } else if (rem.enabled === false) {
      mode = 'off';
    } else if (rem.minutesBefore === null || rem.minutesBefore === undefined || rem.minutesBefore === '') {
      if (kind === 'school' && rem.enabled === true) {
        customMin = defaultMins;
        mode = PRESET_LEAD_MINUTES.includes(defaultMins) ? String(defaultMins) : 'custom';
      } else {
        mode = 'inherit';
      }
    } else {
      const mins = clampLeadMinutes(rem.minutesBefore, defaultMins);
      customMin = mins;
      mode = PRESET_LEAD_MINUTES.includes(mins) ? String(mins) : 'custom';
    }

    return {
      mode,
      customMin,
      isCustom: mode === 'custom',
      defaultMins,
      cfg
    };
  }

  function buildReminderPickerOptionsHtml(kind, currentReminder, settingsOverride) {
    const st = getPickerState(kind, currentReminder, settingsOverride);
    const defaultMins = st.defaultMins;
    const cfg = st.cfg;
    const rem = currentReminder && typeof currentReminder === 'object' ? currentReminder : null;

    const inheritLabel = kind === 'school'
      ? (cfg.schoolDefaultEnabled ? `Mặc định tiết trường (${defaultMins}p)` : 'Tắt (mặc định tiết trường)')
      : `Mặc định (${defaultMins}p)`;

    const options = [{ value: 'inherit', label: inheritLabel }];
    if (kind !== 'school' || cfg.schoolDefaultEnabled || (rem && rem.enabled === false)) {
      options.push({
        value: 'off',
        label: kind === 'school' ? 'Tắt nhắc tiết này' : 'Tắt nhắc lịch này'
      });
    }

    PRESET_LEAD_MINUTES.forEach((m) => {
      options.push({
        value: String(m),
        label: m === 0 ? 'Đúng giờ bắt đầu (0p)' : `Trước ${m} phút`
      });
    });
    options.push({ value: 'custom', label: 'Tùy chỉnh số phút...' });

    return options.map((opt) => (
      `<option value="${safeEscapeHtml(opt.value)}"${opt.value === st.mode ? ' selected' : ''}>${safeEscapeHtml(opt.label)}</option>`
    )).join('');
  }

  function syncPickerDom(selectEl, customInputWrapEl, customInputEl, kind, reminderObj) {
    if (!selectEl) return;
    const st = getPickerState(kind, reminderObj);
    selectEl.innerHTML = buildReminderPickerOptionsHtml(kind, reminderObj);
    selectEl.value = st.mode;
    if (customInputEl) {
      customInputEl.value = String(st.customMin);
    }
    if (customInputWrapEl) {
      customInputWrapEl.classList.toggle('hidden', !st.isCustom);
    }
  }

  function readPickerDom(selectEl, customInputEl, kind) {
    if (!selectEl) return undefined;
    const val = String(selectEl.value || 'inherit');
    if (val === 'inherit') return undefined;
    if (val === 'off') return { enabled: false };

    const cfg = ensureReminderSettings();
    const defaultMins = clampLeadMinutes(cfg.defaultLeadMinutes, 15);
    const fallbackCustom = kind === 'school' ? 10 : defaultMins;

    if (val === 'custom') {
      const rawStr = customInputEl ? String(customInputEl.value).trim() : '';
      const num = rawStr === '' ? fallbackCustom : Number(rawStr);
      const mins = Number.isFinite(num) ? Math.max(0, Math.min(720, Math.round(num))) : fallbackCustom;
      return { enabled: true, minutesBefore: mins };
    }

    const num = Number(val);
    if (Number.isFinite(num)) {
      const mins = Math.max(0, Math.min(720, Math.round(num)));
      return { enabled: true, minutesBefore: mins };
    }
    return undefined;
  }

  function formatReminderBadgeText(kind, item, settingsOverride) {
    const cfg = settingsOverride ? { ...DEFAULT_REMINDER_SETTINGS, ...settingsOverride } : ensureReminderSettings();
    if (!cfg.enabled) return '';
    const defaultMins = clampLeadMinutes(cfg.defaultLeadMinutes, 15);
    const rem = item && typeof item.reminder === 'object' ? item.reminder : null;

    if (kind === 'school') {
      if (rem && rem.enabled === true) {
        const hasNum = rem.minutesBefore !== null && rem.minutesBefore !== undefined && rem.minutesBefore !== '' && Number.isFinite(Number(rem.minutesBefore));
        const mins = hasNum ? clampLeadMinutes(rem.minutesBefore, defaultMins) : defaultMins;
        if (!cfg.schoolDefaultEnabled || mins !== defaultMins) {
          return `🔔${mins}p`;
        }
        return '';
      }
      if (rem && rem.enabled === false && cfg.schoolDefaultEnabled) {
        return '🔕';
      }
      return '';
    }

    if (kind === 'task' && !cfg.notifyTasks) return '';
    if (kind === 'fixed' && !cfg.notifyFixedTkb) return '';

    if (rem && rem.enabled === false) return '🔕';
    if (rem && rem.minutesBefore !== null && rem.minutesBefore !== undefined && rem.minutesBefore !== '' && Number.isFinite(Number(rem.minutesBefore))) {
      const mins = clampLeadMinutes(rem.minutesBefore, defaultMins);
      if (mins !== defaultMins) {
        return `🔔${mins}p`;
      }
    }
    return '';
  }

  function formatReminderReadable(kind, item, settingsOverride) {
    const cfg = settingsOverride ? { ...DEFAULT_REMINDER_SETTINGS, ...settingsOverride } : ensureReminderSettings();
    const defaultMins = clampLeadMinutes(cfg.defaultLeadMinutes, 15);
    const rem = item && typeof item.reminder === 'object' ? item.reminder : null;

    if (!cfg.enabled) return 'Thông báo nhắc lịch tổng đang tắt';
    if (kind === 'task' && !cfg.notifyTasks) return 'Đang tắt nhắc Nhiệm vụ trong cài đặt chung';
    if (kind === 'fixed' && !cfg.notifyFixedTkb) return 'Đang tắt nhắc TKB cố định trong cài đặt chung';

    if (kind === 'school') {
      if (rem && rem.enabled === true) {
        const hasNum = rem.minutesBefore !== null && rem.minutesBefore !== undefined && rem.minutesBefore !== '' && Number.isFinite(Number(rem.minutesBefore));
        const mins = hasNum ? clampLeadMinutes(rem.minutesBefore, defaultMins) : defaultMins;
        return mins === 0 ? 'Báo đúng giờ bắt đầu (0 phút)' : `Báo trước ${mins} phút`;
      }
      if (rem && rem.enabled === false) return 'Đã tắt nhắc riêng cho tiết này';
      if (cfg.schoolDefaultEnabled) return `Báo trước ${defaultMins} phút (mặc định tiết trường)`;
      return 'Tắt (mặc định tiết trường)';
    }

    if (rem && rem.enabled === false) return 'Đã tắt nhắc riêng';
    if (rem && rem.minutesBefore !== null && rem.minutesBefore !== undefined && rem.minutesBefore !== '' && Number.isFinite(Number(rem.minutesBefore))) {
      const mins = clampLeadMinutes(rem.minutesBefore, defaultMins);
      return mins === 0 ? 'Báo đúng giờ bắt đầu (0 phút)' : `Báo trước ${mins} phút`;
    }
    return defaultMins === 0 ? 'Báo đúng giờ bắt đầu (mặc định)' : `Báo trước ${defaultMins} phút (mặc định)`;
  }

  function getScheduleRemindersForDate(isoDate, opts = {}) {
    const st = getGlobalState();
    const dObj = localParseDateISO(isoDate);
    if (!st || !dObj) return [];

    const cfg = ensureReminderSettings();
    const y = dObj.getFullYear();
    const m = dObj.getMonth();
    const d = dObj.getDate();
    const dow = dObj.getDay();
    const includeDisabled = Boolean(opts.includeDisabled);
    const events = [];

    // 1. Nhiệm vụ riêng (state.tasks)
    const tasks = Array.isArray(st.tasks) ? st.tasks : [];
    for (let i = 0; i < tasks.length; i++) {
      const t = tasks[i];
      if (!t || t.date !== isoDate) continue;
      if (t.status === 'done' || t.status === 'canceled') continue;
      const startMin = Number(t.startMin);
      if (!Number.isFinite(startMin)) continue;
      const endMin = Number.isFinite(Number(t.endMin)) ? Number(t.endMin) : startMin + 45;

      const res = resolveItemReminder('task', t, cfg);
      if (!res.enabled && !includeDisabled) continue;

      const eventStartMs = new Date(y, m, d, Math.floor(startMin / 60), startMin % 60, 0, 0).getTime();
      const triggerMs = eventStartMs - res.minutesBefore * 60000;
      const id = String(t.id || `task_${i}`);

      events.push({
        kind: 'task',
        id,
        title: (t.title || '').trim() || 'Nhiệm vụ học tập',
        subject: t.subject || 'other',
        isoDate,
        dayOfWeek: dow,
        startMin,
        endMin,
        leadMinutes: res.minutesBefore,
        enabled: res.enabled,
        isCustom: res.isCustom,
        eventStartMs,
        triggerMs,
        firedKey: `task:${id}:${isoDate}:${startMin}:${res.minutesBefore}`
      });
    }

    // 2. TKB cố định lặp tuần (state.fixedTkb)
    if (st.settings?.showFixedTkb !== false) {
      const fixedList = Array.isArray(st.fixedTkb) ? st.fixedTkb : [];
      for (let i = 0; i < fixedList.length; i++) {
        const f = fixedList[i];
        if (!f || Number(f.dayOfWeek) !== dow) continue;
        const startMin = Number(f.startMin);
        if (!Number.isFinite(startMin)) continue;
        const endMin = Number.isFinite(Number(f.endMin)) ? Number(f.endMin) : startMin + 60;

        const res = resolveItemReminder('fixed', f, cfg);
        if (!res.enabled && !includeDisabled) continue;

        const eventStartMs = new Date(y, m, d, Math.floor(startMin / 60), startMin % 60, 0, 0).getTime();
        const triggerMs = eventStartMs - res.minutesBefore * 60000;
        const id = String(f.id || `fixed_${i}`);

        events.push({
          kind: 'fixed',
          id,
          title: (f.title || '').trim() || 'Lịch TKB cố định',
          subject: f.subject || 'other',
          isoDate,
          dayOfWeek: dow,
          startMin,
          endMin,
          leadMinutes: res.minutesBefore,
          enabled: res.enabled,
          isCustom: res.isCustom,
          eventStartMs,
          triggerMs,
          firedKey: `fixed:${id}:${isoDate}:${startMin}:${res.minutesBefore}`
        });
      }
    }

    // 3. Tiết học trường 12A2 (state.schoolSchedule)
    const periods = getSchoolPeriodsList();
    const schoolMap = (st.schoolSchedule && typeof st.schoolSchedule === 'object') ? st.schoolSchedule : {};
    const schoolDayTasks = (st.schoolDayTasks && typeof st.schoolDayTasks === 'object') ? st.schoolDayTasks : {};

    for (let i = 0; i < periods.length; i++) {
      const p = periods[i];
      if (!p) continue;
      if (p.onlyMonday && dow !== 1) continue;

      const schedKey = `${dow}_${p.id}`;
      const slotCfg = schoolMap[schedKey] || null;
      const dayKey = `${isoDate}_${p.id}`;
      const dayTasks = Array.isArray(schoolDayTasks[dayKey]) ? schoolDayTasks[dayKey] : [];
      const hasName = Boolean(slotCfg && typeof slotCfg.name === 'string' && slotCfg.name.trim());
      if (!hasName && !dayTasks.length) continue;

      const res = resolveItemReminder('school', slotCfg, cfg);
      if (!res.enabled && !includeDisabled) continue;

      const startMin = Number(p.startMin);
      const endMin = Number(p.endMin);
      const eventStartMs = new Date(y, m, d, Math.floor(startMin / 60), startMin % 60, 0, 0).getTime();
      const triggerMs = eventStartMs - res.minutesBefore * 60000;

      const subjectName = hasName ? slotCfg.name.trim() : p.label;
      const activeDayTask = dayTasks.find(x => !x.done);
      const title = activeDayTask
        ? `${subjectName} (${activeDayTask.tag}: ${activeDayTask.text})`
        : `${subjectName} — ${p.label}`;

      events.push({
        kind: 'school',
        id: schedKey,
        periodId: p.id,
        periodLabel: p.label,
        title,
        subject: 'other',
        isoDate,
        dayOfWeek: dow,
        startMin,
        endMin,
        leadMinutes: res.minutesBefore,
        enabled: res.enabled,
        isCustom: res.isCustom,
        eventStartMs,
        triggerMs,
        firedKey: `school:${schedKey}:${isoDate}:${startMin}:${res.minutesBefore}`
      });
    }

    // 4. Nhắc viết Nhật ký cuối ngày (StudyOSJournal)
    const J = (typeof StudyOSJournal !== 'undefined' && StudyOSJournal)
      ? StudyOSJournal
      : (root && root.StudyOSJournal ? root.StudyOSJournal : null);
    const jCfg = J && typeof J.getSettings === 'function' ? J.getSettings() : null;
    if (jCfg && jCfg.reminderEnabled) {
      const remTime = String(jCfg.reminderTime || '22:00');
      const tm = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(remTime);
      const startMin = tm ? (Number(tm[1]) * 60 + Number(tm[2])) : (22 * 60);
      const endMin = Math.min(1440, startMin + 30);
      const written = typeof J.isWritten === 'function' ? Boolean(J.isWritten(isoDate)) : false;
      const skipBecauseWritten = Boolean(jCfg.skipIfWritten && written);
      const enabled = Boolean(cfg.enabled && !skipBecauseWritten);

      if (enabled || includeDisabled) {
        const eventStartMs = new Date(y, m, d, Math.floor(startMin / 60), startMin % 60, 0, 0).getTime();
        events.push({
          kind: 'journal',
          id: 'daily_journal',
          title: 'Viết Nhật ký cuối ngày',
          subject: 'other',
          isoDate,
          dayOfWeek: dow,
          startMin,
          endMin,
          leadMinutes: 0,
          enabled,
          isWritten: written,
          skipIfWritten: Boolean(jCfg.skipIfWritten),
          reminderTime: remTime,
          eventStartMs,
          triggerMs: eventStartMs,
          firedKey: `journal:${isoDate}:${remTime}`
        });
      }
    }

    events.sort((a, b) => a.triggerMs - b.triggerMs || a.eventStartMs - b.eventStartMs);
    return events;
  }

  function pruneFiredMap(map, nowMs = Date.now()) {
    if (!map || typeof map !== 'object') return { map: {}, changed: false };
    const yesterdayISO = localFormatDateISO(new Date(nowMs - 86400000));
    const cleaned = {};
    let changed = false;

    const keys = Object.keys(map);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      const ts = Number(map[k]);
      if (!Number.isFinite(ts) || ts <= 0) {
        changed = true;
        continue;
      }
      if (nowMs - ts > FIRED_RETENTION_MS) {
        changed = true;
        continue;
      }
      const dateMatch = k.match(/:(\d{4}-\d{2}-\d{2}):/);
      if (dateMatch && dateMatch[1] < yesterdayISO) {
        changed = true;
        continue;
      }
      cleaned[k] = ts;
    }

    return { map: cleaned, changed };
  }

  function loadFiredMap(nowMs = Date.now()) {
    const storage = getStorage();
    if (!storage) return {};
    try {
      const raw = storage.getItem(FIRED_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      const { map, changed } = pruneFiredMap(parsed, nowMs);
      if (changed) saveFiredMap(map);
      return map;
    } catch {
      return {};
    }
  }

  function saveFiredMap(map) {
    const storage = getStorage();
    if (!storage) return;
    try {
      storage.setItem(FIRED_KEY, JSON.stringify(map || {}));
    } catch {}
  }

  function isEventFired(firedKey, nowMs = Date.now()) {
    const map = loadFiredMap(nowMs);
    return Boolean(map[firedKey]);
  }

  function playReminderChime() {
    const cfg = ensureReminderSettings();
    if (!cfg.soundEnabled) return;
    const AudioCtx = (typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext))
      || (root && (root.AudioContext || root.webkitAudioContext));
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        ctx.resume().catch(() => {});
      }
      const vol = Math.max(0.01, (clampVolume(cfg.soundVolume, 65) / 100) * 0.16);
      const notes = [587.33, 783.99, 987.77];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const start = ctx.currentTime + i * 0.18;
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(vol, start + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0008, start + 1.05);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 1.1);
      });
      setTimeout(() => {
        try { if (typeof ctx.close === 'function') ctx.close(); } catch {}
      }, 2200);
    } catch {}
  }

  function formatEventTimePhrase(ev, nowMs = Date.now(), isTest = false) {
    if (isTest) {
      return `Thông báo hoạt động tốt! Cấu hình mặc định hiện tại: báo trước ${ev.leadMinutes} phút.`;
    }
    const timeStr = ev.reminderTime || localMinToTimeStr(ev.startMin);
    const timeRange = `${localMinToTimeStr(ev.startMin)}–${localMinToTimeStr(ev.endMin)}`;
    const diffMin = Math.ceil((ev.eventStartMs - nowMs) / 60000);
    if (ev.kind === 'journal') {
      if (diffMin > 1) return `Còn ${diffMin} phút nữa · Mốc ${timeStr}`;
      if (diffMin === 1) return `Còn 1 phút nữa · Mốc ${timeStr}`;
      return `Đã đến giờ tổng kết ngày & viết Nhật ký! · ${timeStr}`;
    }
    if (diffMin > 1) return `Còn ${diffMin} phút nữa · ${timeRange}`;
    if (diffMin === 1) return `Còn 1 phút nữa · ${timeRange}`;
    return `Đến giờ học ngay bây giờ! · ${timeRange}`;
  }

  function sendOsNotification(title, body, tag, data) {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false;
    const options = {
      body,
      tag,
      renotify: true,
      data: data || {}
    };

    if (swRegistration && typeof swRegistration.showNotification === 'function') {
      swRegistration.showNotification(title, options).catch(() => {
        try { new Notification(title, options); } catch {}
      });
      return true;
    }

    if (typeof navigator !== 'undefined' && navigator.serviceWorker && navigator.serviceWorker.ready) {
      navigator.serviceWorker.ready
        .then((reg) => {
          if (reg && typeof reg.showNotification === 'function') {
            swRegistration = reg;
            return reg.showNotification(title, options);
          }
          try { new Notification(title, options); } catch {}
        })
        .catch(() => {
          try { new Notification(title, options); } catch {}
        });
      return true;
    }

    try {
      const n = new Notification(title, options);
      n.onclick = () => {
        try { window.focus(); } catch {}
        handleNotificationNavigation(data);
        n.close();
      };
      return true;
    } catch {
      return false;
    }
  }

  function handleNotificationNavigation(payload) {
    if (!payload) return;
    if (payload.kind === 'journal') {
      const openFn = (typeof window !== 'undefined' && typeof window.openJournalForDate === 'function')
        ? window.openJournalForDate
        : (root && typeof root.openJournalForDate === 'function' ? root.openJournalForDate : null);
      if (openFn) {
        openFn(payload.isoDate);
      } else if (typeof window !== 'undefined' && typeof window.switchTab === 'function') {
        window.switchTab('today');
      } else if (typeof switchTab === 'function') {
        switchTab('today');
      }
      return;
    }
    if (payload.isoDate && typeof jumpCalendarToDate === 'function') {
      jumpCalendarToDate(payload.isoDate);
    } else if (typeof window !== 'undefined' && typeof window.switchTab === 'function') {
      window.switchTab('calendar');
    }

    setTimeout(() => {
      if (payload.kind === 'task' && payload.id && typeof openTaskViewModal === 'function') {
        openTaskViewModal(payload.id);
      } else if (payload.kind === 'school' && payload.isoDate && payload.periodId && typeof openSchoolSlotModal === 'function') {
        openSchoolSlotModal(payload.isoDate, payload.dayOfWeek, payload.periodId);
      } else if (payload.kind === 'fixed' && typeof openTkbModal === 'function') {
        openTkbModal();
      }
    }, 60);
  }

  function handleStartFocusFromReminder(ev, isTest = false) {
    const st = getGlobalState();
    const taskExists = Boolean(
      !isTest &&
      ev &&
      ev.kind === 'task' &&
      ev.id &&
      Array.isArray(st?.tasks) &&
      st.tasks.some((t) => t && t.id === ev.id)
    );
    if (taskExists && typeof window.startFocusForCalendarTask === 'function') {
      window.startFocusForCalendarTask(ev.id);
      return;
    }
    if (typeof window !== 'undefined' && typeof window.switchTab === 'function') {
      window.switchTab('pomodoro');
    } else if (typeof switchTab === 'function') {
      switchTab('pomodoro');
    }
    if (ev && ev.title) {
      safeToast(`Sẵn sàng Focus: ${ev.title}`);
    }
  }

  function ensureBannerStack() {
    if (typeof document === 'undefined' || !document.body) return null;
    let stack = document.getElementById('reminder-banner-stack');
    if (!stack) {
      stack = document.createElement('div');
      stack.id = 'reminder-banner-stack';
      stack.setAttribute('aria-live', 'polite');
      document.body.appendChild(stack);
    }
    return stack;
  }

  function snoozeEvent(ev, delayMs = SNOOZE_MS) {
    if (!ev) return;
    const mins = Math.max(1, Math.round(delayMs / 60000));
    snoozedQueue.push({
      event: { ...ev, isSnoozed: true, snoozeMinutes: mins },
      snoozeUntil: Date.now() + delayMs
    });
    safeToast(`⏰ Đã hẹn báo lại sau ${mins} phút.`);
  }

  function renderFloatingBanner(ev, bodyText, isTest = false) {
    const stack = ensureBannerStack();
    if (!stack) return null;

    while (stack.children.length >= 4) {
      stack.firstElementChild?.remove();
    }

    const subjects = getSubjectsMap();
    const subInfo = subjects[ev.subject] || null;
    const isJournal = !isTest && ev.kind === 'journal';
    const kindLabel = isTest
      ? '🔔 Test thông báo'
      : (isJournal
        ? '📔 Nhắc viết Nhật ký ngày'
        : (ev.kind === 'school' ? '🏫 Tiết trường 12A2' : (ev.kind === 'fixed' ? '📌 TKB cố định' : '📚 Nhắc lịch học')));
    const snoozeMin = Math.max(1, Number(ev.snoozeMinutes) || 5);

    const actionsHtml = isJournal
      ? `
        <button type="button" class="rem-banner-btn primary" data-rem-journal-write>📔 Viết ngay</button>
        <button type="button" class="rem-banner-btn" data-rem-snooze-15>⏰ +15p</button>
      `
      : `
        <button type="button" class="rem-banner-btn primary" data-rem-focus>▶ Focus</button>
        <button type="button" class="rem-banner-btn" data-rem-snooze>⏰ +5p</button>
        <button type="button" class="rem-banner-btn" data-rem-view>📅 Xem</button>
      `;

    const banner = document.createElement('div');
    banner.className = `rem-banner kind-${ev.kind || 'task'}${isTest ? ' is-test' : ''}`;
    banner.innerHTML = `
      <div class="rem-banner-head">
        <div class="rem-banner-info">
          <div class="rem-banner-kicker">
            <span>${safeEscapeHtml(kindLabel)}</span>
            ${subInfo && ev.subject !== 'other' ? `<span class="subject-badge ${safeEscapeHtml(ev.subject)}">${safeEscapeHtml(subInfo.short || subInfo.name)}</span>` : ''}
            ${ev.isSnoozed ? `<span>· Báo lại ${snoozeMin}p</span>` : ''}
          </div>
          <div class="rem-banner-title">${safeEscapeHtml(ev.title)}</div>
          <div class="rem-banner-meta">${safeEscapeHtml(bodyText)}</div>
        </div>
        <button type="button" class="rem-banner-close" data-rem-close title="Đóng thông báo">✕</button>
      </div>
      <div class="rem-banner-actions">${actionsHtml}</div>
    `;

    let autoTimer = null;
    const dismiss = () => {
      if (autoTimer) clearTimeout(autoTimer);
      banner.remove();
    };

    banner.querySelector('[data-rem-close]')?.addEventListener('click', dismiss);
    banner.querySelector('[data-rem-journal-write]')?.addEventListener('click', () => {
      dismiss();
      handleNotificationNavigation({
        kind: 'journal',
        id: ev.id,
        isoDate: ev.isoDate
      });
    });
    banner.querySelector('[data-rem-snooze-15]')?.addEventListener('click', () => {
      dismiss();
      snoozeEvent(ev, 15 * 60000);
    });
    banner.querySelector('[data-rem-focus]')?.addEventListener('click', () => {
      dismiss();
      handleStartFocusFromReminder(ev, isTest);
    });
    banner.querySelector('[data-rem-snooze]')?.addEventListener('click', () => {
      dismiss();
      snoozeEvent(ev, SNOOZE_MS);
    });
    banner.querySelector('[data-rem-view]')?.addEventListener('click', () => {
      dismiss();
      if (isTest) {
        if (typeof window !== 'undefined' && typeof window.switchTab === 'function') window.switchTab('calendar');
        else if (typeof switchTab === 'function') switchTab('calendar');
        return;
      }
      handleNotificationNavigation({
        kind: ev.kind,
        id: ev.id,
        isoDate: ev.isoDate,
        periodId: ev.periodId || null,
        dayOfWeek: ev.dayOfWeek
      });
    });

    autoTimer = setTimeout(dismiss, BANNER_AUTO_HIDE_MS);
    stack.appendChild(banner);
    return banner;
  }

  function deliverReminderNotification(ev, isTest = false) {
    if (!ev) return;
    const nowMs = Date.now();
    const titlePrefix = isTest
      ? '🔔 Test nhắc lịch — StudyOS 2027'
      : (ev.kind === 'journal'
        ? `📔 ${ev.title}`
        : (ev.kind === 'school' ? `🏫 ${ev.title}` : (ev.kind === 'fixed' ? `📌 ${ev.title}` : `📚 ${ev.title}`)));
    const bodyText = formatEventTimePhrase(ev, nowMs, isTest);

    const tag = isTest ? 'studyos-rem-test' : `studyos-rem-${ev.firedKey}`;
    sendOsNotification(titlePrefix, bodyText, tag, {
      kind: ev.kind,
      id: ev.id,
      isoDate: ev.isoDate,
      periodId: ev.periodId || null,
      dayOfWeek: ev.dayOfWeek
    });

    renderFloatingBanner(ev, bodyText, isTest);
    playReminderChime();
  }

  function checkAndFireReminders(nowMs = Date.now(), opts = {}) {
    const cfg = ensureReminderSettings();
    const deliver = opts.deliver !== false;
    const firedEvents = [];
    const snoozedFired = [];

    if (!cfg.enabled) {
      return { fired: firedEvents, snoozedFired, checkedAt: nowMs };
    }

    // 1. Kiểm tra hàng đợi báo lại (Snooze)
    if (snoozedQueue.length) {
      const remaining = [];
      for (let i = 0; i < snoozedQueue.length; i++) {
        const entry = snoozedQueue[i];
        if (entry.snoozeUntil <= nowMs) {
          snoozedFired.push(entry.event);
        } else {
          remaining.push(entry);
        }
      }
      snoozedQueue = remaining;
    }

    // 2. Thu thập lịch hôm nay (kèm hôm qua quanh nửa đêm & ngày mai nếu leadMinutes vượt qua 00:00)
    const todayISO = localFormatDateISO(new Date(nowMs));
    const datesToCheck = [todayISO];
    const nowDate = new Date(nowMs);
    if (nowDate.getHours() === 0 && nowDate.getMinutes() <= 6) {
      datesToCheck.unshift(localFormatDateISO(new Date(nowMs - 86400000)));
    }
    if (nowDate.getHours() >= 12) {
      datesToCheck.push(localFormatDateISO(new Date(nowMs + 86400000)));
    }

    const candidates = [];
    for (let i = 0; i < datesToCheck.length; i++) {
      const list = getScheduleRemindersForDate(datesToCheck[i], { includeDisabled: false });
      for (let j = 0; j < list.length; j++) candidates.push(list[j]);
    }

    const firedMap = loadFiredMap(nowMs);
    let mapUpdated = false;

    for (let i = 0; i < candidates.length; i++) {
      const ev = candidates[i];
      if (!ev.enabled) continue;
      if (firedMap[ev.firedKey]) continue;

      if (ev.triggerMs <= nowMs && nowMs <= ev.eventStartMs + GRACE_AFTER_START_MS) {
        firedMap[ev.firedKey] = nowMs;
        mapUpdated = true;
        firedEvents.push(ev);
      }
    }

    if (mapUpdated) saveFiredMap(firedMap);

    if (deliver) {
      for (let i = 0; i < firedEvents.length; i++) {
        deliverReminderNotification(firedEvents[i], false);
      }
      for (let i = 0; i < snoozedFired.length; i++) {
        deliverReminderNotification(snoozedFired[i], false);
      }
    }

    if (firedEvents.length || snoozedFired.length) {
      renderTodayPreviewList();
    }

    return { fired: firedEvents, snoozedFired, checkedAt: nowMs };
  }

  function testNotificationNow() {
    const cfg = ensureReminderSettings();
    const now = new Date();
    const todayISO = localFormatDateISO(now);
    const startMin = now.getHours() * 60 + now.getMinutes() + cfg.defaultLeadMinutes;
    const testEvent = {
      kind: 'task',
      id: 'test_reminder',
      title: 'Ôn luyện đề Toán (Thông báo thử)',
      subject: 'hsg',
      isoDate: todayISO,
      dayOfWeek: now.getDay(),
      startMin: Math.min(1439, startMin),
      endMin: Math.min(1440, startMin + 45),
      leadMinutes: cfg.defaultLeadMinutes,
      enabled: true,
      eventStartMs: now.getTime() + cfg.defaultLeadMinutes * 60000,
      triggerMs: now.getTime(),
      firedKey: `test:${Date.now()}`
    };

    deliverReminderNotification(testEvent, true);
    const perm = getNotificationPermissionState();
    if (perm === 'granted') {
      safeToast('Đã phát thông báo thử (OS Notification + Banner + Chuông)!');
    } else {
      safeToast('Đã hiện Banner nổi & Chuông trong trang! Hãy cấp quyền trình duyệt nếu muốn nhận thêm OS Notification.');
    }
  }

  function getNotificationPermissionState() {
    if (typeof Notification === 'undefined') return 'unsupported';
    return Notification.permission || 'default';
  }

  async function requestNotificationPermission() {
    if (typeof Notification === 'undefined') {
      safeToast('Trình duyệt hiện tại không hỗ trợ OS Notification (vẫn nhắc bằng Banner & Chuông trong app).');
      renderReminderSettingsModalContent();
      updateHeaderStatusDot();
      return 'unsupported';
    }
    try {
      const perm = await Notification.requestPermission();
      renderReminderSettingsModalContent();
      updateHeaderStatusDot();
      if (perm === 'granted') {
        safeToast('Đã bật quyền thông báo hệ thống thành công!');
      } else if (perm === 'denied') {
        safeToast('Bạn đã chặn quyền thông báo. Có thể bật lại ở biểu tượng ổ khóa trên thanh địa chỉ.');
      }
      return perm;
    } catch {
      return getNotificationPermissionState();
    }
  }

  function updateHeaderStatusDot() {
    if (typeof document === 'undefined') return;
    const dot = document.getElementById('rem-header-dot');
    if (!dot) return;
    const cfg = ensureReminderSettings();
    const perm = getNotificationPermissionState();
    dot.classList.remove('on', 'warn', 'off');
    if (!cfg.enabled) {
      dot.classList.add('off');
      dot.title = 'Nhắc lịch đang tắt';
    } else if (perm === 'granted') {
      dot.classList.add('on');
      dot.title = `Đang bật nhắc lịch (mặc định ${cfg.defaultLeadMinutes}p)`;
    } else {
      dot.classList.add('warn');
      dot.title = `Đang bật nhắc trong app (${cfg.defaultLeadMinutes}p) — chưa cấp quyền OS Notification`;
    }
  }

  function renderTodayPreviewList() {
    if (typeof document === 'undefined') return;
    const listEl = document.getElementById('rem-today-preview-list');
    if (!listEl) return;

    const nowMs = Date.now();
    const todayISO = localFormatDateISO(new Date(nowMs));
    const cfg = ensureReminderSettings();

    if (!cfg.enabled) {
      listEl.innerHTML = `<div class="rem-empty-preview">Công tắc nhắc lịch tổng đang <strong>Tắt</strong>. Bật lại ở trên để theo dõi lịch sắp nhắc hôm nay.</div>`;
      return;
    }

    const events = getScheduleRemindersForDate(todayISO, { includeDisabled: false });
    if (!events.length) {
      listEl.innerHTML = `<div class="rem-empty-preview">Không có lịch nào được bật nhắc trong ngày hôm nay (${safeEscapeHtml(todayISO)}).</div>`;
      return;
    }

    const firedMap = loadFiredMap(nowMs);
    listEl.innerHTML = events.map((ev) => {
      const trigDate = new Date(ev.triggerMs);
      const trigStr = `${String(trigDate.getHours()).padStart(2, '0')}:${String(trigDate.getMinutes()).padStart(2, '0')}`;
      const timeRange = `${localMinToTimeStr(ev.startMin)}–${localMinToTimeStr(ev.endMin)}`;
      const srcLabel = ev.kind === 'journal'
        ? 'Nhật ký'
        : (ev.kind === 'school' ? 'Trường' : (ev.kind === 'fixed' ? 'TKB' : 'Task'));
      const subDetailHtml = ev.kind === 'journal'
        ? `<span>Mốc ${safeEscapeHtml(ev.reminderTime || localMinToTimeStr(ev.startMin))}</span>
           <span>· ${ev.skipIfWritten ? 'Tự bỏ qua nếu đã viết' : 'Nhắc đúng giờ'}</span>`
        : `<span>Giờ học: ${timeRange}</span>
           <span>· Báo trước ${ev.leadMinutes}p</span>`;

      let stateCls = 'upcoming';
      let stateText = 'Sắp nhắc';
      if (firedMap[ev.firedKey]) {
        stateCls = 'fired';
        stateText = '✓ Đã nhắc';
      } else if (nowMs > ev.eventStartMs + GRACE_AFTER_START_MS) {
        stateCls = 'passed';
        stateText = 'Đã qua';
      } else if (ev.triggerMs <= nowMs) {
        stateCls = 'upcoming';
        stateText = 'Đang tới giờ';
      }

      return `
        <div class="rem-preview-item">
          <div class="rem-preview-left">
            <div class="rem-preview-title" title="${safeEscapeHtml(ev.title)}">${safeEscapeHtml(ev.title)}</div>
            <div class="rem-preview-sub">
              <span class="rem-src-tag ${safeEscapeHtml(ev.kind)}">${srcLabel}</span>
              ${subDetailHtml}
            </div>
          </div>
          <div class="rem-preview-right">
            <span class="rem-preview-time">🔔 ${trigStr}</span>
            <span class="rem-preview-state ${stateCls}">${stateText}</span>
          </div>
        </div>
      `;
    }).join('');
  }

  function getJournalStoreApi() {
    if (typeof StudyOSJournal !== 'undefined' && StudyOSJournal) return StudyOSJournal;
    if (root && root.StudyOSJournal) return root.StudyOSJournal;
    return null;
  }

  function renderReminderSettingsModalContent() {
    if (typeof document === 'undefined') return;
    const modal = document.getElementById('modal-reminder-settings');
    if (!modal) return;

    const cfg = ensureReminderSettings();
    const perm = getNotificationPermissionState();

    const permBadge = document.getElementById('rem-perm-badge');
    const permBtn = document.getElementById('btn-rem-request-perm');
    if (permBadge) {
      permBadge.className = `rem-perm-badge ${perm}`;
      if (perm === 'granted') {
        permBadge.textContent = '✓ Đã cấp quyền thông báo hệ thống';
        if (permBtn) permBtn.classList.add('hidden');
      } else if (perm === 'denied') {
        permBadge.textContent = '✕ Trình duyệt đang chặn thông báo (mở khóa trên thanh địa chỉ để bật lại)';
        if (permBtn) permBtn.classList.add('hidden');
      } else if (perm === 'unsupported') {
        permBadge.textContent = 'ℹ Trình duyệt không hỗ trợ OS Notification — vẫn nhắc bằng Banner & Chuông';
        if (permBtn) permBtn.classList.add('hidden');
      } else {
        permBadge.textContent = '⚠ Chưa cấp quyền thông báo trình duyệt';
        if (permBtn) permBtn.classList.remove('hidden');
      }
    }

    const enabledEl = document.getElementById('rem-cfg-enabled');
    const notifyTasksEl = document.getElementById('rem-cfg-notify-tasks');
    const notifyFixedEl = document.getElementById('rem-cfg-notify-fixed');
    const schoolDefEl = document.getElementById('rem-cfg-school-default');
    const soundEl = document.getElementById('rem-cfg-sound-enabled');
    const volEl = document.getElementById('rem-cfg-sound-volume');
    const volTextEl = document.getElementById('rem-cfg-volume-val');
    const customInp = document.getElementById('rem-cfg-lead-custom');

    if (enabledEl) enabledEl.checked = cfg.enabled;
    if (notifyTasksEl) notifyTasksEl.checked = cfg.notifyTasks;
    if (notifyFixedEl) notifyFixedEl.checked = cfg.notifyFixedTkb;
    if (schoolDefEl) schoolDefEl.checked = cfg.schoolDefaultEnabled;
    if (soundEl) soundEl.checked = cfg.soundEnabled;
    if (volEl) volEl.value = String(cfg.soundVolume);
    if (volTextEl) volTextEl.textContent = `${cfg.soundVolume}%`;
    if (customInp) customInp.value = String(cfg.defaultLeadMinutes);

    const J = getJournalStoreApi();
    const jCard = document.getElementById('rem-journal-settings-card');
    if (J && typeof J.getSettings === 'function') {
      if (jCard) jCard.classList.remove('hidden');
      const jCfg = J.getSettings();
      const jEnEl = document.getElementById('rem-cfg-journal-enabled');
      const jTimeEl = document.getElementById('rem-cfg-journal-time');
      const jSkipEl = document.getElementById('rem-cfg-journal-skip');
      const jCalEl = document.getElementById('rem-cfg-journal-cal');
      if (jEnEl) jEnEl.checked = Boolean(jCfg.reminderEnabled);
      if (jTimeEl) jTimeEl.value = jCfg.reminderTime || '22:00';
      if (jSkipEl) jSkipEl.checked = Boolean(jCfg.skipIfWritten);
      if (jCalEl) jCalEl.checked = jCfg.showOnCalendar !== false;
    } else if (jCard) {
      jCard.classList.add('hidden');
    }

    modal.querySelectorAll('[data-rem-lead-preset]').forEach((btn) => {
      const mins = Number(btn.dataset.remLeadPreset);
      btn.classList.toggle('active', mins === cfg.defaultLeadMinutes);
    });

    renderTodayPreviewList();
  }

  function saveReminderSettingsChange(triggerCheck = true) {
    safeSaveState();
    updateHeaderStatusDot();
    renderReminderSettingsModalContent();
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent('studyos:reminders-updated'));
    }
    if (triggerCheck) checkAndFireReminders();
  }

  function injectHeaderButton() {
    if (typeof document === 'undefined') return;
    if (document.getElementById('btn-open-reminder-settings')) return;
    const headerRight = document.querySelector('#view-calendar .header-right');
    if (!headerRight) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-ghost btn-sm';
    btn.id = 'btn-open-reminder-settings';
    btn.title = 'Cài đặt thông báo nhắc lịch học PWA';
    btn.innerHTML = '🔔 Nhắc lịch <span class="rem-status-dot" id="rem-header-dot"></span>';

    const smartBtn = document.getElementById('btn-open-smart-schedule');
    if (smartBtn && smartBtn.parentElement === headerRight) {
      headerRight.insertBefore(btn, smartBtn);
    } else {
      headerRight.appendChild(btn);
    }

    btn.addEventListener('click', openReminderSettingsModal);
    updateHeaderStatusDot();
  }

  function injectSettingsModal() {
    if (typeof document === 'undefined') return;
    if (document.getElementById('modal-reminder-settings')) return;

    const backdrop = document.createElement('div');
    backdrop.id = 'modal-reminder-settings';
    backdrop.className = 'modal-backdrop hidden';
    backdrop.innerHTML = `
      <div class="modal-box rem-modal-box">
        <div class="modal-header">
          <h2>🔔 Cài đặt Thông báo Lịch học PWA</h2>
          <button type="button" class="btn-icon" id="btn-close-reminder-settings" title="Đóng">✕</button>
        </div>
        <div class="modal-body">
          <div class="rem-perm-card">
            <div class="rem-perm-top">
              <span class="rem-perm-badge default" id="rem-perm-badge">Đang kiểm tra quyền...</span>
              <button type="button" class="btn-primary btn-sm" id="btn-rem-request-perm">Cấp quyền thông báo</button>
            </div>
            <div class="rem-pwa-tip">
              💡 <strong>Mẹo trên điện thoại (Android/iOS):</strong> Mở menu trình duyệt → chọn <strong>Thêm vào màn hình chính (Cài đặt ứng dụng)</strong> để nhận thông báo chuẩn PWA khi mở app.
            </div>
          </div>

          <div class="rem-section-card">
            <div class="rem-section-title">
              <span>Cài đặt nhắc lịch chung</span>
            </div>
            <label class="rem-toggle-row">
              <span>
                <strong>Bật thông báo nhắc lịch học</strong>
                <small>Tự động quét Thời khóa biểu mỗi 15 giây khi mở StudyOS.</small>
              </span>
              <input type="checkbox" id="rem-cfg-enabled" />
            </label>

            <div class="form-group" style="margin-top:4px;">
              <label>Thời gian báo trước mặc định</label>
              <div class="rem-preset-row">
                ${PRESET_LEAD_MINUTES.map((m) => `
                  <button type="button" class="rem-preset-chip" data-rem-lead-preset="${m}">
                    ${m === 0 ? 'Đúng giờ (0p)' : `${m}p`}
                  </button>
                `).join('')}
                <label class="rem-custom-inline">
                  <span>Tùy chỉnh:</span>
                  <input type="number" id="rem-cfg-lead-custom" min="0" max="720" value="15" />
                  <span>phút</span>
                </label>
              </div>
            </div>
          </div>

          <div class="rem-section-card">
            <div class="rem-section-title">
              <span>Nguồn lịch nhắc mặc định</span>
            </div>
            <label class="rem-toggle-row">
              <span>
                Nhiệm vụ cá nhân (Tasks)
                <small>Tự động bỏ qua các việc đã Done / Canceled.</small>
              </span>
              <input type="checkbox" id="rem-cfg-notify-tasks" />
            </label>
            <label class="rem-toggle-row">
              <span>
                TKB cố định lặp tuần
                <small>Nhắc trước các buổi học thêm / lịch lặp hàng tuần.</small>
              </span>
              <input type="checkbox" id="rem-cfg-notify-fixed" />
            </label>
            <label class="rem-toggle-row">
              <span>
                Tiết học trường 12A2 mặc định
                <small>Mặc định TẮT để tránh reo liên tục giữa các tiết trên lớp.</small>
              </span>
              <input type="checkbox" id="rem-cfg-school-default" />
            </label>
          </div>

          <div class="rem-section-card" id="rem-journal-settings-card">
            <div class="rem-section-title">
              <span>📔 Nhắc viết Nhật ký cuối ngày</span>
            </div>
            <label class="rem-toggle-row">
              <span>
                Bật nhắc viết Nhật ký hằng ngày
                <small>Nhắc tổng kết ngày học, cảm xúc và chuyển mục tiêu còn lại.</small>
              </span>
              <input type="checkbox" id="rem-cfg-journal-enabled" />
            </label>
            <label class="rem-time-row" for="rem-cfg-journal-time">
              <span>Giờ nhắc cuối ngày</span>
              <input type="time" id="rem-cfg-journal-time" value="22:00" />
            </label>
            <label class="rem-toggle-row">
              <span>
                Tự bỏ qua nếu hôm nay đã viết nhật ký
                <small>Không làm phiền khi bạn đã ghi nhật ký trong ngày.</small>
              </span>
              <input type="checkbox" id="rem-cfg-journal-skip" />
            </label>
            <label class="rem-toggle-row">
              <span>
                Hiện mốc nhắc trên Lịch tuần
                <small>Hiển thị thẻ 📔 Nhật ký gọn trên cột từng ngày.</small>
              </span>
              <input type="checkbox" id="rem-cfg-journal-cal" />
            </label>
          </div>

          <div class="rem-section-card">
            <div class="rem-section-title">
              <span>Âm thanh & Kiểm tra nhanh</span>
              <button type="button" class="btn-ghost btn-sm" id="btn-rem-test-now">🔔 Test thông báo ngay</button>
            </div>
            <label class="rem-toggle-row">
              <span>Phát chuông Web Audio dịu nhẹ khi tới giờ nhắc</span>
              <input type="checkbox" id="rem-cfg-sound-enabled" />
            </label>
            <div class="rem-slider-row">
              <span style="font-size:12.5px;color:var(--text-muted);">Âm lượng chuông</span>
              <div class="rem-slider-wrap">
                <input type="range" id="rem-cfg-sound-volume" min="0" max="100" value="65" />
                <span class="rem-slider-val" id="rem-cfg-volume-val">65%</span>
              </div>
            </div>
          </div>

          <div class="rem-section-card">
            <div class="rem-section-title">
              <span>Lịch sắp nhắc hôm nay</span>
              <button type="button" class="btn-ghost btn-sm" id="btn-rem-refresh-preview">↻ Làm mới</button>
            </div>
            <div class="rem-preview-list" id="rem-today-preview-list"></div>
          </div>

          <div class="modal-footer">
            <div class="modal-footer-right">
              <button type="button" class="btn-primary btn-sm" id="btn-rem-done">Đóng</button>
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(backdrop);

    const closeModal = () => backdrop.classList.add('hidden');
    document.getElementById('btn-close-reminder-settings')?.addEventListener('click', closeModal);
    document.getElementById('btn-rem-done')?.addEventListener('click', closeModal);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal();
    });

    document.getElementById('btn-rem-request-perm')?.addEventListener('click', requestNotificationPermission);
    document.getElementById('btn-rem-test-now')?.addEventListener('click', testNotificationNow);
    document.getElementById('btn-rem-refresh-preview')?.addEventListener('click', renderTodayPreviewList);

    document.getElementById('rem-cfg-enabled')?.addEventListener('change', (e) => {
      const cfg = ensureReminderSettings();
      cfg.enabled = e.target.checked;
      saveReminderSettingsChange(true);
    });

    document.getElementById('rem-cfg-notify-tasks')?.addEventListener('change', (e) => {
      const cfg = ensureReminderSettings();
      cfg.notifyTasks = e.target.checked;
      saveReminderSettingsChange(true);
    });

    document.getElementById('rem-cfg-notify-fixed')?.addEventListener('change', (e) => {
      const cfg = ensureReminderSettings();
      cfg.notifyFixedTkb = e.target.checked;
      saveReminderSettingsChange(true);
    });

    document.getElementById('rem-cfg-school-default')?.addEventListener('change', (e) => {
      const cfg = ensureReminderSettings();
      cfg.schoolDefaultEnabled = e.target.checked;
      saveReminderSettingsChange(true);
    });

    const applyJournalPatch = (patch, triggerCalendar = true) => {
      const J = getJournalStoreApi();
      if (!J || typeof J.updateSettings !== 'function') return;
      J.updateSettings(patch);
      renderTodayPreviewList();
      if (triggerCalendar) {
        if (typeof renderCalendar === 'function') renderCalendar({ preservePeek: true });
        else if (root && typeof root.renderCalendar === 'function') root.renderCalendar({ preservePeek: true });
      }
      checkAndFireReminders();
    };

    document.getElementById('rem-cfg-journal-enabled')?.addEventListener('change', (e) => {
      applyJournalPatch({ reminderEnabled: e.target.checked }, false);
    });

    document.getElementById('rem-cfg-journal-time')?.addEventListener('change', (e) => {
      const val = String(e.target.value || '').trim();
      if (/^([01]\d|2[0-3]):([0-5]\d)$/.test(val)) {
        applyJournalPatch({ reminderTime: val }, true);
      } else {
        renderReminderSettingsModalContent();
      }
    });

    document.getElementById('rem-cfg-journal-skip')?.addEventListener('change', (e) => {
      applyJournalPatch({ skipIfWritten: e.target.checked }, false);
    });

    document.getElementById('rem-cfg-journal-cal')?.addEventListener('change', (e) => {
      applyJournalPatch({ showOnCalendar: e.target.checked }, true);
    });

    document.getElementById('rem-cfg-sound-enabled')?.addEventListener('change', (e) => {
      const cfg = ensureReminderSettings();
      cfg.soundEnabled = e.target.checked;
      saveReminderSettingsChange(false);
    });

    document.getElementById('rem-cfg-sound-volume')?.addEventListener('input', (e) => {
      const cfg = ensureReminderSettings();
      cfg.soundVolume = clampVolume(e.target.value, 65);
      const valEl = document.getElementById('rem-cfg-volume-val');
      if (valEl) valEl.textContent = `${cfg.soundVolume}%`;
    });

    document.getElementById('rem-cfg-sound-volume')?.addEventListener('change', () => {
      saveReminderSettingsChange(false);
    });

    backdrop.querySelectorAll('[data-rem-lead-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cfg = ensureReminderSettings();
        cfg.defaultLeadMinutes = clampLeadMinutes(btn.dataset.remLeadPreset, 15);
        saveReminderSettingsChange(true);
      });
    });

    const customInp = document.getElementById('rem-cfg-lead-custom');
    const applyCustomLead = () => {
      if (!customInp) return;
      const cfg = ensureReminderSettings();
      cfg.defaultLeadMinutes = clampLeadMinutes(customInp.value, 15);
      saveReminderSettingsChange(true);
    };
    customInp?.addEventListener('change', applyCustomLead);
    customInp?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        applyCustomLead();
      }
    });
  }

  function openReminderSettingsModal() {
    injectSettingsModal();
    renderReminderSettingsModalContent();
    const modal = document.getElementById('modal-reminder-settings');
    if (modal) {
      modal.classList.remove('hidden');
      if (root?.StudyOSModalStack && typeof root.StudyOSModalStack.bringToFront === 'function') {
        root.StudyOSModalStack.bringToFront(modal);
      }
    }
  }

  function registerServiceWorker() {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    try {
      navigator.serviceWorker.register('./sw.js')
        .then((reg) => {
          swRegistration = reg;
        })
        .catch((err) => {
          console.warn('[StudyOS Reminders] Không thể đăng ký Service Worker:', err);
        });

      navigator.serviceWorker.addEventListener('message', (event) => {
        const msg = event && event.data;
        if (msg && msg.type === 'studyos:reminder-click') {
          handleNotificationNavigation(msg.payload);
        }
      });
    } catch (err) {
      console.warn('[StudyOS Reminders] Lỗi khởi tạo Service Worker:', err);
    }
  }

  function init() {
    if (initialized) return;
    initialized = true;
    ensureReminderSettings();
    injectHeaderButton();
    injectSettingsModal();
    registerServiceWorker();

    checkAndFireReminders();
    if (checkTimer) clearInterval(checkTimer);
    checkTimer = setInterval(() => {
      checkAndFireReminders();
    }, CHECK_INTERVAL_MS);

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          checkAndFireReminders();
          updateHeaderStatusDot();
        }
      });
    }

    if (root && typeof root.addEventListener === 'function') {
      root.addEventListener('studyos:synced', () => {
        ensureReminderSettings();
        updateHeaderStatusDot();
        renderTodayPreviewList();
        checkAndFireReminders();
      });

      root.addEventListener('studyos:reminders-updated', () => {
        ensureReminderSettings();
        updateHeaderStatusDot();
        renderTodayPreviewList();
        checkAndFireReminders();
      });

      root.addEventListener('studyos:journal-changed', () => {
        renderTodayPreviewList();
        checkAndFireReminders();
      });
    }
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }

  const api = {
    FIRED_KEY,
    GRACE_AFTER_START_MS,
    CHECK_INTERVAL_MS,
    SNOOZE_MS,
    DEFAULT_REMINDER_SETTINGS,
    ensureReminderSettings,
    resolveItemReminder,
    getPickerState,
    buildReminderPickerOptionsHtml,
    syncPickerDom,
    readPickerDom,
    formatReminderBadgeText,
    formatReminderReadable,
    getScheduleRemindersForDate,
    loadFiredMap,
    saveFiredMap,
    pruneFiredMap,
    isEventFired,
    checkAndFireReminders,
    deliverReminderNotification,
    renderFloatingBanner,
    handleNotificationNavigation,
    playReminderChime,
    snoozeEvent,
    testNotificationNow,
    requestNotificationPermission,
    openReminderSettingsModal,
    renderTodayPreviewList,
    updateHeaderStatusDot,
    getSwRegistration: () => swRegistration,
    _resetRuntimeForTests: () => {
      snoozedQueue = [];
    }
  };

  if (root) {
    root.StudyOSReminders = api;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
