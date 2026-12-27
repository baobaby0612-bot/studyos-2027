/* ============================================================================
   StudyOS 2027 — Smart Flashcard Core Store, SM-2 Engine & AI JSON Parser
   Exposes: window.StudyOSFlashcards (and module.exports for Node tests)
   Lưu độc lập tại localStorage key `studyos_flashcards_v1` — tách khỏi `state`.
   ============================================================================ */
(function (root) {
  'use strict';

  const STORAGE_KEY = 'studyos_flashcards_v1';
  const EVENT_NAME = 'studyos:flashcards-changed';
  const MAX_CHUNK_BYTES = 700 * 1024;
  const DECK_TYPES = ['theory', 'mistake'];
  const SOURCE_TYPES = ['manual', 'ai_image', 'ai_video', 'ai_mistake', 'exam_extract'];
  const VALID_DECK_SET = new Set(DECK_TYPES);
  const VALID_SOURCE_SET = new Set(SOURCE_TYPES);
  const ORPHAN_NODE_ID = '__orphan__';
  const MIN_EASE_FACTOR = 1.3;
  const DEFAULT_EASE_FACTOR = 2.5;
  const MASTERED_INTERVAL_DAYS = 21;

  const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

  function defaultSettings() {
    return {
      dailyNewLimit: 20,
      showHintByDefault: false,
      cramShuffle: true,
      lastSubjectKey: 'toan',
      lastNodeId: '',
      hiddenNodeIds: []
    };
  }

  function defaultState() {
    return {
      version: 1,
      updatedAt: 0,
      settingsUpdatedAt: 0,
      settings: defaultSettings(),
      tombstones: {},
      dailyReviews: {},
      cards: {}
    };
  }

  let data = null;
  let memStore = null;

  // ================= STORAGE & UTILS =================
  function getStorage() {
    try {
      if (root && root.localStorage) return root.localStorage;
    } catch {}
    if (!memStore) {
      const m = Object.create(null);
      memStore = {
        getItem: (k) => (Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null),
        setItem: (k, v) => { m[k] = String(v); },
        removeItem: (k) => { delete m[k]; }
      };
    }
    return memStore;
  }

  function clone(val) {
    return JSON.parse(JSON.stringify(val));
  }

  function num(v, fb = 0) {
    const n = Number(v);
    return Number.isFinite(n) ? n : fb;
  }

  function round2(v) {
    return Math.round(num(v) * 100) / 100;
  }

  function pad(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  function generateCardId() {
    return 'fc_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function getTodayISO(override) {
    if (override && ISO_DATE_RE.test(String(override).trim())) {
      return String(override).trim();
    }
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function parseDateISO(str) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(str || '').trim());
    if (!m) return null;
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const da = Number(m[3]);
    const dt = new Date(Date.UTC(y, mo - 1, da));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== da) {
      return null;
    }
    return dt;
  }

  function formatUTCDateISO(dt) {
    return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
  }

  function addDaysISO(isoDate, days) {
    const dt = parseDateISO(isoDate) || parseDateISO(getTodayISO());
    dt.setUTCDate(dt.getUTCDate() + Math.round(num(days, 0)));
    return formatUTCDateISO(dt);
  }

  function utf8ByteLength(str) {
    const s = String(str || '');
    try {
      if (typeof TextEncoder !== 'undefined') {
        return new TextEncoder().encode(s).length;
      }
    } catch {}
    try {
      if (typeof Buffer !== 'undefined' && typeof Buffer.byteLength === 'function') {
        return Buffer.byteLength(s, 'utf8');
      }
    } catch {}
    let bytes = 0;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      if (c < 0x80) bytes += 1;
      else if (c < 0x800) bytes += 2;
      else if (c >= 0xd800 && c <= 0xdbff) { bytes += 4; i += 1; }
      else bytes += 3;
    }
    return bytes;
  }

  function clampStr(v, maxLen) {
    if (v == null) return '';
    const s = String(v);
    return maxLen && s.length > maxLen ? s.slice(0, maxLen) : s;
  }

  function emitChange(reason = 'local') {
    const isRemote = reason === 'remote';
    try {
      if (root && typeof root.dispatchEvent === 'function' && typeof root.CustomEvent === 'function') {
        root.dispatchEvent(new root.CustomEvent(EVENT_NAME, {
          detail: { reason, kind: isRemote ? 'remote' : 'local' }
        }));
      }
    } catch {}
  }

  // ================= NORMALIZATION =================
  function normalizeHiddenNodeIds(raw) {
    if (!Array.isArray(raw)) return [];
    const seen = new Set();
    const out = [];
    for (let i = 0; i < raw.length; i++) {
      const id = typeof raw[i] === 'string' ? raw[i].trim() : '';
      if (!id || id === ORPHAN_NODE_ID || seen.has(id)) continue;
      seen.add(id);
      out.push(id);
      if (out.length >= 2000) break;
    }
    return out;
  }

  function normalizeSettings(raw) {
    const def = defaultSettings();
    if (!raw || typeof raw !== 'object') return def;
    const dailyLimit = Math.round(num(raw.dailyNewLimit, def.dailyNewLimit));
    return {
      dailyNewLimit: Math.max(1, Math.min(500, dailyLimit)),
      showHintByDefault: Boolean(raw.showHintByDefault),
      cramShuffle: raw.cramShuffle !== false,
      lastSubjectKey: typeof raw.lastSubjectKey === 'string' && raw.lastSubjectKey.trim()
        ? raw.lastSubjectKey.trim()
        : def.lastSubjectKey,
      lastNodeId: typeof raw.lastNodeId === 'string' ? raw.lastNodeId.trim() : '',
      hiddenNodeIds: normalizeHiddenNodeIds(raw.hiddenNodeIds)
    };
  }

  function normalizeDailyReviewEntry(raw) {
    if (!raw || typeof raw !== 'object') {
      return { reviewed: 0, again: 0, hard: 0, good: 0, easy: 0 };
    }
    const again = Math.max(0, Math.round(num(raw.again, 0)));
    const hard = Math.max(0, Math.round(num(raw.hard, 0)));
    const good = Math.max(0, Math.round(num(raw.good, 0)));
    const easy = Math.max(0, Math.round(num(raw.easy, 0)));
    const minTotal = again + hard + good + easy;
    const reviewed = Math.max(minTotal, Math.round(num(raw.reviewed, 0)));
    return { reviewed, again, hard, good, easy };
  }

  function normalizeSrs(raw) {
    const r = (raw && typeof raw === 'object') ? raw : {};
    const ef = round2(Math.max(MIN_EASE_FACTOR, num(r.easeFactor, DEFAULT_EASE_FACTOR)));
    const interval = Math.max(0, Math.round(num(r.interval, 0)));
    const repetitions = Math.max(0, Math.round(num(r.repetitions, 0)));
    const lapses = Math.max(0, Math.round(num(r.lapses, 0)));
    const dueRaw = typeof r.dueDate === 'string' ? r.dueDate.trim() : '';
    const dueDate = ISO_DATE_RE.test(dueRaw) && parseDateISO(dueRaw) ? dueRaw : '';
    const lastReviewedAt = Math.max(0, num(r.lastReviewedAt, 0));
    return {
      interval,
      easeFactor: ef,
      repetitions,
      lapses,
      dueDate,
      lastReviewedAt
    };
  }

  function normalizeTags(rawTags) {
    let arr = [];
    if (Array.isArray(rawTags)) {
      arr = rawTags;
    } else if (typeof rawTags === 'string' && rawTags.trim()) {
      arr = rawTags.split(/[,;\n]+/);
    }
    const seen = new Set();
    const out = [];
    arr.forEach((t) => {
      const clean = clampStr(String(t == null ? '' : t).trim(), 48);
      if (!clean) return;
      const key = clean.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      out.push(clean);
    });
    return out.slice(0, 12);
  }

  function normalizeDeckType(val) {
    const raw = String(val || '').trim().toLowerCase();
    if (VALID_DECK_SET.has(raw)) return raw;
    const ascii = normalizeForMatch(raw);
    if (/(mistake|error|loi|sai|bay|trap)/.test(ascii)) return 'mistake';
    return 'theory';
  }

  function normalizeSourceType(val) {
    const raw = String(val || '').trim().toLowerCase();
    return VALID_SOURCE_SET.has(raw) ? raw : 'manual';
  }

  function normalizeImageDataUrl(val) {
    if (typeof val !== 'string') return '';
    const s = val.trim();
    if (!s) return '';
    if (s.startsWith('data:image/')) return s;
    return '';
  }

  function normalizeCard(raw, fallbackId) {
    if (!raw || typeof raw !== 'object') return null;
    const now = Date.now();
    const id = (typeof raw.id === 'string' && raw.id.trim())
      ? raw.id.trim()
      : (typeof fallbackId === 'string' && fallbackId.trim() ? fallbackId.trim() : generateCardId());
    const subjectKey = (typeof raw.subjectKey === 'string' && raw.subjectKey.trim())
      ? raw.subjectKey.trim()
      : 'toan';
    const nodeId = typeof raw.nodeId === 'string' ? raw.nodeId.trim() : '';
    const nodePathHint = clampStr(typeof raw.nodePathHint === 'string' ? raw.nodePathHint.trim() : '', 300);
    const front = clampStr(raw.front != null ? String(raw.front) : '', 6000);
    const back = clampStr(raw.back != null ? String(raw.back) : '', 10000);
    const hint = clampStr(raw.hint != null ? String(raw.hint) : '', 1000);
    const frontImage = normalizeImageDataUrl(raw.frontImage);
    const backImage = normalizeImageDataUrl(raw.backImage);
    const createdAt = Math.max(0, num(raw.createdAt, now)) || now;
    const updatedAt = Math.max(0, num(raw.updatedAt, createdAt)) || createdAt;
    return {
      id,
      subjectKey,
      nodeId,
      nodePathHint,
      deckType: normalizeDeckType(raw.deckType),
      front,
      back,
      hint,
      frontImage,
      backImage,
      tags: normalizeTags(raw.tags),
      sourceType: normalizeSourceType(raw.sourceType),
      sourceRef: clampStr(typeof raw.sourceRef === 'string' ? raw.sourceRef.trim() : '', 240),
      srs: normalizeSrs(raw.srs),
      createdAt,
      updatedAt
    };
  }

  // ================= STATE LOAD / SAVE =================
  function loadState() {
    const base = defaultState();
    try {
      const raw = getStorage().getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          base.version = 1;
          base.updatedAt = Math.max(0, num(parsed.updatedAt, 0));
          base.settingsUpdatedAt = Math.max(0, num(parsed.settingsUpdatedAt, 0));
          base.settings = normalizeSettings(parsed.settings);
          if (parsed.tombstones && typeof parsed.tombstones === 'object') {
            Object.keys(parsed.tombstones).forEach((k) => {
              const ts = num(parsed.tombstones[k], 0);
              if (k && ts > 0) base.tombstones[k] = ts;
            });
          }
          if (parsed.dailyReviews && typeof parsed.dailyReviews === 'object') {
            Object.keys(parsed.dailyReviews).forEach((d) => {
              if (ISO_DATE_RE.test(d)) {
                base.dailyReviews[d] = normalizeDailyReviewEntry(parsed.dailyReviews[d]);
              }
            });
          }
          if (parsed.cards && typeof parsed.cards === 'object') {
            const list = Array.isArray(parsed.cards)
              ? parsed.cards
              : Object.keys(parsed.cards).map((k) => ({ ...parsed.cards[k], id: parsed.cards[k]?.id || k }));
            list.forEach((rawCard) => {
              const card = normalizeCard(rawCard);
              if (card) base.cards[card.id] = card;
            });
          }
        }
      }
    } catch {}
    data = base;
    return data;
  }

  function ensureState() {
    if (!data) loadState();
    return data;
  }

  function persist(reason = 'local') {
    const st = ensureState();
    try {
      getStorage().setItem(STORAGE_KEY, JSON.stringify(st));
    } catch {}
    emitChange(reason);
  }

  function reloadFromStorage() {
    return loadState();
  }

  // ================= SETTINGS =================
  function getSettings() {
    return clone(ensureState().settings);
  }

  function updateSettings(patch) {
    if (!patch || typeof patch !== 'object') return getSettings();
    const st = ensureState();
    const now = Date.now();
    st.settings = normalizeSettings({ ...st.settings, ...patch });
    st.settingsUpdatedAt = now;
    st.updatedAt = Math.max(st.updatedAt, now);
    persist('settings');
    return clone(st.settings);
  }

  function getHiddenNodeIds() {
    return clone(ensureState().settings.hiddenNodeIds || []);
  }

  function isNodeHidden(nodeId) {
    const id = typeof nodeId === 'string' ? nodeId.trim() : '';
    if (!id) return false;
    const list = ensureState().settings.hiddenNodeIds;
    return Array.isArray(list) && list.includes(id);
  }

  function hideNodes(nodeIds) {
    const incoming = normalizeHiddenNodeIds(Array.isArray(nodeIds) ? nodeIds : [nodeIds]);
    if (!incoming.length) return getHiddenNodeIds();
    const st = ensureState();
    const cur = normalizeHiddenNodeIds(st.settings.hiddenNodeIds);
    const merged = normalizeHiddenNodeIds(cur.concat(incoming));
    if (merged.length === cur.length) return clone(cur);
    const now = Date.now();
    st.settings.hiddenNodeIds = merged;
    st.settingsUpdatedAt = now;
    st.updatedAt = Math.max(st.updatedAt, now);
    persist('settings');
    return clone(merged);
  }

  function unhideNodes(nodeIds) {
    const targetArr = normalizeHiddenNodeIds(Array.isArray(nodeIds) ? nodeIds : [nodeIds]);
    if (!targetArr.length) return getHiddenNodeIds();
    const targetSet = new Set(targetArr);
    const st = ensureState();
    const cur = normalizeHiddenNodeIds(st.settings.hiddenNodeIds);
    const next = cur.filter((id) => !targetSet.has(id));
    if (next.length === cur.length) return clone(cur);
    const now = Date.now();
    st.settings.hiddenNodeIds = next;
    st.settingsUpdatedAt = now;
    st.updatedAt = Math.max(st.updatedAt, now);
    persist('settings');
    return clone(next);
  }

  function clearHiddenNodes() {
    const st = ensureState();
    const cur = normalizeHiddenNodeIds(st.settings.hiddenNodeIds);
    if (!cur.length) return [];
    const now = Date.now();
    st.settings.hiddenNodeIds = [];
    st.settingsUpdatedAt = now;
    st.updatedAt = Math.max(st.updatedAt, now);
    persist('settings');
    return [];
  }

  // ================= CRUD & TOMBSTONES =================
  function getCard(id) {
    if (!id) return null;
    const card = ensureState().cards[String(id)];
    return card ? clone(card) : null;
  }

  function findBySourceRef(sourceRef) {
    const key = typeof sourceRef === 'string' ? sourceRef.trim() : '';
    if (!key) return null;
    const cards = ensureState().cards;
    const ids = Object.keys(cards);
    for (let i = 0; i < ids.length; i++) {
      if (cards[ids[i]].sourceRef === key) return clone(cards[ids[i]]);
    }
    return null;
  }

  function addCard(input) {
    if (!input || typeof input !== 'object') return null;
    const st = ensureState();
    const now = Date.now();
    const card = normalizeCard({
      ...input,
      id: (typeof input.id === 'string' && input.id.trim()) ? input.id.trim() : generateCardId(),
      createdAt: num(input.createdAt, now) || now,
      updatedAt: num(input.updatedAt, now) || now
    });
    if (!card) return null;
    st.cards[card.id] = card;
    if (st.tombstones[card.id]) delete st.tombstones[card.id];
    st.updatedAt = Math.max(st.updatedAt, card.updatedAt);
    persist('add');
    return clone(card);
  }

  function addCardsBatch(inputs) {
    if (!Array.isArray(inputs) || !inputs.length) return [];
    const st = ensureState();
    const now = Date.now();
    const created = [];
    inputs.forEach((input, idx) => {
      if (!input || typeof input !== 'object') return;
      const ts = now + idx;
      const card = normalizeCard({
        ...input,
        id: (typeof input.id === 'string' && input.id.trim()) ? input.id.trim() : generateCardId() + '_' + idx,
        createdAt: num(input.createdAt, ts) || ts,
        updatedAt: num(input.updatedAt, ts) || ts
      });
      if (!card) return;
      st.cards[card.id] = card;
      if (st.tombstones[card.id]) delete st.tombstones[card.id];
      st.updatedAt = Math.max(st.updatedAt, card.updatedAt);
      created.push(card);
    });
    if (created.length) persist('batch_add');
    return created.map(clone);
  }

  function updateCard(id, patch) {
    const key = String(id || '').trim();
    if (!key || !patch || typeof patch !== 'object') return null;
    const st = ensureState();
    const existing = st.cards[key];
    if (!existing) return null;
    const now = Math.max(Date.now(), (num(existing.updatedAt, 0) + 1));
    const merged = {
      ...existing,
      ...patch,
      id: existing.id,
      srs: patch.srs ? normalizeSrs({ ...existing.srs, ...patch.srs }) : existing.srs,
      createdAt: existing.createdAt,
      updatedAt: now
    };
    const card = normalizeCard(merged, existing.id);
    st.cards[key] = card;
    st.updatedAt = Math.max(st.updatedAt, now);
    persist('update');
    return clone(card);
  }

  function deleteCard(id) {
    const key = String(id || '').trim();
    if (!key) return null;
    const st = ensureState();
    const existing = st.cards[key];
    if (!existing) return null;
    const snapshot = clone(existing);
    const now = Math.max(Date.now(), (num(existing.updatedAt, 0) + 1));
    delete st.cards[key];
    st.tombstones[key] = now;
    st.updatedAt = Math.max(st.updatedAt, now);
    persist('delete');
    return snapshot;
  }

  function restoreCardSnapshot(snapshot) {
    if (!snapshot || typeof snapshot !== 'object' || !snapshot.id) return null;
    const st = ensureState();
    const id = String(snapshot.id).trim();
    const tombTs = num(st.tombstones[id], 0);
    const now = Math.max(Date.now(), tombTs + 1, num(snapshot.updatedAt, 0) + 1);
    const card = normalizeCard({ ...snapshot, id, updatedAt: now }, id);
    if (!card) return null;
    st.cards[id] = card;
    delete st.tombstones[id];
    st.updatedAt = Math.max(st.updatedAt, now);
    persist('restore');
    return clone(card);
  }

  function moveCardToNode(cardId, subjectKey, nodeId, nodePathHint) {
    const patch = {
      nodeId: typeof nodeId === 'string' ? nodeId.trim() : ''
    };
    if (typeof subjectKey === 'string' && subjectKey.trim()) {
      patch.subjectKey = subjectKey.trim();
    }
    if (typeof nodePathHint === 'string') {
      patch.nodePathHint = nodePathHint.trim();
    }
    return updateCard(cardId, patch);
  }

  // ================= SM-2 ENGINE & STREAK =================
  function formatIntervalLabel(days) {
    const d = Math.round(num(days, 0));
    if (d <= 0) return 'Ngay';
    if (d < 30) return `${d}n`;
    if (d < 365) {
      const m = Math.round((d / 30) * 10) / 10;
      return `${m % 1 === 0 ? Math.round(m) : m}th`;
    }
    const y = Math.round((d / 365) * 10) / 10;
    return `${y % 1 === 0 ? Math.round(y) : y}năm`;
  }

  function computeNextSrs(srsInput, quality, todayISO) {
    const today = getTodayISO(todayISO);
    const prev = normalizeSrs(srsInput);
    const q = Math.max(1, Math.min(4, Math.round(num(quality, 3))));

    let interval = prev.interval;
    let easeFactor = prev.easeFactor;
    let repetitions = prev.repetitions;
    let lapses = prev.lapses;
    let dueDate = today;

    if (q === 1) {
      // Quên (Again)
      repetitions = 0;
      interval = 0;
      lapses = prev.lapses + 1;
      easeFactor = round2(Math.max(MIN_EASE_FACTOR, prev.easeFactor - 0.2));
      dueDate = today;
    } else if (q === 2) {
      // Khó (Hard)
      interval = (prev.repetitions === 0 || prev.interval <= 0)
        ? 1
        : Math.max(1, Math.round(prev.interval * 1.2));
      easeFactor = round2(Math.max(MIN_EASE_FACTOR, prev.easeFactor - 0.15));
      repetitions = prev.repetitions + 1;
      dueDate = addDaysISO(today, interval);
    } else if (q === 3) {
      // Ổn (Good)
      if (prev.repetitions === 0) interval = 1;
      else if (prev.repetitions === 1) interval = 6;
      else interval = Math.max(1, Math.round(Math.max(1, prev.interval) * prev.easeFactor));
      easeFactor = round2(Math.max(MIN_EASE_FACTOR, prev.easeFactor));
      repetitions = prev.repetitions + 1;
      dueDate = addDaysISO(today, interval);
    } else {
      // Dễ (Easy)
      if (prev.repetitions === 0) interval = 4;
      else if (prev.repetitions === 1) interval = 10;
      else interval = Math.max(1, Math.round(Math.max(1, prev.interval) * prev.easeFactor * 1.3));
      easeFactor = round2(Math.max(MIN_EASE_FACTOR, prev.easeFactor + 0.15));
      repetitions = prev.repetitions + 1;
      dueDate = addDaysISO(today, interval);
    }

    return {
      interval,
      easeFactor,
      repetitions,
      lapses,
      dueDate,
      label: formatIntervalLabel(interval)
    };
  }

  function isCardDue(card, todayISO) {
    if (!card || typeof card !== 'object') return false;
    const today = getTodayISO(todayISO);
    const srs = normalizeSrs(card.srs);
    if (!srs.dueDate) return true;
    return srs.dueDate <= today;
  }

  function isCardNew(card) {
    if (!card || typeof card !== 'object') return false;
    const srs = normalizeSrs(card.srs);
    return srs.repetitions === 0 && !srs.lastReviewedAt;
  }

  function isCardMastered(card) {
    if (!card || typeof card !== 'object') return false;
    const srs = normalizeSrs(card.srs);
    return srs.interval >= MASTERED_INTERVAL_DAYS;
  }

  function isCardEverForgotten(card) {
    if (!card || typeof card !== 'object') return false;
    return Math.max(0, Math.round(num(card?.srs?.lapses, 0))) > 0;
  }

  function markCardForgotten(cardId) {
    const key = String(cardId || '').trim();
    const st = ensureState();
    const card = st.cards[key];
    if (!card) return null;

    const prev = normalizeSrs(card.srs);
    const now = Math.max(Date.now(), num(card.updatedAt, 0) + 1);
    // Keep SM-2 scheduling fields (interval, easeFactor, repetitions, dueDate, lastReviewedAt) untouched
    card.srs = {
      ...prev,
      lapses: prev.lapses + 1
    };
    card.updatedAt = now;
    st.updatedAt = Math.max(st.updatedAt, now);
    persist('forgot');
    return clone(card);
  }

  function previewIntervals(card, todayISO) {
    const srs = card && card.srs ? card.srs : card;
    const today = getTodayISO(todayISO);
    return {
      1: computeNextSrs(srs, 1, today),
      2: computeNextSrs(srs, 2, today),
      3: computeNextSrs(srs, 3, today),
      4: computeNextSrs(srs, 4, today)
    };
  }

  function reviewCard(cardId, quality, opts = {}) {
    const key = String(cardId || '').trim();
    const st = ensureState();
    const card = st.cards[key];
    if (!card) return null;

    const q = Math.max(1, Math.min(4, Math.round(num(quality, 3))));
    const today = getTodayISO(opts.todayISO);
    const now = Math.max(Date.now(), num(card.updatedAt, 0) + 1);
    const next = computeNextSrs(card.srs, q, today);

    card.srs = {
      interval: next.interval,
      easeFactor: next.easeFactor,
      repetitions: next.repetitions,
      lapses: next.lapses,
      dueDate: next.dueDate,
      lastReviewedAt: now
    };
    card.updatedAt = now;

    if (!st.dailyReviews[today]) {
      st.dailyReviews[today] = normalizeDailyReviewEntry();
    }
    const day = st.dailyReviews[today];
    day.reviewed += 1;
    if (q === 1) day.again += 1;
    else if (q === 2) day.hard += 1;
    else if (q === 3) day.good += 1;
    else day.easy += 1;

    st.updatedAt = Math.max(st.updatedAt, now);
    persist('review');

    return {
      card: clone(card),
      srs: clone(card.srs),
      quality: q,
      label: next.label,
      dailyReview: clone(day),
      streak: getStreak(today)
    };
  }

  function getDailyReviews(isoDate) {
    const st = ensureState();
    if (isoDate) {
      return clone(normalizeDailyReviewEntry(st.dailyReviews[getTodayISO(isoDate)]));
    }
    return clone(st.dailyReviews);
  }

  function getStreak(todayISO) {
    const today = getTodayISO(todayISO);
    const dr = ensureState().dailyReviews;
    const activeDates = Object.keys(dr)
      .filter((d) => ISO_DATE_RE.test(d) && num(dr[d]?.reviewed, 0) > 0)
      .sort();

    let totalReviewed = 0;
    Object.keys(dr).forEach((d) => {
      totalReviewed += Math.max(0, Math.round(num(dr[d]?.reviewed, 0)));
    });

    const activeSet = new Set(activeDates);
    const todayReviewed = Math.max(0, Math.round(num(dr[today]?.reviewed, 0)));

    // Current streak: start from today if reviewed today, else from yesterday
    let current = 0;
    let cursor = todayReviewed > 0 ? today : addDaysISO(today, -1);
    while (activeSet.has(cursor)) {
      current += 1;
      cursor = addDaysISO(cursor, -1);
    }

    // Longest streak across all active dates
    let longest = 0;
    let run = 0;
    let prevDate = '';
    activeDates.forEach((d) => {
      if (prevDate && addDaysISO(prevDate, 1) === d) {
        run += 1;
      } else {
        run = 1;
      }
      if (run > longest) longest = run;
      prevDate = d;
    });

    return {
      current,
      longest,
      totalReviewed,
      todayReviewed,
      activeDays: activeDates.length
    };
  }

  // ================= MASTERY 4-LEVEL TREE & ROLLUP =================
  function resolveMasteryTree(masteryTree) {
    if (masteryTree !== undefined && masteryTree !== null) return masteryTree;
    try {
      if (root && root.state && Array.isArray(root.state.mastery)) return root.state.mastery;
      if (root && root.StudyOSMastery && typeof root.StudyOSMastery.ensureState === 'function') {
        return root.StudyOSMastery.ensureState();
      }
    } catch {}
    return [];
  }

  function getSubjectTopics(subjectKey, masteryTree) {
    const tree = resolveMasteryTree(masteryTree);
    if (!tree) return [];
    if (Array.isArray(tree)) {
      const sub = tree.find((s) => s && s.id === subjectKey);
      return Array.isArray(sub?.topics) ? sub.topics : [];
    }
    if (typeof tree === 'object') {
      const entry = tree[subjectKey];
      if (Array.isArray(entry)) return entry;
      if (entry && Array.isArray(entry.topics)) return entry.topics;
    }
    return [];
  }

  function buildSubjectTreeIndex(subjectKey, masteryTree) {
    const topics = getSubjectTopics(subjectKey, masteryTree);
    const allIds = new Set();
    const nodeById = new Map();
    const descendantsById = new Map();
    const pathById = new Map();

    function walk(nodes, ancestorIds, ancestorNames) {
      if (!Array.isArray(nodes)) return;
      nodes.forEach((node) => {
        if (!node || typeof node !== 'object' || !node.id) return;
        const id = String(node.id);
        const name = String(node.name || '').trim();
        allIds.add(id);
        nodeById.set(id, node);
        const selfSet = new Set([id]);
        descendantsById.set(id, selfSet);
        ancestorIds.forEach((aid) => {
          const s = descendantsById.get(aid);
          if (s) s.add(id);
        });
        const nextNames = name ? [...ancestorNames, name] : [...ancestorNames];
        pathById.set(id, nextNames.join(' > '));
        if (Array.isArray(node.subtopics) && node.subtopics.length) {
          walk(node.subtopics, [...ancestorIds, id], nextNames);
        }
      });
    }

    walk(topics, [], []);
    return { allIds, nodeById, descendantsById, pathById };
  }

  function getOrphanCards(subjectKey, masteryTree) {
    const st = ensureState();
    const tree = resolveMasteryTree(masteryTree);
    const indexCache = new Map();
    const getIndex = (sk) => {
      if (!indexCache.has(sk)) indexCache.set(sk, buildSubjectTreeIndex(sk, tree));
      return indexCache.get(sk);
    };
    const filterSubject = subjectKey && subjectKey !== 'all' ? String(subjectKey) : '';
    const out = [];
    Object.keys(st.cards).forEach((id) => {
      const card = st.cards[id];
      if (filterSubject && card.subjectKey !== filterSubject) return;
      const idx = getIndex(card.subjectKey);
      if (!card.nodeId || !idx.allIds.has(card.nodeId)) {
        out.push(clone(card));
      }
    });
    return out;
  }

  function listCards(filters = {}) {
    const st = ensureState();
    const f = filters && typeof filters === 'object' ? filters : {};
    const subjectKey = f.subjectKey && f.subjectKey !== 'all' ? String(f.subjectKey) : '';
    const nodeId = typeof f.nodeId === 'string' ? f.nodeId.trim() : '';
    const includeDescendants = f.includeDescendants !== false;
    const deckType = f.deckType && f.deckType !== 'all' ? normalizeDeckType(f.deckType) : '';
    const today = getTodayISO(f.todayISO);
    const orphansOnly = Boolean(f.orphansOnly || nodeId === ORPHAN_NODE_ID);
    const searchNorm = typeof f.search === 'string' ? normalizeForMatch(f.search) : '';
    const filterSourceRef = typeof f.sourceRef === 'string' ? f.sourceRef.trim() : '';
    const filterTags = Array.isArray(f.tags)
      ? f.tags.map((t) => normalizeForMatch(t)).filter(Boolean)
      : [];

    const tree = (nodeId || orphansOnly) ? resolveMasteryTree(f.masteryTree) : null;
    const indexCache = new Map();
    const getIndex = (sk) => {
      if (!indexCache.has(sk)) indexCache.set(sk, buildSubjectTreeIndex(sk, tree));
      return indexCache.get(sk);
    };

    let allowedNodeIds = null;
    if (!orphansOnly && nodeId && subjectKey) {
      if (includeDescendants) {
        const idx = getIndex(subjectKey);
        allowedNodeIds = idx.descendantsById.get(nodeId) || new Set([nodeId]);
      } else {
        allowedNodeIds = new Set([nodeId]);
      }
    }

    const out = [];
    Object.keys(st.cards).forEach((id) => {
      const card = st.cards[id];
      if (subjectKey && card.subjectKey !== subjectKey) return;
      if (orphansOnly) {
        const idx = getIndex(card.subjectKey);
        if (card.nodeId && idx.allIds.has(card.nodeId)) return;
      } else if (allowedNodeIds) {
        if (!allowedNodeIds.has(card.nodeId)) return;
      } else if (nodeId && !subjectKey) {
        if (includeDescendants) {
          const idx = getIndex(card.subjectKey);
          const desc = idx.descendantsById.get(nodeId);
          if (desc ? !desc.has(card.nodeId) : card.nodeId !== nodeId) return;
        } else if (card.nodeId !== nodeId) {
          return;
        }
      }
      if (deckType && card.deckType !== deckType) return;
      if (f.dueOnly && !isCardDue(card, today)) return;
      if (f.onlyNew && !isCardNew(card)) return;
      if (filterSourceRef && card.sourceRef !== filterSourceRef) return;
      if (filterTags.length) {
        const cardTagSet = new Set(card.tags.map((t) => normalizeForMatch(t)));
        if (!filterTags.every((t) => cardTagSet.has(t))) return;
      }
      if (searchNorm) {
        const hay = normalizeForMatch([card.front, card.back, card.hint, card.nodePathHint, ...card.tags].join(' '));
        if (!hay.includes(searchNorm)) return;
      }
      out.push(clone(card));
    });

    out.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    return out;
  }

  function getBranchStats(subjectKey, nodeId, opts = {}) {
    const o = opts && typeof opts === 'object' ? opts : {};
    const includeDescendants = o.includeDescendants !== false;
    const activeDeck = o.deckType && o.deckType !== 'all' ? normalizeDeckType(o.deckType) : 'all';
    const today = getTodayISO(o.todayISO);

    const branchCards = listCards({
      subjectKey,
      nodeId,
      includeDescendants,
      deckType: 'all',
      orphansOnly: o.orphansOnly || nodeId === ORPHAN_NODE_ID,
      masteryTree: o.masteryTree,
      todayISO: today
    });

    let theoryCount = 0;
    let mistakeCount = 0;
    let total = 0;
    let dueCount = 0;
    let newCount = 0;
    let masteredCount = 0;

    branchCards.forEach((card) => {
      if (card.deckType === 'mistake') mistakeCount += 1;
      else theoryCount += 1;

      if (activeDeck !== 'all' && card.deckType !== activeDeck) return;
      total += 1;
      if (isCardDue(card, today)) dueCount += 1;
      if (isCardNew(card)) newCount += 1;
      if (isCardMastered(card)) masteredCount += 1;
    });

    return { total, theoryCount, mistakeCount, dueCount, newCount, masteredCount };
  }

  function getTotalDueCount(todayISO) {
    const today = getTodayISO(todayISO);
    const cards = ensureState().cards;
    let count = 0;
    Object.keys(cards).forEach((id) => {
      if (isCardDue(cards[id], today)) count += 1;
    });
    return count;
  }

  function getDueQueue(opts = {}) {
    const o = opts && typeof opts === 'object' ? opts : {};
    const today = getTodayISO(o.todayISO);
    const due = listCards({
      subjectKey: o.subjectKey,
      nodeId: o.nodeId,
      includeDescendants: o.includeDescendants !== false,
      deckType: o.deckType || 'all',
      orphansOnly: Boolean(o.orphansOnly || o.nodeId === ORPHAN_NODE_ID),
      masteryTree: o.masteryTree,
      dueOnly: true,
      todayISO: today
    });

    // Overdue/review cards ordered by dueDate asc, then new cards by createdAt asc
    due.sort((a, b) => {
      const aNew = isCardNew(a) ? 1 : 0;
      const bNew = isCardNew(b) ? 1 : 0;
      if (aNew !== bNew) return aNew - bNew;
      if (!aNew && a.srs.dueDate !== b.srs.dueDate) {
        return a.srs.dueDate < b.srs.dueDate ? -1 : 1;
      }
      return (a.createdAt || 0) - (b.createdAt || 0);
    });

    const limit = Math.round(num(o.limit, 0));
    return limit > 0 ? due.slice(0, limit) : due;
  }

  // ================= TEXT NORMALIZATION & DEDUPE =================
  function normalizeForMatch(text) {
    return String(text || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/[*_`#>]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function tokenizeForMatch(text) {
    const norm = normalizeForMatch(text)
      .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!norm) return new Set();
    return new Set(norm.split(' ').filter((w) => w.length > 0));
  }

  function trigramsForMatch(text) {
    const norm = normalizeForMatch(text);
    const set = new Set();
    if (!norm) return set;
    if (norm.length <= 3) {
      set.add(norm);
      return set;
    }
    for (let i = 0; i <= norm.length - 3; i++) {
      set.add(norm.slice(i, i + 3));
    }
    return set;
  }

  function jaccardSimilarity(setA, setB) {
    if (!setA.size || !setB.size) return 0;
    let intersection = 0;
    const small = setA.size <= setB.size ? setA : setB;
    const large = setA.size <= setB.size ? setB : setA;
    small.forEach((item) => {
      if (large.has(item)) intersection += 1;
    });
    const union = setA.size + setB.size - intersection;
    return union > 0 ? intersection / union : 0;
  }

  function computeTextSimilarity(a, b) {
    const na = normalizeForMatch(a);
    const nb = normalizeForMatch(b);
    if (!na || !nb) return 0;
    if (na === nb) return 1;
    const tokSim = jaccardSimilarity(tokenizeForMatch(a), tokenizeForMatch(b));
    const triSim = jaccardSimilarity(trigramsForMatch(a), trigramsForMatch(b));
    return Math.max(tokSim, triSim);
  }

  function detectDuplicates(candidates, existingOrOpts, maybeOpts) {
    const list = Array.isArray(candidates) ? candidates : [];
    let opts = {};
    if (Array.isArray(existingOrOpts)) {
      opts = { ...(maybeOpts || {}), existingCards: existingOrOpts };
    } else if (existingOrOpts && typeof existingOrOpts === 'object') {
      opts = existingOrOpts;
    }

    const threshold = Math.max(0.1, Math.min(1, num(opts.threshold, 0.65)));
    const pool = Array.isArray(opts.existingCards)
      ? opts.existingCards
      : listCards({
          subjectKey: opts.subjectKey,
          nodeId: opts.nodeId,
          includeDescendants: opts.includeDescendants !== false,
          deckType: opts.deckType || 'all',
          masteryTree: opts.masteryTree
        });

    const poolPrep = pool.map((card) => ({
      card,
      frontNorm: normalizeForMatch(card?.front || ''),
      tokens: tokenizeForMatch(card?.front || ''),
      trigrams: trigramsForMatch(card?.front || '')
    })).filter((p) => p.frontNorm);

    return list.map((cand) => {
      const front = String(cand?.front || '');
      const fNorm = normalizeForMatch(front);
      const fTokens = tokenizeForMatch(front);
      const fTrigrams = trigramsForMatch(front);
      let bestScore = 0;
      let bestCard = null;

      if (fNorm) {
        for (let i = 0; i < poolPrep.length; i++) {
          const p = poolPrep[i];
          if (cand?.sourceRef && p.card?.sourceRef && cand.sourceRef === p.card.sourceRef) {
            bestScore = 1;
            bestCard = p.card;
            break;
          }
          const score = fNorm === p.frontNorm
            ? 1
            : Math.max(
                jaccardSimilarity(fTokens, p.tokens),
                jaccardSimilarity(fTrigrams, p.trigrams)
              );
          if (score > bestScore) {
            bestScore = score;
            bestCard = p.card;
          }
        }
      }

      const similarity = Math.round(bestScore * 100) / 100;
      const isDuplicate = Boolean(bestCard && bestScore >= threshold);
      return {
        ...cand,
        isDuplicate,
        duplicateOf: isDuplicate ? (bestCard.id || '') : null,
        similarity,
        matchedFront: isDuplicate ? (bestCard.front || '') : ''
      };
    });
  }

  // ================= AI JSON PARSER & LATEX REPAIR =================
  function repairLatexText(text) {
    if (text == null) return '';
    let s = String(text);
    if (!s) return '';
    // Restore control chars accidentally eaten by JSON.parse
    s = s.replace(/\u000c(rac|orall)/g, '\\f$1');
    s = s.replace(/\u0008(egin|eta|ar|inom|ig|oldsymbol|ot|ullet)/g, '\\b$1');
    s = s.replace(/\r(ight|ho|angle|arrow|ightarrow|ightleftharpoons)/g, '\\r$1');
    s = s.replace(/\t(imes|ext|heta|anh|an|au|frac|riangle|ilde|op|herefore)/g, '\\t$1');
    s = s.replace(/\t(o)(?=[\s$\\(\[{0-9]|$)/g, '\\t$1');
    s = s.replace(/\n(eq|abla|otin|u(?![a-zA-Z\u00C0-\u024F\u1EA0-\u1EF9]))/g, '\\n$1');
    s = s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
    s = s.replace(/\\sen(?![a-zA-Z])/g, '\\sin');
    s = s.replace(/\\arctg(?![a-zA-Z])/g, '\\arctan');
    s = s.replace(/\\cotg(?![a-zA-Z])/g, '\\cot');
    s = s.replace(/\\tg(?![a-zA-Z])/g, '\\tan');
    return s;
  }

  function repairLatexJsonEscapes(rawJson) {
    const s = String(rawJson || '');
    let out = '';
    let inString = false;
    let i = 0;
    const len = s.length;
    let repaired = false;

    while (i < len) {
      const ch = s[i];
      if (!inString) {
        if (ch === '"') inString = true;
        out += ch;
        i += 1;
        continue;
      }

      if (ch === '"') {
        inString = false;
        out += ch;
        i += 1;
        continue;
      }

      if (ch === '\\') {
        const next = s[i + 1];
        if (next === undefined) {
          out += '\\\\';
          repaired = true;
          i += 1;
          continue;
        }
        // Keep already-escaped backslash, quote, slash
        if (next === '\\' || next === '"' || next === '/') {
          out += '\\' + next;
          i += 2;
          continue;
        }
        // Keep valid \uXXXX unicode escapes
        if (next === 'u' && /^[0-9a-fA-F]{4}$/.test(s.slice(i + 2, i + 6))) {
          out += s.slice(i, i + 6);
          i += 6;
          continue;
        }
        // Escape single-backslash LaTeX commands colliding with JSON escapes (\f, \t, \r, \b, \n)
        const fromNext = s.slice(i + 1);
        const isLatexCollide = (
          (next === 'f' && /^(?:frac|forall)/.test(fromNext)) ||
          (next === 't' && /^(?:times|text|theta|tan|tanh|tau|tfrac|triangle|tilde|to(?![a-zA-Z\u00C0-\u024F\u1EA0-\u1EF9])|therefore)/.test(fromNext)) ||
          (next === 'r' && /^(?:right|rho|rangle|rarrow|rightarrow|Rightarrow|rm(?![a-zA-Z]))/.test(fromNext)) ||
          (next === 'b' && /^(?:beta|begin|bar|binom|big|bigg|Big|Bigg|boldsymbol|bot|bullet)/.test(fromNext)) ||
          (next === 'n' && /^(?:neq|nabla|notin|nu(?![a-zA-Z\u00C0-\u024F\u1EA0-\u1EF9]))/.test(fromNext))
        );
        if (isLatexCollide) {
          out += '\\\\' + next;
          repaired = true;
          i += 2;
          continue;
        }
        // Keep standard valid JSON escapes (\b, \f, \n, \r, \t)
        if (next === 'b' || next === 'f' || next === 'n' || next === 'r' || next === 't') {
          out += '\\' + next;
          i += 2;
          continue;
        }
        // Any other single-backslash escape (\sqrt, \dfrac, \alpha, \le, \ge, \int, \sum, \lim, \vec, \mathbb, \left, ...)
        out += '\\\\' + next;
        repaired = true;
        i += 2;
        continue;
      }

      // Convert raw unescaped newline/tab inside string literals
      if (ch === '\n') { out += '\\n'; repaired = true; i += 1; continue; }
      if (ch === '\r') { out += '\\r'; repaired = true; i += 1; continue; }
      if (ch === '\t') { out += '\\t'; repaired = true; i += 1; continue; }

      out += ch;
      i += 1;
    }

    return { text: out, repaired };
  }

  function extractBalancedJson(text) {
    const s = String(text || '');
    const startObj = s.indexOf('{');
    const startArr = s.indexOf('[');
    let start = -1;
    if (startObj !== -1 && startArr !== -1) start = Math.min(startObj, startArr);
    else start = startObj !== -1 ? startObj : startArr;
    if (start === -1) return null;

    const stack = [];
    let inStr = false;
    let esc = false;

    for (let i = start; i < s.length; i++) {
      const ch = s[i];
      if (inStr) {
        if (esc) { esc = false; continue; }
        if (ch === '\\') { esc = true; continue; }
        if (ch === '"') inStr = false;
        continue;
      }
      if (ch === '"') { inStr = true; continue; }
      if (ch === '{' || ch === '[') {
        stack.push(ch === '{' ? '}' : ']');
      } else if (ch === '}' || ch === ']') {
        if (stack.length && stack[stack.length - 1] === ch) {
          stack.pop();
          if (stack.length === 0) return s.slice(start, i + 1);
        }
      }
    }
    return s.slice(start);
  }

  function extractJsonCandidate(rawInput) {
    const raw = String(rawInput || '').trim();
    if (!raw) return null;

    // 1. Prefer markdown fenced JSON block
    const fenceRe = /```(?:json)?\s*([\s\S]*?)```/gi;
    let match;
    while ((match = fenceRe.exec(raw)) !== null) {
      const body = String(match[1] || '').trim();
      if (body && (body.includes('{') || body.includes('['))) {
        return extractBalancedJson(body) || body;
      }
    }

    // 2. Fallback: find outermost balanced {...} or [...]
    return extractBalancedJson(raw);
  }

  function parseAiFlashcardsJson(rawInput) {
    const warnings = [];
    const errors = [];
    let repaired = false;

    const rawStr = String(rawInput || '').trim();
    if (!rawStr) {
      return {
        ok: false,
        cards: [],
        context: null,
        warnings,
        errors: ['Nội dung JSON đang trống. Hãy dán JSON từ AI rồi thử lại.'],
        repaired: false
      };
    }

    const candidate = extractJsonCandidate(rawStr);
    if (!candidate) {
      return {
        ok: false,
        cards: [],
        context: null,
        warnings,
        errors: ['Không tìm thấy khối JSON ({...} hoặc [...]) trong nội dung đã dán.'],
        repaired: false
      };
    }

    let parsed = null;
    try {
      const fixed = repairLatexJsonEscapes(candidate);
      parsed = JSON.parse(fixed.text);
      if (fixed.repaired) repaired = true;
    } catch (err1) {
      try {
        parsed = JSON.parse(candidate);
      } catch (err2) {
        return {
          ok: false,
          cards: [],
          context: null,
          warnings,
          errors: [`JSON không hợp lệ: ${err1?.message || err2?.message || 'lỗi cú pháp'}. Hãy kiểm tra dấu phẩy, ngoặc kép và dấu \\.`],
          repaired: false
        };
      }
    }

    let rawCards = null;
    let context = null;

    if (Array.isArray(parsed)) {
      rawCards = parsed;
    } else if (parsed && typeof parsed === 'object') {
      if (parsed.context && typeof parsed.context === 'object') {
        context = {
          subject: clampStr(parsed.context.subject || '', 120).trim(),
          topic: clampStr(parsed.context.topic || '', 200).trim(),
          lesson: clampStr(parsed.context.lesson || '', 200).trim()
        };
      }
      if (Array.isArray(parsed.cards)) rawCards = parsed.cards;
      else if (Array.isArray(parsed.flashcards)) {
        rawCards = parsed.flashcards;
        warnings.push('Đã tự đọc từ trường "flashcards" thay vì "cards".');
      } else if (Array.isArray(parsed.items)) {
        rawCards = parsed.items;
        warnings.push('Đã tự đọc từ trường "items" thay vì "cards".');
      }
    }

    if (!Array.isArray(rawCards)) {
      return {
        ok: false,
        cards: [],
        context,
        warnings,
        errors: ['Cấu trúc JSON chưa đúng: cần mảng [...] hoặc object chứa mảng "cards": [...].'],
        repaired
      };
    }

    const cards = [];
    rawCards.forEach((item, idx) => {
      if (!item || typeof item !== 'object') {
        warnings.push(`Bỏ qua phần tử #${idx + 1}: không phải object hợp lệ.`);
        return;
      }
      const frontRaw = item.front != null ? item.front : item.question;
      const backRaw = item.back != null ? item.back : item.answer;
      const frontFixed = repairLatexText(String(frontRaw == null ? '' : frontRaw)).trim();
      const backFixed = repairLatexText(String(backRaw == null ? '' : backRaw)).trim();
      const hintFixed = repairLatexText(String(item.hint == null ? '' : item.hint)).trim();
      if (frontRaw != null && frontFixed !== String(frontRaw).trim()) repaired = true;
      if (backRaw != null && backFixed !== String(backRaw).trim()) repaired = true;

      if (!frontFixed || !backFixed) {
        warnings.push(`Bỏ qua thẻ #${idx + 1}: thiếu mặt trước ("front") hoặc mặt sau ("back").`);
        return;
      }

      const rawDeck = String(item.deckType || item.deck || item.type || '').trim();
      const deckType = rawDeck ? normalizeDeckType(rawDeck) : 'theory';
      if (rawDeck && !VALID_DECK_SET.has(rawDeck.toLowerCase())) {
        warnings.push(`Thẻ #${idx + 1}: loại bộ "${rawDeck}" đã chuẩn hóa thành "${deckType}".`);
      }

      cards.push({
        deckType,
        subtopic: clampStr(String(item.subtopic || '').trim(), 160),
        nodeId: clampStr(String(item.nodeId || item.topicId || '').trim(), 120),
        nodePath: clampStr(String(item.nodePath || item.topicPath || '').trim(), 240),
        front: clampStr(frontFixed, 6000),
        back: clampStr(backFixed, 10000),
        hint: clampStr(hintFixed, 1000),
        tags: normalizeTags(item.tags),
        sourceRef: clampStr(String(item.sourceRef || '').trim(), 240)
      });
    });

    if (!cards.length) {
      errors.push('Không có thẻ Flashcard hợp lệ nào trong JSON (mỗi thẻ cần đủ "front" và "back").');
      return { ok: false, cards: [], context, warnings, errors, repaired };
    }

    return { ok: true, cards, context, warnings, errors, repaired };
  }

  // ================= SYNC CHUNKING <= 700 KB & MERGE =================
  function getSyncSnapshot() {
    const st = ensureState();
    const cardsArr = Object.keys(st.cards).map((id) => clone(st.cards[id]));
    return {
      version: 1,
      updatedAt: st.updatedAt || 0,
      settingsUpdatedAt: st.settingsUpdatedAt || 0,
      settings: clone(st.settings),
      tombstones: clone(st.tombstones),
      dailyReviews: clone(st.dailyReviews),
      cards: cardsArr
    };
  }

  function packIntoChunks(snapshot, maxBytes = MAX_CHUNK_BYTES) {
    const safeMax = Math.max(1024, num(maxBytes, MAX_CHUNK_BYTES));
    const snap = snapshot && typeof snapshot === 'object' ? snapshot : getSyncSnapshot();
    const updatedAt = num(snap.updatedAt, Date.now()) || Date.now();
    const settingsUpdatedAt = num(snap.settingsUpdatedAt, 0);
    const settings = normalizeSettings(snap.settings);
    const tombstones = (snap.tombstones && typeof snap.tombstones === 'object') ? clone(snap.tombstones) : {};
    const dailyReviews = (snap.dailyReviews && typeof snap.dailyReviews === 'object') ? clone(snap.dailyReviews) : {};
    const cardList = Array.isArray(snap.cards)
      ? snap.cards
      : (snap.cards && typeof snap.cards === 'object'
          ? Object.keys(snap.cards).map((k) => ({ ...snap.cards[k], id: snap.cards[k]?.id || k }))
          : []);

    const chunks = [];
    let currentCards = [];
    const chunk0BaseOverhead = utf8ByteLength(JSON.stringify({
      version: 1,
      chunkCount: 999,
      chunkIndex: 0,
      updatedAt,
      settingsUpdatedAt,
      settings,
      tombstones,
      dailyReviews,
      cards: [],
      clientId: 'client_placeholder_0123456789'
    })) + 64;
    const extraChunkBaseOverhead = utf8ByteLength(JSON.stringify({
      chunkCount: 999,
      chunkIndex: 999,
      updatedAt,
      cards: [],
      clientId: 'client_placeholder_0123456789'
    })) + 64;

    let currentSize = chunk0BaseOverhead;

    cardList.forEach((rawCard) => {
      const card = normalizeCard(rawCard);
      if (!card) return;
      const entryBytes = utf8ByteLength(JSON.stringify(card)) + 2;
      if (currentSize + entryBytes > safeMax && (currentCards.length > 0 || chunks.length === 0)) {
        // Flush current chunk (chunk 0 may intentionally hold 0 cards if metadata is large)
        chunks.push(currentCards);
        currentCards = [];
        currentSize = extraChunkBaseOverhead;
      }
      currentCards.push(card);
      currentSize += entryBytes;
    });

    chunks.push(currentCards);
    const total = chunks.length;

    return chunks.map((cards, idx) => {
      if (idx === 0) {
        return {
          version: 1,
          chunkCount: total,
          chunkIndex: 0,
          updatedAt,
          settingsUpdatedAt,
          settings,
          tombstones,
          dailyReviews,
          cards
        };
      }
      return {
        chunkCount: total,
        chunkIndex: idx,
        updatedAt,
        cards
      };
    });
  }

  function unpackChunks(mainDoc, extraDocs = []) {
    const merged = {
      version: 1,
      updatedAt: 0,
      settingsUpdatedAt: 0,
      settings: null,
      tombstones: {},
      dailyReviews: {},
      cards: []
    };
    if (!mainDoc || typeof mainDoc !== 'object') return merged;

    merged.updatedAt = Math.max(0, num(mainDoc.updatedAt, 0));
    merged.settingsUpdatedAt = Math.max(0, num(mainDoc.settingsUpdatedAt, 0));
    if (mainDoc.settings && typeof mainDoc.settings === 'object') {
      merged.settings = normalizeSettings(mainDoc.settings);
    }
    if (mainDoc.tombstones && typeof mainDoc.tombstones === 'object') {
      Object.keys(mainDoc.tombstones).forEach((id) => {
        const ts = num(mainDoc.tombstones[id], 0);
        if (id && ts > 0) merged.tombstones[id] = ts;
      });
    }
    if (mainDoc.dailyReviews && typeof mainDoc.dailyReviews === 'object') {
      Object.keys(mainDoc.dailyReviews).forEach((d) => {
        if (ISO_DATE_RE.test(d)) {
          merged.dailyReviews[d] = normalizeDailyReviewEntry(mainDoc.dailyReviews[d]);
        }
      });
    }

    const allDocs = [mainDoc, ...(Array.isArray(extraDocs) ? extraDocs : [])];
    allDocs.forEach((doc) => {
      if (!doc || typeof doc !== 'object') return;
      const rawCards = Array.isArray(doc.cards)
        ? doc.cards
        : (doc.cards && typeof doc.cards === 'object'
            ? Object.keys(doc.cards).map((k) => ({ ...doc.cards[k], id: doc.cards[k]?.id || k }))
            : []);
      rawCards.forEach((rawCard) => {
        const card = normalizeCard(rawCard);
        if (card) merged.cards.push(card);
      });
    });

    return merged;
  }

  function mergeRemote(remoteData) {
    if (!remoteData || typeof remoteData !== 'object') return false;
    const st = ensureState();
    let changed = false;

    // 1. Merge tombstones (keep newest deletion timestamp)
    const remoteTombs = (remoteData.tombstones && typeof remoteData.tombstones === 'object')
      ? remoteData.tombstones
      : {};
    Object.keys(remoteTombs).forEach((id) => {
      const rTs = num(remoteTombs[id], 0);
      if (!id || rTs <= 0) return;
      const lTs = num(st.tombstones[id], 0);
      if (rTs > lTs) {
        st.tombstones[id] = rTs;
        changed = true;
      }
      const localCard = st.cards[id];
      if (localCard && num(localCard.updatedAt, 0) <= st.tombstones[id]) {
        delete st.cards[id];
        changed = true;
      }
    });

    // 2. Merge cards by updatedAt, respecting tombstones
    const remoteCards = Array.isArray(remoteData.cards)
      ? remoteData.cards
      : (remoteData.cards && typeof remoteData.cards === 'object'
          ? Object.keys(remoteData.cards).map((k) => ({ ...remoteData.cards[k], id: remoteData.cards[k]?.id || k }))
          : []);

    remoteCards.forEach((rawCard) => {
      const norm = normalizeCard(rawCard);
      if (!norm) return;
      const tombTs = num(st.tombstones[norm.id], 0);
      if (tombTs > 0 && norm.updatedAt <= tombTs) return;
      const localCard = st.cards[norm.id];
      if (!localCard || norm.updatedAt > num(localCard.updatedAt, 0)) {
        st.cards[norm.id] = norm;
        if (tombTs > 0 && norm.updatedAt > tombTs) {
          delete st.tombstones[norm.id];
        }
        changed = true;
      }
    });

    // 3. Merge dailyReviews monotonically
    const remoteReviews = (remoteData.dailyReviews && typeof remoteData.dailyReviews === 'object')
      ? remoteData.dailyReviews
      : {};
    Object.keys(remoteReviews).forEach((d) => {
      if (!ISO_DATE_RE.test(d)) return;
      const r = normalizeDailyReviewEntry(remoteReviews[d]);
      const l = st.dailyReviews[d] ? normalizeDailyReviewEntry(st.dailyReviews[d]) : null;
      if (!l) {
        st.dailyReviews[d] = r;
        changed = true;
      } else {
        const mergedEntry = normalizeDailyReviewEntry({
          reviewed: Math.max(l.reviewed, r.reviewed),
          again: Math.max(l.again, r.again),
          hard: Math.max(l.hard, r.hard),
          good: Math.max(l.good, r.good),
          easy: Math.max(l.easy, r.easy)
        });
        if (
          mergedEntry.reviewed !== l.reviewed ||
          mergedEntry.again !== l.again ||
          mergedEntry.hard !== l.hard ||
          mergedEntry.good !== l.good ||
          mergedEntry.easy !== l.easy
        ) {
          st.dailyReviews[d] = mergedEntry;
          changed = true;
        }
      }
    });

    // 4. Merge settings if remote is newer
    const rSettingsTs = num(remoteData.settingsUpdatedAt, 0) || num(remoteData.updatedAt, 0);
    const lSettingsTs = num(st.settingsUpdatedAt, 0);
    if (remoteData.settings && typeof remoteData.settings === 'object' && rSettingsTs > lSettingsTs) {
      st.settings = normalizeSettings(remoteData.settings);
      st.settingsUpdatedAt = rSettingsTs;
      changed = true;
    }

    const remoteUpdated = Math.max(0, num(remoteData.updatedAt, 0));
    if (remoteUpdated > st.updatedAt) {
      st.updatedAt = remoteUpdated;
    }

    if (changed) {
      persist('remote');
    }
    return changed;
  }

  // ================= EXPORT / IMPORT JSON =================
  function exportData() {
    const st = ensureState();
    return clone({
      version: 1,
      updatedAt: st.updatedAt || 0,
      settingsUpdatedAt: st.settingsUpdatedAt || 0,
      settings: st.settings,
      tombstones: st.tombstones,
      dailyReviews: st.dailyReviews,
      cards: st.cards
    });
  }

  function importData(payload, opts = {}) {
    if (!payload || typeof payload !== 'object') return false;
    const base = defaultState();
    const now = Date.now();
    const bump = Boolean(opts.bumpTimestamps);

    base.settings = normalizeSettings(payload.settings);
    base.settingsUpdatedAt = bump ? now : Math.max(0, num(payload.settingsUpdatedAt, 0));

    if (payload.tombstones && typeof payload.tombstones === 'object') {
      Object.keys(payload.tombstones).forEach((k) => {
        const ts = num(payload.tombstones[k], 0);
        if (k && ts > 0) base.tombstones[k] = bump ? now : ts;
      });
    }

    if (payload.dailyReviews && typeof payload.dailyReviews === 'object') {
      Object.keys(payload.dailyReviews).forEach((d) => {
        if (ISO_DATE_RE.test(d)) {
          base.dailyReviews[d] = normalizeDailyReviewEntry(payload.dailyReviews[d]);
        }
      });
    }

    const rawCards = Array.isArray(payload.cards)
      ? payload.cards
      : (payload.cards && typeof payload.cards === 'object'
          ? Object.keys(payload.cards).map((k) => ({ ...payload.cards[k], id: payload.cards[k]?.id || k }))
          : []);

    rawCards.forEach((rawCard) => {
      const card = normalizeCard(rawCard);
      if (card) {
        if (bump) card.updatedAt = now;
        base.cards[card.id] = card;
      }
    });

    base.updatedAt = bump ? now : (num(payload.updatedAt, now) || now);
    data = base;
    persist('import');
    return true;
  }

  // Initialize on load
  loadState();

  const api = {
    STORAGE_KEY,
    EVENT_NAME,
    MAX_CHUNK_BYTES,
    DECK_TYPES,
    SOURCE_TYPES,
    ORPHAN_NODE_ID,
    MIN_EASE_FACTOR,
    DEFAULT_EASE_FACTOR,
    MASTERED_INTERVAL_DAYS,
    // State / Utils
    getTodayISO,
    addDaysISO,
    utf8ByteLength,
    reloadFromStorage,
    getSettings,
    updateSettings,
    getHiddenNodeIds,
    isNodeHidden,
    hideNodes,
    unhideNodes,
    clearHiddenNodes,
    // CRUD & Tombstones
    normalizeCard,
    getCard,
    listCards,
    addCard,
    addCardsBatch,
    updateCard,
    deleteCard,
    restoreCardSnapshot,
    moveCardToNode,
    findBySourceRef,
    // SM-2 & Streak
    computeNextSrs,
    formatIntervalLabel,
    previewIntervals,
    isCardDue,
    isCardNew,
    isCardMastered,
    isCardEverForgotten,
    markCardForgotten,
    reviewCard,
    getDailyReviews,
    getStreak,
    // Tree Rollup & Orphans
    getSubjectTopics,
    getOrphanCards,
    getBranchStats,
    getTotalDueCount,
    getDueQueue,
    // AI Parser & Dedupe
    repairLatexJsonEscapes,
    repairLatexText,
    parseAiFlashcardsJson,
    computeTextSimilarity,
    detectDuplicates,
    // Sync & Backup
    getSyncSnapshot,
    packIntoChunks,
    unpackChunks,
    mergeRemote,
    exportData,
    importData
  };

  if (root) root.StudyOSFlashcards = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
