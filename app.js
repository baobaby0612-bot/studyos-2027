/* ============================================================================
   StudyOS 2027 — Lịch Học & Theo Dõi Luyện Đề (HSG Toán & TN THPT)
   Cập nhật v5: Phân loại Loại đề tùy chỉnh & Nhiều biểu đồ phong độ độc lập
============================================================================ */

const STORAGE_KEY = 'studyos_2027_v1';
const START_MIN = 270;   // 04:30
const END_MIN = 1440;    // 24:00
const HOUR_HEIGHT = 64;  // px per hour
const MAX_FILE_SIZE_BYTES = 1.5 * 1024 * 1024; // 1.5MB / file

const SUBJECTS = {
  hsg:  { name: 'HSG Toán', short: 'HSG', defaultTime: 120, maxScore: 20, color: '#f28b82' },
  toan: { name: 'Toán TN',  short: 'Toán', defaultTime: 90,  maxScore: 10, color: '#8ab4f8' },
  ly:   { name: 'Vật lí',   short: 'Lí',   defaultTime: 50,  maxScore: 10, color: '#fdd663' },
  hoa:  { name: 'Hóa học',  short: 'Hóa',  defaultTime: 50,  maxScore: 10, color: '#81c995' },
  other:{ name: 'Khác',     short: 'Khác', defaultTime: 60,  maxScore: 10, color: '#a5b4fc' }
};

const CAT_COLORS = ['#8ab4f8', '#fdd663', '#81c995', '#f28b82', '#c58af9', '#4dd0e1', '#f48fb1', '#ffab91'];

function getDefaultExamCategories() {
  return [
    { id: 'cat_truong_so', name: 'Thi thử Trường / Sở', color: '#8ab4f8' },
    { id: 'cat_gk_ck',     name: 'Giữa kì / Cuối kì',   color: '#fdd663' },
    { id: 'cat_khoa_hoc',  name: 'Đề khóa học / Sách',  color: '#81c995' },
    { id: 'cat_hsg',       name: 'Luyện HSG / Đội tuyển', color: '#f28b82' }
  ];
}

const SCHOOL_SUBJECTS_CATALOG = [
  { name: 'HĐTN',                 code: 'HĐTN',   accent: '#f48fb1', bg: 'rgba(244, 143, 177, 0.25)', border: 'rgba(244, 143, 177, 0.58)' },
  { name: 'Toán',                 code: 'TO',     accent: '#64b5f6', bg: 'rgba(100, 181, 246, 0.26)', border: 'rgba(100, 181, 246, 0.62)' },
  { name: 'Toán Chuyên đề',       code: 'TCĐHT',  accent: '#42a5f5', bg: 'rgba(66, 165, 245, 0.30)',  border: 'rgba(66, 165, 245, 0.68)' },
  { name: 'Tiếng Anh',            code: 'NN1',    accent: '#b39ddb', bg: 'rgba(179, 157, 219, 0.26)', border: 'rgba(179, 157, 219, 0.60)' },
  { name: 'Anh văn bản ngữ',      code: 'Eng',    accent: '#ce93d8', bg: 'rgba(206, 147, 216, 0.26)', border: 'rgba(206, 147, 216, 0.60)' },
  { name: 'Tin Học',              code: 'TI',     accent: '#4dd0e1', bg: 'rgba(77, 208, 225, 0.25)',  border: 'rgba(77, 208, 225, 0.58)' },
  { name: 'Ngữ văn',              code: 'V',      accent: '#ffab91', bg: 'rgba(255, 171, 145, 0.26)', border: 'rgba(255, 171, 145, 0.60)' },
  { name: 'Sinh học',             code: 'SI',     accent: '#81c784', bg: 'rgba(129, 199, 132, 0.25)', border: 'rgba(129, 199, 132, 0.58)' },
  { name: 'Hóa học',              code: 'H',      accent: '#4db6ac', bg: 'rgba(77, 182, 172, 0.26)',  border: 'rgba(77, 182, 172, 0.60)' },
  { name: 'Hóa Chuyên đề',        code: 'HCĐHT',  accent: '#26a69a', bg: 'rgba(38, 166, 154, 0.30)',  border: 'rgba(38, 166, 154, 0.68)' },
  { name: 'Hóa Tăng cường',       code: 'H-TC',   accent: '#80cbc4', bg: 'rgba(128, 203, 196, 0.26)', border: 'rgba(128, 203, 196, 0.62)' },
  { name: 'Lý',                   code: 'L',      accent: '#ffd54f', bg: 'rgba(255, 213, 79, 0.24)',  border: 'rgba(255, 213, 79, 0.60)' },
  { name: 'Lý Chuyên đề',         code: 'LCĐHT',  accent: '#ffb74d', bg: 'rgba(255, 183, 77, 0.27)',  border: 'rgba(255, 183, 77, 0.65)' },
  { name: 'Lý Tăng cường',        code: 'L-TC',   accent: '#ffe082', bg: 'rgba(255, 224, 130, 0.24)', border: 'rgba(255, 224, 130, 0.60)' },
  { name: 'Lịch sử',              code: 'SU',     accent: '#e57373', bg: 'rgba(229, 115, 115, 0.26)', border: 'rgba(229, 115, 115, 0.60)' },
  { name: 'Stem',                 code: 'STEM',   accent: '#7986cb', bg: 'rgba(121, 134, 203, 0.28)', border: 'rgba(121, 134, 203, 0.62)' },
  { name: 'Giáo dục địa phương',  code: 'GDĐP',   accent: '#dce775', bg: 'rgba(220, 231, 117, 0.22)', border: 'rgba(220, 231, 117, 0.56)' },
  { name: 'Giáo dục thể chất',    code: 'GDTC',   accent: '#aed581', bg: 'rgba(174, 213, 129, 0.24)', border: 'rgba(174, 213, 129, 0.58)' },
  { name: 'Giáo dục quốc phòng',  code: 'QP',     accent: '#bcaaa4', bg: 'rgba(188, 170, 164, 0.25)', border: 'rgba(188, 170, 164, 0.58)' },
  { name: 'Chào cờ',              code: 'CC',     accent: '#90a4ae', bg: 'rgba(144, 164, 174, 0.26)', border: 'rgba(144, 164, 174, 0.58)' }
];

const SCHOOL_CUSTOM_SUBJECT_STYLE = {
  name: 'Giờ khác / Tự học',
  code: 'TỰ HỌC',
  isCustom: true,
  kind: 'self_study',
  accent: '#78dce8',
  bg: 'rgba(120, 220, 232, 0.22)',
  border: 'rgba(120, 220, 232, 0.56)'
};

const SCHOOL_PERIODS = [
  { id: 'cc', label: 'Chào cờ',     short: 'Chào cờ', session: 'Sáng',  startMin: 6 * 60 + 45,  endMin: 7 * 60 + 5,   onlyMonday: true },
  { id: 's1', label: 'Sáng Tiết 1', short: 'S-T1',    session: 'Sáng',  startMin: 7 * 60 + 5,   endMin: 7 * 60 + 50 },
  { id: 's2', label: 'Sáng Tiết 2', short: 'S-T2',    session: 'Sáng',  startMin: 8 * 60 + 10,  endMin: 8 * 60 + 55 },
  { id: 's3', label: 'Sáng Tiết 3', short: 'S-T3',    session: 'Sáng',  startMin: 9 * 60,       endMin: 9 * 60 + 45 },
  { id: 's4', label: 'Sáng Tiết 4', short: 'S-T4',    session: 'Sáng',  startMin: 9 * 60 + 55,  endMin: 10 * 60 + 40 },
  { id: 's5', label: 'Sáng Tiết 5', short: 'S-T5',    session: 'Sáng',  startMin: 10 * 60 + 45, endMin: 11 * 60 + 30 },
  { id: 'c1', label: 'Chiều Tiết 1',short: 'C-T1',    session: 'Chiều', startMin: 13 * 60 + 35, endMin: 14 * 60 + 20 },
  { id: 'c2', label: 'Chiều Tiết 2',short: 'C-T2',    session: 'Chiều', startMin: 14 * 60 + 25, endMin: 15 * 60 + 10 },
  { id: 'c3', label: 'Chiều Tiết 3',short: 'C-T3',    session: 'Chiều', startMin: 15 * 60 + 25, endMin: 16 * 60 + 10 },
  { id: 'c4', label: 'Chiều Tiết 4',short: 'C-T4',    session: 'Chiều', startMin: 16 * 60 + 15, endMin: 17 * 60 }
];

function getDefault12A2Schedule() {
  return {
    '1_cc': { name: 'Chào cờ' },
    '1_s1': { name: 'HĐTN' },
    '1_s2': { name: 'HĐTN' },
    '1_s3': { name: 'Toán' },
    '1_s4': { name: 'Tiếng Anh' },
    '1_s5': { name: 'Tiếng Anh' },
    '1_c1': { name: 'Tin Học' },
    '1_c2': { name: 'HĐTN' },
    '1_c3': { name: 'Ngữ văn' },
    '2_s1': { name: 'Anh văn bản ngữ' },
    '2_s2': { name: 'Ngữ văn' },
    '2_s3': { name: 'Ngữ văn' },
    '2_s4': { name: 'Sinh học' },
    '2_s5': { name: 'Hóa học' },
    '2_c1': { name: 'Lý Chuyên đề' },
    '2_c2': { name: 'Hóa Chuyên đề' },
    '3_s1': { name: 'Toán' },
    '3_s2': { name: 'Toán' },
    '3_s3': { name: 'Sinh học' },
    '3_s4': { name: 'Lịch sử' },
    '3_s5': { name: 'Stem' },
    '3_c1': { name: 'Tiếng Anh' },
    '3_c2': { name: 'Toán' },
    '4_s1': { name: 'Ngữ văn' },
    '4_s2': { name: 'Giáo dục địa phương' },
    '4_s3': { name: 'Lịch sử' },
    '4_s4': { name: 'Lý' },
    '4_s5': { name: 'Lý' },
    '4_c1': { name: 'Giáo dục thể chất' },
    '4_c2': { name: 'Giáo dục thể chất' },
    '5_s1': { name: 'Anh văn bản ngữ' },
    '5_s2': { name: 'Giáo dục quốc phòng' },
    '5_s3': { name: 'Toán Chuyên đề' },
    '5_s4': { name: 'Hóa học' },
    '5_s5': { name: 'Tin Học' }
  };
}

const TN_CONFIG = {
  toan: { p1Count: 12, p1Point: 0.25, p1Max: 3.0, p2Count: 4, p2Max: 4.0, p3Count: 6, p3Point: 0.5,  p3Max: 3.0 },
  ly:   { p1Count: 18, p1Point: 0.25, p1Max: 4.5, p2Count: 4, p2Max: 4.0, p3Count: 6, p3Point: 0.25, p3Max: 1.5 },
  hoa:  { p1Count: 18, p1Point: 0.25, p1Max: 4.5, p2Count: 4, p2Max: 4.0, p3Count: 6, p3Point: 0.25, p3Max: 1.5 }
};

const TF_SCORES = { 0: 0, 1: 0.1, 2: 0.25, 3: 0.5, 4: 1.0 };

const LEVELS = [
  { key: 'NB',  label: 'NB',  full: 'Nhận biết' },
  { key: 'TH',  label: 'TH',  full: 'Thông hiểu' },
  { key: 'VDT', label: 'VDT', full: 'Vận dụng thấp' },
  { key: 'VDC', label: 'VDC', full: 'Vận dụng cao' }
];

const DEFAULT_ERROR_REASONS = [
  'Tính nhầm',
  'Đọc sót đề',
  'Hiểu sai đề',
  'Thiếu thời gian',
  'Hổng kiến thức',
  'Bẫy lý thuyết',
  'Mất điểm trình bày'
];
const ALL_ERROR_REASONS = DEFAULT_ERROR_REASONS;
const ERROR_REASONS_HSG = DEFAULT_ERROR_REASONS;
const ERROR_REASONS_TN  = DEFAULT_ERROR_REASONS;
const ERROR_REASON_CHART_COLORS = [
  '#9f85f7', '#8ab4f8', '#f28b82', '#fdd663',
  '#81c995', '#f6aea9', '#78d9ec', '#c58af9'
];

function normalizeErrorReasonLabel(raw) {
  return String(raw || '').normalize('NFC').replace(/\s+/g, ' ').trim();
}

function normalizeErrorReasonsList(rawList) {
  if (!Array.isArray(rawList) || !rawList.length) return [...DEFAULT_ERROR_REASONS];
  const seen = new Set();
  const out = [];
  rawList.forEach(item => {
    const clean = normalizeErrorReasonLabel(item);
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(clean);
  });
  return out.length ? out : [...DEFAULT_ERROR_REASONS];
}
window.normalizeErrorReasonsList = normalizeErrorReasonsList;

const DURATION_PRESETS = [15, 30, 45, 50, 60, 75, 90, 120, 150, 180];
const STATUS_ORDER = ['backlog', 'todo', 'in_progress', 'done', 'canceled'];
const STATUS_SYMBOL = { backlog: '', todo: '', in_progress: '•', done: '✓', canceled: '×' };
const STATUS_LABELS = { backlog: 'Backlog', todo: 'Todo', in_progress: 'In Progress', done: 'Done', canceled: 'Canceled' };
const DAY_NAMES_SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const DAY_NAMES_FULL  = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];

// ================= STATE =================
const CAL_VIEW_MODE_KEY = 'studyos_cal_view_mode_v1';

function loadCalendarViewMode() {
  try {
    const v = localStorage.getItem(CAL_VIEW_MODE_KEY);
    return (v === 'day' || v === '3day' || v === 'week') ? v : 'week';
  } catch {
    return 'week';
  }
}

function saveCalendarViewMode(mode) {
  if (mode !== 'day' && mode !== '3day' && mode !== 'week') return;
  try {
    localStorage.setItem(CAL_VIEW_MODE_KEY, mode);
  } catch {}
}

let state = loadState();
let calendarViewMode = loadCalendarViewMode();
let calendarAnchorDate = startOfDay(new Date());
let currentWeekStart = getMonday(calendarAnchorDate);
let activePeekedKey = null;
let lastCalendarLayoutByDate = {};
let activeOverlapModalCtx = null;
let examFilterSubject = 'all';
let examFilterCategory = 'all';
let analyticsSubject = 'hsg';
let analyticsChartMode = 'split'; // 'split' | 'combined'
let analyticsErrSubject = 'all';
let analyticsErrCategory = 'all';
let draftScoring = null;
let draftTaskLinks = [];
let draftTaskAttachments = [];
let viewingTaskId = null;
let activeSchoolSlot = null;
let activeExamMasteryRef = null;
let activeExamHsgSyncRef = null;
let activeExamPresetCategoryId = '';

let trendChartInstances = [];
let chartReasons = null;
let chartLevels = null;

function normalizeTenschoolSettings(raw) {
  const def = {
    apiBaseUrl: '',
    defaultSubject: 'toan',
    durations: { test: 90, live: 120, session: 90 }
  };
  const r = raw && typeof raw === 'object' ? raw : {};
  const d = r.durations && typeof r.durations === 'object' ? r.durations : {};
  const clampDur = (v, fb) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(15, Math.min(360, Math.round(n))) : fb;
  };
  let apiBaseUrl = '';
  const trimmed = String(r.apiBaseUrl || '').trim().replace(/\/+$/, '');
  if (trimmed) {
    try {
      const u = new URL(trimmed);
      if (u.protocol === 'http:' || u.protocol === 'https:') {
        apiBaseUrl = `${u.origin}${u.pathname.replace(/\/+$/, '')}`;
      }
    } catch {}
  }
  return {
    apiBaseUrl,
    defaultSubject: r.defaultSubject === 'hsg' ? 'hsg' : 'toan',
    durations: {
      test: clampDur(d.test, def.durations.test),
      live: clampDur(d.live, def.durations.live),
      session: clampDur(d.session, def.durations.session)
    }
  };
}

function defaultState() {
  return {
    settings: {
      thptDate: '2027-06-11',
      showFixedTkb: true,
      showSchoolTkb: true,
      todayShowSchoolTkb: true,
      todayShowFixedTkb: true,
      migrated12A2: true,
      reminders: {
        enabled: true,
        defaultLeadMinutes: 15,
        soundEnabled: true,
        soundVolume: 65,
        schoolDefaultEnabled: false,
        notifyTasks: true,
        notifyFixedTkb: true
      },
      tenschoolConfig: normalizeTenschoolSettings(null),
      autoAiExtractOnExamSave: true
    },
    fixedTkb: [],
    schoolSchedule: getDefault12A2Schedule(),
    schoolDayTasks: {},
    examCategories: getDefaultExamCategories(),
    errorReasons: [...DEFAULT_ERROR_REASONS],
    tasks: [],
    goals: {},
    exams: []
  };
}

function getDefaultCategoryIdForSubject(sub, categories) {
  const cats = categories || state?.examCategories || getDefaultExamCategories();
  if (sub === 'hsg') {
    const hsgCat = cats.find(c => c.id === 'cat_hsg');
    if (hsgCat) return hsgCat.id;
  }
  const tsCat = cats.find(c => c.id === 'cat_truong_so');
  return tsCat ? tsCat.id : (cats[0]?.id || 'cat_truong_so');
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    const def = defaultState();

    const merged = {
      ...def,
      ...parsed,
      settings: {
        ...def.settings,
        ...(parsed.settings || {}),
        reminders: {
          ...def.settings.reminders,
          ...(parsed.settings?.reminders || {})
        },
        tenschoolConfig: normalizeTenschoolSettings(parsed.settings?.tenschoolConfig),
        autoAiExtractOnExamSave: parsed.settings?.autoAiExtractOnExamSave !== false
      },
      schoolSchedule: parsed.schoolSchedule || {},
      schoolDayTasks: parsed.schoolDayTasks || {},
      examCategories: (Array.isArray(parsed.examCategories) && parsed.examCategories.length)
        ? parsed.examCategories
        : getDefaultExamCategories(),
      errorReasons: normalizeErrorReasonsList(parsed.errorReasons)
    };

    if (!parsed.settings?.migrated12A2) {
      merged.fixedTkb = (merged.fixedTkb || []).filter(
        f => !(f.title || '').toLowerCase().includes('học trên trường')
      );
      merged.schoolSchedule = getDefault12A2Schedule();
      merged.settings.migrated12A2 = true;
    }

    // Tự động gán loại đề mặc định cho các đề cũ chưa có categoryId
    let changed = false;
    (merged.exams || []).forEach(ex => {
      if (!ex.categoryId) {
        ex.categoryId = getDefaultCategoryIdForSubject(ex.subject, merged.examCategories);
        changed = true;
      }
    });
    if (changed || !parsed.examCategories || !Array.isArray(parsed.errorReasons) || !parsed.errorReasons.length) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    }

    return merged;
  } catch {
    return defaultState();
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    showToast('Bộ nhớ trình duyệt gần đầy! Hãy gỡ bớt file đính kèm lớn hoặc dùng Link Google Drive.');
  }
}

function getExamCategoryObj(catId) {
  const found = (state.examCategories || []).find(c => c.id === catId);
  if (found) return found;
  return { id: 'uncat', name: 'Chưa phân loại', color: '#9aa0a6' };
}

// ================= VIETNAMESE IME HARDENING (CHỐNG LỖI GÕ VNI "DĐề") =================
const VNI_TEXT_INPUT_SELECTOR = 'input:not([type="password"]):not([type="date"]):not([type="number"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="hidden"]):not([type="range"]):not([type="color"]), textarea';

function applyVniInputAttrs(el) {
  if (!el || el.nodeType !== 1) return;
  if (!el.hasAttribute('autocomplete')) el.setAttribute('autocomplete', 'off');
  if (!el.hasAttribute('autocorrect')) el.setAttribute('autocorrect', 'off');
  if (!el.hasAttribute('autocapitalize')) el.setAttribute('autocapitalize', 'off');
  if (!el.hasAttribute('spellcheck')) el.setAttribute('spellcheck', 'false');
}

function hardenVietnameseTextInputs(root = document) {
  if (!root) return;
  if (root === document || root === document.documentElement) {
    document.querySelectorAll('form').forEach(f => {
      if (!f.hasAttribute('autocomplete')) f.setAttribute('autocomplete', 'off');
    });
    document.querySelectorAll(VNI_TEXT_INPUT_SELECTOR).forEach(applyVniInputAttrs);
    return;
  }
  if (root.nodeType !== 1) return;
  if (root.matches) {
    if (root.matches('form') && !root.hasAttribute('autocomplete')) {
      root.setAttribute('autocomplete', 'off');
    } else if (root.matches(VNI_TEXT_INPUT_SELECTOR)) {
      applyVniInputAttrs(root);
    }
  }
  if (root.querySelectorAll) {
    root.querySelectorAll('form').forEach(f => {
      if (!f.hasAttribute('autocomplete')) f.setAttribute('autocomplete', 'off');
    });
    root.querySelectorAll(VNI_TEXT_INPUT_SELECTOR).forEach(applyVniInputAttrs);
  }
}
window.hardenVietnameseTextInputs = hardenVietnameseTextInputs;

function bindImeSafeInput(el, handler, debounceMs = 180) {
  if (!el || typeof handler !== 'function') return;
  hardenVietnameseTextInputs(el);
  let composing = false;
  const timers = new WeakMap();

  const clearTargetTimer = (target) => {
    const key = target || el;
    const t = timers.get(key);
    if (t) {
      clearTimeout(t);
      timers.delete(key);
    }
  };

  el.addEventListener('compositionstart', (e) => {
    composing = true;
    clearTargetTimer(e.target);
  });

  el.addEventListener('compositionend', (e) => {
    composing = false;
    const target = e.target || el;
    clearTargetTimer(target);
    setTimeout(() => handler(e), 0);
  });

  el.addEventListener('focusout', () => {
    composing = false;
  });

  el.addEventListener('input', (e) => {
    if (composing || e.isComposing) return;
    const target = e.target || el;
    if (debounceMs > 0) {
      clearTargetTimer(target);
      const t = setTimeout(() => {
        timers.delete(target);
        handler(e);
      }, debounceMs);
      timers.set(target, t);
    } else {
      clearTargetTimer(target);
      handler(e);
    }
  });
}
window.bindImeSafeInput = bindImeSafeInput;

// ================= DYNAMIC MODAL STACK MANAGER (Z-INDEX 500+) =================
const StudyOSModalStack = (() => {
  const BASE_Z = 500;
  const STEP = 2;
  let openStack = [];
  let observer = null;
  let initialized = false;

  function isStackModal(el) {
    return Boolean(
      el &&
      el.nodeType === 1 &&
      el.classList &&
      el.classList.contains('modal-backdrop') &&
      !el.classList.contains('confirm-backdrop')
    );
  }

  function isOpenModal(el) {
    return isStackModal(el) && el.isConnected && !el.classList.contains('hidden');
  }

  function applyStackZIndices() {
    openStack.forEach((el, idx) => {
      const z = String(BASE_Z + idx * STEP);
      if (el.style.zIndex !== z) {
        el.style.zIndex = z;
      }
    });
  }

  function bringToFront(modalEl) {
    if (!isOpenModal(modalEl)) return;
    window.StudyOSMotion?.cancelAnimateClose?.(modalEl);
    openStack = openStack.filter(el => el !== modalEl && isOpenModal(el));
    openStack.push(modalEl);
    applyStackZIndices();
    document.body?.classList?.remove('mobile-menu-open');
  }

  function hideModalSmooth(modalEl, onDone) {
    if (!modalEl) {
      if (typeof onDone === 'function') onDone();
      return;
    }
    if (window.StudyOSMotion && typeof window.StudyOSMotion.animateClose === 'function') {
      window.StudyOSMotion.animateClose(modalEl, {
        durationMs: 160,
        onDone: () => {
          modalEl.classList.add('hidden');
          if (typeof onDone === 'function') onDone();
        }
      });
    } else {
      modalEl.classList.add('hidden');
      if (typeof onDone === 'function') onDone();
    }
  }

  function syncModalStack() {
    const nextStack = [];
    let changed = false;

    for (let i = 0; i < openStack.length; i++) {
      const el = openStack[i];
      if (isOpenModal(el)) {
        if (!nextStack.includes(el)) nextStack.push(el);
      } else {
        if (el && el.style && el.style.zIndex) el.style.zIndex = '';
        changed = true;
      }
    }

    document.querySelectorAll('.modal-backdrop:not(.confirm-backdrop)').forEach(el => {
      if (isOpenModal(el)) {
        if (!nextStack.includes(el)) {
          nextStack.push(el);
          changed = true;
          document.body?.classList?.remove('mobile-menu-open');
        }
      } else if (el.style && el.style.zIndex) {
        el.style.zIndex = '';
      }
    });

    openStack = nextStack;
    applyStackZIndices();
    return changed;
  }

  function getTopModal() {
    syncModalStack();
    return openStack.length ? openStack[openStack.length - 1] : null;
  }

  function closeModalElement(modalEl) {
    if (!modalEl) return false;
    const id = modalEl.id || '';
    if (id === 'modal-exam-detail' && typeof closeExamDetailModal === 'function') {
      closeExamDetailModal();
      return true;
    }

    const explicitCloseMap = {
      'modal-exam-cats': '#btn-close-exam-cats',
      'modal-error-reasons': '#btn-close-error-reasons',
      'modal-exam-detail': '#btn-close-exam-detail',
      'modal-pomo-labels': '#btn-close-pomo-labels',
      'modal-pomo-move-to-mastery': '#btn-close-pomo-move',
      'modal-mastery-subject': '#btn-close-mastery-subject',
      'modal-mastery-node-edit': '#btn-close-mn-edit',
      'modal-mastery-batch-exams': '#btn-close-batch-exams',
      'modal-exam-submit-bridge': '#btn-close-exam-bridge',
      'modal-resources': '#btn-close-res-modal',
      'modal-quick-clip': '#btn-close-clip-modal',
      'modal-reminder-settings': '#btn-close-reminder-settings',
      'modal-overlap-list': '#btn-close-overlap-list'
    };

    if (id) {
      const dataCloseBtn = modalEl.querySelector(`[data-close-modal="${id}"]`);
      if (dataCloseBtn) {
        dataCloseBtn.click();
        if (!modalEl.classList.contains('hidden') && !modalEl._studyosClosing) {
          hideModalSmooth(modalEl);
        }
        return true;
      }
      if (explicitCloseMap[id]) {
        const closeBtn = modalEl.querySelector(explicitCloseMap[id]);
        if (closeBtn) {
          closeBtn.click();
          if (!modalEl.classList.contains('hidden') && !modalEl._studyosClosing) {
            hideModalSmooth(modalEl);
          }
          return true;
        }
      }
    }

    hideModalSmooth(modalEl, () => {
      if (id === 'modal-exam') {
        activeExamMasteryRef = null;
        activeExamPresetCategoryId = '';
      }
    });
    return true;
  }

  function init() {
    if (initialized) {
      syncModalStack();
      return;
    }
    initialized = true;
    syncModalStack();

    if (typeof MutationObserver === 'function' && document.body) {
      observer = new MutationObserver((mutations) => {
        let needsSync = false;
        const newlyOpened = [];

        for (let i = 0; i < mutations.length; i++) {
          const m = mutations[i];
          if (m.type === 'attributes' && m.attributeName === 'class') {
            const target = m.target;
            if (isStackModal(target)) {
              if (!target.classList.contains('hidden')) {
                if (!openStack.includes(target)) newlyOpened.push(target);
              } else {
                needsSync = true;
              }
            }
          } else if (m.type === 'childList') {
            m.addedNodes.forEach(node => {
              if (node.nodeType !== 1) return;
              if (isStackModal(node) && !node.classList.contains('hidden')) {
                newlyOpened.push(node);
              } else if (node.querySelectorAll) {
                node.querySelectorAll('.modal-backdrop:not(.confirm-backdrop):not(.hidden)').forEach(el => {
                  newlyOpened.push(el);
                });
              }
              hardenVietnameseTextInputs(node);
            });
            if (m.removedNodes.length) needsSync = true;
          }
        }

        if (needsSync) syncModalStack();
        for (let j = 0; j < newlyOpened.length; j++) {
          bringToFront(newlyOpened[j]);
        }
      });

      observer.observe(document.body, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['class']
      });
    }

    // Fallback backdrop click-outside cho các modal tiêm động chưa tự gắn click ngoài
    document.addEventListener('click', (e) => {
      const target = e.target;
      if (isOpenModal(target)) {
        closeModalElement(target);
      }
    });

    // Chuẩn hóa phím Escape: chỉ đóng duy nhất modal trên cùng
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const confirmModal = document.getElementById('modal-confirm');
      if (confirmModal && !confirmModal.classList.contains('hidden')) {
        e.preventDefault();
        closeConfirm(false);
        return;
      }
      const topModal = getTopModal();
      if (topModal) {
        e.preventDefault();
        closeModalElement(topModal);
      }
    });
  }

  return {
    init,
    bringToFront,
    syncModalStack,
    getTopModal,
    closeModalElement,
    hideModalSmooth,
    getOpenStack: () => [...openStack]
  };
})();
window.StudyOSModalStack = StudyOSModalStack;

// ================= AUTO-INJECT UI (PENDING + EXAM CATEGORIES + MULTI-CHARTS) =================
function injectDynamicControls() {
  if (!document.getElementById('exam-sync-phase1-styles')) {
    const stEl = document.createElement('style');
    stEl.id = 'exam-sync-phase1-styles';
    stEl.textContent = `
      .exam-mastery-link-banner {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
        padding: 9px 12px;
        margin-bottom: 10px;
        border-radius: 10px;
        background: rgba(159, 133, 247, 0.14);
        border: 1px solid rgba(159, 133, 247, 0.42);
        color: var(--accent-hover, #c4b5fd);
        font-size: 12.5px;
        line-height: 1.4;
      }
      .exam-mastery-link-banner strong { color: var(--text-main, #eef0f6); }
      .exam-cat-ref-row {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
        margin-top: 5px;
      }
      .exam-cat-ref-row .cat-inline-wrap { margin-top: 0; }
      .exam-mastery-ref-badge {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        max-width: 190px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        padding: 2px 8px;
        border-radius: 99px;
        border: 1px solid rgba(159, 133, 247, 0.42);
        background: rgba(159, 133, 247, 0.14);
        color: var(--accent-hover, #c4b5fd);
        font-family: inherit;
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
        transition: border-color 0.15s, background 0.15s;
      }
      .exam-mastery-ref-badge:hover {
        border-color: var(--accent, #9f85f7);
        background: rgba(159, 133, 247, 0.24);
      }
      .analytics-card-highlight {
        border-color: var(--accent, #9f85f7) !important;
        box-shadow: 0 0 0 2px rgba(159, 133, 247, 0.45);
        transition: box-shadow 0.25s ease, border-color 0.25s ease;
      }
    `;
    document.head.appendChild(stEl);
  }

  // 1. Bảng luyện đề đã được hợp nhất vào tab Chuyên đề & Luyện đề (#view-mastery)

  // 2. Modal Thêm / Sửa đề thi: Banner nguồn sách + Loại đề + Chờ chấm
  const formExam = document.getElementById('form-exam');
  if (formExam && !document.getElementById('exam-mastery-link-banner')) {
    const banner = document.createElement('div');
    banner.id = 'exam-mastery-link-banner';
    banner.className = 'exam-mastery-link-banner hidden';
    const firstGrid = formExam.querySelector('.exam-top-grid');
    if (firstGrid) formExam.insertBefore(banner, firstGrid);
    else formExam.insertBefore(banner, formExam.firstChild);
  }

  const topGrid = document.querySelector('#form-exam .exam-top-grid');
  if (topGrid && !document.getElementById('exam-category-group')) {
    const catGroup = document.createElement('div');
    catGroup.id = 'exam-category-group';
    catGroup.className = 'form-group';
    catGroup.innerHTML = `
      <label>Loại đề (dùng để tách riêng biểu đồ phong độ)</label>
      <div class="exam-cat-row">
        <select id="exam-category"></select>
        <button type="button" class="btn-ghost btn-sm" id="btn-open-exam-cats">+ Quản lý loại đề</button>
      </div>`;
    topGrid.insertAdjacentElement('afterend', catGroup);
  }

  const scoreBanner = document.querySelector('#form-exam .score-banner');
  if (scoreBanner) {
    scoreBanner.id = 'exam-score-banner';
    const bannerLabel = scoreBanner.querySelector('.score-banner-label');
    if (bannerLabel && !document.getElementById('exam-est-compare-hint')) {
      const tag = document.createElement('span');
      tag.id = 'exam-est-compare-hint';
      tag.className = 'est-compare-tag hidden';
      bannerLabel.appendChild(tag);
    }

    if (!document.getElementById('pending-exam-bar')) {
      const bar = document.createElement('div');
      bar.id = 'pending-exam-bar';
      bar.className = 'pending-exam-bar';
      bar.innerHTML = `
        <label class="switch-label pending-switch-label">
          <input type="checkbox" id="exam-is-pending" />
          <span>⏳ Chưa có điểm (Chờ thầy sửa / Chưa có đáp án)</span>
        </label>
        <div class="est-score-wrap hidden" id="exam-est-score-wrap">
          <label for="exam-est-score">Tự ước lượng (tùy chọn):</label>
          <input type="number" step="0.1" min="0" max="20" id="exam-est-score" placeholder="VD: 8.5" />
        </div>`;
      scoreBanner.parentNode.insertBefore(bar, scoreBanner);
    }
  }

  // 3. Modal Quản lý Loại đề
  if (!document.getElementById('modal-exam-cats')) {
    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <div class="modal-backdrop hidden" id="modal-exam-cats">
        <div class="modal-box">
          <div class="modal-header">
            <h2>Quản lý Loại đề thi</h2>
            <button class="btn-icon" id="btn-close-exam-cats">✕</button>
          </div>
          <div class="modal-body">
            <form id="form-add-exam-cat" style="display:flex;gap:8px;align-items:center;">
              <input type="text" id="input-new-exam-cat" placeholder="VD: Đề thầy Đức, Sách thực chiến Hóa..." required style="flex:1;" />
              <button type="submit" class="btn-primary btn-sm">+ Thêm</button>
            </form>
            <div id="exam-cats-manage-list"></div>
          </div>
        </div>
      </div>`;
    document.body.appendChild(wrap.firstElementChild);
  }

  // 3A. Nút Quản lý Nguyên nhân mất điểm & Modal #modal-error-reasons
  const reasonsContainer = document.getElementById('exam-reasons-container');
  const reasonsGroup = reasonsContainer?.closest('.form-group');
  if (reasonsGroup && !document.getElementById('btn-open-error-reasons')) {
    const lbl = reasonsGroup.querySelector('label');
    if (lbl && !lbl.closest('.reason-label-row')) {
      const row = document.createElement('div');
      row.className = 'reason-label-row';
      lbl.parentNode.insertBefore(row, lbl);
      row.appendChild(lbl);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-ghost btn-sm';
      btn.id = 'btn-open-error-reasons';
      btn.textContent = '⚙ Quản lý';
      row.appendChild(btn);
    }
  }

  if (!document.getElementById('modal-error-reasons')) {
    const erWrap = document.createElement('div');
    erWrap.innerHTML = `
      <div class="modal-backdrop hidden" id="modal-error-reasons">
        <div class="modal-box">
          <div class="modal-header">
            <h2>Quản lý Nguyên nhân mất điểm</h2>
            <button type="button" class="btn-icon" id="btn-close-error-reasons" title="Đóng">✕</button>
          </div>
          <div class="modal-body">
            <p class="err-reasons-hint">Dùng chung cho tất cả các môn. Đổi tên sẽ cập nhật đồng bộ sang mọi đề cũ; Xóa vẫn giữ nguyên dữ liệu lịch sử trên các đề cũ.</p>
            <form id="form-add-error-reason" class="err-reason-add-form">
              <input type="text" id="input-new-error-reason" placeholder="VD: Quên điều kiện, Bấm nhầm máy tính..." autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" />
              <button type="submit" class="btn-primary btn-sm">+ Thêm</button>
            </form>
            <div id="error-reasons-manage-list" class="err-reasons-manage-list"></div>
            <div class="modal-footer err-reasons-footer">
              <button type="button" class="btn-ghost btn-sm" id="btn-reset-error-reasons">↺ Khôi phục mặc định</button>
              <div class="modal-footer-right">
                <button type="button" class="btn-primary btn-sm" id="btn-done-error-reasons">Xong</button>
              </div>
            </div>
          </div>
        </div>
      </div>`;
    document.body.appendChild(erWrap.firstElementChild);
  }

  // 3B. Modal Chi tiết Đề thi & Lỗi sai (#modal-exam-detail)
  if (!document.getElementById('modal-exam-detail')) {
    const edWrap = document.createElement('div');
    edWrap.innerHTML = `
      <div class="modal-backdrop hidden" id="modal-exam-detail">
        <div class="modal-box modal-lg exam-detail-modal-box">
          <div class="modal-header ed-modal-header">
            <div class="ed-header-main">
              <h2 id="ed-modal-title">Chi tiết đề thi</h2>
              <div class="ed-meta-row" id="ed-meta-row"></div>
            </div>
            <button type="button" class="btn-icon" id="btn-close-exam-detail" title="Đóng">✕</button>
          </div>
          <div class="modal-body ed-modal-body" id="exam-detail-body"></div>
          <div class="modal-footer ed-modal-footer" id="exam-detail-footer"></div>
        </div>
      </div>`;
    document.body.appendChild(edWrap.firstElementChild);
  }
  bindExamDetailModalEvents();

  // 4. Nâng cấp khu vực Biểu đồ phong độ (Tab Analytics)
  const chartsLayout = document.querySelector('#view-analytics .charts-layout');
  const oldTrendCard = document.querySelector('#view-analytics .chart-card.full-width');
  if (chartsLayout && oldTrendCard && !document.getElementById('analytics-trend-grid')) {
    const topBar = document.createElement('div');
    topBar.className = 'analytics-top-bar';
    topBar.style.gridColumn = '1 / -1';
    topBar.innerHTML = `
      <div class="filter-bar compact" id="analytics-subject-pills">
        <button class="filter-pill active" data-subject="hsg">HSG Toán (/20)</button>
        <button class="filter-pill" data-subject="toan">Toán TN (/10)</button>
        <button class="filter-pill" data-subject="ly">Vật lí (/10)</button>
        <button class="filter-pill" data-subject="hoa">Hóa học (/10)</button>
      </div>
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <div class="analytics-mode-switch" id="analytics-mode-switch">
          <button type="button" class="analytics-mode-btn active" data-chart-mode="split">Tách riêng từng loại đề</button>
          <button type="button" class="analytics-mode-btn" data-chart-mode="combined">Gộp so sánh</button>
        </div>
        <button type="button" class="btn-ghost btn-sm" id="btn-analytics-manage-cats">⚙ Loại đề</button>
      </div>`;

    const trendGrid = document.createElement('div');
    trendGrid.id = 'analytics-trend-grid';
    trendGrid.className = 'analytics-trend-grid';

    const errToolbar = document.createElement('div');
    errToolbar.className = 'analytics-err-toolbar';
    errToolbar.innerHTML = `
      <h3>Phân tích nguyên nhân & mức độ lỗi sai</h3>
      <div class="analytics-err-filters">
        <select id="analytics-err-sub-filter" class="select-control">
          <option value="all">Tất cả môn</option>
          <option value="hsg">HSG Toán</option>
          <option value="toan">Toán TN</option>
          <option value="ly">Vật lí</option>
          <option value="hoa">Hóa học</option>
        </select>
        <select id="analytics-err-cat-filter" class="select-control"></select>
      </div>`;

    chartsLayout.insertBefore(topBar, oldTrendCard);
    chartsLayout.insertBefore(trendGrid, oldTrendCard);
    chartsLayout.insertBefore(errToolbar, oldTrendCard);
    oldTrendCard.remove();
  }

  refreshCategorySelects();
}

function updateExamMasteryLinkBanner() {
  let banner = document.getElementById('exam-mastery-link-banner');
  if (!banner) {
    const formExam = document.getElementById('form-exam');
    if (!formExam) return;
    banner = document.createElement('div');
    banner.id = 'exam-mastery-link-banner';
    banner.className = 'exam-mastery-link-banner hidden';
    const firstGrid = formExam.querySelector('.exam-top-grid');
    if (firstGrid) formExam.insertBefore(banner, firstGrid);
    else formExam.insertBefore(banner, formExam.firstChild);
  }
  if (!activeExamMasteryRef || (!activeExamMasteryRef.nodeId && !(activeExamMasteryRef.createInSet && activeExamMasteryRef.setNodeId))) {
    banner.classList.add('hidden');
    banner.innerHTML = '';
    return;
  }
  const M = window.StudyOSMastery;
  if (activeExamMasteryRef.createInSet && activeExamMasteryRef.setNodeId) {
    let setLabel = activeExamMasteryRef.setName || '';
    if (M && typeof M.findNode === 'function') {
      const setHit = M.findNode(activeExamMasteryRef.setNodeId, activeExamMasteryRef.subjectId);
      if (setHit?.node?.name) setLabel = setHit.node.name;
    }
    banner.innerHTML = `<span>📘 Sẽ tự động thêm vào Bộ đề: <strong>${escapeHtml(setLabel || 'Bộ đề đã chọn')}</strong></span>`;
    banner.classList.remove('hidden');
    return;
  }
  let detailLabel = '';
  if (M && typeof M.findNode === 'function') {
    const hit = M.findNode(activeExamMasteryRef.nodeId, activeExamMasteryRef.subjectId);
    const setHit = activeExamMasteryRef.setNodeId
      ? M.findNode(activeExamMasteryRef.setNodeId, activeExamMasteryRef.subjectId)
      : null;
    if (hit?.node?.name) {
      detailLabel = setHit?.node?.name && setHit.node.id !== hit.node.id
        ? `${setHit.node.name} › ${hit.node.name}`
        : hit.node.name;
    }
  }
  banner.innerHTML = `<span>📘 Đang lưu điểm cho mục trong Bản đồ Chuyên đề${detailLabel ? `: <strong>${escapeHtml(detailLabel)}</strong>` : ''}</span>`;
  banner.classList.remove('hidden');
}

function refreshCategorySelects() {
  const cats = state.examCategories || [];

  // 1. Dropdown trong Modal Đề thi
  const modalSel = document.getElementById('exam-category');
  if (modalSel) {
    const prev = modalSel.value;
    modalSel.innerHTML = cats.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
    if (prev && cats.some(c => c.id === prev)) modalSel.value = prev;
  }

  // 2. Dropdown lọc ở Lịch sử đề trong Tab Chuyên đề & Luyện đề
  const mhCatSel = document.getElementById('mh-category-filter');
  if (mhCatSel) {
    const prevMh = mhCatSel.value || 'all';
    mhCatSel.innerHTML = `<option value="all">Tất cả loại đề</option>` +
      cats.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
    mhCatSel.value = cats.some(c => c.id === prevMh) ? prevMh : 'all';
  }

  // 3. Dropdown lọc lỗi sai ở Tab Analytics
  const errCatSel = document.getElementById('analytics-err-cat-filter');
  if (errCatSel) {
    errCatSel.innerHTML = `<option value="all">Tất cả loại đề</option>` +
      cats.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
    errCatSel.value = cats.some(c => c.id === analyticsErrCategory) ? analyticsErrCategory : 'all';
    analyticsErrCategory = errCatSel.value;
  }
}
window.refreshCategorySelects = refreshCategorySelects;

let activeMergeExamCatId = null;

function normalizeCatCompare(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractExamNumberFromTitle(str) {
  const s = String(str || '').normalize('NFC').trim();
  if (!s) return null;
  const m1 = s.match(/(?:đề|de|test|bài|bai)\s*(?:số|so|thi|thử|thu|minh\s*họa|minh\s*hoa)?\s*#?\s*0*(\d{1,3})\b/i);
  if (m1) return parseInt(m1[1], 10);
  const m2 = s.match(/\b0*(\d{1,3})\s*$/);
  if (m2) return parseInt(m2[1], 10);
  return null;
}

function suggestMergeTargetCatId(sourceCatId) {
  const cats = (state.examCategories || []).filter(c => c && c.id !== sourceCatId);
  if (!cats.length) return '';
  const srcCat = (state.examCategories || []).find(c => c && c.id === sourceCatId);
  const srcTokens = new Set(normalizeCatCompare(srcCat?.name).split(' ').filter(w => w.length >= 2));
  let bestId = cats[0].id;
  let bestScore = -1;
  cats.forEach(c => {
    const tokens = normalizeCatCompare(c.name).split(' ').filter(w => w.length >= 2);
    let score = 0;
    tokens.forEach(t => { if (srcTokens.has(t)) score += 2; });
    if (c.masterySetNodeId) score += 1;
    if (score > bestScore) {
      bestScore = score;
      bestId = c.id;
    }
  });
  return bestId;
}

function findMasterySetForCategory(catId) {
  const M = window.StudyOSMastery;
  if (!M || !catId) return null;
  const cat = (state.examCategories || []).find(c => c && c.id === catId);
  if (cat && cat.masterySetNodeId) {
    const hit = M.findNode(cat.masterySetNodeId, cat.masterySubjectId || undefined);
    if (hit) return { subjectId: hit.subject.id, setNode: hit.node };
  }
  const subjects = M.getSubjects();
  for (let i = 0; i < subjects.length; i++) {
    let foundSet = null;
    M.walkSubject(subjects[i], (node) => {
      if (!foundSet && node.examCategoryId === catId) {
        foundSet = { subjectId: subjects[i].id, setNode: node };
      }
    });
    if (foundSet) return foundSet;
  }
  return null;
}

function mergeExamCategories(sourceCatId, targetCatId, opts = {}) {
  const cats = state.examCategories || [];
  const srcCat = cats.find(c => c && c.id === sourceCatId);
  const dstCat = cats.find(c => c && c.id === targetCatId);
  if (!srcCat || !dstCat || sourceCatId === targetCatId) {
    return { ok: false, reason: 'INVALID_CATEGORIES' };
  }

  const autoLinkMastery = opts.autoLinkMastery !== false;
  const M = window.StudyOSMastery;
  const targetSetInfo = autoLinkMastery ? findMasterySetForCategory(targetCatId) : null;
  const targetExamChildren = targetSetInfo
    ? (Array.isArray(targetSetInfo.setNode.subtopics) ? targetSetInfo.setNode.subtopics : []).filter(n => n && n.nodeKind === 'exam')
    : [];

  let movedCount = 0;
  let linkedCount = 0;

  (state.exams || []).forEach(ex => {
    if (!ex || ex.categoryId !== sourceCatId) return;
    ex.categoryId = targetCatId;
    movedCount++;

    if (targetSetInfo && M && targetExamChildren.length) {
      const exNorm = normalizeCatCompare(ex.name);
      const exNum = extractExamNumberFromTitle(ex.name);
      const alreadyLinkedHere = ex.masteryRef && ex.masteryRef.setNodeId === targetSetInfo.setNode.id;
      if (!alreadyLinkedHere) {
        let matchedChild = targetExamChildren.find(ch => {
          if (ch.examId && ch.examId !== ex.id) return false;
          const chNorm = normalizeCatCompare(ch.name);
          return chNorm && (exNorm === chNorm || exNorm.endsWith(chNorm));
        });
        if (!matchedChild && exNum !== null) {
          matchedChild = targetExamChildren.find(ch => {
            if (ch.examId && ch.examId !== ex.id) return false;
            return extractExamNumberFromTitle(ch.name) === exNum;
          });
        }
        if (matchedChild) {
          ex.masteryRef = {
            subjectId: targetSetInfo.subjectId,
            nodeId: matchedChild.id,
            setNodeId: targetSetInfo.setNode.id
          };
          M.syncExamToMasteryNode(ex, { skipSave: true, source: 'exam-cat-merge' });
          linkedCount++;
        }
      }
    }
  });

  state.examCategories = cats.filter(c => c.id !== sourceCatId);
  M?.clearCategoryReferences?.(sourceCatId, { skipSave: true, source: 'exam-cat-merge' });
  if (examFilterCategory === sourceCatId) examFilterCategory = targetCatId;
  if (analyticsErrCategory === sourceCatId) analyticsErrCategory = targetCatId;

  saveState();
  refreshCategorySelects();
  renderManageExamCatsList();
  renderExamsTable();
  renderAnalytics();
  window.dispatchEvent(new CustomEvent('studyos:synced'));

  return { ok: true, movedCount, linkedCount, sourceName: srcCat.name, targetName: dstCat.name };
}
window.mergeExamCategories = mergeExamCategories;

function renderManageExamCatsList() {
  const wrap = document.getElementById('exam-cats-manage-list');
  if (!wrap) return;
  const cats = state.examCategories || [];
  if (!cats.length) {
    wrap.innerHTML = `<div style="padding:14px;text-align:center;color:var(--text-dim);">Chưa có loại đề nào.</div>`;
    return;
  }
  if (activeMergeExamCatId && !cats.some(c => c.id === activeMergeExamCatId)) {
    activeMergeExamCatId = null;
  }
  wrap.innerHTML = cats.map(c => {
    const count = state.exams.filter(e => e.categoryId === c.id).length;
    const isMerging = activeMergeExamCatId === c.id;
    let mergePanelHtml = '';
    if (isMerging && cats.length > 1) {
      const otherCats = cats.filter(x => x.id !== c.id);
      const suggestedId = suggestMergeTargetCatId(c.id);
      mergePanelHtml = `
        <div class="cat-merge-panel">
          <div class="cat-merge-title">Gộp <strong>${count} đề</strong> từ "${escapeHtml(c.name)}" sang loại đề:</div>
          <select class="cat-merge-target-select" data-merge-target-for="${c.id}">
            ${otherCats.map(oc => `<option value="${oc.id}" ${oc.id === suggestedId ? 'selected' : ''}>${escapeHtml(oc.name)}${oc.masterySetNodeId ? ' (📘 Bộ đề Chuyên đề)' : ''}</option>`).join('')}
          </select>
          <label class="cat-merge-check">
            <input type="checkbox" data-merge-autolink-for="${c.id}" checked />
            <span>Tự khớp & liên kết điểm vào Bộ đề trong Tab Chuyên đề (nếu trùng số đề)</span>
          </label>
          <div class="cat-merge-actions">
            <button type="button" class="btn-ghost btn-sm" data-cancel-merge-cat>Hủy</button>
            <button type="button" class="btn-primary btn-sm" data-confirm-merge-cat="${c.id}">✓ Gộp & Xóa loại đề cũ</button>
          </div>
        </div>`;
    }
    return `
      <div class="cat-manage-item">
        <div class="cat-manage-row">
          <span class="cat-dot" style="background:${c.color};width:10px;height:10px;"></span>
          <span style="flex:1;font-weight:500;min-width:0;word-break:break-word;">${escapeHtml(c.name)}</span>
          <span style="font-size:12px;color:var(--text-dim);white-space:nowrap;">${count} đề</span>
          ${cats.length > 1 ? `<button type="button" class="btn-ghost btn-xs" data-merge-exam-cat="${c.id}" title="Gộp các đề sang loại đề khác và xóa loại này">🔀 Gộp</button>` : ''}
          ${cats.length > 1 ? `<button type="button" class="btn-icon danger-icon" data-del-exam-cat="${c.id}" title="Xóa loại đề">✕</button>` : ''}
        </div>
        ${mergePanelHtml}
      </div>`;
  }).join('');
}

function openManageExamCatsModal() {
  activeMergeExamCatId = null;
  renderManageExamCatsList();
  document.getElementById('modal-exam-cats').classList.remove('hidden');
}
window.openManageExamCatsModal = openManageExamCatsModal;

// ================= QUẢN LÝ NGUYÊN NHÂN MẤT ĐIỂM (CHUNG MỌI MÔN) =================
let editingErrorReasonIdx = null;

function getErrorReasons() {
  if (!state || typeof state !== 'object') return [...DEFAULT_ERROR_REASONS];
  if (!Array.isArray(state.errorReasons) || !state.errorReasons.length) {
    state.errorReasons = [...DEFAULT_ERROR_REASONS];
  }
  return [...state.errorReasons];
}
window.getErrorReasons = getErrorReasons;

function getAllKnownErrorReasons() {
  const list = getErrorReasons();
  const seen = new Set(list);
  (state?.exams || []).forEach(ex => {
    (ex?.reasons || []).forEach(r => {
      const clean = normalizeErrorReasonLabel(r);
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        list.push(clean);
      }
    });
  });
  return list;
}
window.getAllKnownErrorReasons = getAllKnownErrorReasons;

function getActiveExamModalReasons(renamedMap = null) {
  const wrap = document.getElementById('exam-reasons-container');
  if (!wrap) return [];
  const out = [];
  const seen = new Set();
  wrap.querySelectorAll('.reason-chip-btn.active').forEach(btn => {
    let val = normalizeErrorReasonLabel(btn.dataset.reason);
    if (renamedMap && val === renamedMap.from) val = renamedMap.to;
    if (val && !seen.has(val)) {
      seen.add(val);
      out.push(val);
    }
  });
  return out;
}

function syncAfterErrorReasonsChange(detail = {}) {
  const renamedMap = detail?.renamed || null;
  const activeReasons = getActiveExamModalReasons(renamedMap);
  const sub = document.getElementById('exam-subject')?.value || 'hsg';
  renderReasonChips(sub, activeReasons);
  renderManageErrorReasonsList();
  renderAnalytics();
  renderExamsTable();
  window.dispatchEvent(new CustomEvent('studyos:error-reasons-changed', { detail }));
}

function addErrorReason(rawName) {
  const name = normalizeErrorReasonLabel(rawName);
  if (!name) return { ok: false, reason: 'EMPTY' };
  const list = getErrorReasons();
  if (list.some(r => r.toLowerCase() === name.toLowerCase())) {
    return { ok: false, reason: 'DUPLICATE' };
  }
  list.push(name);
  state.errorReasons = list;
  editingErrorReasonIdx = null;
  saveState();
  syncAfterErrorReasonsChange({ action: 'add', name });
  return { ok: true, name, errorReasons: [...list] };
}

function renameErrorReason(index, rawNewName) {
  const list = getErrorReasons();
  if (!Number.isInteger(index) || index < 0 || index >= list.length) {
    return { ok: false, reason: 'NOT_FOUND' };
  }
  const oldName = list[index];
  const newName = normalizeErrorReasonLabel(rawNewName);
  if (!newName) return { ok: false, reason: 'EMPTY' };
  if (oldName === newName) {
    editingErrorReasonIdx = null;
    renderManageErrorReasonsList();
    return { ok: true, unchanged: true, oldName, newName };
  }
  if (list.some((r, i) => i !== index && r.toLowerCase() === newName.toLowerCase())) {
    return { ok: false, reason: 'DUPLICATE' };
  }
  list[index] = newName;
  state.errorReasons = list;

  let updatedExams = 0;
  (state.exams || []).forEach(ex => {
    if (!Array.isArray(ex.reasons) || !ex.reasons.includes(oldName)) return;
    const nextReasons = [];
    const seen = new Set();
    ex.reasons.forEach(r => {
      const mapped = r === oldName ? newName : r;
      if (mapped && !seen.has(mapped)) {
        seen.add(mapped);
        nextReasons.push(mapped);
      }
    });
    ex.reasons = nextReasons;
    updatedExams++;
  });

  editingErrorReasonIdx = null;
  saveState();
  syncAfterErrorReasonsChange({
    action: 'rename',
    renamed: { from: oldName, to: newName },
    updatedExams
  });
  return { ok: true, oldName, newName, updatedExams };
}

function moveErrorReason(index, direction) {
  const list = getErrorReasons();
  const delta = (direction === 'up' || direction === -1) ? -1 : 1;
  const targetIdx = index + delta;
  if (!Number.isInteger(index) || index < 0 || index >= list.length || targetIdx < 0 || targetIdx >= list.length) {
    return { ok: false, reason: 'OUT_OF_RANGE' };
  }
  const tmp = list[index];
  list[index] = list[targetIdx];
  list[targetIdx] = tmp;
  state.errorReasons = list;
  editingErrorReasonIdx = null;
  saveState();
  syncAfterErrorReasonsChange({ action: 'move', from: index, to: targetIdx });
  return { ok: true, errorReasons: [...list] };
}

function deleteErrorReason(index) {
  const list = getErrorReasons();
  if (!Number.isInteger(index) || index < 0 || index >= list.length) {
    return { ok: false, reason: 'NOT_FOUND' };
  }
  if (list.length <= 1) {
    return { ok: false, reason: 'LAST_ITEM' };
  }
  const removed = list[index];
  list.splice(index, 1);
  state.errorReasons = list;
  editingErrorReasonIdx = null;
  saveState();
  syncAfterErrorReasonsChange({ action: 'delete', name: removed });
  return { ok: true, removed, errorReasons: [...list] };
}

function resetErrorReasonsToDefault() {
  state.errorReasons = [...DEFAULT_ERROR_REASONS];
  editingErrorReasonIdx = null;
  saveState();
  syncAfterErrorReasonsChange({ action: 'reset' });
  return { ok: true, errorReasons: [...state.errorReasons] };
}

function renderManageErrorReasonsList() {
  const wrap = document.getElementById('error-reasons-manage-list');
  if (!wrap) return;
  const list = getErrorReasons();
  if (!list.length) {
    wrap.innerHTML = `<div style="padding:14px;text-align:center;color:var(--text-dim);">Chưa có nguyên nhân mất điểm nào.</div>`;
    return;
  }
  const counts = {};
  (state.exams || []).forEach(ex => {
    (ex.reasons || []).forEach(r => {
      counts[r] = (counts[r] || 0) + 1;
    });
  });

  wrap.innerHTML = list.map((r, idx) => {
    const count = counts[r] || 0;
    const isEditing = editingErrorReasonIdx === idx;
    if (isEditing) {
      return `
        <div class="err-reason-manage-row is-editing">
          <div class="err-reason-edit-row">
            <input type="text" class="err-reason-edit-input" data-edit-err-input="${idx}" value="${escapeHtml(r)}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" />
            <div class="err-reason-edit-actions">
              <button type="button" class="btn-primary btn-sm" data-save-err-reason="${idx}">✓ Lưu</button>
              <button type="button" class="btn-ghost btn-sm" data-cancel-err-reason="${idx}">Hủy</button>
            </div>
          </div>
        </div>`;
    }
    return `
      <div class="err-reason-manage-row">
        <span class="err-reason-name">${escapeHtml(r)}</span>
        <span class="err-reason-count">${count} đề</span>
        <div class="err-reason-actions">
          <button type="button" class="btn-icon err-reason-move-btn" data-move-err-reason="${idx}|up" title="Đưa lên" ${idx === 0 ? 'disabled' : ''}>▲</button>
          <button type="button" class="btn-icon err-reason-move-btn" data-move-err-reason="${idx}|down" title="Đưa xuống" ${idx === list.length - 1 ? 'disabled' : ''}>▼</button>
          <button type="button" class="btn-icon" data-edit-err-reason="${idx}" title="Đổi tên (đồng bộ các đề cũ)">✎</button>
          ${list.length > 1 ? `<button type="button" class="btn-icon danger-icon" data-del-err-reason="${idx}" title="Xóa khỏi danh sách chọn nhanh (giữ lịch sử đề cũ)">✕</button>` : ''}
        </div>
      </div>`;
  }).join('');

  hardenVietnameseTextInputs(wrap);
  if (editingErrorReasonIdx !== null) {
    const inp = wrap.querySelector(`[data-edit-err-input="${editingErrorReasonIdx}"]`);
    if (inp) {
      inp.focus();
      const len = inp.value.length;
      inp.setSelectionRange?.(len, len);
    }
  }
}

function openManageErrorReasonsModal() {
  editingErrorReasonIdx = null;
  renderManageErrorReasonsList();
  const modal = document.getElementById('modal-error-reasons');
  if (modal) {
    modal.classList.remove('hidden');
    hardenVietnameseTextInputs(modal);
  }
}
window.openManageErrorReasonsModal = openManageErrorReasonsModal;

window.StudyOSErrorReasons = {
  DEFAULT_ERROR_REASONS: [...DEFAULT_ERROR_REASONS],
  normalizeErrorReasonLabel,
  normalizeErrorReasonsList,
  getErrorReasons,
  getAllKnownErrorReasons,
  addErrorReason,
  renameErrorReason,
  moveErrorReason,
  deleteErrorReason,
  resetErrorReasonsToDefault,
  openManageErrorReasonsModal
};

// ================= CUSTOM CONFIRM DIALOG =================
let confirmResolver = null;

function askConfirm({ title = 'Xác nhận thao tác', message = 'Bạn có chắc chắn muốn thực hiện?', confirmText = 'Xác nhận', danger = false } = {}) {
  return new Promise((resolve) => {
    confirmResolver = resolve;
    document.getElementById('confirm-title').textContent = title;
    document.getElementById('confirm-message').textContent = message;
    const okBtn = document.getElementById('btn-confirm-ok');
    okBtn.textContent = confirmText;
    okBtn.classList.toggle('danger-solid', Boolean(danger));
    const modal = document.getElementById('modal-confirm');
    window.StudyOSMotion?.cancelAnimateClose?.(modal);
    modal.classList.remove('hidden');
  });
}

function closeConfirm(result) {
  const modal = document.getElementById('modal-confirm');
  if (confirmResolver) {
    const fn = confirmResolver;
    confirmResolver = null;
    fn(result);
  }
  StudyOSModalStack.hideModalSmooth(modal);
}

// ================= UTILITIES =================
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function formatDateISO(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseDateISO(str) {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function formatDateVN(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function startOfDay(date) {
  const d = (date instanceof Date && !isNaN(date.getTime())) ? date : new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function getMonday(date) {
  const d = startOfDay(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

function addDays(date, n) {
  const d = startOfDay(date);
  d.setDate(d.getDate() + n);
  return d;
}

function setCalendarAnchor(dateObj) {
  const d = startOfDay(dateObj);
  calendarAnchorDate = d;
  currentWeekStart = getMonday(d);
  return d;
}

function getCalendarVisibleDates() {
  if (calendarViewMode === 'day') {
    return [startOfDay(calendarAnchorDate)];
  }
  if (calendarViewMode === '3day') {
    return [
      startOfDay(calendarAnchorDate),
      addDays(calendarAnchorDate, 1),
      addDays(calendarAnchorDate, 2)
    ];
  }
  const weekDates = [];
  for (let i = 0; i < 7; i++) weekDates.push(addDays(currentWeekStart, i));
  return weekDates;
}

function resetCalendarHorizontalScroll() {
  const daysHeader = document.getElementById('cal-days-header');
  const goalsRow = document.getElementById('cal-goals-row');
  const gridScroll = document.getElementById('cal-grid-scroll');
  if (daysHeader) daysHeader.scrollLeft = 0;
  if (goalsRow) goalsRow.scrollLeft = 0;
  if (gridScroll) gridScroll.scrollLeft = 0;
}

function scrollMobileWeekToDate(isoDate) {
  if (typeof window === 'undefined' || window.innerWidth > 960 || calendarViewMode !== 'week') return;
  const daysHeader = document.getElementById('cal-days-header');
  const goalsRow = document.getElementById('cal-goals-row');
  const gridScroll = document.getElementById('cal-grid-scroll');
  if (!gridScroll) return;
  const col = gridScroll.querySelector(`.cal-col[data-col-date="${isoDate}"]`);
  if (!col) return;
  const targetLeft = Math.max(0, col.offsetLeft - 48);
  gridScroll.scrollLeft = targetLeft;
  if (daysHeader) daysHeader.scrollLeft = targetLeft;
  if (goalsRow) goalsRow.scrollLeft = targetLeft;
}

function minToTimeStr(m) {
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function formatBytes(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function normalizeUrl(raw = '') {
  const s = raw.trim();
  if (!s) return '';
  return /^https?:\/\//i.test(s) ? s : `https://${s}`;
}

function getTaskLinks(task) {
  if (!task) return [];
  if (Array.isArray(task.lessonLinks) && task.lessonLinks.length) return task.lessonLinks;
  if (task.lessonLink && task.lessonLink.trim()) {
    return [{ id: 'legacy', title: '', url: task.lessonLink.trim() }];
  }
  return [];
}

function openAttachmentInNewTab(att) {
  try {
    const [meta, b64] = (att.dataUrl || '').split(',');
    if (!b64) return showToast('Không thể mở tệp này.');
    const mime = att.type || (meta.match(/:(.*?);/) || [])[1] || 'application/octet-stream';
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const blob = new Blob([bytes], { type: mime });
    const blobUrl = URL.createObjectURL(blob);
    window.open(blobUrl, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
  } catch {
    showToast('Không thể mở xem trực tiếp file này.');
  }
}

function parseFlexibleTime(str) {
  if (!str) return null;
  let s = String(str).trim().toLowerCase().replace(/\s+/g, '');
  const isPM = s.endsWith('pm');
  const isAM = s.endsWith('am');
  s = s.replace(/(am|pm)$/i, '');

  let h = null;
  let m = 0;

  if (/^\d{1,2}[:hg.]\d{1,2}$/.test(s)) {
    const parts = s.split(/[:hg.]/);
    h = parseInt(parts[0], 10);
    m = parseInt(parts[1], 10);
  } else if (/^\d{3,4}$/.test(s)) {
    const num = s.padStart(4, '0');
    h = parseInt(num.slice(0, 2), 10);
    m = parseInt(num.slice(2, 4), 10);
  } else if (/^\d{1,2}[hg]?$/.test(s)) {
    h = parseInt(s.replace(/[hg]/g, ''), 10);
    m = 0;
  } else {
    return null;
  }

  if (isPM && h < 12) h += 12;
  if (isAM && h === 12) h = 0;

  if (Number.isNaN(h) || Number.isNaN(m) || m < 0 || m > 59 || h < 0 || h > 24) return null;
  if (h === 24 && m > 0) return null;

  const total = h * 60 + m;
  if (total < START_MIN || total > END_MIN) return null;
  return total;
}

function getSchoolSubjectStyle(name = '') {
  const clean = String(name || '').trim().toLowerCase();
  const found = SCHOOL_SUBJECTS_CATALOG.find(
    s => s.name.toLowerCase() === clean || s.code.toLowerCase() === clean
  );
  if (found) return { ...found, isCustom: false, kind: 'default' };
  return { ...SCHOOL_CUSTOM_SUBJECT_STYLE };
}

function showToast(msg, opts) {
  if (window.StudyOSMotion && typeof window.StudyOSMotion.toast === 'function') {
    return window.StudyOSMotion.toast(msg, opts);
  }
  const el = document.getElementById('toast');
  if (!el) return null;
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.add('hidden'), Number(opts?.durationMs) || 2800);
  return el;
}

// ================= COMBOBOXES =================
function initTimeCombos() {
  document.querySelectorAll('[data-time-combo]').forEach(wrapper => {
    const kind = wrapper.dataset.timeCombo;
    const input = wrapper.querySelector('.time-combo-input');
    const dropdown = wrapper.querySelector('.time-combo-dropdown');

    const times = [];
    for (let m = START_MIN; m <= END_MIN; m += 15) {
      if (kind === 'start' && m === END_MIN) continue;
      if (kind === 'end' && m === START_MIN) continue;
      times.push(m);
    }

    function openDropdown() {
      const currentMin = parseFlexibleTime(input.value);
      dropdown.innerHTML = times.map(m => {
        const str = minToTimeStr(m);
        const isSel = currentMin !== null && Math.abs(currentMin - m) < 8;
        return `<div class="time-combo-opt ${isSel ? 'selected' : ''}" data-val="${str}">${str}</div>`;
      }).join('');
      dropdown.classList.remove('hidden');
      const selEl = dropdown.querySelector('.selected');
      if (selEl) dropdown.scrollTop = Math.max(0, selEl.offsetTop - 75);
    }

    input.addEventListener('focus', () => { input.select(); openDropdown(); });
    input.addEventListener('click', () => { if (dropdown.classList.contains('hidden')) openDropdown(); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const parsed = parseFlexibleTime(input.value);
        if (parsed !== null) {
          input.value = minToTimeStr(parsed);
          dropdown.classList.add('hidden');
        }
      } else if (e.key === 'Escape') {
        if (!dropdown.classList.contains('hidden')) {
          dropdown.classList.add('hidden');
          e.stopPropagation();
        }
      }
    });
    input.addEventListener('blur', () => {
      setTimeout(() => {
        dropdown.classList.add('hidden');
        const parsed = parseFlexibleTime(input.value);
        if (parsed !== null) input.value = minToTimeStr(parsed);
      }, 130);
    });
    dropdown.addEventListener('mousedown', (e) => {
      const opt = e.target.closest('.time-combo-opt');
      if (!opt) return;
      e.preventDefault();
      input.value = opt.dataset.val;
      dropdown.classList.add('hidden');
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
  });

  document.querySelectorAll('[data-duration-combo]').forEach(wrapper => {
    const input = wrapper.querySelector('.time-combo-input');
    const dropdown = wrapper.querySelector('.time-combo-dropdown');

    function openDurationDropdown() {
      const cur = parseInt(input.value, 10);
      dropdown.innerHTML = DURATION_PRESETS.map(mins => `
        <div class="time-combo-opt ${cur === mins ? 'selected' : ''}" data-val="${mins}">${mins} phút</div>
      `).join('');
      dropdown.classList.remove('hidden');
      const selEl = dropdown.querySelector('.selected');
      if (selEl) dropdown.scrollTop = Math.max(0, selEl.offsetTop - 60);
    }

    input.addEventListener('focus', () => { input.select(); openDurationDropdown(); });
    input.addEventListener('click', () => { if (dropdown.classList.contains('hidden')) openDurationDropdown(); });
    input.addEventListener('blur', () => { setTimeout(() => dropdown.classList.add('hidden'), 130); });
    dropdown.addEventListener('mousedown', (e) => {
      const opt = e.target.closest('.time-combo-opt');
      if (!opt) return;
      e.preventDefault();
      input.value = opt.dataset.val;
      dropdown.classList.add('hidden');
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
  });
}

function updateSchoolSlotSubjectHint(rawValue = '') {
  const hintEl = document.getElementById('school-slot-subject-hint');
  if (!hintEl) return;
  const val = String(rawValue || '').trim();
  if (!val) {
    hintEl.className = 'school-subject-kind-hint';
    hintEl.innerHTML = 'Chọn môn từ danh sách hoặc nhập tên bất kỳ (VD: Tự học, Ôn HSG...) — tên khác môn mặc định sẽ lưu là <strong>Giờ khác / Tự học</strong>.';
    return;
  }
  const st = getSchoolSubjectStyle(val);
  if (st.isCustom) {
    hintEl.className = 'school-subject-kind-hint is-custom';
    hintEl.innerHTML = `<span class="subject-combo-swatch" style="background:${st.accent};"></span><span>Phân loại: <strong>Giờ khác / Tự học</strong> · Lưu giữ nguyên tên "<strong>${escapeHtml(val)}</strong>"</span>`;
  } else {
    hintEl.className = 'school-subject-kind-hint is-default';
    hintEl.innerHTML = `<span class="subject-combo-swatch" style="background:${st.accent};"></span><span>Môn mặc định: <strong>${escapeHtml(st.name)}</strong> (${escapeHtml(st.code)})</span>`;
  }
}

function initSchoolSubjectPicker() {
  const dl = document.getElementById('school-subjects-datalist');
  dl.innerHTML = SCHOOL_SUBJECTS_CATALOG
    .map(s => `<option value="${escapeHtml(s.name)}">${escapeHtml(s.code)}</option>`)
    .join('');

  const input = document.getElementById('school-slot-subject-name');
  const dropdown = document.getElementById('school-subject-dropdown');

  function renderDropdown(filter = '') {
    const raw = String(filter || '').trim();
    const q = raw.toLowerCase();
    const matched = SCHOOL_SUBJECTS_CATALOG.filter(s =>
      !q || s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q)
    );
    const hasExactDefault = Boolean(q && SCHOOL_SUBJECTS_CATALOG.some(
      s => s.name.toLowerCase() === q || s.code.toLowerCase() === q
    ));

    const parts = matched.map(s => `
      <div class="subject-combo-opt" data-sub-pick="${escapeHtml(s.name)}">
        <span class="subject-combo-swatch" style="background:${s.accent};"></span>
        <span>${escapeHtml(s.name)}</span>
        <span class="subject-combo-code">${escapeHtml(s.code)}</span>
      </div>
    `);

    if (raw && !hasExactDefault) {
      parts.push(`
        <div class="subject-combo-opt is-custom-opt" data-sub-pick="${escapeHtml(raw)}">
          <span class="subject-combo-swatch" style="background:${SCHOOL_CUSTOM_SUBJECT_STYLE.accent};"></span>
          <span>Giữ nguyên "<strong>${escapeHtml(raw)}</strong>"</span>
          <span class="subject-combo-code is-custom-code">Giờ khác / Tự học</span>
        </div>
      `);
    }

    if (!parts.length) {
      dropdown.classList.add('hidden');
      return;
    }
    dropdown.innerHTML = parts.join('');
    dropdown.classList.remove('hidden');
  }

  input.addEventListener('focus', () => renderDropdown(input.value));
  input.addEventListener('click', () => renderDropdown(input.value));
  bindImeSafeInput(input, () => {
    renderDropdown(input.value);
    updateSchoolSlotSubjectHint(input.value);
  }, 120);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      dropdown.classList.add('hidden');
      updateSchoolSlotSubjectHint(input.value);
      document.getElementById('btn-save-school-slot')?.click();
    } else if (e.key === 'Escape') {
      if (!dropdown.classList.contains('hidden')) {
        dropdown.classList.add('hidden');
        e.stopPropagation();
      }
    }
  });
  input.addEventListener('blur', () => setTimeout(() => dropdown.classList.add('hidden'), 140));

  dropdown.addEventListener('mousedown', (e) => {
    const opt = e.target.closest('[data-sub-pick]');
    if (!opt) return;
    e.preventDefault();
    input.value = opt.dataset.subPick;
    dropdown.classList.add('hidden');
    updateSchoolSlotSubjectHint(input.value);
  });
}

// ================= COUNTDOWNS & NAVIGATION =================
function renderCountdowns() {
  const today = new Date();
  const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());

  const hsgTarget = new Date(2027, 0, 26);
  const hsgDiff = Math.ceil((hsgTarget - todayMidnight) / 86400000);
  document.getElementById('cd-hsg-days').textContent =
    hsgDiff > 0 ? `${hsgDiff} ngày` : (hsgDiff === 0 ? 'Hôm nay!' : 'Đã thi');

  const thptTarget = parseDateISO(state.settings.thptDate);
  const thptDiff = Math.ceil((thptTarget - todayMidnight) / 86400000);
  document.getElementById('cd-thpt-date-label').textContent = formatDateVN(state.settings.thptDate);
  document.getElementById('cd-thpt-days').textContent =
    thptDiff > 0 ? `${thptDiff} ngày` : (thptDiff === 0 ? 'Hôm nay!' : 'Đã thi');
}

function switchTab(tabName) {
  if (tabName === 'exams' || tabName === 'mistakes') {
    if (typeof window.openMasteryHistoryView === 'function') {
      window.openMasteryHistoryView();
      return;
    }
    tabName = 'mastery';
  }
  if (tabName === 'finance') {
    tabName = 'calendar';
  }
  if (tabName !== 'calendar') clearCalendarPeek();
  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });
  document.querySelectorAll('.view').forEach(v => {
    v.classList.toggle('active', v.id === `view-${tabName}`);
  });
  if (tabName === 'calendar') renderCalendar();
  if (tabName === 'analytics') renderAnalytics();
  if (tabName === 'flashcards' && window.StudyOSFlashcardsUI) window.StudyOSFlashcardsUI.render();
  if (tabName === 'journal' && window.StudyOSJournalUI) window.StudyOSJournalUI.render();
  if (window.StudyOSMotion && typeof window.StudyOSMotion.refreshAllSlidingPills === 'function') {
    requestAnimationFrame(() => window.StudyOSMotion.refreshAllSlidingPills(true));
  }
  if (typeof window.__syncMobileMenuFab === 'function') {
    window.__syncMobileMenuFab(tabName);
  }
}

function jumpCalendarToDate(isoDate) {
  if (!isoDate) return;
  const parsed = parseDateISO(isoDate);
  if (!parsed || isNaN(parsed.getTime())) return;
  setCalendarAnchor(parsed);
  clearCalendarPeek();
  if (typeof window.switchTab === 'function') {
    window.switchTab('calendar');
  } else {
    switchTab('calendar');
  }
  if (calendarViewMode === 'week') {
    requestAnimationFrame(() => scrollMobileWeekToDate(isoDate));
  }
}

// ================= TAB 1: CALENDAR =================
function renderTimeLabels() {
  const wrap = document.getElementById('cal-time-labels');
  const labels = [`<div class="time-label" style="top: 8px;">04:30</div>`];
  for (let h = 5; h <= 24; h++) {
    const minsFromStart = h * 60 - START_MIN;
    const topPx = (minsFromStart / 60) * HOUR_HEIGHT;
    const adjustedTop = h === 24 ? topPx - 8 : topPx;
    labels.push(`<div class="time-label" style="top: ${adjustedTop}px;">${String(h).padStart(2, '0')}:00</div>`);
  }
  wrap.innerHTML = labels.join('');
}

function getGoalsForDate(isoDate) {
  if (window.StudyOSGoalsLink && typeof window.StudyOSGoalsLink.normalizeGoalsForDate === 'function') {
    return window.StudyOSGoalsLink.normalizeGoalsForDate(isoDate);
  }
  if (!state.goals[isoDate]) {
    state.goals[isoDate] = [
      { text: '', done: false, link: null },
      { text: '', done: false, link: null },
      { text: '', done: false, link: null }
    ];
  }
  while (state.goals[isoDate].length < 3) {
    state.goals[isoDate].push({ text: '', done: false, link: null });
  }
  return state.goals[isoDate];
}

function notifyRemindersUpdated(source = 'calendar') {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent('studyos:reminders-updated', { detail: { source } }));
  }
}

function isTouchPeekMode() {
  return (typeof window !== 'undefined' &&
    ((typeof window.matchMedia === 'function' && window.matchMedia('(hover: none)').matches) ||
      window.innerWidth <= 960));
}

function ensureCalendarPeekBar() {
  let bar = document.getElementById('cal-peek-bar');
  if (bar) return bar;
  const calView = document.getElementById('view-calendar');
  if (!calView) return null;

  bar = document.createElement('div');
  bar.id = 'cal-peek-bar';
  bar.className = 'cal-peek-bar hidden';
  bar.innerHTML = `
    <div class="cal-peek-info">
      <span class="cal-peek-dot" id="cal-peek-dot"></span>
      <div class="cal-peek-text">
        <div class="cal-peek-title" id="cal-peek-title"></div>
        <div class="cal-peek-time" id="cal-peek-time"></div>
      </div>
    </div>
    <div class="cal-peek-actions">
      <button type="button" class="btn-primary btn-sm" id="btn-peek-detail">Chi tiết</button>
      <button type="button" class="btn-ghost btn-sm hidden" id="btn-peek-toggle-status">✓ Trạng thái</button>
      <button type="button" class="btn-ghost btn-sm hidden" id="btn-peek-overlap">⚡ Cụm trùng</button>
      <button type="button" class="btn-icon cal-peek-close" id="btn-peek-close" title="Đóng">✕</button>
    </div>
  `;
  calView.appendChild(bar);

  bar.addEventListener('click', (e) => {
    e.stopPropagation();
  });

  document.getElementById('btn-peek-close')?.addEventListener('click', () => {
    clearCalendarPeek();
  });

  document.getElementById('btn-peek-detail')?.addEventListener('click', () => {
    const key = activePeekedKey;
    clearCalendarPeek();
    if (!key) return;
    const sep = key.indexOf('|');
    const itemKey = sep !== -1 ? key.slice(sep + 1) : '';
    if (itemKey.startsWith('task:')) {
      openTaskViewModal(itemKey.slice(5));
    } else if (itemKey.startsWith('fixed:')) {
      openTkbModal();
    }
  });

  document.getElementById('btn-peek-toggle-status')?.addEventListener('click', () => {
    if (!activePeekedKey) return;
    const sep = activePeekedKey.indexOf('|');
    const itemKey = sep !== -1 ? activePeekedKey.slice(sep + 1) : '';
    if (!itemKey.startsWith('task:')) return;
    const taskId = itemKey.slice(5);
    const t = state.tasks.find(x => x.id === taskId);
    if (!t) {
      clearCalendarPeek();
      return;
    }
    const nextIdx = (STATUS_ORDER.indexOf(t.status) + 1) % STATUS_ORDER.length;
    t.status = STATUS_ORDER[nextIdx];
    saveState();
    renderCalendar({ preservePeek: true });
    notifyRemindersUpdated();
  });

  document.getElementById('btn-peek-overlap')?.addEventListener('click', () => {
    const btn = document.getElementById('btn-peek-overlap');
    const iso = btn?.dataset.iso || '';
    const grpId = btn?.dataset.groupId || '';
    clearCalendarPeek();
    if (iso && grpId) {
      openOverlapGroupModal(iso, grpId);
    }
  });

  return bar;
}

function updateCalendarPeekBar(isoDate, itemKey) {
  const bar = ensureCalendarPeekBar();
  if (!bar) return false;
  const dayData = lastCalendarLayoutByDate[isoDate];
  if (!dayData) return false;

  let title = '';
  let timeStr = '';
  let color = 'var(--accent)';
  let isTask = false;
  let statusText = '';

  if (itemKey.startsWith('task:')) {
    const id = itemKey.slice(5);
    const entry = dayData.taskEntries.find(x => x.itemKey === itemKey) ||
      { t: state.tasks.find(x => x.id === id) };
    if (!entry?.t) return false;
    const t = entry.t;
    isTask = true;
    title = t.title;
    timeStr = `${minToTimeStr(t.startMin)}–${minToTimeStr(t.endMin)}`;
    color = (SUBJECTS[t.subject] || SUBJECTS.other).color;
    statusText = STATUS_LABELS[t.status] || t.status;
  } else if (itemKey.startsWith('fixed:')) {
    const entry = dayData.fixedEntries.find(x => x.itemKey === itemKey);
    if (!entry?.f) return false;
    const f = entry.f;
    title = `[TKB] ${f.title}`;
    timeStr = `${minToTimeStr(f.startMin)}–${minToTimeStr(f.endMin)}`;
    color = (SUBJECTS[f.subject] || SUBJECTS.other).color;
  } else {
    return false;
  }

  const lay = dayData.items[itemKey];
  const dotEl = document.getElementById('cal-peek-dot');
  const titleEl = document.getElementById('cal-peek-title');
  const timeEl = document.getElementById('cal-peek-time');
  const statusBtn = document.getElementById('btn-peek-toggle-status');
  const overlapBtn = document.getElementById('btn-peek-overlap');

  if (dotEl) dotEl.style.background = color;
  if (titleEl) titleEl.textContent = title;
  if (timeEl) timeEl.textContent = isTask && statusText ? `${timeStr} · ${statusText}` : timeStr;

  if (statusBtn) {
    statusBtn.classList.toggle('hidden', !isTask);
    if (isTask) {
      statusBtn.textContent = `✓ ${statusText}`;
    }
  }
  if (overlapBtn) {
    const hasGroup = Boolean(lay && lay.overlapGroupId && (lay.overlapCount || 0) >= 2);
    overlapBtn.classList.toggle('hidden', !hasGroup);
    if (hasGroup) {
      overlapBtn.dataset.iso = isoDate;
      overlapBtn.dataset.groupId = lay.overlapGroupId;
      overlapBtn.textContent = `⚡ Xem ${lay.overlapCount} lịch trùng`;
    } else {
      delete overlapBtn.dataset.iso;
      delete overlapBtn.dataset.groupId;
    }
  }

  bar.classList.remove('hidden');
  return true;
}

function setCalendarPeek(cardEl, isoDate) {
  if (!cardEl || !isoDate) return;
  const itemKey = cardEl.dataset.calItemKey || '';
  if (!itemKey) return;
  document.querySelectorAll('#cal-columns-container .cal-event.is-peeked').forEach(el => {
    el.classList.remove('is-peeked');
  });
  activePeekedKey = `${isoDate}|${itemKey}`;
  cardEl.classList.add('is-peeked');
  if (!updateCalendarPeekBar(isoDate, itemKey)) {
    clearCalendarPeek();
  }
}

function clearCalendarPeek() {
  activePeekedKey = null;
  document.querySelectorAll('#cal-columns-container .cal-event.is-peeked').forEach(el => {
    el.classList.remove('is-peeked');
  });
  document.getElementById('cal-peek-bar')?.classList.add('hidden');
}

function ensureOverlapGroupModal() {
  let modal = document.getElementById('modal-overlap-list');
  if (modal) return modal;

  modal = document.createElement('div');
  modal.id = 'modal-overlap-list';
  modal.className = 'modal-backdrop hidden';
  modal.innerHTML = `
    <div class="modal-box modal-overlap-box">
      <div class="modal-header">
        <div>
          <h2 id="overlap-modal-title">Lịch trùng giờ</h2>
          <div class="overlap-modal-sub" id="overlap-modal-sub"></div>
        </div>
        <button type="button" class="btn-icon" id="btn-close-overlap-list" data-close-modal="modal-overlap-list" title="Đóng">✕</button>
      </div>
      <div class="modal-body">
        <div class="overlap-list-items" id="overlap-modal-items"></div>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  document.getElementById('btn-close-overlap-list')?.addEventListener('click', () => {
    activeOverlapModalCtx = null;
    modal.classList.add('hidden');
  });

  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      activeOverlapModalCtx = null;
      modal.classList.add('hidden');
    }
  });

  document.getElementById('overlap-modal-items')?.addEventListener('click', (e) => {
    const cycleBtn = e.target.closest('[data-overlap-cycle-status]');
    if (cycleBtn) {
      const id = cycleBtn.dataset.overlapCycleStatus;
      const t = state.tasks.find(x => x.id === id);
      if (t) {
        const nextIdx = (STATUS_ORDER.indexOf(t.status) + 1) % STATUS_ORDER.length;
        t.status = STATUS_ORDER[nextIdx];
        saveState();
        renderCalendar();
        notifyRemindersUpdated();
      }
      return;
    }

    const detailTaskBtn = e.target.closest('[data-overlap-detail-task]');
    if (detailTaskBtn) {
      openTaskViewModal(detailTaskBtn.dataset.overlapDetailTask);
      return;
    }

    if (e.target.closest('[data-overlap-detail-tkb]')) {
      openTkbModal();
    }
  });

  return modal;
}

function renderOverlapGroupModalContent(isoDate, groupId) {
  const modal = ensureOverlapGroupModal();
  const dayData = lastCalendarLayoutByDate[isoDate];
  if (!dayData || !dayData.groups) return false;

  let group = dayData.groups[groupId];
  if (!group && activeOverlapModalCtx && Array.isArray(activeOverlapModalCtx.itemKeys)) {
    const fallbackId = Object.keys(dayData.groups).find(gid =>
      dayData.groups[gid].itemIds.some(k => activeOverlapModalCtx.itemKeys.includes(k))
    );
    if (fallbackId) {
      group = dayData.groups[fallbackId];
      groupId = fallbackId;
    }
  }
  if (!group || !group.itemIds.length) return false;

  activeOverlapModalCtx = { isoDate, groupId, itemKeys: [...group.itemIds] };

  const dObj = parseDateISO(isoDate);
  const dateLabel = dObj && !isNaN(dObj.getTime())
    ? `${DAY_NAMES_FULL[dObj.getDay()]}, ${formatDateVN(isoDate)}`
    : formatDateVN(isoDate);
  const titleEl = document.getElementById('overlap-modal-title');
  const subEl = document.getElementById('overlap-modal-sub');
  const listEl = document.getElementById('overlap-modal-items');
  if (titleEl) titleEl.textContent = `Cụm ${group.itemIds.length} lịch trùng giờ`;
  if (subEl) subEl.textContent = `${dateLabel} · ${minToTimeStr(group.minStart)} – ${minToTimeStr(group.maxEnd)}`;

  const R = window.StudyOSReminders;
  const rows = [];
  group.itemIds.forEach(itemKey => {
    if (itemKey.startsWith('task:')) {
      const entry = dayData.taskEntries.find(x => x.itemKey === itemKey);
      if (!entry) return;
      rows.push({ kind: 'task', s: entry.s, e: entry.e, t: entry.t });
    } else if (itemKey.startsWith('fixed:')) {
      const entry = dayData.fixedEntries.find(x => x.itemKey === itemKey);
      if (!entry) return;
      rows.push({ kind: 'fixed', s: entry.s, e: entry.e, f: entry.f });
    }
  });

  rows.sort((a, b) => {
    if (a.s !== b.s) return a.s - b.s;
    if (a.e !== b.e) return b.e - a.e;
    return a.kind === b.kind ? 0 : (a.kind === 'task' ? -1 : 1);
  });

  if (!rows.length) return false;

  if (listEl) {
    listEl.innerHTML = rows.map(row => {
      if (row.kind === 'task') {
        const t = row.t;
        const sub = SUBJECTS[t.subject] || SUBJECTS.other;
        const remBadge = R && typeof R.formatReminderBadgeText === 'function' ? R.formatReminderBadgeText('task', t) : '';
        const remRead = R && typeof R.formatReminderReadable === 'function' ? R.formatReminderReadable('task', t) : '';
        const isDone = t.status === 'done' || t.status === 'canceled';
        return `
          <div class="overlap-list-item sub-${escapeHtml(t.subject)} ${isDone ? 'is-done' : ''}" style="--ov-accent:${sub.color};">
            <button type="button" class="status-dot ${escapeHtml(t.status)}" data-overlap-cycle-status="${escapeHtml(t.id)}" title="Nhấn để đổi trạng thái">${STATUS_SYMBOL[t.status] || ''}</button>
            <div class="overlap-item-main">
              <div class="overlap-item-title">${escapeHtml(t.title)}</div>
              <div class="overlap-item-meta">
                <span class="subject-badge ${escapeHtml(t.subject)}">${escapeHtml(sub.short || sub.name)}</span>
                <span class="overlap-item-time">${minToTimeStr(t.startMin)}–${minToTimeStr(t.endMin)}</span>
                <span class="overlap-item-status">${escapeHtml(STATUS_LABELS[t.status] || t.status)}</span>
                ${remBadge ? `<span class="cal-rem-badge ${remBadge === '🔕' ? 'is-off' : ''}" title="${escapeHtml(remRead)}">${escapeHtml(remBadge)}</span>` : ''}
              </div>
            </div>
            <button type="button" class="btn-ghost btn-sm" data-overlap-detail-task="${escapeHtml(t.id)}">Chi tiết</button>
          </div>
        `;
      }
      const f = row.f;
      const sub = SUBJECTS[f.subject] || SUBJECTS.other;
      const remBadge = R && typeof R.formatReminderBadgeText === 'function' ? R.formatReminderBadgeText('fixed', f) : '';
      const remRead = R && typeof R.formatReminderReadable === 'function' ? R.formatReminderReadable('fixed', f) : '';
      return `
        <div class="overlap-list-item is-fixed sub-${escapeHtml(f.subject)}" style="--ov-accent:${sub.color};">
          <span class="overlap-tkb-tag">TKB</span>
          <div class="overlap-item-main">
            <div class="overlap-item-title">${escapeHtml(f.title)}</div>
            <div class="overlap-item-meta">
              <span class="subject-badge ${escapeHtml(f.subject)}">${escapeHtml(sub.short || sub.name)}</span>
              <span class="overlap-item-time">${minToTimeStr(f.startMin)}–${minToTimeStr(f.endMin)}</span>
              ${remBadge ? `<span class="cal-rem-badge ${remBadge === '🔕' ? 'is-off' : ''}" title="${escapeHtml(remRead)}">${escapeHtml(remBadge)}</span>` : ''}
            </div>
          </div>
          <button type="button" class="btn-ghost btn-sm" data-overlap-detail-tkb="true">Chi tiết</button>
        </div>
      `;
    }).join('');
  }

  return modal;
}

function openOverlapGroupModal(isoDate, groupId) {
  clearCalendarPeek();
  const modal = renderOverlapGroupModalContent(isoDate, groupId);
  if (!modal) return;
  modal.classList.remove('hidden');
}

function refreshOverlapGroupModalIfOpen() {
  const modal = document.getElementById('modal-overlap-list');
  if (!modal || modal.classList.contains('hidden') || !activeOverlapModalCtx) return;
  const ok = renderOverlapGroupModalContent(activeOverlapModalCtx.isoDate, activeOverlapModalCtx.groupId);
  if (!ok) {
    activeOverlapModalCtx = null;
    modal.classList.add('hidden');
  }
}

function setCalendarViewMode(nextMode, options = {}) {
  if (nextMode !== 'day' && nextMode !== '3day' && nextMode !== 'week') return;
  const prevMode = calendarViewMode;
  if (prevMode === 'week' && (nextMode === 'day' || nextMode === '3day') && !options.keepAnchor) {
    const today = startOfDay(new Date());
    const weekEnd = addDays(currentWeekStart, 6);
    if (today >= currentWeekStart && today <= weekEnd) {
      setCalendarAnchor(today);
    } else {
      setCalendarAnchor(currentWeekStart);
    }
  }
  calendarViewMode = nextMode;
  saveCalendarViewMode(nextMode);
  clearCalendarPeek();
  resetCalendarHorizontalScroll();
  renderCalendar();
  if (nextMode === 'week') {
    requestAnimationFrame(() => scrollMobileWeekToDate(formatDateISO(calendarAnchorDate)));
  }
}

function renderCalendar(options = {}) {
  const daysHeader = document.getElementById('cal-days-header');
  const goalsRow = document.getElementById('cal-goals-row');
  const colsContainer = document.getElementById('cal-columns-container');
  const wrapperEl = document.querySelector('#view-calendar .calendar-wrapper');
  const todayISO = formatDateISO(new Date());
  const R = window.StudyOSReminders;
  const preservePeek = Boolean(options && options.preservePeek);
  const peekKeyToKeep = preservePeek ? activePeekedKey : null;
  if (!preservePeek) clearCalendarPeek();

  if (wrapperEl) {
    wrapperEl.dataset.calView = calendarViewMode;
  }

  document.querySelectorAll('#cal-view-switch [data-cal-view-btn]').forEach(btn => {
    const isAct = btn.dataset.calViewBtn === calendarViewMode;
    btn.classList.toggle('active', isAct);
    btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
  });

  const prevBtn = document.getElementById('btn-prev-week');
  const nextBtn = document.getElementById('btn-next-week');
  if (prevBtn && nextBtn) {
    if (calendarViewMode === 'day') {
      prevBtn.title = 'Ngày trước';
      nextBtn.title = 'Ngày sau';
    } else if (calendarViewMode === '3day') {
      prevBtn.title = '3 ngày trước';
      nextBtn.title = '3 ngày sau';
    } else {
      prevBtn.title = 'Tuần trước';
      nextBtn.title = 'Tuần sau';
    }
  }

  const visibleDates = getCalendarVisibleDates();
  const weekLabelEl = document.getElementById('cal-week-label');
  if (weekLabelEl && visibleDates.length) {
    if (calendarViewMode === 'day') {
      const d = visibleDates[0];
      weekLabelEl.textContent = `${DAY_NAMES_FULL[d.getDay()]}, ${formatDateVN(formatDateISO(d))}`;
    } else {
      const first = visibleDates[0];
      const last = visibleDates[visibleDates.length - 1];
      const firstStr = first.getFullYear() === last.getFullYear()
        ? `${String(first.getDate()).padStart(2, '0')}/${String(first.getMonth() + 1).padStart(2, '0')}`
        : `${String(first.getDate()).padStart(2, '0')}/${String(first.getMonth() + 1).padStart(2, '0')}/${first.getFullYear()}`;
      const lastStr = `${String(last.getDate()).padStart(2, '0')}/${String(last.getMonth() + 1).padStart(2, '0')}/${last.getFullYear()}`;
      weekLabelEl.textContent = `${firstStr} – ${lastStr}`;
    }
  }

  document.getElementById('toggle-fixed-tkb').checked = state.settings.showFixedTkb;
  document.getElementById('toggle-school-tkb').checked = state.settings.showSchoolTkb;

  let headHtml = '';
  let goalsHtml = '';
  let colsHtml = '';
  lastCalendarLayoutByDate = {};

  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();

  visibleDates.forEach(d => {
    const iso = formatDateISO(d);
    const dow = d.getDay();
    const isToday = iso === todayISO;
    const zoomAttrs = calendarViewMode !== 'day'
      ? `data-zoom-date="${iso}" title="Nhấn để phóng to xem riêng ngày này"`
      : '';

    headHtml += `
      <div class="cal-day-head ${isToday ? 'today' : ''}" ${zoomAttrs}>
        <div class="cal-day-name">${DAY_NAMES_SHORT[dow]}</div>
        <div class="cal-day-num">${d.getDate()}/${d.getMonth() + 1}</div>
      </div>`;

    const GL = window.StudyOSGoalsLink;
    if (GL && typeof GL.renderCalendarGoalCellHtml === 'function') {
      goalsHtml += GL.renderCalendarGoalCellHtml(iso);
    } else {
      const dayGoals = getGoalsForDate(iso);
      const maxGoals = GL?.MAX_DAILY_GOALS || 8;
      const minGoals = GL?.DEFAULT_DAILY_GOALS || 3;
      goalsHtml += `<div class="cal-goal-cell" data-goal-col="${iso}">
        ${dayGoals.map((g, idx) => `
          <div class="goal-item">
            <button type="button" class="goal-check ${g.done ? 'done' : ''}" data-goal-toggle="${iso}|${idx}">
              ${g.done ? '✓' : ''}
            </button>
            <input type="text" class="goal-input ${g.done ? 'done' : ''}"
                   data-goal-input="${iso}|${idx}"
                   value="${escapeHtml(g.text)}"
                   placeholder="Mục tiêu ${idx + 1}..." />
          </div>
        `).join('')}
        ${dayGoals.length < maxGoals ? `<button type="button" class="cal-goal-add-btn" data-goal-add="${iso}">+ Thêm (${dayGoals.length}/${maxGoals})</button>` : ''}
      </div>`;
    }

    let eventsHtml = '';

    if (state.settings.showSchoolTkb && dow >= 1 && dow <= 5) {
      SCHOOL_PERIODS.forEach(p => {
        if (p.onlyMonday && dow !== 1) return;
        const schedKey = `${dow}_${p.id}`;
        const slotCfg = state.schoolSchedule[schedKey];
        const hasSubject = slotCfg && slotCfg.name && slotCfg.name.trim().length > 0;

        const dayTaskKey = `${iso}_${p.id}`;
        const slotTasks = state.schoolDayTasks[dayTaskKey] || [];
        const pendingTasks = slotTasks.filter(t => !t.done);
        const hasPendingExam = pendingTasks.some(t => t.tag === 'Kiểm tra');

        const top = ((p.startMin - START_MIN) / 60) * HOUR_HEIGHT;
        const height = Math.max(20, ((p.endMin - p.startMin) / 60) * HOUR_HEIGHT - 1);

        let badgeHtml = '';
        if (slotTasks.length > 0) {
          if (hasPendingExam) {
            badgeHtml = `<span class="slot-task-badge has-exam" title="Có lịch kiểm tra!">KT (${pendingTasks.length})</span>`;
          } else if (pendingTasks.length > 0) {
            badgeHtml = `<span class="slot-task-badge" title="${pendingTasks.length} việc chưa xong">${pendingTasks.length} việc</span>`;
          } else {
            badgeHtml = `<span class="slot-task-badge all-done" title="Đã hoàn thành hết">✓</span>`;
          }
        }

        const remBadge = (hasSubject && R && typeof R.formatReminderBadgeText === 'function')
          ? R.formatReminderBadgeText('school', slotCfg)
          : '';
        const remRead = (hasSubject && R && typeof R.formatReminderReadable === 'function')
          ? R.formatReminderReadable('school', slotCfg)
          : '';
        const remBadgeHtml = remBadge
          ? `<span class="cal-rem-badge ${remBadge === '🔕' ? 'is-off' : ''}" title="${escapeHtml(remRead)}">${escapeHtml(remBadge)}</span>`
          : '';

        const slotStyle = hasSubject ? getSchoolSubjectStyle(slotCfg.name) : null;
        const isSelfStudy = Boolean(hasSubject && (slotCfg.kind === 'self_study' || slotStyle?.isCustom));
        const styleVars = slotStyle
          ? `--slot-accent:${slotStyle.accent};--slot-bg:${slotStyle.bg};--slot-border:${slotStyle.border};`
          : '';

        const displayTitle = hasSubject ? escapeHtml(slotCfg.name) : `${p.short} · + Điền môn`;
        const tooltipLines = [
          `${p.label} (${minToTimeStr(p.startMin)}–${minToTimeStr(p.endMin)})`,
          hasSubject
            ? `${isSelfStudy ? 'Giờ khác / Tự học' : 'Môn'}: ${slotCfg.name}`
            : 'Nhấn để điền môn & thêm BTVN/Kiểm tra',
          ...(remBadge && remRead ? [`Nhắc lịch: ${remRead}`] : []),
          ...slotTasks.map(t => `${t.done ? '✓' : '○'} [${t.tag}] ${t.text}`)
        ];

        eventsHtml += `
          <div class="cal-event school-slot ${hasSubject ? 'filled-slot' : 'empty-slot'}${isSelfStudy ? ' is-self-study' : ''}"
               data-school-slot="${iso}|${dow}|${p.id}"
               style="top:${top}px; height:${height}px; ${styleVars}"
               title="${escapeHtml(tooltipLines.join('\n'))}">
            <div class="school-slot-top">
              <span class="school-slot-name">${displayTitle}</span>
              ${(remBadgeHtml || badgeHtml) ? `<span class="school-slot-badges">${remBadgeHtml}${badgeHtml}</span>` : ''}
            </div>
            ${height >= 34 ? `<div class="school-slot-time">${minToTimeStr(p.startMin)}–${minToTimeStr(p.endMin)}</div>` : ''}
          </div>`;
      });
    }

    const fixedItems = state.settings.showFixedTkb
      ? state.fixedTkb.filter(f => Number(f.dayOfWeek) === dow)
      : [];
    const dayTasks = state.tasks.filter(t => t.date === iso);

    const layoutItems = [];
    const fixedEntries = [];
    fixedItems.forEach((f, idx) => {
      const rawS = Number(f.startMin);
      const rawE = Number(f.endMin);
      if (!Number.isFinite(rawS) || !Number.isFinite(rawE)) return;
      const s = Math.max(rawS, START_MIN);
      if (s >= END_MIN) return;
      let e = Math.min(rawE, END_MIN);
      if (e <= s) e = Math.min(END_MIN, s + 15);
      if (e <= s) return;
      const itemKey = 'fixed:' + (f.id || idx);
      fixedEntries.push({ f, s, e, itemKey });
      layoutItems.push({ id: itemKey, kind: 'fixed', startMin: s, endMin: e });
    });

    const taskEntries = [];
    dayTasks.forEach((t, idx) => {
      const rawS = Number(t.startMin);
      const rawE = Number(t.endMin);
      if (!Number.isFinite(rawS) || !Number.isFinite(rawE)) return;
      const s = Math.max(rawS, START_MIN);
      if (s >= END_MIN) return;
      let e = Math.min(rawE, END_MIN);
      if (e <= s) e = Math.min(END_MIN, s + 15);
      if (e <= s) return;
      const itemKey = 'task:' + (t.id || idx);
      taskEntries.push({ t, s, e, itemKey });
      layoutItems.push({ id: itemKey, kind: 'task', startMin: s, endMin: e });
    });

    const LayoutEngine = window.StudyOSCalendarLayout;
    let layoutMap = {};
    let layoutGroups = {};
    if (LayoutEngine && typeof LayoutEngine.computeGoogleCalendarLayout === 'function') {
      const layoutRes = LayoutEngine.computeGoogleCalendarLayout(layoutItems, {
        startMinBound: START_MIN,
        endMinBound: END_MIN,
        viewCols: visibleDates.length
      });
      layoutMap = (layoutRes && layoutRes.items) || {};
      layoutGroups = (layoutRes && layoutRes.groups) || {};
    } else {
      const legacy = computeOverlapLayout(layoutItems.map(x => ({ id: x.id, startMin: x.startMin, endMin: x.endMin })));
      Object.keys(legacy).forEach(k => {
        const o = legacy[k];
        const w = 100 / o.cols;
        layoutMap[k] = {
          leftPct: o.col * w,
          widthPct: w,
          exposedWidthPct: w,
          zIndex: 12 + o.col,
          isOverlapped: o.cols > 1,
          isCovered: false,
          isNarrow: o.cols >= 3,
          expandLeft: o.col * w > 40,
          overlapGroupId: o.cols > 1 ? 'legacy' : null,
          overlapCount: o.cols
        };
      });
    }

    lastCalendarLayoutByDate[iso] = {
      groups: layoutGroups,
      items: layoutMap,
      fixedEntries,
      taskEntries
    };

    const buildCardLayoutProps = (itemKey, lay) => {
      const zIndex = lay && Number.isFinite(lay.zIndex) ? lay.zIndex : 12;
      const isPeeked = Boolean(peekKeyToKeep && peekKeyToKeep === `${iso}|${itemKey}`);
      if (lay && lay.isOverlapped) {
        const classes = [
          'is-overlapped',
          lay.isCovered ? 'is-covered' : '',
          lay.isNarrow ? 'is-narrow' : '',
          lay.expandLeft ? 'expand-left' : '',
          isPeeked ? 'is-peeked' : ''
        ].filter(Boolean).join(' ');
        const style = `left:${lay.leftPct}%; right:auto; width:${lay.widthPct}%; --ev-left:${lay.leftPct}%; z-index:${zIndex};`;
        const attrs = `data-overlap-group="${escapeHtml(lay.overlapGroupId || '')}" data-overlap-count="${lay.overlapCount || 1}" data-cal-item-key="${escapeHtml(itemKey)}" data-base-z="${zIndex}"`;
        return { classes, style, attrs };
      }
      return {
        classes: isPeeked ? 'is-peeked' : '',
        style: `z-index:${zIndex};`,
        attrs: `data-cal-item-key="${escapeHtml(itemKey)}" data-base-z="${zIndex}"`
      };
    };

    fixedEntries.forEach(({ f, s, e, itemKey }) => {
      const top = ((s - START_MIN) / 60) * HOUR_HEIGHT;
      const rawHeight = ((e - s) / 60) * HOUR_HEIGHT;
      const height = rawHeight >= 26 ? Math.max(22, rawHeight - 1) : Math.max(22, rawHeight);
      const lay = layoutMap[itemKey];
      const lp = buildCardLayoutProps(itemKey, lay);
      const remBadge = R && typeof R.formatReminderBadgeText === 'function' ? R.formatReminderBadgeText('fixed', f) : '';
      const remRead = R && typeof R.formatReminderReadable === 'function' ? R.formatReminderReadable('fixed', f) : '';
      const remBadgeHtml = remBadge
        ? `<span class="cal-rem-badge ${remBadge === '🔕' ? 'is-off' : ''}" title="${escapeHtml(remRead)}">${escapeHtml(remBadge)}</span>`
        : '';
      eventsHtml += `
        <div class="cal-event fixed-tkb sub-${escapeHtml(f.subject)} ${lp.classes}" data-open-tkb="true" ${lp.attrs}
             style="top:${top}px; height:${height}px; ${lp.style}" title="TKB cố định: ${escapeHtml(f.title)}${remRead ? '\nNhắc: ' + escapeHtml(remRead) : ''}">
          ${height >= 36
            ? `<div class="ev-title">[TKB] ${escapeHtml(f.title)}</div>
               <div class="ev-meta-row">
                 <span class="ev-time">${minToTimeStr(f.startMin)}–${minToTimeStr(f.endMin)}</span>
                 ${remBadgeHtml}
               </div>`
            : `<div class="ev-header">
                 <span class="ev-title">[TKB] ${escapeHtml(f.title)}</span>
                 ${remBadgeHtml}
               </div>`}
        </div>`;
    });

    taskEntries.forEach(({ t, s, e, itemKey }) => {
      const top = ((s - START_MIN) / 60) * HOUR_HEIGHT;
      const rawHeight = ((e - s) / 60) * HOUR_HEIGHT;
      const height = rawHeight >= 26 ? Math.max(24, rawHeight - 1) : Math.max(24, rawHeight);
      const linksCount = getTaskLinks(t).length;
      const filesCount = (t.attachments || []).length;
      const extraIcons = `${linksCount ? '🔗' : ''}${filesCount ? '📎' : ''}`;
      const lay = layoutMap[itemKey];
      const lp = buildCardLayoutProps(itemKey, lay);
      const remBadge = R && typeof R.formatReminderBadgeText === 'function' ? R.formatReminderBadgeText('task', t) : '';
      const remRead = R && typeof R.formatReminderReadable === 'function' ? R.formatReminderReadable('task', t) : '';
      const remBadgeHtml = remBadge
        ? `<span class="cal-rem-badge ${remBadge === '🔕' ? 'is-off' : ''}" title="${escapeHtml(remRead)}">${escapeHtml(remBadge)}</span>`
        : '';
      const safeId = escapeHtml(t.id);
      eventsHtml += `
        <div class="cal-event task-card sub-${escapeHtml(t.subject)} status-${escapeHtml(t.status)} ${lp.classes}" data-task-id="${safeId}" ${lp.attrs}
             style="top:${top}px; height:${height}px; ${lp.style}" title="Nhấn để xem chi tiết · Kéo để dời · Kéo cạnh dưới để đổi giờ">
          <div class="ev-header">
            <span class="status-dot ${escapeHtml(t.status)}" data-cycle-status="${safeId}" title="Nhấn để đổi trạng thái">${STATUS_SYMBOL[t.status] || ''}</span>
            <span class="ev-title">${escapeHtml(t.title)}</span>
            ${height < 36 && remBadgeHtml ? remBadgeHtml : ''}
          </div>
          ${height >= 36 ? `
            <div class="ev-meta-row">
              <span class="ev-time">${minToTimeStr(t.startMin)}–${minToTimeStr(t.endMin)}</span>
              ${t.focusedSeconds ? `<span class="ev-focus-done" title="Thời gian Focus thực tế">⏱${formatFocusMin(t.focusedSeconds)}</span>` : ''}
              ${remBadgeHtml}
              ${extraIcons ? `<span class="ev-extra-icons">${extraIcons}</span>` : ''}
            </div>` : ''}
          <div class="ev-resize-handle" data-resize-task="${safeId}" title="Kéo để đổi thời lượng"></div>
        </div>`;
    });

    Object.keys(layoutGroups).forEach(gid => {
      const group = layoutGroups[gid];
      if (!group) return;
      if (group.maxSimultaneous >= 3 || group.itemIds.length >= 3) {
        const badgeTop = Math.max(1, ((group.minStart - START_MIN) / 60) * HOUR_HEIGHT - 9);
        eventsHtml += `
          <button type="button" class="cal-overlap-badge"
                  data-overlap-list="${iso}|${escapeHtml(group.id)}"
                  style="top:${badgeTop}px;"
                  title="Xem ${group.itemIds.length} lịch trùng giờ">⚡${group.itemIds.length}</button>`;
      }
    });

    const J = window.StudyOSJournal;
    const jCfg = J && typeof J.getSettings === 'function' ? J.getSettings() : null;
    if (jCfg && jCfg.showOnCalendar !== false) {
      const remTime = String(jCfg.reminderTime || '22:00');
      const mTime = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(remTime);
      const jMin = mTime ? (Number(mTime[1]) * 60 + Number(mTime[2])) : (22 * 60);
      const rawTop = ((jMin - START_MIN) / 60) * HOUR_HEIGHT;
      const maxTop = ((END_MIN - START_MIN) / 60) * HOUR_HEIGHT - 28;
      const jTop = Math.max(2, Math.min(maxTop, rawTop));
      const jWritten = typeof J.isWritten === 'function' && Boolean(J.isWritten(iso));
      const jLabel = jWritten ? '📔 Đã viết ✓' : `📔 Nhật ký ${remTime}`;
      const jTitle = jWritten
        ? `Đã viết Nhật ký ngày ${formatDateVN(iso)} · Nhấn để xem/sửa`
        : `Nhắc viết Nhật ký cuối ngày lúc ${remTime} · Nhấn để viết`;
      eventsHtml += `
        <div class="cal-event journal-slot ${jWritten ? 'is-written' : ''}"
             data-journal-date="${iso}"
             style="top:${jTop}px; height:26px;"
             title="${escapeHtml(jTitle)}">
          <span class="journal-slot-label">${escapeHtml(jLabel)}</span>
        </div>`;
    }

    if (isToday && nowMin >= START_MIN && nowMin <= END_MIN) {
      const nowTop = ((nowMin - START_MIN) / 60) * HOUR_HEIGHT;
      eventsHtml += `<div class="now-line" style="top:${nowTop}px;"></div>`;
    }

    colsHtml += `<div class="cal-col ${isToday ? 'today-col' : ''}" data-col-date="${iso}">${eventsHtml}</div>`;
  });

  daysHeader.innerHTML = headHtml;
  goalsRow.innerHTML = goalsHtml;
  hardenVietnameseTextInputs(goalsRow);
  colsContainer.innerHTML = colsHtml;

  if (peekKeyToKeep) {
    const sep = peekKeyToKeep.indexOf('|');
    const pIso = sep !== -1 ? peekKeyToKeep.slice(0, sep) : '';
    const pKey = sep !== -1 ? peekKeyToKeep.slice(sep + 1) : '';
    const hasCard = Boolean(document.querySelector(`#cal-columns-container .cal-col[data-col-date="${pIso}"] .cal-event.is-peeked`));
    if (!hasCard || !updateCalendarPeekBar(pIso, pKey)) {
      clearCalendarPeek();
    }
  }

  refreshOverlapGroupModalIfOpen();
}

// ================= TASK DETAIL PREVIEW MODAL =================
function openTaskViewModal(taskId) {
  const t = state.tasks.find(x => x.id === taskId);
  if (!t) return;
  viewingTaskId = taskId;

  const sub = SUBJECTS[t.subject] || SUBJECTS.other;
  const dObj = parseDateISO(t.date);
  const fullDateStr = `${DAY_NAMES_FULL[dObj.getDay()]}, ${formatDateVN(t.date)}`;
  const links = getTaskLinks(t);
  const files = t.attachments || [];
  const R = window.StudyOSReminders;
  const remReadable = R && typeof R.formatReminderReadable === 'function' ? R.formatReminderReadable('task', t) : '';

  const examRef = t.masteryExamRef && t.masteryExamRef.nodeId ? t.masteryExamRef : null;
  let examHsgUrl = '';
  if (examRef) {
    const foundExamNode = window.StudyOSMastery?.findNode?.(examRef.nodeId, examRef.subjectId);
    const hsgRef = foundExamNode?.node?.hsgSyncRef
      || (examRef.hsgSetId && examRef.hsgExamId ? { setId: examRef.hsgSetId, examId: examRef.hsgExamId } : null);
    if (hsgRef && hsgRef.setId && hsgRef.examId && window.StudyOSHsgSetsSync?.buildExamDeepLink) {
      examHsgUrl = normalizeUrl(window.StudyOSHsgSetsSync.buildExamDeepLink(hsgRef.setId, hsgRef.examId, { tab: 'exam' }));
    }
  }

  const GL = window.StudyOSGoalsLink;
  const taskLinkedItems = (GL && typeof GL.normalizeLinkList === 'function')
    ? GL.normalizeLinkList(t.linkedItems || [], GL.MAX_LINKS_PER_TASK || 12)
    : (Array.isArray(t.linkedItems) ? t.linkedItems : []);

  const content = document.getElementById('task-view-content');
  content.innerHTML = `
    <div class="tv-head-row">
      <div class="tv-swatch" style="background:${sub.color};"></div>
      <div style="flex:1;min-width:0;">
        <div class="tv-title">${escapeHtml(t.title)}</div>
        <div class="tv-datetime">${fullDateStr} · ${minToTimeStr(t.startMin)} – ${minToTimeStr(t.endMin)}</div>
      </div>
    </div>

    <div class="tv-row">
      <div class="tv-icon">◈</div>
      <div class="tv-body" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
        <span class="subject-badge ${t.subject}">${sub.name}</span>
        <select class="tv-status-select" id="tv-inline-status">
          ${STATUS_ORDER.map(st => `<option value="${st}" ${t.status === st ? 'selected' : ''}>${STATUS_LABELS[st]}</option>`).join('')}
        </select>
      </div>
    </div>

    <div class="tv-row">
      <div class="tv-icon">⏱</div>
      <div class="tv-body">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <button type="button" class="btn-primary btn-sm" id="btn-focus-cal-task">▶ Focus việc này</button>
          <span style="font-size:12px;color:var(--text-muted);">Đã học: ${formatFocusMin(t.focusedSeconds)} / ${t.endMin - t.startMin}'</span>
        </div>
        ${examRef ? `
          <div class="tv-exam-actions-row">
            <button type="button" class="btn-ghost btn-sm" id="btn-tv-exam-timer">⏱ Thi thật</button>
            ${examHsgUrl ? `<a class="btn-ghost btn-sm hsg-deeplink-btn" href="${escapeHtml(examHsgUrl)}" target="_blank" rel="noopener noreferrer">📄 Mở đề (HSG) ↗</a>` : ''}
            <button type="button" class="btn-ghost btn-sm" id="btn-tv-exam-detail">🔍 Chi tiết / Chấm điểm</button>
          </div>
        ` : ''}
      </div>
    </div>

    ${taskLinkedItems.length && GL && typeof GL.renderStaticLinkChipsHtml === 'function' ? `
      <div class="tv-row">
        <div class="tv-icon">📚</div>
        <div class="tv-body">
          <div style="font-size:12px;color:var(--text-muted);margin-bottom:6px;">Chuyên đề / Đề liên kết (${taskLinkedItems.length})</div>
          <div class="task-linked-chips-wrap" id="tv-linked-items-wrap">
            ${GL.renderStaticLinkChipsHtml(taskLinkedItems, { interactive: true, showActions: true })}
          </div>
        </div>
      </div>
    ` : ''}

    <div class="tv-row">
      <div class="tv-icon">🔔</div>
      <div class="tv-body tv-reminder-body">
        <div class="rem-picker-row">
          <select class="tv-status-select" id="tv-inline-reminder" title="Đổi thời gian nhắc trước"></select>
          <div class="rem-custom-wrap hidden" id="tv-inline-rem-custom-wrap">
            <input type="number" id="tv-inline-rem-custom-min" min="0" max="720" value="25" />
            <span>phút</span>
          </div>
        </div>
        ${remReadable ? `<div class="tv-rem-readable" id="tv-rem-readable">${escapeHtml(remReadable)}</div>` : `<div class="tv-rem-readable" id="tv-rem-readable"></div>`}
      </div>
    </div>

    ${t.notes ? `
      <div class="tv-row">
        <div class="tv-icon">☰</div>
        <div class="tv-body">
          <div class="tv-note-text">${escapeHtml(t.notes)}</div>
        </div>
      </div>
    ` : ''}

    ${links.length ? `
      <div class="tv-row">
        <div class="tv-icon">🔗</div>
        <div class="tv-body">
          <div style="font-size:12px;color:var(--text-muted);margin-bottom:5px;">Link bài học (${links.length})</div>
          <div class="tv-list">
            ${links.map(l => `
              <div class="tv-link-item">
                <a class="tv-link-a" href="${escapeHtml(normalizeUrl(l.url))}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(l.url)}">
                  ${escapeHtml(l.title || l.url)}
                </a>
                <span style="font-size:11px;color:var(--text-dim);">↗</span>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    ` : ''}

    ${files.length ? `
      <div class="tv-row">
        <div class="tv-icon">📎</div>
        <div class="tv-body">
          <div style="font-size:12px;color:var(--text-muted);margin-bottom:5px;">Tài liệu đính kèm (${files.length}) · Nhấn để xem trực tiếp</div>
          <div class="tv-list">
            ${files.map((f, idx) => `
              <div class="tv-file-item">
                <button type="button" class="tv-file-btn" data-open-view-file="${idx}" title="Mở xem trực tiếp trên tab mới">
                  ${escapeHtml(f.name)}
                </button>
                <span class="attachment-size">${formatBytes(f.size)}</span>
                <a class="btn-icon" style="width:24px;height:24px;font-size:11px;" href="${f.dataUrl}" download="${escapeHtml(f.name)}" title="Tải bản sao về máy">⬇</a>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    ` : ''}
  `;

  if (R && typeof R.syncPickerDom === 'function') {
    R.syncPickerDom(
      document.getElementById('tv-inline-reminder'),
      document.getElementById('tv-inline-rem-custom-wrap'),
      document.getElementById('tv-inline-rem-custom-min'),
      'task',
      t.reminder || null
    );
  }

  document.getElementById('modal-task-view').classList.remove('hidden');
  document.getElementById('btn-focus-cal-task')?.addEventListener('click', () => {
    document.getElementById('modal-task-view').classList.add('hidden');
    if (window.startFocusForCalendarTask) window.startFocusForCalendarTask(taskId);
  });
  if (taskLinkedItems.length && GL && typeof GL.triggerLinkItemAction === 'function') {
    const linkedWrap = document.getElementById('tv-linked-items-wrap');
    linkedWrap?.addEventListener('click', (ev) => {
      const actBtn = ev.target.closest('[data-task-link-act]');
      if (actBtn) {
        const [idxStr, act] = actBtn.dataset.taskLinkAct.split('|');
        const item = taskLinkedItems[Number(idxStr)];
        if (item) {
          document.getElementById('modal-task-view').classList.add('hidden');
          GL.triggerLinkItemAction(item, act);
        }
        return;
      }
      const openBtn = ev.target.closest('[data-task-link-open]');
      if (openBtn) {
        const item = taskLinkedItems[Number(openBtn.dataset.taskLinkOpen)];
        if (item) {
          document.getElementById('modal-task-view').classList.add('hidden');
          GL.triggerLinkItemAction(item, 'open');
        }
      }
    });
  }
  if (examRef) {
    document.getElementById('btn-tv-exam-timer')?.addEventListener('click', () => {
      document.getElementById('modal-task-view').classList.add('hidden');
      if (typeof window.startExamTimerForMasteryNode === 'function') {
        window.startExamTimerForMasteryNode(examRef.subjectId, examRef.nodeId);
      }
    });
    document.getElementById('btn-tv-exam-detail')?.addEventListener('click', () => {
      document.getElementById('modal-task-view').classList.add('hidden');
      if (typeof window.openExamDetailForMasteryNode === 'function') {
        window.openExamDetailForMasteryNode(examRef.subjectId, examRef.nodeId);
      }
    });
  }
}

function formatFocusMin(sec) {
  if (sec > 0 && sec < 60) return "<1'";
  return `${Math.round((sec || 0) / 60)}'`;
}

// ================= OVERLAP LAYOUT (chia cột việc trùng giờ) =================
function computeOverlapLayout(tasks) {
  const LayoutEngine = window.StudyOSCalendarLayout;
  if (LayoutEngine && typeof LayoutEngine.computeGoogleCalendarLayout === 'function' && Array.isArray(tasks)) {
    const res = LayoutEngine.computeGoogleCalendarLayout(
      tasks.map(t => ({
        id: t.id,
        kind: t.kind || 'task',
        startMin: t.startMin,
        endMin: t.endMin
      })),
      { startMinBound: START_MIN, endMinBound: END_MIN }
    );
    const out = {};
    Object.keys(res.items || {}).forEach(id => {
      const it = res.items[id];
      out[id] = Object.assign({}, it, { col: it.colInWave, cols: it.waveCols });
    });
    return out;
  }

  const items = tasks
    .map(t => ({ id: t.id, s: Math.max(t.startMin, START_MIN), e: Math.min(t.endMin, END_MIN) }))
    .sort((a, b) => a.s - b.s || a.e - b.e);
  const result = {};
  let cluster = [];
  let clusterEnd = -1;

  const flush = () => {
    if (!cluster.length) return;
    const colEnds = [];
    cluster.forEach(it => {
      let c = colEnds.findIndex(end => end <= it.s);
      if (c === -1) { c = colEnds.length; colEnds.push(it.e); } else { colEnds[c] = it.e; }
      result[it.id] = { col: c, cols: 1 };
    });
    cluster.forEach(it => { result[it.id].cols = colEnds.length; });
    cluster = [];
  };

  items.forEach(it => {
    if (cluster.length && it.s >= clusterEnd) { flush(); clusterEnd = -1; }
    cluster.push(it);
    clusterEnd = Math.max(clusterEnd, it.e);
  });
  flush();
  return result;
}

// ================= DRAG TO MOVE / RESIZE TASK ON CALENDAR =================
let calSuppressNextClick = false;

function initCalendarMoveResize() {
  const colsContainer = document.getElementById('cal-columns-container');
  const SNAP = 15;
  const THRESHOLD = 5;

  // Chặn click mở modal ngay sau khi vừa kéo
  colsContainer.addEventListener('click', (e) => {
    if (calSuppressNextClick) {
      calSuppressNextClick = false;
      e.stopPropagation();
      e.preventDefault();
    }
  }, true);

  colsContainer.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    if (e.target.closest('[data-cycle-status], .cal-overlap-badge')) return;
    const card = e.target.closest('.task-card[data-task-id]');
    if (!card) return;
    const task = state.tasks.find(x => x.id === card.dataset.taskId);
    if (!task) return;

    const isResize = !!e.target.closest('[data-resize-task]');
    const cols = Array.from(colsContainer.querySelectorAll('[data-col-date]'));
    const colRects = cols.map(c => c.getBoundingClientRect());
    const startY = e.clientY;
    const startX = e.clientX;
    const origStart = task.startMin;
    const origEnd = task.endMin;
    const origDate = task.date;
    const duration = origEnd - origStart;
    let active = false;
    let newDate = origDate, newStart = origStart, newEnd = origEnd;

    e.preventDefault();

    const snap = (m) => Math.round(m / SNAP) * SNAP;

    function onMove(ev) {
      const dy = ev.clientY - startY;
      const dx = ev.clientX - startX;
      if (!active) {
        if (Math.abs(dy) < THRESHOLD && Math.abs(dx) < THRESHOLD) return;
        active = true;
        clearCalendarPeek();
        card.classList.add('dragging');
        card.style.zIndex = '';
        document.body.style.cursor = isResize ? 'ns-resize' : 'grabbing';
        if (!isResize) { card.style.left = '4px'; card.style.right = '4px'; card.style.width = ''; }
      }
      const deltaMin = snap((dy / HOUR_HEIGHT) * 60);

      if (isResize) {
        newEnd = Math.max(origStart + SNAP, Math.min(END_MIN, snap(origEnd + deltaMin)));
        newStart = origStart;
        const rawH = ((newEnd - newStart) / 60) * HOUR_HEIGHT;
        card.style.height = `${rawH >= 26 ? Math.max(24, rawH - 1) : Math.max(24, rawH)}px`;
      } else {
        newStart = Math.max(START_MIN, Math.min(END_MIN - duration, snap(origStart + deltaMin)));
        newEnd = newStart + duration;
        card.style.top = `${((newStart - START_MIN) / 60) * HOUR_HEIGHT}px`;
        const idx = colRects.findIndex(r => ev.clientX >= r.left && ev.clientX < r.right);
        if (idx !== -1 && cols[idx].dataset.colDate !== newDate) {
          newDate = cols[idx].dataset.colDate;
          cols[idx].appendChild(card);
        }
      }
      const timeEl = card.querySelector('.ev-time');
      if (timeEl) timeEl.textContent = `${minToTimeStr(newStart)}–${minToTimeStr(newEnd)}`;
    }

    function onUp() {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      document.body.style.cursor = '';
      if (!active) return;
      calSuppressNextClick = true;
      setTimeout(() => { calSuppressNextClick = false; }, 0);
      task.date = newDate;
      task.startMin = newStart;
      task.endMin = newEnd;
      saveState();
      if (task.masteryExamRef && window.StudyOSHsgSetsSync?.recordScheduleChange) {
        window.StudyOSHsgSetsSync.recordScheduleChange();
      }
      renderCalendar();
      notifyRemindersUpdated();
    }

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  });
}

// ================= AUTO SCROLL TO NOW + LIVE NOW-LINE =================
function scrollCalendarToNow(smooth = false) {
  const scroller = document.getElementById('cal-grid-scroll');
  if (!scroller) return;
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const target = Math.max(0, ((Math.max(nowMin, START_MIN) - START_MIN) / 60) * HOUR_HEIGHT - scroller.clientHeight / 3);
  scroller.scrollTo({ top: target, behavior: smooth ? 'smooth' : 'auto' });
}

function updateNowLine() {
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const line = document.querySelector('.cal-col.today-col .now-line');
  if (!line) return;
  if (nowMin < START_MIN || nowMin > END_MIN) { line.style.display = 'none'; return; }
  line.style.display = '';
  line.style.top = `${((nowMin - START_MIN) / 60) * HOUR_HEIGHT}px`;
}

function initCalendarLiveNow() {
  scrollCalendarToNow(false);
  setInterval(updateNowLine, 60000);
  const todayBtn = document.getElementById('btn-today-week');
  if (todayBtn) todayBtn.addEventListener('click', () => setTimeout(() => scrollCalendarToNow(true), 0));
}

// ================= DRAG-TO-CREATE TASK ON CALENDAR =================
function initCalendarDragToCreate() {
  const colsContainer = document.getElementById('cal-columns-container');
  let drag = null;

  function yToSnappedMin(clientY, colRect) {
    const y = Math.max(0, Math.min(colRect.height, clientY - colRect.top));
    const rawMin = START_MIN + (y / HOUR_HEIGHT) * 60;
    const snapped = Math.round(rawMin / 15) * 15;
    return Math.max(START_MIN, Math.min(END_MIN, snapped));
  }

  colsContainer.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    if (e.target.closest('.cal-event, .cal-overlap-badge')) return;
    if (activePeekedKey) {
      clearCalendarPeek();
      calSuppressNextClick = true;
      setTimeout(() => { calSuppressNextClick = false; }, 0);
      return;
    }
    const col = e.target.closest('[data-col-date]');
    if (!col) return;

    e.preventDefault();
    const rect = col.getBoundingClientRect();
    const startMin = Math.min(END_MIN - 15, yToSnappedMin(e.clientY, rect));

    const preview = document.createElement('div');
    preview.className = 'cal-drag-preview';
    col.appendChild(preview);

    drag = {
      col,
      rect,
      date: col.dataset.colDate,
      startClientY: e.clientY,
      startMin,
      moved: false,
      preview
    };

    const updatePreview = (sMin, eMin) => {
      const top = ((sMin - START_MIN) / 60) * HOUR_HEIGHT;
      const height = Math.max(18, ((eMin - sMin) / 60) * HOUR_HEIGHT);
      preview.style.top = `${top}px`;
      preview.style.height = `${height}px`;
      preview.innerHTML = `
        <div class="cal-drag-preview-title">Nhiệm vụ mới</div>
        <div class="cal-drag-preview-time">${minToTimeStr(sMin)} – ${minToTimeStr(eMin)}</div>`;
    };

    updatePreview(startMin, Math.min(END_MIN, startMin + 60));

    function onMouseMove(ev) {
      if (!drag) return;
      if (Math.abs(ev.clientY - drag.startClientY) > 6) drag.moved = true;
      const cur = yToSnappedMin(ev.clientY, drag.rect);
      let sMin = Math.min(drag.startMin, cur);
      let eMin = Math.max(drag.startMin, cur);
      if (eMin - sMin < 15) eMin = Math.min(END_MIN, sMin + 15);
      drag.sMin = sMin;
      drag.eMin = eMin;
      updatePreview(sMin, eMin);
    }

    function onMouseUp() {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      if (!drag) return;
      const finished = drag;
      drag = null;
      finished.preview.remove();

      const finalStart = finished.moved ? finished.sMin : finished.startMin;
      const finalEnd = finished.moved ? finished.eMin : Math.min(END_MIN, finished.startMin + 60);
      openTaskModal(null, finished.date, finalStart, finalEnd);
    }

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  });
}

// ================= TASK ADD / EDIT MODAL =================
function renderTaskLinksEditor() {
  const wrap = document.getElementById('task-links-list');
  if (!draftTaskLinks.length) {
    wrap.innerHTML = '';
    return;
  }
  wrap.innerHTML = draftTaskLinks.map(l => `
    <div class="attachment-item">
      <a class="attachment-name" href="${escapeHtml(normalizeUrl(l.url))}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(l.url)}">
        🔗 ${escapeHtml(l.title || l.url)}
      </a>
      <button type="button" class="btn-icon" style="width:24px;height:24px;font-size:12px;" data-del-link="${l.id}" title="Xóa link">✕</button>
    </div>
  `).join('');
}

function renderTaskAttachmentsEditor() {
  const wrap = document.getElementById('task-attachments-list');
  if (!draftTaskAttachments.length) {
    wrap.innerHTML = '';
    return;
  }
  wrap.innerHTML = draftTaskAttachments.map((att, idx) => `
    <div class="attachment-item">
      <button type="button" class="attachment-name" data-open-draft-file="${idx}" title="Nhấn để xem trực tiếp trên tab mới">
        📎 ${escapeHtml(att.name)}
      </button>
      <span class="attachment-size">${formatBytes(att.size)}</span>
      <button type="button" class="btn-icon" style="width:24px;height:24px;font-size:12px;" data-del-att="${att.id}" title="Gỡ file">✕</button>
    </div>
  `).join('');
}

function addFilesToDraft(fileList) {
  const files = Array.from(fileList || []);
  files.forEach(file => {
    if (file.size > MAX_FILE_SIZE_BYTES) {
      showToast(`File "${file.name}" vượt 1.5MB. Nên dán link Google Drive vào mục Link bài học!`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      draftTaskAttachments.push({
        id: uid(),
        name: file.name,
        size: file.size,
        type: file.type,
        dataUrl: reader.result
      });
      renderTaskAttachmentsEditor();
    };
    reader.readAsDataURL(file);
  });
}

let activeTaskMasteryExamRef = null;
let activeTaskLinkedItems = [];

function renderTaskLinkedItemsEditor() {
  const wrap = document.getElementById('task-linked-items-chips');
  if (!wrap) return;
  const GL = window.StudyOSGoalsLink;
  if (!activeTaskLinkedItems.length || !GL || typeof GL.renderStaticLinkChipsHtml !== 'function') {
    wrap.innerHTML = '';
    return;
  }
  wrap.innerHTML = GL.renderStaticLinkChipsHtml(activeTaskLinkedItems, { removable: true });
}

function openTaskModal(task = null, presetDate = null, presetStartMin = null, presetEndMin = null, presetExtra = null) {
  const modal = document.getElementById('modal-task');
  document.getElementById('modal-task-title').textContent = task ? 'Chỉnh sửa nhiệm vụ' : 'Thêm nhiệm vụ học tập';
  document.getElementById('btn-delete-task').classList.toggle('hidden', !task);
  activeTaskMasteryExamRef = task?.masteryExamRef
    ? { ...task.masteryExamRef }
    : (presetExtra?.masteryExamRef ? { ...presetExtra.masteryExamRef } : null);

  const GL = window.StudyOSGoalsLink;
  if (task && Array.isArray(task.linkedItems) && task.linkedItems.length) {
    activeTaskLinkedItems = GL && typeof GL.normalizeLinkList === 'function'
      ? GL.normalizeLinkList(task.linkedItems, GL.MAX_LINKS_PER_TASK || 12)
      : JSON.parse(JSON.stringify(task.linkedItems));
  } else if (activeTaskMasteryExamRef && activeTaskMasteryExamRef.nodeId) {
    const foundNode = window.StudyOSMastery?.findNode?.(activeTaskMasteryExamRef.nodeId, activeTaskMasteryExamRef.subjectId);
    const subMeta = SUBJECTS[activeTaskMasteryExamRef.subjectId] || SUBJECTS.other;
    activeTaskLinkedItems = [{
      type: 'mastery_node',
      subjectId: activeTaskMasteryExamRef.subjectId || '',
      nodeId: activeTaskMasteryExamRef.nodeId,
      examId: foundNode?.node?.examId || '',
      nodeKind: foundNode?.node?.nodeKind || 'exam',
      titleSnapshot: foundNode?.node?.name || task?.title || 'Đề thi',
      subjectColor: subMeta?.color || '#9f85f7'
    }];
  } else if (Array.isArray(presetExtra?.linkedItems) && presetExtra.linkedItems.length) {
    activeTaskLinkedItems = GL && typeof GL.normalizeLinkList === 'function'
      ? GL.normalizeLinkList(presetExtra.linkedItems, GL.MAX_LINKS_PER_TASK || 12)
      : JSON.parse(JSON.stringify(presetExtra.linkedItems));
  } else {
    activeTaskLinkedItems = [];
  }

  document.getElementById('task-id').value = task ? task.id : '';
  document.getElementById('task-title').value = task ? task.title : (presetExtra?.title || '');
  document.getElementById('task-date').value = task ? task.date : (presetDate || formatDateISO(new Date()));

  const sMin = task ? task.startMin : (presetStartMin ?? 19 * 60);
  const eMin = task ? task.endMin : (presetEndMin ?? Math.min(END_MIN, sMin + 90));
  document.getElementById('task-start').value = minToTimeStr(sMin);
  document.getElementById('task-end').value = minToTimeStr(eMin);
  document.getElementById('task-subject').value = task ? task.subject : (presetExtra?.subject || 'toan');
  document.getElementById('task-status').value = task ? task.status : 'todo';
  document.getElementById('task-notes').value = task ? (task.notes || '') : (presetExtra?.notes || '');

  document.getElementById('task-new-link-title').value = '';
  document.getElementById('task-new-link-url').value = '';

  draftTaskLinks = task
    ? JSON.parse(JSON.stringify(getTaskLinks(task)))
    : (Array.isArray(presetExtra?.lessonLinks) ? JSON.parse(JSON.stringify(presetExtra.lessonLinks)) : []);
  draftTaskAttachments = task && Array.isArray(task.attachments)
    ? JSON.parse(JSON.stringify(task.attachments))
    : [];

  renderTaskLinkedItemsEditor();
  renderTaskLinksEditor();
  renderTaskAttachmentsEditor();
  const R = window.StudyOSReminders;
  if (R && typeof R.syncPickerDom === 'function') {
    R.syncPickerDom(
      document.getElementById('task-reminder-mode'),
      document.getElementById('task-reminder-custom-wrap'),
      document.getElementById('task-reminder-custom-min'),
      'task',
      task?.reminder || null
    );
  }
  modal.classList.remove('hidden');
  document.getElementById('task-title').focus();
}

function openTkbModal() {
  document.getElementById('tkb-start').value = '19:30';
  document.getElementById('tkb-end').value = '21:30';
  const R = window.StudyOSReminders;
  if (R && typeof R.syncPickerDom === 'function') {
    R.syncPickerDom(
      document.getElementById('tkb-reminder-mode'),
      document.getElementById('tkb-reminder-custom-wrap'),
      document.getElementById('tkb-reminder-custom-min'),
      'fixed',
      null
    );
  }
  renderTkbList();
  document.getElementById('modal-tkb').classList.remove('hidden');
}
window.openTkbModal = openTkbModal;

function renderTkbList() {
  const list = document.getElementById('tkb-list');
  if (!state.fixedTkb.length) {
    list.innerHTML = `<div style="color:var(--text-dim);font-size:13px;">Chưa có khung giờ cố định nào.</div>`;
    return;
  }
  const sorted = [...state.fixedTkb].sort((a, b) => {
    const da = a.dayOfWeek === 0 ? 7 : a.dayOfWeek;
    const db = b.dayOfWeek === 0 ? 7 : b.dayOfWeek;
    return da !== db ? da - db : a.startMin - b.startMin;
  });
  const R = window.StudyOSReminders;
  list.innerHTML = sorted.map(item => {
    const st = R && typeof R.getPickerState === 'function'
      ? R.getPickerState('fixed', item.reminder)
      : { mode: 'inherit', customMin: 25, isCustom: false };
    const optHtml = R && typeof R.buildReminderPickerOptionsHtml === 'function'
      ? R.buildReminderPickerOptionsHtml('fixed', item.reminder)
      : '<option value="inherit">Mặc định (15p)</option>';
    return `
      <div class="tkb-row" data-tkb-row="${item.id}">
        <div class="tkb-row-main">
          <span class="subject-badge ${item.subject}">${DAY_NAMES_SHORT[item.dayOfWeek]}</span>
          <strong class="tkb-row-title">${escapeHtml(item.title)}</strong>
          <span class="tkb-row-time">${minToTimeStr(item.startMin)} – ${minToTimeStr(item.endMin)}</span>
        </div>
        <div class="tkb-row-controls">
          <div class="tkb-row-rem-wrap">
            <select class="tkb-rem-select" data-tkb-rem-sel="${item.id}" title="Chỉnh thời gian nhắc trước">${optHtml}</select>
            <div class="rem-custom-wrap ${st.isCustom ? '' : 'hidden'}" data-tkb-rem-custom-wrap="${item.id}">
              <input type="number" class="tkb-rem-custom-input" data-tkb-rem-custom="${item.id}" min="0" max="720" value="${st.customMin}" />
              <span>p</span>
            </div>
          </div>
          <button type="button" class="btn-icon" data-del-tkb="${item.id}" title="Xóa">✕</button>
        </div>
      </div>`;
  }).join('');
}

// ================= SCHOOL SLOT DETAIL & MATRIX =================
function openSchoolSlotModal(isoDate, dayOfWeek, periodId) {
  const period = SCHOOL_PERIODS.find(p => p.id === periodId);
  if (!period) return;
  activeSchoolSlot = { isoDate, dayOfWeek: Number(dayOfWeek), periodId };

  const schedKey = `${dayOfWeek}_${periodId}`;
  const slotCfg = state.schoolSchedule[schedKey] || { name: '' };

  document.getElementById('school-slot-modal-title').textContent =
    `${period.label} · ${DAY_NAMES_SHORT[dayOfWeek]}, ${formatDateVN(isoDate)}`;
  document.getElementById('school-slot-modal-sub').textContent =
    `Khung giờ cố định: ${minToTimeStr(period.startMin)} – ${minToTimeStr(period.endMin)}`;

  document.getElementById('school-slot-subject-name').value = slotCfg.name || '';
  updateSchoolSlotSubjectHint(slotCfg.name || '');
  const R = window.StudyOSReminders;
  if (R && typeof R.syncPickerDom === 'function') {
    R.syncPickerDom(
      document.getElementById('school-slot-reminder-mode'),
      document.getElementById('school-slot-reminder-custom-wrap'),
      document.getElementById('school-slot-reminder-custom-min'),
      'school',
      slotCfg.reminder || null
    );
  }
  document.getElementById('school-slot-tasks-heading').textContent =
    `Việc cần làm (BTVN, Kiểm tra...) ngày ${formatDateVN(isoDate)}`;

  renderSchoolSlotTasks();
  document.getElementById('modal-school-slot').classList.remove('hidden');
}

function tagToClass(tag) {
  if (tag === 'BTVN') return 'BTVN';
  if (tag === 'Kiểm tra') return 'KT';
  if (tag === 'Chuẩn bị') return 'CB';
  return 'Khac';
}

function renderSchoolSlotTasks() {
  if (!activeSchoolSlot) return;
  const listEl = document.getElementById('school-slot-tasks-list');
  const key = `${activeSchoolSlot.isoDate}_${activeSchoolSlot.periodId}`;
  const tasks = state.schoolDayTasks[key] || [];

  if (!tasks.length) {
    listEl.innerHTML = `<div style="font-size:12.5px;color:var(--text-dim);padding:10px 0;">Chưa có BTVN hoặc lịch kiểm tra nào cho tiết này trong ngày ${formatDateVN(activeSchoolSlot.isoDate)}.</div>`;
    return;
  }

  listEl.innerHTML = tasks.map(t => `
    <div class="school-task-row ${t.done ? 'done' : ''}">
      <button type="button" class="goal-check ${t.done ? 'done' : ''}" data-st-toggle="${t.id}">
        ${t.done ? '✓' : ''}
      </button>
      <span class="st-tag ${tagToClass(t.tag)}">${escapeHtml(t.tag)}</span>
      <span class="st-text">${escapeHtml(t.text)}</span>
      <button type="button" class="btn-icon" data-st-del="${t.id}" title="Xóa">✕</button>
    </div>
  `).join('');
}

function openSchoolMatrixModal() {
  const table = document.getElementById('school-matrix-table');
  const days = [1, 2, 3, 4, 5];

  let html = `
    <thead>
      <tr>
        <th>Tiết học</th>
        <th>Thứ 2</th>
        <th>Thứ 3</th>
        <th>Thứ 4</th>
        <th>Thứ 5</th>
        <th>Thứ 6</th>
      </tr>
    </thead>
    <tbody>`;

  let lastSession = '';
  SCHOOL_PERIODS.forEach(p => {
    if (p.session !== lastSession) {
      lastSession = p.session;
      html += `<tr class="matrix-divider"><td colspan="6">BUỔI ${p.session.toUpperCase()} ${p.session === 'Sáng' ? '(Có mặt 07:00 · Thứ 2 chào cờ 06:45)' : '(Có mặt 13:30)'}</td></tr>`;
    }
    html += `<tr>
      <td class="matrix-period-cell">
        <strong>${p.label}</strong>
        <small>${minToTimeStr(p.startMin)} – ${minToTimeStr(p.endMin)}</small>
      </td>
      ${days.map(dow => {
        if (p.onlyMonday && dow !== 1) {
          return `<td style="background:rgba(255,255,255,0.02);text-align:center;color:var(--text-dim);font-size:11px;">—</td>`;
        }
        const cfg = state.schoolSchedule[`${dow}_${p.id}`];
        const val = cfg?.name || '';
        return `<td>
          <input type="text" class="matrix-input" list="school-subjects-datalist" data-matrix-cell="${dow}_${p.id}" value="${escapeHtml(val)}" placeholder="Chọn môn..." />
        </td>`;
      }).join('')}
    </tr>`;
  });

  html += `</tbody>`;
  table.innerHTML = html;
  document.getElementById('modal-school-matrix').classList.remove('hidden');
}
window.openSchoolMatrixModal = openSchoolMatrixModal;

// ================= TAB 2: EXAMS, PENDING GRADING & SMART SCORING =================
let tnGridPickMode = { p1: 'wrong', p3: 'wrong' };

function createEmptyScoring(subject, scoringTemplate = null) {
  if (subject === 'hsg') {
    const syncApi = window.StudyOSHsgSetsSync;
    if (syncApi && typeof syncApi.normalizeScoringTemplate === 'function') {
      const tpl = syncApi.normalizeScoringTemplate(scoringTemplate);
      return {
        mode: 'hsg',
        presetKey: tpl.presetKey || 'hsg_tphcm_6',
        maxScore: tpl.maxScore,
        questions: tpl.questions.map(q => ({
          num: q.num,
          label: q.label || `Câu ${q.num}`,
          max: q.max,
          score: q.max,
          note: '',
          flagged: false,
          flagNote: ''
        }))
      };
    }
    const defaultMaxes = [4, 4, 3, 3, 3, 3];
    return {
      mode: 'hsg',
      presetKey: 'hsg_tphcm_6',
      maxScore: 20,
      questions: defaultMaxes.map((mx, i) => ({ num: i + 1, label: `Câu ${i + 1}`, max: mx, score: mx, note: '', flagged: false, flagNote: '' }))
    };
  }
  const cfg = TN_CONFIG[subject];
  const p2Details = {};
  for (let i = 1; i <= cfg.p2Count; i++) {
    p2Details[i] = { correctItems: 4, level: 'VDT', note: '' };
  }
  return {
    mode: 'tn',
    parts: {
      p1: { score: cfg.p1Max, auto: false, open: false, wrongs: {}, flagged: {} },
      p2: { score: cfg.p2Max, auto: false, open: false, questions: p2Details, flagged: {} },
      p3: { score: cfg.p3Max, auto: false, open: false, wrongs: {}, flagged: {} }
    }
  };
}

function calcDraftTotal(subject, scoring) {
  if (subject === 'hsg') {
    const qs = Array.isArray(scoring?.questions) ? scoring.questions : [];
    if (!qs.length) return { total: 0, max: 20 };
    const sum = qs.reduce((acc, q) => acc + (Number(q.score) || 0), 0);
    const max = qs.reduce((acc, q) => acc + (Number(q.max) || 0), 0);
    return { total: round2(sum), max: round2(max > 0 ? max : 20) };
  }
  const { p1, p2, p3 } = scoring.parts;
  const total = round2((Number(p1.score) || 0) + (Number(p2.score) || 0) + (Number(p3.score) || 0));
  return { total, max: 10 };
}

function updateExamTotalBanner() {
  const subject = document.getElementById('exam-subject').value;
  const { total, max } = calcDraftTotal(subject, draftScoring);
  document.getElementById('exam-total-display').textContent = total.toFixed(2);
  document.getElementById('exam-total-max').textContent = `/ ${max}`;
  const qLen = Array.isArray(draftScoring?.questions) ? draftScoring.questions.length : 6;
  document.getElementById('exam-banner-sub').textContent = subject === 'hsg'
    ? `Cấu trúc ${qLen} câu/phần · Thang ${max}đ. Sửa tên câu, điểm tối đa hoặc ghi chú lỗi mất điểm trực tiếp.`
    : 'Mặc định nhập điểm từng phần, hoặc mở chi tiết để chọn câu sai (tự động đồng bộ điểm).';
  const estInput = document.getElementById('exam-est-score');
  if (estInput && subject === 'hsg') estInput.max = String(max);
}

function syncExamPendingUI() {
  const cb = document.getElementById('exam-is-pending');
  if (!cb) return;
  const isPending = cb.checked;
  const subject = document.getElementById('exam-subject').value;
  const maxScore = subject === 'hsg' && draftScoring
    ? calcDraftTotal(subject, draftScoring).max
    : (SUBJECTS[subject]?.maxScore || 10);

  document.getElementById('pending-exam-bar')?.classList.toggle('is-pending-on', isPending);
  document.getElementById('exam-est-score-wrap')?.classList.toggle('hidden', !isPending);
  const estInput = document.getElementById('exam-est-score');
  if (estInput) estInput.max = String(maxScore);

  document.getElementById('exam-score-banner')?.classList.toggle('hidden', isPending);
  document.getElementById('exam-scoring-container')?.classList.toggle('hidden', isPending);

  const reasonsGroup = document.getElementById('exam-reasons-container')?.closest('.form-group');
  if (reasonsGroup) reasonsGroup.classList.toggle('hidden', isPending);

  const mistakesInp = document.getElementById('exam-mistakes');
  const mistakesLbl = mistakesInp?.previousElementSibling;
  const commentInp = document.getElementById('exam-comment');
  const commentLbl = commentInp?.previousElementSibling;
  const submitBtn = document.querySelector('#form-exam button[type="submit"]');

  if (isPending) {
    if (mistakesLbl) mistakesLbl.textContent = 'Câu đang phân vân / Chỗ kẹt cần lưu ý khi sửa bài';
    if (mistakesInp) mistakesInp.placeholder = 'VD: Phân vân ý d câu 4 Phần II, chưa chắc hướng biến đổi câu 5...';
    if (commentLbl) commentLbl.textContent = 'Cảm nhận chung về đề & Nhịp làm bài';
    if (commentInp) commentInp.placeholder = 'VD: Làm xong sớm 5 phút, đề hơi dài ở phần Hình...';
    if (submitBtn) submitBtn.textContent = 'Lưu đề (Chờ chấm)';
  } else {
    if (mistakesLbl) mistakesLbl.textContent = 'Những lỗi sai cần lưu ý (hiển thị trong Chi tiết đề)';
    if (mistakesInp) mistakesInp.placeholder = 'VD: Quên kiểm tra điều kiện xác định của logarit, bấm nhầm Rad/Deg...';
    if (commentLbl) commentLbl.textContent = 'Nhận xét chung về đề & Ghi chú';
    if (commentInp) commentInp.placeholder = 'VD: Đề phân hóa tốt ở Phần III, cần tăng tốc Phần I trong 20 phút...';
    if (submitBtn) submitBtn.textContent = 'Lưu kết quả';
  }
}

function recalcTnPartScore(subject, partKey) {
  const cfg = TN_CONFIG[subject];
  const part = draftScoring.parts[partKey];
  part.auto = true;

  if (partKey === 'p1') {
    const wrongCount = Object.keys(part.wrongs).length;
    part.score = round2(Math.max(0, (cfg.p1Count - wrongCount) * cfg.p1Point));
  } else if (partKey === 'p3') {
    const wrongCount = Object.keys(part.wrongs).length;
    part.score = round2(Math.max(0, (cfg.p3Count - wrongCount) * cfg.p3Point));
  } else if (partKey === 'p2') {
    let sum = 0;
    for (let i = 1; i <= cfg.p2Count; i++) {
      const c = part.questions[i]?.correctItems ?? 4;
      sum += TF_SCORES[c] || 0;
    }
    part.score = round2(sum);
  }
}

function renderScoringEditor() {
  const subject = document.getElementById('exam-subject').value;
  const container = document.getElementById('exam-scoring-container');
  window.StudyOSExamPapers?.normalizeScoringFlags?.(draftScoring, subject);

  if (subject === 'hsg') {
    const presetsObj = window.StudyOSHsgSetsSync?.SCORING_PRESETS || {
      hsg_tphcm_6: { key: 'hsg_tphcm_6', label: 'HSG TP.HCM 6 câu (4-4-3-3-3-3 = 20đ)' }
    };
    const presetKey = draftScoring.presetKey || 'custom';
    const hasSetContext = Boolean(activeExamMasteryRef?.setNodeId);
    const totalMax = calcDraftTotal('hsg', draftScoring).max;

    container.innerHTML = `
      <div class="part-card">
        <div class="part-card-header hsg-scoring-header">
          <div>
            <div class="part-title">Điểm chi tiết (${draftScoring.questions.length} câu/phần · Thang ${totalMax}đ)</div>
            <div class="part-sub">Chọn mẫu thang điểm, tùy chỉnh điểm hoặc bấm ⭐ để đánh dấu câu lưu ý (kể cả câu đạt tối đa).</div>
          </div>
          <div class="hsg-scoring-toolbar">
            <select id="hsg-scoring-preset-select" class="hsg-preset-select" title="Chọn mẫu thang điểm">
              ${Object.values(presetsObj).map(p => `<option value="${escapeHtml(p.key)}" ${presetKey === p.key ? 'selected' : ''}>${escapeHtml(p.label)}</option>`).join('')}
              <option value="custom" ${!presetsObj[presetKey] ? 'selected' : ''}>Tùy chỉnh cấu trúc</option>
            </select>
            <button type="button" class="btn-ghost btn-sm" id="btn-hsg-add-q">+ Thêm câu/phần</button>
            ${hasSetContext ? `<button type="button" class="btn-ghost btn-sm accent-outline" id="btn-hsg-save-set-template" title="Lưu cấu trúc thang điểm này làm mặc định cho cả Bộ đề">💾 Lưu làm mẫu Bộ đề</button>` : ''}
          </div>
        </div>
        <div class="part-detail-body">
          ${draftScoring.questions.map((q, idx) => {
            const qLabel = q.label || `Câu ${q.num}`;
            const lost = Number(q.score) < Number(q.max);
            const isFlagged = Boolean(q.flagged);
            return `
              <div class="hsg-q-row">
                <input type="text" class="hsg-label-input" data-hsg-label="${idx}" value="${escapeHtml(qLabel)}" placeholder="Câu ${q.num}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" />
                <div class="hsg-score-pair">
                  <input type="number" step="0.25" min="0" max="${q.max}" class="hsg-score-input" data-hsg-score="${idx}" value="${q.score}" />
                  <span style="color:var(--text-dim);">/</span>
                  <input type="number" step="0.25" min="0.25" max="100" class="hsg-score-input" data-hsg-max="${idx}" value="${q.max}" title="Điểm tối đa ${escapeHtml(qLabel)}" />
                  <span style="color:var(--text-dim);font-size:12px;">đ</span>
                </div>
                <button type="button" class="ep-flag-btn ${isFlagged ? 'is-active' : ''}" data-hsg-flag="${idx}" title="Đánh dấu ⭐ Câu lưu ý">${isFlagged ? '★' : '☆'}</button>
                ${lost ? `
                  <input type="text" class="wrong-note-input" data-hsg-note="${idx}" value="${escapeHtml(q.note || '')}" placeholder="Ghi lỗi mất điểm ${escapeHtml(qLabel)}..." autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" />
                  <input type="text" class="ep-manual-ans-input" data-hsg-ans="${idx}" value="${escapeHtml(q.manualAnswer || '')}" placeholder="Đáp số đúng..." autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" />
                ` : (isFlagged ? `
                  <input type="text" class="wrong-note-input" data-hsg-flagnote="${idx}" value="${escapeHtml(q.flagNote || '')}" placeholder="⭐ Ghi chú lưu ý cho ${escapeHtml(qLabel)}..." autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" />
                  <input type="text" class="ep-manual-ans-input" data-hsg-ans="${idx}" value="${escapeHtml(q.manualAnswer || '')}" placeholder="Đáp số đúng..." autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" />
                ` : `<span class="hsg-max-reached">Đạt tối đa</span>`)}
                ${draftScoring.questions.length > 1 ? `<button type="button" class="btn-icon hsg-q-del-btn" data-hsg-del="${idx}" title="Xóa câu">✕</button>` : ''}
              </div>`;
          }).join('')}
        </div>
      </div>`;
    hardenVietnameseTextInputs(container);
    updateExamTotalBanner();
    return;
  }

  const cfg = TN_CONFIG[subject];
  const partsMeta = [
    { key: 'p1', title: `Phần I: Trắc nghiệm nhiều lựa chọn (${cfg.p1Count} câu × ${cfg.p1Point}đ)`, max: cfg.p1Max, count: cfg.p1Count },
    { key: 'p2', title: `Phần II: Trắc nghiệm Đúng/Sai (${cfg.p2Count} câu · 0.1–0.25–0.5–1.0đ)`, max: cfg.p2Max, count: cfg.p2Count },
    { key: 'p3', title: `Phần III: Trả lời ngắn (${cfg.p3Count} câu × ${cfg.p3Point}đ)`, max: cfg.p3Max, count: cfg.p3Count }
  ];

  container.innerHTML = partsMeta.map(meta => {
    const p = draftScoring.parts[meta.key];
    if (!p.flagged || typeof p.flagged !== 'object') p.flagged = {};
    let detailHtml = '';

    if (p.open) {
      if (meta.key === 'p1' || meta.key === 'p3') {
        const nums = Array.from({ length: meta.count }, (_, i) => i + 1);
        const wrongKeys = Object.keys(p.wrongs).map(Number).sort((a, b) => a - b);
        const flaggedOnlyKeys = Object.keys(p.flagged)
          .map(Number)
          .filter(n => p.flagged[n] && !p.wrongs[n])
          .sort((a, b) => a - b);
        const pickMode = tnGridPickMode[meta.key] || 'wrong';
        detailHtml = `
          <div class="part-detail-body">
            <div class="ep-grid-toolbar">
              <div style="font-size:12px;color:var(--text-muted);">${pickMode === 'flag' ? 'Đang ở chế độ <strong>⭐ Câu lưu ý</strong> (chạm số câu để gắn/gỡ sao, kể cả câu đúng):' : 'Nhấn vào số câu bạn làm <strong>SAI / BỎ TRỐNG</strong> (điểm phần sẽ tự tính lại):'}</div>
              <div class="ep-grid-mode-switch">
                <button type="button" class="ep-mode-btn ${pickMode === 'wrong' ? 'active' : ''}" data-ep-grid-mode="${meta.key}|wrong">❌ Câu sai</button>
                <button type="button" class="ep-mode-btn is-flag-mode ${pickMode === 'flag' ? 'active' : ''}" data-ep-grid-mode="${meta.key}|flag">⭐ Câu lưu ý</button>
              </div>
            </div>
            <div class="q-grid">
              ${nums.map(n => `
                <button type="button" class="q-btn ${p.wrongs[n] ? 'wrong' : ''} ${p.flagged[n] ? 'is-flagged' : ''}" data-toggle-wrong="${meta.key}|${n}">${n}${p.flagged[n] ? '<span class="q-btn-star">★</span>' : ''}</button>
              `).join('')}
            </div>
            ${wrongKeys.length ? `
              <div class="wrong-editor-list">
                ${wrongKeys.map(n => {
                  const w = p.wrongs[n];
                  const isFl = Boolean(p.flagged[n]);
                  return `
                    <div class="wrong-editor-row">
                      <span class="wrong-q-label">Câu ${n}</span>
                      <button type="button" class="ep-flag-btn ${isFl ? 'is-active' : ''}" data-tn-flag="${meta.key}|${n}" title="Đánh dấu ⭐ Câu lưu ý">${isFl ? '★' : '☆'}</button>
                      <div class="level-selector">
                        ${LEVELS.map(l => `
                          <button type="button" class="lvl-btn ${w.level === l.key ? 'active ' + l.key : ''}" data-wrong-lvl="${meta.key}|${n}|${l.key}" title="${l.full}">${l.label}</button>
                        `).join('')}
                      </div>
                      <input type="text" class="wrong-note-input" data-wrong-note="${meta.key}|${n}" value="${escapeHtml(w.note || '')}" placeholder="Ghi chú ngắn cho câu ${n}..." />
                      <input type="text" class="ep-manual-ans-input ${meta.key === 'p1' ? 'is-compact' : ''}" data-wrong-ans="${meta.key}|${n}" value="${escapeHtml(w.manualAnswer || '')}" placeholder="${meta.key === 'p1' ? 'Đáp án (VD: B)' : 'Đáp án đúng...'}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" />
                    </div>`;
                }).join('')}
              </div>
            ` : `<div style="font-size:12px;color:var(--sub-hoa);">Chưa đánh dấu câu sai nào ở phần này.</div>`}
            ${flaggedOnlyKeys.length ? `
              <div class="ep-flagged-list">
                ${flaggedOnlyKeys.map(n => {
                  const f = p.flagged[n];
                  return `
                    <div class="ep-flagged-row">
                      <span class="ep-flagged-label">⭐ Câu ${n} (Đúng)</span>
                      <input type="text" class="wrong-note-input" data-flag-note="${meta.key}|${n}" value="${escapeHtml((typeof f === 'object' ? f.note : '') || '')}" placeholder="Ghi chú lưu ý câu ${n} (VD: cách làm hay, suýt nhầm)..." />
                      <input type="text" class="ep-manual-ans-input ${meta.key === 'p1' ? 'is-compact' : ''}" data-flag-ans="${meta.key}|${n}" value="${escapeHtml((typeof f === 'object' ? f.manualAnswer : '') || '')}" placeholder="${meta.key === 'p1' ? 'Đáp án (VD: B)' : 'Đáp án đúng...'}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" />
                    </div>`;
                }).join('')}
              </div>
            ` : ''}
          </div>`;
      } else {
        const nums = [1, 2, 3, 4];
        detailHtml = `
          <div class="part-detail-body">
            <div style="font-size:12px;color:var(--text-muted);">Chọn số ý đúng cho từng câu (điểm lũy tiến tự động cộng) hoặc bấm ⭐ để đánh dấu câu lưu ý:</div>
            ${nums.map(n => {
              const q = p.questions[n] || { correctItems: 4, level: 'VDT', note: '' };
              const missed = q.correctItems < 4;
              const isFl = Boolean(p.flagged[n]);
              const flObj = p.flagged[n];
              return `
                <div class="tf-row">
                  <div class="tf-top">
                    <div style="display:flex;align-items:center;gap:6px;">
                      <strong style="font-size:13px;">Câu ${n}</strong>
                      <button type="button" class="ep-flag-btn ${isFl ? 'is-active' : ''}" data-p2-flag="${n}" title="Đánh dấu ⭐ Câu lưu ý">${isFl ? '★' : '☆'}</button>
                    </div>
                    <div class="tf-options">
                      ${[4, 3, 2, 1, 0].map(c => `
                        <button type="button" class="tf-opt-btn ${q.correctItems === c ? (c < 4 ? 'active missed' : 'active') : ''}"
                                data-tf-set="${n}|${c}">${c} ý (${TF_SCORES[c]}đ)</button>
                      `).join('')}
                    </div>
                  </div>
                  ${missed ? `
                    <div class="wrong-editor-row" style="padding:5px 8px;">
                      <span style="font-size:11.5px;color:var(--text-muted);">Mức độ ý sai:</span>
                      <div class="level-selector">
                        ${LEVELS.map(l => `
                          <button type="button" class="lvl-btn ${q.level === l.key ? 'active ' + l.key : ''}" data-tf-lvl="${n}|${l.key}" title="${l.full}">${l.label}</button>
                        `).join('')}
                      </div>
                      <input type="text" class="wrong-note-input" data-tf-note="${n}" value="${escapeHtml(q.note || '')}" placeholder="Sai ý nào (a/b/c/d) & lý do..." />
                      <input type="text" class="ep-manual-ans-input" data-tf-ans="${n}" value="${escapeHtml(q.manualAnswer || '')}" placeholder="Đáp án (VD: Đ-S-Đ-Đ)" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" />
                    </div>
                  ` : (isFl ? `
                    <div class="ep-flagged-row" style="margin-top:6px;">
                      <span class="ep-flagged-label">⭐ Lưu ý</span>
                      <input type="text" class="wrong-note-input" data-flag-note="p2|${n}" value="${escapeHtml((typeof flObj === 'object' ? flObj.note : '') || '')}" placeholder="Ghi chú lưu ý cho Câu ${n} Phần II..." />
                      <input type="text" class="ep-manual-ans-input" data-flag-ans="p2|${n}" value="${escapeHtml((typeof flObj === 'object' ? flObj.manualAnswer : '') || '')}" placeholder="Đáp án (VD: Đ-S-Đ-Đ)" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" />
                    </div>
                  ` : '')}
                </div>`;
            }).join('')}
          </div>`;
      }
    }

    return `
      <div class="part-card">
        <div class="part-card-header">
          <div>
            <div class="part-title">${meta.title}</div>
            <div class="part-sub">Tối đa ${meta.max} điểm</div>
          </div>
          <div class="part-controls">
            <span class="sync-badge ${p.auto ? 'auto' : ''}">${p.auto ? 'Tự động' : 'Nhập tay'}</span>
            <input type="number" step="0.05" min="0" max="${meta.max}" class="part-score-input" data-part-manual="${meta.key}" value="${p.score}" />
            <button type="button" class="btn-ghost btn-sm" data-toggle-part="${meta.key}">
              ${p.open ? 'Thu gọn ▴' : 'Chi tiết từng câu ▾'}
            </button>
          </div>
        </div>
        ${detailHtml}
      </div>`;
  }).join('');

  hardenVietnameseTextInputs(container);
  updateExamTotalBanner();
}

function renderReasonChips(subject, selectedReasons = []) {
  const wrap = document.getElementById('exam-reasons-container');
  if (!wrap) return;
  const managed = getErrorReasons();
  const selectedClean = Array.isArray(selectedReasons)
    ? selectedReasons.map(r => normalizeErrorReasonLabel(r)).filter(Boolean)
    : [];
  const legacyExtras = selectedClean.filter(r => !managed.includes(r));
  const chips = [
    ...managed.map(r => ({ label: r, legacy: false })),
    ...legacyExtras.map(r => ({ label: r, legacy: true }))
  ];
  wrap.innerHTML = chips.map(c => `
    <button type="button" class="reason-chip-btn ${selectedClean.includes(c.label) ? 'active' : ''} ${c.legacy ? 'is-legacy-reason' : ''}" data-reason="${escapeHtml(c.label)}"${c.legacy ? ' title="Nguyên nhân cũ đã xóa khỏi danh sách chọn nhanh (bỏ chọn nếu không muốn giữ trên đề này)"' : ''}>${escapeHtml(c.label)}${c.legacy ? ' <span class="legacy-reason-tag">(cũ)</span>' : ''}</button>
  `).join('');
}

function openExamModal(exam = null, preset = null) {
  const modal = document.getElementById('modal-exam');
  const isGradingPending = Boolean(preset?.autoGrade);
  refreshCategorySelects();

  activeExamMasteryRef = exam?.masteryRef
    ? { ...exam.masteryRef }
    : (preset?.masteryRef ? { ...preset.masteryRef } : null);

  let resolvedHsgSyncRef = exam?.hsgSyncRef
    ? { ...exam.hsgSyncRef }
    : (preset?.hsgSyncRef ? { ...preset.hsgSyncRef } : null);
  let resolvedScoringTemplate = preset?.scoringTemplate || null;
  const M = window.StudyOSMastery;
  if (activeExamMasteryRef && M) {
    if (activeExamMasteryRef.nodeId && typeof M.resolveExamContext === 'function') {
      const eCtx = M.resolveExamContext(activeExamMasteryRef.subjectId, activeExamMasteryRef.nodeId);
      if (eCtx) {
        if (!resolvedHsgSyncRef && eCtx.found?.node?.hsgSyncRef) {
          resolvedHsgSyncRef = { ...eCtx.found.node.hsgSyncRef };
        }
        if (!resolvedScoringTemplate && eCtx.setNode?.scoringTemplate) {
          resolvedScoringTemplate = eCtx.setNode.scoringTemplate;
        }
      }
    } else if (activeExamMasteryRef.setNodeId && typeof M.findNode === 'function') {
      const setHit = M.findNode(activeExamMasteryRef.setNodeId, activeExamMasteryRef.subjectId);
      if (setHit?.node) {
        if (!resolvedHsgSyncRef && setHit.node.hsgSyncRef) {
          resolvedHsgSyncRef = { ...setHit.node.hsgSyncRef };
        }
        if (!resolvedScoringTemplate && setHit.node.scoringTemplate) {
          resolvedScoringTemplate = setHit.node.scoringTemplate;
        }
      }
    }
  }
  activeExamHsgSyncRef = resolvedHsgSyncRef;
  activeExamPresetCategoryId = (!exam && preset?.categoryId) ? String(preset.categoryId) : '';
  updateExamMasteryLinkBanner();

  document.getElementById('modal-exam-title').textContent = isGradingPending
    ? 'Nhập điểm & Chữa đề thi'
    : (exam ? 'Chi tiết & Chỉnh sửa đề thi' : 'Thêm kết quả đề thi thử');
  document.getElementById('btn-delete-exam').classList.toggle('hidden', !exam);

  const sub = exam ? exam.subject : (preset?.subject || 'hsg');
  document.getElementById('exam-id').value = exam ? exam.id : '';
  document.getElementById('exam-subject').value = sub;
  document.getElementById('exam-name').value = exam ? exam.name : (preset?.name || '');
  document.getElementById('exam-date').value = exam ? exam.date : (preset?.date || formatDateISO(new Date()));
  document.getElementById('exam-duration').value = exam ? exam.duration : (preset?.duration || SUBJECTS[sub].defaultTime);
  document.getElementById('exam-default-time-hint').textContent = `(mặc định ${SUBJECTS[sub].defaultTime}p)`;

  const catSel = document.getElementById('exam-category');
  if (catSel) {
    const targetCat = exam?.categoryId || preset?.categoryId || getDefaultCategoryIdForSubject(sub);
    if ((state.examCategories || []).some(c => c.id === targetCat)) catSel.value = targetCat;
  }

  const isPending = isGradingPending ? false : Boolean(exam ? exam.pending : preset?.pending);
  const pendingCb = document.getElementById('exam-is-pending');
  if (pendingCb) pendingCb.checked = isPending;

  const estSource = exam ? exam.estimatedScore : preset?.estimatedScore;
  const hasEst = estSource !== null && estSource !== undefined && estSource !== '';
  const estInp = document.getElementById('exam-est-score');
  if (estInp) estInp.value = hasEst ? estSource : '';

  const estCompareEl = document.getElementById('exam-est-compare-hint');
  if (estCompareEl) {
    if (hasEst && !isPending) {
      estCompareEl.textContent = `Bạn từng ước lượng: ${Number(estSource).toFixed(2)}đ`;
      estCompareEl.classList.remove('hidden');
    } else {
      estCompareEl.classList.add('hidden');
    }
  }

  document.getElementById('exam-topics').value = exam ? (exam.topics || '') : (preset?.topics || '');
  document.getElementById('exam-mistakes').value = exam ? (exam.mistakes || '') : (preset?.mistakes || '');
  document.getElementById('exam-comment').value = exam ? (exam.comment || '') : (preset?.comment || '');

  renderReasonChips(sub, exam ? (exam.reasons || []) : (preset?.reasons || []));

  const rawScoring = exam && exam.scoring
    ? JSON.parse(JSON.stringify(exam.scoring))
    : (preset && preset.scoring ? JSON.parse(JSON.stringify(preset.scoring)) : null);
  if (rawScoring && sub === 'hsg' && window.StudyOSHsgSetsSync?.normalizeExamScoring) {
    draftScoring = window.StudyOSHsgSetsSync.normalizeExamScoring(rawScoring, resolvedScoringTemplate) || createEmptyScoring(sub, resolvedScoringTemplate);
  } else if (rawScoring) {
    draftScoring = rawScoring;
  } else {
    draftScoring = createEmptyScoring(sub, resolvedScoringTemplate);
  }

  tnGridPickMode = { p1: 'wrong', p3: 'wrong' };
  window.StudyOSExamPapers?.normalizeScoringFlags?.(draftScoring, sub);
  renderScoringEditor();
  syncExamPendingUI();
  const autoAiChk = document.getElementById('exam-auto-ai-extract');
  if (autoAiChk) {
    autoAiChk.checked = state.settings?.autoAiExtractOnExamSave !== false;
  }
  const attachHost = document.getElementById('exam-paper-attach-host');
  if (attachHost && window.StudyOSExamPapers) {
    window.StudyOSExamPapers.loadDraftPaperForExam(exam ? exam.id : '').then(() => {
      window.StudyOSExamPapers.renderPaperAttachmentSection(attachHost);
    });
  }
  modal.classList.remove('hidden');
}

function applyScannedExamToModal(parsed) {
  if (!parsed || typeof parsed !== 'object') return false;

  const examIdEl = document.getElementById('exam-id');
  const subjectEl = document.getElementById('exam-subject');
  if (!subjectEl) return false;

  const isCreatingNew = !examIdEl || !examIdEl.value;
  if (
    isCreatingNew &&
    typeof parsed.subject === 'string' &&
    SUBJECTS[parsed.subject] &&
    parsed.subject !== 'other'
  ) {
    if (subjectEl.value !== parsed.subject) {
      subjectEl.value = parsed.subject;
      subjectEl.dispatchEvent(new Event('change'));
    }
  }

  const sub = subjectEl.value;
  if (
    !draftScoring ||
    (sub === 'hsg' && draftScoring.mode !== 'hsg') ||
    (sub !== 'hsg' && draftScoring.mode !== 'tn')
  ) {
    draftScoring = createEmptyScoring(sub);
  }

  // Quét bảng điểm nghĩa là đã chấm điểm -> tắt trạng thái Chờ chấm
  const pendingCb = document.getElementById('exam-is-pending');
  if (pendingCb && pendingCb.checked) {
    pendingCb.checked = false;
  }

  const nameEl = document.getElementById('exam-name');
  if (nameEl && !nameEl.value.trim() && typeof parsed.examName === 'string' && parsed.examName.trim()) {
    nameEl.value = parsed.examName.trim();
  }

  const durEl = document.getElementById('exam-duration');
  if (durEl && parsed.duration !== undefined && parsed.duration !== null && parsed.duration !== '') {
    const dur = parseInt(parsed.duration, 10);
    if (Number.isFinite(dur) && dur >= 5 && dur <= 360) {
      durEl.value = String(dur);
    }
  }

  if (sub === 'hsg') {
    if (Array.isArray(parsed.hsgQuestions) && parsed.hsgQuestions.length > 0) {
      const normalized = parsed.hsgQuestions.map((q, idx) => {
        const rawMax = Number(q?.max);
        const max = Number.isFinite(rawMax) && rawMax > 0 ? round2(Math.min(20, Math.max(0.5, rawMax))) : (idx < 2 ? 4 : 3);
        const rawScore = Number(q?.score);
        const score = Number.isFinite(rawScore) ? round2(Math.max(0, Math.min(max, rawScore))) : max;
        const num = Number.isInteger(Number(q?.num)) && Number(q.num) > 0 ? Number(q.num) : idx + 1;
        return {
          num,
          max,
          score,
          note: typeof q?.note === 'string' ? q.note.trim() : ''
        };
      });
      draftScoring = { mode: 'hsg', questions: normalized };
    }
  } else if (TN_CONFIG[sub]) {
    const cfg = TN_CONFIG[sub];
    const fb = parsed.partScoresFallback && typeof parsed.partScoresFallback === 'object'
      ? parsed.partScoresFallback
      : null;

    // Phần I
    if (Array.isArray(parsed.p1WrongNums)) {
      const uniqueWrongs = Array.from(new Set(
        parsed.p1WrongNums
          .map(n => parseInt(n, 10))
          .filter(n => Number.isInteger(n) && n >= 1 && n <= cfg.p1Count)
      )).sort((a, b) => a - b);
      draftScoring.parts.p1.wrongs = {};
      uniqueWrongs.forEach(n => {
        draftScoring.parts.p1.wrongs[n] = { level: 'TH', note: '' };
      });
      recalcTnPartScore(sub, 'p1');
      draftScoring.parts.p1.open = uniqueWrongs.length > 0;
    } else if (fb && fb.p1 !== undefined && fb.p1 !== null && fb.p1 !== '' && Number.isFinite(Number(fb.p1))) {
      draftScoring.parts.p1.score = round2(Math.max(0, Math.min(cfg.p1Max, Number(fb.p1))));
      draftScoring.parts.p1.auto = false;
    }

    // Phần II
    if (parsed.p2CorrectCounts && typeof parsed.p2CorrectCounts === 'object' && Object.keys(parsed.p2CorrectCounts).length > 0) {
      let hasMissed = false;
      for (let i = 1; i <= cfg.p2Count; i++) {
        const raw = parsed.p2CorrectCounts[String(i)] !== undefined
          ? parsed.p2CorrectCounts[String(i)]
          : parsed.p2CorrectCounts[i];
        const parsedCount = raw !== undefined && raw !== null && raw !== '' ? parseInt(raw, 10) : 4;
        const c = Number.isInteger(parsedCount) ? Math.max(0, Math.min(4, parsedCount)) : 4;
        if (!draftScoring.parts.p2.questions[i]) {
          draftScoring.parts.p2.questions[i] = { correctItems: c, level: 'VDT', note: '' };
        } else {
          draftScoring.parts.p2.questions[i].correctItems = c;
        }
        if (c < 4) hasMissed = true;
      }
      recalcTnPartScore(sub, 'p2');
      draftScoring.parts.p2.open = hasMissed;
    } else if (fb && fb.p2 !== undefined && fb.p2 !== null && fb.p2 !== '' && Number.isFinite(Number(fb.p2))) {
      draftScoring.parts.p2.score = round2(Math.max(0, Math.min(cfg.p2Max, Number(fb.p2))));
      draftScoring.parts.p2.auto = false;
    }

    // Phần III
    if (Array.isArray(parsed.p3WrongNums)) {
      const uniqueWrongs = Array.from(new Set(
        parsed.p3WrongNums
          .map(n => parseInt(n, 10))
          .filter(n => Number.isInteger(n) && n >= 1 && n <= cfg.p3Count)
      )).sort((a, b) => a - b);
      draftScoring.parts.p3.wrongs = {};
      uniqueWrongs.forEach(n => {
        draftScoring.parts.p3.wrongs[n] = { level: 'VDT', note: '' };
      });
      recalcTnPartScore(sub, 'p3');
      draftScoring.parts.p3.open = uniqueWrongs.length > 0;
    } else if (fb && fb.p3 !== undefined && fb.p3 !== null && fb.p3 !== '' && Number.isFinite(Number(fb.p3))) {
      draftScoring.parts.p3.score = round2(Math.max(0, Math.min(cfg.p3Max, Number(fb.p3))));
      draftScoring.parts.p3.auto = false;
    }
  }

  const normalizeScanNoteField = (val) => {
    if (typeof val === 'string') return val.trim();
    if (Array.isArray(val)) return val.map(x => String(x || '').trim()).filter(Boolean).join('\n');
    return '';
  };

  const appendScanText = (el, text) => {
    const clean = normalizeScanNoteField(text);
    if (!el || !clean) return;
    const cur = (el.value || '').trim();
    if (!cur) {
      el.value = clean;
    } else if (!cur.includes(clean)) {
      el.value = cur + '\n' + clean;
    }
  };

  const mistakesEl = document.getElementById('exam-mistakes');
  const commentEl = document.getElementById('exam-comment');
  const mistakesText = normalizeScanNoteField(parsed.mistakes);
  const commentText = normalizeScanNoteField(parsed.comment);

  if (mistakesText || commentText) {
    appendScanText(mistakesEl, mistakesText);
    appendScanText(commentEl, commentText);
  } else {
    const legacyNotesText = normalizeScanNoteField(parsed.notes);
    if (legacyNotesText) {
      if (mistakesEl && !mistakesEl.value.trim()) {
        mistakesEl.value = legacyNotesText;
      } else if (commentEl && !commentEl.value.trim()) {
        commentEl.value = legacyNotesText;
      } else {
        appendScanText(commentEl, legacyNotesText);
      }
    }
  }

  renderScoringEditor();
  updateExamTotalBanner();
  syncExamPendingUI();
  return true;
}
window.applyScannedExamToModal = applyScannedExamToModal;

function extractWrongItemsFromExam(exam) {
  const list = [];
  if (!exam.scoring || exam.pending) return list;

  if (exam.subject === 'hsg') {
    (exam.scoring.questions || []).forEach((q, idx) => {
      if (q.score === null || q.score === undefined || q.score === '') return;
      if (Number(q.score) < Number(q.max)) {
        const num = Number(q.num) || (idx + 1);
        const qLabel = q.label || `Câu ${num}`;
        list.push({ uid: `hsg_${num}`, label: `${qLabel} (${q.score}/${q.max}đ)`, level: null, note: q.note || '' });
      }
    });
  } else if (exam.scoring.parts) {
    const { p1, p2, p3 } = exam.scoring.parts;
    Object.entries(p1.wrongs || {}).forEach(([n, w]) => {
      list.push({ uid: `p1_${n}`, label: `Phần I - Câu ${n}`, level: w.level || 'TH', note: w.note || '' });
    });
    Object.entries(p2.questions || {}).forEach(([n, q]) => {
      if (q.correctItems < 4) {
        list.push({ uid: `p2_${n}`, label: `Phần II - Câu ${n} (${q.correctItems}/4 ý)`, level: q.level || 'VDT', note: q.note || '' });
      }
    });
    Object.entries(p3.wrongs || {}).forEach(([n, w]) => {
      list.push({ uid: `p3_${n}`, label: `Phần III - Câu ${n}`, level: w.level || 'VDT', note: w.note || '' });
    });
  }
  return list;
}
window.extractWrongItemsFromExam = extractWrongItemsFromExam;

function renderExamsTable() {
  if (typeof window.refreshUnifiedExamsView === 'function') {
    window.refreshUnifiedExamsView();
  }
}

// ================= MISTAKES SHIM & EXAM DETAIL POPUP (#modal-exam-detail) =================
function renderMistakes() {
  // Đã tích hợp hoàn toàn vào Popup Chi tiết Đề thi (#modal-exam-detail) và Tab Chuyên đề & Luyện đề.
}

let activeExamDetailContext = null;

function formatEdFocusSeconds(sec = 0) {
  const M = window.StudyOSMastery;
  if (M && typeof M.formatDurationShort === 'function') {
    return M.formatDurationShort(sec);
  }
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  if (s <= 0) return '0p';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0 && m > 0) return `${h}g${m}p`;
  if (h > 0) return `${h}g`;
  if (m > 0) return `${m}p`;
  return `${s}s`;
}

function getEdScoreTier(score, maxScore, subject) {
  const M = window.StudyOSMastery;
  let lvl = 0;
  if (M && typeof M.suggestLevelFromScore === 'function') {
    lvl = M.suggestLevelFromScore(score, maxScore, subject);
  } else {
    const s = Number(score);
    const m = Number(maxScore);
    if (Number.isFinite(s)) {
      if (subject === 'hsg' || m >= 18) {
        lvl = s >= 16.5 ? 3 : (s >= 13 ? 2 : 1);
      } else {
        const s10 = m > 0 && m !== 10 ? (s / m) * 10 : s;
        lvl = s10 >= 8.5 ? 3 : (s10 >= 7.0 ? 2 : 1);
      }
    }
  }
  if (lvl === 3) return { cls: 'is-strong', label: 'Vững' };
  if (lvl === 2) return { cls: 'is-ok', label: 'Tạm ổn' };
  if (lvl === 1) return { cls: 'is-weak', label: 'Cần ôn kỹ' };
  return { cls: 'is-none', label: 'Chưa xếp loại' };
}

function closeExamDetailModal() {
  const edm = document.getElementById('modal-exam-detail');
  if (edm) {
    if (window.StudyOSModalStack && window.StudyOSModalStack.hideModalSmooth) window.StudyOSModalStack.hideModalSmooth(edm);
    else edm.classList.add('hidden');
  }
  activeExamDetailContext = null;
}
window.closeExamDetailModal = closeExamDetailModal;

function buildEdHsgSyncUi(hsgSyncRef) {
  if (!hsgSyncRef || !hsgSyncRef.setId || !hsgSyncRef.examId) {
    return { badgeHtml: '', pagesPillHtml: '', actionsBarHtml: '' };
  }
  const syncApi = window.StudyOSHsgSetsSync;
  const modeMap = { pdf: 'PDF', katex: 'KaTeX', hybrid: 'Hybrid' };
  const modeTxt = modeMap[hsgSyncRef.mode] || '';
  const badgeHtml = `<span class="hsg-source-badge">🔗 Kho HSG${modeTxt ? ` · ${modeTxt}` : ''}</span>`;

  let pagesStr = '';
  if (hsgSyncRef.examPages?.start) {
    const es = hsgSyncRef.examPages.start;
    const ee = hsgSyncRef.examPages.end;
    pagesStr += `Đề tr.${es}${ee && ee !== es ? `–${ee}` : ''}`;
  }
  if (hsgSyncRef.answerPages?.start) {
    const as = hsgSyncRef.answerPages.start;
    const ae = hsgSyncRef.answerPages.end;
    pagesStr += `${pagesStr ? ' · ' : ''}Đáp án tr.${as}${ae && ae !== as ? `–${ae}` : ''}`;
  }
  const pagesPillHtml = pagesStr ? `<span class="ed-meta-pill">📄 ${escapeHtml(pagesStr)}</span>` : '';

  let actionsBarHtml = '';
  if (syncApi && typeof syncApi.buildExamDeepLink === 'function') {
    const examUrl = normalizeUrl(syncApi.buildExamDeepLink(hsgSyncRef.setId, hsgSyncRef.examId, { tab: 'exam' }));
    const hasAnswer = Boolean(hsgSyncRef.answerPages?.start || hsgSyncRef.mode === 'katex' || hsgSyncRef.mode === 'hybrid');
    const ansUrl = hasAnswer ? normalizeUrl(syncApi.buildExamDeepLink(hsgSyncRef.setId, hsgSyncRef.examId, { tab: 'answer' })) : '';
    const printUrl = normalizeUrl(syncApi.buildExamDeepLink(hsgSyncRef.setId, hsgSyncRef.examId, { tab: 'exam', action: 'print' }));
    actionsBarHtml = `
      <div class="ed-hsg-actions-bar">
        ${examUrl ? `<a class="btn-ghost btn-sm hsg-deeplink-btn" href="${escapeHtml(examUrl)}" target="_blank" rel="noopener noreferrer">📄 Mở đề (HSG) ↗</a>` : ''}
        ${ansUrl ? `<a class="btn-ghost btn-sm hsg-deeplink-btn" href="${escapeHtml(ansUrl)}" target="_blank" rel="noopener noreferrer">🔑 Mở đáp án ↗</a>` : ''}
        ${printUrl ? `<a class="btn-ghost btn-sm hsg-deeplink-btn" href="${escapeHtml(printUrl)}" target="_blank" rel="noopener noreferrer">🖨 In đề</a>` : ''}
      </div>
    `;
  }
  return { badgeHtml, pagesPillHtml, actionsBarHtml };
}

function openExamDetailModal(examOrId, opts = {}) {
  const modal = document.getElementById('modal-exam-detail');
  if (!modal) return;
  const titleEl = document.getElementById('ed-modal-title');
  const metaRowEl = document.getElementById('ed-meta-row');
  const bodyEl = document.getElementById('exam-detail-body');
  const footerEl = document.getElementById('exam-detail-footer');
  if (!titleEl || !metaRowEl || !bodyEl || !footerEl) return;

  const M = window.StudyOSMastery;
  let exam = null;
  if (typeof examOrId === 'string') {
    exam = (state.exams || []).find(x => x.id === examOrId) || null;
  } else if (examOrId && typeof examOrId === 'object') {
    exam = (examOrId.id ? (state.exams || []).find(x => x.id === examOrId.id) : null) || examOrId;
  }

  // CHẾ ĐỘ 1: ĐỀ CHƯA LÀM TRONG BỘ ĐỀ
  if (!exam && opts.unattemptedNode) {
    const node = opts.unattemptedNode;
    const subId = opts.subjectId || opts.masteryRef?.subjectId || '';
    const eCtx = opts.examContext || (M && subId ? M.resolveExamContext(subId, node.id) : null);
    const subKey = eCtx?.examSubject || (SUBJECTS[subId] ? subId : 'toan');
    const sub = SUBJECTS[subKey] || SUBJECTS.toan;
    const setNode = eCtx?.setNode || null;
    const duration = eCtx?.duration || sub.defaultTime || 50;
    const maxScore = Number(eCtx?.maxScore) || Number(node.examMaxScore) || Number(setNode?.scoringTemplate?.maxScore) || sub.maxScore;
    const catId = eCtx?.categoryId || setNode?.examCategoryId || getDefaultCategoryIdForSubject(subKey);
    const cat = getExamCategoryObj(catId);
    const foundDepth = eCtx?.found?.depth || 2;
    const focusSec = M ? M.getNodeMetrics(node, foundDepth).totalSeconds : (Number(node.directSeconds) || 0);
    const safeLink = node.link ? normalizeUrl(node.link) : '';
    const pathLabels = eCtx?.found?.path ? eCtx.found.path.slice(0, -1).map(n => n.name) : (setNode ? [setNode.name] : []);
    const hsgUi = buildEdHsgSyncUi(node.hsgSyncRef);

    activeExamDetailContext = {
      mode: 'unattempted',
      subjectId: eCtx?.subject?.id || subId,
      nodeId: node.id,
      setNodeId: setNode?.id || ''
    };

    titleEl.textContent = node.name || 'Đề thi chưa làm';
    metaRowEl.innerHTML = `
      <span class="subject-badge ${subKey}">${escapeHtml(sub.name)}</span>
      <span class="cat-badge-sm" style="margin-top:0;"><span class="cat-dot" style="background:${cat.color};"></span>${escapeHtml(cat.name)}</span>
      ${hsgUi.badgeHtml}
      ${setNode ? `<button type="button" class="exam-mastery-ref-badge" id="btn-ed-jump-mastery" title="Xem đề này trong tab Chuyên đề">📘 ${escapeHtml(setNode.name)}</button>` : ''}
      <span class="ed-meta-pill">⏱ ${duration} phút chuẩn</span>
      ${hsgUi.pagesPillHtml}
      ${focusSec > 0 ? `<span class="ed-meta-pill is-focus">🎯 Focus: ${escapeHtml(formatEdFocusSeconds(focusSec))}</span>` : ''}
      ${safeLink ? `<a class="ed-link-pill" href="${escapeHtml(safeLink)}" target="_blank" rel="noopener noreferrer">🔗 Mở đề / tài liệu ↗</a>` : ''}
    `;

    bodyEl.innerHTML = `
      <div class="ed-hero-card is-todo">
        <div class="ed-hero-left">
          <span class="ed-status-pill is-todo">○ Chưa làm · ${duration} phút chuẩn</span>
          <div class="ed-hero-sub">Đề thi này nằm trong Bộ đề và chưa có bài làm hoặc điểm số. Bạn có thể bấm <strong>⏱ Thi thật</strong> để bấm giờ trực tiếp hoặc <strong>✎ Nhập điểm ngay</strong> nếu đã làm xong.</div>
        </div>
        <div class="ed-hero-score-wrap">
          <div class="ed-hero-score is-todo">— <small>/ ${maxScore}</small></div>
        </div>
      </div>

      ${hsgUi.actionsBarHtml}

      ${pathLabels.length ? `
        <div class="ed-section">
          <div class="ed-section-title">Vị trí trong Bản đồ Chuyên đề</div>
          <div class="ed-path-text">${escapeHtml([eCtx?.subject?.name || sub.name].concat(pathLabels).join(' › '))}</div>
        </div>
      ` : ''}

      ${node.note ? `
        <div class="ed-section">
          <div class="ed-section-title">Ghi chú mục đề</div>
          <div class="ed-comment-box">${escapeHtml(node.note)}</div>
        </div>
      ` : ''}
    `;

    footerEl.innerHTML = `
      <button type="button" class="btn-danger btn-sm" id="btn-ed-delete-node">🗑 Xóa đề</button>
      <div class="ed-footer-actions">
        <button type="button" class="btn-ghost btn-sm" id="btn-ed-schedule-node">📅 Xếp lịch</button>
        <button type="button" class="btn-ghost btn-sm" id="btn-ed-edit-node">✎ Sửa mục</button>
        <button type="button" class="btn-ghost btn-sm" id="btn-ed-focus-node">▶ Focus</button>
        <button type="button" class="btn-ghost btn-sm mastery-exam-timer-btn" id="btn-ed-timer-node">⏱ Thi thật</button>
        <button type="button" class="btn-primary btn-sm" id="btn-ed-grade-node">✎ Nhập điểm ngay</button>
      </div>
    `;

    modal.classList.remove('hidden');
    return;
  }

  if (!exam) return;

  // CHẾ ĐỘ 2 & 3: ĐỀ ĐÃ CHẤM HOẶC ĐỀ CHỜ CHẤM
  const sub = SUBJECTS[exam.subject] || SUBJECTS.toan;
  const cat = getExamCategoryObj(exam.categoryId);
  const ref = opts.masteryRef || exam.masteryRef || null;
  const nodeHit = (ref?.nodeId && M && typeof M.findNode === 'function')
    ? M.findNode(ref.nodeId, ref.subjectId)
    : null;
  const setHit = (ref?.setNodeId && M && typeof M.findNode === 'function')
    ? M.findNode(ref.setNodeId, ref.subjectId)
    : null;
  const node = opts.node || nodeHit?.node || null;
  const setLabel = setHit?.node?.name || (nodeHit?.path?.length > 1 ? nodeHit.path[nodeHit.path.length - 2].name : 'Bộ đề');
  const safeLink = node?.link ? normalizeUrl(node.link) : '';
  const hsgSyncRef = exam.hsgSyncRef || node?.hsgSyncRef || null;
  const hsgUi = buildEdHsgSyncUi(hsgSyncRef);

  let focusSec = 0;
  if (nodeHit && M) {
    focusSec = M.getNodeMetrics(nodeHit.node, nodeHit.depth).totalSeconds;
  } else if (state.pomodoro?.tasks) {
    const pt = state.pomodoro.tasks.find(t => t.examId === exam.id || t.id === `pt_exam_${exam.id}`);
    if (pt) {
      focusSec = (Number(pt.directSeconds) || 0) + (pt.subtasks || []).reduce((s, st) => s + (Number(st.seconds) || 0), 0);
    }
  }

  activeExamDetailContext = {
    mode: exam.pending ? 'pending' : 'graded',
    examId: exam.id,
    masteryRef: ref ? { ...ref } : null
  };

  titleEl.textContent = exam.name || 'Chi tiết đề thi';
  metaRowEl.innerHTML = `
    <span class="subject-badge ${exam.subject}">${escapeHtml(sub.name)}</span>
    <span class="cat-badge-sm" style="margin-top:0;"><span class="cat-dot" style="background:${cat.color};"></span>${escapeHtml(cat.name)}</span>
    ${hsgUi.badgeHtml}
    ${ref?.nodeId ? `<button type="button" class="exam-mastery-ref-badge" id="btn-ed-jump-mastery" title="Xem đề này trong tab Chuyên đề">📘 ${escapeHtml(setLabel)}</button>` : ''}
    ${exam.date ? `<span class="ed-meta-pill">📅 ${formatDateVN(exam.date)}</span>` : ''}
    <span class="ed-meta-pill">⏱ ${exam.duration || sub.defaultTime} phút</span>
    ${hsgUi.pagesPillHtml}
    ${focusSec > 0 ? `<span class="ed-meta-pill is-focus">🎯 Focus chữa đề: ${escapeHtml(formatEdFocusSeconds(focusSec))}</span>` : ''}
    ${safeLink ? `<a class="ed-link-pill" href="${escapeHtml(safeLink)}" target="_blank" rel="noopener noreferrer">🔗 Mở đề / tài liệu ↗</a>` : ''}
  `;

  const isPending = Boolean(exam.pending);
  const hasEst = exam.estimatedScore !== null && exam.estimatedScore !== undefined && exam.estimatedScore !== '';

  let heroHtml = '';
  if (isPending) {
    heroHtml = `
      <div class="ed-hero-card is-pending">
        <div class="ed-hero-left">
          <span class="ed-status-pill is-pending">⏳ Chờ chấm điểm</span>
          <div class="ed-hero-sub">Đề đang chờ đáp án hoặc thầy sửa. Nhấn <strong>✎ Nhập điểm ngay</strong> để vào điểm từng phần và ghi nhận lỗi sai.</div>
        </div>
        <div class="ed-hero-score-wrap">
          ${hasEst
            ? `<div class="ed-est-label">Tự ước lượng</div><div class="ed-hero-score is-ok">${Number(exam.estimatedScore).toFixed(2)} <small>/ ${exam.maxScore}</small></div>`
            : `<div class="ed-hero-score is-pending">⏳ <small>/ ${exam.maxScore}</small></div>`}
        </div>
      </div>
      ${hsgUi.actionsBarHtml}`;
  } else {
    const tier = getEdScoreTier(exam.totalScore, exam.maxScore, exam.subject);
    let estDiffHtml = '';
    if (hasEst) {
      const diff = round2(Number(exam.totalScore) - Number(exam.estimatedScore));
      const sign = diff > 0 ? '+' : '';
      estDiffHtml = `<div class="ed-est-compare">Ước lượng trước đó: <strong>${Number(exam.estimatedScore).toFixed(2)}đ</strong> (${sign}${diff.toFixed(2)}đ)</div>`;
    }
    heroHtml = `
      <div class="ed-hero-card ${tier.cls}">
        <div class="ed-hero-left">
          <span class="ed-status-pill ${tier.cls}">${tier.label}</span>
          ${estDiffHtml || `<div class="ed-hero-sub">Tổng điểm chính thức (${escapeHtml(sub.name)} · Thang ${exam.maxScore}đ)</div>`}
        </div>
        <div class="ed-hero-score-wrap">
          <div class="ed-hero-score ${tier.cls}">${Number(exam.totalScore).toFixed(2)} <small>/ ${exam.maxScore}</small></div>
        </div>
      </div>
      ${hsgUi.actionsBarHtml}`;
  }

  let partsHtml = '';
  if (!isPending) {
    if (exam.subject === 'hsg' && Array.isArray(exam.scoring?.questions)) {
      partsHtml = `
        <div class="ed-section">
          <div class="ed-section-title">Điểm từng câu/phần (${exam.scoring.questions.length} câu · Tổng ${exam.maxScore}đ)</div>
          <div class="ed-hsg-grid">
            ${exam.scoring.questions.map(q => {
              const qMax = Number(q.max) || 3;
              const hasQScore = q.score !== null && q.score !== undefined && q.score !== '';
              const qScore = hasQScore ? Number(q.score) : 0;
              const qLabel = q.label || `Câu ${q.num}`;
              const pct = hasQScore ? Math.max(0, Math.min(100, Math.round((qScore / qMax) * 100))) : 0;
              const qTier = !hasQScore ? 'is-neutral' : (pct >= 99.5 ? 'is-strong' : (pct >= 50 ? 'is-ok' : 'is-weak'));
              return `
                <div class="ed-hsg-q-card ${qTier}">
                  <div class="ed-hsg-q-top">
                    <strong>${escapeHtml(qLabel)}</strong>
                    <span class="ed-q-score ${qTier}">${hasQScore ? qScore : '—'} / ${qMax}đ</span>
                  </div>
                  <div class="ed-mini-bar"><div class="ed-mini-fill ${qTier}" style="width:${pct}%;"></div></div>
                  ${q.note ? `<div class="ed-q-note">${escapeHtml(q.note)}</div>` : ''}
                </div>`;
            }).join('')}
          </div>
        </div>`;
    } else if (exam.scoring?.parts && TN_CONFIG[exam.subject]) {
      const cfg = TN_CONFIG[exam.subject];
      const { p1, p2, p3 } = exam.scoring.parts;
      const p1Wrongs = Object.keys(p1?.wrongs || {}).length;
      const p3Wrongs = Object.keys(p3?.wrongs || {}).length;
      const p2Missed = Object.entries(p2?.questions || {})
        .filter(([, q]) => (q?.correctItems ?? 4) < 4)
        .map(([n, q]) => `C${n}: ${q.correctItems}/4ý`);

      partsHtml = `
        <div class="ed-section">
          <div class="ed-section-title">Phân tích điểm từng phần</div>
          <div class="ed-parts-grid">
            <div class="ed-part-card">
              <div class="ed-part-label">Phần I · Trắc nghiệm</div>
              <div class="ed-part-score">${Number(p1?.score ?? 0).toFixed(2)} <small>/ ${cfg.p1Max}đ</small></div>
              <div class="ed-part-sub">${p1Wrongs > 0 ? `Sai ${p1Wrongs}/${cfg.p1Count} câu` : `Đúng hết ${cfg.p1Count} câu`}</div>
            </div>
            <div class="ed-part-card">
              <div class="ed-part-label">Phần II · Đúng / Sai</div>
              <div class="ed-part-score">${Number(p2?.score ?? 0).toFixed(2)} <small>/ ${cfg.p2Max}đ</small></div>
              <div class="ed-part-sub">${p2Missed.length ? escapeHtml(p2Missed.join(' · ')) : `Đạt tối đa ${cfg.p2Count} câu`}</div>
            </div>
            <div class="ed-part-card">
              <div class="ed-part-label">Phần III · Trả lời ngắn</div>
              <div class="ed-part-score">${Number(p3?.score ?? 0).toFixed(2)} <small>/ ${cfg.p3Max}đ</small></div>
              <div class="ed-part-sub">${p3Wrongs > 0 ? `Sai ${p3Wrongs}/${cfg.p3Count} câu` : `Đúng hết ${cfg.p3Count} câu`}</div>
            </div>
          </div>
        </div>`;
    }
  }

  const topicChips = String(exam.topics || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
  const reasons = Array.isArray(exam.reasons) ? exam.reasons.filter(Boolean) : [];
  const wrongs = extractWrongItemsFromExam(exam);
  const flaggedItems = window.StudyOSExamPapers?.extractFlaggedItems?.(exam) || [];
  const mistakesText = (exam.mistakes || '').trim();
  const commentText = (exam.comment || '').trim();
  const nodeNoteText = (node?.note || '').trim();
  const showDistinctNodeNote = Boolean(nodeNoteText && nodeNoteText !== mistakesText && nodeNoteText !== commentText);

  const hasAnyReflection = Boolean(
    topicChips.length || reasons.length || mistakesText || wrongs.length || flaggedItems.length || commentText || showDistinctNodeNote
  );

  const canCreateFc = typeof window.openFlashcardEditorFromMistake === 'function' || Boolean(window.StudyOSFlashcards);
  const buildEdFcBtn = (item, kind) => {
    if (!canCreateFc || !item?.uid) return '';
    const refKey = `exam:${exam.id}:${item.uid}`;
    const exists = Boolean(window.StudyOSFlashcards?.findBySourceRef?.(refKey));
    const lbl = exists ? '🃏 Đã tạo thẻ' : '🃏 Tạo Flashcard';
    const title = exists
      ? 'Đã tạo thẻ Flashcard cho câu này — nhấn để mở chỉnh sửa'
      : 'Tạo thẻ Flashcard Lỗi sai từ câu này';
    return `<button type="button" class="ed-fc-btn ${exists ? 'is-linked' : ''}" data-ed-create-fc="${escapeHtml(item.uid)}" data-ed-fc-kind="${kind}" data-ed-fc-ref="${escapeHtml(refKey)}" title="${title}">${lbl}</button>`;
  };
  if (activeExamDetailContext) {
    activeExamDetailContext.fcWrongItems = wrongs;
    activeExamDetailContext.fcFlaggedItems = flaggedItems;
  }

  const reflectionHtml = `
    ${topicChips.length ? `
      <div class="ed-section">
        <div class="ed-section-title">Chuyên đề liên quan</div>
        <div class="ed-chips-row">${topicChips.map(t => `<span class="ed-topic-chip">${escapeHtml(t)}</span>`).join('')}</div>
      </div>` : ''}

    ${reasons.length ? `
      <div class="ed-section">
        <div class="ed-section-title">Nguyên nhân mất điểm</div>
        <div class="ed-chips-row">${reasons.map(r => `<span class="reason-tag-sm">${escapeHtml(r)}</span>`).join('')}</div>
      </div>` : ''}

    ${mistakesText ? `
      <div class="ed-section">
        <div class="ed-section-title">${isPending ? 'Câu đang phân vân / Chỗ kẹt cần lưu ý' : 'Ghi chú lỗi sai & bẫy đề'}</div>
        <div class="ed-mistake-box">${escapeHtml(mistakesText)}</div>
      </div>` : ''}

    ${wrongs.length ? `
      <div class="ed-section">
        <div class="ed-section-title">Danh sách câu sai chi tiết (${wrongs.length})</div>
        <div class="ed-wrong-list">
          ${wrongs.map(w => `
            <div class="ed-wrong-item">
              <span class="level-badge ${w.level || 'HSG'}">${w.level || 'HSG'}</span>
              <div class="ed-wrong-content">
                <strong>${escapeHtml(w.label)}</strong>
                ${w.note ? `<span class="ed-wrong-note">— ${escapeHtml(w.note)}</span>` : '<span class="ed-wrong-note is-empty">(Chưa ghi chú nguyên nhân câu này)</span>'}
              </div>
              ${buildEdFcBtn(w, 'wrong')}
            </div>`).join('')}
        </div>
      </div>` : ''}

    ${flaggedItems.length ? `
      <div class="ed-section">
        <div class="ed-section-title">⭐ Câu đánh dấu lưu ý (${flaggedItems.length})</div>
        <div class="ed-flagged-list">
          ${flaggedItems.map(fl => `
            <div class="ed-flagged-item">
              <span class="ed-flagged-status ${fl.isWrong ? 'is-wrong' : 'is-correct'}">${fl.isWrong ? 'Mất điểm' : 'Đúng'}</span>
              <div class="ed-wrong-content">
                <strong>${escapeHtml(fl.label)}</strong>
                ${fl.note ? `<span class="ed-wrong-note">— ${escapeHtml(fl.note)}</span>` : '<span class="ed-wrong-note is-empty">(Đã gắn sao lưu ý)</span>'}
              </div>
              ${buildEdFcBtn(fl, 'flagged')}
            </div>`).join('')}
        </div>
      </div>` : ''}

    ${commentText ? `
      <div class="ed-section">
        <div class="ed-section-title">${isPending ? 'Cảm nhận chung & Nhịp làm bài' : 'Nhận xét chung'}</div>
        <div class="ed-comment-box">${escapeHtml(commentText)}</div>
      </div>` : ''}

    ${showDistinctNodeNote ? `
      <div class="ed-section">
        <div class="ed-section-title">Ghi chú trong Bộ đề</div>
        <div class="ed-comment-box">${escapeHtml(nodeNoteText)}</div>
      </div>` : ''}

    ${(!hasAnyReflection && !isPending) ? `
      <div class="ed-empty-reflection">
        ${Number(exam.totalScore) >= Number(exam.maxScore)
          ? '🎉 Đạt điểm tối đa! Không có lỗi sai nào cần ghi chú.'
          : '✨ Chưa ghi nhận lỗi sai hay nhận xét cho đề này. Nhấn <strong>✎ Sửa kết quả</strong> để bổ sung ghi chú rút kinh nghiệm.'}
      </div>` : ''}
  `;

  bodyEl.innerHTML = `${heroHtml}${partsHtml}${reflectionHtml}<div id="ed-extracts-host" class="hidden"></div>`;

  const extractsHost = document.getElementById('ed-extracts-host');
  if (extractsHost && window.StudyOSExamPapers && typeof window.StudyOSExamPapers.renderExamDetailExtractsSection === 'function') {
    window.StudyOSExamPapers.renderExamDetailExtractsSection(extractsHost, exam);
  }

  footerEl.innerHTML = `
    <button type="button" class="btn-danger btn-sm" id="btn-ed-delete">🗑 Xóa đề</button>
    <div class="ed-footer-actions">
      <button type="button" class="btn-ghost btn-sm hidden" id="btn-ed-view-paper">📄 Xem đề gốc</button>
      ${ref?.nodeId ? `<button type="button" class="btn-ghost btn-sm" id="btn-ed-schedule-node">📅 Xếp lịch</button>` : ''}
      ${ref?.nodeId ? `<button type="button" class="btn-ghost btn-sm" id="btn-ed-goto-mastery">📘 Về Bộ đề</button>` : ''}
      <button type="button" class="btn-ghost btn-sm" id="btn-ed-focus">▶ Focus chữa đề</button>
      <button type="button" class="btn-ghost btn-sm mastery-exam-timer-btn" id="btn-ed-retake">⏱ Thi lại</button>
      <button type="button" class="btn-primary btn-sm" id="btn-ed-edit">${isPending ? '✎ Nhập điểm ngay' : '✎ Sửa kết quả'}</button>
    </div>
  `;

  if (window.StudyOSExamPapers) {
    const checkExam = exam;
    const checkExamId = exam.id;
    const resolver = typeof window.StudyOSExamPapers.resolveExamPaperSource === 'function'
      ? window.StudyOSExamPapers.resolveExamPaperSource(checkExam)
      : window.StudyOSExamPapers.hasPaperFile?.(checkExamId).then(has => ({ kind: has ? 'exam' : 'none' }));
    Promise.resolve(resolver).then((src) => {
      if (!src || src.kind === 'none' || activeExamDetailContext?.examId !== checkExamId) return;
      const btn = document.getElementById('btn-ed-view-paper');
      if (!btn) return;
      btn.classList.remove('hidden');
      if (src.kind === 'bundle' && src.pageRange) {
        btn.textContent = `📄 Xem đề (tr. ${src.pageRange.startPage}–${src.pageRange.endPage})`;
        btn.title = `Lấy từ PDF ${src.bundleNode?.name || 'Bộ đề cha'} (trang ${src.pageRange.startPage}–${src.pageRange.endPage})`;
      } else {
        btn.textContent = '📄 Xem đề gốc';
        btn.title = 'Mở tài liệu đề gốc đính kèm';
      }
    }).catch(() => {});
  }

  modal.classList.remove('hidden');
}
window.openExamDetailModal = openExamDetailModal;

function bindExamDetailModalEvents() {
  const modal = document.getElementById('modal-exam-detail');
  if (!modal || modal.dataset.edBound === '1') return;
  modal.dataset.edBound = '1';

  modal.addEventListener('click', async (e) => {
    if (e.target === modal || e.target.closest('#btn-close-exam-detail')) {
      closeExamDetailModal();
      return;
    }

    const ctx = activeExamDetailContext;
    if (!ctx) return;

    if (e.target.closest('#btn-ed-schedule-node')) {
      const subId = ctx.subjectId || ctx.masteryRef?.subjectId || '';
      const nodeId = ctx.nodeId || ctx.masteryRef?.nodeId || '';
      closeExamDetailModal();
      if (subId && nodeId && typeof window.scheduleMasteryExamOnCalendar === 'function') {
        window.scheduleMasteryExamOnCalendar(subId, nodeId);
      }
      return;
    }

    const edFcBtn = e.target.closest('[data-ed-create-fc]');
    if (edFcBtn && ctx.examId) {
      const opener = window.openFlashcardEditorFromMistake || window.StudyOSFlashcardsUI?.openFlashcardEditorFromMistake;
      if (typeof opener !== 'function') {
        showToast('Module Flashcard chưa sẵn sàng, hãy tải lại trang.', { type: 'warn' });
        return;
      }
      const qUid = edFcBtn.dataset.edCreateFc || '';
      const kind = edFcBtn.dataset.edFcKind || 'wrong';
      const sourceRef = edFcBtn.dataset.edFcRef || `exam:${ctx.examId}:${qUid}`;
      const exam = (state.exams || []).find(x => x.id === ctx.examId);
      if (!exam) return;
      const pool = kind === 'flagged' ? (ctx.fcFlaggedItems || []) : (ctx.fcWrongItems || []);
      const item = pool.find(it => it && it.uid === qUid);
      const extractRec = window.StudyOSExamPapers?.getExtract?.(exam.id);
      const exQ = Array.isArray(extractRec?.questions)
        ? extractRec.questions.find(q => q && String(q.uid || '') === qUid)
        : null;

      const label = exQ?.label || item?.label || qUid;
      const header = `**[${String(exam.name || 'Đề thi').trim()} · ${String(label).trim()}]**`;
      const optsBlock = exQ && Array.isArray(exQ.options) && exQ.options.length
        ? '\n' + exQ.options.map(o => String(o || '').trim()).filter(Boolean).join('\n')
        : '';
      const front = exQ?.stemLatex
        ? `${header}\n${String(exQ.stemLatex).trim()}${optsBlock}`.trim()
        : `${header}\nMô tả bẫy / câu hỏi cần nhớ lại:`.trim();

      const backParts = [];
      if (exQ?.answerShort) backParts.push(`**Đáp án đúng:** ${String(exQ.answerShort).trim()}`);
      const reasonNote = String(exQ?.userNote || item?.note || '').trim();
      if (reasonNote) backParts.push(`**Nguyên nhân / Ghi chú lỗi sai:** ${reasonNote}`);
      if (!backParts.length && Array.isArray(exam.reasons) && exam.reasons.length) {
        backParts.push(`**Nguyên nhân mất điểm:** ${exam.reasons.join(', ')}`);
      }
      const back = backParts.join('\n\n') || 'Ghi lại cách tránh bẫy và lời giải đúng.';
      const hint = reasonNote
        ? reasonNote.slice(0, 120)
        : (Array.isArray(exam.reasons) && exam.reasons[0] ? String(exam.reasons[0]) : '');
      const tags = ['loi-sai', exam.subject || 'toan'];
      if (kind === 'flagged' || exQ?.isFlagged) tags.push('luu-y');

      opener({
        deckType: 'mistake',
        subjectKey: exam.masteryRef?.subjectId || exam.subject || 'toan',
        nodeId: exam.masteryRef?.nodeId || '',
        front,
        back,
        hint,
        tags,
        sourceType: 'exam_extract',
        sourceRef
      });
      return;
    }

    if (e.target.closest('#btn-ed-jump-mastery') || e.target.closest('#btn-ed-goto-mastery')) {
      const subId = ctx.subjectId || ctx.masteryRef?.subjectId || '';
      const nodeId = ctx.nodeId || ctx.masteryRef?.nodeId || '';
      closeExamDetailModal();
      if (typeof window.jumpToMasteryNode === 'function') {
        window.jumpToMasteryNode(subId, nodeId);
      } else if (typeof window.switchTab === 'function') {
        window.switchTab('mastery');
      }
      return;
    }

    // Actions for unattempted node
    if (ctx.mode === 'unattempted') {
      if (e.target.closest('#btn-ed-timer-node')) {
        const { subjectId, nodeId } = ctx;
        closeExamDetailModal();
        if (typeof window.startExamTimerForMasteryNode === 'function') {
          window.startExamTimerForMasteryNode(subjectId, nodeId);
        }
        return;
      }
      if (e.target.closest('#btn-ed-grade-node')) {
        const { subjectId, nodeId } = ctx;
        closeExamDetailModal();
        if (typeof window.openGradeModalForMasteryExamNode === 'function') {
          window.openGradeModalForMasteryExamNode(subjectId, nodeId);
        }
        return;
      }
      if (e.target.closest('#btn-ed-focus-node')) {
        const { subjectId, nodeId } = ctx;
        closeExamDetailModal();
        if (typeof window.startFocusForMasteryNode === 'function') {
          window.startFocusForMasteryNode(subjectId, nodeId);
        } else if (typeof window.switchTab === 'function') {
          window.switchTab('pomodoro');
        }
        return;
      }
      if (e.target.closest('#btn-ed-edit-node')) {
        const { subjectId, nodeId } = ctx;
        closeExamDetailModal();
        if (typeof window.openMasteryNodeEditModal === 'function') {
          window.openMasteryNodeEditModal(subjectId, nodeId);
        }
        return;
      }
      if (e.target.closest('#btn-ed-delete-node')) {
        if (typeof window.deleteMasteryNodeWithConfirm === 'function') {
          const deleted = await window.deleteMasteryNodeWithConfirm(ctx.subjectId, ctx.nodeId);
          if (deleted) closeExamDetailModal();
        }
        return;
      }
      return;
    }

    // Actions for graded / pending exam
    const exam = (state.exams || []).find(x => x.id === ctx.examId);
    if (!exam) {
      closeExamDetailModal();
      return;
    }
    const ref = ctx.masteryRef || exam.masteryRef || null;

    if (e.target.closest('#btn-ed-edit')) {
      closeExamDetailModal();
      openExamModal(exam, {
        autoGrade: Boolean(exam.pending),
        masteryRef: ref || undefined
      });
      return;
    }

    if (e.target.closest('#btn-ed-retake')) {
      closeExamDetailModal();
      if (ref?.nodeId && typeof window.startExamTimerForMasteryNode === 'function') {
        window.startExamTimerForMasteryNode(ref.subjectId, ref.nodeId);
      } else if (typeof window.startStandaloneExamTimer === 'function') {
        window.startStandaloneExamTimer({
          subject: exam.subject,
          name: exam.name,
          duration: exam.duration
        });
      } else if (typeof window.switchTab === 'function') {
        window.switchTab('pomodoro');
      }
      return;
    }

    if (e.target.closest('#btn-ed-focus')) {
      closeExamDetailModal();
      if (ref?.nodeId && typeof window.startFocusForMasteryNode === 'function') {
        window.startFocusForMasteryNode(ref.subjectId, ref.nodeId);
      } else if (typeof window.startFocusForStandaloneExam === 'function') {
        window.startFocusForStandaloneExam({
          examId: exam.id,
          name: exam.name,
          subject: exam.subject,
          notes: exam.mistakes || exam.comment || ''
        });
      } else if (typeof window.switchTab === 'function') {
        window.switchTab('pomodoro');
      }
      return;
    }

    if (e.target.closest('#btn-ed-view-paper')) {
      window.StudyOSExamPapers?.openPaperViewerModal?.(exam, exam.name);
      return;
    }

    if (e.target.closest('#btn-ed-delete')) {
      const deletedExam = { ...exam };
      const ok = await askConfirm({
        title: 'Xóa kết quả đề thi?',
        message: `Bạn có chắc chắn muốn xóa đề "${exam.name || ''}" không?`,
        confirmText: 'Xóa đề',
        danger: true
      });
      if (!ok) return;
      state.exams = state.exams.filter(x => x.id !== exam.id);
      saveState();
      window.StudyOSExamPapers?.deletePaperFile?.(exam.id);
      window.StudyOSExamPapers?.deleteExtract?.(exam.id);
      closeExamDetailModal();
      renderExamsTable();
      renderAnalytics();
      window.dispatchEvent(new CustomEvent('studyos:exam-deleted', { detail: { exam: deletedExam } }));
      showToast('Đã xóa đề thi.');
    }
  });

  window.addEventListener('studyos:exam-deleted', (e) => {
    const delId = e.detail?.exam?.id;
    if (delId && activeExamDetailContext?.examId === delId) {
      closeExamDetailModal();
    }
  });

  window.addEventListener('studyos:flashcards-changed', () => {
    if (modal.classList.contains('hidden')) return;
    const fcStore = window.StudyOSFlashcards;
    if (!fcStore || typeof fcStore.findBySourceRef !== 'function') return;
    modal.querySelectorAll('[data-ed-create-fc]').forEach((btn) => {
      const refKey = btn.dataset.edFcRef || '';
      if (!refKey) return;
      const exists = Boolean(fcStore.findBySourceRef(refKey));
      btn.classList.toggle('is-linked', exists);
      btn.textContent = exists ? '🃏 Đã tạo thẻ' : '🃏 Tạo Flashcard';
      btn.title = exists
        ? 'Đã tạo thẻ Flashcard cho câu này — nhấn để mở chỉnh sửa'
        : 'Tạo thẻ Flashcard Lỗi sai từ câu này';
    });
  });
}

// ================= TAB 5: ANALYTICS (MULTI-CHART BY EXAM CATEGORY) =================
function renderAnalytics() {
  const allExams = state.exams;
  const gradedExams = allExams.filter(e => !e.pending && e.totalScore !== null && e.totalScore !== undefined);

  const totalExamsEl = document.getElementById('kpi-total-exams');
  if (window.StudyOSMotion && typeof window.StudyOSMotion.animateCountUp === 'function') {
    window.StudyOSMotion.animateCountUp(totalExamsEl, allExams.length, { durationMs: 360 });
  } else if (totalExamsEl) {
    totalExamsEl.textContent = allExams.length;
  }

  const avgBy = (sub) => {
    const arr = gradedExams.filter(e => e.subject === sub);
    if (!arr.length) return '—';
    return (arr.reduce((s, e) => s + Number(e.totalScore), 0) / arr.length).toFixed(2);
  };

  document.getElementById('kpi-avg-tn').textContent = `${avgBy('toan')} / ${avgBy('ly')} / ${avgBy('hoa')}`;
  const hsgGraded = gradedExams.filter(e => e.subject === 'hsg');
  const hsgMaxSet = new Set(hsgGraded.map(e => Number(e.maxScore) || 20));
  if (!hsgGraded.length) {
    document.getElementById('kpi-avg-hsg').textContent = '—';
  } else if (hsgMaxSet.size === 1) {
    const commonMax = [...hsgMaxSet][0];
    document.getElementById('kpi-avg-hsg').textContent = `${avgBy('hsg')} / ${commonMax}`;
  } else {
    const avgPct = Math.round((hsgGraded.reduce((s, e) => s + (Number(e.totalScore) / (Number(e.maxScore) || 20)), 0) / hsgGraded.length) * 100);
    document.getElementById('kpi-avg-hsg').textContent = `${avgPct}% (đa thang)`;
  }

  const totalMins = allExams.reduce((s, e) => s + (Number(e.duration) || 0), 0);
  document.getElementById('kpi-total-time').textContent = `${Math.floor(totalMins / 60)}g ${totalMins % 60}p`;

  // Dọn các biểu đồ đường cũ
  trendChartInstances.forEach(c => c.destroy());
  trendChartInstances = [];

  const trendGrid = document.getElementById('analytics-trend-grid');
  const subInfo = SUBJECTS[analyticsSubject];
  const subExams = gradedExams
    .filter(e => e.subject === analyticsSubject)
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);

  if (!subExams.length) {
    trendGrid.classList.add('single-col');
    trendGrid.innerHTML = `
      <div class="chart-card">
        <div class="empty-state" style="padding:36px 16px;">
          Chưa có đề <strong>${subInfo.name}</strong> nào đã chấm điểm để vẽ biểu đồ.
        </div>
      </div>`;
  } else {
    // Gom nhóm theo categoryId
    const groupsMap = new Map();
    subExams.forEach(ex => {
      const cat = getExamCategoryObj(ex.categoryId);
      if (!groupsMap.has(cat.id)) groupsMap.set(cat.id, { cat, exams: [] });
      groupsMap.get(cat.id).exams.push(ex);
    });
    const groups = [...groupsMap.values()];

    // Plugin vẽ trực tiếp số điểm (hoặc %) trên đỉnh mỗi cột
    const barValueLabelPlugin = {
      id: 'barValueLabelPlugin',
      afterDatasetsDraw(chart) {
        const { ctx } = chart;
        const isPct = Boolean(chart.config?.options?._isNormalizedPct);
        ctx.save();
        ctx.font = "600 11px 'JetBrains Mono', monospace";
        ctx.fillStyle = '#eef0f6';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        chart.data.datasets.forEach((ds, dsIdx) => {
          const meta = chart.getDatasetMeta(dsIdx);
          if (meta.hidden) return;
          meta.data.forEach((barEl, idx) => {
            const val = ds.data[idx];
            if (val === null || val === undefined || Number.isNaN(Number(val))) return;
            const txt = isPct ? `${Math.round(Number(val))}%` : Number(val).toFixed(2);
            ctx.fillText(txt, barEl.x, barEl.y - 5);
          });
        });
        ctx.restore();
      }
    };

    if (analyticsChartMode === 'split') {
      trendGrid.classList.toggle('single-col', groups.length === 1);
      trendGrid.innerHTML = groups.map((g, i) => {
        const scores = g.exams.map(e => Number(e.totalScore));
        const maxes = [...new Set(g.exams.map(e => Number(e.maxScore) || subInfo.maxScore))];
        const avg = (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2);
        const maxVal = Math.max(...scores).toFixed(2);
        const avgPct = Math.round((g.exams.reduce((s, e) => s + (Number(e.totalScore) / (Number(e.maxScore) || subInfo.maxScore)), 0) / g.exams.length) * 100);
        const scaleChip = maxes.length === 1 ? `Thang ${maxes[0]}đ` : 'Đa thang';
        return `
          <div class="chart-card" data-analytics-cat-id="${escapeHtml(g.cat.id)}">
            <div class="chart-header">
              <div style="display:flex;align-items:center;gap:8px;">
                <span class="cat-dot" style="background:${g.cat.color};width:10px;height:10px;"></span>
                <h3>${subInfo.name} · ${escapeHtml(g.cat.name)}</h3>
              </div>
              <div class="trend-stats-row">
                <span class="trend-stat-chip">${scaleChip}</span>
                <span class="trend-stat-chip"><strong>${g.exams.length}</strong> đề</span>
                <span class="trend-stat-chip">TB: <strong>${avg}</strong> (${avgPct}%)</span>
                <span class="trend-stat-chip">Cao nhất: <strong>${maxVal}</strong></span>
              </div>
            </div>
            <div class="chart-canvas-wrap">
              <canvas id="trend-canvas-${i}"></canvas>
            </div>
          </div>`;
      }).join('');

      groups.forEach((g, i) => {
        const ctx = document.getElementById(`trend-canvas-${i}`);
        if (!ctx) return;
        const groupMax = Math.max(...g.exams.map(e => Number(e.maxScore) || subInfo.maxScore), 1);
        const chart = new Chart(ctx, {
          type: 'bar',
          data: {
            labels: g.exams.map((e, idx) => `#${idx + 1} (${e.date.slice(5)})`),
            datasets: [{
              label: g.cat.name,
              data: g.exams.map(e => Number(e.totalScore)),
              backgroundColor: g.cat.color + 'cc',
              hoverBackgroundColor: g.cat.color,
              borderColor: g.cat.color,
              borderWidth: 1.5,
              borderRadius: { topLeft: 6, topRight: 6 },
              borderSkipped: 'bottom',
              maxBarThickness: 42,
              barPercentage: 0.65,
              categoryPercentage: 0.72
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            layout: { padding: { top: 20 } },
            plugins: {
              legend: { display: false },
              tooltip: {
                callbacks: {
                  title: (items) => g.exams[items[0]?.dataIndex]?.name || '',
                  label: (item) => {
                    const exMax = Number(g.exams[item.dataIndex]?.maxScore) || groupMax;
                    const pct = exMax > 0 ? Math.round((Number(item.raw) / exMax) * 100) : 0;
                    return `Điểm: ${Number(item.raw).toFixed(2)} / ${exMax} (${pct}%)`;
                  }
                }
              }
            },
            scales: {
              x: { ticks: { color: '#9398a8' }, grid: { display: false } },
              y: { min: 0, max: Math.ceil(groupMax), ticks: { color: '#9398a8' }, grid: { color: '#242632' } }
            }
          },
          plugins: [barValueLabelPlugin]
        });
        trendChartInstances.push(chart);
      });
    } else {
      // Combined comparison mode (grouped bar chart)
      trendGrid.classList.add('single-col');
      const maxLen = Math.max(...groups.map(g => g.exams.length));
      const labels = Array.from({ length: maxLen }, (_, i) => `Đề #${i + 1}`);
      const uniqueMaxes = new Set(subExams.map(e => Number(e.maxScore) || subInfo.maxScore));
      const isNormalizedPct = uniqueMaxes.size > 1;
      const yMax = isNormalizedPct ? 100 : Math.ceil([...uniqueMaxes][0] || subInfo.maxScore);

      trendGrid.innerHTML = `
        <div class="chart-card">
          <div class="chart-header">
            <h3>So sánh phong độ ${subInfo.name} giữa các loại đề</h3>
            <div class="trend-stats-row">
              ${isNormalizedPct ? `<span class="trend-stat-chip is-pct-note">Đã chuẩn hóa % giữa các thang điểm</span>` : ''}
              <span class="trend-stat-chip"><strong>${groups.length}</strong> loại đề</span>
              <span class="trend-stat-chip">Tổng <strong>${subExams.length}</strong> đề đã chấm</span>
            </div>
          </div>
          <div class="chart-canvas-wrap tall">
            <canvas id="trend-canvas-combined"></canvas>
          </div>
        </div>`;

      const ctx = document.getElementById('trend-canvas-combined');
      if (ctx) {
        const chart = new Chart(ctx, {
          type: 'bar',
          data: {
            labels,
            datasets: groups.map(g => ({
              label: `${g.cat.name} (${g.exams.length})`,
              data: g.exams.map(e => {
                const exMax = Number(e.maxScore) || subInfo.maxScore;
                const sc = Number(e.totalScore) || 0;
                return isNormalizedPct ? Math.round((sc / exMax) * 1000) / 10 : sc;
              }),
              backgroundColor: g.cat.color + 'cc',
              hoverBackgroundColor: g.cat.color,
              borderColor: g.cat.color,
              borderWidth: 1.5,
              borderRadius: { topLeft: 5, topRight: 5 },
              borderSkipped: 'bottom',
              maxBarThickness: 38
            }))
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            _isNormalizedPct: isNormalizedPct,
            layout: { padding: { top: 20 } },
            plugins: {
              legend: { labels: { color: '#eef0f6' } },
              tooltip: {
                callbacks: {
                  title: (items) => {
                    const dsIdx = items[0]?.datasetIndex;
                    const ptIdx = items[0]?.dataIndex;
                    return groups[dsIdx]?.exams[ptIdx]?.name || '';
                  },
                  label: (item) => {
                    const ex = groups[item.datasetIndex]?.exams[item.dataIndex];
                    const exMax = Number(ex?.maxScore) || subInfo.maxScore;
                    const exScore = Number(ex?.totalScore) || 0;
                    if (isNormalizedPct) {
                      return `${item.dataset.label}: ${exScore.toFixed(2)}/${exMax}đ · ${Number(item.raw).toFixed(1)}%`;
                    }
                    return `${item.dataset.label}: ${Number(item.raw).toFixed(2)} / ${exMax}`;
                  }
                }
              }
            },
            scales: {
              x: { ticks: { color: '#9398a8' }, grid: { display: false } },
              y: {
                min: 0,
                max: yMax,
                ticks: {
                  color: '#9398a8',
                  callback: isNormalizedPct ? (v) => `${v}%` : undefined
                },
                grid: { color: '#242632' }
              }
            }
          },
          plugins: [barValueLabelPlugin]
        });
        trendChartInstances.push(chart);
      }
    }
  }

  // Lọc 2 biểu đồ lỗi sai theo Môn & Loại đề
  let errExams = gradedExams;
  if (analyticsErrSubject !== 'all') errExams = errExams.filter(e => e.subject === analyticsErrSubject);
  if (analyticsErrCategory !== 'all') errExams = errExams.filter(e => e.categoryId === analyticsErrCategory);

  const managedReasons = getErrorReasons();
  const reasonCounts = {};
  managedReasons.forEach(r => { reasonCounts[r] = 0; });
  errExams.forEach(e => (e.reasons || []).forEach(r => {
    const clean = normalizeErrorReasonLabel(r);
    if (!clean) return;
    reasonCounts[clean] = (reasonCounts[clean] || 0) + 1;
  }));

  const legacyReasonsWithData = Object.keys(reasonCounts).filter(
    r => !managedReasons.includes(r) && reasonCounts[r] > 0
  );
  const reasonLabels = [...managedReasons, ...legacyReasonsWithData];
  const reasonDisplayLabels = reasonLabels.map(
    r => managedReasons.includes(r) ? r : `${r} (cũ)`
  );
  const reasonBgColors = reasonLabels.map((_, idx) => ERROR_REASON_CHART_COLORS[idx % ERROR_REASON_CHART_COLORS.length] + 'aa');
  const reasonBorderColors = reasonLabels.map((_, idx) => ERROR_REASON_CHART_COLORS[idx % ERROR_REASON_CHART_COLORS.length]);

  const ctxReasons = document.getElementById('chart-error-reasons');
  const totalReasons = reasonLabels.reduce((sum, r) => sum + (reasonCounts[r] || 0), 0);
  if (chartReasons) {
    chartReasons.destroy();
    chartReasons = null;
  }
  if (ctxReasons?.parentElement) {
    const parent = ctxReasons.parentElement;
    const oldEmpty = parent.querySelector('.chart-empty-state');
    if (totalReasons === 0) {
      ctxReasons.style.display = 'none';
      parent.style.height = '';
      if (!oldEmpty) {
        const emptyDiv = document.createElement('div');
        emptyDiv.className = 'chart-empty-state';
        emptyDiv.innerHTML = `<span class="chart-empty-icon">✨</span><span>Chưa có lỗi sai nào được ghi nhận</span>`;
        parent.appendChild(emptyDiv);
      }
    } else {
      ctxReasons.style.display = '';
      if (oldEmpty) oldEmpty.remove();
      parent.style.height = reasonLabels.length > 8
        ? `${Math.max(260, reasonLabels.length * 32)}px`
        : '';
      chartReasons = new Chart(ctxReasons, {
        type: 'bar',
        data: {
          labels: reasonDisplayLabels,
          datasets: [{
            label: 'Số lần mắc phải',
            data: reasonLabels.map(r => reasonCounts[r] || 0),
            backgroundColor: reasonBgColors,
            borderColor: reasonBorderColors,
            borderWidth: 1,
            borderRadius: 6,
            maxBarThickness: 32
          }]
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { beginAtZero: true, ticks: { stepSize: 1, color: '#9398a8' }, grid: { color: '#242632' } },
            y: { ticks: { color: '#eef0f6' }, grid: { display: false } }
          }
        }
      });
    }
  }

  const lvlCounts = { NB: 0, TH: 0, VDT: 0, VDC: 0 };
  errExams.forEach(e => {
    extractWrongItemsFromExam(e).forEach(w => {
      if (w.level && lvlCounts[w.level] !== undefined) lvlCounts[w.level]++;
    });
  });

  const ctxLevels = document.getElementById('chart-error-levels');
  const totalLevels = lvlCounts.NB + lvlCounts.TH + lvlCounts.VDT + lvlCounts.VDC;
  if (chartLevels) {
    chartLevels.destroy();
    chartLevels = null;
  }
  if (ctxLevels?.parentElement) {
    const parent = ctxLevels.parentElement;
    const oldEmpty = parent.querySelector('.chart-empty-state');
    if (totalLevels === 0) {
      ctxLevels.style.display = 'none';
      if (!oldEmpty) {
        const emptyDiv = document.createElement('div');
        emptyDiv.className = 'chart-empty-state';
        emptyDiv.innerHTML = `<span class="chart-empty-icon">🎯</span><span>Chưa có lỗi sai nào được ghi nhận</span>`;
        parent.appendChild(emptyDiv);
      }
    } else {
      ctxLevels.style.display = '';
      if (oldEmpty) oldEmpty.remove();
      chartLevels = new Chart(ctxLevels, {
        type: 'bar',
        data: {
          labels: ['Nhận biết', 'Thông hiểu', 'Vận dụng thấp', 'Vận dụng cao'],
          datasets: [{
            label: 'Số câu sai',
            data: [lvlCounts.NB, lvlCounts.TH, lvlCounts.VDT, lvlCounts.VDC],
            backgroundColor: ['#81c995aa', '#8ab4f8aa', '#fdd663aa', '#f28b82aa'],
            borderColor: ['#81c995', '#8ab4f8', '#fdd663', '#f28b82'],
            borderWidth: 1,
            borderRadius: 6,
            maxBarThickness: 42
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { ticks: { color: '#eef0f6' }, grid: { display: false } },
            y: { beginAtZero: true, ticks: { stepSize: 1, color: '#9398a8' }, grid: { color: '#242632' } }
          }
        }
      });
    }
  }
}

window.openAnalyticsForCategory = function (subjectKey, categoryId) {
  if (subjectKey && SUBJECTS[subjectKey] && subjectKey !== 'other') {
    analyticsSubject = subjectKey;
  }
  analyticsChartMode = 'split';
  document.querySelectorAll('#analytics-subject-pills .filter-pill').forEach(p => {
    p.classList.toggle('active', p.dataset.subject === analyticsSubject);
  });
  document.querySelectorAll('#analytics-mode-switch .analytics-mode-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.chartMode === 'split');
  });
  if (typeof window.switchTab === 'function') window.switchTab('analytics');
  else switchTab('analytics');

  if (categoryId) {
    setTimeout(() => {
      const escapedId = (typeof CSS !== 'undefined' && typeof CSS.escape === 'function')
        ? CSS.escape(categoryId)
        : String(categoryId).replace(/"/g, '\\"');
      const card = document.querySelector(`#analytics-trend-grid .chart-card[data-analytics-cat-id="${escapedId}"]`);
      if (card) {
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        card.classList.remove('analytics-card-highlight');
        void card.offsetWidth;
        card.classList.add('analytics-card-highlight');
        setTimeout(() => card.classList.remove('analytics-card-highlight'), 1550);
      }
    }, 60);
  }
};

// ================= DEMO DATA =================
async function loadDemoData() {
  const ok = await askConfirm({
    title: 'Nạp dữ liệu mẫu?',
    message: 'Thao tác này sẽ thêm 1 lịch ôn mẫu và 1 đề HSG mẫu vào dữ liệu hiện tại của bạn.',
    confirmText: 'Nạp mẫu'
  });
  if (!ok) return;

  const today = new Date();
  const monISO = formatDateISO(getMonday(today));

  state.schoolDayTasks[`${monISO}_s3`] = [
    { id: uid(), tag: 'Kiểm tra', text: 'Kiểm tra 15p Hình Oxyz', done: false },
    { id: uid(), tag: 'BTVN', text: 'Hoàn thành phiếu bài tập số 2', done: true }
  ];

  const hsgScoring = createEmptyScoring('hsg');
  hsgScoring.questions[2].score = 2.5;
  hsgScoring.questions[2].note = 'Thiếu trường hợp dấu bằng biên';
  hsgScoring.questions[5].score = 2.25;
  hsgScoring.questions[5].note = 'Chưa chứng minh bổ đề hình học đủ chặt';

  state.exams.push({
    id: uid(),
    subject: 'hsg',
    categoryId: getDefaultCategoryIdForSubject('hsg'),
    name: 'Đề luyện HSG TP.HCM — Bộ đề #04',
    date: formatDateISO(today),
    duration: 120,
    pending: false,
    estimatedScore: null,
    totalScore: 18.75,
    maxScore: 20,
    scoring: hsgScoring,
    topics: 'Bất đẳng thức, Hình học phẳng, Tổ hợp',
    reasons: ['Mất điểm trình bày', 'Thiếu thời gian'],
    mistakes: 'Kiểm tra kỹ dấu bằng và chứng minh đầy đủ bổ đề phụ.',
    comment: 'Đạt mục tiêu > 18/20.',
    createdAt: Date.now()
  });

  saveState();
  renderCalendar();
  renderExamsTable();
  renderMistakes();
  renderAnalytics();
  showToast('Đã nạp dữ liệu mẫu thành công!');
}

// ================= EVENT LISTENERS =================
function bindEvents() {
  document.getElementById('btn-confirm-ok').addEventListener('click', () => closeConfirm(true));
  document.getElementById('btn-confirm-cancel').addEventListener('click', () => closeConfirm(false));
  document.getElementById('btn-confirm-close').addEventListener('click', () => closeConfirm(false));
  document.getElementById('modal-confirm').addEventListener('click', (e) => {
    if (e.target.id === 'modal-confirm') closeConfirm(false);
  });

  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  document.getElementById('btn-edit-thpt-date').addEventListener('click', () => {
    const val = prompt('Nhập ngày thi TN THPT 2027 (định dạng YYYY-MM-DD):', state.settings.thptDate);
    if (val && /^\d{4}-\d{2}-\d{2}$/.test(val.trim())) {
      state.settings.thptDate = val.trim();
      saveState();
      renderCountdowns();
      showToast('Đã cập nhật ngày đếm ngược TN THPT.');
    }
  });

  document.querySelectorAll('[data-close-modal]').forEach(btn => {
    btn.addEventListener('click', () => {
      const targetEl = document.getElementById(btn.dataset.closeModal);
      StudyOSModalStack.hideModalSmooth(targetEl, () => {
        if (btn.dataset.closeModal === 'modal-exam') {
          activeExamMasteryRef = null;
          activeExamPresetCategoryId = '';
        }
      });
    });
  });
  document.querySelectorAll('.modal-backdrop:not(.confirm-backdrop)').forEach(bg => {
    bg.addEventListener('click', (e) => {
      if (e.target === bg) {
        StudyOSModalStack.hideModalSmooth(bg, () => {
          if (bg.id === 'modal-exam') {
            activeExamMasteryRef = null;
            activeExamPresetCategoryId = '';
          }
        });
      }
    });
  });

  // Manage Exam Categories Modal
  document.getElementById('btn-open-exam-cats')?.addEventListener('click', openManageExamCatsModal);
  document.getElementById('btn-analytics-manage-cats')?.addEventListener('click', openManageExamCatsModal);
  document.getElementById('btn-close-exam-cats')?.addEventListener('click', () => {
    document.getElementById('modal-exam-cats').classList.add('hidden');
  });

  document.getElementById('form-add-exam-cat')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = document.getElementById('input-new-exam-cat');
    const name = inp.value.trim();
    if (!name) return;
    const color = CAT_COLORS[state.examCategories.length % CAT_COLORS.length];
    const newCat = { id: 'cat_' + uid(), name, color };
    state.examCategories.push(newCat);
    inp.value = '';
    saveState();
    refreshCategorySelects();
    const modalSel = document.getElementById('exam-category');
    if (modalSel) modalSel.value = newCat.id;
    renderManageExamCatsList();
    renderExamsTable();
    renderAnalytics();
    showToast(`Đã thêm loại đề "${name}".`);
  });

  document.getElementById('exam-cats-manage-list')?.addEventListener('click', async (e) => {
    const mergeBtn = e.target.closest('[data-merge-exam-cat]');
    if (mergeBtn) {
      const catId = mergeBtn.dataset.mergeExamCat;
      activeMergeExamCatId = activeMergeExamCatId === catId ? null : catId;
      renderManageExamCatsList();
      return;
    }

    if (e.target.closest('[data-cancel-merge-cat]')) {
      activeMergeExamCatId = null;
      renderManageExamCatsList();
      return;
    }

    const confirmMergeBtn = e.target.closest('[data-confirm-merge-cat]');
    if (confirmMergeBtn) {
      const sourceCatId = confirmMergeBtn.dataset.confirmMergeCat;
      const listWrap = document.getElementById('exam-cats-manage-list');
      const targetSel = listWrap?.querySelector(`[data-merge-target-for="${sourceCatId}"]`);
      const autoLinkChk = listWrap?.querySelector(`[data-merge-autolink-for="${sourceCatId}"]`);
      const targetCatId = targetSel?.value || '';
      const srcCat = getExamCategoryObj(sourceCatId);
      const dstCat = getExamCategoryObj(targetCatId);
      if (!targetCatId || sourceCatId === targetCatId) return;
      const count = state.exams.filter(ex => ex.categoryId === sourceCatId).length;
      const ok = await askConfirm({
        title: `Gộp "${srcCat.name}" sang "${dstCat.name}"?`,
        message: `Chuyển toàn bộ ${count} đề sang "${dstCat.name}"${autoLinkChk?.checked ? ', tự khớp điểm về Bộ đề Chuyên đề nếu trùng số đề' : ''}, sau đó xóa loại đề "${srcCat.name}".`,
        confirmText: 'Gộp & Xóa cũ',
        danger: true
      });
      if (!ok) return;
      activeMergeExamCatId = null;
      const res = mergeExamCategories(sourceCatId, targetCatId, { autoLinkMastery: autoLinkChk ? autoLinkChk.checked : true });
      if (res.ok) {
        const linkNote = res.linkedCount ? ` và tự khớp ${res.linkedCount} đề vào Tab Chuyên đề` : '';
        showToast(`✓ Đã gộp ${res.movedCount} đề sang "${res.targetName}"${linkNote}, đồng thời xóa "${res.sourceName}"!`);
      }
      return;
    }

    const delBtn = e.target.closest('[data-del-exam-cat]');
    if (!delBtn) return;
    const catId = delBtn.dataset.delExamCat;
    const cat = getExamCategoryObj(catId);
    const ok = await askConfirm({
      title: `Xóa loại đề "${cat.name}"?`,
      message: 'Các đề thuộc loại này sẽ tự chuyển sang loại mặc định đầu tiên.',
      confirmText: 'Xóa loại đề',
      danger: true
    });
    if (!ok) return;
    state.examCategories = state.examCategories.filter(c => c.id !== catId);
    const fallbackId = state.examCategories[0]?.id || '';
    state.exams.forEach(ex => { if (ex.categoryId === catId) ex.categoryId = fallbackId; });
    window.StudyOSMastery?.clearCategoryReferences?.(catId, { skipSave: true, source: 'exam-cat-del' });
    saveState();
    refreshCategorySelects();
    renderManageExamCatsList();
    renderExamsTable();
    renderAnalytics();
  });

  // Manage Error Reasons Modal (#modal-error-reasons)
  const closeErrorReasonsModal = () => {
    editingErrorReasonIdx = null;
    document.getElementById('modal-error-reasons')?.classList.add('hidden');
  };
  document.getElementById('btn-open-error-reasons')?.addEventListener('click', openManageErrorReasonsModal);
  document.getElementById('btn-close-error-reasons')?.addEventListener('click', closeErrorReasonsModal);
  document.getElementById('btn-done-error-reasons')?.addEventListener('click', closeErrorReasonsModal);

  document.getElementById('form-add-error-reason')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = document.getElementById('input-new-error-reason');
    const raw = inp?.value || '';
    const res = addErrorReason(raw);
    if (!res.ok) {
      if (res.reason === 'DUPLICATE') {
        showToast('Nguyên nhân mất điểm này đã có trong danh sách!');
      } else {
        showToast('Hãy nhập tên nguyên nhân mất điểm.');
      }
      inp?.focus();
      return;
    }
    if (inp) inp.value = '';
    showToast(`Đã thêm "${res.name}" vào danh sách.`);
  });

  const erManageList = document.getElementById('error-reasons-manage-list');
  erManageList?.addEventListener('click', async (e) => {
    const moveBtn = e.target.closest('[data-move-err-reason]');
    if (moveBtn) {
      const [idxStr, dir] = moveBtn.dataset.moveErrReason.split('|');
      moveErrorReason(Number(idxStr), dir);
      return;
    }

    const editBtn = e.target.closest('[data-edit-err-reason]');
    if (editBtn) {
      editingErrorReasonIdx = Number(editBtn.dataset.editErrReason);
      renderManageErrorReasonsList();
      return;
    }

    const cancelBtn = e.target.closest('[data-cancel-err-reason]');
    if (cancelBtn) {
      editingErrorReasonIdx = null;
      renderManageErrorReasonsList();
      return;
    }

    const saveBtn = e.target.closest('[data-save-err-reason]');
    if (saveBtn) {
      const idx = Number(saveBtn.dataset.saveErrReason);
      const inp = erManageList.querySelector(`[data-edit-err-input="${idx}"]`);
      const res = renameErrorReason(idx, inp?.value || '');
      if (!res.ok) {
        showToast(res.reason === 'DUPLICATE' ? 'Tên này đã trùng với một mục khác!' : 'Tên không được để trống.');
        inp?.focus();
        return;
      }
      if (!res.unchanged) {
        const extra = res.updatedExams ? ` (đã cập nhật ${res.updatedExams} đề cũ)` : '';
        showToast(`Đã đổi tên thành "${res.newName}"${extra}.`);
      }
      return;
    }

    const delBtn = e.target.closest('[data-del-err-reason]');
    if (delBtn) {
      const idx = Number(delBtn.dataset.delErrReason);
      const list = getErrorReasons();
      const targetName = list[idx];
      if (!targetName) return;
      if (list.length <= 1) {
        showToast('Cần giữ lại ít nhất 1 nguyên nhân mất điểm.');
        return;
      }
      const count = (state.exams || []).filter(ex => Array.isArray(ex.reasons) && ex.reasons.includes(targetName)).length;
      if (count > 0) {
        const ok = await askConfirm({
          title: `Xóa "${targetName}" khỏi danh sách chọn nhanh?`,
          message: `Hiện có ${count} đề cũ đang gắn nguyên nhân này. Sau khi xóa, dữ liệu lịch sử trên các đề cũ vẫn được giữ nguyên.`,
          confirmText: 'Xóa khỏi danh sách',
          danger: true
        });
        if (!ok) return;
      }
      const res = deleteErrorReason(idx);
      if (res.ok) {
        showToast(`Đã xóa "${res.removed}" khỏi danh sách chọn nhanh.`);
      }
    }
  });

  erManageList?.addEventListener('keydown', (e) => {
    const inp = e.target.closest('[data-edit-err-input]');
    if (!inp) return;
    const idx = Number(inp.dataset.editErrInput);
    if (e.key === 'Enter') {
      e.preventDefault();
      const res = renameErrorReason(idx, inp.value || '');
      if (!res.ok) {
        showToast(res.reason === 'DUPLICATE' ? 'Tên này đã trùng với một mục khác!' : 'Tên không được để trống.');
        inp.focus();
        return;
      }
      if (!res.unchanged) {
        const extra = res.updatedExams ? ` (đã cập nhật ${res.updatedExams} đề cũ)` : '';
        showToast(`Đã đổi tên thành "${res.newName}"${extra}.`);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      editingErrorReasonIdx = null;
      renderManageErrorReasonsList();
    }
  });

  document.getElementById('btn-reset-error-reasons')?.addEventListener('click', async () => {
    const ok = await askConfirm({
      title: 'Khôi phục 7 nguyên nhân mặc định?',
      message: 'Danh sách chọn nhanh sẽ quay về 7 loại gốc. Dữ liệu nguyên nhân đã lưu trên các đề cũ vẫn được giữ nguyên.',
      confirmText: 'Khôi phục mặc định'
    });
    if (!ok) return;
    resetErrorReasonsToDefault();
    showToast('Đã khôi phục danh sách nguyên nhân mặc định.');
  });

  // Calendar controls
  document.getElementById('btn-prev-week').addEventListener('click', () => {
    const step = calendarViewMode === 'day' ? 1 : (calendarViewMode === '3day' ? 3 : 7);
    const base = calendarViewMode === 'week' ? currentWeekStart : calendarAnchorDate;
    setCalendarAnchor(addDays(base, -step));
    clearCalendarPeek();
    renderCalendar();
  });
  document.getElementById('btn-next-week').addEventListener('click', () => {
    const step = calendarViewMode === 'day' ? 1 : (calendarViewMode === '3day' ? 3 : 7);
    const base = calendarViewMode === 'week' ? currentWeekStart : calendarAnchorDate;
    setCalendarAnchor(addDays(base, step));
    clearCalendarPeek();
    renderCalendar();
  });
  document.getElementById('btn-today-week').addEventListener('click', () => {
    const today = new Date();
    setCalendarAnchor(today);
    clearCalendarPeek();
    renderCalendar();
    if (calendarViewMode === 'week') {
      requestAnimationFrame(() => scrollMobileWeekToDate(formatDateISO(today)));
    }
  });
  document.getElementById('cal-view-switch')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cal-view-btn]');
    if (!btn) return;
    setCalendarViewMode(btn.dataset.calViewBtn);
  });
  window.StudyOSMotion?.initSlidingPills?.('#cal-view-switch', '[data-cal-view-btn]');
  document.getElementById('cal-days-header')?.addEventListener('click', (e) => {
    const head = e.target.closest('.cal-day-head[data-zoom-date]');
    if (!head) return;
    const d = parseDateISO(head.dataset.zoomDate);
    if (!d || isNaN(d.getTime())) return;
    setCalendarAnchor(d);
    setCalendarViewMode('day', { keepAnchor: true });
  });
  document.getElementById('toggle-fixed-tkb').addEventListener('change', (e) => { state.settings.showFixedTkb = e.target.checked; saveState(); renderCalendar(); notifyRemindersUpdated(); });
  document.getElementById('toggle-school-tkb').addEventListener('change', (e) => { state.settings.showSchoolTkb = e.target.checked; saveState(); renderCalendar(); notifyRemindersUpdated(); });
  document.getElementById('btn-open-task-modal').addEventListener('click', () => { clearCalendarPeek(); openTaskModal(); });
  document.getElementById('btn-open-tkb-modal')?.addEventListener('click', () => { clearCalendarPeek(); openTkbModal(); });
  document.getElementById('btn-open-school-matrix')?.addEventListener('click', () => { clearCalendarPeek(); openSchoolMatrixModal(); });

  // Goals interactions
  const goalsRow = document.getElementById('cal-goals-row');
  goalsRow.addEventListener('click', (e) => {
    const GL = window.StudyOSGoalsLink;

    const openDayBtn = e.target.closest('[data-goal-open-day]');
    if (openDayBtn && GL && typeof GL.openDayGoalsModal === 'function') {
      clearCalendarPeek();
      GL.openDayGoalsModal(openDayBtn.dataset.goalOpenDay);
      return;
    }

    const addBtn = e.target.closest('[data-goal-add]');
    if (addBtn && GL) {
      const iso = addBtn.dataset.goalAdd;
      const res = GL.addGoalSlot(iso);
      if (!res.ok) {
        showToast(`Mỗi ngày tối đa ${GL.MAX_DAILY_GOALS} mục tiêu.`, { type: 'info' });
        return;
      }
      renderCalendar({ preservePeek: true });
      if (document.getElementById('view-today')?.classList.contains('active') && typeof window.renderTodayDashboard === 'function') {
        window.renderTodayDashboard();
      }
      const newInp = goalsRow.querySelector(`[data-goal-input="${iso}|${res.index}"]`);
      newInp?.focus();
      return;
    }

    const linkPickBtn = e.target.closest('[data-goal-link-pick]');
    if (linkPickBtn && GL) {
      const [iso, idxStr] = linkPickBtn.dataset.goalLinkPick.split('|');
      GL.openLinkPicker(iso, Number(idxStr), {
        onChanged: () => {
          renderCalendar({ preservePeek: true });
          if (document.getElementById('view-today')?.classList.contains('active') && typeof window.renderTodayDashboard === 'function') {
            window.renderTodayDashboard();
          }
        }
      });
      return;
    }

    const actBtn = e.target.closest('[data-goal-act]');
    if (actBtn && GL) {
      const [iso, idxStr, act, linkIdxStr] = actBtn.dataset.goalAct.split('|');
      GL.triggerGoalLinkAction(iso, Number(idxStr), act, linkIdxStr !== undefined ? Number(linkIdxStr) : 0);
      return;
    }

    const unlinkBtn = e.target.closest('[data-goal-unlink]');
    if (unlinkBtn && GL) {
      const [iso, idxStr, linkIdxStr] = unlinkBtn.dataset.goalUnlink.split('|');
      if (linkIdxStr !== undefined && typeof GL.removeGoalLinkAt === 'function') {
        GL.removeGoalLinkAt(iso, Number(idxStr), Number(linkIdxStr));
      } else {
        GL.setGoalLink(iso, Number(idxStr), null);
      }
      renderCalendar({ preservePeek: true });
      if (document.getElementById('view-today')?.classList.contains('active') && typeof window.renderTodayDashboard === 'function') {
        window.renderTodayDashboard();
      }
      showToast('Đã gỡ liên kết khỏi mục tiêu.', { type: 'info' });
      return;
    }

    const fbBtn = e.target.closest('[data-goal-fb]');
    if (fbBtn && GL) {
      const [iso, idxStr, fbKey] = fbBtn.dataset.goalFb.split('|');
      GL.applyQuickFeedbackAction(iso, Number(idxStr), fbKey);
      renderCalendar({ preservePeek: true });
      if (document.getElementById('view-today')?.classList.contains('active') && typeof window.renderTodayDashboard === 'function') {
        window.renderTodayDashboard();
      }
      return;
    }

    const clearBtn = e.target.closest('[data-goal-clear]');
    if (clearBtn) {
      const [iso, idxStr] = clearBtn.dataset.goalClear.split('|');
      const idx = Number(idxStr);
      const goals = getGoalsForDate(iso);
      const curItem = goals[idx];
      const hasAnything = Boolean(curItem && (curItem.text || curItem.done || curItem.link || goals.length > (GL?.DEFAULT_DAILY_GOALS || 3)));
      if (!hasAnything) return;

      if (GL && typeof GL.removeOrClearGoal === 'function') {
        const res = GL.removeOrClearGoal(iso, idx);
        if (!res.ok) return;
        renderCalendar({ preservePeek: true });
        if (document.getElementById('view-today')?.classList.contains('active') && typeof window.renderTodayDashboard === 'function') {
          window.renderTodayDashboard();
        }
        const deletedLabel = res.prevGoal.text || res.prevGoal.link?.titleSnapshot || `Mục tiêu ${idx + 1}`;
        showToast(`Đã xóa mục tiêu "${deletedLabel}".`, {
          type: 'warn',
          durationMs: 5000,
          undoLabel: 'Hoàn tác',
          onUndo: () => {
            GL.restoreGoalSnapshot(iso, res.prevIndex, res.prevGoal, res.wasRemoved);
            renderCalendar({ preservePeek: true });
            if (document.getElementById('view-today')?.classList.contains('active') && typeof window.renderTodayDashboard === 'function') {
              window.renderTodayDashboard();
            }
          }
        });
        return;
      }

      const prev = curItem ? { text: curItem.text || '', done: Boolean(curItem.done), link: curItem.link ? { ...curItem.link } : null } : { text: '', done: false, link: null };
      goals[idx] = { text: '', done: false, link: null };
      saveState();
      renderCalendar({ preservePeek: true });
      showToast(`Đã xóa mục tiêu "${prev.text || `Mục tiêu ${idx + 1}`}".`, {
        type: 'warn',
        durationMs: 5000,
        undoLabel: 'Hoàn tác',
        onUndo: () => {
          const curGoals = getGoalsForDate(iso);
          curGoals[idx] = { ...prev };
          saveState();
          renderCalendar({ preservePeek: true });
          if (document.getElementById('view-today')?.classList.contains('active') && typeof window.renderTodayDashboard === 'function') {
            window.renderTodayDashboard();
          }
        }
      });
      return;
    }

    const btn = e.target.closest('[data-goal-toggle]');
    if (!btn) return;
    const [iso, idx] = btn.dataset.goalToggle.split('|');
    if (GL && typeof GL.toggleGoalDone === 'function') {
      GL.toggleGoalDone(iso, Number(idx));
    } else {
      const goals = getGoalsForDate(iso);
      goals[Number(idx)].done = !goals[Number(idx)].done;
      saveState();
    }
    renderCalendar({ preservePeek: true });
    if (document.getElementById('view-today')?.classList.contains('active') && typeof window.renderTodayDashboard === 'function') {
      window.renderTodayDashboard();
    }
  });
  goalsRow.addEventListener('change', (e) => {
    const inp = e.target.closest('[data-goal-input]');
    if (!inp) return;
    const [iso, idx] = inp.dataset.goalInput.split('|');
    const goals = getGoalsForDate(iso);
    const i = Number(idx);
    const trimmed = inp.value.trim();
    goals[i].text = trimmed;
    const rowEl = inp.closest('.goal-item');
    const clearBtn = rowEl?.querySelector('.goal-clear-btn');
    const minGoals = window.StudyOSGoalsLink?.DEFAULT_DAILY_GOALS || 3;
    if (clearBtn) {
      clearBtn.classList.toggle('is-empty', !trimmed && !goals[i].done && !goals[i].link && goals.length <= minGoals);
    }
    saveState();
  });
  goalsRow.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.matches('[data-goal-input]')) {
      e.preventDefault();
      e.target.blur();
    }
  });

  // Calendar cards click (Tap-to-Peek on Mobile + Overlap Cluster Modal)
  const colsContainer = document.getElementById('cal-columns-container');
  colsContainer.addEventListener('click', (e) => {
    const overlapBadge = e.target.closest('[data-overlap-list]');
    if (overlapBadge) {
      e.stopPropagation();
      const [iso, groupId] = overlapBadge.dataset.overlapList.split('|');
      openOverlapGroupModal(iso, groupId);
      return;
    }

    const statusBtn = e.target.closest('[data-cycle-status]');
    if (statusBtn) {
      e.stopPropagation();
      const t = state.tasks.find(x => x.id === statusBtn.dataset.cycleStatus);
      if (t) {
        const nextIdx = (STATUS_ORDER.indexOf(t.status) + 1) % STATUS_ORDER.length;
        t.status = STATUS_ORDER[nextIdx];
        saveState();
        const cardEl = statusBtn.closest('.cal-event');
        const keepPeek = Boolean(cardEl && cardEl.classList.contains('is-peeked'));
        renderCalendar({ preservePeek: keepPeek });
        notifyRemindersUpdated();
      }
      return;
    }

    const card = e.target.closest('.cal-event.task-card, .cal-event.fixed-tkb');
    if (card) {
      e.stopPropagation();
      const colEl = card.closest('[data-col-date]');
      const iso = colEl ? colEl.dataset.colDate : '';
      const itemKey = card.dataset.calItemKey || '';
      const fullKey = `${iso}|${itemKey}`;
      const isCoveredOrNarrow = card.classList.contains('is-covered') || card.classList.contains('is-narrow');

      if (isTouchPeekMode() && isCoveredOrNarrow && fullKey !== activePeekedKey) {
        setCalendarPeek(card, iso);
        return;
      }

      clearCalendarPeek();
      if (card.dataset.taskId) {
        openTaskViewModal(card.dataset.taskId);
      } else if (card.dataset.openTkb) {
        openTkbModal();
      }
      return;
    }

    const journalSlot = e.target.closest('.cal-event.journal-slot');
    if (journalSlot) {
      e.stopPropagation();
      clearCalendarPeek();
      const iso = journalSlot.dataset.journalDate;
      if (typeof window.openJournalForDate === 'function') {
        window.openJournalForDate(iso);
      } else if (typeof window.switchTab === 'function') {
        window.switchTab('today');
      }
      return;
    }

    const schoolSlot = e.target.closest('[data-school-slot]');
    if (schoolSlot) {
      e.stopPropagation();
      clearCalendarPeek();
      const [iso, dow, pid] = schoolSlot.dataset.schoolSlot.split('|');
      openSchoolSlotModal(iso, dow, pid);
      return;
    }

    clearCalendarPeek();
  });

  document.addEventListener('click', (e) => {
    if (!activePeekedKey) return;
    if (e.target.closest('#cal-peek-bar')) return;
    if (e.target.closest('.cal-event.is-peeked')) return;
    clearCalendarPeek();
  });

  // Task Preview Modal actions
  document.getElementById('btn-view-edit-task').addEventListener('click', () => {
    const t = state.tasks.find(x => x.id === viewingTaskId);
    if (!t) return;
    document.getElementById('modal-task-view').classList.add('hidden');
    openTaskModal(t);
  });

  document.getElementById('btn-view-delete-task').addEventListener('click', async () => {
    const t = state.tasks.find(x => x.id === viewingTaskId);
    if (!t) return;
    const ok = await askConfirm({
      title: 'Xóa nhiệm vụ này?',
      message: `Bạn có chắc chắn muốn xóa nhiệm vụ "${t.title}" không?`,
      confirmText: 'Xóa nhiệm vụ',
      danger: true
    });
    if (!ok) return;
    const deletedTask = JSON.parse(JSON.stringify(t));
    const prevIdx = state.tasks.findIndex(x => x.id === t.id);
    const hadExamRef = Boolean(t.masteryExamRef);
    state.tasks = state.tasks.filter(x => x.id !== t.id);
    saveState();
    if (hadExamRef && window.StudyOSHsgSetsSync?.recordScheduleChange) {
      window.StudyOSHsgSetsSync.recordScheduleChange();
    }
    document.getElementById('modal-task-view').classList.add('hidden');
    renderCalendar();
    notifyRemindersUpdated();
    showToast(`Đã xóa nhiệm vụ "${deletedTask.title}".`, {
      type: 'warn',
      durationMs: 5000,
      undoLabel: 'Hoàn tác',
      onUndo: () => {
        if (!state.tasks.some(x => x.id === deletedTask.id)) {
          const insIdx = Math.max(0, Math.min(prevIdx, state.tasks.length));
          state.tasks.splice(insIdx, 0, deletedTask);
          saveState();
          if (hadExamRef && window.StudyOSHsgSetsSync?.recordScheduleChange) {
            window.StudyOSHsgSetsSync.recordScheduleChange();
          }
          renderCalendar();
          notifyRemindersUpdated();
        }
      }
    });
  });

  document.getElementById('task-view-content').addEventListener('change', (e) => {
    const t = state.tasks.find(x => x.id === viewingTaskId);
    if (!t) return;

    if (e.target.id === 'tv-inline-status') {
      t.status = e.target.value;
      saveState();
      if (t.masteryExamRef && window.StudyOSHsgSetsSync?.recordScheduleChange) {
        window.StudyOSHsgSetsSync.recordScheduleChange();
      }
      renderCalendar();
      notifyRemindersUpdated();
      return;
    }

    if (e.target.id === 'tv-inline-reminder' || e.target.id === 'tv-inline-rem-custom-min') {
      const selEl = document.getElementById('tv-inline-reminder');
      const wrapEl = document.getElementById('tv-inline-rem-custom-wrap');
      const customEl = document.getElementById('tv-inline-rem-custom-min');
      if (e.target.id === 'tv-inline-reminder') {
        if (selEl?.value === 'custom') {
          wrapEl?.classList.remove('hidden');
          customEl?.focus();
        } else {
          wrapEl?.classList.add('hidden');
        }
      }
      const R = window.StudyOSReminders;
      const remVal = R && typeof R.readPickerDom === 'function' ? R.readPickerDom(selEl, customEl, 'task') : undefined;
      if (remVal) {
        t.reminder = remVal;
        if (customEl && selEl?.value === 'custom') customEl.value = String(remVal.minutesBefore);
      } else {
        delete t.reminder;
      }
      const readableEl = document.getElementById('tv-rem-readable');
      if (readableEl && R && typeof R.formatReminderReadable === 'function') {
        readableEl.textContent = R.formatReminderReadable('task', t);
      }
      saveState();
      renderCalendar();
      notifyRemindersUpdated();
    }
  });

  document.getElementById('task-view-content').addEventListener('keydown', (e) => {
    if (e.target.id === 'tv-inline-rem-custom-min' && e.key === 'Enter') {
      e.preventDefault();
      e.target.dispatchEvent(new Event('change', { bubbles: true }));
      e.target.blur();
    }
  });

  document.getElementById('task-view-content').addEventListener('click', (e) => {
    const fileBtn = e.target.closest('[data-open-view-file]');
    if (!fileBtn) return;
    const t = state.tasks.find(x => x.id === viewingTaskId);
    const att = t?.attachments?.[Number(fileBtn.dataset.openViewFile)];
    if (att) openAttachmentInNewTab(att);
  });

  document.getElementById('task-reminder-mode')?.addEventListener('change', (e) => {
    const wrap = document.getElementById('task-reminder-custom-wrap');
    const inp = document.getElementById('task-reminder-custom-min');
    const isCustom = e.target.value === 'custom';
    wrap?.classList.toggle('hidden', !isCustom);
    if (isCustom) inp?.focus();
  });

  // Task Modal: Multiple Links
  function addLinkFromInputs() {
    const titleInp = document.getElementById('task-new-link-title');
    const urlInp = document.getElementById('task-new-link-url');
    const url = urlInp.value.trim();
    if (!url) return false;
    draftTaskLinks.push({ id: uid(), title: titleInp.value.trim(), url });
    titleInp.value = '';
    urlInp.value = '';
    renderTaskLinksEditor();
    return true;
  }

  document.getElementById('btn-add-task-link').addEventListener('click', () => {
    if (!addLinkFromInputs()) showToast('Hãy dán đường link vào ô URL trước khi thêm!');
  });

  document.getElementById('task-new-link-url').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addLinkFromInputs();
    }
  });

  document.getElementById('task-links-list').addEventListener('click', async (e) => {
    const delBtn = e.target.closest('[data-del-link]');
    if (!delBtn) return;
    const ok = await askConfirm({
      title: 'Xóa link bài học?',
      message: 'Bạn có chắc muốn gỡ đường link này khỏi nhiệm vụ?',
      confirmText: 'Xóa link',
      danger: true
    });
    if (!ok) return;
    draftTaskLinks = draftTaskLinks.filter(l => l.id !== delBtn.dataset.delLink);
    renderTaskLinksEditor();
  });

  // Task Modal: Drag & Drop + File Picker
  const dropzone = document.getElementById('task-dropzone');
  const fileInput = document.getElementById('task-files-input');

  dropzone.addEventListener('click', () => fileInput.click());
  ['dragenter', 'dragover'].forEach(evt => {
    dropzone.addEventListener(evt, (e) => { e.preventDefault(); e.stopPropagation(); dropzone.classList.add('dragover'); });
  });
  ['dragleave', 'drop'].forEach(evt => {
    dropzone.addEventListener(evt, (e) => { e.preventDefault(); e.stopPropagation(); dropzone.classList.remove('dragover'); });
  });
  dropzone.addEventListener('drop', (e) => { if (e.dataTransfer?.files?.length) addFilesToDraft(e.dataTransfer.files); });
  fileInput.addEventListener('change', (e) => { addFilesToDraft(e.target.files); e.target.value = ''; });

  document.getElementById('task-attachments-list').addEventListener('click', async (e) => {
    const openBtn = e.target.closest('[data-open-draft-file]');
    if (openBtn) {
      const att = draftTaskAttachments[Number(openBtn.dataset.openDraftFile)];
      if (att) openAttachmentInNewTab(att);
      return;
    }

    const delBtn = e.target.closest('[data-del-att]');
    if (delBtn) {
      const ok = await askConfirm({
        title: 'Gỡ tài liệu đính kèm?',
        message: 'Bạn có chắc muốn gỡ file này khỏi nhiệm vụ?',
        confirmText: 'Gỡ file',
        danger: true
      });
      if (!ok) return;
      draftTaskAttachments = draftTaskAttachments.filter(a => a.id !== delBtn.dataset.delAtt);
      renderTaskAttachmentsEditor();
    }
  });

  // Task Multi-Link Picker (Chuyên đề / Bộ đề / Đề thi)
  document.getElementById('btn-open-task-link-picker')?.addEventListener('click', () => {
    const GL = window.StudyOSGoalsLink;
    if (!GL || typeof GL.openMultiLinkPicker !== 'function') return;
    const subVal = document.getElementById('task-subject')?.value || 'all';
    GL.openMultiLinkPicker({
      mode: 'task',
      initialLinks: activeTaskLinkedItems,
      defaultSubjectId: subVal !== 'other' ? subVal : 'all',
      onConfirm: (pickedLinks) => {
        activeTaskLinkedItems = GL.normalizeLinkList(pickedLinks, GL.MAX_LINKS_PER_TASK || 12);
        renderTaskLinkedItemsEditor();
        const titleInp = document.getElementById('task-title');
        if (titleInp && !titleInp.value.trim() && activeTaskLinkedItems.length > 0 && typeof GL.formatLinksSummaryText === 'function') {
          titleInp.value = GL.formatLinksSummaryText(activeTaskLinkedItems);
        }
      }
    });
  });

  document.getElementById('task-linked-items-chips')?.addEventListener('click', (e) => {
    const rmBtn = e.target.closest('[data-remove-task-link]');
    if (!rmBtn) return;
    const idx = Number(rmBtn.dataset.removeTaskLink);
    if (Number.isInteger(idx) && idx >= 0 && idx < activeTaskLinkedItems.length) {
      activeTaskLinkedItems.splice(idx, 1);
      renderTaskLinkedItemsEditor();
    }
  });

  // Save / Delete Task
  document.getElementById('form-task').addEventListener('submit', (e) => {
    e.preventDefault();
    const id = document.getElementById('task-id').value;
    const startMin = parseFlexibleTime(document.getElementById('task-start').value);
    const endMin = parseFlexibleTime(document.getElementById('task-end').value);

    if (startMin === null || endMin === null) {
      showToast('Giờ nhập không hợp lệ! Nhập dạng HH:MM trong khoảng 04:30 – 24:00.');
      return;
    }
    if (endMin <= startMin) {
      showToast('Giờ kết thúc phải lớn hơn giờ bắt đầu!');
      return;
    }

    addLinkFromInputs();

    const existingTask = id ? state.tasks.find(x => x.id === id) : null;
    const R = window.StudyOSReminders;
    const reminderVal = R && typeof R.readPickerDom === 'function'
      ? R.readPickerDom(
          document.getElementById('task-reminder-mode'),
          document.getElementById('task-reminder-custom-min'),
          'task'
        )
      : existingTask?.reminder;

    const GL = window.StudyOSGoalsLink;
    const normalizedLinked = GL && typeof GL.normalizeLinkList === 'function'
      ? GL.normalizeLinkList(activeTaskLinkedItems, GL.MAX_LINKS_PER_TASK || 12)
      : [...activeTaskLinkedItems];

    const payload = {
      id: id || uid(),
      title: document.getElementById('task-title').value.trim(),
      date: document.getElementById('task-date').value,
      startMin,
      endMin,
      subject: document.getElementById('task-subject').value,
      status: document.getElementById('task-status').value,
      notes: document.getElementById('task-notes').value.trim(),
      lessonLinks: draftTaskLinks,
      attachments: draftTaskAttachments
    };
    if (normalizedLinked.length > 0) {
      payload.linkedItems = normalizedLinked;
    }

    // Sync masteryExamRef with first exam item in linkedItems (backward compatible)
    const firstExamLink = normalizedLinked.find(l => l && (l.nodeKind === 'exam' || l.type === 'exam') && l.nodeId);
    let keptMasteryExamRef = null;
    if (firstExamLink) {
      const foundNode = window.StudyOSMastery?.findNode?.(firstExamLink.nodeId, firstExamLink.subjectId);
      const existingRef = existingTask?.masteryExamRef || activeTaskMasteryExamRef;
      const sameAsExisting = existingRef && existingRef.nodeId === firstExamLink.nodeId;
      keptMasteryExamRef = {
        subjectId: firstExamLink.subjectId || foundNode?.subject?.id || payload.subject,
        nodeId: firstExamLink.nodeId,
        ...(sameAsExisting && existingRef.setNodeId ? { setNodeId: existingRef.setNodeId } : {}),
        ...(foundNode?.node?.hsgSyncRef?.setId ? { hsgSetId: foundNode.node.hsgSyncRef.setId, hsgExamId: foundNode.node.hsgSyncRef.examId } : (sameAsExisting && existingRef.hsgSetId ? { hsgSetId: existingRef.hsgSetId, hsgExamId: existingRef.hsgExamId } : {}))
      };
    } else if (!normalizedLinked.length && !activeTaskLinkedItems.length) {
      keptMasteryExamRef = null;
    }
    if (keptMasteryExamRef) {
      payload.masteryExamRef = keptMasteryExamRef;
    }
    if (existingTask?.focusedSeconds) {
      payload.focusedSeconds = existingTask.focusedSeconds;
    }
    if (reminderVal) {
      payload.reminder = reminderVal;
    }
    if (id) {
      const idx = state.tasks.findIndex(x => x.id === id);
      if (idx !== -1) state.tasks[idx] = payload;
    } else {
      state.tasks.push(payload);
    }
    activeTaskMasteryExamRef = null;
    activeTaskLinkedItems = [];
    saveState();
    if ((keptMasteryExamRef || existingTask?.masteryExamRef) && window.StudyOSHsgSetsSync?.recordScheduleChange) {
      window.StudyOSHsgSetsSync.recordScheduleChange();
    }
    document.getElementById('modal-task').classList.add('hidden');
    renderCalendar();
    notifyRemindersUpdated();
    showToast('Đã lưu nhiệm vụ.');
  });

  document.getElementById('btn-delete-task').addEventListener('click', async () => {
    const id = document.getElementById('task-id').value;
    if (!id) return;
    const ok = await askConfirm({
      title: 'Xóa nhiệm vụ?',
      message: 'Bạn có chắc chắn muốn xóa nhiệm vụ học tập này không?',
      confirmText: 'Xóa nhiệm vụ',
      danger: true
    });
    if (!ok) return;
    const prevIdx = state.tasks.findIndex(x => x.id === id);
    const targetTask = prevIdx !== -1 ? state.tasks[prevIdx] : null;
    const deletedTask = targetTask ? JSON.parse(JSON.stringify(targetTask)) : null;
    const deletedHadExamRef = Boolean(targetTask?.masteryExamRef);
    activeTaskMasteryExamRef = null;
    state.tasks = state.tasks.filter(x => x.id !== id);
    saveState();
    if (deletedHadExamRef && window.StudyOSHsgSetsSync?.recordScheduleChange) {
      window.StudyOSHsgSetsSync.recordScheduleChange();
    }
    document.getElementById('modal-task').classList.add('hidden');
    renderCalendar();
    notifyRemindersUpdated();
    showToast(`Đã xóa nhiệm vụ${deletedTask ? ` "${deletedTask.title}"` : ''}.`, {
      type: 'warn',
      durationMs: 5000,
      undoLabel: 'Hoàn tác',
      onUndo: deletedTask ? () => {
        if (!state.tasks.some(x => x.id === deletedTask.id)) {
          const insIdx = Math.max(0, Math.min(prevIdx, state.tasks.length));
          state.tasks.splice(insIdx, 0, deletedTask);
          saveState();
          if (deletedHadExamRef && window.StudyOSHsgSetsSync?.recordScheduleChange) {
            window.StudyOSHsgSetsSync.recordScheduleChange();
          }
          renderCalendar();
          notifyRemindersUpdated();
        }
      } : undefined
    });
  });

  // School Slot Modal events
  document.getElementById('school-slot-reminder-mode')?.addEventListener('change', (e) => {
    const wrap = document.getElementById('school-slot-reminder-custom-wrap');
    const inp = document.getElementById('school-slot-reminder-custom-min');
    const isCustom = e.target.value === 'custom';
    wrap?.classList.toggle('hidden', !isCustom);
    if (isCustom) inp?.focus();
  });

  document.getElementById('btn-save-school-slot').addEventListener('click', () => {
    if (!activeSchoolSlot) return;
    const schedKey = `${activeSchoolSlot.dayOfWeek}_${activeSchoolSlot.periodId}`;
    const name = document.getElementById('school-slot-subject-name').value.trim();
    const R = window.StudyOSReminders;
    const reminderVal = R && typeof R.readPickerDom === 'function'
      ? R.readPickerDom(
          document.getElementById('school-slot-reminder-mode'),
          document.getElementById('school-slot-reminder-custom-min'),
          'school'
        )
      : state.schoolSchedule[schedKey]?.reminder;

    let savedCustom = false;
    if (name) {
      const subMeta = getSchoolSubjectStyle(name);
      savedCustom = Boolean(subMeta.isCustom);
      const nextEntry = { name };
      if (savedCustom) nextEntry.kind = 'self_study';
      if (reminderVal) nextEntry.reminder = reminderVal;
      state.schoolSchedule[schedKey] = nextEntry;
    } else if (reminderVal && reminderVal.enabled) {
      showToast('Hãy nhập tên môn học trước khi bật nhắc cho tiết này!');
      return;
    } else {
      delete state.schoolSchedule[schedKey];
    }
    document.getElementById('school-subject-dropdown')?.classList.add('hidden');
    updateSchoolSlotSubjectHint(name);
    saveState();
    renderCalendar();
    notifyRemindersUpdated();
    showToast(
      !name
        ? 'Đã cập nhật tiết học trống trong TKB trường.'
        : (savedCustom
            ? `Đã lưu "${name}" (Giờ khác / Tự học) vào TKB trường.`
            : `Đã lưu môn "${name}" vào TKB trường.`)
    );
  });

  document.getElementById('btn-clear-school-slot').addEventListener('click', async () => {
    if (!activeSchoolSlot) return;
    const ok = await askConfirm({
      title: 'Xóa môn của tiết học này?',
      message: 'Tiết học này sẽ trở về trạng thái trống cho mọi tuần.',
      confirmText: 'Xóa môn',
      danger: true
    });
    if (!ok) return;
    const schedKey = `${activeSchoolSlot.dayOfWeek}_${activeSchoolSlot.periodId}`;
    delete state.schoolSchedule[schedKey];
    document.getElementById('school-slot-subject-name').value = '';
    updateSchoolSlotSubjectHint('');
    const R = window.StudyOSReminders;
    if (R && typeof R.syncPickerDom === 'function') {
      R.syncPickerDom(
        document.getElementById('school-slot-reminder-mode'),
        document.getElementById('school-slot-reminder-custom-wrap'),
        document.getElementById('school-slot-reminder-custom-min'),
        'school',
        null
      );
    }
    saveState();
    renderCalendar();
    notifyRemindersUpdated();
    showToast('Đã xóa môn của tiết này.');
  });

  document.getElementById('form-school-day-task').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!activeSchoolSlot) return;
    const textInp = document.getElementById('school-day-task-text');
    const text = textInp.value.trim();
    if (!text) return;
    const tag = document.getElementById('school-day-task-tag').value;
    const key = `${activeSchoolSlot.isoDate}_${activeSchoolSlot.periodId}`;
    if (!state.schoolDayTasks[key]) state.schoolDayTasks[key] = [];
    state.schoolDayTasks[key].push({ id: uid(), tag, text, done: false });
    textInp.value = '';
    saveState();
    renderSchoolSlotTasks();
    renderCalendar();
    notifyRemindersUpdated();
  });

  document.getElementById('school-slot-tasks-list').addEventListener('click', async (e) => {
    if (!activeSchoolSlot) return;
    const key = `${activeSchoolSlot.isoDate}_${activeSchoolSlot.periodId}`;
    const tasks = state.schoolDayTasks[key] || [];

    const tog = e.target.closest('[data-st-toggle]');
    if (tog) {
      const item = tasks.find(x => x.id === tog.dataset.stToggle);
      if (item) {
        item.done = !item.done;
        saveState();
        renderSchoolSlotTasks();
        renderCalendar();
        notifyRemindersUpdated();
      }
      return;
    }

    const del = e.target.closest('[data-st-del]');
    if (del) {
      const ok = await askConfirm({
        title: 'Xóa việc cần làm?',
        message: 'Bạn có chắc muốn xóa mục BTVN / Kiểm tra này?',
        confirmText: 'Xóa',
        danger: true
      });
      if (!ok) return;
      const stIdx = tasks.findIndex(x => x.id === del.dataset.stDel);
      const deletedSt = stIdx !== -1 ? JSON.parse(JSON.stringify(tasks[stIdx])) : null;
      state.schoolDayTasks[key] = tasks.filter(x => x.id !== del.dataset.stDel);
      if (!state.schoolDayTasks[key].length) delete state.schoolDayTasks[key];
      saveState();
      renderSchoolSlotTasks();
      renderCalendar();
      notifyRemindersUpdated();
      if (deletedSt) {
        showToast(`Đã xóa "${deletedSt.text}".`, {
          type: 'warn',
          durationMs: 5000,
          undoLabel: 'Hoàn tác',
          onUndo: () => {
            if (!state.schoolDayTasks[key]) state.schoolDayTasks[key] = [];
            if (!state.schoolDayTasks[key].some(x => x.id === deletedSt.id)) {
              const insIdx = Math.max(0, Math.min(stIdx, state.schoolDayTasks[key].length));
              state.schoolDayTasks[key].splice(insIdx, 0, deletedSt);
              saveState();
              if (activeSchoolSlot && `${activeSchoolSlot.isoDate}_${activeSchoolSlot.periodId}` === key) {
                renderSchoolSlotTasks();
              }
              renderCalendar();
              notifyRemindersUpdated();
            }
          }
        });
      }
    }
  });

  // Save / Reset School Matrix Modal
  document.getElementById('btn-save-school-matrix').addEventListener('click', () => {
    document.querySelectorAll('[data-matrix-cell]').forEach(inp => {
      const key = inp.dataset.matrixCell;
      const val = inp.value.trim();
      const prev = state.schoolSchedule[key];
      if (val) {
        const subMeta = getSchoolSubjectStyle(val);
        const nextEntry = { name: val };
        if (subMeta.isCustom) nextEntry.kind = 'self_study';
        if (prev?.reminder) nextEntry.reminder = prev.reminder;
        state.schoolSchedule[key] = nextEntry;
      } else {
        delete state.schoolSchedule[key];
      }
    });
    saveState();
    document.getElementById('modal-school-matrix').classList.add('hidden');
    renderCalendar();
    notifyRemindersUpdated();
    showToast('Đã lưu Thời khóa biểu lớp 12A2!');
  });

  document.getElementById('btn-reset-12a2-default').addEventListener('click', async () => {
    const ok = await askConfirm({
      title: 'Khôi phục TKB 12A2 mặc định?',
      message: 'Toàn bộ chỉnh sửa TKB trường hiện tại sẽ được đặt lại theo lịch lớp 12A2 ban đầu.',
      confirmText: 'Khôi phục',
      danger: true
    });
    if (!ok) return;
    state.schoolSchedule = getDefault12A2Schedule();
    saveState();
    openSchoolMatrixModal();
    renderCalendar();
    notifyRemindersUpdated();
    showToast('Đã khôi phục TKB lớp 12A2 mặc định!');
  });

  // Fixed TKB add / edit reminder / delete
  document.getElementById('tkb-reminder-mode')?.addEventListener('change', (e) => {
    const wrap = document.getElementById('tkb-reminder-custom-wrap');
    const inp = document.getElementById('tkb-reminder-custom-min');
    const isCustom = e.target.value === 'custom';
    wrap?.classList.toggle('hidden', !isCustom);
    if (isCustom) inp?.focus();
  });

  document.getElementById('form-tkb').addEventListener('submit', (e) => {
    e.preventDefault();
    const title = document.getElementById('tkb-title').value.trim();
    const startMin = parseFlexibleTime(document.getElementById('tkb-start').value);
    const endMin = parseFlexibleTime(document.getElementById('tkb-end').value);
    const subject = document.getElementById('tkb-subject').value;
    const days = [...document.querySelectorAll('.tkb-day-cb:checked')].map(cb => Number(cb.value));

    if (!days.length) return showToast('Hãy chọn ít nhất 1 thứ trong tuần!');
    if (startMin === null || endMin === null) return showToast('Giờ nhập không hợp lệ (04:30 – 24:00)!');
    if (endMin <= startMin) return showToast('Giờ kết thúc phải sau giờ bắt đầu!');

    const R = window.StudyOSReminders;
    const reminderVal = R && typeof R.readPickerDom === 'function'
      ? R.readPickerDom(
          document.getElementById('tkb-reminder-mode'),
          document.getElementById('tkb-reminder-custom-min'),
          'fixed'
        )
      : undefined;

    days.forEach(d => {
      const entry = { id: uid(), dayOfWeek: d, startMin, endMin, title, subject };
      if (reminderVal) entry.reminder = { ...reminderVal };
      state.fixedTkb.push(entry);
    });
    document.getElementById('tkb-title').value = '';
    if (R && typeof R.syncPickerDom === 'function') {
      R.syncPickerDom(
        document.getElementById('tkb-reminder-mode'),
        document.getElementById('tkb-reminder-custom-wrap'),
        document.getElementById('tkb-reminder-custom-min'),
        'fixed',
        null
      );
    }
    saveState();
    renderTkbList();
    renderCalendar();
    notifyRemindersUpdated();
    showToast('Đã thêm vào TKB cố định.');
  });

  const tkbListEl = document.getElementById('tkb-list');
  tkbListEl.addEventListener('change', (e) => {
    const R = window.StudyOSReminders;
    const sel = e.target.closest('[data-tkb-rem-sel]');
    if (sel) {
      const id = sel.dataset.tkbRemSel;
      const item = state.fixedTkb.find(x => x.id === id);
      if (!item) return;
      const row = sel.closest('.tkb-row');
      const customWrap = row?.querySelector(`[data-tkb-rem-custom-wrap="${id}"]`);
      const customInp = row?.querySelector(`[data-tkb-rem-custom="${id}"]`);
      if (sel.value === 'custom') {
        customWrap?.classList.remove('hidden');
        customInp?.focus();
      } else {
        customWrap?.classList.add('hidden');
      }
      const remVal = R && typeof R.readPickerDom === 'function' ? R.readPickerDom(sel, customInp, 'fixed') : undefined;
      if (remVal) item.reminder = remVal;
      else delete item.reminder;
      saveState();
      renderCalendar();
      notifyRemindersUpdated();
      return;
    }

    const inp = e.target.closest('[data-tkb-rem-custom]');
    if (inp) {
      const id = inp.dataset.tkbRemCustom;
      const item = state.fixedTkb.find(x => x.id === id);
      if (!item) return;
      const row = inp.closest('.tkb-row');
      const selEl = row?.querySelector(`[data-tkb-rem-sel="${id}"]`);
      const remVal = R && typeof R.readPickerDom === 'function' ? R.readPickerDom(selEl, inp, 'fixed') : undefined;
      if (remVal) {
        item.reminder = remVal;
        inp.value = String(remVal.minutesBefore);
      } else {
        delete item.reminder;
      }
      saveState();
      renderCalendar();
      notifyRemindersUpdated();
    }
  });

  tkbListEl.addEventListener('keydown', (e) => {
    const inp = e.target.closest('[data-tkb-rem-custom]');
    if (inp && e.key === 'Enter') {
      e.preventDefault();
      inp.dispatchEvent(new Event('change', { bubbles: true }));
      inp.blur();
    }
  });

  tkbListEl.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-del-tkb]');
    if (!btn) return;
    const ok = await askConfirm({
      title: 'Xóa khung giờ cố định?',
      message: 'Khung giờ lặp hàng tuần này sẽ bị xóa khỏi lịch.',
      confirmText: 'Xóa',
      danger: true
    });
    if (!ok) return;
    state.fixedTkb = state.fixedTkb.filter(x => x.id !== btn.dataset.delTkb);
    saveState();
    renderTkbList();
    renderCalendar();
    notifyRemindersUpdated();
  });

  window.addEventListener('studyos:reminders-updated', (e) => {
    if (e.detail?.source !== 'calendar') {
      renderCalendar();
    }
  });

  // Modal Đề thi events (bảng luyện đề đã gộp vào mastery.js)
  document.getElementById('exam-is-pending')?.addEventListener('change', syncExamPendingUI);

  document.getElementById('exam-subject').addEventListener('change', (e) => {
    const sub = e.target.value;
    document.getElementById('exam-duration').value = SUBJECTS[sub].defaultTime;
    document.getElementById('exam-default-time-hint').textContent = `(mặc định ${SUBJECTS[sub].defaultTime}p)`;
    const catSel = document.getElementById('exam-category');
    if (catSel && !document.getElementById('exam-id').value && !activeExamMasteryRef && !activeExamPresetCategoryId) {
      catSel.value = getDefaultCategoryIdForSubject(sub);
    }
    draftScoring = createEmptyScoring(sub);
    renderReasonChips(sub, getActiveExamModalReasons());
    renderScoringEditor();
    syncExamPendingUI();
  });

  document.getElementById('exam-reasons-container').addEventListener('click', (e) => {
    const btn = e.target.closest('.reason-chip-btn');
    if (btn) btn.classList.toggle('active');
  });

  // Dynamic Scoring Container events
  const scoringWrap = document.getElementById('exam-scoring-container');
  scoringWrap.addEventListener('click', async (e) => {
    const subject = document.getElementById('exam-subject').value;

    const togglePart = e.target.closest('[data-toggle-part]');
    if (togglePart) {
      const key = togglePart.dataset.togglePart;
      draftScoring.parts[key].open = !draftScoring.parts[key].open;
      renderScoringEditor();
      return;
    }

    const gridModeBtn = e.target.closest('[data-ep-grid-mode]');
    if (gridModeBtn) {
      const [partKey, mode] = gridModeBtn.dataset.epGridMode.split('|');
      tnGridPickMode[partKey] = mode === 'flag' ? 'flag' : 'wrong';
      renderScoringEditor();
      return;
    }

    const tnFlagBtn = e.target.closest('[data-tn-flag]');
    if (tnFlagBtn) {
      const [partKey, qNum] = tnFlagBtn.dataset.tnFlag.split('|');
      const part = draftScoring.parts[partKey];
      if (!part.flagged || typeof part.flagged !== 'object') part.flagged = {};
      if (part.flagged[qNum]) delete part.flagged[qNum];
      else part.flagged[qNum] = { note: '' };
      renderScoringEditor();
      return;
    }

    const p2FlagBtn = e.target.closest('[data-p2-flag]');
    if (p2FlagBtn) {
      const qNum = p2FlagBtn.dataset.p2Flag;
      const part = draftScoring.parts.p2;
      if (!part.flagged || typeof part.flagged !== 'object') part.flagged = {};
      if (part.flagged[qNum]) delete part.flagged[qNum];
      else part.flagged[qNum] = { note: '' };
      renderScoringEditor();
      return;
    }

    const hsgFlagBtn = e.target.closest('[data-hsg-flag]');
    if (hsgFlagBtn) {
      const idx = Number(hsgFlagBtn.dataset.hsgFlag);
      const q = draftScoring.questions[idx];
      if (q) {
        q.flagged = !q.flagged;
        if (typeof q.flagNote !== 'string') q.flagNote = '';
        renderScoringEditor();
      }
      return;
    }

    const toggleWrong = e.target.closest('[data-toggle-wrong]');
    if (toggleWrong) {
      const [partKey, qNum] = toggleWrong.dataset.toggleWrong.split('|');
      if (tnGridPickMode[partKey] === 'flag') {
        const part = draftScoring.parts[partKey];
        if (!part.flagged || typeof part.flagged !== 'object') part.flagged = {};
        if (part.flagged[qNum]) delete part.flagged[qNum];
        else part.flagged[qNum] = { note: '' };
        renderScoringEditor();
        return;
      }
      const wrongs = draftScoring.parts[partKey].wrongs;
      if (wrongs[qNum]) delete wrongs[qNum];
      else wrongs[qNum] = { level: partKey === 'p3' ? 'VDT' : 'TH', note: '' };
      recalcTnPartScore(subject, partKey);
      renderScoringEditor();
      return;
    }

    const wrongLvl = e.target.closest('[data-wrong-lvl]');
    if (wrongLvl) {
      const [partKey, qNum, lvl] = wrongLvl.dataset.wrongLvl.split('|');
      if (draftScoring.parts[partKey].wrongs[qNum]) {
        draftScoring.parts[partKey].wrongs[qNum].level = lvl;
        renderScoringEditor();
      }
      return;
    }

    const tfSet = e.target.closest('[data-tf-set]');
    if (tfSet) {
      const [qNum, countStr] = tfSet.dataset.tfSet.split('|');
      const q = draftScoring.parts.p2.questions[qNum] || { correctItems: 4, level: 'VDT', note: '' };
      q.correctItems = Number(countStr);
      draftScoring.parts.p2.questions[qNum] = q;
      recalcTnPartScore(subject, 'p2');
      renderScoringEditor();
      return;
    }

    const tfLvl = e.target.closest('[data-tf-lvl]');
    if (tfLvl) {
      const [qNum, lvl] = tfLvl.dataset.tfLvl.split('|');
      draftScoring.parts.p2.questions[qNum].level = lvl;
      renderScoringEditor();
      return;
    }

    if (e.target.id === 'btn-hsg-add-q') {
      const nextNum = draftScoring.questions.length + 1;
      draftScoring.questions.push({ num: nextNum, label: `Câu ${nextNum}`, max: 3, score: 3, note: '' });
      draftScoring.presetKey = 'custom';
      renderScoringEditor();
      return;
    }

    if (e.target.id === 'btn-hsg-save-set-template') {
      const M = window.StudyOSMastery;
      const syncApi = window.StudyOSHsgSetsSync;
      const setNodeId = activeExamMasteryRef?.setNodeId;
      const subId = activeExamMasteryRef?.subjectId || 'hsg';
      if (!M || !setNodeId) {
        showToast('Chỉ lưu được mẫu khi đề thuộc một Bộ đề cụ thể.');
        return;
      }
      const setHit = M.findNode(setNodeId, subId);
      if (!setHit?.node) {
        showToast('Không tìm thấy Bộ đề để lưu mẫu.');
        return;
      }
      const rawTpl = {
        presetKey: draftScoring.presetKey || 'custom',
        questions: (draftScoring.questions || []).map((q, i) => ({
          num: i + 1,
          label: (q.label || `Câu ${i + 1}`).trim() || `Câu ${i + 1}`,
          max: Number(q.max) || 1
        }))
      };
      const normalizedTpl = syncApi && typeof syncApi.normalizeScoringTemplate === 'function'
        ? syncApi.normalizeScoringTemplate(rawTpl)
        : rawTpl;
      M.updateNode(subId, setNodeId, {
        scoringTemplate: normalizedTpl,
        examMaxScore: normalizedTpl.maxScore
      }, { source: 'mastery-ui' });
      syncApi?.recordStudyOSNodeChange?.(setHit.node);
      showToast(`✓ Đã lưu mẫu "${normalizedTpl.maxScore}đ (${normalizedTpl.questions.length} câu)" cho Bộ đề "${setHit.node.name}"!`);
      return;
    }

    const hsgDel = e.target.closest('[data-hsg-del]');
    if (hsgDel) {
      const idx = Number(hsgDel.dataset.hsgDel);
      const qLbl = draftScoring.questions[idx]?.label || `Câu ${idx + 1}`;
      const ok = await askConfirm({
        title: `Xóa ${qLbl}?`,
        message: 'Câu/phần này sẽ bị xóa khỏi bảng điểm của đề.',
        confirmText: 'Xóa câu',
        danger: true
      });
      if (!ok) return;
      draftScoring.questions.splice(idx, 1);
      draftScoring.questions.forEach((q, i) => { q.num = i + 1; });
      draftScoring.presetKey = 'custom';
      renderScoringEditor();
    }
  });

  scoringWrap.addEventListener('change', async (e) => {
    const presetSel = e.target.closest('#hsg-scoring-preset-select');
    if (presetSel) {
      const val = presetSel.value;
      if (val === 'custom') {
        draftScoring.presetKey = 'custom';
        return;
      }
      const presetsObj = window.StudyOSHsgSetsSync?.SCORING_PRESETS;
      const preset = presetsObj?.[val];
      if (!preset) return;
      const hasEdits = (draftScoring.questions || []).some(q =>
        Number(q.score) !== Number(q.max) || (q.note && q.note.trim())
      );
      if (hasEdits) {
        const ok = await askConfirm({
          title: 'Đổi mẫu thang điểm?',
          message: `Áp dụng mẫu "${preset.label}" sẽ đặt lại điểm các câu hiện tại của đề này.`,
          confirmText: 'Áp dụng mẫu'
        });
        if (!ok) {
          presetSel.value = draftScoring.presetKey || 'custom';
          return;
        }
      }
      draftScoring = createEmptyScoring('hsg', preset);
      renderScoringEditor();
    }
  });

  scoringWrap.addEventListener('input', (e) => {
    const manualInp = e.target.closest('[data-part-manual]');
    if (manualInp) {
      const key = manualInp.dataset.partManual;
      draftScoring.parts[key].score = round2(manualInp.value);
      draftScoring.parts[key].auto = false;
      updateExamTotalBanner();
      return;
    }

    const wrongNote = e.target.closest('[data-wrong-note]');
    if (wrongNote) {
      const [partKey, qNum] = wrongNote.dataset.wrongNote.split('|');
      if (draftScoring.parts[partKey].wrongs[qNum]) draftScoring.parts[partKey].wrongs[qNum].note = wrongNote.value;
      return;
    }

    const wrongAns = e.target.closest('[data-wrong-ans]');
    if (wrongAns) {
      const [partKey, qNum] = wrongAns.dataset.wrongAns.split('|');
      if (draftScoring.parts[partKey]?.wrongs?.[qNum]) draftScoring.parts[partKey].wrongs[qNum].manualAnswer = wrongAns.value;
      return;
    }

    const tfNote = e.target.closest('[data-tf-note]');
    if (tfNote) {
      draftScoring.parts.p2.questions[tfNote.dataset.tfNote].note = tfNote.value;
      return;
    }

    const tfAns = e.target.closest('[data-tf-ans]');
    if (tfAns) {
      const qNum = tfAns.dataset.tfAns;
      if (draftScoring.parts?.p2?.questions?.[qNum]) draftScoring.parts.p2.questions[qNum].manualAnswer = tfAns.value;
      return;
    }

    const hsgLabel = e.target.closest('[data-hsg-label]');
    if (hsgLabel) {
      const idx = Number(hsgLabel.dataset.hsgLabel);
      if (draftScoring.questions[idx]) {
        draftScoring.questions[idx].label = hsgLabel.value;
        draftScoring.presetKey = 'custom';
      }
      return;
    }

    const hsgScore = e.target.closest('[data-hsg-score]');
    if (hsgScore) {
      const idx = Number(hsgScore.dataset.hsgScore);
      const q = draftScoring.questions[idx];
      const wasLost = Number(q.score) < Number(q.max);
      q.score = round2(hsgScore.value);
      const nowLost = Number(q.score) < Number(q.max);
      updateExamTotalBanner();
      if (wasLost !== nowLost) renderScoringEditor();
      return;
    }

    const hsgMax = e.target.closest('[data-hsg-max]');
    if (hsgMax) {
      const idx = Number(hsgMax.dataset.hsgMax);
      const q = draftScoring.questions[idx];
      if (q) {
        const newMax = round2(Math.max(0.25, Number(hsgMax.value) || 0.25));
        const wasLost = Number(q.score) < Number(q.max);
        q.max = newMax;
        draftScoring.presetKey = 'custom';
        const scoreEl = scoringWrap.querySelector(`[data-hsg-score="${idx}"]`);
        if (scoreEl) scoreEl.max = String(newMax);
        const nowLost = Number(q.score) < Number(q.max);
        updateExamTotalBanner();
        if (wasLost !== nowLost) renderScoringEditor();
      }
      return;
    }

    const flagNoteInp = e.target.closest('[data-flag-note]');
    if (flagNoteInp) {
      const [partKey, qNum] = flagNoteInp.dataset.flagNote.split('|');
      const part = draftScoring.parts?.[partKey];
      if (part) {
        if (!part.flagged || typeof part.flagged !== 'object') part.flagged = {};
        if (!part.flagged[qNum] || typeof part.flagged[qNum] !== 'object') part.flagged[qNum] = { note: '', manualAnswer: '' };
        part.flagged[qNum].note = flagNoteInp.value;
      }
      return;
    }

    const flagAnsInp = e.target.closest('[data-flag-ans]');
    if (flagAnsInp) {
      const [partKey, qNum] = flagAnsInp.dataset.flagAns.split('|');
      const part = draftScoring.parts?.[partKey];
      if (part) {
        if (!part.flagged || typeof part.flagged !== 'object') part.flagged = {};
        if (!part.flagged[qNum] || typeof part.flagged[qNum] !== 'object') part.flagged[qNum] = { note: '', manualAnswer: '' };
        part.flagged[qNum].manualAnswer = flagAnsInp.value;
      }
      return;
    }

    const hsgFlagNote = e.target.closest('[data-hsg-flagnote]');
    if (hsgFlagNote) {
      const idx = Number(hsgFlagNote.dataset.hsgFlagnote);
      if (draftScoring.questions?.[idx]) draftScoring.questions[idx].flagNote = hsgFlagNote.value;
      return;
    }

    const hsgAns = e.target.closest('[data-hsg-ans]');
    if (hsgAns) {
      const idx = Number(hsgAns.dataset.hsgAns);
      if (draftScoring.questions?.[idx]) draftScoring.questions[idx].manualAnswer = hsgAns.value;
      return;
    }

    const hsgNote = e.target.closest('[data-hsg-note]');
    if (hsgNote) draftScoring.questions[Number(hsgNote.dataset.hsgNote)].note = hsgNote.value;
  });

  // Save / Delete Exam
  document.getElementById('form-exam').addEventListener('submit', (e) => {
    e.preventDefault();
    const id = document.getElementById('exam-id').value;
    const subject = document.getElementById('exam-subject').value;
    const categoryId = document.getElementById('exam-category')?.value || getDefaultCategoryIdForSubject(subject);
    const isPending = Boolean(document.getElementById('exam-is-pending')?.checked);

    const parsedDur = parseInt(document.getElementById('exam-duration').value, 10);
    const duration = (!Number.isNaN(parsedDur) && parsedDur > 0) ? parsedDur : SUBJECTS[subject].defaultTime;

    const estRaw = (document.getElementById('exam-est-score')?.value || '').trim();
    const existingExam = id ? state.exams.find(x => x.id === id) : null;
    const prevTotalScore = existingExam ? existingExam.totalScore : undefined;
    const prevPending = existingExam ? Boolean(existingExam.pending) : undefined;
    const estimatedScore = isPending
      ? (estRaw !== '' && !Number.isNaN(Number(estRaw)) ? round2(Number(estRaw)) : null)
      : (existingExam?.estimatedScore ?? null);

    const { total, max } = calcDraftTotal(subject, draftScoring);
    const selectedReasons = isPending
      ? []
      : [...document.querySelectorAll('#exam-reasons-container .reason-chip-btn.active')].map(b => b.dataset.reason);

    const cleanScoring = JSON.parse(JSON.stringify(draftScoring));
    if (cleanScoring.parts) ['p1', 'p2', 'p3'].forEach(k => { cleanScoring.parts[k].open = false; });
    if (subject === 'hsg') {
      cleanScoring.maxScore = max;
      if (Array.isArray(cleanScoring.questions)) {
        cleanScoring.questions.forEach((q, idx) => {
          q.num = idx + 1;
          q.label = String(q.label || `Câu ${idx + 1}`).trim() || `Câu ${idx + 1}`;
          q.max = round2(Math.max(0.25, Number(q.max) || 0.25));
        });
      }
    }

    const payload = {
      id: id || uid(),
      subject,
      categoryId,
      name: document.getElementById('exam-name').value.trim(),
      date: document.getElementById('exam-date').value,
      duration,
      pending: isPending,
      estimatedScore,
      totalScore: isPending ? null : total,
      maxScore: isPending ? (subject === 'hsg' ? max : SUBJECTS[subject].maxScore) : max,
      scoring: cleanScoring,
      topics: document.getElementById('exam-topics').value.trim(),
      reasons: selectedReasons,
      mistakes: document.getElementById('exam-mistakes').value.trim(),
      comment: document.getElementById('exam-comment').value.trim(),
      createdAt: existingExam?.createdAt || Date.now(),
      updatedAt: Date.now()
    };

    if (existingExam?.hsgInboxId) {
      payload.hsgInboxId = existingExam.hsgInboxId;
    }
    const refToKeep = existingExam?.masteryRef
      ? { ...existingExam.masteryRef }
      : (activeExamMasteryRef ? { ...activeExamMasteryRef } : null);
    if (!id && refToKeep && refToKeep.createInSet && refToKeep.setNodeId) {
      const M = window.StudyOSMastery;
      if (M && typeof M.addNode === 'function') {
        const addRes = M.addNode(
          refToKeep.subjectId,
          refToKeep.setNodeId,
          {
            name: payload.name || 'Đề thi mới',
            nodeKind: 'exam',
            examDuration: duration,
            examSubject: subject,
            examMaxScore: payload.maxScore
          },
          { skipSave: true, source: 'exam-modal-quick-add' }
        );
        if (addRes && addRes.ok && addRes.node) {
          payload.masteryRef = {
            subjectId: refToKeep.subjectId,
            nodeId: addRes.node.id,
            setNodeId: refToKeep.setNodeId
          };
        }
      }
    } else if (refToKeep) {
      payload.masteryRef = refToKeep;
    }

    // Bảo toàn hsgSyncRef từ existingExam, activeExamHsgSyncRef hoặc từ node masteryRef
    let hsgRefToKeep = existingExam?.hsgSyncRef
      ? { ...existingExam.hsgSyncRef }
      : (activeExamHsgSyncRef ? { ...activeExamHsgSyncRef } : null);
    if (!hsgRefToKeep && payload.masteryRef?.nodeId && window.StudyOSMastery?.findNode) {
      const hit = window.StudyOSMastery.findNode(payload.masteryRef.nodeId, payload.masteryRef.subjectId);
      if (hit?.node?.hsgSyncRef) {
        hsgRefToKeep = { ...hit.node.hsgSyncRef };
      }
    }
    if (hsgRefToKeep) {
      payload.hsgSyncRef = hsgRefToKeep;
      delete payload.hsgDetached;
    }

    let isNewRecord = false;
    if (!isPending && payload.totalScore !== null && payload.totalScore !== undefined) {
      const newMax = Number(payload.maxScore) || 1;
      const newRatio = Number(payload.totalScore) / newMax;
      const M = window.StudyOSMastery;
      let setNodeId = payload.masteryRef?.setNodeId || '';
      let setExamNodeIds = null;
      if (payload.masteryRef?.nodeId && M && typeof M.findNode === 'function') {
        const hit = M.findNode(payload.masteryRef.nodeId, payload.masteryRef.subjectId);
        const setAnc = hit?.path?.slice().reverse().find(n => n.nodeKind === 'exam_set');
        if (setAnc) {
          setNodeId = setAnc.id;
          if (typeof M.collectSubtreeIds === 'function') {
            setExamNodeIds = M.collectSubtreeIds(setAnc);
          }
        }
      }
      const priorGraded = state.exams.filter(ex => {
        if (!ex || ex.id === payload.id || ex.pending) return false;
        if (ex.totalScore === null || ex.totalScore === undefined) return false;
        if (setNodeId) {
          if (ex.masteryRef?.setNodeId === setNodeId) return true;
          if (setExamNodeIds && ex.masteryRef?.nodeId && setExamNodeIds.has(ex.masteryRef.nodeId)) return true;
          return false;
        }
        return ex.subject === payload.subject;
      });
      if (priorGraded.length > 0) {
        const bestPrevRatio = Math.max(...priorGraded.map(ex => Number(ex.totalScore) / (Number(ex.maxScore) || 1)));
        if (newRatio > bestPrevRatio + 1e-6) {
          isNewRecord = true;
        }
      }
    }

    const draftPaperMeta = window.StudyOSExamPapers?.getDraftPaperMeta?.() || null;
    if (draftPaperMeta) {
      payload.paperMeta = draftPaperMeta;
    }

    if (id) {
      const idx = state.exams.findIndex(x => x.id === id);
      if (idx !== -1) state.exams[idx] = payload;
    } else {
      state.exams.push(payload);
    }

    const shouldAutoAiExtract = Boolean(
      document.getElementById('exam-auto-ai-extract')?.checked &&
      !isPending
    );

    saveState();
    window.StudyOSExamPapers?.syncManualAnswersFromExam?.(payload);
    const commitPromise = Promise.resolve(window.StudyOSExamPapers?.commitDraftPaper?.(payload.id));
    activeExamMasteryRef = null;
    activeExamHsgSyncRef = null;
    activeExamPresetCategoryId = '';
    document.getElementById('modal-exam').classList.add('hidden');
    renderExamsTable();
    renderMistakes();
    renderAnalytics();
    window.dispatchEvent(new CustomEvent('studyos:exam-saved', {
      detail: { exam: payload, prevTotalScore, prevPending, isNewRecord }
    }));
    window.StudyOSHsgSetsSync?.recordStudyOSExamChange?.(payload);
    if (isNewRecord) {
      window.StudyOSMotion?.celebrate?.({ title: 'Kỷ lục điểm mới!' });
      showToast(`🏆 Kỷ lục mới! ${payload.totalScore}/${payload.maxScore} điểm (${payload.name})!`, {
        type: 'success',
        durationMs: 4500
      });
    } else {
      showToast(
        isPending
          ? 'Đã lưu đề ở trạng thái Chờ chấm!'
          : `Đã lưu kết quả: ${payload.totalScore}/${payload.maxScore} điểm!`,
        { type: isPending ? 'info' : 'success' }
      );
    }

    if (shouldAutoAiExtract && window.StudyOSExamPapers?.runAiExtractForExam) {
      const savedExamSnapshot = payload;
      commitPromise.catch(() => {}).then(async () => {
        try {
          const targets = window.StudyOSExamPapers.extractTargetQuestions?.(savedExamSnapshot) || [];
          if (!targets.length) return;
          const missing = typeof window.StudyOSExamPapers.getMissingExtractTargets === 'function'
            ? window.StudyOSExamPapers.getMissingExtractTargets(savedExamSnapshot)
            : targets;
          if (!missing.length) return;
          const geminiCfg = window.StudyOSAuto?.getGeminiConfig?.() || {};
          if (!geminiCfg.apiKey) return;
          const src = await window.StudyOSExamPapers.resolveExamPaperSource?.(savedExamSnapshot);
          if (!src || src.kind === 'none') return;

          showToast(`⏳ Đang tự động trích ${targets.length} câu sai/lưu ý từ tài liệu...`, {
            type: 'info',
            durationMs: 3500
          });
          await window.StudyOSExamPapers.runAiExtractForExam(savedExamSnapshot, {
            silentIfNoSource: true,
            silentIfNoKey: true
          });
        } catch (err) {
          console.warn('[StudyOS] Auto AI extract skipped/failed:', err);
          showToast(`⚠ Tự động trích AI thất bại: ${err?.message || 'Thử lại trong Chi tiết đề.'}`, {
            type: 'warn',
            durationMs: 4500
          });
        }
      });
    }
  });

  document.getElementById('btn-delete-exam').addEventListener('click', async () => {
    const id = document.getElementById('exam-id').value;
    if (!id) return;
    const ex = state.exams.find(x => x.id === id);
    const deletedExam = ex ? { ...ex } : null;
    const ok = await askConfirm({
      title: 'Xóa kết quả đề thi?',
      message: 'Đề thi này và toàn bộ chi tiết liên quan sẽ bị xóa vĩnh viễn.',
      confirmText: 'Xóa đề',
      danger: true
    });
    if (!ok) return;
    state.exams = state.exams.filter(x => x.id !== id);
    saveState();
    window.StudyOSExamPapers?.deletePaperFile?.(id);
    window.StudyOSExamPapers?.deleteExtract?.(id);
    activeExamMasteryRef = null;
    activeExamPresetCategoryId = '';
    document.getElementById('modal-exam').classList.add('hidden');
    renderExamsTable();
    renderMistakes();
    renderAnalytics();
    if (deletedExam) {
      window.dispatchEvent(new CustomEvent('studyos:exam-deleted', { detail: { exam: deletedExam } }));
    }
    showToast('Đã xóa đề thi.');
  });

  // Analytics controls (Subject, Split/Combined Mode, Error Filters)
  document.getElementById('analytics-subject-pills')?.addEventListener('click', (e) => {
    const pill = e.target.closest('.filter-pill');
    if (!pill) return;
    analyticsSubject = pill.dataset.subject;
    document.querySelectorAll('#analytics-subject-pills .filter-pill').forEach(p => p.classList.remove('active'));
    pill.classList.add('active');
    renderAnalytics();
  });

  document.getElementById('analytics-mode-switch')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.analytics-mode-btn');
    if (!btn) return;
    analyticsChartMode = btn.dataset.chartMode;
    document.querySelectorAll('#analytics-mode-switch .analytics-mode-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    renderAnalytics();
  });

  document.getElementById('analytics-err-sub-filter')?.addEventListener('change', (e) => {
    analyticsErrSubject = e.target.value;
    renderAnalytics();
  });

  document.getElementById('analytics-err-cat-filter')?.addEventListener('change', (e) => {
    analyticsErrCategory = e.target.value;
    renderAnalytics();
  });

  // Export / Import JSON Backup
  document.getElementById('btn-export-json').addEventListener('click', () => {
    const exportPayload = {
      ...state,
      ...(window.StudyOSJournal && typeof window.StudyOSJournal.exportData === 'function'
        ? { journal: window.StudyOSJournal.exportData() }
        : {}),
      ...(window.StudyOSExamPapers && typeof window.StudyOSExamPapers.exportExtractsData === 'function'
        ? { examExtracts: window.StudyOSExamPapers.exportExtractsData() }
        : {}),
      ...(window.StudyOSFlashcards && typeof window.StudyOSFlashcards.exportData === 'function'
        ? { flashcards: window.StudyOSFlashcards.exportData() }
        : {})
    };
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `studyos_backup_${formatDateISO(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Đã tải xuống file sao lưu .json!');
  });

  document.getElementById('btn-import-json').addEventListener('click', () => {
    document.getElementById('input-import-json').click();
  });

  document.getElementById('input-import-json').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const imported = JSON.parse(reader.result);
        if (!imported || typeof imported !== 'object' || !Array.isArray(imported.exams)) {
          throw new Error('Invalid format');
        }
        const ok = await askConfirm({
          title: 'Khôi phục dữ liệu từ file .json?',
          message: 'Dữ liệu hiện tại trên trình duyệt sẽ bị ghi đè hoàn toàn bởi file sao lưu này.',
          confirmText: 'Khôi phục',
          danger: true
        });
        if (ok) {
          const {
            journal: importedJournal,
            examExtracts: importedExamExtracts,
            flashcards: importedFlashcards,
            ...importedState
          } = imported;
          const def = defaultState();
          const cats = (Array.isArray(importedState.examCategories) && importedState.examCategories.length)
            ? importedState.examCategories
            : getDefaultExamCategories();
          state = {
            ...def,
            ...importedState,
            settings: {
              ...def.settings,
              ...(importedState.settings || {}),
              reminders: {
                ...def.settings.reminders,
                ...(importedState.settings?.reminders || {})
              },
              tenschoolConfig: normalizeTenschoolSettings(importedState.settings?.tenschoolConfig),
              autoAiExtractOnExamSave: importedState.settings?.autoAiExtractOnExamSave !== false,
              migrated12A2: true
            },
            schoolSchedule: importedState.schoolSchedule || getDefault12A2Schedule(),
            schoolDayTasks: importedState.schoolDayTasks || {},
            examCategories: cats,
            errorReasons: normalizeErrorReasonsList(importedState.errorReasons),
            resources: Array.isArray(importedState.resources) ? importedState.resources : state.resources
          };
          delete state.journal;
          delete state.examExtracts;
          delete state.flashcards;
          state.exams.forEach(ex => {
            if (!ex.categoryId) ex.categoryId = getDefaultCategoryIdForSubject(ex.subject, cats);
          });
          if (
            importedJournal &&
            typeof importedJournal === 'object' &&
            window.StudyOSJournal &&
            typeof window.StudyOSJournal.importData === 'function'
          ) {
            window.StudyOSJournal.importData(importedJournal, { bumpTimestamps: true });
          }
          if (
            importedExamExtracts &&
            typeof importedExamExtracts === 'object' &&
            window.StudyOSExamPapers &&
            typeof window.StudyOSExamPapers.importExtractsData === 'function'
          ) {
            window.StudyOSExamPapers.importExtractsData(importedExamExtracts, { bumpTimestamps: true });
          }
          if (
            importedFlashcards &&
            typeof importedFlashcards === 'object' &&
            window.StudyOSFlashcards &&
            typeof window.StudyOSFlashcards.importData === 'function'
          ) {
            window.StudyOSFlashcards.importData(importedFlashcards, { bumpTimestamps: true });
          }
          saveState();
          refreshCategorySelects();
          renderCountdowns();
          renderCalendar();
          renderExamsTable();
          renderMistakes();
          renderAnalytics();
          window.dispatchEvent(new CustomEvent('studyos:synced'));
          window.dispatchEvent(new CustomEvent('studyos:error-reasons-changed', { detail: { action: 'import' } }));
          showToast('Khôi phục dữ liệu thành công!');
        }
      } catch {
        showToast('File sao lưu không hợp lệ!');
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  });

  window.addEventListener('studyos:journal-changed', () => {
    if (document.getElementById('view-calendar')?.classList.contains('active')) {
      renderCalendar({ preservePeek: true });
    }
  });

  document.getElementById('btn-load-demo').addEventListener('click', loadDemoData);
}

// ================= INIT =================
function init() {
  injectDynamicControls();
  hardenVietnameseTextInputs(document);
  StudyOSModalStack.init();
  initTimeCombos();
  initSchoolSubjectPicker();
  initCalendarDragToCreate();
  initCalendarMoveResize();
  renderTimeLabels();
  renderCountdowns();
  renderCalendar();
  renderExamsTable();
  bindEvents();

  initCalendarLiveNow();
}

document.addEventListener('DOMContentLoaded', init);