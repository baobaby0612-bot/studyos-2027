/* ============================================================================
   StudyOS 2027 — Focus & Thi Thử (Unified Pomodoro + Exam Timer)
   - Gộp 2 chế độ: Học bình thường (Focus/Break) & Thi thật (HSG/Toán/Lí/Hóa/Tùy chỉnh)
   - Tự động ẩn tab "Bấm giờ thi" cũ trên sidebar, thu gọn bảng Tasks khi vào Thi thật
   - Đồng bộ toàn bộ thời gian thi thật vào Focus Streak, Today's Challenge & Task
   - Nộp bài & Lưu điểm mở thẳng bảng nhập điểm với môn, tên đề & thời gian thực tế
============================================================================ */

(function (root) {
  const POMO_STATUSES = [
    { key: 'backlog',     label: 'Backlog' },
    { key: 'todo',        label: 'Todo' },
    { key: 'in_progress', label: 'In Progress' },
    { key: 'done',        label: 'Done' },
    { key: 'canceled',    label: 'Canceled' }
  ];

  const POMO_PRIORITIES = [
    { key: 'none',   label: 'None',   icon: '—',   color: '#9398a8' },
    { key: 'high',   label: 'High',   icon: '▂▄▆', color: '#f28b82' },
    { key: 'medium', label: 'Medium', icon: '▂▄',  color: '#fdd663' },
    { key: 'low',    label: 'Low',    icon: '▂',   color: '#8ab4f8' }
  ];

  const EXAM_PRESETS = [
    { key: 'hsg',    label: 'HSG Toán · 120p', name: 'HSG Toán', minutes: 120 },
    { key: 'toan',   label: 'Toán TN · 90p',   name: 'Toán TN',  minutes: 90 },
    { key: 'ly',     label: 'Vật lí · 50p',    name: 'Vật lí',   minutes: 50 },
    { key: 'hoa',    label: 'Hóa học · 50p',   name: 'Hóa học',  minutes: 50 },
    { key: 'custom', label: 'Tùy chỉnh',       name: 'Tùy chỉnh', minutes: 60 }
  ];

  const MAX_SESSION_LOGS = 400;
  const DEFAULT_POMO_PRESETS = [
    { id: 'pr_25', name: 'Sprint 25/5', focusMinutes: 25, breakMinutes: 5 },
    { id: 'pr_50', name: 'Chuẩn 50/10', focusMinutes: 50, breakMinutes: 10 },
    { id: 'pr_60', name: 'HSG 60/10',   focusMinutes: 60, breakMinutes: 10 },
    { id: 'pr_90', name: 'Deep 90/15',  focusMinutes: 90, breakMinutes: 15 }
  ];
  const DEFAULT_AMBIENT_CHANNELS = { rain: 0, brown: 0, white: 0, wind: 0, tick: 0 };

  const LABEL_COLORS = ['#9f85f7', '#8ab4f8', '#81c995', '#fdd663', '#f28b82', '#4dd0e1', '#f48fb1'];

  const POMO_QUOTES = [
    '“It does not matter how slowly you go as long as you do not stop.”',
    '“You can be a masterpiece and a work in progress at the same time.”',
    '“Tập trung trọn vẹn một phiên học giá trị hơn cả buổi tối phân tâm.”',
    '“Kỷ luật hôm nay tạo nên điểm số ngày 26/01/2027.”'
  ];

  const EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const EN_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  function safeFormatDateISO(d) {
    if (typeof formatDateISO === 'function') return formatDateISO(d);
    const dt = d instanceof Date ? d : new Date(d);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const day = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function safeParseDateISO(iso) {
    if (typeof parseDateISO === 'function') return parseDateISO(iso);
    const [y, m, d] = String(iso || '').split('-').map(Number);
    return new Date(y || 2026, (m || 1) - 1, d || 1);
  }

  function safeAddDays(d, delta) {
    if (typeof addDays === 'function') return addDays(d, delta);
    const out = new Date(d.getTime());
    out.setDate(out.getDate() + delta);
    return out;
  }

  function safeSaveState() {
    if (typeof saveState === 'function') saveState();
  }

  function safeShowToast(msg, opts) {
    if (typeof showToast === 'function') showToast(msg, opts);
  }

  function safeEscapeHtml(str) {
    if (typeof escapeHtml === 'function') return escapeHtml(str);
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUid(prefix = 'id') {
    if (typeof uid === 'function') return uid(prefix);
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  }

  // ================= INDEXEDDB FOR ORIGINAL-QUALITY WALLPAPER =================
  const MEDIA_DB_NAME = 'studyos_pomo_media_v1';
  const MEDIA_STORE = 'wallpapers';
  let currentBgObjectUrl = null;

  function openMediaDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(MEDIA_DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(MEDIA_STORE)) {
          req.result.createObjectStore(MEDIA_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function saveWallpaperBlob(file) {
    const db = await openMediaDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(MEDIA_STORE, 'readwrite');
      tx.objectStore(MEDIA_STORE).put({ blob: file, type: file.type, name: file.name, size: file.size }, 'active_bg');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function loadWallpaperBlob() {
    try {
      const db = await openMediaDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(MEDIA_STORE, 'readonly');
        const req = tx.objectStore(MEDIA_STORE).get('active_bg');
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    } catch {
      return null;
    }
  }

  async function clearWallpaperBlob() {
    const db = await openMediaDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(MEDIA_STORE, 'readwrite');
      tx.objectStore(MEDIA_STORE).delete('active_bg');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  // ================= RUNTIME STATE =================
  const nowInit = new Date();
  let pomoRuntime = {
    appMode: 'normal', // 'normal' | 'exam'
    mode: 'focus',     // 'focus' | 'break' | 'flow' (khi appMode === 'normal')
    examPhase: 'idle', // 'idle' | 'staging' | 'reading' | 'active'
    examReadTotalSec: 300,
    examReadRemainingSec: 300,
    examReadStartedAt: 0,
    examReadPendingTargetMins: 120,
    candidateDraft: { fullName: '', sbd: '', room: '' },
    candidateEditOpen: false,
    examSubject: 'hsg',
    examCustomMins: 60,
    examName: '',
    examAlert15: true,
    examAlert5: true,
    examAlert15Fired: false,
    examAlert5Fired: false,
    examMasteryRef: null,
    totalSeconds: 60 * 60,
    remainingSeconds: 60 * 60,
    flowElapsedSec: 0,
    flowStartBaseMs: 0,
    sessionStartedAt: 0,
    sessionDistractions: 0,
    examOverlapSeconds: 0,
    bgNormalSession: null,
    examEndLogged: false,
    pendingExamSubmit: null,
    postSessionCard: null,
    running: false,
    endTimeMs: null,
    lastTickMs: null,
    unsavedSeconds: 0,
    intervalId: null,
    quoteIdx: 0,
    panelOpen: typeof window === 'undefined' ? true : window.innerWidth > 960,
    showSearch: false,
    searchQuery: '',
    filterLabel: 'all',
    composerOpen: false,
    composerDraft: { title: '', status: 'todo', priority: 'none', dueDate: '', labels: [], addMore: false },
    selectedTaskId: null,
    selectedSubtaskId: null,
    showClosedTasks: false,
    showClosedSubs: false,
    activeSource: '',
    expandedMasteryIds: new Set(),
    selectedMasteryNodeId: null,
    showClosedMastery: false,
    masteryComposerOpen: false,
    masteryComposerDraft: { title: '', priority: 'none', dueDate: '', level: 0 },
    inlineAddParentId: null,
    challengeDraftH: 2,
    challengeDraftM: 0,
    streakYear: nowInit.getFullYear(),
    streakMonth: nowInit.getMonth(),
    streakSelectedISO: safeFormatDateISO(nowInit)
  };

  const MASTERY_LEVEL_COLORS = ['#6b7280', '#f28b82', '#fdd663', '#81c995'];
  const MASTERY_LEVEL_SHORT = ['Chưa ôn', 'Yếu', 'Tạm ổn', 'Vững'];

  function getMasterySubjects() {
    if (root?.StudyOSMastery) return root.StudyOSMastery.getSubjects();
    return typeof state !== 'undefined' && Array.isArray(state?.mastery) ? state.mastery : [];
  }

  function resolveActiveSource() {
    if (pomoRuntime.activeSource === 'quick') return 'quick';
    const subs = getMasterySubjects();
    if (pomoRuntime.activeSource && subs.some(s => s.id === pomoRuntime.activeSource)) {
      return pomoRuntime.activeSource;
    }
    pomoRuntime.activeSource = subs.length ? subs[0].id : 'quick';
    return pomoRuntime.activeSource;
  }

  function normalizePomoPresets(raw) {
    if (!Array.isArray(raw)) return DEFAULT_POMO_PRESETS.map(pr => ({ ...pr }));
    return raw
      .filter(pr => pr && typeof pr === 'object' && String(pr.name || '').trim())
      .map((pr, idx) => ({
        id: String(pr.id || `pr_c_${idx}_${Date.now().toString(36)}`),
        name: String(pr.name).trim().slice(0, 40),
        focusMinutes: Math.max(1, Math.min(1440, parseInt(pr.focusMinutes, 10) || 25)),
        breakMinutes: Math.max(1, Math.min(1440, parseInt(pr.breakMinutes, 10) || 5))
      }));
  }

  function normalizeSessionLogs(raw) {
    if (!Array.isArray(raw)) return [];
    const cleaned = raw
      .filter(l => l && typeof l === 'object' && l.id)
      .map(l => {
        const endedAt = Number(l.endedAt) || Date.now();
        const durationSec = Math.max(0, Math.round(Number(l.durationSec) || 0));
        const startedAt = Number(l.startedAt) || Math.max(0, endedAt - durationSec * 1000);
        const mode = ['focus', 'flow', 'exam'].includes(l.mode) ? l.mode : 'focus';
        const ref = l.masteryRef && typeof l.masteryRef === 'object' && l.masteryRef.nodeId
          ? { subjectId: String(l.masteryRef.subjectId || ''), nodeId: String(l.masteryRef.nodeId) }
          : null;
        return {
          id: String(l.id),
          isoDate: typeof l.isoDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(l.isoDate)
            ? l.isoDate
            : safeFormatDateISO(new Date(endedAt)),
          startedAt,
          endedAt,
          mode,
          durationSec,
          distractions: Math.max(0, parseInt(l.distractions, 10) || 0),
          note: String(l.note || '').slice(0, 500),
          targetLabel: String(l.targetLabel || 'Focus session').slice(0, 120),
          masteryRef: ref
        };
      });
    return cleaned.length > MAX_SESSION_LOGS ? cleaned.slice(-MAX_SESSION_LOGS) : cleaned;
  }

  function ensurePomoState() {
    const st = (typeof state !== 'undefined' && state) ? state : (root.state || (root.state = {}));
    if (!st.pomodoro) {
      st.pomodoro = {
        settings: {
          focusMinutes: 60,
          breakMinutes: 10,
          noBreak: false,
          alarmEnabled: true,
          alarmVolume: 75,
          desktopNotifications: false,
          bgDim: 35,
          bgFit: 'cover',
          presets: DEFAULT_POMO_PRESETS.map(pr => ({ ...pr })),
          flowBreakRatio: 5,
          clockStyle: 'ring',
          ambientTheme: 'default',
          ambientIntensity: 100,
          ambientSound: { autoStopOnEnd: true, channels: { ...DEFAULT_AMBIENT_CHANNELS } },
          examReadMinutes: 5,
          keepFocusDuringExam: true,
          candidateProfile: { fullName: '', sbd: '', room: '', rememberName: true }
        },
        focusCount: 0,
        breakCount: 0,
        activeFocus: null,
        dailyLogs: {},
        sessionLogs: [],
        challenges: {},
        labels: [
          { id: 'lbl_hsg',  name: 'Học sinh giỏi toán', color: '#9f85f7' },
          { id: 'lbl_toan', name: 'Toán', color: '#8ab4f8' },
          { id: 'lbl_ly',   name: 'Lý', color: '#fdd663' },
          { id: 'lbl_hoa',  name: 'Hóa', color: '#81c995' }
        ],
        tasks: [
          { id: 'pt_hoa',  title: 'Hóa',      status: 'todo', priority: 'none', dueDate: '', labels: ['lbl_hoa'],  notes: '', directSeconds: 0, subtasks: [] },
          { id: 'pt_hsg',  title: 'HSG Toán', status: 'todo', priority: 'high', dueDate: '', labels: ['lbl_hsg'],  notes: '', directSeconds: 0, subtasks: [] },
          { id: 'pt_toan', title: 'Toán',     status: 'todo', priority: 'none', dueDate: '', labels: ['lbl_toan'], notes: '', directSeconds: 0, subtasks: [] },
          { id: 'pt_ly',   title: 'Lý',       status: 'todo', priority: 'none', dueDate: '', labels: ['lbl_ly'],   notes: '', directSeconds: 0, subtasks: [] }
        ]
      };
      safeSaveState();
    }
    const p = st.pomodoro;
    if (!p.settings || typeof p.settings !== 'object') {
      p.settings = { focusMinutes: 60, breakMinutes: 10, noBreak: false };
    }
    if (!p.music) p.music = { library: [], currentLibId: null, currentIndex: 0, volume: 60, shuffle: false, loop: 'all' };
    if (!p.dailyLogs) p.dailyLogs = {};
    if (!p.challenges) p.challenges = {};
    if (!Array.isArray(p.tasks)) p.tasks = [];
    if (!Array.isArray(p.labels)) p.labels = [];
    if (p.focusCount === undefined) p.focusCount = 0;
    if (p.breakCount === undefined) p.breakCount = 0;
    if (p.settings.focusMinutes === undefined) p.settings.focusMinutes = 60;
    if (p.settings.breakMinutes === undefined) p.settings.breakMinutes = 10;
    if (p.settings.noBreak === undefined) p.settings.noBreak = false;
    if (p.settings.alarmEnabled === undefined) p.settings.alarmEnabled = true;
    if (p.settings.autoStart === undefined) p.settings.autoStart = false;
    if (p.settings.alarmVolume === undefined) p.settings.alarmVolume = 75;
    if (p.settings.desktopNotifications === undefined) p.settings.desktopNotifications = false;
    if (p.settings.bgDim === undefined) p.settings.bgDim = 35;
    if (!p.settings.bgFit) p.settings.bgFit = 'cover';

    // Phase 4 & 5 backward-compatible fields
    p.settings.presets = normalizePomoPresets(p.settings.presets);
    const ratioNum = Number(p.settings.flowBreakRatio);
    p.settings.flowBreakRatio = [4, 5, 6].includes(ratioNum) ? ratioNum : 5;
    if (!['ring', 'flip', 'minimal'].includes(p.settings.clockStyle)) p.settings.clockStyle = 'ring';
    if (!['default', 'aurora', 'stars', 'rain'].includes(p.settings.ambientTheme)) p.settings.ambientTheme = 'default';
    if (!p.settings.ambientSound || typeof p.settings.ambientSound !== 'object') {
      p.settings.ambientSound = { autoStopOnEnd: true, channels: { ...DEFAULT_AMBIENT_CHANNELS } };
    } else {
      if (p.settings.ambientSound.autoStopOnEnd === undefined) p.settings.ambientSound.autoStopOnEnd = true;
      const ch = (p.settings.ambientSound.channels && typeof p.settings.ambientSound.channels === 'object')
        ? p.settings.ambientSound.channels
        : {};
      p.settings.ambientSound.channels = {
        rain:  Math.max(0, Math.min(100, Number(ch.rain)  || 0)),
        brown: Math.max(0, Math.min(100, Number(ch.brown) || 0)),
        white: Math.max(0, Math.min(100, Number(ch.white) || 0)),
        wind:  Math.max(0, Math.min(100, Number(ch.wind)  || 0)),
        tick:  Math.max(0, Math.min(100, Number(ch.tick)  || 0))
      };
    }
    const readMinsNum = Number(p.settings.examReadMinutes);
    p.settings.examReadMinutes = [3, 5, 10].includes(readMinsNum) ? readMinsNum : 5;
    p.settings.keepFocusDuringExam = p.settings.keepFocusDuringExam !== false;
    if (!p.settings.candidateProfile || typeof p.settings.candidateProfile !== 'object') {
      p.settings.candidateProfile = { fullName: '', sbd: '', room: '', rememberName: true };
    } else {
      p.settings.candidateProfile = {
        fullName: String(p.settings.candidateProfile.fullName || '').trim().slice(0, 80),
        sbd: String(p.settings.candidateProfile.sbd || '').trim().slice(0, 32),
        room: String(p.settings.candidateProfile.room || '').trim().slice(0, 40),
        rememberName: p.settings.candidateProfile.rememberName !== false
      };
    }
    p.sessionLogs = normalizeSessionLogs(p.sessionLogs);

    if (p.activeFocus && p.activeFocus.source === 'mastery' && root?.StudyOSMastery) {
      const found = root.StudyOSMastery.findNode(p.activeFocus.nodeId, p.activeFocus.subjectId);
      if (!found) {
        p.activeFocus = null;
      } else if (found.subject.id !== p.activeFocus.subjectId) {
        p.activeFocus.subjectId = found.subject.id;
      }
    }
    return p;
  }

  // Tự động gỡ tab "Bấm giờ thi" cũ và đổi tên tab Pomodoro thành "Focus & Thi thử"
  function cleanupLegacyExamTimerTab() {
    const oldNav = document.querySelector('.nav-item[data-tab="timer"]');
    if (oldNav) oldNav.remove();
    const oldView = document.getElementById('view-timer');
    if (oldView) oldView.remove();

    const pomoNavLabel = document.querySelector('.nav-item[data-tab="pomodoro"] span:nth-child(2)');
    if (pomoNavLabel) pomoNavLabel.textContent = 'Focus & Thi thử';
  }

  // ================= SOOTHING ALARM & NOTIFICATIONS =================
  function playSoftAlarm() {
    const p = ensurePomoState();
    if (!p.settings.alarmEnabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      const vol = Math.max(0.01, (p.settings.alarmVolume / 100) * 0.16);
      const notes = [523.25, 659.25, 783.99, 987.77];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const start = ctx.currentTime + i * 0.22;
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(vol, start + 0.06);
        gain.gain.exponentialRampToValueAtTime(0.0008, start + 1.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 1.3);
      });
    } catch { /* ignore */ }
  }

  function playExamStartBell() {
    const p = ensurePomoState();
    if (!p.settings.alarmEnabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const vol = Math.max(0.012, (p.settings.alarmVolume / 100) * 0.18);
      // 2 nhịp hồi chuông phòng thi êm dịu nhưng rõ nét
      const chimes = [
        { offset: 0, freqs: [523.25, 659.25] },
        { offset: 0.48, freqs: [659.25, 783.99, 1046.5] }
      ];
      chimes.forEach(({ offset, freqs }) => {
        freqs.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = idx === 0 ? 'triangle' : 'sine';
          osc.frequency.value = freq;
          const start = ctx.currentTime + offset;
          const peak = vol / (idx === 0 ? 1 : 1.6);
          gain.gain.setValueAtTime(0.001, start);
          gain.gain.linearRampToValueAtTime(peak, start + 0.04);
          gain.gain.exponentialRampToValueAtTime(0.0008, start + 1.1);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + 1.15);
        });
      });
    } catch { /* ignore */ }
  }

  function sendDesktopNotification(title, body) {
    const p = ensurePomoState();
    if (!p.settings.desktopNotifications) return;
    if ('Notification' in window && Notification.permission === 'granted') {
      try { new Notification(title, { body }); } catch { /* ignore */ }
    }
  }

  function launchCelebrationConfetti() {
    const canvas = document.createElement('canvas');
    canvas.className = 'pomo-confetti-canvas';
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d');

    const colors = ['#a084f8', '#f28b82', '#fdd663', '#81c995', '#8ab4f8', '#f48fb1', '#ffffff'];
    const particles = Array.from({ length: 130 }, () => ({
      x: canvas.width * (0.2 + Math.random() * 0.6),
      y: canvas.height * 0.45 + (Math.random() - 0.5) * 80,
      vx: (Math.random() - 0.5) * 14,
      vy: -Math.random() * 14 - 4,
      size: Math.random() * 7 + 4,
      rot: Math.random() * 360,
      vRot: (Math.random() - 0.5) * 12,
      color: colors[Math.floor(Math.random() * colors.length)],
      alpha: 1
    }));

    let frame = 0;
    function tick() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      frame++;
      let alive = false;
      particles.forEach(pt => {
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.vy += 0.32;
        pt.vx *= 0.99;
        pt.rot += pt.vRot;
        if (frame > 80) pt.alpha -= 0.018;
        if (pt.alpha > 0 && pt.y < canvas.height + 30) {
          alive = true;
          ctx.save();
          ctx.globalAlpha = Math.max(0, pt.alpha);
          ctx.translate(pt.x, pt.y);
          ctx.rotate((pt.rot * Math.PI) / 180);
          ctx.fillStyle = pt.color;
          ctx.fillRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size * 0.65);
          ctx.restore();
        }
      });
      if (alive && frame < 190) requestAnimationFrame(tick);
      else canvas.remove();
    }
    requestAnimationFrame(tick);
  }

  // ================= FORMATTERS & STREAK CALCULATION =================
  function formatDurationShort(totalSec = 0) {
    const s = Math.max(0, Math.floor(totalSec));
    if (s < 60) return `${s}s`;
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    if (h === 0) return `${m}m`;
    return m === 0 ? `${h}h` : `${h}h ${m}m`;
  }

  function formatCalCellTime(totalSec = 0) {
    const mins = Math.floor(totalSec / 60);
    if (mins <= 0) return null;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h === 0) return `${m}m`;
    if (m === 0) return `${h}h`;
    return `${h}h${String(m).padStart(2, '0')}`;
  }

  function formatPomoClock(sec, countUp = false) {
    const s = Math.max(0, countUp ? Math.floor(sec) : Math.ceil(sec));
    if (countUp ? s >= 3600 : s > 3600) {
      const h = Math.floor(s / 3600);
      const m = Math.floor((s % 3600) / 60);
      const r = s % 60;
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
    }
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function getTaskTotalSeconds(task) {
    const subSum = (task.subtasks || []).reduce((acc, st) => acc + (st.seconds || 0), 0);
    return (task.directSeconds || 0) + subSum;
  }

  function getTodayISO() { return safeFormatDateISO(new Date()); }
  function getTodayFocusedSeconds() { return ensurePomoState().dailyLogs[getTodayISO()]?.seconds || 0; }
  function isDayQualified(log) { return Boolean(log && ((log.sessions || 0) >= 1 || (log.seconds || 0) >= 900)); }

  function computeStreaks() {
    const p = ensurePomoState();
    const logs = p.dailyLogs || {};
    const qualifiedDates = Object.keys(logs).filter(iso => isDayQualified(logs[iso])).sort();

    let best = 0;
    let run = 0;
    let prevDate = null;
    qualifiedDates.forEach(iso => {
      const d = safeParseDateISO(iso);
      if (prevDate && Math.round((d - prevDate) / 86400000) === 1) run++;
      else run = 1;
      if (run > best) best = run;
      prevDate = d;
    });

    const today = new Date();
    const todayISO = safeFormatDateISO(today);
    const yesterdayISO = safeFormatDateISO(safeAddDays(today, -1));
    let cursor = null;
    if (isDayQualified(logs[todayISO])) cursor = today;
    else if (isDayQualified(logs[yesterdayISO])) cursor = safeAddDays(today, -1);

    let current = 0;
    while (cursor && isDayQualified(logs[safeFormatDateISO(cursor)])) {
      current++;
      cursor = safeAddDays(cursor, -1);
    }

    return { current, best };
  }

  function getActiveFocusInfo() {
    const p = ensurePomoState();
    if (!p.activeFocus) return { label: pomoRuntime.mode === 'flow' ? 'Flow session' : 'Focus session', fullTitle: '' };
    if (p.activeFocus.source === 'mastery') {
      const M = root?.StudyOSMastery;
      const pathInfo = M ? M.getNodePath(p.activeFocus.nodeId, p.activeFocus.subjectId) : null;
      if (!pathInfo) return { label: pomoRuntime.mode === 'flow' ? 'Flow session' : 'Focus session', fullTitle: '' };
      const chain = pathInfo.ancestors.concat([pathInfo.node]);
      const label = chain.length >= 2
        ? `${chain[chain.length - 2].name} · ${pathInfo.node.name}`
        : pathInfo.node.name;
      return { label, fullTitle: pathInfo.labels.join(' › ') };
    }
    const t = p.tasks.find(x => x.id === p.activeFocus.taskId);
    if (!t) return { label: pomoRuntime.mode === 'flow' ? 'Flow session' : 'Focus session', fullTitle: '' };
    if (p.activeFocus.subtaskId) {
      const st = (t.subtasks || []).find(s => s.id === p.activeFocus.subtaskId);
      if (st) return { label: `${t.title} · ${st.title}`, fullTitle: `${t.title} › ${st.title}` };
    }
    return { label: t.title, fullTitle: t.title };
  }

  function getActiveFocusLabel() {
    return getActiveFocusInfo().label;
  }

  function shouldSkipPanelFullRerender() {
    if (typeof document === 'undefined') return true;
    if (document.querySelector('.pt-popover')) return true;
    const act = document.activeElement;
    if (act && (act.id === 'pomo-exam-name' || act.id === 'pomo-exam-custom-mins' || act.id === 'pomo-post-note-inp')) return true;
    const panel = document.getElementById('pomo-tasks-panel');
    if (panel && act && panel.contains(act)) {
      const tag = (act.tagName || '').toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    }
    return false;
  }

  async function selectMasteryFocus(subjectId, nodeId, opts) {
    const M = root?.StudyOSMastery;
    const found = M ? M.findNode(nodeId, subjectId) : null;
    if (!found) return false;
    if (pomoRuntime.appMode === 'exam') {
      if (hasTimerProgress()) {
        const ok = await askConfirm({
          title: 'Chuyển sang chế độ Focus bình thường?',
          message: 'Đang có phiên Thi thật chạy dở. Chuyển sang Focus sẽ lưu thời gian đã làm và chọn mục này để Focus.',
          confirmText: 'Chuyển sang Focus'
        });
        if (!ok) return false;
      }
      stopPomoInterval();
      pomoRuntime.examMasteryRef = null;
      pomoRuntime.appMode = 'normal';
      if (pomoRuntime.bgNormalSession) {
        await restoreBgNormalSessionAfterExam({ autoResume: true, silentToast: true });
      } else {
        resetPomoToMode('focus');
      }
    } else {
      flushUnsavedSeconds();
    }
    const p = ensurePomoState();
    p.activeFocus = { source: 'mastery', subjectId: found.subject.id, nodeId: found.node.id };
    M.markNodeFocused(found.subject.id, found.node.id, { skipSave: true, source: 'pomo-ui' });
    safeSaveState();
    updatePomoTimerUI();
    renderPomoTasksPanel();
    if (!opts || !opts.silentToast) {
      safeShowToast(`Đã chọn Focus: ${getActiveFocusLabel()}`);
    }
    return true;
  }

  function getCurrentExamPreset() {
    return EXAM_PRESETS.find(x => x.key === pomoRuntime.examSubject) || EXAM_PRESETS[0];
  }

  function getCurrentExamMinutes() {
    if (pomoRuntime.examSubject === 'custom') {
      return Math.max(1, Math.min(360, parseInt(pomoRuntime.examCustomMins, 10) || 60));
    }
    return getCurrentExamPreset().minutes;
  }

  function getDayChallenges(iso) {
    const p = ensurePomoState();
    const raw = p.challenges?.[iso];
    if (!raw) return [];
    if (Array.isArray(raw)) return raw;
    if (typeof raw === 'object') {
      return [{
        id: raw.id || `ch_legacy_${iso}`,
        targetSeconds: raw.targetSeconds || 0,
        startSeconds: typeof raw.startSeconds === 'number' ? raw.startSeconds : 0,
        accepted: !!raw.accepted,
        completed: !!raw.completed,
        gaveUp: !!raw.gaveUp,
        createdAt: raw.createdAt || 0
      }];
    }
    return [];
  }

  function ensureDayChallengesArray(iso) {
    const p = ensurePomoState();
    const raw = p.challenges?.[iso];
    if (Array.isArray(raw)) return raw;
    if (raw && typeof raw === 'object') {
      p.challenges[iso] = getDayChallenges(iso);
      return p.challenges[iso];
    }
    p.challenges[iso] = [];
    return p.challenges[iso];
  }

  function getChallengeProgressSeconds(ch, todayFocusedSec = getTodayFocusedSeconds()) {
    const start = typeof ch.startSeconds === 'number' ? ch.startSeconds : 0;
    return Math.max(0, todayFocusedSec - start);
  }

  function getChallengeRemainingSeconds(ch, todayFocusedSec = getTodayFocusedSeconds()) {
    return Math.max(0, (ch.targetSeconds || 0) - getChallengeProgressSeconds(ch, todayFocusedSec));
  }

  function checkTodayChallengeCompletion() {
    const iso = getTodayISO();
    const list = ensureDayChallengesArray(iso);
    if (!list.length) return;

    const todaySec = getTodayFocusedSeconds();
    let newlyCompleted = 0;

    list.forEach(ch => {
      if (!ch || !ch.accepted || ch.completed || ch.gaveUp) return;
      if (getChallengeProgressSeconds(ch, todaySec) >= ch.targetSeconds) {
        ch.completed = true;
        ch.completedAt = Date.now();
        newlyCompleted++;
      }
    });

    if (newlyCompleted > 0) {
      safeSaveState();
      playSoftAlarm();
      if (typeof document !== 'undefined') launchCelebrationConfetti();
      const msg = newlyCompleted > 1
        ? `🎉 Chúc mừng! Bạn vừa hoàn thành ${newlyCompleted} Today's Challenges!`
        : '🎉 Chúc mừng! Bạn đã hoàn thành Today\'s Challenge!';
      safeShowToast(msg);
      sendDesktopNotification(
        'Hoàn thành Today\'s Challenge!',
        newlyCompleted > 1
          ? `Tuyệt vời! Bạn vừa hoàn thành ${newlyCompleted} thử thách tập trung hôm nay.`
          : 'Tuyệt vời! Bạn đã đạt đủ thời gian tập trung mục tiêu.'
      );
      updateRailBadges();
    }
  }

  function creditFocusedSeconds(secToAdd) {
    if (secToAdd <= 0) return;
    const p = ensurePomoState();
    const iso = getTodayISO();
    if (!p.dailyLogs[iso]) p.dailyLogs[iso] = { seconds: 0, sessions: 0 };
    p.dailyLogs[iso].seconds += secToAdd;

    let creditedMastery = null;
    if (pomoRuntime.appMode === 'exam') {
      const ref = pomoRuntime.examMasteryRef;
      if (ref && ref.nodeId && root?.StudyOSMastery) {
        root.StudyOSMastery.creditSeconds(
          ref.subjectId,
          ref.nodeId,
          secToAdd,
          { skipSave: true, source: 'timer' }
        );
        creditedMastery = { subjectId: ref.subjectId, nodeId: ref.nodeId };
      }
    } else if (p.activeFocus) {
      if (p.activeFocus.source === 'mastery') {
        if (root?.StudyOSMastery) {
          root.StudyOSMastery.creditSeconds(
            p.activeFocus.subjectId,
            p.activeFocus.nodeId,
            secToAdd,
            { skipSave: true, source: 'timer' }
          );
          creditedMastery = { subjectId: p.activeFocus.subjectId, nodeId: p.activeFocus.nodeId };
        }
      } else {
        const t = p.tasks.find(x => x.id === p.activeFocus.taskId);
        if (t) {
          if (t.calTaskId && typeof state !== 'undefined') {
            const calT = (state.tasks || []).find(x => x.id === t.calTaskId);
            if (calT) calT.focusedSeconds = (calT.focusedSeconds || 0) + secToAdd;
          }
          if (p.activeFocus.subtaskId) {
            const st = (t.subtasks || []).find(s => s.id === p.activeFocus.subtaskId);
            if (st) st.seconds = (st.seconds || 0) + secToAdd;
          } else {
            t.directSeconds = (t.directSeconds || 0) + secToAdd;
          }
        }
      }
    }
    if (creditedMastery && root?.StudyOSHsgSetsSync && typeof root.StudyOSHsgSetsSync.recordFocusTimeChange === 'function') {
      root.StudyOSHsgSetsSync.recordFocusTimeChange(creditedMastery.subjectId, creditedMastery.nodeId);
    }
    safeSaveState();
    checkTodayChallengeCompletion();
    updateRailBadges();
  }

  function recordCompletedFocusSession(incrementPomoCounter = true) {
    const p = ensurePomoState();
    const iso = getTodayISO();
    if (!p.dailyLogs[iso]) p.dailyLogs[iso] = { seconds: 0, sessions: 0 };
    p.dailyLogs[iso].sessions += 1;
    if (incrementPomoCounter) p.focusCount += 1;
    safeSaveState();
    checkTodayChallengeCompletion();
    updateRailBadges();
  }

  // ================= FLOWMODORO & SESSION LOGS HELPERS =================
  function computeSuggestedBreakMinutes(durationSec, flowBreakRatio = 5) {
    const ratio = [4, 5, 6].includes(Number(flowBreakRatio)) ? Number(flowBreakRatio) : 5;
    const mins = Math.max(0, Number(durationSec) || 0) / 60;
    return Math.max(3, Math.min(30, Math.round(mins / ratio)));
  }

  function appendSessionLog(entry) {
    const p = ensurePomoState();
    const e = entry && typeof entry === 'object' ? entry : {};
    const durationSec = Math.max(0, Math.round(Number(e.durationSec) || 0));
    const endedAt = Number(e.endedAt) || Date.now();
    const startedAt = Number(e.startedAt) || Math.max(0, endedAt - durationSec * 1000);
    const mode = ['focus', 'flow', 'exam'].includes(e.mode) ? e.mode : 'focus';
    const log = {
      id: String(e.id || `ses_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`),
      isoDate: typeof e.isoDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.isoDate)
        ? e.isoDate
        : safeFormatDateISO(new Date(endedAt)),
      startedAt,
      endedAt,
      mode,
      durationSec,
      distractions: Math.max(0, parseInt(e.distractions, 10) || 0),
      note: String(e.note || '').trim().slice(0, 500),
      targetLabel: String(e.targetLabel || 'Focus session').trim().slice(0, 120) || 'Focus session',
      masteryRef: (e.masteryRef && e.masteryRef.nodeId)
        ? { subjectId: String(e.masteryRef.subjectId || ''), nodeId: String(e.masteryRef.nodeId) }
        : null
    };
    p.sessionLogs.push(log);
    if (p.sessionLogs.length > MAX_SESSION_LOGS) {
      p.sessionLogs = p.sessionLogs.slice(-MAX_SESSION_LOGS);
    }
    safeSaveState();
    return log;
  }

  function updateSessionLogNote(logId, noteText) {
    const p = ensurePomoState();
    const target = p.sessionLogs.find(l => l.id === logId);
    if (!target) return null;
    target.note = String(noteText || '').trim().slice(0, 500);
    safeSaveState();
    return target;
  }

  function buildActiveSessionContext(modeOverride) {
    const p = ensurePomoState();
    const isExam = modeOverride ? modeOverride === 'exam' : pomoRuntime.appMode === 'exam';
    const mode = isExam ? 'exam' : (modeOverride || (pomoRuntime.mode === 'flow' ? 'flow' : 'focus'));
    if (isExam) {
      const ref = pomoRuntime.examMasteryRef;
      const linkedSubName = ref?.examSubject
        ? (EXAM_PRESETS.find(x => x.key === ref.examSubject)?.name || getCurrentExamPreset().name)
        : getCurrentExamPreset().name;
      const label = (pomoRuntime.examName || '').trim() || ref?.displayName || linkedSubName;
      return {
        mode: 'exam',
        targetLabel: label,
        masteryRef: ref?.nodeId ? { subjectId: ref.subjectId, nodeId: ref.nodeId } : null,
        taskRef: null
      };
    }
    if (p.activeFocus?.source === 'mastery') {
      return {
        mode,
        targetLabel: getActiveFocusLabel(),
        masteryRef: { subjectId: p.activeFocus.subjectId, nodeId: p.activeFocus.nodeId },
        taskRef: null
      };
    }
    if (p.activeFocus?.source === 'quick' || (p.activeFocus && p.activeFocus.taskId)) {
      return {
        mode,
        targetLabel: getActiveFocusLabel(),
        masteryRef: null,
        taskRef: { taskId: p.activeFocus.taskId, subtaskId: p.activeFocus.subtaskId || null }
      };
    }
    return {
      mode,
      targetLabel: mode === 'flow' ? 'Flow session' : 'Focus session',
      masteryRef: null,
      taskRef: null
    };
  }

  function isExamActivelyTiming() {
    return pomoRuntime.appMode === 'exam' && pomoRuntime.examPhase === 'active';
  }

  function initCandidateDraft(opts = {}) {
    const p = ensurePomoState();
    const prof = p.settings.candidateProfile || {};
    const keepSbd = Boolean(opts.keepSbd);
    pomoRuntime.candidateDraft = {
      fullName: prof.rememberName !== false ? String(prof.fullName || '') : '',
      sbd: keepSbd ? String(pomoRuntime.candidateDraft?.sbd || '') : '',
      room: prof.rememberName !== false ? String(prof.room || '') : ''
    };
    pomoRuntime.candidateEditOpen = false;
  }

  function updateCandidateDraftField(field, rawValue) {
    const p = ensurePomoState();
    const maxLen = field === 'fullName' ? 80 : (field === 'sbd' ? 32 : 40);
    const val = String(rawValue ?? '').slice(0, maxLen);
    if (!pomoRuntime.candidateDraft || typeof pomoRuntime.candidateDraft !== 'object') {
      initCandidateDraft();
    }
    pomoRuntime.candidateDraft[field] = val;
    if (p.settings.candidateProfile?.rememberName !== false && (field === 'fullName' || field === 'room')) {
      p.settings.candidateProfile[field] = val.trim();
      safeSaveState();
    }
    savePomoSession();
  }

  function setCandidateRememberName(checked) {
    const p = ensurePomoState();
    p.settings.candidateProfile.rememberName = Boolean(checked);
    if (checked) {
      p.settings.candidateProfile.fullName = String(pomoRuntime.candidateDraft?.fullName || '').trim().slice(0, 80);
      p.settings.candidateProfile.room = String(pomoRuntime.candidateDraft?.room || '').trim().slice(0, 40);
    } else {
      p.settings.candidateProfile.fullName = '';
      p.settings.candidateProfile.room = '';
    }
    safeSaveState();
    savePomoSession();
  }

  function recordStudySessionAndCard(studyMode, durationSec, opts = {}) {
    if (pomoRuntime.appMode === 'exam' && pomoRuntime.examPhase !== 'active') return null;
    const p = ensurePomoState();
    const dur = Math.max(0, Math.round(durationSec));
    if (dur < 60) return null;
    const endedAt = Date.now();
    const startedAt = opts.startedAt || (pomoRuntime.sessionStartedAt > 0
      ? pomoRuntime.sessionStartedAt
      : Math.max(0, endedAt - dur * 1000));
    const distractions = Math.max(0, parseInt(pomoRuntime.sessionDistractions, 10) || 0);
    const ctx = buildActiveSessionContext(studyMode);
    const log = appendSessionLog({
      startedAt,
      endedAt,
      mode: ctx.mode,
      durationSec: dur,
      distractions,
      targetLabel: ctx.targetLabel,
      masteryRef: ctx.masteryRef
    });
    const breakBasis = Number(opts.breakBasisSec) > 0 ? Number(opts.breakBasisSec) : dur;
    const suggestedBreakMin = ctx.mode === 'flow'
      ? computeSuggestedBreakMinutes(breakBasis, p.settings.flowBreakRatio)
      : 0;
    const card = {
      logId: log.id,
      mode: ctx.mode,
      durationSec: dur,
      distractions,
      suggestedBreakMin,
      targetLabel: ctx.targetLabel,
      masteryRef: ctx.masteryRef,
      taskRef: ctx.taskRef,
      endedAt,
      noteSaved: false,
      savedNoteText: ''
    };
    if (!opts.skipPostCard) {
      pomoRuntime.postSessionCard = card;
    }
    return { log, card, suggestedBreakMin };
  }

  function emitFocusEvent(name, detail) {
    try {
      if (root && typeof root.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
        root.dispatchEvent(new CustomEvent(name, { detail }));
      }
    } catch {}
  }

  function flushUnsavedSeconds() {
    if (pomoRuntime.appMode === 'exam' && pomoRuntime.examPhase !== 'active') {
      pomoRuntime.unsavedSeconds = 0;
      return;
    }
    const whole = Math.floor(pomoRuntime.unsavedSeconds);
    if (whole > 0) {
      creditFocusedSeconds(whole);
      pomoRuntime.unsavedSeconds -= whole;
    }
  }

  function stopPomoInterval() {
    if (pomoRuntime.running && pomoRuntime.appMode === 'normal' && pomoRuntime.mode === 'flow' && pomoRuntime.flowStartBaseMs) {
      pomoRuntime.flowElapsedSec = Math.max(0, (Date.now() - pomoRuntime.flowStartBaseMs) / 1000);
      pomoRuntime.flowStartBaseMs = 0;
    } else if (pomoRuntime.running && pomoRuntime.endTimeMs && !(pomoRuntime.appMode === 'normal' && pomoRuntime.mode === 'flow')) {
      const prevRem = pomoRuntime.remainingSeconds;
      const nextRem = Math.max(0, (pomoRuntime.endTimeMs - Date.now()) / 1000);
      const tickSec = Math.max(0, prevRem - nextRem);
      pomoRuntime.remainingSeconds = nextRem;
      if (pomoRuntime.appMode === 'exam' && pomoRuntime.examPhase === 'reading') {
        pomoRuntime.examReadRemainingSec = nextRem;
      } else if (tickSec > 0) {
        if (isExamActivelyTiming()) {
          pomoRuntime.unsavedSeconds += tickSec;
          advanceBgNormalSession(tickSec);
        } else if (pomoRuntime.appMode === 'normal' && pomoRuntime.mode === 'focus') {
          pomoRuntime.unsavedSeconds += tickSec;
        }
      }
      pomoRuntime.endTimeMs = null;
    }
    flushUnsavedSeconds();
    pomoRuntime.running = false;
    clearInterval(pomoRuntime.intervalId);
    pomoRuntime.intervalId = null;
    pomoRuntime.lastTickMs = null;
  }

  function resetPomoToMode(mode, opts = {}) {
    const p = ensurePomoState();
    stopPomoInterval();
    pomoRuntime.mode = mode;
    pomoRuntime.flowElapsedSec = 0;
    pomoRuntime.flowStartBaseMs = 0;
    pomoRuntime.sessionStartedAt = 0;
    pomoRuntime.sessionDistractions = 0;
    pomoRuntime.examOverlapSeconds = 0;
    if (!opts.keepPostCard) {
      pomoRuntime.postSessionCard = null;
    }
    if (mode === 'flow') {
      pomoRuntime.totalSeconds = 0;
      pomoRuntime.remainingSeconds = 0;
    } else {
      const mins = mode === 'focus' ? p.settings.focusMinutes : p.settings.breakMinutes;
      pomoRuntime.totalSeconds = Math.max(60, mins * 60);
      pomoRuntime.remainingSeconds = pomoRuntime.totalSeconds;
    }
    updatePomoTimerUI();
  }

  function resetExamTimer(opts = {}) {
    stopPomoInterval();
    const p = ensurePomoState();
    const mins = getCurrentExamMinutes();
    const readMins = [3, 5, 10].includes(Number(p.settings.examReadMinutes)) ? Number(p.settings.examReadMinutes) : 5;
    pomoRuntime.examPhase = opts.phase || 'staging';
    pomoRuntime.examReadPendingTargetMins = mins;
    pomoRuntime.examReadTotalSec = readMins * 60;
    pomoRuntime.examReadRemainingSec = readMins * 60;
    pomoRuntime.examReadStartedAt = 0;
    pomoRuntime.totalSeconds = mins * 60;
    pomoRuntime.remainingSeconds = mins * 60;
    pomoRuntime.sessionStartedAt = 0;
    pomoRuntime.sessionDistractions = 0;
    if (!opts.keepCandidateDraft) {
      initCandidateDraft({ keepSbd: Boolean(opts.keepSbd) });
    }
    if (!opts.keepPostCard) {
      pomoRuntime.postSessionCard = null;
    }
    pomoRuntime.examAlert15Fired = false;
    pomoRuntime.examAlert5Fired = false;
    pomoRuntime.examEndLogged = false;
    updatePomoTimerUI();
  }

  async function enterExamReadingPhase(mins) {
    const p = ensurePomoState();
    if (pomoRuntime.appMode !== 'exam') return false;
    const validMins = [3, 5, 10].includes(Number(mins)) ? Number(mins) : p.settings.examReadMinutes;
    if (p.settings.examReadMinutes !== validMins) {
      p.settings.examReadMinutes = validMins;
      safeSaveState();
    }
    stopPomoInterval();
    const targetMins = Math.max(1, Math.min(360, Number(pomoRuntime.examReadPendingTargetMins) || getCurrentExamMinutes()));
    pomoRuntime.examReadPendingTargetMins = targetMins;
    pomoRuntime.examPhase = 'reading';
    pomoRuntime.examReadTotalSec = validMins * 60;
    pomoRuntime.examReadRemainingSec = validMins * 60;
    pomoRuntime.examReadStartedAt = Date.now();
    pomoRuntime.totalSeconds = validMins * 60;
    pomoRuntime.remainingSeconds = validMins * 60;
    pomoRuntime.sessionStartedAt = 0;
    pomoRuntime.examAlert15Fired = false;
    pomoRuntime.examAlert5Fired = false;
    pomoRuntime.candidateEditOpen = false;
    updatePomoTimerUI();
    if (!pomoRuntime.running) {
      await togglePomoTimer();
    }
    return true;
  }

  async function transitionToActiveExamPhase(opts = {}) {
    if (pomoRuntime.appMode !== 'exam') return false;
    stopPomoInterval();
    const targetMins = Math.max(1, Math.min(360, Number(pomoRuntime.examReadPendingTargetMins) || getCurrentExamMinutes()));
    pomoRuntime.examPhase = 'active';
    pomoRuntime.examReadRemainingSec = 0;
    pomoRuntime.candidateEditOpen = false;
    pomoRuntime.totalSeconds = targetMins * 60;
    pomoRuntime.remainingSeconds = targetMins * 60;
    pomoRuntime.sessionStartedAt = 0;
    pomoRuntime.sessionDistractions = 0;
    pomoRuntime.examAlert15Fired = false;
    pomoRuntime.examAlert5Fired = false;

    if (opts.fromAutoReadEnd) {
      playExamStartBell();
      safeShowToast('🔔 Hết giờ đọc đề — Bắt đầu tính giờ làm bài!');
      sendDesktopNotification('Hết giờ đọc đề!', 'Bắt đầu tính giờ làm bài chính thức.');
    }

    updatePomoTimerUI();
    if (opts.autoStart !== false && !pomoRuntime.running) {
      await togglePomoTimer();
    }
    return true;
  }

  function liveRemainingSeconds() {
    if (pomoRuntime.running && pomoRuntime.endTimeMs && !(pomoRuntime.appMode === 'normal' && pomoRuntime.mode === 'flow')) {
      return Math.max(0, (pomoRuntime.endTimeMs - Date.now()) / 1000);
    }
    return pomoRuntime.remainingSeconds;
  }

  function liveFlowElapsedSeconds() {
    if (pomoRuntime.running && pomoRuntime.appMode === 'normal' && pomoRuntime.mode === 'flow' && pomoRuntime.flowStartBaseMs) {
      return Math.max(0, (Date.now() - pomoRuntime.flowStartBaseMs) / 1000);
    }
    return Math.max(0, Number(pomoRuntime.flowElapsedSec) || 0);
  }

  function hasTimerProgress() {
    if (pomoRuntime.running) return true;
    if (pomoRuntime.appMode === 'normal' && pomoRuntime.mode === 'flow') {
      return liveFlowElapsedSeconds() > 0;
    }
    return pomoRuntime.remainingSeconds < pomoRuntime.totalSeconds && pomoRuntime.remainingSeconds > 0;
  }

  function canCarryNormalSessionToExam() {
    if (ensurePomoState().settings.keepFocusDuringExam === false) return false;
    return pomoRuntime.appMode === 'normal'
      && (pomoRuntime.mode === 'focus' || pomoRuntime.mode === 'flow')
      && hasTimerProgress();
  }

  function getLiveBgNormalSession() {
    const bg = pomoRuntime.bgNormalSession;
    if (!bg) return null;
    const out = {
      ...bg,
      completedPostCard: bg.completedPostCard ? { ...bg.completedPostCard } : null
    };
    const unappliedSec = (pomoRuntime.running && pomoRuntime.appMode === 'exam')
      ? Math.max(0, pomoRuntime.remainingSeconds - liveRemainingSeconds())
      : 0;
    if (unappliedSec > 0) {
      if (out.mode === 'flow') {
        out.flowElapsedSec = Math.max(0, (Number(out.flowElapsedSec) || 0) + unappliedSec);
        out.examOverlapSeconds = Math.max(0, (Number(out.examOverlapSeconds) || 0) + unappliedSec);
      } else if (out.mode === 'focus' && !out.completedDuringExam) {
        const consumed = Math.min(Math.max(0, Number(out.remainingSeconds) || 0), unappliedSec);
        out.remainingSeconds = Math.max(0, (Number(out.remainingSeconds) || 0) - consumed);
        out.examOverlapSeconds = Math.max(0, (Number(out.examOverlapSeconds) || 0) + consumed);
        if (out.remainingSeconds <= 0) {
          out.completedDuringExam = true;
        }
      }
    }
    return out;
  }

  function stashNormalSessionForExam() {
    const wasRunning = Boolean(pomoRuntime.running);
    stopPomoInterval();
    const isFlow = pomoRuntime.mode === 'flow';
    pomoRuntime.bgNormalSession = {
      mode: isFlow ? 'flow' : 'focus',
      totalSeconds: isFlow ? 0 : Math.max(60, Number(pomoRuntime.totalSeconds) || 0),
      remainingSeconds: isFlow ? 0 : Math.max(0, Number(pomoRuntime.remainingSeconds) || 0),
      flowElapsedSec: isFlow ? Math.max(0, Number(pomoRuntime.flowElapsedSec) || 0) : 0,
      sessionStartedAt: Number(pomoRuntime.sessionStartedAt) || 0,
      sessionDistractions: Math.max(0, parseInt(pomoRuntime.sessionDistractions, 10) || 0),
      examOverlapSeconds: Math.max(0, Number(pomoRuntime.examOverlapSeconds) || 0),
      wasRunning,
      completedDuringExam: false,
      completedPostCard: null
    };
    pomoRuntime.examOverlapSeconds = 0;
    return pomoRuntime.bgNormalSession;
  }

  function completeBackgroundFocusSessionSilently() {
    const bg = pomoRuntime.bgNormalSession;
    if (!bg || bg.mode !== 'focus' || bg.completedDuringExam) return null;
    bg.completedDuringExam = true;
    bg.remainingSeconds = 0;

    const pureFocusSec = Math.max(0, Math.round((bg.totalSeconds || 0) - (bg.examOverlapSeconds || 0)));
    let postCard = null;
    if (pureFocusSec >= 60) {
      const endedAt = Date.now();
      const startedAt = bg.sessionStartedAt > 0
        ? bg.sessionStartedAt
        : Math.max(0, endedAt - pureFocusSec * 1000);
      const distractions = Math.max(0, parseInt(bg.sessionDistractions, 10) || 0);
      const ctx = buildActiveSessionContext('focus');
      const log = appendSessionLog({
        startedAt,
        endedAt,
        mode: 'focus',
        durationSec: pureFocusSec,
        distractions,
        targetLabel: ctx.targetLabel,
        masteryRef: ctx.masteryRef
      });
      postCard = {
        logId: log.id,
        mode: 'focus',
        durationSec: pureFocusSec,
        distractions,
        suggestedBreakMin: 0,
        targetLabel: ctx.targetLabel,
        masteryRef: ctx.masteryRef,
        taskRef: ctx.taskRef,
        endedAt,
        noteSaved: false,
        savedNoteText: ''
      };
      bg.completedPostCard = postCard;
    }
    recordCompletedFocusSession(true);
    return postCard;
  }

  function advanceBgNormalSession(examTickSec) {
    const bg = pomoRuntime.bgNormalSession;
    const tick = Number(examTickSec) || 0;
    if (!bg || tick <= 0) return;

    if (bg.mode === 'flow') {
      bg.flowElapsedSec = Math.max(0, (Number(bg.flowElapsedSec) || 0) + tick);
      bg.examOverlapSeconds = Math.max(0, (Number(bg.examOverlapSeconds) || 0) + tick);
    } else if (bg.mode === 'focus' && !bg.completedDuringExam) {
      const consumed = Math.min(Math.max(0, Number(bg.remainingSeconds) || 0), tick);
      bg.remainingSeconds = Math.max(0, (Number(bg.remainingSeconds) || 0) - consumed);
      bg.examOverlapSeconds = Math.max(0, (Number(bg.examOverlapSeconds) || 0) + consumed);
      if (bg.remainingSeconds <= 0) {
        completeBackgroundFocusSessionSilently();
      }
    }
  }

  async function restoreBgNormalSessionAfterExam(opts = {}) {
    const bg = pomoRuntime.bgNormalSession;
    if (!bg) {
      resetPomoToMode('focus');
      return false;
    }
    pomoRuntime.bgNormalSession = null;
    const p = ensurePomoState();

    if (bg.mode === 'focus' && bg.completedDuringExam) {
      const nextMode = p.settings.noBreak ? 'focus' : 'break';
      resetPomoToMode(nextMode, { keepPostCard: Boolean(bg.completedPostCard) });
      if (bg.completedPostCard) {
        pomoRuntime.postSessionCard = bg.completedPostCard;
      }
      updatePomoTimerUI();
      if (!opts.silentToast) {
        safeShowToast(p.settings.noBreak
          ? '✓ Phiên Focus trước đã hoàn thành trong lúc thi!'
          : '✓ Phiên Focus trước đã hoàn thành trong lúc thi! Sẵn sàng nghỉ Break.');
      }
      return true;
    }

    if (bg.mode === 'flow') {
      pomoRuntime.mode = 'flow';
      pomoRuntime.totalSeconds = 0;
      pomoRuntime.remainingSeconds = 0;
      pomoRuntime.flowElapsedSec = Math.max(0, Number(bg.flowElapsedSec) || 0);
      pomoRuntime.flowStartBaseMs = 0;
      pomoRuntime.sessionStartedAt = Number(bg.sessionStartedAt) || 0;
      pomoRuntime.sessionDistractions = Math.max(0, parseInt(bg.sessionDistractions, 10) || 0);
      pomoRuntime.examOverlapSeconds = Math.max(0, Number(bg.examOverlapSeconds) || 0);
      pomoRuntime.postSessionCard = null;
      updatePomoTimerUI();
      if (opts.autoResume !== false && !pomoRuntime.running) {
        await togglePomoTimer();
      }
      if (!opts.silentToast) {
        const clk = formatPomoClock(pomoRuntime.flowElapsedSec, true);
        safeShowToast(`▶ Tiếp tục phiên Flow ∞ (${clk})!`);
      }
      return true;
    }

    // bg.mode === 'focus' still has remainingSeconds > 0
    pomoRuntime.mode = 'focus';
    pomoRuntime.totalSeconds = Math.max(60, Number(bg.totalSeconds) || (p.settings.focusMinutes * 60));
    pomoRuntime.remainingSeconds = Math.max(1, Math.min(pomoRuntime.totalSeconds, Number(bg.remainingSeconds) || 0));
    pomoRuntime.flowElapsedSec = 0;
    pomoRuntime.flowStartBaseMs = 0;
    pomoRuntime.sessionStartedAt = Number(bg.sessionStartedAt) || 0;
    pomoRuntime.sessionDistractions = Math.max(0, parseInt(bg.sessionDistractions, 10) || 0);
    pomoRuntime.examOverlapSeconds = Math.max(0, Number(bg.examOverlapSeconds) || 0);
    pomoRuntime.postSessionCard = null;
    updatePomoTimerUI();
    if (opts.autoResume !== false && !pomoRuntime.running) {
      await togglePomoTimer();
    }
    if (!opts.silentToast) {
      const clk = formatPomoClock(pomoRuntime.remainingSeconds, false);
      const minusTxt = pomoRuntime.examOverlapSeconds >= 60
        ? ` · đã trừ ${formatDurationShort(pomoRuntime.examOverlapSeconds)} thi`
        : '';
      safeShowToast(`▶ Tiếp tục phiên Focus (còn ${clk}${minusTxt})!`);
    }
    return true;
  }

  function buildFinishedExamSnapshot(elapsedSec) {
    const ref = pomoRuntime.examMasteryRef;
    const subForModal = ref?.examSubject || (pomoRuntime.examSubject === 'custom' ? 'toan' : pomoRuntime.examSubject);
    const examTitle = (pomoRuntime.examName || '').trim() || ref?.displayName || '';
    const durSec = Math.max(0, Math.round(Number(elapsedSec) || 0));
    const elapsedMins = durSec > 10
      ? Math.max(1, Math.round(durSec / 60))
      : Math.max(1, Math.round((pomoRuntime.totalSeconds || 0) / 60));
    return {
      subject: subForModal,
      name: examTitle,
      duration: elapsedMins,
      elapsedSec: durSec,
      masteryRef: ref && ref.nodeId ? {
        subjectId: ref.subjectId,
        nodeId: ref.nodeId,
        setNodeId: ref.setNodeId || '',
        categoryId: ref.categoryId || '',
        displayName: ref.displayName || '',
        setName: ref.setName || '',
        hsgSyncRef: ref.hsgSyncRef ? { ...ref.hsgSyncRef } : null,
        scoringTemplate: ref.scoringTemplate ? JSON.parse(JSON.stringify(ref.scoringTemplate)) : null
      } : null,
      finishedAt: Date.now()
    };
  }

  function finishExamToBgNormal(opts = {}) {
    if (!pomoRuntime.bgNormalSession) return { returned: false, bgMode: null, resumed: false };
    const prevBgMode = pomoRuntime.bgNormalSession.mode;
    const bgWasCompleted = prevBgMode === 'focus' && Boolean(pomoRuntime.bgNormalSession.completedDuringExam);
    pomoRuntime.examMasteryRef = null;
    pomoRuntime.examPhase = 'idle';
    pomoRuntime.appMode = 'normal';
    pomoRuntime.examAlert15Fired = false;
    pomoRuntime.examAlert5Fired = false;
    pomoRuntime.examReadRemainingSec = 0;
    pomoRuntime.examReadStartedAt = 0;
    pomoRuntime.candidateEditOpen = false;
    pomoRuntime.examEndLogged = false;
    restoreBgNormalSessionAfterExam({
      autoResume: opts.autoResume !== false,
      silentToast: Boolean(opts.silentToast)
    });
    return {
      returned: true,
      bgMode: prevBgMode,
      resumed: !bgWasCompleted && opts.autoResume !== false && Boolean(pomoRuntime.running)
    };
  }

  function openPendingExamSubmitModal() {
    const snap = pomoRuntime.pendingExamSubmit;
    if (!snap) return false;
    pomoRuntime.pendingExamSubmit = null;
    updatePomoTimerUI();

    let existingExam = null;
    const preset = {
      subject: snap.subject || 'toan',
      name: snap.name || '',
      duration: Math.max(1, Number(snap.duration) || 60)
    };
    const ref = snap.masteryRef;
    if (ref && ref.nodeId) {
      const ctx = root?.StudyOSMastery?.resolveExamContext?.(ref.subjectId, ref.nodeId);
      existingExam = ctx?.linkedExam || null;
      preset.categoryId = ref.categoryId || ctx?.categoryId || '';
      preset.masteryRef = {
        subjectId: ref.subjectId,
        nodeId: ref.nodeId,
        setNodeId: ref.setNodeId || ctx?.setNode?.id || ''
      };
    }

    if (typeof openExamModal === 'function') {
      if (existingExam) {
        openExamModal(existingExam, { autoGrade: true, duration: preset.duration, masteryRef: preset.masteryRef });
        const durEl = document.getElementById('exam-duration');
        if (durEl && preset.duration > 0) durEl.value = String(preset.duration);
      } else {
        openExamModal(null, preset);
      }
      return true;
    }
    return false;
  }

  function handleExamCountdownFinished() {
    const completedDur = Math.round(pomoRuntime.totalSeconds);
    const hasBg = Boolean(pomoRuntime.bgNormalSession);
    const logged = !pomoRuntime.examEndLogged
      ? recordStudySessionAndCard('exam', completedDur, { skipPostCard: hasBg })
      : null;
    if (!pomoRuntime.examEndLogged) {
      recordCompletedFocusSession(false);
      pomoRuntime.examEndLogged = true;
    }
    pomoRuntime.sessionStartedAt = 0;
    pomoRuntime.sessionDistractions = 0;

    if (hasBg) {
      const pendingSnap = buildFinishedExamSnapshot(completedDur);
      pomoRuntime.pendingExamSubmit = pendingSnap;
      const ret = finishExamToBgNormal({ autoResume: true, silentToast: true });
      renderPomoTasksPanel();
      updatePomoTimerUI();
      emitFocusEvent('studyos:focus-session-end', {
        appMode: 'exam',
        mode: 'exam',
        durationSec: completedDur,
        distractions: logged?.log?.distractions || 0,
        log: logged?.log || null,
        suggestedBreakMin: 0,
        resumedBg: Boolean(ret.resumed)
      });
      if (ret.resumed) {
        const bgLbl = ret.bgMode === 'flow'
          ? `Flow ∞ (${formatPomoClock(pomoRuntime.flowElapsedSec, true)})`
          : `Focus (còn ${formatPomoClock(pomoRuntime.remainingSeconds, false)})`;
        safeShowToast(`Hết giờ làm bài! Đã tự chuyển lại phiên ${bgLbl} — nhấn "Lưu điểm đề vừa thi" khi sẵn sàng.`);
        sendDesktopNotification('Hết giờ làm bài thi!', `Đã tự tiếp tục phiên ${bgLbl}. Nhớ lưu điểm đề thi nhé.`);
      } else {
        const nextLbl = ensurePomoState().settings.noBreak ? 'Focus mới' : 'nghỉ Break';
        safeShowToast(`Hết giờ làm bài! Phiên Focus trước đã hoàn thành — sẵn sàng ${nextLbl} và lưu điểm đề.`);
        sendDesktopNotification('Hết giờ làm bài thi!', `Phiên Focus trước cũng đã hoàn thành — sẵn sàng ${nextLbl}.`);
      }
      return { returnedToBg: true, resumed: ret.resumed, pendingExamSubmit: pendingSnap };
    }

    renderPomoTasksPanel();
    updatePomoTimerUI();
    emitFocusEvent('studyos:focus-session-end', {
      appMode: 'exam',
      mode: 'exam',
      durationSec: completedDur,
      distractions: logged?.log?.distractions || 0,
      log: logged?.log || null,
      suggestedBreakMin: 0,
      resumedBg: false
    });
    safeShowToast('Hết giờ làm bài! Nhấn "Nộp bài & Lưu điểm" để ghi kết quả.');
    sendDesktopNotification('Hết giờ làm bài thi!', 'Nhấn "Nộp bài & Lưu điểm" để lưu kết quả đề thi.');
    return { returnedToBg: false, resumed: false, pendingExamSubmit: null };
  }

  function addFiveMinutes(opts = {}) {
    const isExam = pomoRuntime.appMode === 'exam';
    if (!isExam && pomoRuntime.mode !== 'focus') return false;
    pomoRuntime.totalSeconds = Math.max(60, (pomoRuntime.totalSeconds || 0) + 300);
    pomoRuntime.remainingSeconds = Math.max(0, (pomoRuntime.remainingSeconds || 0) + 300);
    if (pomoRuntime.running && pomoRuntime.endTimeMs) {
      pomoRuntime.endTimeMs += 300 * 1000;
    }
    if (isExam) {
      const rem = liveRemainingSeconds();
      if (rem > 15 * 60) pomoRuntime.examAlert15Fired = false;
      if (rem > 5 * 60) pomoRuntime.examAlert5Fired = false;
    }
    if (!opts.skipUI) {
      updatePomoTimerUI();
      safeShowToast('+5 phút');
    }
    return true;
  }

  // ================= LƯU / KHÔI PHỤC PHIÊN (theo thiết bị) =================
  const POMO_SESSION_KEY = 'studyos_pomo_session';
  const POMO_SESSION_MAX_AGE = 24 * 3600 * 1000;

  function savePomoSession() {
    try {
      if (typeof localStorage === 'undefined') return;
      const hasLinkedExamSession = pomoRuntime.appMode === 'exam' && Boolean(pomoRuntime.examMasteryRef?.nodeId);
      const hasBgNormal = pomoRuntime.appMode === 'exam' && Boolean(pomoRuntime.bgNormalSession);
      const hasExamRoomState = pomoRuntime.appMode === 'exam' && ['staging', 'reading', 'active'].includes(pomoRuntime.examPhase);
      const hasPendingSubmit = pomoRuntime.appMode === 'normal' && Boolean(pomoRuntime.pendingExamSubmit);
      if (!hasTimerProgress() && !hasLinkedExamSession && !hasBgNormal && !hasExamRoomState && !hasPendingSubmit) {
        localStorage.removeItem(POMO_SESSION_KEY);
        return;
      }
      localStorage.setItem(POMO_SESSION_KEY, JSON.stringify({
        appMode: pomoRuntime.appMode,
        mode: pomoRuntime.mode,
        examPhase: pomoRuntime.appMode === 'exam' ? (pomoRuntime.examPhase || 'staging') : 'idle',
        examReadTotalSec: pomoRuntime.examReadTotalSec || 300,
        examReadRemainingSec: pomoRuntime.appMode === 'exam' && pomoRuntime.examPhase === 'reading'
          ? liveRemainingSeconds()
          : (pomoRuntime.examReadRemainingSec || 0),
        examReadStartedAt: pomoRuntime.examReadStartedAt || 0,
        examReadPendingTargetMins: pomoRuntime.examReadPendingTargetMins || getCurrentExamMinutes(),
        candidateDraft: pomoRuntime.candidateDraft ? { ...pomoRuntime.candidateDraft } : { fullName: '', sbd: '', room: '' },
        examSubject: pomoRuntime.examSubject,
        examCustomMins: pomoRuntime.examCustomMins,
        examName: pomoRuntime.examName,
        examAlert15: pomoRuntime.examAlert15,
        examAlert5: pomoRuntime.examAlert5,
        examAlert15Fired: pomoRuntime.examAlert15Fired,
        examAlert5Fired: pomoRuntime.examAlert5Fired,
        examEndLogged: Boolean(pomoRuntime.examEndLogged),
        pendingExamSubmit: pomoRuntime.pendingExamSubmit ? { ...pomoRuntime.pendingExamSubmit } : null,
        examMasteryRef: pomoRuntime.examMasteryRef ? { ...pomoRuntime.examMasteryRef } : null,
        totalSeconds: pomoRuntime.totalSeconds,
        remainingSeconds: liveRemainingSeconds(),
        flowElapsedSec: liveFlowElapsedSeconds(),
        sessionStartedAt: pomoRuntime.sessionStartedAt || 0,
        sessionDistractions: pomoRuntime.sessionDistractions || 0,
        examOverlapSeconds: pomoRuntime.examOverlapSeconds || 0,
        bgNormalSession: getLiveBgNormalSession(),
        running: pomoRuntime.running,
        savedAt: Date.now()
      }));
    } catch (e) { /* ignore */ }
  }

  function restorePomoSession() {
    try {
      if (typeof localStorage === 'undefined') return false;
      const raw = localStorage.getItem(POMO_SESSION_KEY);
      if (!raw) return false;
      const s = JSON.parse(raw);
      if (!s || Date.now() - (s.savedAt || 0) > POMO_SESSION_MAX_AGE) {
        localStorage.removeItem(POMO_SESSION_KEY);
        return false;
      }
      const rawBg = s.bgNormalSession && typeof s.bgNormalSession === 'object' ? s.bgNormalSession : null;
      const hasValidBg = s.appMode === 'exam' && rawBg && (rawBg.mode === 'focus' || rawBg.mode === 'flow');
      const isFlowSession = s.appMode !== 'exam' && s.mode === 'flow';
      const hasValidExamClock = s.totalSeconds > 0 && s.remainingSeconds > 0 && s.remainingSeconds <= s.totalSeconds + 1;
      const hasSavedExamPhase = s.appMode === 'exam' && ['staging', 'reading', 'active'].includes(s.examPhase);
      const hasValidExam = s.appMode === 'exam' && (hasValidExamClock || Boolean(s.examMasteryRef?.nodeId) || hasValidBg || hasSavedExamPhase);

      if (isFlowSession) {
        if (!(Number(s.flowElapsedSec) > 0) && !s.running) return false;
      } else if (s.appMode === 'exam') {
        if (!hasValidExam) return false;
      } else {
        if (!hasValidExamClock) return false;
      }

      stopPomoInterval();
      pomoRuntime.appMode = s.appMode === 'exam' ? 'exam' : 'normal';
      pomoRuntime.mode = isFlowSession ? 'flow' : (s.mode === 'break' ? 'break' : 'focus');
      pomoRuntime.examSubject = s.examSubject || 'hsg';
      pomoRuntime.examCustomMins = s.examCustomMins || 60;
      pomoRuntime.examName = s.examName || '';
      if (pomoRuntime.appMode === 'exam') {
        const p = ensurePomoState();
        const fallbackReadSec = (p.settings.examReadMinutes || 5) * 60;
        const legacyInProgress = s.running || (s.totalSeconds > 0 && s.remainingSeconds < s.totalSeconds);
        pomoRuntime.examPhase = ['staging', 'reading', 'active'].includes(s.examPhase)
          ? s.examPhase
          : (legacyInProgress ? 'active' : 'staging');
        pomoRuntime.examReadTotalSec = Math.max(60, Number(s.examReadTotalSec) || fallbackReadSec);
        pomoRuntime.examReadRemainingSec = Math.max(0, Number(s.examReadRemainingSec ?? pomoRuntime.examReadTotalSec));
        pomoRuntime.examReadStartedAt = Number(s.examReadStartedAt) || 0;
        pomoRuntime.examReadPendingTargetMins = Math.max(1, Math.min(360, Number(s.examReadPendingTargetMins) || getCurrentExamMinutes()));
        if (s.candidateDraft && typeof s.candidateDraft === 'object') {
          pomoRuntime.candidateDraft = {
            fullName: String(s.candidateDraft.fullName || '').slice(0, 80),
            sbd: String(s.candidateDraft.sbd || '').slice(0, 32),
            room: String(s.candidateDraft.room || '').slice(0, 40)
          };
        } else {
          initCandidateDraft();
        }
        pomoRuntime.candidateEditOpen = false;
      } else {
        pomoRuntime.examPhase = 'idle';
      }
      if (typeof s.examAlert15 === 'boolean') pomoRuntime.examAlert15 = s.examAlert15;
      if (typeof s.examAlert5 === 'boolean') pomoRuntime.examAlert5 = s.examAlert5;
      pomoRuntime.examAlert15Fired = !!s.examAlert15Fired;
      pomoRuntime.examAlert5Fired = !!s.examAlert5Fired;
      pomoRuntime.examEndLogged = Boolean(s.examEndLogged);
      pomoRuntime.pendingExamSubmit = (pomoRuntime.appMode === 'normal' && s.pendingExamSubmit && typeof s.pendingExamSubmit === 'object')
        ? { ...s.pendingExamSubmit }
        : null;
      if (pomoRuntime.appMode === 'exam' && s.examMasteryRef && typeof s.examMasteryRef === 'object' && s.examMasteryRef.nodeId) {
        const M = root?.StudyOSMastery;
        const found = M ? M.findNode(s.examMasteryRef.nodeId, s.examMasteryRef.subjectId) : null;
        if (found) {
          pomoRuntime.examMasteryRef = {
            ...s.examMasteryRef,
            subjectId: found.subject.id
          };
        } else {
          pomoRuntime.examMasteryRef = null;
        }
      } else {
        pomoRuntime.examMasteryRef = null;
      }

      if (isFlowSession) {
        pomoRuntime.flowElapsedSec = Math.max(0, Number(s.flowElapsedSec) || 0);
        pomoRuntime.flowStartBaseMs = 0;
        pomoRuntime.totalSeconds = 0;
        pomoRuntime.remainingSeconds = 0;
        pomoRuntime.sessionStartedAt = Number(s.sessionStartedAt) || (Date.now() - Math.floor(pomoRuntime.flowElapsedSec * 1000));
      } else if (pomoRuntime.appMode === 'exam' && !hasValidExamClock) {
        const fallbackMins = getCurrentExamMinutes();
        pomoRuntime.flowElapsedSec = 0;
        pomoRuntime.flowStartBaseMs = 0;
        pomoRuntime.totalSeconds = fallbackMins * 60;
        pomoRuntime.remainingSeconds = fallbackMins * 60;
        pomoRuntime.sessionStartedAt = 0;
      } else {
        pomoRuntime.flowElapsedSec = 0;
        pomoRuntime.flowStartBaseMs = 0;
        pomoRuntime.totalSeconds = s.totalSeconds;
        pomoRuntime.remainingSeconds = s.remainingSeconds;
        const alreadyMs = Math.max(0, Math.round((s.totalSeconds - s.remainingSeconds) * 1000));
        pomoRuntime.sessionStartedAt = Number(s.sessionStartedAt) || (alreadyMs > 0 ? (Date.now() - alreadyMs) : 0);
      }
      pomoRuntime.sessionDistractions = Math.max(0, parseInt(s.sessionDistractions, 10) || 0);
      pomoRuntime.examOverlapSeconds = Math.max(0, Number(s.examOverlapSeconds) || 0);

      if (hasValidBg) {
        const bgMode = rawBg.mode === 'flow' ? 'flow' : 'focus';
        const bgTotal = bgMode === 'flow' ? 0 : Math.max(60, Number(rawBg.totalSeconds) || (ensurePomoState().settings.focusMinutes * 60));
        const bgRem = bgMode === 'flow' ? 0 : Math.max(0, Math.min(bgTotal, Number(rawBg.remainingSeconds) || 0));
        const bgFlow = bgMode === 'flow' ? Math.max(0, Number(rawBg.flowElapsedSec) || 0) : 0;
        const bgCompleted = bgMode === 'focus' && (Boolean(rawBg.completedDuringExam) || bgRem <= 0);
        pomoRuntime.bgNormalSession = {
          mode: bgMode,
          totalSeconds: bgTotal,
          remainingSeconds: bgCompleted ? 0 : bgRem,
          flowElapsedSec: bgFlow,
          sessionStartedAt: Math.max(0, Number(rawBg.sessionStartedAt) || 0),
          sessionDistractions: Math.max(0, parseInt(rawBg.sessionDistractions, 10) || 0),
          examOverlapSeconds: Math.max(0, Number(rawBg.examOverlapSeconds) || 0),
          wasRunning: Boolean(rawBg.wasRunning),
          completedDuringExam: bgCompleted,
          completedPostCard: rawBg.completedPostCard && typeof rawBg.completedPostCard === 'object'
            ? { ...rawBg.completedPostCard }
            : null
        };
      } else {
        pomoRuntime.bgNormalSession = null;
      }

      pomoRuntime.running = false;
      if (pomoRuntime.appMode === 'exam' && typeof document !== 'undefined') {
        pomoRuntime.panelOpen = false;
        document.getElementById('btn-pomo-toggle-tasks')?.classList.remove('active');
        const nameInp = document.getElementById('pomo-exam-name');
        if (nameInp) nameInp.value = pomoRuntime.examName;
        const minsInp = document.getElementById('pomo-exam-custom-mins');
        if (minsInp) minsInp.value = pomoRuntime.examCustomMins;
        const a15 = document.getElementById('pomo-exam-alert15');
        const a5 = document.getElementById('pomo-exam-alert5');
        if (a15) a15.checked = pomoRuntime.examAlert15;
        if (a5) a5.checked = pomoRuntime.examAlert5;
      }
      updatePomoTimerUI();
      const restoredIdleExamWithBg = pomoRuntime.appMode === 'exam' && pomoRuntime.bgNormalSession && !hasTimerProgress();
      safeShowToast(restoredIdleExamWithBg
        ? 'Đã khôi phục phiên đang dở — bấm Start để thi hoặc quay lại Học bình thường.'
        : 'Đã khôi phục phiên đang dở — bấm Resume để tiếp tục.');
      return true;
    } catch (e) { return false; }
  }

  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('beforeunload', () => { flushUnsavedSeconds(); savePomoSession(); });
    window.addEventListener('pagehide', () => { flushUnsavedSeconds(); savePomoSession(); });
  }
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') { flushUnsavedSeconds(); savePomoSession(); }
    });
  }

  function updateRailBadges() {
    if (typeof document === 'undefined') return;
    const { current } = computeStreaks();
    const streakEl = document.getElementById('pomo-rail-streak-num');
    if (streakEl) streakEl.textContent = String(current);

    const chBtn = document.getElementById('btn-pomo-challenge');
    const chSub = document.getElementById('pomo-rail-challenge-sub');
    if (!chBtn || !chSub) return;

    const visible = getDayChallenges(getTodayISO()).filter(c => c.accepted && !c.gaveUp);
    const activeList = visible.filter(c => !c.completed);
    const doneList = visible.filter(c => c.completed);

    chBtn.classList.remove('active', 'challenge-done');

    if (activeList.length > 0) {
      const todaySec = getTodayFocusedSeconds();
      const minLeftSec = Math.min(...activeList.map(c => getChallengeRemainingSeconds(c, todaySec)));
      const leftMins = Math.max(1, Math.ceil(minLeftSec / 60));
      const h = Math.floor(leftMins / 60);
      const m = leftMins % 60;
      const timeTxt = h > 0 ? (m > 0 ? `${h}h${m}` : `${h}h`) : `${m}m`;
      chBtn.classList.add('active');
      chSub.textContent = activeList.length > 1 ? `${activeList.length}·${timeTxt}` : timeTxt;
      chSub.classList.remove('hidden');
    } else if (doneList.length > 0) {
      chBtn.classList.add('challenge-done');
      chSub.textContent = doneList.length > 1 ? `✓${doneList.length}` : '✓';
      chSub.classList.remove('hidden');
    } else {
      chSub.textContent = '';
      chSub.classList.add('hidden');
    }
  }

  let lastPresetStripSig = '';
  function renderPresetStrip(hideStrip) {
    const strip = document.getElementById('pomo-preset-strip');
    if (!strip) return;
    strip.classList.toggle('hidden', Boolean(hideStrip));
    if (hideStrip) return;
    const p = ensurePomoState();
    const presets = p.settings.presets || [];
    const sig = JSON.stringify({
      f: p.settings.focusMinutes,
      b: p.settings.breakMinutes,
      m: pomoRuntime.mode,
      presets
    });
    if (sig === lastPresetStripSig) return;
    lastPresetStripSig = sig;
    strip.innerHTML = `
      <span class="pomo-preset-label" title="Preset phiên nhanh">⚡</span>
      ${presets.map(pr => {
        const isAct = pomoRuntime.mode === 'focus' && p.settings.focusMinutes === pr.focusMinutes && p.settings.breakMinutes === pr.breakMinutes;
        return `<button type="button" class="pomo-preset-chip ${isAct ? 'active' : ''}" data-pick-preset="${safeEscapeHtml(pr.id)}" title="Đặt Focus ${pr.focusMinutes}p / Break ${pr.breakMinutes}p">${safeEscapeHtml(pr.name)}</button>`;
      }).join('')}
      <button type="button" class="pomo-preset-gear" id="btn-pomo-preset-manage" title="Tùy chỉnh Preset trong Settings">⚙</button>
    `;
    strip.querySelectorAll('[data-pick-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const pr = (ensurePomoState().settings.presets || []).find(x => x.id === btn.dataset.pickPreset);
        if (!pr) return;
        const stP = ensurePomoState();
        stP.settings.focusMinutes = pr.focusMinutes;
        stP.settings.breakMinutes = pr.breakMinutes;
        safeSaveState();
        resetPomoToMode('focus');
        renderPomoTasksPanel();
        safeShowToast(`Đã chọn preset: ${pr.name}`);
      });
    });
    strip.querySelector('#btn-pomo-preset-manage')?.addEventListener('click', (e) => {
      e.stopPropagation();
      openSettingsDrawer();
    });
  }

  let renderedPostCardKey = null;
  function renderPostSessionCard() {
    const host = document.getElementById('pomo-post-session-host');
    if (!host) return;
    const card = pomoRuntime.postSessionCard;
    if (!card) {
      if (renderedPostCardKey !== null) {
        host.innerHTML = '';
        host.classList.add('hidden');
        renderedPostCardKey = null;
      }
      return;
    }
    const key = `${card.logId}:${card.noteSaved ? 1 : 0}`;
    if (key === renderedPostCardKey) return;
    renderedPostCardKey = key;
    host.classList.remove('hidden');

    const durTxt = formatDurationShort(card.durationSec);
    const modeTxt = card.mode === 'flow' ? 'Flow ∞' : (card.mode === 'exam' ? 'Thi thật' : 'Focus');
    const distTxt = card.distractions > 0 ? ` (${card.distractions} phân tâm)` : '';
    const hasTarget = Boolean(card.masteryRef || card.taskRef);
    const syncText = card.masteryRef
      ? `Lưu vào ghi chú Chuyên đề`
      : (card.taskRef ? `Lưu vào ghi chú Task` : `Chưa gắn Chuyên đề/Task (chỉ lưu Nhật ký phiên)`);

    host.innerHTML = `
      <div class="pomo-post-session-card" role="region" aria-label="Ghi chú nhanh sau phiên học">
        <div class="pomo-post-head">
          <div class="pomo-post-summary">
            <span class="pomo-post-badge mode-${safeEscapeHtml(card.mode)}">${safeEscapeHtml(modeTxt)}</span>
            <span class="pomo-post-title">✓ Vừa xong ${safeEscapeHtml(durTxt)}${safeEscapeHtml(distTxt)}</span>
          </div>
          <div class="pomo-post-head-actions">
            ${card.suggestedBreakMin > 0 ? `
              <button type="button" class="pomo-post-break-btn" id="btn-pomo-suggested-break">
                ☕ Nghỉ gợi ý ${card.suggestedBreakMin} phút
              </button>
            ` : ''}
            <button type="button" class="btn-icon pomo-post-close" id="btn-pomo-post-close" title="Đóng">✕</button>
          </div>
        </div>
        ${card.noteSaved ? `
          <div class="pomo-post-saved-msg">✓ Đã lưu ghi chú: “${safeEscapeHtml(card.savedNoteText)}”</div>
        ` : `
          <form class="pomo-post-form" id="form-pomo-post-note" autocomplete="off">
            <input type="text" id="pomo-post-note-inp" class="pomo-post-note-inp" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="Ghi chú 1 dòng vừa làm được gì (tùy chọn)..." />
            <button type="submit" class="btn-primary btn-sm" id="btn-pomo-post-save">Lưu ghi chú</button>
          </form>
          <label class="pomo-post-sync-lbl ${hasTarget ? '' : 'is-disabled'}">
            <input type="checkbox" id="pomo-post-sync-note" ${hasTarget ? 'checked' : 'disabled'} />
            <span>${safeEscapeHtml(syncText)}${hasTarget && card.targetLabel ? ` · <strong>${safeEscapeHtml(card.targetLabel)}</strong>` : ''}</span>
          </label>
        `}
      </div>
    `;

    if (typeof window.hardenVietnameseTextInputs === 'function') {
      window.hardenVietnameseTextInputs(host);
    }

    host.querySelector('#btn-pomo-post-close')?.addEventListener('click', () => {
      pomoRuntime.postSessionCard = null;
      renderPostSessionCard();
    });

    host.querySelector('#btn-pomo-suggested-break')?.addEventListener('click', async () => {
      const mins = Math.max(3, Math.min(30, Number(card.suggestedBreakMin) || 5));
      pomoRuntime.postSessionCard = null;
      pomoRuntime.appMode = 'normal';
      pomoRuntime.mode = 'break';
      pomoRuntime.flowElapsedSec = 0;
      pomoRuntime.flowStartBaseMs = 0;
      pomoRuntime.sessionStartedAt = 0;
      pomoRuntime.sessionDistractions = 0;
      pomoRuntime.totalSeconds = mins * 60;
      pomoRuntime.remainingSeconds = mins * 60;
      renderPostSessionCard();
      updatePomoTimerUI();
      if (!pomoRuntime.running) {
        await togglePomoTimer();
      }
      safeShowToast(`☕ Bắt đầu nghỉ gợi ý ${mins} phút!`);
    });

    const noteForm = host.querySelector('#form-pomo-post-note');
    const noteInp = host.querySelector('#pomo-post-note-inp');
    if (noteForm && noteInp) {
      noteForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const noteText = noteInp.value.trim();
        if (!noteText) {
          safeShowToast('Hãy nhập ghi chú 1 dòng trước khi lưu.');
          noteInp.focus();
          return;
        }
        updateSessionLogNote(card.logId, noteText);
        const shouldSync = Boolean(host.querySelector('#pomo-post-sync-note')?.checked);
        if (shouldSync) {
          const d = new Date(card.endedAt || Date.now());
          const ddmm = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
          const entry = `[${ddmm}] ${noteText}`;
          if (card.masteryRef && card.masteryRef.nodeId && root?.StudyOSMastery) {
            const found = root.StudyOSMastery.findNode(card.masteryRef.nodeId, card.masteryRef.subjectId);
            if (found) {
              const oldNote = String(found.node.note || '').trim();
              const nextNote = oldNote ? `${oldNote}\n${entry}` : entry;
              root.StudyOSMastery.updateNode(found.subject.id, found.node.id, { note: nextNote }, { skipSave: true, source: 'pomo-post-note' });
            }
          } else if (card.taskRef && card.taskRef.taskId) {
            const stP = ensurePomoState();
            const task = stP.tasks.find(x => x.id === card.taskRef.taskId);
            if (task) {
              if (card.taskRef.subtaskId) {
                const sub = (task.subtasks || []).find(s => s.id === card.taskRef.subtaskId);
                if (sub) {
                  const oldN = String(sub.notes || '').trim();
                  sub.notes = oldN ? `${oldN}\n${entry}` : entry;
                }
              } else {
                const oldN = String(task.notes || '').trim();
                task.notes = oldN ? `${oldN}\n${entry}` : entry;
              }
            }
          }
        }
        safeSaveState();
        card.noteSaved = true;
        card.savedNoteText = noteText;
        if (card.suggestedBreakMin > 0) {
          renderPostSessionCard();
        } else {
          pomoRuntime.postSessionCard = null;
          renderPostSessionCard();
        }
        renderPomoTasksPanel();
        safeShowToast(shouldSync ? 'Đã lưu ghi chú & nối vào Chuyên đề/Task!' : 'Đã lưu ghi chú vào Nhật ký phiên!');
      });
    }
  }

  function getFocusBridgeSnapshot() {
    const isExam = pomoRuntime.appMode === 'exam';
    const examPhase = isExam ? (pomoRuntime.examPhase || 'staging') : 'idle';
    const isReading = isExam && examPhase === 'reading';
    const isStaging = isExam && examPhase === 'staging';
    const isFlow = !isExam && pomoRuntime.mode === 'flow';
    const flowElapsed = Math.floor(liveFlowElapsedSeconds());
    const remSec = isFlow ? 0 : Math.ceil(liveRemainingSeconds());
    const clockText = formatPomoClock(isFlow ? liveFlowElapsedSeconds() : liveRemainingSeconds(), isFlow);
    let label = '';
    if (isExam) {
      const linkedSubName = pomoRuntime.examMasteryRef?.examSubject
        ? (EXAM_PRESETS.find(x => x.key === pomoRuntime.examMasteryRef.examSubject)?.name || getCurrentExamPreset().name)
        : getCurrentExamPreset().name;
      const customTitle = (pomoRuntime.examName || '').trim();
      const baseTitle = customTitle || linkedSubName;
      if (isReading) label = `Đọc đề & ghi SBD · ${baseTitle}`;
      else if (isStaging) label = `Sẵn sàng thi · ${baseTitle}`;
      else label = `Thi thật · ${baseTitle}`;
    } else if (pomoRuntime.mode === 'break') {
      label = 'Break time';
    } else {
      label = getActiveFocusInfo().label;
    }
    const liveBg = isExam ? getLiveBgNormalSession() : null;
    return {
      appMode: pomoRuntime.appMode,
      mode: isExam ? 'exam' : pomoRuntime.mode,
      examPhase,
      running: Boolean(pomoRuntime.running),
      remainingSec: remSec,
      flowElapsedSec: flowElapsed,
      totalSec: pomoRuntime.totalSeconds,
      clockText,
      label,
      distractions: pomoRuntime.sessionDistractions || 0,
      examUrgent: Boolean(isExam && examPhase === 'active' && liveRemainingSeconds() <= 300 && hasTimerProgress()),
      bgNormal: liveBg ? {
        mode: liveBg.mode,
        remainingSec: liveBg.mode === 'focus' ? Math.ceil(liveBg.remainingSeconds) : 0,
        flowElapsedSec: liveBg.mode === 'flow' ? Math.floor(liveBg.flowElapsedSec) : 0,
        completedDuringExam: Boolean(liveBg.completedDuringExam)
      } : null
    };
  }

  let lastEmittedTickSig = '';
  function emitFocusTickIfChanged(force = false) {
    const snap = getFocusBridgeSnapshot();
    const bgSig = snap.bgNormal
      ? `${snap.bgNormal.mode}:${snap.bgNormal.remainingSec}:${snap.bgNormal.flowElapsedSec}:${snap.bgNormal.completedDuringExam ? 1 : 0}`
      : '';
    const sig = `${snap.appMode}|${snap.mode}|${snap.examPhase}|${snap.running ? 1 : 0}|${snap.clockText}|${snap.label}|${snap.distractions}|${snap.examUrgent ? 1 : 0}|${bgSig}`;
    if (force || sig !== lastEmittedTickSig) {
      lastEmittedTickSig = sig;
      emitFocusEvent('studyos:focus-tick', snap);
    }
    return snap;
  }

  let lastExamPrepRenderSig = '';
  function renderExamPrepHost() {
    if (typeof document === 'undefined') return;
    const host = document.getElementById('pomo-exam-prep-host');
    if (!host) return;
    const isExam = pomoRuntime.appMode === 'exam';
    const phase = isExam ? (pomoRuntime.examPhase || 'staging') : 'idle';
    if (!isExam || phase === 'active') {
      if (lastExamPrepRenderSig !== 'hidden') {
        host.innerHTML = '';
        host.classList.add('hidden');
        lastExamPrepRenderSig = 'hidden';
      }
      return;
    }

    const p = ensurePomoState();
    const readMins = [3, 5, 10].includes(Number(p.settings.examReadMinutes)) ? Number(p.settings.examReadMinutes) : 5;
    const sig = `${phase}|${readMins}|${pomoRuntime.running ? 1 : 0}`;

    if (sig === lastExamPrepRenderSig) return;
    lastExamPrepRenderSig = sig;
    host.classList.remove('hidden');

    if (phase === 'staging') {
      const readOptionsHtml = [3, 5, 10].map(m => `
        <button type="button" class="pomo-read-opt ${m === readMins ? 'active' : ''}" data-read-mins="${m}">${m}p</button>
      `).join('');
      host.innerHTML = `
        <div class="pomo-exam-prep-card is-staging">
          <div class="pomo-exam-prep-head">
            <span class="pomo-exam-prep-title">🏛 Phòng thi sẵn sàng</span>
            <div class="pomo-read-opts" role="group" aria-label="Thời gian đọc đề">
              <span class="pomo-read-opts-lbl">Đọc đề:</span>
              ${readOptionsHtml}
            </div>
          </div>
          <div class="pomo-exam-prep-actions">
            <button type="button" class="pomo-prep-btn is-reading" id="btn-pomo-start-reading">📖 Đọc đề &amp; điền SBD (${readMins}p)</button>
            <button type="button" class="pomo-prep-btn is-active-now" id="btn-pomo-start-exam-now">▶ Vào làm bài ngay</button>
          </div>
        </div>
      `;
    } else {
      host.innerHTML = `
        <div class="pomo-exam-prep-card is-reading">
          <div class="pomo-exam-prep-head">
            <span class="pomo-exam-prep-title is-amber">📖 Đang đọc đề &amp; kiểm tra giấy thi</span>
            <div class="pomo-exam-reading-btns">
              <button type="button" class="pomo-prep-btn is-ghost" id="btn-pomo-reading-pause">${pomoRuntime.running ? '⏸ Tạm dừng' : '▶ Tiếp tục'}</button>
              <button type="button" class="pomo-prep-btn is-active-now" id="btn-pomo-skip-reading">⏭ Xong đọc đề · Làm bài ngay</button>
            </div>
          </div>
        </div>
      `;
    }

    host.querySelectorAll('.pomo-read-opt').forEach(btn => {
      btn.addEventListener('click', () => {
        const m = Number(btn.dataset.readMins);
        if (![3, 5, 10].includes(m)) return;
        const stP = ensurePomoState();
        stP.settings.examReadMinutes = m;
        pomoRuntime.examReadTotalSec = m * 60;
        pomoRuntime.examReadRemainingSec = m * 60;
        safeSaveState();
        savePomoSession();
        lastExamPrepRenderSig = '';
        renderExamPrepHost();
      });
    });

    host.querySelector('#btn-pomo-start-reading')?.addEventListener('click', () => {
      enterExamReadingPhase(ensurePomoState().settings.examReadMinutes);
    });
    host.querySelector('#btn-pomo-start-exam-now')?.addEventListener('click', () => {
      transitionToActiveExamPhase({ fromAutoReadEnd: false });
    });
    host.querySelector('#btn-pomo-skip-reading')?.addEventListener('click', () => {
      transitionToActiveExamPhase({ fromAutoReadEnd: false });
    });
    host.querySelector('#btn-pomo-reading-pause')?.addEventListener('click', () => {
      togglePomoTimer();
    });
  }

  function updatePomoTimerUI() {
    if (typeof document === 'undefined') return;
    const p = ensurePomoState();
    const clockEl = document.getElementById('pomo-clock-display');
    if (!clockEl) return;

    const isExam = pomoRuntime.appMode === 'exam';
    const examPhase = isExam ? (pomoRuntime.examPhase || 'staging') : 'idle';
    const isReading = isExam && examPhase === 'reading';
    const pomoViewEl = document.getElementById('view-pomodoro');
    if (pomoViewEl) {
      pomoViewEl.dataset.pomoAppmode = isExam ? 'exam' : 'normal';
      pomoViewEl.dataset.examPhase = examPhase;
    }
    const isFlow = !isExam && pomoRuntime.mode === 'flow';
    const flowElapsed = liveFlowElapsedSeconds();
    const remLive = liveRemainingSeconds();
    const str = formatPomoClock(isFlow ? flowElapsed : remLive, isFlow);
    clockEl.textContent = str;
    clockEl.classList.toggle('long-fmt', isFlow ? Math.floor(flowElapsed) >= 3600 : Math.ceil(remLive) > 3600);

    if (!window.__origDocTitle) window.__origDocTitle = document.title;
    const modeTitle = isReading ? 'Đọc đề' : (isExam ? 'Thi' : (isFlow ? 'Flow ∞' : (pomoRuntime.mode === 'focus' ? 'Focus' : 'Nghỉ')));
    document.title = pomoRuntime.running
      ? `${str} · ${modeTitle} — StudyOS`
      : window.__origDocTitle;

    const badge = document.getElementById('nav-pomo-badge');
    if (badge) {
      if (pomoRuntime.running) {
        badge.textContent = str;
        badge.classList.remove('hidden');
      } else {
        badge.classList.add('hidden');
      }
    }

    // Ring progress & warning color
    const circumference = 2 * Math.PI * 162;
    const ratio = isFlow
      ? (Math.floor(flowElapsed) % 900) / 900
      : (pomoRuntime.totalSeconds > 0 ? remLive / pomoRuntime.totalSeconds : 0);
    const ring = document.getElementById('pomo-ring-progress');
    if (ring) {
      ring.style.strokeDashoffset = String(circumference * (1 - ratio));
      if (isReading) {
        ring.style.stroke = '#fdd663';
      } else if (isExam) {
        ring.style.stroke = '#f28b82';
      } else if (isFlow) {
        ring.style.stroke = '#8ab4f8';
      } else {
        ring.style.stroke = pomoRuntime.mode === 'break' ? '#81c995' : '#b095fc';
      }
    }

    // Mode switcher buttons
    document.querySelectorAll('.pomo-appmode-btn').forEach(b => {
      const act = b.dataset.appMode === pomoRuntime.appMode;
      b.classList.toggle('active', act);
      b.classList.toggle('exam-active', act && b.dataset.appMode === 'exam');
    });

    // Toggle Normal vs Exam top bars
    document.getElementById('pomo-normal-tabs')?.classList.toggle('hidden', isExam);
    document.getElementById('pomo-exam-tabs')?.classList.toggle('hidden', !isExam);

    const examMetaBar = document.getElementById('pomo-exam-meta-bar');
    if (examMetaBar) {
      examMetaBar.classList.toggle('hidden', !isExam);
      examMetaBar.classList.toggle('is-running', isExam && pomoRuntime.running);
    }

    document.getElementById('pomo-exam-custom-wrap')?.classList.toggle('hidden', !(isExam && pomoRuntime.examSubject === 'custom'));

    const linkPill = document.getElementById('pomo-exam-link-pill');
    const linkText = document.getElementById('pomo-exam-link-text');
    const openLink = document.getElementById('pomo-exam-open-link');
    if (linkPill && linkText) {
      const ref = isExam ? pomoRuntime.examMasteryRef : null;
      if (ref && ref.nodeId) {
        const f = root?.StudyOSMastery?.findNode?.(ref.nodeId, ref.subjectId);
        const nodeTitle = f?.node?.name || ref.displayName || 'Đề thi';
        const label = ref.setName ? `📘 Bộ đề: ${ref.setName} › ${nodeTitle}` : `📘 Đề: ${nodeTitle}`;
        linkText.textContent = label;
        linkText.title = label;
        if (openLink) {
          const hsgRef = f?.node?.hsgSyncRef || ref.hsgSyncRef || null;
          const safeUrlFn = typeof normalizeUrl === 'function' ? normalizeUrl : (u => u);
          if (hsgRef && hsgRef.setId && hsgRef.examId && root?.StudyOSHsgSetsSync?.buildExamDeepLink) {
            openLink.href = safeUrlFn(root.StudyOSHsgSetsSync.buildExamDeepLink(hsgRef.setId, hsgRef.examId, { tab: 'exam' }));
            openLink.textContent = '📄 Mở đề (HSG) ↗';
            openLink.classList.remove('hidden');
          } else if (f?.node?.link) {
            openLink.href = safeUrlFn(f.node.link);
            openLink.textContent = '🔗 Mở đề ↗';
            openLink.classList.remove('hidden');
          } else {
            openLink.removeAttribute('href');
            openLink.classList.add('hidden');
          }
        }
        linkPill.classList.remove('hidden');
      } else {
        linkText.textContent = '';
        if (openLink) {
          openLink.removeAttribute('href');
          openLink.classList.add('hidden');
        }
        linkPill.classList.add('hidden');
      }
    }

    const focusCountEl = document.getElementById('pomo-focus-count');
    const breakCountEl = document.getElementById('pomo-break-count');
    if (focusCountEl) focusCountEl.textContent = p.focusCount;
    if (breakCountEl) breakCountEl.textContent = p.breakCount;

    document.querySelectorAll('#pomo-normal-tabs .pomo-mode-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.pomoMode === pomoRuntime.mode);
    });
    document.querySelectorAll('#pomo-exam-tabs .pomo-mode-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.examPreset === pomoRuntime.examSubject);
    });

    const inProgress = hasTimerProgress();
    renderPresetStrip(isExam || inProgress);

    const toggleBtn = document.getElementById('btn-pomo-toggle');
    if (toggleBtn) {
      if (pomoRuntime.running) toggleBtn.textContent = 'Pause';
      else if (inProgress) toggleBtn.textContent = 'Resume';
      else toggleBtn.textContent = 'Start';
    }

    const stopBtn = document.getElementById('btn-pomo-stop');
    if (stopBtn) stopBtn.classList.toggle('can-stop', inProgress);

    // Compact corner button for parallel normal Focus/Flow session while in Exam mode
    const parallelPill = document.getElementById('pomo-parallel-pill');
    if (parallelPill) parallelPill.classList.add('hidden');
    const cornerBtn = document.getElementById('btn-pomo-parallel-corner');
    const cornerTime = document.getElementById('pomo-parallel-corner-time');
    const liveBg = isExam ? getLiveBgNormalSession() : null;
    if (cornerBtn) {
      if (!liveBg) {
        cornerBtn.classList.add('hidden');
        if (cornerTime) cornerTime.textContent = '';
      } else {
        cornerBtn.classList.remove('hidden');
        const isBgFlow = liveBg.mode === 'flow';
        const isBgDone = !isBgFlow && Boolean(liveBg.completedDuringExam);
        const stateKey = isBgDone
          ? 'done'
          : (pomoRuntime.running ? (isBgFlow ? 'flow-sync' : 'focus-sync') : (isBgFlow ? 'flow-wait' : 'focus-wait'));
        cornerBtn.dataset.state = stateKey;
        let shortText = '';
        let tooltip = '';
        if (isBgDone) {
          shortText = '✓ Focus';
          tooltip = 'Focus đã hoàn thành trong lúc thi — Nhấn để quay lại Break/Focus';
        } else if (isBgFlow) {
          const clk = formatPomoClock(liveBg.flowElapsedSec, true);
          shortText = clk;
          tooltip = pomoRuntime.running
            ? `Flow ∞ song song: ${clk} (đang cộng) — Nhấn để quay lại`
            : `Đang giữ Flow ∞: ${clk} (chờ Start thi) — Nhấn để quay lại`;
        } else {
          const clk = formatPomoClock(liveBg.remainingSeconds, false);
          shortText = clk;
          tooltip = pomoRuntime.running
            ? `Focus song song: còn ${clk} (đang trừ) — Nhấn để quay lại`
            : `Đang giữ Focus: còn ${clk} (chờ Start thi) — Nhấn để quay lại`;
        }
        if (cornerTime && cornerTime.textContent !== shortText) cornerTime.textContent = shortText;
        cornerBtn.title = tooltip;
        cornerBtn.setAttribute('aria-label', tooltip);
      }
    }

    // Quick action buttons below ring
    const finishEarlyBtn = document.getElementById('btn-pomo-finish-early');
    const submitExamBtn = document.getElementById('btn-pomo-exam-submit');
    const plus5Btn = document.getElementById('btn-pomo-plus5');
    const distractBtn = document.getElementById('btn-pomo-distract');

    if (finishEarlyBtn) {
      finishEarlyBtn.classList.toggle('hidden', isExam || !inProgress);
      finishEarlyBtn.textContent = isFlow ? '✓ Kết thúc phiên Flow' : '✓ Lưu & Xong sớm';
    }
    if (submitExamBtn) submitExamBtn.classList.toggle('hidden', !(isExam && examPhase === 'active'));
    const pendingSubmitBtn = document.getElementById('btn-pomo-pending-exam-submit');
    if (pendingSubmitBtn) {
      const pending = !isExam ? pomoRuntime.pendingExamSubmit : null;
      pendingSubmitBtn.classList.toggle('hidden', !pending);
      if (pending) {
        const rawTitle = String(pending.name || '').trim();
        const shortTitle = rawTitle.length > 26 ? `${rawTitle.slice(0, 25)}…` : rawTitle;
        pendingSubmitBtn.textContent = shortTitle ? `✓ Lưu điểm: ${shortTitle}` : '✓ Lưu điểm đề vừa thi';
        pendingSubmitBtn.title = rawTitle
          ? `Mở bảng nhập điểm cho đề "${rawTitle}"`
          : 'Mở bảng nhập điểm cho đề thi vừa hết giờ';
      }
    }
    if (plus5Btn) {
      const showPlus5 = ((isExam && examPhase === 'active') || (!isExam && pomoRuntime.mode === 'focus')) && inProgress;
      plus5Btn.classList.toggle('hidden', !showPlus5);
    }
    if (distractBtn) {
      const showDistract = !isExam && (pomoRuntime.mode === 'focus' || pomoRuntime.mode === 'flow') && inProgress;
      distractBtn.classList.toggle('hidden', !showDistract);
      distractBtn.textContent = `⚡ Phân tâm (${pomoRuntime.sessionDistractions || 0})`;
    }

    renderExamPrepHost();
    renderPostSessionCard();

    // Session pill inside ring
    const sessionDot = document.getElementById('pomo-session-dot');
    const sessionText = document.getElementById('pomo-session-text');
    const clearBtn = document.getElementById('btn-pomo-clear-focus');
    if (sessionDot) {
      sessionDot.classList.toggle('exam-dot', isExam && !isReading);
      sessionDot.classList.toggle('reading-dot', isReading);
      sessionDot.classList.toggle('flow-dot', isFlow);
    }
    if (sessionText) {
      if (isExam) {
        const linkedSubName = pomoRuntime.examMasteryRef?.examSubject
          ? (EXAM_PRESETS.find(x => x.key === pomoRuntime.examMasteryRef.examSubject)?.name || getCurrentExamPreset().name)
          : getCurrentExamPreset().name;
        const customTitle = pomoRuntime.examName.trim();
        const baseTitle = customTitle || linkedSubName;
        const examLabel = isReading
          ? `📖 ĐỌC ĐỀ & GHI SBD · ${baseTitle}`
          : (examPhase === 'staging' ? `Sẵn sàng thi · ${baseTitle}` : `Thi thật · ${baseTitle}`);
        sessionText.textContent = examLabel;
        sessionText.title = examLabel;
      } else if (pomoRuntime.mode === 'break') {
        sessionText.textContent = 'Break time';
        sessionText.title = 'Break time';
      } else {
        const info = getActiveFocusInfo();
        sessionText.textContent = info.label;
        sessionText.title = info.fullTitle || info.label;
      }
    }
    if (clearBtn) {
      clearBtn.classList.toggle('hidden', isExam || !p.activeFocus || pomoRuntime.mode === 'break');
    }

    const brandLabel = document.getElementById('pomo-brand-label');
    if (brandLabel) {
      brandLabel.textContent = isReading
        ? 'Phòng thi · Đọc đề'
        : (isExam ? 'Chế độ Thi thật' : (isFlow ? 'Focus · Flowmodoro' : 'Pomodoro Timer'));
    }

    updateRailBadges();
    savePomoSession();
    emitFocusTickIfChanged(false);
  }

  async function switchAppMode(targetAppMode) {
    if (targetAppMode === pomoRuntime.appMode) return;

    if (targetAppMode === 'exam') {
      const carryNormal = canCarryNormalSessionToExam();
      if (!carryNormal && hasTimerProgress()) {
        const curLbl = pomoRuntime.mode === 'break' ? 'Break' : (pomoRuntime.mode === 'flow' ? 'Flow ∞' : 'Focus');
        const msg = pomoRuntime.mode === 'break'
          ? 'Phiên Break hiện tại đang chạy dở. Chuyển chế độ sẽ dừng giờ nghỉ và đặt lại đồng hồ.'
          : `Phiên ${curLbl} hiện tại đang chạy dở. Chuyển chế độ sẽ lưu/dừng phiên này và đặt lại đồng hồ (do đang tắt Giữ Focus song song).`;
        const ok = await askConfirm({
          title: 'Chuyển sang Thi thật?',
          message: msg,
          confirmText: 'Chuyển chế độ'
        });
        if (!ok) return;
        if (pomoRuntime.mode !== 'break') {
          flushUnsavedSeconds();
        }
      }
      if (carryNormal) {
        stashNormalSessionForExam();
      } else {
        stopPomoInterval();
        pomoRuntime.bgNormalSession = null;
      }
      pomoRuntime.appMode = 'exam';
      pomoRuntime.pendingExamSubmit = null;
      pomoRuntime.examEndLogged = false;
      pomoRuntime.panelOpen = false;
      if (typeof document !== 'undefined') {
        document.getElementById('btn-pomo-toggle-tasks')?.classList.remove('active');
      }
      resetExamTimer({ phase: 'staging' });
      renderPomoTasksPanel();
      updatePomoTimerUI();
      if (carryNormal && pomoRuntime.bgNormalSession) {
        const bgLbl = pomoRuntime.bgNormalSession.mode === 'flow' ? 'Flow ∞' : 'Focus';
        safeShowToast(`Đã giữ song song phiên ${bgLbl} — đồng hồ sẽ tính cùng nhịp khi bạn vào làm bài chính thức.`);
      }
      return;
    }

    // exam -> normal
    const hasBg = Boolean(pomoRuntime.bgNormalSession);
    if (hasTimerProgress()) {
      const ok = await askConfirm({
        title: 'Chuyển sang Học bình thường?',
        message: hasBg
          ? 'Phiên Thi thật đang chạy dở. Chuyển về Học bình thường sẽ lưu thời gian đã thi và chạy tiếp phiên học đang giữ song song.'
          : 'Phiên hiện tại đang chạy dở. Chuyển chế độ sẽ lưu thời gian đã tập trung và đặt lại đồng hồ.',
        confirmText: hasBg ? 'Quay lại & Chạy tiếp' : 'Chuyển chế độ'
      });
      if (!ok) return;
    }

    stopPomoInterval();
    pomoRuntime.examMasteryRef = null;
    pomoRuntime.examPhase = 'idle';
    pomoRuntime.appMode = 'normal';
    if (hasBg) {
      await restoreBgNormalSessionAfterExam({ autoResume: true });
    } else {
      resetPomoToMode('focus');
    }
    renderPomoTasksPanel();
    updatePomoTimerUI();
  }

  function autoStartNext() {
    const p = ensurePomoState();
    if (!p.settings.autoStart) return;
    safeShowToast('Tự động bắt đầu phiên tiếp theo sau 3 giây…');
    setTimeout(() => { if (!pomoRuntime.running && pomoRuntime.appMode !== 'exam') togglePomoTimer(); }, 3000);
  }

  async function togglePomoTimer() {
    const p = ensurePomoState();
    const isExam = pomoRuntime.appMode === 'exam';
    const isFlow = !isExam && pomoRuntime.mode === 'flow';

    if (pomoRuntime.running) {
      if (isExam && pomoRuntime.examPhase === 'reading') {
        stopPomoInterval();
        updatePomoTimerUI();
        return;
      }
      const ok = await askConfirm({
        title: isExam ? 'Tạm dừng làm bài thi?' : (isFlow ? 'Tạm dừng Flow?' : 'Tạm dừng Pomodoro?'),
        message: 'Thời gian đã tập trung sẽ được lưu lại. Bạn có chắc muốn tạm dừng không?',
        confirmText: 'Tạm dừng'
      });
      if (!ok) return;
      stopPomoInterval();
      updatePomoTimerUI();
      renderPomoTasksPanel();
      return;
    }

    // Bắt đầu phiên mới tự động đóng thẻ ghi chú cũ (nếu có)
    pomoRuntime.postSessionCard = null;

    if (isExam && pomoRuntime.examPhase === 'staging') {
      pomoRuntime.examPhase = 'active';
      pomoRuntime.candidateEditOpen = false;
    }

    const isReadingPhase = isExam && pomoRuntime.examPhase === 'reading';

    if (!isFlow && pomoRuntime.remainingSeconds <= 0) {
      if (isReadingPhase) {
        const readMins = [3, 5, 10].includes(Number(p.settings.examReadMinutes)) ? Number(p.settings.examReadMinutes) : 5;
        pomoRuntime.totalSeconds = readMins * 60;
        pomoRuntime.remainingSeconds = readMins * 60;
        pomoRuntime.examReadTotalSec = readMins * 60;
        pomoRuntime.examReadRemainingSec = readMins * 60;
      } else if (isExam) {
        const mins = pomoRuntime.examReadPendingTargetMins || getCurrentExamMinutes();
        pomoRuntime.totalSeconds = mins * 60;
        pomoRuntime.remainingSeconds = mins * 60;
        pomoRuntime.examAlert15Fired = false;
        pomoRuntime.examAlert5Fired = false;
      } else {
        const mins = pomoRuntime.mode === 'focus' ? p.settings.focusMinutes : p.settings.breakMinutes;
        pomoRuntime.totalSeconds = mins * 60;
        pomoRuntime.remainingSeconds = pomoRuntime.totalSeconds;
      }
    }

    const nowStart = Date.now();
    pomoRuntime.running = true;
    pomoRuntime.lastTickMs = nowStart;

    if (isFlow) {
      if (!pomoRuntime.sessionStartedAt) {
        pomoRuntime.sessionStartedAt = nowStart - Math.floor(pomoRuntime.flowElapsedSec * 1000);
      }
      pomoRuntime.flowStartBaseMs = nowStart - pomoRuntime.flowElapsedSec * 1000;
      pomoRuntime.endTimeMs = null;
    } else {
      if (((isExam && pomoRuntime.examPhase === 'active') || (!isExam && pomoRuntime.mode === 'focus')) && !pomoRuntime.sessionStartedAt) {
        const alreadySec = Math.max(0, (pomoRuntime.totalSeconds || 0) - (pomoRuntime.remainingSeconds || 0));
        pomoRuntime.sessionStartedAt = nowStart - Math.floor(alreadySec * 1000);
      }
      pomoRuntime.endTimeMs = nowStart + pomoRuntime.remainingSeconds * 1000;
    }

    let lastDisplayedWholeSec = isFlow
      ? Math.floor(pomoRuntime.flowElapsedSec || 0)
      : Math.ceil(pomoRuntime.remainingSeconds || 0);
    let lastUiTickAt = nowStart;

    pomoRuntime.intervalId = setInterval(() => {
      const now = Date.now();
      const deltaSec = (now - pomoRuntime.lastTickMs) / 1000;
      pomoRuntime.lastTickMs = now;

      if (isFlow) {
        pomoRuntime.unsavedSeconds += deltaSec;
        if (pomoRuntime.unsavedSeconds >= 10) {
          flushUnsavedSeconds();
          if (!shouldSkipPanelFullRerender()) renderPomoTasksPanel();
        }
        pomoRuntime.flowElapsedSec = Math.max(0, (now - pomoRuntime.flowStartBaseMs) / 1000);
        const wholeSec = Math.floor(pomoRuntime.flowElapsedSec);
        if (wholeSec !== lastDisplayedWholeSec || now - lastUiTickAt >= 250) {
          lastDisplayedWholeSec = wholeSec;
          lastUiTickAt = now;
          updatePomoTimerUI();
        }
        return;
      }

      const prevRem = pomoRuntime.remainingSeconds;
      const rem = Math.max(0, (pomoRuntime.endTimeMs - now) / 1000);
      const tickElapsed = Math.max(0, prevRem - rem);
      pomoRuntime.remainingSeconds = rem;

      if (isExam && pomoRuntime.examPhase === 'reading') {
        pomoRuntime.examReadRemainingSec = rem;
        if (rem <= 0) {
          transitionToActiveExamPhase({ fromAutoReadEnd: true });
          return;
        }
        const wholeSec = Math.ceil(rem);
        if (wholeSec !== lastDisplayedWholeSec || now - lastUiTickAt >= 250) {
          lastDisplayedWholeSec = wholeSec;
          lastUiTickAt = now;
          updatePomoTimerUI();
        }
        return;
      }

      // Focus bình thường và Thi thật (active) đều cộng dồn vào Focus Streak, Challenge & Task (tránh cộng lố khi ngủ máy)
      if (isExam && pomoRuntime.examPhase === 'active') {
        if (tickElapsed > 0) {
          pomoRuntime.unsavedSeconds += tickElapsed;
          advanceBgNormalSession(tickElapsed);
        }
        if (pomoRuntime.unsavedSeconds >= 10) {
          flushUnsavedSeconds();
          if (!shouldSkipPanelFullRerender()) renderPomoTasksPanel();
        }
      } else if (!isExam && pomoRuntime.mode === 'focus') {
        if (tickElapsed > 0) {
          pomoRuntime.unsavedSeconds += tickElapsed;
        }
        if (pomoRuntime.unsavedSeconds >= 10) {
          flushUnsavedSeconds();
          if (!shouldSkipPanelFullRerender()) renderPomoTasksPanel();
        }
      }

      // Cảnh báo mốc 15p & 5p cuối cho chế độ Thi thật (chỉ khi active)
      if (isExam && pomoRuntime.examPhase === 'active') {
        if (pomoRuntime.examAlert15 && !pomoRuntime.examAlert15Fired && pomoRuntime.totalSeconds > 15 * 60 && rem <= 15 * 60 && rem > 14 * 60) {
          pomoRuntime.examAlert15Fired = true;
          playSoftAlarm();
          safeShowToast('⏰ Còn 15 phút cuối giờ làm bài!');
          sendDesktopNotification('Còn 15 phút cuối!', 'Kiểm tra tiến độ các câu còn lại nhé.');
        }
        if (pomoRuntime.examAlert5 && !pomoRuntime.examAlert5Fired && pomoRuntime.totalSeconds > 5 * 60 && rem <= 5 * 60 && rem > 4 * 60) {
          pomoRuntime.examAlert5Fired = true;
          playSoftAlarm();
          safeShowToast('🔔 Còn 5 phút cuối — soát lại bài và đáp án!');
          sendDesktopNotification('Còn 5 phút cuối!', 'Soát kỹ lại bài làm trước khi hết giờ.');
        }
      }

      if (rem <= 0) {
        stopPomoInterval();
        playSoftAlarm();
        if (isExam) {
          handleExamCountdownFinished();
        } else if (pomoRuntime.mode === 'focus') {
          const pureDur = Math.max(0, Math.round((pomoRuntime.totalSeconds || 0) - (pomoRuntime.examOverlapSeconds || 0)));
          const logged = pureDur >= 60 ? recordStudySessionAndCard('focus', pureDur, { skipPostCard: true }) : null;
          const nextCard = logged ? logged.card : null;
          recordCompletedFocusSession(true);
          renderPomoTasksPanel();
          emitFocusEvent('studyos:focus-session-end', {
            appMode: 'normal',
            mode: 'focus',
            durationSec: pureDur,
            distractions: logged?.log?.distractions || 0,
            log: logged?.log || null,
            suggestedBreakMin: 0
          });
          if (p.settings.noBreak) {
            safeShowToast('Hoàn thành phiên Focus! (Chế độ không nghỉ)');
            sendDesktopNotification('Hoàn thành phiên Focus!', 'Đã lưu thời gian học. Sẵn sàng cho phiên tiếp theo.');
            resetPomoToMode('focus', { keepPostCard: true });
            pomoRuntime.postSessionCard = nextCard;
            updatePomoTimerUI();
            autoStartNext();
          } else {
            safeShowToast('Hoàn thành phiên Focus! Chuyển sang Break.');
            sendDesktopNotification('Hoàn thành phiên Focus!', 'Nghỉ ngơi một chút trước phiên tiếp theo nhé.');
            resetPomoToMode('break', { keepPostCard: true });
            pomoRuntime.postSessionCard = nextCard;
            updatePomoTimerUI();
            autoStartNext();
          }
        } else {
          const breakDur = Math.round(pomoRuntime.totalSeconds);
          p.breakCount += 1;
          safeSaveState();
          safeShowToast('Hết giờ nghỉ! Sẵn sàng quay lại Focus.');
          sendDesktopNotification('Hết giờ nghỉ!', 'Quay lại tập trung thôi.');
          resetPomoToMode('focus');
          emitFocusEvent('studyos:focus-session-end', {
            appMode: 'normal',
            mode: 'break',
            durationSec: breakDur,
            distractions: 0,
            log: null,
            suggestedBreakMin: 0
          });
          autoStartNext();
        }
        return;
      }
      const wholeSec = Math.ceil(rem);
      if (wholeSec !== lastDisplayedWholeSec || now - lastUiTickAt >= 250) {
        lastDisplayedWholeSec = wholeSec;
        lastUiTickAt = now;
        updatePomoTimerUI();
      }
    }, 100);

    updatePomoTimerUI();
  }

  async function stopPomoSession() {
    if (!hasTimerProgress()) {
      safeShowToast('Chưa có phiên nào đang chạy.');
      return;
    }
    const isExam = pomoRuntime.appMode === 'exam';
    const isFlow = !isExam && pomoRuntime.mode === 'flow';
    const hasBg = isExam && Boolean(pomoRuntime.bgNormalSession);
    const bgLbl = hasBg ? (pomoRuntime.bgNormalSession.mode === 'flow' ? 'Flow ∞' : 'Focus') : '';
    const ok = await askConfirm({
      title: isExam ? 'Dừng phiên thi hiện tại?' : (isFlow ? 'Dừng & lưu phiên Flow hiện tại?' : 'Dừng phiên Pomodoro hiện tại?'),
      message: hasBg
        ? `Thời gian bạn đã thi sẽ được lưu lại, sau đó tự động quay lại và tiếp tục phiên ${bgLbl} đang giữ song song.`
        : 'Thời gian bạn đã tập trung sẽ được lưu lại, sau đó đồng hồ sẽ dừng và đặt lại về mốc ban đầu.',
      confirmText: hasBg ? 'Dừng & Quay lại' : 'Dừng phiên',
      danger: true
    });
    if (!ok) return;

    stopPomoInterval();
    const elapsedSec = isFlow
      ? Math.floor(liveFlowElapsedSeconds())
      : Math.max(0, Math.round((pomoRuntime.totalSeconds || 0) - liveRemainingSeconds()));
    const overlapSec = (!isExam && (pomoRuntime.mode === 'focus' || isFlow))
      ? Math.round(pomoRuntime.examOverlapSeconds || 0)
      : 0;
    const logSec = Math.max(0, elapsedSec - overlapSec);

    let postCard = null;
    let logged = null;
    if ((isExam || pomoRuntime.mode === 'focus' || isFlow) && logSec >= 60 && !(isExam && pomoRuntime.examEndLogged)) {
      logged = recordStudySessionAndCard(
        isExam ? 'exam' : (isFlow ? 'flow' : 'focus'),
        logSec,
        { skipPostCard: true, breakBasisSec: isFlow ? elapsedSec : logSec }
      );
      postCard = logged ? logged.card : null;
      if (isFlow) recordCompletedFocusSession(true);
    }

    if (isExam && hasBg) {
      const ret = finishExamToBgNormal({ autoResume: true });
      emitFocusEvent('studyos:focus-session-end', {
        appMode: 'exam',
        mode: 'exam',
        durationSec: logSec,
        distractions: logged?.log?.distractions || 0,
        log: logged?.log || null,
        suggestedBreakMin: 0,
        resumedBg: Boolean(ret.resumed)
      });
      renderPomoTasksPanel();
      return;
    }

    if (logged) {
      emitFocusEvent('studyos:focus-session-end', {
        appMode: pomoRuntime.appMode,
        mode: isExam ? 'exam' : pomoRuntime.mode,
        durationSec: logSec,
        distractions: logged?.log?.distractions || 0,
        log: logged?.log || null,
        suggestedBreakMin: logged?.suggestedBreakMin || 0
      });
    }

    if (isExam) resetExamTimer({ keepPostCard: Boolean(postCard) });
    else resetPomoToMode(pomoRuntime.mode, { keepPostCard: Boolean(postCard) });

    if (postCard) {
      pomoRuntime.postSessionCard = postCard;
      updatePomoTimerUI();
    }
    renderPomoTasksPanel();
    safeShowToast('Đã dừng phiên và lưu thời gian tập trung.');
  }

  async function submitExamAndOpenModal() {
    const ok = await askConfirm({
      title: 'Nộp bài & Lưu điểm?',
      message: 'Đồng hồ sẽ dừng, lưu thời gian tập trung vào Streak và mở bảng nhập điểm với đúng môn & thời gian thực tế.',
      confirmText: 'Nộp bài'
    });
    if (!ok) return;

    stopPomoInterval();
    const elapsedSec = Math.max(0, Math.round(pomoRuntime.totalSeconds - pomoRuntime.remainingSeconds));
    let logged = null;
    if (elapsedSec >= 60 && !pomoRuntime.examEndLogged) {
      logged = recordStudySessionAndCard('exam', elapsedSec, { skipPostCard: true });
      recordCompletedFocusSession(false);
      pomoRuntime.examEndLogged = true;
    }

    const elapsedMins = elapsedSec > 10
      ? Math.max(1, Math.round(elapsedSec / 60))
      : Math.round(pomoRuntime.totalSeconds / 60);

    const ref = pomoRuntime.examMasteryRef;
    const subForModal = ref?.examSubject || (pomoRuntime.examSubject === 'custom' ? 'toan' : pomoRuntime.examSubject);
    const examTitle = pomoRuntime.examName.trim() || ref?.displayName || '';

    let existingExam = null;
    const preset = {
      subject: subForModal,
      name: examTitle,
      duration: elapsedMins
    };
    if (ref && ref.nodeId) {
      const ctx = root?.StudyOSMastery?.resolveExamContext?.(ref.subjectId, ref.nodeId);
      existingExam = ctx?.linkedExam || null;
      preset.categoryId = ref.categoryId || ctx?.categoryId || '';
      preset.masteryRef = {
        subjectId: ref.subjectId,
        nodeId: ref.nodeId,
        setNodeId: ref.setNodeId || ctx?.setNode?.id || ''
      };
    }

    pomoRuntime.pendingExamSubmit = null;
    const hasBg = Boolean(pomoRuntime.bgNormalSession);
    let ret = { resumed: false };
    if (hasBg) {
      ret = finishExamToBgNormal({ autoResume: true });
    } else {
      resetExamTimer();
    }
    renderPomoTasksPanel();
    emitFocusEvent('studyos:focus-session-end', {
      appMode: 'exam',
      mode: 'exam',
      durationSec: elapsedSec,
      distractions: logged?.log?.distractions || 0,
      log: logged?.log || null,
      suggestedBreakMin: 0,
      resumedBg: Boolean(ret.resumed)
    });

    if (typeof openExamModal === 'function') {
      if (existingExam) {
        openExamModal(existingExam, { autoGrade: true, duration: elapsedMins, masteryRef: preset.masteryRef });
        const durEl = document.getElementById('exam-duration');
        if (durEl && elapsedMins > 0) durEl.value = String(elapsedMins);
      } else {
        openExamModal(null, preset);
      }
    }
  }

  async function startExamTimerForMasteryNode(subjectId, nodeId, opts = {}) {
    const M = window.StudyOSMastery;
    const ctx = M && typeof M.resolveExamContext === 'function'
      ? M.resolveExamContext(subjectId, nodeId)
      : null;
    if (!ctx) return false;

    const carryNormal = canCarryNormalSessionToExam();
    if (!carryNormal && hasTimerProgress()) {
      const ok = await askConfirm({
        title: 'Bắt đầu bấm giờ đề thi này?',
        message: 'Đồng hồ hiện tại đang có phiên chạy dở. Chuyển sang đề mới sẽ lưu thời gian đã tập trung và đặt lại đồng hồ.',
        confirmText: 'Bắt đầu thi đề này'
      });
      if (!ok) return false;
    }

    const ensuredCat = M.ensureExamCategoryForNode(ctx.subject.id, ctx.setNode ? ctx.setNode.id : ctx.node.id, { skipSave: true });
    const categoryId = (ensuredCat && ensuredCat.id) || ctx.categoryId || '';

    if (carryNormal) {
      stashNormalSessionForExam();
    } else {
      if (pomoRuntime.appMode === 'normal') {
        pomoRuntime.bgNormalSession = null;
      }
      stopPomoInterval();
    }

    const p = ensurePomoState();
    const readMins = [3, 5, 10].includes(Number(p.settings.examReadMinutes)) ? Number(p.settings.examReadMinutes) : 5;
    const matchingPreset = EXAM_PRESETS.find(pr => pr.key === ctx.examSubject);
    const targetMins = Math.max(1, Math.min(360, Number(ctx.duration) || (matchingPreset ? matchingPreset.minutes : 50)));

    pomoRuntime.appMode = 'exam';
    pomoRuntime.pendingExamSubmit = null;
    pomoRuntime.examEndLogged = false;
    pomoRuntime.examPhase = opts.skipPrep ? 'active' : 'staging';
    pomoRuntime.examReadPendingTargetMins = targetMins;
    pomoRuntime.examReadTotalSec = readMins * 60;
    pomoRuntime.examReadRemainingSec = readMins * 60;
    pomoRuntime.examReadStartedAt = 0;
    initCandidateDraft();
    pomoRuntime.panelOpen = false;
    document.getElementById('btn-pomo-toggle-tasks')?.classList.remove('active');

    pomoRuntime.examMasteryRef = {
      subjectId: ctx.subject.id,
      nodeId: ctx.node.id,
      setNodeId: ctx.setNode ? ctx.setNode.id : '',
      categoryId,
      examSubject: ctx.examSubject,
      displayName: ctx.displayName || ctx.node.name || '',
      setName: ctx.setNode ? ctx.setNode.name : '',
      hsgSyncRef: ctx.node?.hsgSyncRef ? { ...ctx.node.hsgSyncRef } : null,
      scoringTemplate: ctx.setNode?.scoringTemplate ? JSON.parse(JSON.stringify(ctx.setNode.scoringTemplate)) : null
    };

    if (matchingPreset && targetMins === matchingPreset.minutes) {
      pomoRuntime.examSubject = matchingPreset.key;
    } else {
      pomoRuntime.examSubject = 'custom';
      pomoRuntime.examCustomMins = targetMins;
      const minsInp = document.getElementById('pomo-exam-custom-mins');
      if (minsInp) minsInp.value = String(targetMins);
    }

    pomoRuntime.examName = ctx.displayName || ctx.node.name || '';
    const nameInp = document.getElementById('pomo-exam-name');
    if (nameInp) nameInp.value = pomoRuntime.examName;

    pomoRuntime.totalSeconds = targetMins * 60;
    pomoRuntime.remainingSeconds = targetMins * 60;
    pomoRuntime.sessionStartedAt = 0;
    pomoRuntime.sessionDistractions = 0;
    pomoRuntime.examAlert15Fired = false;
    pomoRuntime.examAlert5Fired = false;

    M.markNodeFocused(ctx.subject.id, ctx.node.id, { skipSave: true, source: 'pomo-ui' });
    saveState();

    pomoRuntime.activeSource = ctx.subject.id;
    (ctx.ancestors || []).forEach(a => pomoRuntime.expandedMasteryIds.add(a.id));

    if (typeof window.switchTab === 'function') window.switchTab('pomodoro');
    lastExamPrepRenderSig = '';
    updatePomoTimerUI();
    renderPomoTasksPanel();

    if (opts.skipPrep && !pomoRuntime.running) {
      await togglePomoTimer();
    }
    const bgTag = carryNormal && pomoRuntime.bgNormalSession
      ? ` (giữ song song ${pomoRuntime.bgNormalSession.mode === 'flow' ? 'Flow ∞' : 'Focus'})`
      : '';
    if (opts.skipPrep) {
      showToast(`Đang bấm giờ Thi thật: ${pomoRuntime.examName}${bgTag}`);
    } else {
      showToast(`Đã sẵn sàng phòng thi: ${pomoRuntime.examName} — Chọn Đọc đề ${readMins}p hoặc Bắt đầu làm bài ngay${bgTag}`);
    }
    return true;
  }

  if (root) {
    root.startExamTimerForMasteryNode = startExamTimerForMasteryNode;
    root.getActiveExamMasteryRef = () => (pomoRuntime.examMasteryRef ? { ...pomoRuntime.examMasteryRef } : null);
    root.clearActiveExamMasteryRef = () => {
      flushUnsavedSeconds();
      pomoRuntime.examMasteryRef = null;
      updatePomoTimerUI();
      savePomoSession();
    };
    root.getExamTimerSnapshot = () => ({
      appMode: pomoRuntime.appMode,
      examSubject: pomoRuntime.examSubject,
      examCustomMins: pomoRuntime.examCustomMins,
      examName: pomoRuntime.examName,
      totalSeconds: pomoRuntime.totalSeconds,
      remainingSeconds: liveRemainingSeconds(),
      examMasteryRef: pomoRuntime.examMasteryRef ? { ...pomoRuntime.examMasteryRef } : null
    });
    root.completeExamTimerOnSubmit = () => {
      stopPomoInterval();
      const elapsedSec = Math.max(0, Math.round(pomoRuntime.totalSeconds - pomoRuntime.remainingSeconds));
      let logged = null;
      if (elapsedSec >= 60 && !pomoRuntime.examEndLogged) {
        logged = recordStudySessionAndCard('exam', elapsedSec, { skipPostCard: true });
        recordCompletedFocusSession(false);
        pomoRuntime.examEndLogged = true;
      }
      pomoRuntime.pendingExamSubmit = null;
      const hasBg = Boolean(pomoRuntime.bgNormalSession);
      let ret = { resumed: false };
      if (hasBg) {
        ret = finishExamToBgNormal({ autoResume: true });
      } else {
        resetExamTimer();
      }
      renderPomoTasksPanel();
      emitFocusEvent('studyos:focus-session-end', {
        appMode: 'exam',
        mode: 'exam',
        durationSec: elapsedSec,
        distractions: logged?.log?.distractions || 0,
        log: logged?.log || null,
        suggestedBreakMin: 0,
        resumedBg: Boolean(ret.resumed)
      });
      return ret;
    };

    root.startStandaloneExamTimer = async function (opts = {}) {
      const subject = opts.subject || 'toan';
      const matchingPreset = EXAM_PRESETS.find(pr => pr.key === subject);
      const targetMins = Math.max(1, Math.min(360, parseInt(opts.duration, 10) || (matchingPreset ? matchingPreset.minutes : 60)));

      const carryNormal = canCarryNormalSessionToExam();
      if (!carryNormal && hasTimerProgress()) {
        const ok = await askConfirm({
          title: 'Bắt đầu bấm giờ đề thi này?',
          message: 'Đồng hồ hiện tại đang có phiên chạy dở. Chuyển sang đề mới sẽ lưu thời gian đã tập trung và đặt lại đồng hồ.',
          confirmText: 'Bắt đầu thi đề này'
        });
        if (!ok) return false;
      }

      if (carryNormal) {
        stashNormalSessionForExam();
      } else {
        if (pomoRuntime.appMode === 'normal') {
          pomoRuntime.bgNormalSession = null;
        }
        stopPomoInterval();
      }

      const p = ensurePomoState();
      const readMins = [3, 5, 10].includes(Number(p.settings.examReadMinutes)) ? Number(p.settings.examReadMinutes) : 5;

      pomoRuntime.appMode = 'exam';
      pomoRuntime.pendingExamSubmit = null;
      pomoRuntime.examEndLogged = false;
      pomoRuntime.examPhase = opts.skipPrep ? 'active' : 'staging';
      pomoRuntime.examReadPendingTargetMins = targetMins;
      pomoRuntime.examReadTotalSec = readMins * 60;
      pomoRuntime.examReadRemainingSec = readMins * 60;
      pomoRuntime.examReadStartedAt = 0;
      initCandidateDraft();
      pomoRuntime.panelOpen = false;
      document.getElementById('btn-pomo-toggle-tasks')?.classList.remove('active');
      pomoRuntime.examMasteryRef = null;

      if (matchingPreset && targetMins === matchingPreset.minutes) {
        pomoRuntime.examSubject = matchingPreset.key;
      } else {
        pomoRuntime.examSubject = 'custom';
        pomoRuntime.examCustomMins = targetMins;
        const minsInp = document.getElementById('pomo-exam-custom-mins');
        if (minsInp) minsInp.value = String(targetMins);
      }

      pomoRuntime.examName = String(opts.name || '').trim();
      const nameInp = document.getElementById('pomo-exam-name');
      if (nameInp) nameInp.value = pomoRuntime.examName;

      pomoRuntime.totalSeconds = targetMins * 60;
      pomoRuntime.remainingSeconds = targetMins * 60;
      pomoRuntime.sessionStartedAt = 0;
      pomoRuntime.sessionDistractions = 0;
      pomoRuntime.examAlert15Fired = false;
      pomoRuntime.examAlert5Fired = false;

      if (typeof root.switchTab === 'function') root.switchTab('pomodoro');
      lastExamPrepRenderSig = '';
      updatePomoTimerUI();
      renderPomoTasksPanel();

      if (opts.skipPrep && !pomoRuntime.running) {
        await togglePomoTimer();
      }
      const bgTag = carryNormal && pomoRuntime.bgNormalSession
        ? ` (giữ song song ${pomoRuntime.bgNormalSession.mode === 'flow' ? 'Flow ∞' : 'Focus'})`
        : '';
      const examTitle = pomoRuntime.examName || (matchingPreset ? matchingPreset.name : 'Đề thi');
      if (opts.skipPrep) {
        safeShowToast(`Đang bấm giờ Thi thật: ${examTitle}${bgTag}`);
      } else {
        safeShowToast(`Đã sẵn sàng phòng thi: ${examTitle} — Chọn Đọc đề ${readMins}p hoặc Bắt đầu làm bài ngay${bgTag}`);
      }
      return true;
    };

    root.startFocusForStandaloneExam = async function (opts = {}) {
      const p = ensurePomoState();
      if (pomoRuntime.appMode === 'exam') {
        if (hasTimerProgress()) {
          const ok = await askConfirm({
            title: 'Chuyển sang chế độ Focus bình thường?',
            message: 'Đang có phiên Thi thật chạy dở. Chuyển sang Focus sẽ lưu thời gian đã làm và mở tác vụ chữa đề này.',
            confirmText: 'Chuyển sang Focus'
          });
          if (!ok) return false;
        }
        stopPomoInterval();
        pomoRuntime.examMasteryRef = null;
        pomoRuntime.appMode = 'normal';
        if (pomoRuntime.bgNormalSession) {
          await restoreBgNormalSessionAfterExam({ autoResume: true, silentToast: true });
        } else {
          resetPomoToMode('focus');
        }
      } else {
        flushUnsavedSeconds();
      }

      const cleanName = String(opts.name || 'Đề thi').trim() || 'Đề thi';
      const taskTitle = cleanName.startsWith('Chữa đề:') ? cleanName : `Chữa đề: ${cleanName}`;
      const examId = opts.examId ? String(opts.examId) : '';
      let pt = p.tasks.find(x => (examId && x.examId === examId) || x.title === taskTitle);
      if (!pt) {
        const lblId = opts.subject ? `lbl_${opts.subject}` : '';
        const hasLbl = lblId && (p.labels || []).some(l => l.id === lblId);
        pt = {
          id: examId ? `pt_exam_${examId}` : safeUid('pt'),
          examId,
          title: taskTitle,
          status: 'todo',
          priority: 'none',
          dueDate: '',
          labels: hasLbl ? [lblId] : [],
          notes: String(opts.notes || '').trim(),
          directSeconds: 0,
          subtasks: []
        };
        p.tasks.unshift(pt);
      }

      p.activeFocus = { source: 'quick', taskId: pt.id, subtaskId: null };
      pomoRuntime.activeSource = 'quick';
      pomoRuntime.selectedTaskId = null;
      pomoRuntime.selectedSubtaskId = null;
      safeSaveState();

      if (typeof root.switchTab === 'function') root.switchTab('pomodoro');
      else if (typeof switchTab === 'function') switchTab('pomodoro');

      if (!pomoRuntime.running) {
        if (pomoRuntime.mode !== 'focus') resetPomoToMode('focus');
        await togglePomoTimer();
      }
      updatePomoTimerUI();
      renderPomoTasksPanel();
      safeShowToast(`Đang Focus: ${taskTitle}`);
      return true;
    };
  }

  // ================= CUSTOM WALLPAPER RENDER =================
  async function applySavedWallpaper() {
    const p = ensurePomoState();
    const bgLayer = document.getElementById('pomo-bg-layer');
    const scrim = document.getElementById('pomo-bg-scrim');
    if (scrim) {
      const opacity = Math.min(0.88, Math.max(0, (p.settings.bgDim ?? 35) / 100));
      scrim.style.background = `rgba(10, 11, 16, ${opacity})`;
    }
    if (!bgLayer) return;
    bgLayer.classList.toggle('fit-contain', p.settings.bgFit === 'contain');

    if (currentBgObjectUrl) {
      URL.revokeObjectURL(currentBgObjectUrl);
      currentBgObjectUrl = null;
    }

    const saved = await loadWallpaperBlob();
    if (!saved || !saved.blob) {
      bgLayer.innerHTML = '';
      emitFocusEvent('studyos:focus-wallpaper-changed', { hasCustom: false });
      return;
    }

    currentBgObjectUrl = URL.createObjectURL(saved.blob);
    if ((saved.type || '').startsWith('video/')) {
      bgLayer.innerHTML = `<video src="${currentBgObjectUrl}" autoplay loop muted playsinline></video>`;
    } else {
      bgLayer.innerHTML = `<img src="${currentBgObjectUrl}" alt="Wallpaper" decoding="sync" />`;
    }
    emitFocusEvent('studyos:focus-wallpaper-changed', { hasCustom: true });
  }

  // ================= OVERLAY MANAGEMENT =================
  function closePomoOverlays(immediate = false) {
    document.querySelectorAll('.pomo-dynamic-overlay').forEach(el => {
      if (immediate || !window.StudyOSMotion?.animateRemove) {
        el.remove();
      } else {
        window.StudyOSMotion.animateRemove(el, { durationMs: 160 });
      }
    });
  }

  // 1. THỬ THÁCH HÔM NAY (Hỗ trợ nhiều challenge mỗi ngày, tính tiến độ từ lúc Accept)
  function openChallengeCreateModal() {
    closePomoOverlays(true);
    const iso = getTodayISO();
    const todayName = EN_DAYS[new Date().getDay()];
    const existingCount = getDayChallenges(iso).filter(c => c.accepted && !c.gaveUp).length;

    const backdrop = document.createElement('div');
    backdrop.className = 'pomo-overlay-backdrop pomo-dynamic-overlay';

    const card = document.createElement('div');
    card.className = 'pomo-challenge-card pomo-anim-card';
    backdrop.appendChild(card);

    const renderPicker = () => {
      card.innerHTML = `
        <div class="pomo-ch-eyebrow">
          <span>THỬ THÁCH HÔM NAY ${existingCount > 0 ? `#${existingCount + 1}` : ''}</span>
          <button type="button" class="btn-icon" data-close-overlay>✕</button>
        </div>
        <div class="pomo-ch-heading">${existingCount > 0
          ? `Add another focus challenge for ${todayName}...`
          : `Today ${todayName}, I want to focus for...`}</div>

        <div class="pomo-ch-steppers">
          <div class="pomo-stepper-pill">
            <button type="button" class="pomo-step-btn" id="ch-h-minus">−</button>
            <div class="pomo-step-val">
              <div class="pomo-step-num">${pomoRuntime.challengeDraftH}</div>
              <div class="pomo-step-unit">Hours</div>
            </div>
            <button type="button" class="pomo-step-btn" id="ch-h-plus">+</button>
          </div>

          <div class="pomo-stepper-pill">
            <button type="button" class="pomo-step-btn" id="ch-m-minus">−</button>
            <div class="pomo-step-val">
              <div class="pomo-step-num">${String(pomoRuntime.challengeDraftM).padStart(2, '0')}</div>
              <div class="pomo-step-unit">Minutes</div>
            </div>
            <button type="button" class="pomo-step-btn" id="ch-m-plus">+</button>
          </div>
        </div>

        <div style="font-size:12.5px;color:var(--text-muted);line-height:1.45;">
          Focus & exam time earned from now will count toward this challenge. Breaks and pauses don't count.
        </div>

        <button type="button" class="pomo-ch-accept-btn" id="btn-ch-accept">
          <span>🔥</span><span>Accept challenge</span>
        </button>
      `;

      card.querySelector('[data-close-overlay]').addEventListener('click', closePomoOverlays);
      card.querySelector('#ch-h-minus').addEventListener('click', () => {
        pomoRuntime.challengeDraftH = Math.max(0, pomoRuntime.challengeDraftH - 1);
        renderPicker();
      });
      card.querySelector('#ch-h-plus').addEventListener('click', () => {
        pomoRuntime.challengeDraftH = Math.min(24, pomoRuntime.challengeDraftH + 1);
        if (pomoRuntime.challengeDraftH === 24) pomoRuntime.challengeDraftM = 0;
        renderPicker();
      });
      card.querySelector('#ch-m-minus').addEventListener('click', () => {
        pomoRuntime.challengeDraftM = pomoRuntime.challengeDraftM >= 5 ? pomoRuntime.challengeDraftM - 5 : 55;
        renderPicker();
      });
      card.querySelector('#ch-m-plus').addEventListener('click', () => {
        if (pomoRuntime.challengeDraftH === 24) return;
        pomoRuntime.challengeDraftM = (pomoRuntime.challengeDraftM + 5) % 60;
        renderPicker();
      });

      card.querySelector('#btn-ch-accept').addEventListener('click', () => {
        const totalMin = pomoRuntime.challengeDraftH * 60 + pomoRuntime.challengeDraftM;
        if (totalMin <= 0) return showToast('Hãy chọn ít nhất 5 phút cho thử thách!');
        const targetSec = totalMin * 60;
        const list = ensureDayChallengesArray(iso);
        list.push({
          id: `ch_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          targetSeconds: targetSec,
          startSeconds: getTodayFocusedSeconds(),
          accepted: true,
          completed: false,
          gaveUp: false,
          createdAt: Date.now()
        });
        saveState();
        closePomoOverlays();
        updateRailBadges();
        showToast(`Đã nhận thử thách mới: ${formatDurationShort(targetSec)}!`);
      });
    };

    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) closePomoOverlays(); });
    document.body.appendChild(backdrop);
    renderPicker();
  }

  function openChallengeUI(anchorBtn) {
    closePomoOverlays();
    const iso = getTodayISO();
    const visible = getDayChallenges(iso).filter(c => c.accepted && !c.gaveUp);

    if (!visible.length) {
      openChallengeCreateModal();
      return;
    }

    const pop = document.createElement('div');
    pop.className = 'pomo-challenge-pop pomo-dynamic-overlay';
    const rect = anchorBtn.getBoundingClientRect();
    pop.style.left = `${rect.right + 14}px`;
    pop.style.top = `${Math.max(20, rect.top - 12)}px`;

    const renderPopover = () => {
      const currentList = getDayChallenges(iso).filter(c => c.accepted && !c.gaveUp);
      if (!currentList.length) {
        closePomoOverlays();
        return;
      }
      const todaySec = getTodayFocusedSeconds();
      const doneCount = currentList.filter(c => c.completed).length;

      const itemsHtml = currentList.map((ch, idx) => {
        const progSec = ch.completed ? ch.targetSeconds : getChallengeProgressSeconds(ch, todaySec);
        const leftSec = ch.completed ? 0 : getChallengeRemainingSeconds(ch, todaySec);
        const pct = ch.targetSeconds > 0 ? Math.min(100, Math.round((progSec / ch.targetSeconds) * 100)) : 100;
        const targetTxt = formatDurationShort(ch.targetSeconds);
        const titleTxt = ch.completed
          ? `#${idx + 1} · Hoàn thành! 🎉`
          : `#${idx + 1} · Còn ${formatDurationShort(leftSec)}`;
        const subTxt = ch.completed
          ? `Mục tiêu ${targetTxt} · 100%`
          : `Đã tập trung ${formatDurationShort(progSec)} / ${targetTxt} (${pct}%)`;

        return `
          <div class="pomo-ch-item ${ch.completed ? 'is-done' : ''}">
            <div class="pomo-ch-pop-row">
              <div class="pomo-ch-pop-left">
                <span class="pomo-ch-pop-icon">${ch.completed ? '✅' : '🏆'}</span>
                <div class="pomo-ch-pop-info">
                  <div class="pomo-ch-pop-title">${titleTxt}</div>
                  <div class="pomo-ch-pop-sub">${subTxt}</div>
                </div>
              </div>
              ${ch.completed ? '' : `<button type="button" class="pomo-giveup-btn" data-giveup-ch="${ch.id}">Give up</button>`}
            </div>
            <div class="pomo-ch-bar">
              <div class="pomo-ch-bar-fill" style="width:${pct}%;"></div>
            </div>
          </div>`;
      }).join('');

      pop.innerHTML = `
        <div class="pomo-ch-eyebrow">
          <span>THỬ THÁCH HÔM NAY (${doneCount}/${currentList.length})</span>
          <button type="button" class="btn-icon" style="width:24px;height:24px;font-size:12px;" data-close-ch-pop>✕</button>
        </div>
        <div class="pomo-ch-list">${itemsHtml}</div>
        <button type="button" class="pomo-ch-add-btn" id="btn-ch-add-more">
          <span>＋</span><span>Thêm challenge mới</span>
        </button>
      `;

      pop.querySelector('[data-close-ch-pop]').addEventListener('click', closePomoOverlays);
      pop.querySelector('#btn-ch-add-more').addEventListener('click', () => {
        openChallengeCreateModal();
      });
      pop.querySelectorAll('[data-giveup-ch]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const chId = btn.dataset.giveupCh;
          const ok = await askConfirm({
            title: 'Từ bỏ thử thách này?',
            message: 'Bạn có chắc muốn dừng thử thách này không?',
            confirmText: 'Give up',
            danger: true
          });
          if (!ok) return;
          const arr = ensureDayChallengesArray(iso);
          const target = arr.find(c => c.id === chId);
          if (target) target.gaveUp = true;
          saveState();
          updateRailBadges();
          showToast('Đã hủy thử thách.');
          renderPopover();
        });
      });
    };

    pop.addEventListener('click', (e) => e.stopPropagation());
    document.body.appendChild(pop);
    renderPopover();
  }

  // 2. FOCUS STREAK DRAWER
  function formatLogClockHHMM(ts) {
    const dt = new Date(Number(ts) || 0);
    return `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
  }

  function openStreakDrawer() {
    closePomoOverlays();
    const p = ensurePomoState();
    let editingLogId = null;

    const backdrop = document.createElement('div');
    backdrop.className = 'pomo-drawer-backdrop pomo-dynamic-overlay';
    backdrop.addEventListener('click', closePomoOverlays);

    const drawer = document.createElement('div');
    drawer.className = 'pomo-left-drawer pomo-streak-drawer pomo-dynamic-overlay';

    function renderStreakContent() {
      const y = pomoRuntime.streakYear;
      const m = pomoRuntime.streakMonth;
      const todayISO = getTodayISO();
      const prefix = `${y}-${String(m + 1).padStart(2, '0')}-`;

      const monthSet = new Set();
      const now = new Date();
      for (let i = -6; i <= 3; i++) {
        const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
        monthSet.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
      }
      Object.keys(p.dailyLogs || {}).forEach(iso => monthSet.add(iso.slice(0, 7)));
      monthSet.add(`${y}-${String(m + 1).padStart(2, '0')}`);
      const monthOptions = [...monthSet].sort().reverse();

      const daysInMonth = new Date(y, m + 1, 0).getDate();
      const firstDow = new Date(y, m, 1).getDay();
      const leadingEmpties = firstDow === 0 ? 6 : firstDow - 1;

      let monthTotalSec = 0;
      let maxDaySec = 3600;
      for (let d = 1; d <= daysInMonth; d++) {
        const iso = `${prefix}${String(d).padStart(2, '0')}`;
        const sec = p.dailyLogs[iso]?.seconds || 0;
        monthTotalSec += sec;
        if (sec > maxDaySec) maxDaySec = sec;
      }

      const mH = Math.floor(monthTotalSec / 3600);
      const mMin = Math.floor((monthTotalSec % 3600) / 60);

      let chAccepted = 0;
      let chCompleted = 0;
      Object.entries(p.challenges || {}).forEach(([iso, raw]) => {
        if (!iso.startsWith(prefix)) return;
        const items = Array.isArray(raw) ? raw : (raw && typeof raw === 'object' ? [raw] : []);
        items.forEach(ch => {
          if (ch && ch.accepted) {
            chAccepted++;
            if (ch.completed) chCompleted++;
          }
        });
      });

      const { current, best } = computeStreaks();

      let cellsHtml = '';
      for (let i = 0; i < leadingEmpties; i++) cellsHtml += `<div class="pomo-day-cell empty"></div>`;
      for (let d = 1; d <= daysInMonth; d++) {
        const iso = `${prefix}${String(d).padStart(2, '0')}`;
        const sec = p.dailyLogs[iso]?.seconds || 0;
        const label = formatCalCellTime(sec);
        const barPct = sec > 0 ? Math.min(100, Math.max(8, Math.round((sec / maxDaySec) * 100))) : 0;
        const isToday = iso === todayISO;
        const isSel = iso === pomoRuntime.streakSelectedISO;

        cellsHtml += `
          <button type="button" class="pomo-day-cell ${sec > 0 ? 'has-time' : ''} ${isToday ? 'is-today' : ''} ${isSel && !isToday ? 'selected' : ''}" data-pick-day="${iso}">
            <span class="pdc-num">${isToday ? 'Today' : d}</span>
            <span class="pdc-val ${label ? '' : 'muted'}">${label || '—'}</span>
            ${sec > 0 ? `<div class="pdc-bar"><div class="pdc-bar-fill" style="width:${barPct}%;"></div></div>` : `<div style="height:3px;"></div>`}
          </button>`;
      }

      const selISO = pomoRuntime.streakSelectedISO;
      const selDate = safeParseDateISO(selISO);
      const selLog = p.dailyLogs[selISO] || { seconds: 0, sessions: 0 };
      const selH = Math.floor(selLog.seconds / 3600);
      const selM = Math.floor((selLog.seconds % 3600) / 60);
      const selDayLabel = `${EN_DAYS[selDate.getDay()]}, ${EN_MONTHS[selDate.getMonth()]} ${selDate.getDate()}`;
      const selShort = formatCalCellTime(selLog.seconds) || '0m';

      const daySessions = (p.sessionLogs || [])
        .filter(l => l && l.isoDate === selISO)
        .slice()
        .sort((a, b) => (b.endedAt || 0) - (a.endedAt || 0));

      const timelineHtml = daySessions.length
        ? daySessions.map(log => {
            const modeLbl = log.mode === 'flow' ? 'Flow ∞' : (log.mode === 'exam' ? 'Thi thật' : 'Focus');
            const isEditing = editingLogId === log.id;
            return `
              <div class="pomo-log-item" data-log-id="${safeEscapeHtml(log.id)}">
                <div class="pomo-log-top">
                  <span class="pomo-log-time">${formatLogClockHHMM(log.startedAt)}–${formatLogClockHHMM(log.endedAt)}</span>
                  <span class="pomo-log-mode is-${safeEscapeHtml(log.mode)}">${safeEscapeHtml(modeLbl)}</span>
                  <span class="pomo-log-dur">${safeEscapeHtml(formatDurationShort(log.durationSec))}</span>
                  ${log.distractions > 0 ? `<span class="pomo-log-dist" title="Số lần phân tâm">⚡ ${log.distractions}</span>` : ''}
                </div>
                <div class="pomo-log-target">${safeEscapeHtml(log.targetLabel || 'Focus session')}</div>
                ${isEditing ? `
                  <form class="pomo-log-edit-form" data-log-edit-form="${safeEscapeHtml(log.id)}" autocomplete="off">
                    <input type="text" class="pomo-log-edit-inp" value="${safeEscapeHtml(log.note || '')}" placeholder="Nhập ghi chú phiên..." autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" />
                    <button type="submit" class="btn-primary btn-sm">Lưu</button>
                    <button type="button" class="btn-ghost btn-sm" data-cancel-log-edit>Hủy</button>
                  </form>
                ` : `
                  <div class="pomo-log-note-row">
                    <span class="pomo-log-note-text ${log.note ? '' : 'is-empty'}">${log.note ? safeEscapeHtml(log.note) : 'Chưa có ghi chú'}</span>
                    <button type="button" class="pomo-log-edit-btn" data-edit-log="${safeEscapeHtml(log.id)}" title="Sửa ghi chú">✎</button>
                  </div>
                `}
              </div>
            `;
          }).join('')
        : `<div class="pomo-log-empty">Chưa có phiên nào được ghi nhận trong ngày này.</div>`;

      drawer.innerHTML = `
        <div class="pomo-drawer-head">
          <h2>Thống kê tập trung</h2>
          <button type="button" class="btn-icon" data-close-overlay>✕</button>
        </div>

        <div class="pomo-month-nav">
          <button type="button" class="btn-icon" id="streak-prev-m">‹</button>
          <select class="pomo-month-select" id="streak-month-select">
            ${monthOptions.map(ym => {
              const [yy, mm] = ym.split('-').map(Number);
              const isCur = yy === y && (mm - 1) === m;
              return `<option value="${ym}" ${isCur ? 'selected' : ''}>Tháng ${mm}/${yy}</option>`;
            }).join('')}
          </select>
          <button type="button" class="btn-icon" id="streak-next-m">›</button>
        </div>

        <div class="pomo-month-total">${mH} giờ ${mMin} phút <small>tổng cộng</small></div>

        <div class="pomo-cal-weekdays">
          <span>T2</span><span>T3</span><span>T4</span><span>T5</span><span>T6</span><span>T7</span><span>CN</span>
        </div>

        <div class="pomo-cal-grid">${cellsHtml}</div>

        <div class="pomo-day-detail-box">
          <div class="pomo-day-detail-title">${selDayLabel} · ${selShort}</div>
          <div class="pomo-day-detail-sub">
            ${selLog.sessions} phiên · ${selH} giờ ${selM} phút
          </div>
        </div>

        <div class="pomo-log-section">
          <div class="pomo-log-section-head">
            <span>Nhật ký phiên trong ngày</span>
            <span class="pomo-log-count">${daySessions.length}</span>
          </div>
          <div class="pomo-log-list">${timelineHtml}</div>
        </div>

        <div class="pomo-streak-stats-row">
          <div>
            <div class="pss-label">Chuỗi hiện tại</div>
            <div class="pss-val">🔥 ${current} ngày</div>
          </div>
          <div>
            <div class="pss-label">Kỷ lục chuỗi</div>
            <div class="pss-val">${best} ngày</div>
          </div>
          <div>
            <div class="pss-label">Thử thách tháng này</div>
            <div class="pss-val">
              <span>${chAccepted} <small>đã nhận</small></span>
              <span>${chCompleted} <small>hoàn thành</small></span>
            </div>
          </div>
        </div>

        <div style="font-size:12px;color:var(--text-dim);">
          Hoàn thành 1 phiên hoặc 15 phút tập trung để giữ chuỗi đều đặn.
        </div>
      `;

      if (typeof window.hardenVietnameseTextInputs === 'function') {
        window.hardenVietnameseTextInputs(drawer);
      }

      drawer.querySelector('[data-close-overlay]').addEventListener('click', closePomoOverlays);
      drawer.querySelector('#streak-prev-m').addEventListener('click', () => {
        const d = new Date(y, m - 1, 1);
        pomoRuntime.streakYear = d.getFullYear();
        pomoRuntime.streakMonth = d.getMonth();
        pomoRuntime.streakSelectedISO = safeFormatDateISO(d);
        editingLogId = null;
        renderStreakContent();
      });
      drawer.querySelector('#streak-next-m').addEventListener('click', () => {
        const d = new Date(y, m + 1, 1);
        pomoRuntime.streakYear = d.getFullYear();
        pomoRuntime.streakMonth = d.getMonth();
        pomoRuntime.streakSelectedISO = safeFormatDateISO(d);
        editingLogId = null;
        renderStreakContent();
      });
      drawer.querySelector('#streak-month-select').addEventListener('change', (e) => {
        const [yy, mm] = e.target.value.split('-').map(Number);
        pomoRuntime.streakYear = yy;
        pomoRuntime.streakMonth = mm - 1;
        pomoRuntime.streakSelectedISO = `${yy}-${String(mm).padStart(2, '0')}-01`;
        editingLogId = null;
        renderStreakContent();
      });
      drawer.querySelectorAll('[data-pick-day]').forEach(btn => {
        btn.addEventListener('click', () => {
          pomoRuntime.streakSelectedISO = btn.dataset.pickDay;
          editingLogId = null;
          renderStreakContent();
        });
      });
      drawer.querySelectorAll('[data-edit-log]').forEach(btn => {
        btn.addEventListener('click', () => {
          editingLogId = btn.dataset.editLog;
          renderStreakContent();
          const inp = drawer.querySelector('.pomo-log-edit-inp');
          if (inp) {
            inp.focus();
            inp.setSelectionRange(inp.value.length, inp.value.length);
          }
        });
      });
      drawer.querySelector('[data-cancel-log-edit]')?.addEventListener('click', () => {
        editingLogId = null;
        renderStreakContent();
      });
      const editForm = drawer.querySelector('[data-log-edit-form]');
      if (editForm) {
        editForm.addEventListener('submit', (e) => {
          e.preventDefault();
          const logId = editForm.dataset.logEditForm;
          const inp = editForm.querySelector('.pomo-log-edit-inp');
          updateSessionLogNote(logId, inp ? inp.value : '');
          editingLogId = null;
          renderStreakContent();
          safeShowToast('Đã cập nhật ghi chú phiên.');
        });
      }
    }

    document.body.appendChild(backdrop);
    document.body.appendChild(drawer);
    renderStreakContent();
  }

  // 3. SETTINGS DRAWER
  function openSettingsDrawer() {
    closePomoOverlays(true);
    const p = ensurePomoState();
    const locked = pomoRuntime.running;

    const backdrop = document.createElement('div');
    backdrop.className = 'pomo-drawer-backdrop pomo-dynamic-overlay';
    backdrop.addEventListener('click', () => closePomoOverlays());

    const drawer = document.createElement('div');
    drawer.className = 'pomo-left-drawer pomo-drawer-scroll pomo-dynamic-overlay';

    function renderDrawer() {
      const presets = p.settings.presets || [];
      drawer.innerHTML = `
        <div class="pomo-drawer-head">
          <h2>Cài đặt Focus</h2>
          <button type="button" class="btn-icon" id="btn-close-set-drawer">✕</button>
        </div>

        <div>
          <div class="pomo-set-section-lbl">Thời lượng phiên (Học bình thường · tối đa 1440 phút)</div>
          <div class="pomo-len-grid">
            <div class="pomo-len-col">
              <div class="pomo-len-col-title">Tập trung</div>
              <div class="pomo-len-pill ${locked ? 'locked' : ''}">
                <button type="button" class="pomo-step-btn" id="set-focus-minus">−</button>
                <div class="pomo-len-center">
                  <input type="number" class="pomo-len-input" id="set-focus-val" min="1" max="1440" value="${p.settings.focusMinutes}" />
                  <div style="font-size:10.5px;color:var(--text-dim);">phút</div>
                </div>
                <button type="button" class="pomo-step-btn" id="set-focus-plus">+</button>
              </div>
            </div>

            <div class="pomo-len-col">
              <div class="pomo-len-col-title">Nghỉ giải lao</div>
              <div class="pomo-len-pill ${locked || p.settings.noBreak ? 'locked' : ''}">
                <button type="button" class="pomo-step-btn" id="set-break-minus">−</button>
                <div class="pomo-len-center">
                  <input type="number" class="pomo-len-input" id="set-break-val" min="1" max="1440" value="${p.settings.breakMinutes}" />
                  <div style="font-size:10.5px;color:var(--text-dim);">phút</div>
                </div>
                <button type="button" class="pomo-step-btn" id="set-break-plus">+</button>
              </div>
            </div>
          </div>

          ${locked ? `
            <div class="pomo-lock-note">
              <span>🔒</span><span>Đang khóa trong lúc chạy phiên. Dừng đồng hồ để thay đổi.</span>
            </div>` : ''}
        </div>

        <div class="pomo-toggle-row">
          <span>Chế độ không nghỉ (bỏ qua giờ nghỉ)</span>
          <label class="pomo-switch">
            <input type="checkbox" id="set-nobreak-cb" ${p.settings.noBreak ? 'checked' : ''} />
            <span class="pomo-slider"></span>
          </label>
        </div>

        <div style="border-top:1px solid var(--border);padding-top:14px;">
          <div class="pomo-set-section-lbl">Flowmodoro — Tỉ lệ gợi ý nghỉ</div>
          <div class="pomo-ratio-pills">
            ${[4, 5, 6].map(r => `
              <button type="button" class="filter-pill ${p.settings.flowBreakRatio === r ? 'active' : ''}" data-flow-ratio="${r}">
                1/${r}${r === 5 ? ' · Mặc định' : ''}
              </button>
            `).join('')}
          </div>
        </div>

        <div style="border-top:1px solid var(--border);padding-top:14px;display:flex;flex-direction:column;gap:10px;">
          <div class="pomo-set-preset-head">
            <div class="pomo-set-section-lbl" style="margin:0;">Preset phiên nhanh</div>
            <button type="button" class="btn-ghost btn-sm" id="btn-set-reset-presets" title="Khôi phục 4 preset mặc định">↺ Mặc định</button>
          </div>
          <div class="pomo-set-preset-list">
            ${presets.length
              ? presets.map(pr => `
                  <div class="pomo-set-preset-row">
                    <span class="pomo-set-preset-name">${safeEscapeHtml(pr.name)}</span>
                    <span class="pomo-set-preset-mins">${pr.focusMinutes}/${pr.breakMinutes}p</span>
                    <button type="button" class="btn-icon danger-icon" data-del-preset="${safeEscapeHtml(pr.id)}" title="Xóa preset" style="width:26px;height:26px;font-size:12px;">✕</button>
                  </div>
                `).join('')
              : `<div style="font-size:12px;color:var(--text-dim);">Chưa có preset nào. Bấm "↺ Mặc định" hoặc thêm mới bên dưới.</div>`
            }
          </div>
          <form class="pomo-set-preset-form" id="form-add-pomo-preset" autocomplete="off">
            <input type="text" id="set-preset-name" placeholder="Tên (VD: Ôn 45/10)" maxlength="40" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" required />
            <div class="pomo-preset-num-wrap">
              <input type="number" id="set-preset-focus" min="1" max="1440" value="45" title="Phút tập trung" required />
              <span class="pomo-preset-unit">p</span>
            </div>
            <div class="pomo-preset-num-wrap">
              <input type="number" id="set-preset-break" min="1" max="1440" value="10" title="Phút nghỉ" required />
              <span class="pomo-preset-unit">p</span>
            </div>
            <button type="submit" class="btn-primary btn-sm">+ Thêm</button>
          </form>
        </div>

        <button type="button" class="pomo-reset-counters-btn" id="btn-set-reset-counters">
          ↺ Đặt lại bộ đếm phiên
        </button>

        <div style="border-top:1px solid var(--border);padding-top:14px;display:flex;flex-direction:column;gap:12px;">
          <div class="pomo-toggle-row">
            <span>⏭ Tự chuyển & bắt đầu phiên kế tiếp</span>
            <label class="pomo-switch">
              <input type="checkbox" id="set-autostart-cb" ${p.settings.autoStart ? 'checked' : ''} />
              <span class="pomo-slider"></span>
            </label>
          </div>
          <div class="pomo-toggle-row">
            <span>🛡 Giữ Focus song song khi Thi thật</span>
            <label class="pomo-switch">
              <input type="checkbox" id="pomo-set-keep-focus" ${p.settings.keepFocusDuringExam !== false ? 'checked' : ''} />
              <span class="pomo-slider"></span>
            </label>
          </div>
        </div>

        <div style="border-top:1px solid var(--border);padding-top:14px;display:flex;flex-direction:column;gap:12px;">
          <div class="pomo-toggle-row">
            <span>🔔 Chuông báo (Soft Chime dịu tai)</span>
            <label class="pomo-switch">
              <input type="checkbox" id="set-alarm-cb" ${p.settings.alarmEnabled ? 'checked' : ''} />
              <span class="pomo-slider"></span>
            </label>
          </div>

          <div>
            <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-muted);margin-bottom:5px;">
              <span>Âm lượng</span>
              <span id="set-vol-label">${p.settings.alarmVolume}%</span>
            </div>
            <div style="display:flex;align-items:center;gap:10px;">
              <input type="range" class="pomo-range" id="set-vol-range" min="0" max="100" value="${p.settings.alarmVolume}" />
              <button type="button" class="btn-ghost btn-sm" id="btn-test-alarm" style="white-space:nowrap;">Nghe thử</button>
            </div>
          </div>
        </div>

        <div style="border-top:1px solid var(--border);padding-top:14px;">
          <div class="pomo-toggle-row">
            <span>🖥 Thông báo máy tính</span>
            <label class="pomo-switch">
              <input type="checkbox" id="set-notif-cb" ${p.settings.desktopNotifications ? 'checked' : ''} />
              <span class="pomo-slider"></span>
            </label>
          </div>
        </div>
      `;

      if (typeof window.hardenVietnameseTextInputs === 'function') {
        window.hardenVietnameseTextInputs(drawer);
      }

      drawer.querySelector('#btn-close-set-drawer').addEventListener('click', () => closePomoOverlays());

      const updateLen = (field, val) => {
        if (locked) return;
        const clamped = Math.max(1, Math.min(1440, parseInt(val, 10) || 1));
        p.settings[field] = clamped;
        safeSaveState();
        if (pomoRuntime.appMode === 'normal' && pomoRuntime.mode !== 'flow') resetPomoToMode(pomoRuntime.mode);
        renderDrawer();
      };

      drawer.querySelector('#set-focus-minus').addEventListener('click', () => updateLen('focusMinutes', p.settings.focusMinutes - 5));
      drawer.querySelector('#set-focus-plus').addEventListener('click', () => updateLen('focusMinutes', p.settings.focusMinutes + 5));
      drawer.querySelector('#set-focus-val').addEventListener('change', (e) => updateLen('focusMinutes', e.target.value));

      drawer.querySelector('#set-break-minus').addEventListener('click', () => updateLen('breakMinutes', p.settings.breakMinutes - 1));
      drawer.querySelector('#set-break-plus').addEventListener('click', () => updateLen('breakMinutes', p.settings.breakMinutes + 1));
      drawer.querySelector('#set-break-val').addEventListener('change', (e) => updateLen('breakMinutes', e.target.value));

      drawer.querySelector('#set-nobreak-cb').addEventListener('change', (e) => {
        p.settings.noBreak = e.target.checked;
        safeSaveState();
        renderDrawer();
      });

      drawer.querySelectorAll('[data-flow-ratio]').forEach(btn => {
        btn.addEventListener('click', () => {
          const r = Number(btn.dataset.flowRatio);
          if (![4, 5, 6].includes(r)) return;
          p.settings.flowBreakRatio = r;
          safeSaveState();
          renderDrawer();
          safeShowToast(`Đã đặt tỉ lệ nghỉ Flowmodoro: 1/${r}`);
        });
      });

      drawer.querySelector('#btn-set-reset-presets').addEventListener('click', () => {
        p.settings.presets = DEFAULT_POMO_PRESETS.map(pr => ({ ...pr }));
        safeSaveState();
        lastPresetStripSig = '';
        renderPresetStrip(pomoRuntime.appMode === 'exam' || hasTimerProgress());
        renderDrawer();
        safeShowToast('Đã khôi phục 4 preset mặc định.');
      });

      drawer.querySelectorAll('[data-del-preset]').forEach(btn => {
        btn.addEventListener('click', () => {
          const pid = btn.dataset.delPreset;
          p.settings.presets = (p.settings.presets || []).filter(x => x.id !== pid);
          safeSaveState();
          lastPresetStripSig = '';
          renderPresetStrip(pomoRuntime.appMode === 'exam' || hasTimerProgress());
          renderDrawer();
          safeShowToast('Đã xóa preset.');
        });
      });

      drawer.querySelector('#form-add-pomo-preset').addEventListener('submit', (e) => {
        e.preventDefault();
        const nameInp = drawer.querySelector('#set-preset-name');
        const focusInp = drawer.querySelector('#set-preset-focus');
        const breakInp = drawer.querySelector('#set-preset-break');
        const name = (nameInp?.value || '').trim();
        if (!name) {
          safeShowToast('Tên preset không được để trống!');
          nameInp?.focus();
          return;
        }
        const focusMinutes = Math.max(1, Math.min(1440, parseInt(focusInp?.value, 10) || 25));
        const breakMinutes = Math.max(1, Math.min(1440, parseInt(breakInp?.value, 10) || 5));
        if (!Array.isArray(p.settings.presets)) p.settings.presets = [];
        p.settings.presets.push({
          id: safeUid('pr'),
          name: name.slice(0, 40),
          focusMinutes,
          breakMinutes
        });
        safeSaveState();
        lastPresetStripSig = '';
        renderPresetStrip(pomoRuntime.appMode === 'exam' || hasTimerProgress());
        renderDrawer();
        safeShowToast(`Đã thêm preset "${name}" (${focusMinutes}/${breakMinutes}p).`);
      });

      drawer.querySelector('#btn-set-reset-counters').addEventListener('click', async () => {
        const ok = await askConfirm({
          title: 'Đặt lại bộ đếm phiên?',
          message: 'Số đếm Focus và Break trên thanh tiêu đề sẽ quay về 0 (không xóa lịch sử học).',
          confirmText: 'Đặt lại',
          danger: true
        });
        if (!ok) return;
        p.focusCount = 0;
        p.breakCount = 0;
        safeSaveState();
        updatePomoTimerUI();
        safeShowToast('Đã đặt lại bộ đếm phiên.');
      });

      drawer.querySelector('#set-autostart-cb').addEventListener('change', (e) => {
        p.settings.autoStart = e.target.checked;
        safeSaveState();
      });

      drawer.querySelector('#pomo-set-keep-focus').addEventListener('change', (e) => {
        p.settings.keepFocusDuringExam = Boolean(e.target.checked);
        safeSaveState();
        safeShowToast(p.settings.keepFocusDuringExam
          ? 'Đã bật: Giữ Focus song song khi Thi thật.'
          : 'Đã tắt: Sẽ hỏi xác nhận dừng Focus khi vào Thi thật.');
      });

      drawer.querySelector('#set-alarm-cb').addEventListener('change', (e) => {
        p.settings.alarmEnabled = e.target.checked;
        safeSaveState();
      });

      drawer.querySelector('#set-vol-range').addEventListener('input', (e) => {
        p.settings.alarmVolume = Number(e.target.value);
        drawer.querySelector('#set-vol-label').textContent = `${p.settings.alarmVolume}%`;
        safeSaveState();
      });

      drawer.querySelector('#btn-test-alarm').addEventListener('click', () => playSoftAlarm());

      drawer.querySelector('#set-notif-cb').addEventListener('change', async (e) => {
        if (e.target.checked) {
          if (!('Notification' in window)) {
            e.target.checked = false;
            return safeShowToast('Trình duyệt không hỗ trợ Desktop Notifications.');
          }
          const perm = await Notification.requestPermission();
          if (perm !== 'granted') {
            e.target.checked = false;
            return safeShowToast('Bạn cần cấp quyền thông báo trên trình duyệt để bật.');
          }
          p.settings.desktopNotifications = true;
          safeSaveState();
          safeShowToast('Đã bật Desktop Notifications!');
        } else {
          p.settings.desktopNotifications = false;
          safeSaveState();
        }
      });
    }

    document.body.appendChild(backdrop);
    document.body.appendChild(drawer);
    renderDrawer();
  }

  // 4. AESTHETICS DRAWER
  async function openAestheticsDrawer() {
    closePomoOverlays(true);
    const p = ensurePomoState();
    let hasCustomBg = Boolean(await loadWallpaperBlob());
    const savedBg = hasCustomBg ? await loadWallpaperBlob() : null;
    const rawInt = Number(p.settings.ambientIntensity);
    p.settings.ambientIntensity = Number.isFinite(rawInt) ? Math.max(40, Math.min(140, Math.round(rawInt))) : 100;

    const backdrop = document.createElement('div');
    backdrop.className = 'pomo-drawer-backdrop pomo-dynamic-overlay';
    backdrop.addEventListener('click', () => closePomoOverlays());

    const drawer = document.createElement('div');
    drawer.className = 'pomo-left-drawer pomo-aes-drawer pomo-drawer-scroll pomo-dynamic-overlay';
    drawer.innerHTML = `
      <div class="pomo-drawer-head">
        <h2>Giao diện Focus</h2>
        <button type="button" class="btn-icon" id="btn-close-aes-drawer">✕</button>
      </div>

      <div>
        <div class="pomo-set-section-lbl">Kiểu đồng hồ Focus</div>
        <div class="pomo-clock-preview-grid" role="group" aria-label="Kiểu đồng hồ Focus">
          <button type="button" class="pomo-clock-preview-card ${p.settings.clockStyle === 'ring' ? 'active' : ''}" data-clock-style="ring">
            <span class="pcp-art pcp-art-ring" aria-hidden="true">
              <svg viewBox="0 0 44 44" width="38" height="38">
                <circle cx="22" cy="22" r="17" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="3.2"/>
                <circle cx="22" cy="22" r="17" fill="none" stroke="var(--accent)" stroke-width="3.2" stroke-linecap="round" stroke-dasharray="107" stroke-dashoffset="28" transform="rotate(-90 22 22)"/>
                <text x="22" y="25" text-anchor="middle" fill="currentColor" font-size="9.5" font-weight="700" font-family="JetBrains Mono, monospace">25:00</text>
              </svg>
            </span>
            <span class="pcp-label">Vòng tròn</span>
          </button>

          <button type="button" class="pomo-clock-preview-card ${p.settings.clockStyle === 'flip' ? 'active' : ''}" data-clock-style="flip">
            <span class="pcp-art pcp-art-flip" aria-hidden="true">
              <span class="pcp-flip-tile">25</span>
              <span class="pcp-flip-colon">:</span>
              <span class="pcp-flip-tile">00</span>
            </span>
            <span class="pcp-label">Flip Clock</span>
          </button>

          <button type="button" class="pomo-clock-preview-card ${p.settings.clockStyle === 'minimal' ? 'active' : ''}" data-clock-style="minimal">
            <span class="pcp-art pcp-art-minimal" aria-hidden="true">
              <span class="pcp-min-time">25:00</span>
              <span class="pcp-min-bar"><span></span></span>
            </span>
            <span class="pcp-label">Tối giản</span>
          </button>
        </div>
      </div>

      <div>
        <div class="pomo-set-section-lbl">Nền động Focus <span style="opacity:.7;">(khi chưa dùng ảnh/video)</span></div>
        <div class="pomo-theme-swatch-grid" role="group" aria-label="Nền động Focus">
          <button type="button" class="pomo-theme-swatch is-default ${p.settings.ambientTheme === 'default' ? 'active' : ''}" data-ambient-theme="default">
            <span class="pts-preview"></span>
            <span class="pts-name">Tối mặc định</span>
          </button>
          <button type="button" class="pomo-theme-swatch is-aurora ${p.settings.ambientTheme === 'aurora' ? 'active' : ''}" data-ambient-theme="aurora">
            <span class="pts-preview"></span>
            <span class="pts-name">Aurora</span>
          </button>
          <button type="button" class="pomo-theme-swatch is-stars ${p.settings.ambientTheme === 'stars' ? 'active' : ''}" data-ambient-theme="stars">
            <span class="pts-preview"></span>
            <span class="pts-name">Sao đêm</span>
          </button>
          <button type="button" class="pomo-theme-swatch is-rain ${p.settings.ambientTheme === 'rain' ? 'active' : ''}" data-ambient-theme="rain">
            <span class="pts-preview"></span>
            <span class="pts-name">Mưa nhẹ</span>
          </button>
        </div>

        <div class="pomo-ambient-intensity-row ${(p.settings.ambientTheme === 'default' || hasCustomBg) ? 'is-dimmed' : ''}" id="aes-intensity-wrap">
          <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-muted);margin-bottom:5px;">
            <span>Độ rõ nền động</span>
            <span id="aes-intensity-val">${p.settings.ambientIntensity}%</span>
          </div>
          <input type="range" class="pomo-range" id="aes-intensity-range" min="40" max="140" step="5" value="${p.settings.ambientIntensity}" />
        </div>
      </div>

      <div>
        <div class="pomo-set-section-lbl">Hình nền chất lượng gốc (Ảnh hoặc Video)</div>
        <div class="dropzone" id="pomo-bg-dropzone">
          <div class="dropzone-text">
            <strong>Kéo thả ảnh / video vào đây</strong><br/>
            hoặc <span class="dropzone-pick-link">chọn file từ máy tính</span>
          </div>
          <div class="dropzone-hint">Giữ nguyên 100% độ phân giải gốc (không nén) · Khuyên dùng ảnh/video ngang 16:9.</div>
          <input type="file" id="pomo-bg-file-input" accept="image/*,video/*" hidden />
        </div>
        <div id="pomo-bg-status" style="font-size:12px;color:var(--accent-hover);margin-top:8px;">
          ${savedBg ? `Đang dùng: ${safeEscapeHtml(savedBg.name || 'Hình nền tùy chỉnh')} (${formatBytes(savedBg.size || savedBg.blob?.size || 0)})` : 'Đang dùng nền tối mặc định'}
        </div>
      </div>

      <div class="pomo-wallpaper-opts-group ${hasCustomBg ? '' : 'is-wallpaper-inactive'}" id="pomo-wallpaper-opts-group">
        ${!hasCustomBg ? `<div class="pomo-wallpaper-inactive-hint" id="pomo-wp-inactive-hint">Tải ảnh/video tùy chỉnh để mở khóa các tùy chọn bên dưới</div>` : ''}
        <div>
          <div class="pomo-set-section-lbl">Chế độ hiển thị hình nền</div>
          <div class="pomo-fit-pills">
            <button type="button" class="filter-pill ${p.settings.bgFit !== 'contain' ? 'active' : ''}" data-bg-fit="cover">Lấp đầy màn hình</button>
            <button type="button" class="filter-pill ${p.settings.bgFit === 'contain' ? 'active' : ''}" data-bg-fit="contain">Giữ nguyên tỉ lệ</button>
          </div>
        </div>

        <div>
          <div style="display:flex;justify-content:space-between;font-size:12.5px;color:var(--text-muted);margin-bottom:6px;">
            <span>Độ tối lớp phủ nền (giúp rõ đồng hồ)</span>
            <span id="aes-dim-val">${p.settings.bgDim}%</span>
          </div>
          <input type="range" class="pomo-range" id="aes-dim-range" min="0" max="85" value="${p.settings.bgDim}" />
        </div>

        <button type="button" class="pomo-reset-counters-btn" id="btn-aes-reset-bg">
          ↺ Khôi phục nền tối mặc định
        </button>
      </div>
    `;

    document.body.appendChild(backdrop);
    document.body.appendChild(drawer);

    const syncWallpaperGroupUI = () => {
      const wpGroup = drawer.querySelector('#pomo-wallpaper-opts-group');
      const intWrap = drawer.querySelector('#aes-intensity-wrap');
      if (wpGroup) {
        wpGroup.classList.toggle('is-wallpaper-inactive', !hasCustomBg);
        const hintEl = wpGroup.querySelector('#pomo-wp-inactive-hint');
        if (hasCustomBg && hintEl) hintEl.remove();
        else if (!hasCustomBg && !hintEl) {
          const h = document.createElement('div');
          h.id = 'pomo-wp-inactive-hint';
          h.className = 'pomo-wallpaper-inactive-hint';
          h.textContent = 'Tải ảnh/video tùy chỉnh để mở khóa các tùy chọn bên dưới';
          wpGroup.insertBefore(h, wpGroup.firstChild);
        }
      }
      if (intWrap) {
        intWrap.classList.toggle('is-dimmed', p.settings.ambientTheme === 'default' || hasCustomBg);
      }
    };

    drawer.querySelector('#btn-close-aes-drawer').addEventListener('click', () => closePomoOverlays());

    drawer.querySelectorAll('[data-clock-style]').forEach(btn => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.clockStyle;
        if (!['ring', 'flip', 'minimal'].includes(val)) return;
        p.settings.clockStyle = val;
        safeSaveState();
        drawer.querySelectorAll('[data-clock-style]').forEach(b => b.classList.toggle('active', b === btn));
        if (root?.StudyOSFocusExtras?.applyClockAndTheme) root.StudyOSFocusExtras.applyClockAndTheme();
        else emitFocusEvent('studyos:focus-aesthetics-changed', { clockStyle: val });
      });
    });

    drawer.querySelectorAll('[data-ambient-theme]').forEach(btn => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.ambientTheme;
        if (!['default', 'aurora', 'stars', 'rain'].includes(val)) return;
        p.settings.ambientTheme = val;
        safeSaveState();
        drawer.querySelectorAll('[data-ambient-theme]').forEach(b => b.classList.toggle('active', b === btn));
        syncWallpaperGroupUI();
        if (root?.StudyOSFocusExtras?.applyClockAndTheme) root.StudyOSFocusExtras.applyClockAndTheme();
        else emitFocusEvent('studyos:focus-aesthetics-changed', { ambientTheme: val });
      });
    });

    const intRange = drawer.querySelector('#aes-intensity-range');
    const intVal = drawer.querySelector('#aes-intensity-val');
    if (intRange) {
      intRange.addEventListener('input', (e) => {
        const nextVal = Math.max(40, Math.min(140, Number(e.target.value) || 100));
        p.settings.ambientIntensity = nextVal;
        if (intVal) intVal.textContent = `${nextVal}%`;
        safeSaveState();
        if (root?.StudyOSFocusExtras?.applyClockAndTheme) root.StudyOSFocusExtras.applyClockAndTheme();
      });
    }

    const dropzone = drawer.querySelector('#pomo-bg-dropzone');
    const fileInput = drawer.querySelector('#pomo-bg-file-input');

    async function handleBgFile(file) {
      if (!file) return;
      if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
        return showToast('Chỉ hỗ trợ file ảnh hoặc video!');
      }
      try {
        await saveWallpaperBlob(file);
        await applySavedWallpaper();
        hasCustomBg = true;
        drawer.querySelector('#pomo-bg-status').textContent = `Đang dùng: ${file.name} (${formatBytes(file.size)})`;
        syncWallpaperGroupUI();
        showToast('Đã cập nhật hình nền chất lượng gốc!');
      } catch {
        showToast('Không thể lưu tệp nền này (có thể ổ đĩa trình duyệt đã đầy).');
      }
    }

    dropzone.addEventListener('click', () => fileInput.click());
    ['dragenter', 'dragover'].forEach(ev => {
      dropzone.addEventListener(ev, (e) => { e.preventDefault(); dropzone.classList.add('dragover'); });
    });
    ['dragleave', 'drop'].forEach(ev => {
      dropzone.addEventListener(ev, (e) => { e.preventDefault(); dropzone.classList.remove('dragover'); });
    });
    dropzone.addEventListener('drop', (e) => handleBgFile(e.dataTransfer?.files?.[0]));
    fileInput.addEventListener('change', (e) => { handleBgFile(e.target.files?.[0]); e.target.value = ''; });

    drawer.querySelectorAll('[data-bg-fit]').forEach(btn => {
      btn.addEventListener('click', () => {
        p.settings.bgFit = btn.dataset.bgFit;
        saveState();
        drawer.querySelectorAll('[data-bg-fit]').forEach(b => b.classList.toggle('active', b === btn));
        const bgLayer = document.getElementById('pomo-bg-layer');
        if (bgLayer) bgLayer.classList.toggle('fit-contain', p.settings.bgFit === 'contain');
      });
    });

    drawer.querySelector('#aes-dim-range').addEventListener('input', (e) => {
      p.settings.bgDim = Number(e.target.value);
      drawer.querySelector('#aes-dim-val').textContent = `${p.settings.bgDim}%`;
      saveState();
      const scrim = document.getElementById('pomo-bg-scrim');
      if (scrim) scrim.style.background = `rgba(10, 11, 16, ${p.settings.bgDim / 100})`;
    });

    drawer.querySelector('#btn-aes-reset-bg').addEventListener('click', async () => {
      const ok = await askConfirm({
        title: 'Khôi phục hình nền mặc định?',
        message: 'Ảnh hoặc video nền tùy chỉnh hiện tại sẽ được gỡ bỏ.',
        confirmText: 'Khôi phục',
        danger: true
      });
      if (!ok) return;
      await clearWallpaperBlob();
      await applySavedWallpaper();
      hasCustomBg = false;
      drawer.querySelector('#pomo-bg-status').textContent = 'Đang dùng nền tối mặc định';
      syncWallpaperGroupUI();
      showToast('Đã khôi phục nền mặc định.');
    });
  }

  // ================= SYNC SIDEBAR IMMERSIVE MODE =================
  function setupImmersiveSidebarSync() {
    const shell = document.querySelector('.app-shell');
    const pomoView = document.getElementById('view-pomodoro');
    if (!shell || !pomoView) return;

    const syncSidebarBtnState = () => {
      const toggleBtn = document.getElementById('btn-pomo-toggle-sidebar');
      if (!toggleBtn) return;
      const sidebarVisible = !shell.classList.contains('pomo-immersive');
      toggleBtn.classList.toggle('active', sidebarVisible);
      toggleBtn.setAttribute('aria-pressed', sidebarVisible ? 'true' : 'false');
    };

    const syncMode = () => {
      const isPomoActive = pomoView.classList.contains('active');
      shell.classList.toggle('pomo-immersive', isPomoActive);
      syncSidebarBtnState();
    };

    const viewObserver = new MutationObserver(syncMode);
    viewObserver.observe(pomoView, { attributes: true, attributeFilter: ['class'] });

    const shellObserver = new MutationObserver(syncSidebarBtnState);
    shellObserver.observe(shell, { attributes: true, attributeFilter: ['class'] });

    syncMode();
  }

  // ================= POPOVER MENUS =================
  function closeAllPopovers() {
    document.querySelectorAll('.pt-popover').forEach(el => el.remove());
  }

  function openPopover(anchorEl, html, onSelect) {
    closeAllPopovers();
    const pop = document.createElement('div');
    pop.className = 'pt-popover';
    pop.innerHTML = html;
    document.body.appendChild(pop);

    const rect = anchorEl.getBoundingClientRect();
    const popRect = pop.getBoundingClientRect();
    let left = rect.left;
    let top = rect.bottom + 6;
    if (left + popRect.width > window.innerWidth - 10) left = window.innerWidth - popRect.width - 10;
    if (top + popRect.height > window.innerHeight - 10) top = rect.top - popRect.height - 6;
    pop.style.left = `${Math.max(8, left)}px`;
    pop.style.top = `${Math.max(8, top)}px`;

    pop.addEventListener('click', (e) => {
      e.stopPropagation();
      onSelect(e, pop);
    });
  }

  function openStatusPopover(anchorEl, currentStatus, onPick) {
    const html = POMO_STATUSES.map(st => `
      <button type="button" class="pt-pop-item" data-pick-status="${st.key}">
        <span class="status-dot ${st.key}">${STATUS_SYMBOL[st.key] || ''}</span>
        <span>${st.label}</span>
        ${currentStatus === st.key ? '<span class="pt-pop-check">✓</span>' : ''}
      </button>
    `).join('');
    openPopover(anchorEl, html, (e) => {
      const btn = e.target.closest('[data-pick-status]');
      if (!btn) return;
      closeAllPopovers();
      onPick(btn.dataset.pickStatus);
    });
  }

  function openPriorityPopover(anchorEl, currentPriority, onPick) {
    const html = POMO_PRIORITIES.map(pr => `
      <button type="button" class="pt-pop-item" data-pick-prio="${pr.key}">
        <span style="color:${pr.color};font-family:'JetBrains Mono',monospace;width:24px;">${pr.icon}</span>
        <span>${pr.label}</span>
        ${currentPriority === pr.key ? '<span class="pt-pop-check">✓</span>' : ''}
      </button>
    `).join('');
    openPopover(anchorEl, html, (e) => {
      const btn = e.target.closest('[data-pick-prio]');
      if (!btn) return;
      closeAllPopovers();
      onPick(btn.dataset.pickPrio);
    });
  }

  function openMasteryLevelPopover(anchorEl, currentLevel, isParent, onPick) {
    const M = window.StudyOSMastery;
    const levels = M ? M.MASTERY_LEVELS : [
      { val: 0, label: 'Chưa ôn' },
      { val: 1, label: 'Còn yếu' },
      { val: 2, label: 'Tạm ổn' },
      { val: 3, label: 'Vững' }
    ];
    const header = isParent ? '<div class="pt-pop-header-lbl">ÁP DỤNG CHO TOÀN BỘ CON</div>' : '';
    const html = header + levels.map(lv => `
      <button type="button" class="pt-pop-item" data-pick-mlvl="${lv.val}">
        <span class="pt-label-dot" style="background:${MASTERY_LEVEL_COLORS[lv.val] || '#6b7280'};width:9px;height:9px;"></span>
        <span>${escapeHtml(lv.label)}</span>
        ${Number(currentLevel) === lv.val ? '<span class="pt-pop-check">✓</span>' : ''}
      </button>
    `).join('');
    openPopover(anchorEl, html, (e) => {
      const btn = e.target.closest('[data-pick-mlvl]');
      if (!btn) return;
      closeAllPopovers();
      onPick(Number(btn.dataset.pickMlvl));
    });
  }

  function openLabelsPopover(anchorEl, selectedIds, onToggle) {
    const p = ensurePomoState();
    const renderItems = (q = '') => {
      const list = p.labels.filter(l => l.name.toLowerCase().includes(q.toLowerCase()));
      return list.length
        ? list.map(l => {
            const checked = selectedIds.includes(l.id);
            return `
              <button type="button" class="pt-pop-item" data-toggle-lbl="${l.id}">
                <span class="lbl-circle-check ${checked ? 'checked' : ''}">${checked ? '✓' : ''}</span>
                <span class="pt-label-dot" style="background:${l.color};width:9px;height:9px;"></span>
                <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(l.name)}</span>
              </button>`;
          }).join('')
        : `<div style="padding:10px;text-align:center;color:var(--text-dim);font-size:12px;">Không tìm thấy nhãn nào</div>`;
    };

    const html = `
      <input type="text" class="pt-lbl-search" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="Search labels..." style="margin-bottom:4px;padding:6px 9px;font-size:12.5px;" />
      <div class="pt-pop-header-lbl">LABELS</div>
      <div class="pt-lbl-items">${renderItems('')}</div>
      <div style="border-top:1px solid var(--border);margin-top:5px;padding-top:5px;">
        <button type="button" class="pt-pop-item" data-open-manage-labels="true" style="color:var(--accent-hover);">
          <span>⚙</span><span>Manage labels</span>
        </button>
      </div>`;

    openPopover(anchorEl, html, (e, pop) => {
      if (e.target.closest('[data-open-manage-labels]')) {
        closeAllPopovers();
        openManageLabelsModal();
        return;
      }
      const btn = e.target.closest('[data-toggle-lbl]');
      if (btn) {
        onToggle(btn.dataset.toggleLbl);
        const q = pop.querySelector('.pt-lbl-search').value;
        pop.querySelector('.pt-lbl-items').innerHTML = renderItems(q);
      }
    });

    const searchInp = document.querySelector('.pt-popover .pt-lbl-search');
    if (searchInp) {
      const applyLblSearch = () => {
        const pop = searchInp.closest('.pt-popover');
        if (pop) pop.querySelector('.pt-lbl-items').innerHTML = renderItems(searchInp.value);
      };
      if (typeof window.bindImeSafeInput === 'function') {
        window.bindImeSafeInput(searchInp, applyLblSearch, 180);
      } else {
        searchInp.addEventListener('input', applyLblSearch);
      }
      searchInp.focus();
    }
  }

  // ================= MANAGE LABELS MODAL =================
  function ensureManageLabelsModal() {
    if (document.getElementById('modal-pomo-labels')) return;
    const div = document.createElement('div');
    div.innerHTML = `
      <div class="modal-backdrop hidden" id="modal-pomo-labels">
        <div class="modal-box">
          <div class="modal-header">
            <h2>Manage labels</h2>
            <button class="btn-icon" id="btn-close-pomo-labels">✕</button>
          </div>
          <div class="modal-body">
            <form id="form-add-pomo-label" style="display:flex;gap:8px;align-items:center;">
              <input type="text" id="input-new-pomo-label" placeholder="+ New label name..." required style="flex:1;" />
              <button type="submit" class="btn-primary btn-sm">Add</button>
            </form>
            <div id="pomo-labels-manage-list"></div>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(div);

    document.getElementById('btn-close-pomo-labels').addEventListener('click', () => {
      document.getElementById('modal-pomo-labels').classList.add('hidden');
    });

    document.getElementById('form-add-pomo-label').addEventListener('submit', (e) => {
      e.preventDefault();
      const p = ensurePomoState();
      const inp = document.getElementById('input-new-pomo-label');
      const name = inp.value.trim();
      if (!name) return;
      const color = LABEL_COLORS[p.labels.length % LABEL_COLORS.length];
      p.labels.push({ id: 'lbl_' + uid(), name, color });
      inp.value = '';
      saveState();
      renderManageLabelsList();
      renderPomoTasksPanel();
    });

    document.getElementById('pomo-labels-manage-list').addEventListener('click', async (e) => {
      const del = e.target.closest('[data-del-pomo-lbl]');
      if (!del) return;
      const ok = await askConfirm({
        title: 'Xóa nhãn này?',
        message: 'Nhãn sẽ bị gỡ khỏi tất cả các task đang gắn nó.',
        confirmText: 'Xóa nhãn',
        danger: true
      });
      if (!ok) return;
      const p = ensurePomoState();
      const lid = del.dataset.delPomoLbl;
      p.labels = p.labels.filter(l => l.id !== lid);
      p.tasks.forEach(t => {
        t.labels = (t.labels || []).filter(x => x !== lid);
        (t.subtasks || []).forEach(st => { st.labels = (st.labels || []).filter(x => x !== lid); });
      });
      saveState();
      renderManageLabelsList();
      renderPomoTasksPanel();
    });
  }

  function renderManageLabelsList() {
    const p = ensurePomoState();
    const wrap = document.getElementById('pomo-labels-manage-list');
    if (!p.labels.length) {
      wrap.innerHTML = `<div style="padding:16px;text-align:center;color:var(--text-dim);">Chưa có nhãn nào.</div>`;
      return;
    }
    wrap.innerHTML = p.labels.map(l => {
      let count = 0;
      p.tasks.forEach(t => {
        if ((t.labels || []).includes(l.id)) count++;
        (t.subtasks || []).forEach(st => { if ((st.labels || []).includes(l.id)) count++; });
      });
      return `
        <div class="label-manage-row">
          <span class="pt-label-dot" style="background:${l.color};width:10px;height:10px;"></span>
          <span style="flex:1;font-weight:500;">${escapeHtml(l.name)}</span>
          <span style="font-size:12px;color:var(--text-dim);">${count} tasks</span>
          <button type="button" class="btn-icon danger-icon" data-del-pomo-lbl="${l.id}" title="Xóa nhãn">✕</button>
        </div>`;
    }).join('');
  }

  function openManageLabelsModal() {
    renderManageLabelsList();
    document.getElementById('modal-pomo-labels').classList.remove('hidden');
  }

  // ================= MOVE QUICK TASK TO MASTERY MODAL =================
  let movingQuickTaskId = null;

  function ensureMoveToMasteryModal() {
    if (document.getElementById('modal-pomo-move-to-mastery')) return;
    const div = document.createElement('div');
    div.innerHTML = `
      <div class="modal-backdrop hidden" id="modal-pomo-move-to-mastery">
        <div class="modal-box" style="max-width:440px;">
          <div class="modal-header">
            <h2>↗ Chuyển vào Chuyên đề</h2>
            <button type="button" class="btn-icon" id="btn-close-pomo-move">✕</button>
          </div>
          <form class="modal-body" id="form-pomo-move-to-mastery">
            <div class="pt-move-summary" id="pomo-move-summary"></div>
            <div class="form-group">
              <label for="pomo-move-subject">Chọn môn học đích</label>
              <select id="pomo-move-subject" required></select>
            </div>
            <div class="form-group">
              <label for="pomo-move-parent">Đặt làm con của mục (tùy chọn)</label>
              <select id="pomo-move-parent"></select>
            </div>
            <div class="modal-footer" style="padding-top:6px;">
              <div class="modal-footer-right">
                <button type="button" class="btn-ghost" id="btn-cancel-pomo-move">Hủy</button>
                <button type="submit" class="btn-primary">Chuyển & Giữ giờ học</button>
              </div>
            </div>
          </form>
        </div>
      </div>
    `;
    document.body.appendChild(div.firstElementChild);

    const closeModal = () => {
      document.getElementById('modal-pomo-move-to-mastery')?.classList.add('hidden');
      movingQuickTaskId = null;
    };

    document.getElementById('btn-close-pomo-move').addEventListener('click', closeModal);
    document.getElementById('btn-cancel-pomo-move').addEventListener('click', closeModal);
    document.getElementById('modal-pomo-move-to-mastery').addEventListener('click', (e) => {
      if (e.target.id === 'modal-pomo-move-to-mastery') closeModal();
    });

    document.getElementById('pomo-move-subject').addEventListener('change', () => {
      populateMoveParentOptions();
    });

    document.getElementById('form-pomo-move-to-mastery').addEventListener('submit', (e) => {
      e.preventDefault();
      const M = window.StudyOSMastery;
      if (!M || !movingQuickTaskId) return;
      const p = ensurePomoState();
      const idx = p.tasks.findIndex(t => t.id === movingQuickTaskId);
      if (idx < 0) { closeModal(); return; }
      const task = p.tasks[idx];
      const targetSubId = document.getElementById('pomo-move-subject').value;
      const targetParentId = document.getElementById('pomo-move-parent').value || null;

      flushUnsavedSeconds();

      const wasFocusingTask = p.activeFocus && p.activeFocus.source !== 'mastery' && p.activeFocus.taskId === task.id;
      const focusedSubIdx = (wasFocusingTask && p.activeFocus.subtaskId)
        ? (task.subtasks || []).findIndex(st => st.id === p.activeFocus.subtaskId)
        : -1;

      const nodeData = {
        name: task.title,
        note: task.notes || '',
        status: task.status || 'todo',
        level: task.status === 'done' ? 2 : 0,
        priority: task.priority || 'none',
        dueDate: task.dueDate || '',
        link: '',
        directSeconds: Math.max(0, Number(task.directSeconds) || 0),
        subtopics: (task.subtasks || []).map(st => ({
          name: st.title,
          note: st.notes || '',
          status: st.status || 'todo',
          level: st.status === 'done' ? 2 : 0,
          priority: st.priority || 'none',
          dueDate: st.dueDate || '',
          link: '',
          directSeconds: Math.max(0, Number(st.seconds) || 0),
          subtopics: []
        }))
      };

      const res = M.addNode(targetSubId, targetParentId, nodeData, { skipSave: true, source: 'pomo-migrate' });
      if (!res.ok) {
        showToast('Không thể chuyển: vượt quá giới hạn 4 cấp hoặc môn không tồn tại.');
        return;
      }

      if (wasFocusingTask) {
        if (focusedSubIdx >= 0 && res.node.subtopics && res.node.subtopics[focusedSubIdx]) {
          p.activeFocus = { source: 'mastery', subjectId: targetSubId, nodeId: res.node.subtopics[focusedSubIdx].id };
        } else {
          p.activeFocus = { source: 'mastery', subjectId: targetSubId, nodeId: res.node.id };
        }
      }

      p.tasks.splice(idx, 1);
      pomoRuntime.selectedTaskId = null;
      pomoRuntime.selectedSubtaskId = null;
      pomoRuntime.activeSource = targetSubId;

      if (targetParentId) {
        const pathInfo = M.getNodePath(targetParentId, targetSubId);
        if (pathInfo) {
          pathInfo.ancestors.forEach(a => pomoRuntime.expandedMasteryIds.add(a.id));
          pomoRuntime.expandedMasteryIds.add(targetParentId);
        }
      }
      pomoRuntime.selectedMasteryNodeId = res.node.id;

      saveState();
      closeModal();
      updatePomoTimerUI();
      renderPomoTasksPanel();
      showToast(`Đã chuyển "${task.title}" vào Chuyên đề (bảo toàn 100% giờ học)!`);
    });
  }

  function populateMoveParentOptions() {
    const M = window.StudyOSMastery;
    const p = ensurePomoState();
    const subSel = document.getElementById('pomo-move-subject');
    const parSel = document.getElementById('pomo-move-parent');
    if (!M || !subSel || !parSel) return;

    const task = p.tasks.find(t => t.id === movingQuickTaskId);
    const hasSubtasks = Boolean(task && Array.isArray(task.subtasks) && task.subtasks.length > 0);
    const maxParentDepth = hasSubtasks ? 2 : 3;

    const sub = M.getSubject(subSel.value);
    const opts = ['<option value="">(Cấp 1 — Trực tiếp trong môn học)</option>'];
    if (sub) {
      M.walkSubject(sub, (node, depth) => {
        if (depth <= maxParentDepth) {
          const indent = '\u00A0\u00A0'.repeat(depth - 1) + (depth > 1 ? '↳ ' : '');
          opts.push(`<option value="${escapeHtml(node.id)}">${indent}${escapeHtml(node.name)}</option>`);
        }
      });
    }
    parSel.innerHTML = opts.join('');
  }

  function openMoveToMasteryModal(taskId) {
    ensureMoveToMasteryModal();
    const M = window.StudyOSMastery;
    const p = ensurePomoState();
    const task = p.tasks.find(t => t.id === taskId);
    if (!task || !M) return;

    const subs = M.getSubjects();
    if (!subs.length) {
      showToast('Chưa có môn học nào trong Chuyên đề.');
      return;
    }

    movingQuickTaskId = taskId;
    const totalSec = getTaskTotalSeconds(task);
    const subCount = (task.subtasks || []).length;
    const summaryEl = document.getElementById('pomo-move-summary');
    if (summaryEl) {
      summaryEl.innerHTML = `
        <div style="font-weight:600;color:var(--text-main);margin-bottom:4px;">${escapeHtml(task.title)}</div>
        <div style="font-size:12px;color:var(--text-muted);">
          ⏱ ${formatDurationShort(totalSec)} · ${subCount} subtasks sẽ được giữ nguyên hoàn toàn.
        </div>`;
    }

    const subSel = document.getElementById('pomo-move-subject');
    subSel.innerHTML = subs.map(s => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)}</option>`).join('');
    populateMoveParentOptions();
    document.getElementById('modal-pomo-move-to-mastery').classList.remove('hidden');
  }

  // ================= RENDER POMODORO SHELL =================
  function renderPomoShell() {
    const view = document.getElementById('view-pomodoro');
    if (!view) return;
    ensurePomoState();
    ensureManageLabelsModal();
    ensureMoveToMasteryModal();

    view.innerHTML = `
      <div class="pomo-bg-layer" id="pomo-bg-layer"></div>
      <div class="pomo-bg-scrim" id="pomo-bg-scrim"></div>

      <div class="pomo-layout">
        <div class="pomo-topbar">
          <button type="button" class="pomo-menu-toggle" id="btn-pomo-toggle-sidebar" title="Hiện / Ẩn thanh menu chính">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
              <line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>
            </svg>
          </button>
          <span class="pomo-brand-label" id="pomo-brand-label">Pomodoro Timer</span>
        </div>

        <!-- LEFT FLOATING RAIL -->
        <div class="pomo-left-rail">
          <button type="button" class="pomo-rail-btn" id="btn-pomo-challenge" title="Today's challenge">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
              <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/>
              <path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/>
              <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/>
              <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>
            </svg>
            <span class="pomo-rail-sub hidden" id="pomo-rail-challenge-sub"></span>
          </button>

          <button type="button" class="pomo-rail-btn" id="btn-pomo-streak" title="Focus streak">
            <svg viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-linecap="round" stroke-linejoin="round">
              <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>
            </svg>
            <span class="pomo-rail-sub" id="pomo-rail-streak-num">0</span>
          </button>

          <div class="pomo-rail-divider"></div>

          <button type="button" class="pomo-rail-btn" id="btn-pomo-aesthetics" title="Aesthetics (Ảnh / Video nền)">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/>
              <circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/>
              <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>
            </svg>
          </button>

          <button type="button" class="pomo-rail-btn" id="btn-pomo-settings" title="Settings">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="3"/>
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
            </svg>
          </button>
        </div>

        <!-- CENTER TIMER STAGE -->
        <div class="pomo-stage">
          <div class="pomo-topright-tools" id="pomo-topright-tools">
            <button type="button" class="pomo-parallel-corner hidden" id="btn-pomo-parallel-corner" data-state="focus-wait" title="Đang giữ Focus song song — Nhấn để quay lại">
              <span class="pomo-corner-dot" aria-hidden="true"></span>
              <span class="pomo-parallel-corner-time" id="pomo-parallel-corner-time"></span>
            </button>
            <button type="button" class="pomo-tool-btn" id="btn-pomo-shortcuts" title="Phím tắt (?)">?</button>
            <button type="button" class="pomo-tool-btn" id="btn-pomo-fullscreen" title="Toàn màn hình (F)">⛶</button>
          </div>
          <div class="pomo-stage-top">
            <!-- 2-MODE SWITCHER -->
            <div class="pomo-appmode-switch">
              <button type="button" class="pomo-appmode-btn active" data-app-mode="normal">Học bình thường</button>
              <button type="button" class="pomo-appmode-btn" data-app-mode="exam">Thi thật</button>
            </div>

            <!-- NORMAL MODE TABS -->
            <div class="pomo-mode-tabs" id="pomo-normal-tabs">
              <button type="button" class="pomo-mode-btn active" data-pomo-mode="focus">
                <span>Focus</span>
                <span class="pomo-mode-count" id="pomo-focus-count">0</span>
              </button>
              <button type="button" class="pomo-mode-btn" data-pomo-mode="break">
                <span>Break</span>
                <span class="pomo-mode-count" id="pomo-break-count">0</span>
              </button>
              <button type="button" class="pomo-mode-btn" data-pomo-mode="flow">
                <span>Flow ∞</span>
              </button>
            </div>

            <!-- PRESET STRIP -->
            <div class="pomo-preset-strip" id="pomo-preset-strip"></div>

            <!-- EXAM MODE PRESETS -->
            <div class="pomo-mode-tabs hidden" id="pomo-exam-tabs">
              ${EXAM_PRESETS.map(pr => `
                <button type="button" class="pomo-mode-btn exam-preset ${pr.key === 'hsg' ? 'active' : ''}" data-exam-preset="${pr.key}">
                  <span>${pr.label}</span>
                </button>
              `).join('')}
            </div>

            <!-- EXAM META BAR -->
            <div class="pomo-exam-meta-bar hidden" id="pomo-exam-meta-bar">
              <div class="pomo-exam-link-pill hidden" id="pomo-exam-link-pill">
                <span class="pomo-exam-link-text" id="pomo-exam-link-text"></span>
                <a class="pomo-exam-open-link hidden" id="pomo-exam-open-link" target="_blank" rel="noopener noreferrer" title="Mở đề thi trong tab mới">📄 Mở đề (HSG) ↗</a>
                <button type="button" class="pomo-exam-link-clear" id="btn-pomo-clear-exam-ref" title="Gỡ liên kết bộ đề">✕</button>
              </div>
              <input type="text" id="pomo-exam-name" class="pomo-exam-name-input" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="Nhập tên đề đang làm (tùy chọn)..." />
              <div class="pomo-exam-custom-wrap hidden" id="pomo-exam-custom-wrap">
                <input type="number" id="pomo-exam-custom-mins" class="pomo-exam-custom-input" min="1" max="360" value="60" />
                <span>phút</span>
              </div>
              <div class="pomo-exam-alerts">
                <label class="check-inline">
                  <input type="checkbox" id="pomo-exam-alert15" checked />
                  <span>Nhắc 15p</span>
                </label>
                <label class="check-inline">
                  <input type="checkbox" id="pomo-exam-alert5" checked />
                  <span>Nhắc 5p</span>
                </label>
              </div>
            </div>
          </div>

          <div class="pomo-center-wrap">
            <div class="pomo-ring-box">
              <svg class="pomo-svg" viewBox="0 0 360 360">
                <circle class="pomo-ring-bg" cx="180" cy="180" r="162" />
                <circle class="pomo-ring-progress" id="pomo-ring-progress" cx="180" cy="180" r="162" />
              </svg>
              <div class="pomo-ring-inner">
                <div class="pomo-clock" id="pomo-clock-display">60:00</div>
                <div class="pomo-session-pill">
                  <span class="pomo-session-dot" id="pomo-session-dot"></span>
                  <span class="pomo-session-text" id="pomo-session-text">Focus session</span>
                  <button type="button" class="pomo-clear-focus hidden" id="btn-pomo-clear-focus" title="Bỏ chọn task">✕</button>
                </div>
              </div>
            </div>

            <div class="pomo-exam-prep-host hidden" id="pomo-exam-prep-host"></div>

            <div class="pomo-quick-actions">
              <button type="button" class="pomo-mini-action hidden" id="btn-pomo-plus5" title="Gia hạn thêm 5 phút">+5p</button>
              <button type="button" class="pomo-mini-action pomo-distract-btn hidden" id="btn-pomo-distract" title="Ghi nhận 1 lần phân tâm">⚡ Phân tâm (0)</button>
              <button type="button" class="pomo-mini-action hidden" id="btn-pomo-finish-early">✓ Lưu & Xong sớm</button>
              <button type="button" class="pomo-mini-action submit-exam-btn hidden" id="btn-pomo-exam-submit">✓ Nộp bài & Lưu điểm</button>
              <button type="button" class="pomo-mini-action submit-exam-btn hidden" id="btn-pomo-pending-exam-submit" title="Mở bảng nhập điểm cho đề thi vừa hết giờ">✓ Lưu điểm đề vừa thi</button>
            </div>

            <div class="pomo-post-session-host hidden" id="pomo-post-session-host"></div>

            <p class="pomo-quote" id="pomo-quote-text" title="Nhấn để đổi câu trích dẫn">${POMO_QUOTES[0]}</p>
          </div>

          <div class="pomo-dock">
            <button type="button" class="pomo-dock-btn" id="btn-pomo-music" title="Nhạc nền YouTube">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
                <path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>
              </svg>
              <span>Music</span>
            </button>

            <button type="button" class="pomo-dock-btn icon-only" id="btn-pomo-stop" title="Dừng phiên hiện tại">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
                <rect x="4" y="4" width="16" height="16" rx="3"/>
              </svg>
            </button>

            <button type="button" class="pomo-start-btn" id="btn-pomo-toggle">Start</button>

            <button type="button" class="pomo-dock-btn icon-only" id="btn-pomo-pip" title="Cửa sổ nổi / Mini-Timer">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="4" width="18" height="14" rx="2"/><rect x="12" y="10" width="7" height="6" rx="1"/>
              </svg>
            </button>

            <button type="button" class="pomo-dock-btn active" id="btn-pomo-toggle-tasks" title="Ẩn / Hiện bảng Tasks">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
                <path d="M10 6h10"/><path d="M10 12h10"/><path d="M10 18h10"/>
                <path d="M4 6l1 1 2-2"/><path d="M4 12l1 1 2-2"/><path d="M4 18l1 1 2-2"/>
              </svg>
              <span>Tasks</span>
            </button>
          </div>
        </div>

        <aside class="pomo-tasks-panel" id="pomo-tasks-panel"></aside>
      </div>

      <div class="pomo-now-playing" id="pomo-now-playing"><div class="pomo-now-track"><span id="pomo-now-text"></span></div></div>
      <div class="pomo-zen-reveal" id="pomo-zen-reveal">
        <button type="button" class="pomo-zen-arrow" id="btn-pomo-zen-reveal" title="Hiện lại menu">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 15 12 9 18 15"/></svg>
        </button>
      </div>
    `;

    bindPomoStageEvents();
    setupZenMode();
    setupImmersiveSidebarSync();
    if (hasTimerProgress()) updatePomoTimerUI();
    else if (!restorePomoSession()) resetPomoToMode('focus');
    renderPomoTasksPanel();
    applySavedWallpaper();
  }

  // ================= TASKS PANEL =================
  function nodeMatchesPomoSearch(node, q) {
    if (!q) return true;
    if ((node.name || '').toLowerCase().includes(q)) return true;
    if ((node.note || '').toLowerCase().includes(q)) return true;
    const subs = Array.isArray(node.subtopics) ? node.subtopics : [];
    return subs.some(c => nodeMatchesPomoSearch(c, q));
  }

  function renderPomoTasksPanel() {
    if (typeof document === 'undefined') return;
    const panel = document.getElementById('pomo-tasks-panel');
    if (!panel) return;
    panel.classList.toggle('collapsed', !pomoRuntime.panelOpen);

    const p = ensurePomoState();
    const subjects = getMasterySubjects();
    const activeSrc = resolveActiveSource();
    const isQuick = activeSrc === 'quick';
    const curSub = isQuick ? null : subjects.find(s => s.id === activeSrc) || null;
    const M = window.StudyOSMastery;

    let totalCount = 0;
    let doneCount = 0;
    if (curSub && M) {
      const sm = M.getSubjectMetrics(curSub);
      doneCount = sm.doneLeafCount;
      totalCount = sm.activeLeafCount;
    } else {
      p.tasks.forEach(t => {
        totalCount++;
        if (t.status === 'done') doneCount++;
        (t.subtasks || []).forEach(st => {
          totalCount++;
          if (st.status === 'done') doneCount++;
        });
      });
    }
    const pct = totalCount ? Math.round((doneCount / totalCount) * 100) : 0;
    const progressColor = curSub && curSub.color ? curSub.color : 'var(--accent)';
    const openQuickCount = p.tasks.filter(t => t.status !== 'done' && t.status !== 'canceled').length;

    const sourceTabsHtml = `
      <div class="pt-source-tabs" id="pt-source-tabs">
        ${subjects.map(s => `
          <button type="button" class="pt-source-pill ${activeSrc === s.id ? 'active' : ''}" data-pt-source="${escapeHtml(s.id)}">
            <span class="pt-source-dot" style="background:${s.color || '#9f85f7'};"></span>
            <span>${escapeHtml(s.name)}</span>
          </button>`).join('')}
        <button type="button" class="pt-source-pill pt-source-quick ${isQuick ? 'active' : ''}" data-pt-source="quick">
          <span>⚡ Việc nhanh</span>
          ${openQuickCount > 0 ? `<span class="pt-source-cnt">${openQuickCount}</span>` : ''}
        </button>
      </div>
    `;

    const headerHtml = `
      <div class="pt-header">
        <h2>Tasks</h2>
        <div class="pt-header-actions">
          <button type="button" class="btn-icon ${pomoRuntime.showSearch ? 'active' : ''}" id="pt-btn-search" title="Tìm kiếm">🔍</button>
          ${isQuick ? '<button type="button" class="btn-icon" id="pt-btn-labels" title="Quản lý nhãn">🏷</button>' : ''}
          <button type="button" class="btn-icon" id="pt-btn-close" title="Thu gọn bảng">✕</button>
        </div>
      </div>
      ${sourceTabsHtml}
      <div class="pt-progress-wrap">
        <div class="pt-progress-track"><div class="pt-progress-fill" style="width:${pct}%;background:${progressColor};"></div></div>
        <span class="pt-progress-text">${doneCount}/${totalCount}</span>
      </div>
      ${pomoRuntime.showSearch ? `
        <div class="pt-search-bar">
          <input type="text" id="pt-search-input" value="${escapeHtml(pomoRuntime.searchQuery)}" placeholder="${curSub ? 'Tìm chuyên đề, bài học...' : 'Tìm việc nhanh...'}" style="flex:1;" />
          ${isQuick ? `
            <select id="pt-filter-label" style="width:105px;">
              <option value="all">Tất cả nhãn</option>
              ${p.labels.map(l => `<option value="${l.id}" ${pomoRuntime.filterLabel === l.id ? 'selected' : ''}>${escapeHtml(l.name)}</option>`).join('')}
            </select>` : ''}
        </div>` : ''}
    `;

    const bodyHtml = buildPomoPanelBodyHtml(p, curSub);
    panel.innerHTML = `${headerHtml}<div class="pt-body" id="pt-body">${bodyHtml}</div>`;
    bindPomoPanelEvents();
  }

  function buildPomoPanelBodyHtml(p, curSub) {
    if (!curSub) {
      return pomoRuntime.selectedTaskId ? buildDetailViewHtml(p) : buildListViewHtml(p);
    }
    return pomoRuntime.selectedMasteryNodeId
      ? buildMasteryDetailViewHtml(curSub, p)
      : buildMasteryTreeViewHtml(curSub, p);
  }

  function renderPomoPanelBodyOnly() {
    const bodyEl = document.getElementById('pt-body');
    if (!bodyEl) { renderPomoTasksPanel(); return; }
    const p = ensurePomoState();
    const subjects = getMasterySubjects();
    const activeSrc = resolveActiveSource();
    const curSub = activeSrc === 'quick' ? null : subjects.find(s => s.id === activeSrc) || null;
    bodyEl.innerHTML = buildPomoPanelBodyHtml(p, curSub);
    bindPomoPanelBodyEvents(p, curSub);
  }

  function buildPomoExamScoreChipHtml(node, M) {
    const linked = M ? M.getLinkedExam(node) : null;
    if (!linked) {
      return `<span class="pt-exam-score-chip is-todo" title="Chưa làm">—</span>`;
    }
    if (linked.pending) {
      return `<span class="pt-exam-score-chip is-pending" title="Đang chờ chấm">⏳</span>`;
    }
    const lvl = M && typeof M.suggestLevelFromScore === 'function'
      ? M.suggestLevelFromScore(linked.totalScore, linked.maxScore, linked.subject)
      : 2;
    const scoreTxt = Number(linked.totalScore).toFixed(2).replace(/\.?0+$/, '');
    return `<span class="pt-exam-score-chip lvl-${lvl}" title="${scoreTxt}/${linked.maxScore} điểm">${scoreTxt}đ</span>`;
  }

  function renderPomoTreeBranch(node, depth, curSub, searchQ, p) {
    const M = window.StudyOSMastery;
    if (!M) return '';
    if (searchQ && !nodeMatchesPomoSearch(node, searchQ)) return '';

    const m = M.getNodeMetrics(node, depth);
    const subs = Array.isArray(node.subtopics) ? node.subtopics : [];
    const isExam = node.nodeKind === 'exam';
    const isExamSet = node.nodeKind === 'exam_set';
    const hasChildren = !isExam && subs.length > 0;
    const isExpanded = searchQ ? hasChildren : pomoRuntime.expandedMasteryIds.has(node.id);
    const isClosed = m.derivedStatus === 'done' || m.derivedStatus === 'canceled';
    const isFocusing = p.activeFocus?.source === 'mastery' && p.activeFocus?.nodeId === node.id;
    const lvlIdx = m.derivedLevel || 0;
    const shortLvl = MASTERY_LEVEL_SHORT[lvlIdx] || 'Chưa ôn';
    const canAddChild = !isExam && depth < M.MAX_DEPTH;
    const nextDepthLabel = isExamSet ? 'đề thi' : (M.DEPTH_LABELS[depth] || 'mục con').toLowerCase();

    const toggleHtml = (!isExam && (hasChildren || canAddChild))
      ? `<button type="button" class="pt-tree-toggle ${hasChildren ? 'has-children' : 'no-children'}" data-pm-toggle="${escapeHtml(node.id)}" title="${isExpanded ? 'Thu gọn' : 'Mở rộng'}">${isExpanded ? '▾' : '▸'}</button>`
      : `<span class="pt-tree-toggle-spacer"></span>`;

    const kindIcoHtml = isExam
      ? `<span class="pt-node-kind-ico" aria-hidden="true">📝</span>`
      : (isExamSet ? `<span class="pt-node-kind-ico" aria-hidden="true">🗂</span>` : '');

    let subMetaHtml = '';
    if (isExam) {
      subMetaHtml = `
        <div class="pt-task-submeta">
          ${buildPomoExamScoreChipHtml(node, M)}
          ${node.dueDate ? `<span class="pt-sub-pill">📅 ${escapeHtml(node.dueDate.slice(5))}</span>` : ''}
        </div>
      `;
    } else if (isExamSet) {
      subMetaHtml = `
        <div class="pt-task-submeta">
          <span class="pt-sub-pill pt-exam-set-pill">${m.examDoneCount}/${m.examCount} đề</span>
          ${m.topicLeafCount > 0 ? `<span class="pt-sub-pill">${m.doneLeafCount}/${m.activeLeafCount}</span>` : ''}
          ${m.examAvgScore !== null ? `<span class="pt-sub-pill">TB ${m.examAvgScore}đ</span>` : ''}
          ${node.dueDate ? `<span class="pt-sub-pill">📅 ${escapeHtml(node.dueDate.slice(5))}</span>` : ''}
        </div>
      `;
    } else {
      subMetaHtml = `
        <div class="pt-task-submeta">
          <span class="pt-mlvl-tag lvl-${lvlIdx}">${shortLvl}</span>
          ${hasChildren ? `<span class="pt-sub-pill">${m.doneLeafCount}/${m.activeLeafCount}</span>` : ''}
          ${node.dueDate ? `<span class="pt-sub-pill">📅 ${escapeHtml(node.dueDate.slice(5))}</span>` : ''}
        </div>
      `;
    }

    const rowActionsHtml = isExam
      ? `
        <button type="button" class="pt-exam-timer-btn" data-pm-exam-timer="${escapeHtml(node.id)}" title="Bấm giờ Thi thật đề này">⏱</button>
        <button type="button" class="pt-quick-focus-btn ${isFocusing ? 'active' : ''}" data-pm-focus="${escapeHtml(node.id)}" title="Focus chữa đề">▶</button>
      `
      : `<button type="button" class="pt-quick-focus-btn ${isFocusing ? 'active' : ''}" data-pm-focus="${escapeHtml(node.id)}" title="Focus mục này ngay">▶</button>`;

    const rowHtml = `
      <div class="pt-task-row pt-tree-row depth-${depth} ${isClosed ? 'is-closed' : ''} ${isFocusing ? 'is-focusing' : ''} ${isExam ? 'is-exam-row' : ''}" data-pm-open="${escapeHtml(node.id)}">
        ${toggleHtml}
        <span class="status-dot ${m.derivedStatus}" data-pm-status="${escapeHtml(node.id)}" title="Đổi trạng thái (${STATUS_LABELS[m.derivedStatus] || m.derivedStatus})">${STATUS_SYMBOL[m.derivedStatus] || ''}</span>
        <div class="pt-task-main">
          <div class="pt-task-name">${kindIcoHtml}${escapeHtml(node.name)}</div>
          ${subMetaHtml}
        </div>
        ${m.totalSeconds > 0 ? `<span class="pt-task-time">${formatDurationShort(m.totalSeconds)}</span>` : ''}
        ${rowActionsHtml}
      </div>
    `;

    let childrenHtml = '';
    if (isExpanded && !isExam) {
      childrenHtml = subs.map(c => renderPomoTreeBranch(c, depth + 1, curSub, searchQ, p)).join('');
      if (canAddChild && !searchQ) {
        if (pomoRuntime.inlineAddParentId === node.id) {
          childrenHtml += `
            <form class="pt-inline-add-form depth-${depth + 1}" id="pt-m-inline-form" data-parent-id="${escapeHtml(node.id)}">
              <input type="text" id="pt-m-inline-input" placeholder="+ Thêm ${escapeHtml(nextDepthLabel)}..." required />
              <button type="submit" class="btn-primary btn-sm">Thêm</button>
              <button type="button" class="btn-icon" id="pt-m-inline-cancel" title="Hủy" style="width:26px;height:26px;">✕</button>
            </form>`;
        } else {
          childrenHtml += `
            <button type="button" class="pt-inline-add-row depth-${depth + 1}" data-pm-inline-add="${escapeHtml(node.id)}">
              + Thêm ${escapeHtml(nextDepthLabel)}
            </button>`;
        }
      }
    }

    return rowHtml + childrenHtml;
  }

  function buildMasteryTreeViewHtml(curSub, p) {
    const M = window.StudyOSMastery;
    if (!M || !curSub) return '';
    const q = pomoRuntime.searchQuery.trim().toLowerCase();
    const d = pomoRuntime.masteryComposerDraft;
    const prObj = POMO_PRIORITIES.find(x => x.key === d.priority) || POMO_PRIORITIES[0];
    const lvlObj = M.MASTERY_LEVELS[d.level || 0] || M.MASTERY_LEVELS[0];

    const composerHtml = pomoRuntime.masteryComposerOpen ? `
      <div class="pt-composer">
        <div class="pt-composer-top">
          <input type="text" id="pt-m-new-title" class="pt-composer-title" value="${escapeHtml(d.title || '')}" placeholder="Tên chuyên đề / sách mới..." />
          <button type="button" class="btn-icon" id="pt-m-cancel-composer" style="width:24px;height:24px;font-size:12px;">✕</button>
        </div>
        <div class="pt-props-grid">
          <button type="button" class="pt-prop-btn" id="pt-m-comp-level">
            <span class="pt-label-dot" style="background:${MASTERY_LEVEL_COLORS[d.level || 0]};width:8px;height:8px;"></span>
            <span>${escapeHtml(lvlObj.label)}</span>
          </button>
          <button type="button" class="pt-prop-btn" id="pt-m-comp-priority">
            <span style="color:${prObj.color};font-family:'JetBrains Mono',monospace;">${prObj.icon}</span>
            <span>${prObj.key === 'none' ? 'Priority' : prObj.label}</span>
          </button>
          <label class="pt-prop-btn" style="cursor:pointer;grid-column:1 / -1;">
            <span>📅</span>
            <input type="date" id="pt-m-comp-due" value="${d.dueDate || ''}" style="background:transparent;border:none;padding:0;font-size:11.5px;width:100%;" />
          </label>
        </div>
        <div class="pt-composer-footer">
          <button type="button" class="btn-primary btn-sm" id="pt-m-comp-submit">Thêm</button>
        </div>
      </div>` : `
      <button type="button" class="pt-add-trigger" id="pt-m-open-composer">
        <span>+</span><span>Thêm chuyên đề / sách...</span>
      </button>`;

    const allTopics = Array.isArray(curSub.topics) ? curSub.topics : [];
    const matched = allTopics.filter(t => nodeMatchesPomoSearch(t, q));

    if (!matched.length) {
      return `
        ${composerHtml}
        <div class="pt-empty-state">
          ${q ? 'Không tìm thấy mục nào khớp từ khóa.' : `Chưa có chuyên đề nào trong môn ${escapeHtml(curSub.name)}.`}
        </div>`;
    }

    if (q) {
      return `${composerHtml}${matched.map(t => renderPomoTreeBranch(t, 1, curSub, q, p)).join('')}`;
    }

    const openTopics = [];
    const closedTopics = [];
    matched.forEach(t => {
      const m = M.getNodeMetrics(t, 1);
      if (m.derivedStatus === 'done' || m.derivedStatus === 'canceled') closedTopics.push(t);
      else openTopics.push(t);
    });

    return `
      ${composerHtml}
      ${openTopics.map(t => renderPomoTreeBranch(t, 1, curSub, '', p)).join('')}
      ${closedTopics.length ? `
        <button type="button" class="pt-closed-toggle" id="pt-m-toggle-closed">
          ${pomoRuntime.showClosedMastery ? '▾' : '›'} Show closed (${closedTopics.length})
        </button>
        ${pomoRuntime.showClosedMastery ? closedTopics.map(t => renderPomoTreeBranch(t, 1, curSub, '', p)).join('') : ''}
      ` : ''}
    `;
  }

  function buildMasteryDetailViewHtml(curSub, p) {
    const M = window.StudyOSMastery;
    if (!M || !curSub) return '';
    const pathInfo = M.getNodePath(pomoRuntime.selectedMasteryNodeId, curSub.id);
    if (!pathInfo || pathInfo.subject.id !== curSub.id) {
      pomoRuntime.selectedMasteryNodeId = null;
      return buildMasteryTreeViewHtml(curSub, p);
    }

    const node = pathInfo.node;
    const depth = pathInfo.depth;
    const m = M.getNodeMetrics(node, depth);
    const hasChildren = m.hasChildren;
    const isExam = node.nodeKind === 'exam';
    const isExamSet = node.nodeKind === 'exam_set';
    const isFocusing = p.activeFocus?.source === 'mastery' && p.activeFocus?.nodeId === node.id;
    const prObj = POMO_PRIORITIES.find(x => x.key === (node.priority || 'none')) || POMO_PRIORITIES[0];
    const lvlObj = M.MASTERY_LEVELS[m.derivedLevel] || M.MASTERY_LEVELS[0];
    const parentAnc = pathInfo.ancestors.length ? pathInfo.ancestors[pathInfo.ancestors.length - 1] : null;

    const crumbHtml = `
      <div class="pt-breadcrumb">
        <button type="button" class="pt-crumb-btn" data-pm-crumb="">${escapeHtml(curSub.name)}</button>
        ${pathInfo.ancestors.map(a => `
          <span class="pt-crumb-sep">›</span>
          <button type="button" class="pt-crumb-btn" data-pm-crumb="${escapeHtml(a.id)}">${escapeHtml(a.name)}</button>
        `).join('')}
        <span class="pt-crumb-sep">›</span>
        <span class="pt-crumb-cur">${escapeHtml(node.name)}</span>
      </div>
    `;

    let examDetailBoxHtml = '';
    if (isExam) {
      const eCtx = typeof M.resolveExamContext === 'function' ? M.resolveExamContext(curSub.id, node.id) : null;
      const linkedExam = eCtx?.linkedExam || M.getLinkedExam(node);
      const duration = eCtx?.duration || 50;
      let statusLineHtml = '';
      let partsLineHtml = '';

      if (!linkedExam) {
        statusLineHtml = `<div class="pt-exam-detail-status is-todo">Chưa làm · Thời gian: ${duration} phút</div>`;
      } else if (linkedExam.pending) {
        const estText = (linkedExam.estimatedScore !== null && linkedExam.estimatedScore !== undefined)
          ? ` · Ước lượng ${Number(linkedExam.estimatedScore).toFixed(2)}đ`
          : '';
        statusLineHtml = `<div class="pt-exam-detail-status is-pending">⏳ Chờ chấm · ${formatDateVN(linkedExam.date)} · ${linkedExam.duration || duration}p${estText}</div>`;
      } else {
        const lvl = M.suggestLevelFromScore(linkedExam.totalScore, linkedExam.maxScore, linkedExam.subject);
        statusLineHtml = `<div class="pt-exam-detail-status lvl-${lvl}"><strong>${Number(linkedExam.totalScore).toFixed(2)} / ${linkedExam.maxScore}đ</strong> · ${formatDateVN(linkedExam.date)} · ${linkedExam.duration || duration}p</div>`;
        if (linkedExam.subject === 'hsg' && Array.isArray(linkedExam.scoring?.questions)) {
          partsLineHtml = `<div class="pt-exam-detail-parts">${linkedExam.scoring.questions.map(q => `<span class="pt-sub-pill">C${q.num}: ${q.score}/${q.max}</span>`).join('')}</div>`;
        } else if (linkedExam.scoring?.parts) {
          const ps = linkedExam.scoring.parts;
          partsLineHtml = `<div class="pt-exam-detail-parts"><span class="pt-sub-pill">PI: ${ps.p1?.score ?? 0}</span><span class="pt-sub-pill">PII: ${ps.p2?.score ?? 0}</span><span class="pt-sub-pill">PIII: ${ps.p3?.score ?? 0}</span></div>`;
        }
      }

      examDetailBoxHtml = `
        <div class="pt-exam-detail-card">
          <div class="pt-exam-detail-head">
            <span>📝 Kết quả &amp; Liên kết Luyện đề</span>
            ${eCtx?.setNode ? `<span class="pt-sub-pill">${escapeHtml(eCtx.setNode.name)}</span>` : ''}
          </div>
          ${statusLineHtml}
          ${partsLineHtml}
          <div class="pt-exam-detail-actions">
            <button type="button" class="pt-exam-action-btn is-timer" id="pt-m-btn-exam-timer">⏱ Thi thật</button>
            <button type="button" class="pt-exam-action-btn is-grade" id="pt-m-btn-exam-grade">${linkedExam && !linkedExam.pending ? '✎ Sửa điểm' : '✎ Nhập điểm'}</button>
            <button type="button" class="pt-exam-action-btn is-focus ${isFocusing ? 'active' : ''}" id="pt-m-btn-focus-this">${isFocusing ? '● Đang Focus' : '▶ Focus chữa đề'}</button>
          </div>
        </div>
      `;
    }

    const timeSummary = hasChildren
      ? `${formatDurationShort(m.totalSeconds)} tổng · ${formatDurationShort(m.directSeconds)} trực tiếp + ${formatDurationShort(m.childrenSeconds)} từ ${m.leafCount} mục con`
      : `${formatDurationShort(m.totalSeconds)} đã học cho mục này`;

    const normalizedLink = (node.link || '').trim() ? normalizeUrl(node.link.trim()) : '';
    const children = Array.isArray(node.subtopics) ? node.subtopics : [];
    const canAddChild = !isExam && depth < M.MAX_DEPTH;
    const nextDepthLabel = isExamSet ? 'Đề thi' : (M.DEPTH_LABELS[depth] || 'Mục con');

    const renderChildRow = (child) => {
      const cm = M.getNodeMetrics(child, depth + 1);
      const cClosed = cm.derivedStatus === 'done' || cm.derivedStatus === 'canceled';
      const cFocusing = p.activeFocus?.source === 'mastery' && p.activeFocus?.nodeId === child.id;
      const cLvl = cm.derivedLevel || 0;
      const cIsExam = child.nodeKind === 'exam';
      const cIsSet = child.nodeKind === 'exam_set';
      const cIco = cIsExam ? `<span class="pt-node-kind-ico">📝</span>` : (cIsSet ? `<span class="pt-node-kind-ico">🗂</span>` : '');
      const cSubMeta = cIsExam
        ? `<div class="pt-task-submeta">${buildPomoExamScoreChipHtml(child, M)}</div>`
        : (cIsSet
            ? `<div class="pt-task-submeta"><span class="pt-sub-pill pt-exam-set-pill">${cm.examDoneCount}/${cm.examCount} đề</span></div>`
            : `<div class="pt-task-submeta"><span class="pt-mlvl-tag lvl-${cLvl}">${MASTERY_LEVEL_SHORT[cLvl] || 'Chưa ôn'}</span>${cm.hasChildren ? `<span class="pt-sub-pill">${cm.doneLeafCount}/${cm.activeLeafCount}</span>` : ''}</div>`);
      return `
        <div class="pt-task-row pt-tree-row ${cClosed ? 'is-closed' : ''} ${cFocusing ? 'is-focusing' : ''} ${cIsExam ? 'is-exam-row' : ''}" data-pm-open="${escapeHtml(child.id)}">
          <span class="status-dot ${cm.derivedStatus}" data-pm-status="${escapeHtml(child.id)}" title="Đổi trạng thái">${STATUS_SYMBOL[cm.derivedStatus] || ''}</span>
          <div class="pt-task-main">
            <div class="pt-task-name">${cIco}${escapeHtml(child.name)}</div>
            ${cSubMeta}
          </div>
          ${cm.totalSeconds > 0 ? `<span class="pt-task-time">${formatDurationShort(cm.totalSeconds)}</span>` : ''}
          ${cIsExam ? `<button type="button" class="pt-exam-timer-btn" data-pm-exam-timer="${escapeHtml(child.id)}" title="Bấm giờ Thi thật đề này">⏱</button>` : ''}
          <button type="button" class="pt-quick-focus-btn ${cFocusing ? 'active' : ''}" data-pm-focus="${escapeHtml(child.id)}" title="${cIsExam ? 'Focus chữa đề' : 'Focus mục này ngay'}">▶</button>
        </div>`;
    };

    return `
      <div class="pt-detail-nav pt-detail-nav-crumb">
        <button type="button" class="pt-back-btn pt-back-icon-btn" id="pt-m-detail-back" data-parent-id="${parentAnc ? escapeHtml(parentAnc.id) : ''}" title="Quay lại 1 cấp">‹</button>
        ${crumbHtml}
        <button type="button" class="btn-icon danger-icon" id="pt-m-detail-delete" title="Xóa mục này">🗑</button>
      </div>

      ${examDetailBoxHtml}

      <div class="pt-detail-card">
        <input type="text" class="pt-detail-title-input" id="pt-m-detail-title" value="${escapeHtml(node.name)}" />
        ${isExam ? '' : `
          <button type="button" class="pt-focus-btn ${isFocusing ? 'active' : ''}" id="pt-m-btn-focus-this">
            ${isFocusing ? '● Đang Focus mục này' : '▶ Focus mục này'}
          </button>
        `}
        <div class="pt-time-breakdown">${timeSummary}</div>

        <div class="pt-props-grid">
          <button type="button" class="pt-prop-btn" id="pt-m-det-status">
            <span class="status-dot ${m.derivedStatus}">${STATUS_SYMBOL[m.derivedStatus] || ''}</span>
            <span>${STATUS_LABELS[m.derivedStatus] || m.derivedStatus}</span>
          </button>
          <button type="button" class="pt-prop-btn" id="pt-m-det-level" title="${hasChildren ? 'Áp dụng mức độ cho toàn bộ mục con' : 'Đổi mức độ hiểu bài'}">
            <span class="pt-label-dot" style="background:${MASTERY_LEVEL_COLORS[m.derivedLevel]};width:8px;height:8px;"></span>
            <span>${escapeHtml(lvlObj.label)}</span>
          </button>
          <button type="button" class="pt-prop-btn" id="pt-m-det-priority">
            <span style="color:${prObj.color};font-family:'JetBrains Mono',monospace;">${prObj.icon}</span>
            <span>${prObj.key === 'none' ? 'Priority' : prObj.label}</span>
          </button>
          <label class="pt-prop-btn" style="cursor:pointer;">
            <span>📅</span>
            <input type="date" id="pt-m-det-due" value="${node.dueDate || ''}" style="background:transparent;border:none;padding:0;font-size:11.5px;width:100%;" />
          </label>
        </div>

        <div class="pt-link-row">
          <input type="url" id="pt-m-detail-link" class="pt-link-input" value="${escapeHtml(node.link || '')}" placeholder="🔗 Link bài giảng / tài liệu..." />
          <a class="pt-link-open-btn ${normalizedLink ? '' : 'hidden'}" id="pt-m-detail-link-open" href="${escapeHtml(normalizedLink || '#')}" target="_blank" rel="noopener noreferrer" title="Mở liên kết">↗</a>
        </div>
      </div>

      <textarea class="pt-notes-box" id="pt-m-detail-notes" placeholder="+ Ghi chú bài học / lỗi cần tránh...">${escapeHtml(node.note || '')}</textarea>

      ${canAddChild ? `
        <div class="pt-section-divider">${escapeHtml(nextDepthLabel.toUpperCase())} (${children.length})</div>
        ${children.map(c => renderChildRow(c)).join('')}
        <form class="pt-add-sub-form" id="pt-m-add-child-form">
          <input type="text" id="pt-m-new-child-title" placeholder="+ Thêm ${escapeHtml(nextDepthLabel.toLowerCase())}..." required />
          <button type="submit" class="btn-ghost btn-sm">Thêm</button>
        </form>
      ` : ''}
    `;
  }

  function renderLabelBadges(labelIds = [], allLabels = []) {
    return labelIds.map(id => {
      const l = allLabels.find(x => x.id === id);
      if (!l) return '';
      return `<span class="pt-label-pill"><span class="pt-label-dot" style="background:${l.color};"></span>${escapeHtml(l.name)}</span>`;
    }).join('');
  }

  function buildListViewHtml(p) {
    const q = pomoRuntime.searchQuery.trim().toLowerCase();
    const fl = pomoRuntime.filterLabel;

    let list = p.tasks.filter(t => {
      const matchQ = !q || t.title.toLowerCase().includes(q) || (t.subtasks || []).some(s => s.title.toLowerCase().includes(q));
      const matchL = fl === 'all' || (t.labels || []).includes(fl);
      return matchQ && matchL;
    });

    const openTasks = list.filter(t => t.status !== 'done' && t.status !== 'canceled');
    const closedTasks = list.filter(t => t.status === 'done' || t.status === 'canceled');

    const d = pomoRuntime.composerDraft;
    const prObj = POMO_PRIORITIES.find(x => x.key === d.priority) || POMO_PRIORITIES[0];

    const composerHtml = pomoRuntime.composerOpen ? `
      <div class="pt-composer">
        <div class="pt-composer-top">
          <input type="text" id="pt-new-title" class="pt-composer-title" value="${escapeHtml(d.title || '')}" placeholder="New task..." />
          <button type="button" class="btn-icon" id="pt-cancel-composer" style="width:24px;height:24px;font-size:12px;">✕</button>
        </div>
        <div class="pt-props-grid">
          <button type="button" class="pt-prop-btn" id="pt-comp-status">
            <span class="status-dot ${d.status}">${STATUS_SYMBOL[d.status] || ''}</span>
            <span>${STATUS_LABELS[d.status]}</span>
          </button>
          <button type="button" class="pt-prop-btn" id="pt-comp-priority">
            <span style="color:${prObj.color};font-family:'JetBrains Mono',monospace;">${prObj.icon}</span>
            <span>${prObj.key === 'none' ? 'Priority' : prObj.label}</span>
          </button>
          <label class="pt-prop-btn" style="cursor:pointer;">
            <span>📅</span>
            <input type="date" id="pt-comp-due" value="${d.dueDate || ''}" style="background:transparent;border:none;padding:0;font-size:11.5px;width:100%;" />
          </label>
          <button type="button" class="pt-prop-btn" id="pt-comp-labels">
            <span>🏷</span>
            <span>${d.labels.length ? `${d.labels.length} labels` : 'Labels'}</span>
          </button>
        </div>
        ${d.labels.length ? `<div style="display:flex;flex-wrap:wrap;gap:4px;">${renderLabelBadges(d.labels, p.labels)}</div>` : ''}
        <div class="pt-composer-footer">
          <label class="check-inline" style="font-size:12px;color:var(--text-muted);">
            <input type="checkbox" id="pt-comp-addmore" ${d.addMore ? 'checked' : ''} />
            <span>Add more</span>
          </label>
          <button type="button" class="btn-primary btn-sm" id="pt-comp-submit">Add</button>
        </div>
      </div>` : `
      <button type="button" class="pt-add-trigger" id="pt-open-composer">
        <span>+</span><span>Add task</span>
      </button>`;

    const renderRow = (t, isClosed = false) => {
      const totalSec = getTaskTotalSeconds(t);
      const subCount = (t.subtasks || []).length;
      const isFocusing = p.activeFocus?.source !== 'mastery' && p.activeFocus?.taskId === t.id && !p.activeFocus?.subtaskId;
      return `
        <div class="pt-task-row ${isClosed ? 'is-closed' : ''} ${isFocusing ? 'is-focusing' : ''}" data-open-task="${t.id}">
          <span class="status-dot ${t.status}" data-row-status="${t.id}" title="Đổi trạng thái">${STATUS_SYMBOL[t.status] || ''}</span>
          <div class="pt-task-main">
            <div class="pt-task-name">${escapeHtml(t.title)}</div>
            <div class="pt-task-submeta">
              ${subCount ? `<span class="pt-sub-pill">${subCount} ${subCount === 1 ? 'subtask' : 'subtasks'}</span>` : ''}
              ${renderLabelBadges(t.labels || [], p.labels)}
            </div>
          </div>
          ${totalSec > 0 ? `<span class="pt-task-time">${formatDurationShort(totalSec)}</span>` : ''}
          <span class="pt-task-chevron">›</span>
        </div>`;
    };

    return `
      ${composerHtml}
      ${openTasks.map(t => renderRow(t, false)).join('')}
      ${closedTasks.length ? `
        <button type="button" class="pt-closed-toggle" id="pt-toggle-closed">
          ${pomoRuntime.showClosedTasks ? '▾' : '›'} Show closed (${closedTasks.length})
        </button>
        ${pomoRuntime.showClosedTasks ? closedTasks.map(t => renderRow(t, true)).join('') : ''}
      ` : ''}
    `;
  }

  function buildDetailViewHtml(p) {
    const task = p.tasks.find(x => x.id === pomoRuntime.selectedTaskId);
    if (!task) { pomoRuntime.selectedTaskId = null; return buildListViewHtml(p); }

    const isSub = Boolean(pomoRuntime.selectedSubtaskId);
    const sub = isSub ? (task.subtasks || []).find(s => s.id === pomoRuntime.selectedSubtaskId) : null;
    if (isSub && !sub) { pomoRuntime.selectedSubtaskId = null; return buildDetailViewHtml(p); }

    const item = isSub ? sub : task;
    const isFocusing = p.activeFocus?.source !== 'mastery' && (isSub
      ? (p.activeFocus?.taskId === task.id && p.activeFocus?.subtaskId === sub.id)
      : (p.activeFocus?.taskId === task.id && !p.activeFocus?.subtaskId));

    const prObj = POMO_PRIORITIES.find(x => x.key === (item.priority || 'none')) || POMO_PRIORITIES[0];

    let timeSummary = '';
    if (isSub) {
      timeSummary = `${formatDurationShort(sub.seconds || 0)} đã học cho mục này`;
    } else {
      const subSum = (task.subtasks || []).reduce((a, s) => a + (s.seconds || 0), 0);
      const total = (task.directSeconds || 0) + subSum;
      timeSummary = `${formatDurationShort(total)} total · ${formatDurationShort(task.directSeconds || 0)} here + ${formatDurationShort(subSum)} across ${(task.subtasks || []).length} subtasks`;
    }

    const openSubs = !isSub ? (task.subtasks || []).filter(s => s.status !== 'done' && s.status !== 'canceled') : [];
    const closedSubs = !isSub ? (task.subtasks || []).filter(s => s.status === 'done' || s.status === 'canceled') : [];

    const renderSubRow = (st, isClosed = false) => {
      const subFocusing = p.activeFocus?.source !== 'mastery' && p.activeFocus?.taskId === task.id && p.activeFocus?.subtaskId === st.id;
      return `
        <div class="pt-task-row ${isClosed ? 'is-closed' : ''} ${subFocusing ? 'is-focusing' : ''}" data-open-sub="${st.id}">
          <span class="status-dot ${st.status}" data-sub-status="${st.id}" title="Đổi trạng thái">${STATUS_SYMBOL[st.status] || ''}</span>
          <div class="pt-task-main">
            <div class="pt-task-name">${escapeHtml(st.title)}</div>
          </div>
          ${(st.seconds || 0) > 0 ? `<span class="pt-task-time">${formatDurationShort(st.seconds)}</span>` : ''}
          <span class="pt-task-chevron">›</span>
        </div>`;
    };

    return `
      <div class="pt-detail-nav">
        <button type="button" class="pt-back-btn" id="pt-detail-back">
          ‹ Back <span style="color:var(--text-dim);font-weight:400;">${isSub ? escapeHtml(task.title) : 'Việc nhanh'}</span>
        </button>
        <button type="button" class="btn-icon danger-icon" id="pt-detail-delete" title="Xóa">🗑</button>
      </div>

      <div class="pt-detail-card">
        <input type="text" class="pt-detail-title-input" id="pt-detail-title" value="${escapeHtml(item.title)}" />
        <div class="pt-detail-action-row">
          <button type="button" class="pt-focus-btn ${isFocusing ? 'active' : ''}" id="pt-btn-focus-this">
            ${isFocusing ? '● Đang Focus mục này' : 'Focus'}
          </button>
          ${!isSub ? `<button type="button" class="pt-move-mastery-btn" id="pt-btn-move-to-mastery" title="Chuyển task này (cùng toàn bộ giờ học & subtasks) sang cây Chuyên đề">↗ Chuyển vào Chuyên đề</button>` : ''}
        </div>
        <div class="pt-time-breakdown">${timeSummary}</div>

        <div class="pt-props-grid">
          <button type="button" class="pt-prop-btn" id="pt-det-status">
            <span class="status-dot ${item.status}">${STATUS_SYMBOL[item.status] || ''}</span>
            <span>${STATUS_LABELS[item.status]}</span>
          </button>
          <button type="button" class="pt-prop-btn" id="pt-det-priority">
            <span style="color:${prObj.color};font-family:'JetBrains Mono',monospace;">${prObj.icon}</span>
            <span>${prObj.key === 'none' ? 'Priority' : prObj.label}</span>
          </button>
          <label class="pt-prop-btn" style="cursor:pointer;">
            <span>📅</span>
            <input type="date" id="pt-det-due" value="${item.dueDate || ''}" style="background:transparent;border:none;padding:0;font-size:11.5px;width:100%;" />
          </label>
          <button type="button" class="pt-prop-btn" id="pt-det-labels">
            <span>🏷</span>
            <span>${(item.labels || []).length ? `${item.labels.length} labels` : 'Labels'}</span>
          </button>
        </div>
        ${(item.labels || []).length ? `<div style="display:flex;flex-wrap:wrap;gap:4px;">${renderLabelBadges(item.labels, p.labels)}</div>` : ''}
      </div>

      <textarea class="pt-notes-box" id="pt-detail-notes" placeholder="+ Add notes">${escapeHtml(item.notes || '')}</textarea>

      ${!isSub ? `
        <div class="pt-section-divider">SUBTASKS</div>
        ${openSubs.map(st => renderSubRow(st, false)).join('')}
        ${closedSubs.length ? `
          <button type="button" class="pt-closed-toggle" id="pt-toggle-closed-subs">
            ${pomoRuntime.showClosedSubs ? '▾' : '›'} Show closed (${closedSubs.length})
          </button>
          ${pomoRuntime.showClosedSubs ? closedSubs.map(st => renderSubRow(st, true)).join('') : ''}
        ` : ''}
        <form class="pt-add-sub-form" id="pt-add-sub-form">
          <input type="text" id="pt-new-sub-title" placeholder="+ Add a subtask..." required />
          <button type="submit" class="btn-ghost btn-sm">Add</button>
        </form>
      ` : ''}
    `;
  }

  // ================= ZEN MODE (tự ẩn UI khi đang chạy timer) =================
  const ZEN_IDLE_MS = 5000;
  let zenTimerId = null;
  function setupZenMode() {
    const view = document.getElementById('view-pomodoro');
    if (!view) return;
    if (zenTimerId) clearInterval(zenTimerId);
    let lastActive = Date.now();
    let wasRunning = false;
    const updateScale = () => {
      const ring = view.querySelector('.pomo-ring-box');
      const wrap = view.querySelector('.pomo-center-wrap');
      if (!ring || !wrap) return;
      const baseH = wrap.offsetHeight || 440;
      const byH = (view.clientHeight - 110) / baseH;
      const byW = (view.clientWidth - 40) / (ring.offsetWidth || 360);
      const sc = Math.max(1, Math.min(1.3, byH, byW));
      view.style.setProperty('--zen-scale', sc.toFixed(3));
    };
    updateScale();
    window.addEventListener('resize', updateScale);
    const setZen = (on) => {
      if (on) updateScale();
      view.classList.toggle('pomo-zen', on);
      if (on) closeAllPopovers();
      if (on && root?.StudyMusic) root.StudyMusic.closePanel();
      emitFocusEvent('pomo:zen', { on });
    };
    const poke = () => { if (!view.classList.contains('pomo-zen')) lastActive = Date.now(); };
    view.__setZenMode = setZen;
    view.__pokeZen = poke;
    ['mousemove', 'mousedown', 'keydown', 'touchstart', 'wheel', 'input'].forEach(ev =>
      view.addEventListener(ev, poke, { passive: true }));
    // Popover/panel nhạc nằm ngoài view -> cũng tính là hoạt động
    document.addEventListener('mousemove', (e) => {
      if (e.target.closest && e.target.closest('.music-panel')) poke();
    }, { passive: true });
    document.getElementById('btn-pomo-zen-reveal').addEventListener('click', (e) => {
      e.stopPropagation();
      lastActive = Date.now();
      setZen(false);
    });
    zenTimerId = setInterval(() => {
      const active = view.classList.contains('active');
      const running = active && pomoRuntime.running;
      if (!running) {
        if (view.classList.contains('pomo-zen')) setZen(false);
        wasRunning = false;
        return;
      }
      if (!wasRunning) { wasRunning = true; lastActive = Date.now(); }
      if (!view.classList.contains('pomo-zen') && Date.now() - lastActive >= ZEN_IDLE_MS) setZen(true);
    }, 500);
  }

  // ================= EVENT BINDINGS =================
  function bindPomoStageEvents() {
    document.getElementById('btn-pomo-toggle-sidebar').addEventListener('click', () => {
      document.querySelector('.app-shell')?.classList.toggle('pomo-immersive');
    });

    // Switch Học bình thường <-> Thi thật
    document.querySelectorAll('.pomo-appmode-btn').forEach(btn => {
      btn.addEventListener('click', () => switchAppMode(btn.dataset.appMode));
    });

    // Left rail
    document.getElementById('btn-pomo-challenge').addEventListener('click', (e) => {
      e.stopPropagation();
      openChallengeUI(e.currentTarget);
    });
    document.getElementById('btn-pomo-streak').addEventListener('click', (e) => {
      e.stopPropagation();
      openStreakDrawer();
    });
    document.getElementById('btn-pomo-aesthetics').addEventListener('click', (e) => {
      e.stopPropagation();
      openAestheticsDrawer();
    });
    document.getElementById('btn-pomo-settings').addEventListener('click', (e) => {
      e.stopPropagation();
      openSettingsDrawer();
    });

    document.getElementById('btn-pomo-music')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (root?.StudyMusic) root.StudyMusic.toggle(e.currentTarget);
      else safeShowToast('Trình phát nhạc chưa sẵn sàng.');
    });

    document.getElementById('btn-pomo-pip')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (root?.StudyOSFocusExtras?.handlePiPButtonClick) {
        root.StudyOSFocusExtras.handlePiPButtonClick();
      } else {
        safeShowToast('Cửa sổ nổi chưa sẵn sàng.');
      }
    });

    document.getElementById('btn-pomo-shortcuts')?.addEventListener('click', (e) => {
      e.stopPropagation();
      root?.StudyOSFocusExtras?.toggleShortcutsPopup?.();
    });

    document.getElementById('btn-pomo-fullscreen')?.addEventListener('click', (e) => {
      e.stopPropagation();
      root?.StudyOSFocusExtras?.toggleFullscreen?.();
    });

    // Normal mode Focus / Break / Flow ∞ tabs
    document.querySelectorAll('#pomo-normal-tabs .pomo-mode-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const targetMode = btn.dataset.pomoMode;
        if (targetMode === pomoRuntime.mode) return;
        const modeLabel = targetMode === 'flow' ? 'Flow ∞' : (targetMode === 'focus' ? 'Focus' : 'Break');
        if (hasTimerProgress()) {
          const ok = await askConfirm({
            title: `Chuyển sang ${modeLabel}?`,
            message: 'Phiên hiện tại sẽ dừng lại (giờ đã học sẽ được lưu). Tiếp tục?',
            confirmText: 'Chuyển chế độ'
          });
          if (!ok) return;
        }
        resetPomoToMode(targetMode);
        renderPomoTasksPanel();
      });
    });

    // Exam mode presets
    document.querySelectorAll('#pomo-exam-tabs .pomo-mode-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const presetKey = btn.dataset.examPreset;
        if (presetKey === pomoRuntime.examSubject) return;
        if (hasTimerProgress()) {
          const ok = await askConfirm({
            title: 'Đổi môn thi?',
            message: 'Phiên thi hiện tại đang chạy dở. Đổi môn sẽ lưu thời gian đã làm và đặt lại đồng hồ.',
            confirmText: 'Đổi môn',
            danger: true
          });
          if (!ok) return;
        }
        pomoRuntime.examSubject = presetKey;
        resetExamTimer();
      });
    });

    // Exam meta bar inputs
    const examNameInp = document.getElementById('pomo-exam-name');
    if (examNameInp) {
      const syncExamName = (e) => {
        pomoRuntime.examName = e.target.value;
        updatePomoTimerUI();
      };
      if (typeof window.bindImeSafeInput === 'function') {
        window.bindImeSafeInput(examNameInp, syncExamName, 180);
      } else {
        examNameInp.addEventListener('input', (e) => {
          if (!e.isComposing) syncExamName(e);
        });
        examNameInp.addEventListener('compositionend', syncExamName);
      }
    }
    document.getElementById('pomo-exam-custom-mins').addEventListener('change', async (e) => {
      const val = Math.max(1, Math.min(360, parseInt(e.target.value, 10) || 60));
      e.target.value = val;
      if (pomoRuntime.running) {
        const ok = await askConfirm({
          title: 'Đổi thời gian thi?',
          message: 'Đồng hồ đang chạy. Đổi số phút sẽ đặt lại đồng hồ từ đầu.',
          confirmText: 'Đặt lại',
          danger: true
        });
        if (!ok) return;
      }
      pomoRuntime.examCustomMins = val;
      resetExamTimer();
    });
    document.getElementById('pomo-exam-alert15').addEventListener('change', (e) => {
      pomoRuntime.examAlert15 = e.target.checked;
    });
    document.getElementById('pomo-exam-alert5').addEventListener('change', (e) => {
      pomoRuntime.examAlert5 = e.target.checked;
    });
    document.getElementById('btn-pomo-clear-exam-ref')?.addEventListener('click', () => {
      flushUnsavedSeconds();
      pomoRuntime.examMasteryRef = null;
      updatePomoTimerUI();
      savePomoSession();
      safeShowToast('Đã gỡ liên kết bộ đề.');
    });

    // Bottom dock & quick actions
    document.getElementById('btn-pomo-toggle').addEventListener('click', togglePomoTimer);
    document.getElementById('btn-pomo-stop').addEventListener('click', stopPomoSession);
    document.getElementById('btn-pomo-exam-submit').addEventListener('click', submitExamAndOpenModal);
    document.getElementById('btn-pomo-pending-exam-submit')?.addEventListener('click', openPendingExamSubmitModal);

    document.getElementById('btn-pomo-parallel-corner')?.addEventListener('click', () => {
      switchAppMode('normal');
    });
    document.getElementById('btn-pomo-parallel-return')?.addEventListener('click', () => {
      switchAppMode('normal');
    });
    document.getElementById('btn-pomo-parallel-clear')?.addEventListener('click', async () => {
      const bg = pomoRuntime.bgNormalSession;
      if (!bg) return;
      if (!bg.completedDuringExam) {
        const lbl = bg.mode === 'flow' ? 'Flow ∞' : 'Focus';
        const ok = await askConfirm({
          title: `Bỏ giữ phiên ${lbl}?`,
          message: `Phiên ${lbl} đang chạy song song sẽ bị hủy (thời gian đã học vẫn đã được lưu vào Streak/Task).`,
          confirmText: 'Bỏ giữ',
          danger: true
        });
        if (!ok) return;
      }
      pomoRuntime.bgNormalSession = null;
      updatePomoTimerUI();
      safeShowToast('Đã bỏ giữ phiên học bình thường.');
    });

    document.getElementById('btn-pomo-plus5')?.addEventListener('click', () => {
      addFiveMinutes();
    });

    document.getElementById('btn-pomo-distract')?.addEventListener('click', (e) => {
      if (pomoRuntime.appMode !== 'normal' || (pomoRuntime.mode !== 'focus' && pomoRuntime.mode !== 'flow') || !hasTimerProgress()) {
        return;
      }
      pomoRuntime.sessionDistractions = (pomoRuntime.sessionDistractions || 0) + 1;
      const btn = e.currentTarget;
      btn.classList.remove('is-bumped');
      void btn.offsetWidth;
      btn.classList.add('is-bumped');
      updatePomoTimerUI();
    });

    document.getElementById('btn-pomo-finish-early').addEventListener('click', async () => {
      const isFlow = pomoRuntime.appMode === 'normal' && pomoRuntime.mode === 'flow';
      if (isFlow) {
        const elapsed = Math.floor(liveFlowElapsedSeconds());
        const ok = await askConfirm({
          title: 'Kết thúc phiên Flow?',
          message: elapsed >= 60
            ? 'Lưu toàn bộ thời gian đã tập trung vào Nhật ký & Chuyên đề, đồng thời gợi ý thời gian nghỉ?'
            : 'Phiên Flow chưa đủ 1 phút. Dừng phiên và lưu thời gian đã tập trung?',
          confirmText: 'Kết thúc Flow'
        });
        if (!ok) return;
        const p = ensurePomoState();
        const overlap = Math.round(pomoRuntime.examOverlapSeconds || 0);
        stopPomoInterval();
        if (elapsed >= 60) {
          const pureElapsed = Math.max(0, elapsed - overlap);
          const logged = pureElapsed >= 60
            ? recordStudySessionAndCard('flow', pureElapsed, { skipPostCard: true, breakBasisSec: elapsed })
            : null;
          const card = logged ? logged.card : null;
          const suggestedBreak = logged?.suggestedBreakMin || computeSuggestedBreakMinutes(elapsed, p.settings.flowBreakRatio);
          recordCompletedFocusSession(true);
          resetPomoToMode('flow', { keepPostCard: true });
          if (card) {
            pomoRuntime.postSessionCard = card;
            updatePomoTimerUI();
          }
          emitFocusEvent('studyos:focus-session-end', {
            appMode: 'normal',
            mode: 'flow',
            durationSec: pureElapsed,
            distractions: logged?.log?.distractions || 0,
            log: logged?.log || null,
            suggestedBreakMin: suggestedBreak
          });
          safeShowToast(pureElapsed >= 60
            ? 'Đã hoàn thành phiên Flow!'
            : `Đã hoàn thành phiên Flow! (Gợi ý nghỉ ${suggestedBreak} phút)`);
        } else {
          resetPomoToMode('flow');
          safeShowToast('Đã lưu thời gian học!');
        }
        renderPomoTasksPanel();
        return;
      }

      const ok = await askConfirm({
        title: 'Hoàn thành phiên sớm?',
        message: 'Lưu toàn bộ thời gian đã học vào Task đang chọn và tính là 1 phiên hoàn thành?',
        confirmText: 'Hoàn thành'
      });
      if (!ok) return;
      const p = ensurePomoState();
      const overlap = Math.round(pomoRuntime.examOverlapSeconds || 0);
      stopPomoInterval();
      if (pomoRuntime.mode === 'focus') {
        const elapsed = Math.max(0, Math.round((pomoRuntime.totalSeconds || 0) - liveRemainingSeconds()));
        const pureElapsed = Math.max(0, elapsed - overlap);
        const logged = pureElapsed >= 60 ? recordStudySessionAndCard('focus', pureElapsed, { skipPostCard: true }) : null;
        const card = logged ? logged.card : null;
        recordCompletedFocusSession(true);
        resetPomoToMode(p.settings.noBreak ? 'focus' : 'break', { keepPostCard: true });
        if (card) {
          pomoRuntime.postSessionCard = card;
          updatePomoTimerUI();
        }
        emitFocusEvent('studyos:focus-session-end', {
          appMode: 'normal',
          mode: 'focus',
          durationSec: pureElapsed,
          distractions: logged?.log?.distractions || 0,
          log: logged?.log || null,
          suggestedBreakMin: 0
        });
      } else {
        p.breakCount += 1;
        safeSaveState();
        resetPomoToMode('focus');
      }
      renderPomoTasksPanel();
      safeShowToast('Đã lưu thời gian học!');
    });

    document.getElementById('btn-pomo-clear-focus').addEventListener('click', () => {
      flushUnsavedSeconds();
      state.pomodoro.activeFocus = null;
      saveState();
      updatePomoTimerUI();
      renderPomoTasksPanel();
    });

    document.getElementById('btn-pomo-toggle-tasks').addEventListener('click', (e) => {
      pomoRuntime.panelOpen = !pomoRuntime.panelOpen;
      e.currentTarget.classList.toggle('active', pomoRuntime.panelOpen);
      renderPomoTasksPanel();
    });

    let quoteFadeTimer = null;
    document.getElementById('pomo-quote-text').addEventListener('click', (e) => {
      const el = e.currentTarget;
      pomoRuntime.quoteIdx = (pomoRuntime.quoteIdx + 1) % POMO_QUOTES.length;
      const nextText = POMO_QUOTES[pomoRuntime.quoteIdx];
      if (document.body?.dataset?.motion === 'off') {
        el.textContent = nextText;
        return;
      }
      clearTimeout(quoteFadeTimer);
      el.classList.add('is-fading');
      quoteFadeTimer = setTimeout(() => {
        el.textContent = nextText;
        el.classList.remove('is-fading');
      }, 110);
    });
  }

  function bindPomoPanelEvents() {
    const p = ensurePomoState();
    const panel = document.getElementById('pomo-tasks-panel');
    if (!panel) return;
    const subjects = getMasterySubjects();
    const activeSrc = resolveActiveSource();
    const curSub = activeSrc === 'quick' ? null : subjects.find(s => s.id === activeSrc) || null;

    panel.querySelectorAll('[data-pt-source]').forEach(btn => {
      btn.addEventListener('click', () => {
        const nextSrc = btn.dataset.ptSource;
        if (nextSrc === activeSrc) return;
        pomoRuntime.activeSource = nextSrc;
        pomoRuntime.selectedMasteryNodeId = null;
        pomoRuntime.selectedTaskId = null;
        pomoRuntime.selectedSubtaskId = null;
        pomoRuntime.inlineAddParentId = null;
        pomoRuntime.masteryComposerOpen = false;
        pomoRuntime.composerOpen = false;
        renderPomoTasksPanel();
      });
    });

    document.getElementById('pt-btn-search')?.addEventListener('click', () => {
      pomoRuntime.showSearch = !pomoRuntime.showSearch;
      if (!pomoRuntime.showSearch) pomoRuntime.searchQuery = '';
      renderPomoTasksPanel();
      if (pomoRuntime.showSearch) document.getElementById('pt-search-input')?.focus();
    });
    document.getElementById('pt-btn-labels')?.addEventListener('click', openManageLabelsModal);
    document.getElementById('pt-btn-close')?.addEventListener('click', () => {
      pomoRuntime.panelOpen = false;
      document.getElementById('btn-pomo-toggle-tasks')?.classList.remove('active');
      renderPomoTasksPanel();
    });

    const searchInp = document.getElementById('pt-search-input');
    if (searchInp) {
      const applyPtSearch = (e) => {
        pomoRuntime.searchQuery = e.target.value;
        renderPomoPanelBodyOnly();
      };
      if (typeof window.bindImeSafeInput === 'function') {
        window.bindImeSafeInput(searchInp, applyPtSearch, 180);
      } else {
        searchInp.addEventListener('input', (e) => {
          if (!e.isComposing) applyPtSearch(e);
        });
        searchInp.addEventListener('compositionend', applyPtSearch);
      }
    }
    document.getElementById('pt-filter-label')?.addEventListener('change', (e) => {
      pomoRuntime.filterLabel = e.target.value;
      renderPomoPanelBodyOnly();
    });

    bindPomoPanelBodyEvents(p, curSub);
  }

  function bindPomoPanelBodyEvents(p, curSub) {
    const body = document.getElementById('pt-body');
    if (!body) return;
    if (curSub) {
      bindMasteryPanelBodyEvents(body, p, curSub);
    } else {
      bindQuickPanelBodyEvents(body, p);
    }
  }

  function bindMasteryPanelBodyEvents(body, p, curSub) {
    const M = window.StudyOSMastery;
    if (!M || !curSub) return;

    // Top-level Mastery composer
    document.getElementById('pt-m-open-composer')?.addEventListener('click', () => {
      pomoRuntime.masteryComposerOpen = true;
      renderPomoTasksPanel();
      document.getElementById('pt-m-new-title')?.focus();
    });
    document.getElementById('pt-m-cancel-composer')?.addEventListener('click', () => {
      pomoRuntime.masteryComposerOpen = false;
      pomoRuntime.masteryComposerDraft = { title: '', priority: 'none', dueDate: '', level: 0 };
      renderPomoTasksPanel();
    });
    const mNewTitleInp = document.getElementById('pt-m-new-title');
    if (mNewTitleInp) {
      const syncMNewTitle = (e) => { pomoRuntime.masteryComposerDraft.title = e.target.value; };
      if (typeof window.bindImeSafeInput === 'function') {
        window.bindImeSafeInput(mNewTitleInp, syncMNewTitle, 180);
      } else {
        mNewTitleInp.addEventListener('input', (e) => {
          if (!e.isComposing) syncMNewTitle(e);
        });
        mNewTitleInp.addEventListener('compositionend', syncMNewTitle);
      }
    }
    document.getElementById('pt-m-comp-level')?.addEventListener('click', (e) => {
      e.stopPropagation();
      openMasteryLevelPopover(e.currentTarget, pomoRuntime.masteryComposerDraft.level || 0, false, (lvl) => {
        pomoRuntime.masteryComposerDraft.level = lvl;
        renderPomoTasksPanel();
      });
    });
    document.getElementById('pt-m-comp-priority')?.addEventListener('click', (e) => {
      e.stopPropagation();
      openPriorityPopover(e.currentTarget, pomoRuntime.masteryComposerDraft.priority || 'none', (pr) => {
        pomoRuntime.masteryComposerDraft.priority = pr;
        renderPomoTasksPanel();
      });
    });
    document.getElementById('pt-m-comp-due')?.addEventListener('change', (e) => {
      pomoRuntime.masteryComposerDraft.dueDate = e.target.value;
    });

    const submitNewMasteryRoot = () => {
      const liveVal = document.getElementById('pt-m-new-title')?.value;
      const name = (liveVal !== undefined ? liveVal : (pomoRuntime.masteryComposerDraft.title || '')).trim();
      if (!name) return;
      const d = pomoRuntime.masteryComposerDraft;
      const lvl = Number(d.level) || 0;
      const res = M.addNode(curSub.id, null, {
        name,
        level: lvl,
        priority: d.priority || 'none',
        dueDate: d.dueDate || ''
      }, { source: 'pomo-ui' });
      if (res.ok) {
        pomoRuntime.masteryComposerOpen = false;
        pomoRuntime.masteryComposerDraft = { title: '', priority: 'none', dueDate: '', level: 0 };
        renderPomoTasksPanel();
      }
    };
    document.getElementById('pt-m-comp-submit')?.addEventListener('click', submitNewMasteryRoot);
    document.getElementById('pt-m-new-title')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); submitNewMasteryRoot(); }
    });

    document.getElementById('pt-m-toggle-closed')?.addEventListener('click', () => {
      pomoRuntime.showClosedMastery = !pomoRuntime.showClosedMastery;
      renderPomoTasksPanel();
    });

    // Tree toggle expand/collapse
    body.querySelectorAll('[data-pm-toggle]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const nid = btn.dataset.pmToggle;
        if (pomoRuntime.expandedMasteryIds.has(nid)) {
          pomoRuntime.expandedMasteryIds.delete(nid);
          if (pomoRuntime.inlineAddParentId === nid) pomoRuntime.inlineAddParentId = null;
        } else {
          pomoRuntime.expandedMasteryIds.add(nid);
        }
        renderPomoTasksPanel();
      });
    });

    // Inline add child trigger & form
    body.querySelectorAll('[data-pm-inline-add]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const pid = btn.dataset.pmInlineAdd;
        pomoRuntime.inlineAddParentId = pid;
        pomoRuntime.expandedMasteryIds.add(pid);
        renderPomoTasksPanel();
        document.getElementById('pt-m-inline-input')?.focus();
      });
    });

    const inlineForm = document.getElementById('pt-m-inline-form');
    if (inlineForm) {
      inlineForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const inp = document.getElementById('pt-m-inline-input');
        const name = (inp?.value || '').trim();
        const pid = inlineForm.dataset.parentId;
        if (!name || !pid) return;
        const pFound = M.findNode(pid, curSub.id);
        const childKind = pFound?.node?.nodeKind === 'exam_set' ? 'exam' : 'topic';
        const res = M.addNode(curSub.id, pid, { name, nodeKind: childKind }, { source: 'pomo-ui' });
        if (res.ok) {
          pomoRuntime.expandedMasteryIds.add(pid);
          renderPomoTasksPanel();
          document.getElementById('pt-m-inline-input')?.focus();
        }
      });
      document.getElementById('pt-m-inline-cancel')?.addEventListener('click', () => {
        pomoRuntime.inlineAddParentId = null;
        renderPomoTasksPanel();
      });
    }

    // Status dot popover (both tree rows and detail child rows)
    body.querySelectorAll('[data-pm-status]').forEach(dot => {
      dot.addEventListener('click', (e) => {
        e.stopPropagation();
        const nid = dot.dataset.pmStatus;
        const found = M.findNode(nid, curSub.id);
        if (!found) return;
        const metrics = M.getNodeMetrics(found.node, found.depth);
        openStatusPopover(dot, metrics.derivedStatus, (newSt) => {
          M.setNodeStatus(curSub.id, nid, newSt, { source: 'pomo-ui' });
          renderPomoTasksPanel();
        });
      });
    });

    // Quick 1-tap Exam Timer button on row
    body.querySelectorAll('[data-pm-exam-timer]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        startExamTimerForMasteryNode(curSub.id, btn.dataset.pmExamTimer);
      });
    });

    // Quick 1-tap Focus button on row
    body.querySelectorAll('[data-pm-focus]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        selectMasteryFocus(curSub.id, btn.dataset.pmFocus);
      });
    });

    // Open node in Breadcrumb Detail
    body.querySelectorAll('[data-pm-open]').forEach(row => {
      row.addEventListener('click', () => {
        pomoRuntime.selectedMasteryNodeId = row.dataset.pmOpen;
        pomoRuntime.inlineAddParentId = null;
        renderPomoTasksPanel();
      });
    });

    // Breadcrumb Detail View events
    if (pomoRuntime.selectedMasteryNodeId) {
      const found = M.findNode(pomoRuntime.selectedMasteryNodeId, curSub.id);
      if (!found) return;
      const node = found.node;
      const metrics = M.getNodeMetrics(node, found.depth);

      document.getElementById('pt-m-detail-back')?.addEventListener('click', (e) => {
        const pid = e.currentTarget.dataset.parentId;
        pomoRuntime.selectedMasteryNodeId = pid || null;
        renderPomoTasksPanel();
      });

      body.querySelectorAll('[data-pm-crumb]').forEach(btn => {
        btn.addEventListener('click', () => {
          const cid = btn.dataset.pmCrumb;
          pomoRuntime.selectedMasteryNodeId = cid || null;
          renderPomoTasksPanel();
        });
      });

      const titleInp = document.getElementById('pt-m-detail-title');
      if (titleInp) {
        const syncTitle = (val) => {
          M.updateNode(curSub.id, node.id, { name: val }, { source: 'pomo-title-input' });
          const crumbCur = body.querySelector('.pt-crumb-cur');
          if (crumbCur) crumbCur.textContent = val;
          updatePomoTimerUI();
        };
        if (typeof window.bindImeSafeInput === 'function') {
          window.bindImeSafeInput(titleInp, (e) => syncTitle(e.target.value), 180);
        } else {
          titleInp.addEventListener('input', (e) => {
            if (e.isComposing) return;
            syncTitle(e.target.value);
          });
          titleInp.addEventListener('compositionend', (e) => syncTitle(e.target.value));
        }
      }

      document.getElementById('pt-m-btn-exam-timer')?.addEventListener('click', () => {
        startExamTimerForMasteryNode(curSub.id, node.id);
      });

      document.getElementById('pt-m-btn-exam-grade')?.addEventListener('click', () => {
        if (typeof window.openGradeModalForMasteryExamNode === 'function') {
          window.openGradeModalForMasteryExamNode(curSub.id, node.id);
          return;
        }
        let eCtx = M.resolveExamContext ? M.resolveExamContext(curSub.id, node.id) : null;
        if (!eCtx) return;
        if (eCtx.setNode && eCtx.setNode.nodeKind === 'exam_set' && !eCtx.setNode.examCategoryId) {
          M.ensureExamCategoryForNode(curSub.id, eCtx.setNode.id, { skipSave: true });
          eCtx = M.resolveExamContext(curSub.id, node.id);
        }
        const masteryRef = { subjectId: curSub.id, nodeId: node.id, setNodeId: eCtx.setNode?.id || '' };
        if (typeof openExamModal === 'function') {
          if (eCtx.linkedExam) {
            openExamModal(eCtx.linkedExam, { autoGrade: Boolean(eCtx.linkedExam.pending), masteryRef });
          } else {
            openExamModal(null, {
              subject: eCtx.examSubject,
              name: eCtx.displayName,
              duration: eCtx.duration,
              categoryId: eCtx.categoryId,
              masteryRef
            });
          }
        }
      });

      document.getElementById('pt-m-btn-focus-this')?.addEventListener('click', () => {
        selectMasteryFocus(curSub.id, node.id);
      });

      document.getElementById('pt-m-det-status')?.addEventListener('click', (e) => {
        e.stopPropagation();
        openStatusPopover(e.currentTarget, metrics.derivedStatus, (newSt) => {
          M.setNodeStatus(curSub.id, node.id, newSt, { source: 'pomo-ui' });
          renderPomoTasksPanel();
        });
      });

      document.getElementById('pt-m-det-level')?.addEventListener('click', (e) => {
        e.stopPropagation();
        openMasteryLevelPopover(e.currentTarget, metrics.derivedLevel, metrics.hasChildren, (lvl) => {
          if (metrics.hasChildren) M.setSubtreeLevel(curSub.id, node.id, lvl, { source: 'pomo-ui' });
          else M.setNodeLevel(curSub.id, node.id, lvl, { source: 'pomo-ui' });
          renderPomoTasksPanel();
        });
      });

      document.getElementById('pt-m-det-priority')?.addEventListener('click', (e) => {
        e.stopPropagation();
        openPriorityPopover(e.currentTarget, node.priority || 'none', (pr) => {
          M.updateNode(curSub.id, node.id, { priority: pr }, { source: 'pomo-ui' });
          renderPomoTasksPanel();
        });
      });

      document.getElementById('pt-m-det-due')?.addEventListener('change', (e) => {
        M.updateNode(curSub.id, node.id, { dueDate: e.target.value }, { source: 'pomo-ui' });
      });

      const linkInp = document.getElementById('pt-m-detail-link');
      if (linkInp) {
        linkInp.addEventListener('input', (e) => {
          const val = e.target.value;
          M.updateNode(curSub.id, node.id, { link: val }, { source: 'pomo-link-input' });
          const openA = document.getElementById('pt-m-detail-link-open');
          if (openA) {
            const trimmed = val.trim();
            if (trimmed) {
              openA.href = normalizeUrl(trimmed);
              openA.classList.remove('hidden');
            } else {
              openA.href = '#';
              openA.classList.add('hidden');
            }
          }
        });
      }

      const notesEl = document.getElementById('pt-m-detail-notes');
      if (notesEl) {
        const syncNote = (val) => {
          M.updateNode(curSub.id, node.id, { note: val }, { source: 'pomo-note-input' });
        };
        if (typeof window.bindImeSafeInput === 'function') {
          window.bindImeSafeInput(notesEl, (e) => syncNote(e.target.value), 180);
        } else {
          notesEl.addEventListener('input', (e) => {
            if (e.isComposing) return;
            syncNote(e.target.value);
          });
          notesEl.addEventListener('compositionend', (e) => syncNote(e.target.value));
        }
      }

      document.getElementById('pt-m-detail-delete')?.addEventListener('click', async () => {
        const ok = await askConfirm({
          title: 'Xóa mục chuyên đề này?',
          message: `Bạn có chắc muốn xóa "${node.name}"${metrics.hasChildren ? ' và toàn bộ mục con bên trong' : ''}? Hành động này sẽ đồng bộ xóa ở cả tab Chuyên đề.`,
          confirmText: 'Xóa',
          danger: true
        });
        if (!ok) return;
        const parentId = found.parent ? found.parent.id : null;
        M.deleteNode(curSub.id, node.id, { source: 'pomo-ui' });
        pomoRuntime.selectedMasteryNodeId = parentId;
        updatePomoTimerUI();
        renderPomoTasksPanel();
        showToast('Đã xóa mục chuyên đề.');
      });

      document.getElementById('pt-m-add-child-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const inp = document.getElementById('pt-m-new-child-title');
        const name = (inp?.value || '').trim();
        if (!name) return;
        const childKind = node.nodeKind === 'exam_set' ? 'exam' : 'topic';
        const res = M.addNode(curSub.id, node.id, { name, nodeKind: childKind }, { source: 'pomo-ui' });
        if (res.ok) {
          pomoRuntime.expandedMasteryIds.add(node.id);
          renderPomoTasksPanel();
          document.getElementById('pt-m-new-child-title')?.focus();
        }
      });
    }
  }

  function bindQuickPanelBodyEvents(body, p) {
    document.getElementById('pt-open-composer')?.addEventListener('click', () => {
      pomoRuntime.composerOpen = true;
      renderPomoTasksPanel();
      document.getElementById('pt-new-title')?.focus();
    });
    document.getElementById('pt-cancel-composer')?.addEventListener('click', () => {
      pomoRuntime.composerOpen = false;
      pomoRuntime.composerDraft = { title: '', status: 'todo', priority: 'none', dueDate: '', labels: [], addMore: false };
      renderPomoTasksPanel();
    });

    const newTitleInp = document.getElementById('pt-new-title');
    if (newTitleInp) {
      const syncNewTitle = (e) => { pomoRuntime.composerDraft.title = e.target.value; };
      if (typeof window.bindImeSafeInput === 'function') {
        window.bindImeSafeInput(newTitleInp, syncNewTitle, 180);
      } else {
        newTitleInp.addEventListener('input', (e) => {
          if (!e.isComposing) syncNewTitle(e);
        });
        newTitleInp.addEventListener('compositionend', syncNewTitle);
      }
    }
    document.getElementById('pt-comp-addmore')?.addEventListener('change', (e) => { pomoRuntime.composerDraft.addMore = e.target.checked; });

    document.getElementById('pt-comp-status')?.addEventListener('click', (e) => {
      e.stopPropagation();
      openStatusPopover(e.currentTarget, pomoRuntime.composerDraft.status, (st) => {
        pomoRuntime.composerDraft.status = st;
        renderPomoTasksPanel();
      });
    });
    document.getElementById('pt-comp-priority')?.addEventListener('click', (e) => {
      e.stopPropagation();
      openPriorityPopover(e.currentTarget, pomoRuntime.composerDraft.priority, (pr) => {
        pomoRuntime.composerDraft.priority = pr;
        renderPomoTasksPanel();
      });
    });
    document.getElementById('pt-comp-due')?.addEventListener('change', (e) => { pomoRuntime.composerDraft.dueDate = e.target.value; });
    document.getElementById('pt-comp-labels')?.addEventListener('click', (e) => {
      e.stopPropagation();
      openLabelsPopover(e.currentTarget, pomoRuntime.composerDraft.labels, (lid) => {
        const arr = pomoRuntime.composerDraft.labels;
        const idx = arr.indexOf(lid);
        if (idx >= 0) arr.splice(idx, 1);
        else arr.push(lid);
        renderPomoTasksPanel();
      });
    });

    const submitNewTask = () => {
      const liveVal = document.getElementById('pt-new-title')?.value;
      const title = (liveVal !== undefined ? liveVal : (pomoRuntime.composerDraft.title || '')).trim();
      if (!title) return;
      const addMore = Boolean(pomoRuntime.composerDraft.addMore);
      p.tasks.push({
        id: 'pt_' + uid(),
        title,
        status: pomoRuntime.composerDraft.status,
        priority: pomoRuntime.composerDraft.priority,
        dueDate: pomoRuntime.composerDraft.dueDate,
        labels: [...pomoRuntime.composerDraft.labels],
        notes: '',
        directSeconds: 0,
        subtasks: []
      });
      saveState();
      if (addMore) pomoRuntime.composerDraft.title = '';
      else {
        pomoRuntime.composerOpen = false;
        pomoRuntime.composerDraft = { title: '', status: 'todo', priority: 'none', dueDate: '', labels: [], addMore: false };
      }
      renderPomoTasksPanel();
      if (addMore) document.getElementById('pt-new-title')?.focus();
    };

    document.getElementById('pt-comp-submit')?.addEventListener('click', submitNewTask);
    document.getElementById('pt-new-title')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); submitNewTask(); }
    });

    document.getElementById('pt-toggle-closed')?.addEventListener('click', () => {
      pomoRuntime.showClosedTasks = !pomoRuntime.showClosedTasks;
      renderPomoTasksPanel();
    });

    body.querySelectorAll('[data-row-status]').forEach(dot => {
      dot.addEventListener('click', (e) => {
        e.stopPropagation();
        const t = p.tasks.find(x => x.id === dot.dataset.rowStatus);
        if (!t) return;
        openStatusPopover(dot, t.status, (st) => {
          t.status = st;
          saveState();
          renderPomoTasksPanel();
        });
      });
    });

    body.querySelectorAll('[data-open-task]').forEach(row => {
      row.addEventListener('click', () => {
        pomoRuntime.selectedTaskId = row.dataset.openTask;
        pomoRuntime.selectedSubtaskId = null;
        renderPomoTasksPanel();
      });
    });

    if (pomoRuntime.selectedTaskId) {
      const task = p.tasks.find(x => x.id === pomoRuntime.selectedTaskId);
      const isSub = Boolean(pomoRuntime.selectedSubtaskId);
      const sub = isSub ? (task?.subtasks || []).find(s => s.id === pomoRuntime.selectedSubtaskId) : null;
      const item = isSub ? sub : task;

      document.getElementById('pt-detail-back')?.addEventListener('click', () => {
        if (isSub) pomoRuntime.selectedSubtaskId = null;
        else pomoRuntime.selectedTaskId = null;
        renderPomoTasksPanel();
      });

      const detTitleInp = document.getElementById('pt-detail-title');
      if (detTitleInp) {
        const syncDetTitle = (e) => {
          if (item) { item.title = e.target.value; saveState(); updatePomoTimerUI(); }
        };
        if (typeof window.bindImeSafeInput === 'function') {
          window.bindImeSafeInput(detTitleInp, syncDetTitle, 180);
        } else {
          detTitleInp.addEventListener('input', (e) => { if (!e.isComposing) syncDetTitle(e); });
          detTitleInp.addEventListener('compositionend', syncDetTitle);
        }
      }

      document.getElementById('pt-btn-focus-this')?.addEventListener('click', () => {
        flushUnsavedSeconds();
        p.activeFocus = { source: 'quick', taskId: task.id, subtaskId: isSub ? sub.id : null };
        saveState();
        updatePomoTimerUI();
        renderPomoTasksPanel();
        showToast(`Đã chọn Focus: ${getActiveFocusLabel()}`);
      });

      document.getElementById('pt-btn-move-to-mastery')?.addEventListener('click', () => {
        if (task) openMoveToMasteryModal(task.id);
      });

      document.getElementById('pt-det-status')?.addEventListener('click', (e) => {
        e.stopPropagation();
        openStatusPopover(e.currentTarget, item.status, (st) => {
          item.status = st;
          saveState();
          renderPomoTasksPanel();
        });
      });

      document.getElementById('pt-det-priority')?.addEventListener('click', (e) => {
        e.stopPropagation();
        openPriorityPopover(e.currentTarget, item.priority || 'none', (pr) => {
          item.priority = pr;
          saveState();
          renderPomoTasksPanel();
        });
      });

      document.getElementById('pt-det-due')?.addEventListener('change', (e) => { item.dueDate = e.target.value; saveState(); });

      document.getElementById('pt-det-labels')?.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!item.labels) item.labels = [];
        openLabelsPopover(e.currentTarget, item.labels, (lid) => {
          const idx = item.labels.indexOf(lid);
          if (idx >= 0) item.labels.splice(idx, 1);
          else item.labels.push(lid);
          saveState();
          renderPomoTasksPanel();
        });
      });

      const detNotesInp = document.getElementById('pt-detail-notes');
      if (detNotesInp) {
        const syncDetNotes = (e) => { if (item) { item.notes = e.target.value; saveState(); } };
        if (typeof window.bindImeSafeInput === 'function') {
          window.bindImeSafeInput(detNotesInp, syncDetNotes, 180);
        } else {
          detNotesInp.addEventListener('input', (e) => { if (!e.isComposing) syncDetNotes(e); });
          detNotesInp.addEventListener('compositionend', syncDetNotes);
        }
      }

      document.getElementById('pt-detail-delete')?.addEventListener('click', async () => {
        const ok = await askConfirm({
          title: isSub ? 'Xóa subtask này?' : 'Xóa task lớn này?',
          message: `Bạn có chắc muốn xóa "${item.title}" và toàn bộ giờ học ghi nhận của nó?`,
          confirmText: 'Xóa',
          danger: true
        });
        if (!ok) return;
        if (isSub) {
          task.subtasks = task.subtasks.filter(s => s.id !== sub.id);
          if (p.activeFocus?.source !== 'mastery' && p.activeFocus?.subtaskId === sub.id) p.activeFocus = null;
          pomoRuntime.selectedSubtaskId = null;
        } else {
          p.tasks = p.tasks.filter(x => x.id !== task.id);
          if (p.activeFocus?.source !== 'mastery' && p.activeFocus?.taskId === task.id) p.activeFocus = null;
          pomoRuntime.selectedTaskId = null;
        }
        saveState();
        updatePomoTimerUI();
        renderPomoTasksPanel();
        showToast('Đã xóa.');
      });

      document.getElementById('pt-add-sub-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const inp = document.getElementById('pt-new-sub-title');
        const title = inp.value.trim();
        if (!title) return;
        if (!task.subtasks) task.subtasks = [];
        task.subtasks.push({
          id: 'ps_' + uid(),
          title,
          status: 'todo',
          priority: 'none',
          dueDate: '',
          labels: [],
          notes: '',
          seconds: 0
        });
        inp.value = '';
        saveState();
        renderPomoTasksPanel();
        document.getElementById('pt-new-sub-title')?.focus();
      });

      document.getElementById('pt-toggle-closed-subs')?.addEventListener('click', () => {
        pomoRuntime.showClosedSubs = !pomoRuntime.showClosedSubs;
        renderPomoTasksPanel();
      });

      body.querySelectorAll('[data-sub-status]').forEach(dot => {
        dot.addEventListener('click', (e) => {
          e.stopPropagation();
          const st = (task.subtasks || []).find(x => x.id === dot.dataset.subStatus);
          if (!st) return;
          openStatusPopover(dot, st.status, (newSt) => {
            st.status = newSt;
            saveState();
            renderPomoTasksPanel();
          });
        });
      });

      body.querySelectorAll('[data-open-sub]').forEach(row => {
        row.addEventListener('click', () => {
          pomoRuntime.selectedSubtaskId = row.dataset.openSub;
          renderPomoTasksPanel();
        });
      });
    }
  }

  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('click', () => {
      closeAllPopovers();
      const chPop = document.querySelector('.pomo-challenge-pop');
      if (chPop) chPop.remove();
    });
  }

  const focusBridge = {
    getSnapshot: getFocusBridgeSnapshot,
    toggleTimer: () => togglePomoTimer(),
    enterExamReadingPhase: (mins) => enterExamReadingPhase(mins),
    transitionToActiveExamPhase: (opts) => transitionToActiveExamPhase(opts),
    resetTimer: () => {
      if (hasTimerProgress()) return stopPomoSession();
      if (pomoRuntime.appMode === 'exam') resetExamTimer();
      else resetPomoToMode(pomoRuntime.mode);
      return Promise.resolve();
    },
    addFiveMinutes: () => addFiveMinutes(),
    toggleZen: () => {
      const view = typeof document !== 'undefined' ? document.getElementById('view-pomodoro') : null;
      if (!view) return false;
      const next = !view.classList.contains('pomo-zen');
      if (typeof view.__setZenMode === 'function') {
        if (!next && typeof view.__pokeZen === 'function') view.__pokeZen();
        view.__setZenMode(next);
      } else {
        view.classList.toggle('pomo-zen', next);
        if (next) {
          closeAllPopovers();
          if (root?.StudyMusic) root.StudyMusic.closePanel();
        }
        emitFocusEvent('pomo:zen', { on: next });
      }
      return next;
    },
    subscribe: (listener) => {
      if (typeof listener !== 'function' || !root || typeof root.addEventListener !== 'function') return () => {};
      const handler = (e) => listener(e.detail || getFocusBridgeSnapshot(), e);
      root.addEventListener('studyos:focus-tick', handler);
      return () => root.removeEventListener('studyos:focus-tick', handler);
    }
  };

  if (root) {
    root.StudyOSFocusBridge = focusBridge;

    // Focus từ việc trên Lịch tuần
    root.startFocusForCalendarTask = function (calTaskId) {
      const p = ensurePomoState();
      const calT = (state.tasks || []).find(x => x.id === calTaskId);
      if (!calT) return;
      if (pomoRuntime.appMode === 'exam') {
        safeShowToast('Đang ở chế độ Thi thật — hãy chuyển về Học bình thường trước.');
        return;
      }
      let pt = p.tasks.find(x => x.calTaskId === calTaskId);
      if (!pt) {
        pt = { id: 'pt_cal_' + calTaskId, calTaskId, title: calT.title, status: 'todo', priority: 'none', dueDate: calT.date || '', labels: [], notes: '', directSeconds: 0, subtasks: [] };
        p.tasks.unshift(pt);
      }
      flushUnsavedSeconds();
      p.activeFocus = { source: 'quick', taskId: pt.id, subtaskId: null };
      pomoRuntime.activeSource = 'quick';
      pomoRuntime.selectedTaskId = null;
      pomoRuntime.selectedSubtaskId = null;
      safeSaveState();
      if (typeof switchTab === 'function') switchTab('pomodoro');
      if (!pomoRuntime.running) {
        if (pomoRuntime.mode !== 'focus' && pomoRuntime.mode !== 'flow') resetPomoToMode('focus');
        togglePomoTimer();
      }
      updatePomoTimerUI();
      renderPomoTasksPanel();
      safeShowToast(`Đang Focus: ${calT.title}`);
    };

    // Focus 1 chạm từ Tab Chuyên đề (cây 4 tầng)
    root.startFocusForMasteryNode = async function (subjectId, nodeId) {
      const M = root.StudyOSMastery;
      const found = M ? M.findNode(nodeId, subjectId) : null;
      if (!found) return;
      if (pomoRuntime.appMode === 'exam' && hasTimerProgress()) {
        safeShowToast('Đang có phiên Thi thật chạy dở — hãy hoàn thành hoặc dừng phiên thi trước.');
        return;
      }

      pomoRuntime.panelOpen = true;
      document.getElementById('btn-pomo-toggle-tasks')?.classList.add('active');
      pomoRuntime.activeSource = found.subject.id;
      found.path.slice(0, -1).forEach(anc => pomoRuntime.expandedMasteryIds.add(anc.id));
      pomoRuntime.selectedMasteryNodeId = null;
      pomoRuntime.inlineAddParentId = null;

      const ok = await selectMasteryFocus(found.subject.id, found.node.id, { silentToast: true });
      if (!ok) return;

      if (typeof switchTab === 'function') switchTab('pomodoro');
      if (!pomoRuntime.running) {
        if (pomoRuntime.mode !== 'focus' && pomoRuntime.mode !== 'flow') resetPomoToMode('focus');
        togglePomoTimer();
      }
      updatePomoTimerUI();
      renderPomoTasksPanel();
      safeShowToast(`Đang Focus: ${getActiveFocusLabel()}`);
    };
  }

  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('DOMContentLoaded', () => {
      cleanupLegacyExamTimerTab();
      renderPomoShell();
    });
  }

  if (root && typeof root.addEventListener === 'function') {
    root.addEventListener('studyos:mastery-changed', (e) => {
      const src = e.detail?.source;
      if (src === 'pomo-title-input' || src === 'pomo-note-input' || src === 'pomo-link-input' || src === 'pomo-post-note') {
        updatePomoTimerUI();
        return;
      }
      if (src === 'timer') {
        updatePomoTimerUI();
        if (!shouldSkipPanelFullRerender()) renderPomoTasksPanel();
        return;
      }
      if (src === 'pomo-ui' || src === 'pomo-migrate') return;
      updatePomoTimerUI();
      if (!shouldSkipPanelFullRerender()) renderPomoTasksPanel();
    });

    root.addEventListener('studyos:exam-saved', (e) => {
      const savedExam = e.detail?.exam;
      const ref = pomoRuntime.examMasteryRef;
      if (ref && savedExam) {
        const sameNode = savedExam.masteryRef?.nodeId && savedExam.masteryRef.nodeId === ref.nodeId;
        const nodeLinked = !sameNode && root?.StudyOSMastery?.findNode?.(ref.nodeId, ref.subjectId)?.node?.examId === savedExam.id;
        if (sameNode || nodeLinked) {
          pomoRuntime.examMasteryRef = null;
          updatePomoTimerUI();
          savePomoSession();
        }
      }
      if (!shouldSkipPanelFullRerender()) renderPomoTasksPanel();
    });

    root.addEventListener('studyos:exam-deleted', () => {
      if (!shouldSkipPanelFullRerender()) renderPomoTasksPanel();
    });

    root.addEventListener('studyos:synced', () => {
      ensurePomoState();
      lastPresetStripSig = '';
      if (!hasTimerProgress() && pomoRuntime.appMode === 'normal') {
        resetPomoToMode(pomoRuntime.mode);
      } else {
        updatePomoTimerUI();
      }
      if (!shouldSkipPanelFullRerender()) renderPomoTasksPanel();
    });
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      MAX_SESSION_LOGS,
      DEFAULT_POMO_PRESETS,
      ensurePomoState,
      normalizePomoPresets,
      normalizeSessionLogs,
      computeSuggestedBreakMinutes,
      appendSessionLog,
      updateSessionLogNote,
      addFiveMinutes,
      formatPomoClock,
      getFocusBridgeSnapshot,
      canCarryNormalSessionToExam,
      stashNormalSessionForExam,
      advanceBgNormalSession,
      getLiveBgNormalSession,
      restoreBgNormalSessionAfterExam,
      finishExamToBgNormal,
      buildFinishedExamSnapshot,
      openPendingExamSubmitModal,
      handleExamCountdownFinished,
      stopPomoSession,
      submitExamAndOpenModal,
      completeExamTimerOnSubmit: () => root.completeExamTimerOnSubmit(),
      switchAppMode,
      resetExamTimer,
      resetPomoToMode,
      enterExamReadingPhase,
      transitionToActiveExamPhase,
      updateCandidateDraftField,
      setCandidateRememberName,
      recordStudySessionAndCard,
      flushUnsavedSeconds,
      savePomoSession,
      restorePomoSession,
      togglePomoTimer,
      stopPomoInterval,
      getRuntimeState: () => pomoRuntime,
      resetRuntimeForTest: () => {
        clearInterval(pomoRuntime.intervalId);
        pomoRuntime.intervalId = null;
        pomoRuntime.running = false;
        pomoRuntime.endTimeMs = null;
        pomoRuntime.lastTickMs = null;
        pomoRuntime.unsavedSeconds = 0;
        pomoRuntime.appMode = 'normal';
        pomoRuntime.mode = 'focus';
        pomoRuntime.examPhase = 'idle';
        pomoRuntime.examReadTotalSec = 300;
        pomoRuntime.examReadRemainingSec = 300;
        pomoRuntime.examReadStartedAt = 0;
        pomoRuntime.examReadPendingTargetMins = 120;
        pomoRuntime.candidateDraft = { fullName: '', sbd: '', room: '' };
        pomoRuntime.candidateEditOpen = false;
        pomoRuntime.examSubject = 'hsg';
        pomoRuntime.examCustomMins = 60;
        pomoRuntime.examName = '';
        pomoRuntime.examAlert15 = true;
        pomoRuntime.examAlert5 = true;
        pomoRuntime.examAlert15Fired = false;
        pomoRuntime.examAlert5Fired = false;
        pomoRuntime.totalSeconds = 3600;
        pomoRuntime.remainingSeconds = 3600;
        pomoRuntime.flowElapsedSec = 0;
        pomoRuntime.flowStartBaseMs = 0;
        pomoRuntime.sessionStartedAt = 0;
        pomoRuntime.sessionDistractions = 0;
        pomoRuntime.examOverlapSeconds = 0;
        pomoRuntime.bgNormalSession = null;
        pomoRuntime.examEndLogged = false;
        pomoRuntime.pendingExamSubmit = null;
        pomoRuntime.postSessionCard = null;
        pomoRuntime.examMasteryRef = null;
      },
      StudyOSFocusBridge: focusBridge
    };
  }
})(typeof window !== 'undefined' ? window : globalThis);