/* ============================================================================
   StudyOS 2027 — Smart Flashcards UI (Phase 2–3: Workspace, Tree, CRUD & Study)
   Exposes: window.StudyOSFlashcardsUI, window.openFlashcardsForNode
   ============================================================================ */
(function (root) {
  'use strict';

  const KATEX_CSS_URL = 'https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.css';
  const KATEX_JS_URL = 'https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.js';
  const KATEX_AUTORENDER_URL = 'https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/contrib/auto-render.min.js';
  const MAX_IMG_DIM = 800;
  const IMG_JPEG_QUALITY = 0.78;
  const MAX_TREE_DEPTH = 4;
  const ORPHAN_NODE_ID = '__orphan__';

  // ================= UI STATE (RAM) =================
  const ui = {
    subjectKey: 'toan',
    nodeId: '', // '' = Subject root, ORPHAN_NODE_ID = orphans, else Mastery node.id
    includeDescendants: true,
    deckFilter: 'all', // 'all' | 'theory' | 'mistake'
    statusFilter: 'all', // 'all' | 'due' | 'new' | 'forgotten'
    searchQuery: '',
    expandedNodeIds: new Set(), // RAM memory of expanded tree branches
    mobileDrawerOpen: false,
    initialized: false,
    editorCardId: null,
    editorDeckType: 'theory',
    editorFrontImage: '',
    editorBackImage: '',
    editorPasteSide: 'front', // 'front' | 'back'
    editorPreviewTimer: null,
    editorSourceType: 'manual',
    editorSourceRef: '',
    editorOnSaved: null,
    moveCardId: null,
    mdSubjectKey: 'toan',
    mdFilter: 'all', // 'all' | 'visible' | 'hidden'
    mdSearch: ''
  };

  // Study Session state (RAM)
  const study = {
    open: false,
    stage: 'study', // 'cram-setup' | 'study' | 'summary' | 'empty-due'
    mode: 'sm2', // 'sm2' | 'cram'
    subjectKey: 'toan',
    nodeId: '',
    allSubjects: false,
    branchLabel: '',
    customCardIds: null, // optional Array<string> for "review forgotten" round
    customLabel: '',
    cramOpts: {
      includeDescendants: true,
      deckType: 'all', // 'all' | 'theory' | 'mistake'
      levelFilter: 'all', // 'all' | 'forgotten'
      shuffle: true,
      reverse: false
    },
    cramBarOpen: false,
    queue: [], // Array<cardId>
    cursor: 0,
    initialCount: 0,
    doneIds: new Set(),
    forgottenIds: new Set(),
    cramPassedIds: new Set(),
    cramRequeuedIds: new Set(),
    counts: { 1: 0, 2: 0, 3: 0, 4: 0 },
    totalActions: 0,
    startedAt: 0,
    endedAt: 0,
    flipped: false,
    hintVisible: false,
    celebrated: false,
    internalUpdate: false,
    isAdvancing: false
  };

  // AI Hub state (RAM — Phase 4: Prompt Builder + JSON Import Preview)
  const aiHub = {
    open: false,
    activeTab: 'prompt', // 'prompt' | 'import'
    // Tab 1: Prompt Builder
    ctxSubject: '',
    ctxTopic: '',
    ctxChapter: '',
    ctxLesson: '',
    ctxSubtopic: '',
    sourceType: 'image', // 'image' | 'video' | 'mistake'
    deckMode: 'theory', // 'theory' | 'mistake' | 'both'
    detailLevel: 'concise', // 'concise' | 'standard' | 'deep'
    cardCountPreset: 'auto', // 'auto' | '5' | '10' | '15' | '20' | 'custom'
    cardCountCustom: 12,
    autoSubtopic: true,
    extraNote: '',
    // Tab 2: Import JSON & Preview
    impSubjectKey: 'toan',
    impNodeId: '',
    impAutoSubtopic: true,
    impParsed: false,
    impRepaired: false,
    impWarnings: [],
    impErrors: [],
    impContext: null,
    items: [] // Array<{ uid, selected, deckType, subtopic, front, back, hint, tags, sourceRef, isDuplicate, isStrongDup, dupInBatch, similarity, matchedFront, editing }>
  };

  let fallbackKatexPromise = null;
  let searchDebounceElBound = false;
  let mathRenderToken = 0;
  let editorPreviewToken = 0;
  let studyMathToken = 0;
  let aiPreviewMathToken = 0;
  let aiCtxUidSeq = 1;

  // ================= HELPERS =================
  function getStore() {
    return root.StudyOSFlashcards || null;
  }

  function getMastery() {
    return root.StudyOSMastery || null;
  }

  function esc(str) {
    if (typeof root.escapeHtml === 'function') return root.escapeHtml(String(str == null ? '' : str));
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeText(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function notifyToast(message, opts = {}) {
    if (root.StudyOSMotion && typeof root.StudyOSMotion.toast === 'function') {
      return root.StudyOSMotion.toast(message, opts);
    }
    if (typeof root.showToast === 'function') {
      root.showToast(message);
    }
    return null;
  }

  function openModalEl(modalEl) {
    if (!modalEl) return;
    if (root.StudyOSMotion && typeof root.StudyOSMotion.cancelAnimateClose === 'function') {
      root.StudyOSMotion.cancelAnimateClose(modalEl);
    }
    modalEl.classList.remove('hidden');
    if (root.StudyOSModalStack && typeof root.StudyOSModalStack.bringToFront === 'function') {
      root.StudyOSModalStack.bringToFront(modalEl);
    }
    if (typeof root.hardenVietnameseTextInputs === 'function') {
      root.hardenVietnameseTextInputs(modalEl);
    }
  }

  function closeModalEl(modalEl, afterClose) {
    if (typeof closeNodeTreePicker === 'function') closeNodeTreePicker(false);
    if (!modalEl || modalEl.classList.contains('hidden')) return;
    if (root.StudyOSModalStack && typeof root.StudyOSModalStack.hideModalSmooth === 'function') {
      root.StudyOSModalStack.hideModalSmooth(modalEl, afterClose);
    } else {
      modalEl.classList.add('hidden');
      if (typeof afterClose === 'function') afterClose();
    }
  }

  function approxDataUrlKB(dataUrl) {
    if (!dataUrl || typeof dataUrl !== 'string') return 0;
    const idx = dataUrl.indexOf(',');
    const b64Len = idx >= 0 ? dataUrl.length - idx - 1 : dataUrl.length;
    return Math.max(1, Math.round((b64Len * 3) / 4 / 1024));
  }

  function formatInlineMarkdownSafe(text) {
    let html = esc(text);
    html = html.replace(/`([^`\n]+)`/g, '<code>$1</code>');
    html = html.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, '$1<em>$2</em>');
    return html;
  }

  // Safely format markdown while keeping LaTeX math spans intact for KaTeX
  function formatCardContentHtml(rawText) {
    const store = getStore();
    const cleaned = store && typeof store.repairLatexText === 'function'
      ? store.repairLatexText(String(rawText == null ? '' : rawText))
      : String(rawText == null ? '' : rawText);
    if (!cleaned.trim()) return '';

    const mathRe = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?!\s)(?:\\.|[^$\\\n])+?(?<!\s)\$)/g;
    const parts = [];
    let lastIndex = 0;
    let match;

    while ((match = mathRe.exec(cleaned)) !== null) {
      if (match.index > lastIndex) {
        parts.push({ type: 'text', val: cleaned.slice(lastIndex, match.index) });
      }
      parts.push({ type: 'math', val: match[0] });
      lastIndex = mathRe.lastIndex;
    }
    if (lastIndex < cleaned.length) {
      parts.push({ type: 'text', val: cleaned.slice(lastIndex) });
    }

    return parts.map((p) => {
      if (p.type === 'math') return esc(p.val);
      return formatInlineMarkdownSafe(p.val).replace(/\r?\n/g, '<br>');
    }).join('');
  }

  // ================= KATEX LOADER (REUSE ExamPapers + FALLBACK CDN) =================
  function loadStylesheet(href) {
    return new Promise((resolve) => {
      if (document.querySelector(`link[href="${href}"]`)) {
        resolve(true);
        return;
      }
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      link.onload = () => resolve(true);
      link.onerror = () => resolve(false);
      document.head.appendChild(link);
    });
  }

  function loadScript(src) {
    return new Promise((resolve) => {
      const existing = document.querySelector(`script[src="${src}"]`);
      if (existing) {
        if (existing.dataset.loaded === '1') {
          resolve(true);
          return;
        }
        existing.addEventListener('load', () => resolve(true), { once: true });
        existing.addEventListener('error', () => resolve(false), { once: true });
        return;
      }
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = () => { s.dataset.loaded = '1'; resolve(true); };
      s.onerror = () => resolve(false);
      document.head.appendChild(s);
    });
  }

  function ensureFallbackKatexLoaded() {
    if (root.katex && typeof root.renderMathInElement === 'function') {
      return Promise.resolve(true);
    }
    if (fallbackKatexPromise) return fallbackKatexPromise;
    fallbackKatexPromise = (async () => {
      try {
        await loadStylesheet(KATEX_CSS_URL);
        const okCore = await loadScript(KATEX_JS_URL);
        if (!okCore || !root.katex) {
          fallbackKatexPromise = null;
          return false;
        }
        const okAuto = await loadScript(KATEX_AUTORENDER_URL);
        if (!okAuto || typeof root.renderMathInElement !== 'function') {
          fallbackKatexPromise = null;
          return false;
        }
        return true;
      } catch {
        fallbackKatexPromise = null;
        return false;
      }
    })();
    return fallbackKatexPromise;
  }

  async function renderMathInScope(el) {
    if (!el) return false;
    const text = el.textContent || '';
    if (!/\$|\\\(|\\\[|\\(?:frac|dfrac|tfrac|sqrt|vec|overline|widehat|int|sum|lim|alpha|beta|pi|le|ge|neq|times|cdot)/.test(text)) {
      return false;
    }
    if (root.StudyOSExamPapers && typeof root.StudyOSExamPapers.renderMathInScope === 'function') {
      try {
        const ok = await root.StudyOSExamPapers.renderMathInScope(el);
        if (ok) return true;
      } catch {}
    }
    const loaded = await ensureFallbackKatexLoaded();
    if (!loaded || typeof root.renderMathInElement !== 'function') return false;
    try {
      root.renderMathInElement(el, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '$', right: '$', display: false },
          { left: '\\(', right: '\\)', display: false },
          { left: '\\[', right: '\\]', display: true }
        ],
        throwOnError: false,
        strict: 'ignore'
      });
      return true;
    } catch {
      return false;
    }
  }

  // ================= IMAGE COMPRESSION (JPEG <= 800px, white bg) =================
  function compressImageToDataUrl(fileOrBlob) {
    return new Promise((resolve, reject) => {
      if (!fileOrBlob || !(fileOrBlob instanceof Blob)) {
        reject(new Error('Không tìm thấy dữ liệu ảnh hợp lệ.'));
        return;
      }
      const objectUrl = URL.createObjectURL(fileOrBlob);
      const img = new Image();
      img.onload = () => {
        try {
          const origW = img.naturalWidth || img.width || 0;
          const origH = img.naturalHeight || img.height || 0;
          if (!origW || !origH) {
            URL.revokeObjectURL(objectUrl);
            reject(new Error('Không đọc được kích thước ảnh.'));
            return;
          }
          let targetW = origW;
          let targetH = origH;
          if (origW > MAX_IMG_DIM || origH > MAX_IMG_DIM) {
            const ratio = Math.min(MAX_IMG_DIM / origW, MAX_IMG_DIM / origH);
            targetW = Math.max(1, Math.round(origW * ratio));
            targetH = Math.max(1, Math.round(origH * ratio));
          }
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, targetW, targetH);
          ctx.drawImage(img, 0, 0, targetW, targetH);
          const dataUrl = canvas.toDataURL('image/jpeg', IMG_JPEG_QUALITY);
          URL.revokeObjectURL(objectUrl);
          resolve({
            dataUrl,
            width: targetW,
            height: targetH,
            kb: approxDataUrlKB(dataUrl)
          });
        } catch (err) {
          URL.revokeObjectURL(objectUrl);
          reject(err);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('Không thể giải mã tệp ảnh này.'));
      };
      img.src = objectUrl;
    });
  }

  // ================= MASTERY TREE HELPERS =================
  function getSubjectsList() {
    const mastery = getMastery();
    if (mastery && typeof mastery.getSubjects === 'function') {
      const list = mastery.getSubjects();
      if (Array.isArray(list) && list.length) return list;
    }
    if (root.state && Array.isArray(root.state.mastery) && root.state.mastery.length) {
      return root.state.mastery;
    }
    return [
      { id: 'toan', name: 'Toán TN', color: '#8ab4f8', topics: [] },
      { id: 'ly', name: 'Vật lí', color: '#fdd663', topics: [] },
      { id: 'hoa', name: 'Hóa học', color: '#81c995', topics: [] },
      { id: 'hsg', name: 'HSG Toán', color: '#f28b82', topics: [] }
    ];
  }

  function getSubjectById(subId) {
    const list = getSubjectsList();
    return list.find((s) => s && s.id === subId) || list[0] || null;
  }

  function buildSubjectIndex(subject) {
    const nodeById = new Map();
    const pathNamesById = new Map();
    const parentById = new Map();
    const depthById = new Map();
    const allIds = new Set();

    function walk(nodes, parentId, depth, names) {
      if (!Array.isArray(nodes)) return;
      nodes.forEach((n) => {
        if (!n || !n.id) return;
        const id = String(n.id);
        const curNames = names.concat([String(n.name || 'Không tên')]);
        allIds.add(id);
        nodeById.set(id, n);
        parentById.set(id, parentId || '');
        depthById.set(id, depth);
        pathNamesById.set(id, curNames);
        if (Array.isArray(n.subtopics) && n.subtopics.length) {
          walk(n.subtopics, id, depth + 1, curNames);
        }
      });
    }
    if (subject && Array.isArray(subject.topics)) {
      walk(subject.topics, '', 1, []);
    }
    return { nodeById, pathNamesById, parentById, depthById, allIds };
  }

  function getPathHintForNode(subjectKey, nodeId) {
    if (!nodeId || nodeId === ORPHAN_NODE_ID) return '';
    const sub = getSubjectById(subjectKey);
    if (!sub || sub.id !== subjectKey) return '';
    const idx = buildSubjectIndex(sub);
    const names = idx.pathNamesById.get(nodeId);
    return names ? names.join(' > ') : '';
  }

  function expandAncestors(subjectKey, nodeId) {
    if (!nodeId || nodeId === ORPHAN_NODE_ID) return;
    const sub = getSubjectById(subjectKey);
    if (!sub) return;
    const idx = buildSubjectIndex(sub);
    let cur = idx.parentById.get(nodeId) || '';
    let guard = 0;
    while (cur && guard < 10) {
      ui.expandedNodeIds.add(cur);
      cur = idx.parentById.get(cur) || '';
      guard += 1;
    }
  }

  function computeTreeCountsForSubject(subject, idx) {
    const store = getStore();
    const statsById = new Map();
    const rootStats = { theory: 0, mistake: 0, due: 0, total: 0 };
    if (!store) return { statsById, rootStats, orphanCount: 0 };

    const allCards = store.listCards({ subjectKey: subject.id, includeDescendants: false, deckType: 'all' });
    const today = store.getTodayISO();
    let orphanCount = 0;

    const ensure = (id) => {
      if (!statsById.has(id)) statsById.set(id, { theory: 0, mistake: 0, due: 0, total: 0 });
      return statsById.get(id);
    };

    allCards.forEach((card) => {
      const isMistake = card.deckType === 'mistake';
      const isDue = store.isCardDue(card, today);
      rootStats.total += 1;
      if (isMistake) rootStats.mistake += 1;
      else rootStats.theory += 1;
      if (isDue) rootStats.due += 1;

      if (!card.nodeId || !idx.allIds.has(card.nodeId)) {
        orphanCount += 1;
        return;
      }

      // Roll up to node and all its ancestors in O(depth)
      let cur = card.nodeId;
      let guard = 0;
      while (cur && guard < 10) {
        const s = ensure(cur);
        s.total += 1;
        if (isMistake) s.mistake += 1;
        else s.theory += 1;
        if (isDue) s.due += 1;
        cur = idx.parentById.get(cur) || '';
        guard += 1;
      }
    });

    return { statsById, rootStats, orphanCount };
  }

  function getHiddenNodeSet() {
    const store = getStore();
    if (!store || typeof store.getHiddenNodeIds !== 'function') return new Set();
    return new Set(store.getHiddenNodeIds());
  }

  function isNodeOrAncestorHidden(nodeId, idx, hiddenSet) {
    if (!nodeId || !idx || !hiddenSet || !hiddenSet.size) return false;
    let cur = nodeId;
    let guard = 0;
    while (cur && guard < 12) {
      if (hiddenSet.has(cur)) return true;
      cur = idx.parentById.get(cur) || '';
      guard += 1;
    }
    return false;
  }

  function getHiddenAncestorsAndSelf(nodeId, idx, hiddenSet) {
    const out = [];
    if (!nodeId || !idx || !hiddenSet || !hiddenSet.size) return out;
    let cur = nodeId;
    let guard = 0;
    while (cur && guard < 12) {
      if (hiddenSet.has(cur)) out.push(cur);
      cur = idx.parentById.get(cur) || '';
      guard += 1;
    }
    return out;
  }

  function countHiddenInSubject(subject, hiddenSet) {
    let directHidden = 0;
    let totalNodes = 0;
    if (!subject || !Array.isArray(subject.topics)) return { directHidden, totalNodes };
    function walk(nodes) {
      if (!Array.isArray(nodes)) return;
      nodes.forEach((n) => {
        if (!n || !n.id) return;
        totalNodes += 1;
        if (hiddenSet.has(n.id)) directHidden += 1;
        if (Array.isArray(n.subtopics) && n.subtopics.length) walk(n.subtopics);
      });
    }
    walk(subject.topics);
    return { directHidden, totalNodes };
  }

  function collectExamSetIdsToHide(subject, hiddenSet) {
    const ids = [];
    if (!subject || !Array.isArray(subject.topics)) return ids;
    function walk(nodes, ancestorHidden, ancestorIsExam) {
      if (!Array.isArray(nodes)) return;
      nodes.forEach((n) => {
        if (!n || !n.id) return;
        const isSelfHidden = hiddenSet.has(n.id);
        const isExamKind = n.nodeKind === 'exam_set' || n.nodeKind === 'exam';
        if (!ancestorHidden && !isSelfHidden && isExamKind && !ancestorIsExam) {
          ids.push(n.id);
        }
        if (Array.isArray(n.subtopics) && n.subtopics.length) {
          walk(n.subtopics, ancestorHidden || isSelfHidden, ancestorIsExam || isExamKind);
        }
      });
    }
    walk(subject.topics, false, false);
    return ids;
  }

  function hideNodeWithUndo(nodeId) {
    const store = getStore();
    if (!store || typeof store.hideNodes !== 'function' || !nodeId || nodeId === ORPHAN_NODE_ID) return;
    const sub = getSubjectById(ui.subjectKey);
    if (!sub) return;
    const idx = buildSubjectIndex(sub);
    const node = idx.nodeById.get(nodeId);
    const nodeName = node ? String(node.name || 'Mục này') : 'Mục này';
    const { statsById } = computeTreeCountsForSubject(sub, idx);
    const st = statsById.get(nodeId) || { total: 0 };

    store.hideNodes([nodeId]);
    const updatedHidden = getHiddenNodeSet();
    if (ui.nodeId && ui.nodeId !== ORPHAN_NODE_ID && isNodeOrAncestorHidden(ui.nodeId, idx, updatedHidden)) {
      ui.nodeId = '';
      if (typeof store.updateSettings === 'function') {
        store.updateSettings({ lastSubjectKey: ui.subjectKey, lastNodeId: '' });
      }
    }
    render();
    if (document.getElementById('modal-fc-manage-decks') && !document.getElementById('modal-fc-manage-decks').classList.contains('hidden')) {
      renderManageDecksModal();
    }

    const cardNote = st.total > 0 ? ` (${st.total} thẻ vẫn giữ trong Tất cả ${sub.name})` : '';
    notifyToast(`Đã ẩn "${nodeName}" khỏi Flashcard${cardNote}. Vẫn giữ nguyên bên Chuyên đề.`, {
      type: 'info',
      duration: 5000,
      undoLabel: 'Hoàn tác',
      onUndo: () => {
        store.unhideNodes([nodeId]);
        render();
        if (document.getElementById('modal-fc-manage-decks') && !document.getElementById('modal-fc-manage-decks').classList.contains('hidden')) {
          renderManageDecksModal();
        }
        notifyToast(`Đã hiện lại "${nodeName}" trong Flashcard.`, { type: 'success' });
      }
    });
  }

  // ================= TREE NODE PICKER (FcNodePicker) =================
  const RECENT_NODES_KEY = 'studyos_fc_recent_nodes_v1';
  const MAX_RECENT_NODES = 5;
  const nodePickerStateMap = new WeakMap();
  let activeNodePicker = null; // { selectEl, state, popoverEl, backdropEl }

  function isExamKindNode(node) {
    return Boolean(node && (node.nodeKind === 'exam' || node.nodeKind === 'exam_set'));
  }

  function isNodeSelectableTopic(subjectKey, nodeId, opts = {}) {
    if (!nodeId || nodeId === ORPHAN_NODE_ID) return false;
    const sub = getSubjectById(subjectKey);
    if (!sub || sub.id !== subjectKey) return false;
    const idx = buildSubjectIndex(sub);
    const node = idx.nodeById.get(nodeId);
    if (!node) return false;
    const maxDepth = opts.maxDepth || MAX_TREE_DEPTH;
    const depth = idx.depthById.get(nodeId) || 1;
    if (depth > maxDepth) return false;
    const hiddenSet = opts.includeHidden ? null : getHiddenNodeSet();
    let cur = nodeId;
    let guard = 0;
    while (cur && guard < 12) {
      const curNode = idx.nodeById.get(cur);
      if (!curNode) return false;
      if (!opts.includeExamNodes && isExamKindNode(curNode)) return false;
      if (hiddenSet && hiddenSet.has(cur)) return false;
      cur = idx.parentById.get(cur) || '';
      guard += 1;
    }
    return true;
  }

  function readRecentNodesMap() {
    try {
      const raw = root.localStorage?.getItem(RECENT_NODES_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
    } catch {
      return {};
    }
  }

  function getRecentNodesForSubject(subjectKey, opts = {}) {
    if (!subjectKey) return [];
    const map = readRecentNodesMap();
    const list = Array.isArray(map[subjectKey]) ? map[subjectKey] : [];
    const out = [];
    for (let i = 0; i < list.length; i++) {
      const id = String(list[i] || '').trim();
      if (!id || out.includes(id)) continue;
      if (isNodeSelectableTopic(subjectKey, id, opts)) {
        out.push(id);
      }
      if (out.length >= MAX_RECENT_NODES) break;
    }
    return out;
  }

  function recordRecentNode(subjectKey, nodeId) {
    if (!subjectKey || !nodeId || nodeId === ORPHAN_NODE_ID) return;
    if (!isNodeSelectableTopic(subjectKey, nodeId)) return;
    try {
      const map = readRecentNodesMap();
      const prev = Array.isArray(map[subjectKey]) ? map[subjectKey].map(String) : [];
      const next = [String(nodeId), ...prev.filter((id) => id && id !== String(nodeId))].slice(0, MAX_RECENT_NODES);
      map[subjectKey] = next;
      root.localStorage?.setItem(RECENT_NODES_KEY, JSON.stringify(map));
    } catch {
      // Ignore storage quota / private mode errors
    }
  }

  function collectFlattenedOptions(nodes, depth, out, hiddenSet, includeHidden, ancestorHidden, selectedNodeId, includeExamNodes) {
    if (!Array.isArray(nodes)) return;
    nodes.forEach((n) => {
      if (!n || !n.id) return;
      const isExam = isExamKindNode(n);
      const selfHidden = Boolean(hiddenSet && hiddenSet.has(n.id));
      const isHiddenEff = Boolean(ancestorHidden || selfHidden || (!includeExamNodes && isExam));
      if (includeHidden || !isHiddenEff || n.id === selectedNodeId) {
        out.push({
          id: n.id,
          name: String(n.name || 'Không tên'),
          depth,
          hasChildren: Boolean(n.subtopics && n.subtopics.length),
          isHidden: isHiddenEff
        });
      }
      if (Array.isArray(n.subtopics) && n.subtopics.length) {
        collectFlattenedOptions(n.subtopics, depth + 1, out, hiddenSet, includeHidden, isHiddenEff, selectedNodeId, includeExamNodes);
      }
    });
  }

  function buildPickerTopicTree(subjectKey, maxDepth, includeHidden, includeExamNodes) {
    const sub = getSubjectById(subjectKey);
    if (!sub || !Array.isArray(sub.topics)) return [];
    const hiddenSet = includeHidden ? null : getHiddenNodeSet();

    function walk(nodes, depth, parentPath) {
      const out = [];
      if (!Array.isArray(nodes) || depth > maxDepth) return out;
      nodes.forEach((n) => {
        if (!n || !n.id) return;
        if (!includeExamNodes && isExamKindNode(n)) return;
        if (hiddenSet && hiddenSet.has(n.id)) return;
        const name = String(n.name || 'Không tên');
        const path = parentPath.concat([name]);
        const children = depth < maxDepth && Array.isArray(n.subtopics) && n.subtopics.length
          ? walk(n.subtopics, depth + 1, path)
          : [];
        out.push({
          id: String(n.id),
          name,
          depth,
          path,
          normName: normalizeText(name),
          normPath: normalizeText(path.join(' ')),
          children
        });
      });
      return out;
    }

    return walk(sub.topics, 1, []);
  }

  function highlightMatchHtml(text, rawQuery) {
    const safe = esc(text);
    const tokens = normalizeText(rawQuery).split(/\s+/).filter((t) => t.length >= 2);
    if (!tokens.length) return safe;
    // Match accented Vietnamese characters by mapping normalized indices back to original string
    const raw = String(text || '');
    const normChars = [];
    const origIdxMap = [];
    for (let i = 0; i < raw.length; i++) {
      const ch = raw[i];
      const norm = ch.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
      for (let j = 0; j < norm.length; j++) {
        normChars.push(norm[j]);
        origIdxMap.push(i);
      }
    }
    const normStr = normChars.join('');
    const ranges = [];
    tokens.forEach((tok) => {
      let from = 0;
      while (from < normStr.length) {
        const pos = normStr.indexOf(tok, from);
        if (pos < 0) break;
        const startOrig = origIdxMap[pos];
        const endOrig = origIdxMap[Math.min(pos + tok.length - 1, origIdxMap.length - 1)] + 1;
        ranges.push([startOrig, endOrig]);
        from = pos + tok.length;
      }
    });
    if (!ranges.length) return safe;
    ranges.sort((a, b) => a[0] - b[0]);
    const merged = [ranges[0]];
    for (let i = 1; i < ranges.length; i++) {
      const prev = merged[merged.length - 1];
      if (ranges[i][0] <= prev[1]) prev[1] = Math.max(prev[1], ranges[i][1]);
      else merged.push(ranges[i]);
    }
    let out = '';
    let cursor = 0;
    merged.forEach(([s, e]) => {
      if (s > cursor) out += esc(raw.slice(cursor, s));
      out += `<mark class="fc-np-mark">${esc(raw.slice(s, e))}</mark>`;
      cursor = e;
    });
    if (cursor < raw.length) out += esc(raw.slice(cursor));
    return out;
  }

  function closeNodeTreePicker(restoreFocus) {
    if (!activeNodePicker) return;
    const { triggerBtn, popoverEl, backdropEl } = activeNodePicker;
    activeNodePicker = null;
    if (popoverEl) popoverEl.remove();
    if (backdropEl) backdropEl.remove();
    if (triggerBtn) {
      triggerBtn.classList.remove('is-open');
      triggerBtn.setAttribute('aria-expanded', 'false');
      if (restoreFocus) {
        try { triggerBtn.focus(); } catch {}
      }
    }
  }

  function positionNodeTreePopover(triggerBtn, popoverEl) {
    if (!triggerBtn || !popoverEl) return;
    const isMobile = root.innerWidth <= 640;
    if (isMobile) {
      popoverEl.classList.add('is-mobile-sheet');
      popoverEl.style.left = '';
      popoverEl.style.top = '';
      popoverEl.style.width = '';
      popoverEl.style.maxHeight = '';
      return;
    }
    popoverEl.classList.remove('is-mobile-sheet');
    const rect = triggerBtn.getBoundingClientRect();
    const vw = root.innerWidth;
    const vh = root.innerHeight;
    const popW = Math.min(Math.max(rect.width, 360), Math.min(480, vw - 24));
    let left = rect.left;
    if (left + popW > vw - 12) left = Math.max(12, vw - popW - 12);

    const spaceBelow = vh - rect.bottom - 14;
    const spaceAbove = rect.top - 14;
    const openAbove = spaceBelow < 250 && spaceAbove > spaceBelow;
    const availH = Math.max(200, Math.min(400, (openAbove ? spaceAbove : spaceBelow)));

    popoverEl.style.width = `${Math.round(popW)}px`;
    popoverEl.style.left = `${Math.round(left)}px`;
    popoverEl.style.maxHeight = `${Math.round(availH)}px`;

    if (openAbove) {
      popoverEl.style.top = 'auto';
      popoverEl.style.bottom = `${Math.round(vh - rect.top + 6)}px`;
    } else {
      popoverEl.style.bottom = 'auto';
      popoverEl.style.top = `${Math.round(rect.bottom + 6)}px`;
    }
  }

  function updateNodePickerTrigger(selectEl) {
    const st = nodePickerStateMap.get(selectEl);
    if (!st || !st.triggerBtn) return;
    const val = selectEl.value || '';
    const sub = getSubjectById(st.subjectKey);
    const idx = sub ? buildSubjectIndex(sub) : null;
    const pathNames = (val && idx) ? idx.pathNamesById.get(val) : null;
    const isHiddenSelected = Boolean(val && idx && !isNodeSelectableTopic(st.subjectKey, val, st.opts));

    const labelBox = st.triggerBtn.querySelector('.fc-np-trigger-content');
    const clearBtn = st.triggerBtn.querySelector('.fc-np-clear-btn');

    st.triggerBtn.classList.toggle('is-prompt', Boolean(!val && st.opts.promptSelectNode));
    st.triggerBtn.classList.toggle('has-value', Boolean(val && pathNames));

    if (labelBox) {
      if (val && pathNames && pathNames.length) {
        const crumbsHtml = pathNames.map((seg, i) => {
          const isLast = i === pathNames.length - 1;
          const cls = isLast ? 'fc-np-crumb is-last' : 'fc-np-crumb';
          return `<span class="${cls}">${esc(seg)}</span>`;
        }).join('<span class="fc-np-sep" aria-hidden="true">›</span>');
        const badges = [];
        if (st.opts.suggestedRecent) {
          badges.push('<span class="fc-np-badge is-recent">⚡ Gần nhất</span>');
        }
        if (isHiddenSelected) {
          badges.push('<span class="fc-np-badge is-hidden">đang ẩn</span>');
        }
        labelBox.innerHTML = `<span class="fc-np-breadcrumbs" title="${esc(pathNames.join(' › '))}">${crumbsHtml}</span>${badges.join('')}`;
      } else {
        const placeholder = st.opts.promptSelectNode
          ? '👆 Chọn Chuyên đề / Bài học để lưu lỗi sai...'
          : (st.opts.rootLabel || '— Gắn ở cấp Môn (chung) —');
        labelBox.innerHTML = `<span class="fc-np-placeholder">${esc(placeholder)}</span>`;
      }
    }
    if (clearBtn) {
      clearBtn.classList.toggle('hidden', !val);
    }
  }

  function selectNodeInPicker(selectEl, newNodeId) {
    const st = nodePickerStateMap.get(selectEl);
    if (!st) return;
    const val = newNodeId ? String(newNodeId) : '';
    // Ensure option exists if selecting a valid topic
    if (val && !Array.from(selectEl.options).some((o) => o.value === val)) {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = getPathHintForNode(st.subjectKey, val) || val;
      selectEl.appendChild(opt);
    }
    const changed = selectEl.value !== val;
    selectEl.value = val;
    st.selectedNodeId = val;
    st.opts.suggestedRecent = false;
    st.opts.promptSelectNode = false;
    updateNodePickerTrigger(selectEl);
    closeNodeTreePicker(true);
    if (changed) {
      selectEl.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  function renderNodePickerPopoverBody(selectEl, popoverEl) {
    const st = nodePickerStateMap.get(selectEl);
    if (!st || !popoverEl) return;
    const tree = buildPickerTopicTree(
      st.subjectKey,
      st.opts.maxDepth || MAX_TREE_DEPTH,
      Boolean(st.opts.includeHidden),
      Boolean(st.opts.includeExamNodes)
    );
    const currentVal = selectEl.value || '';
    const rawQuery = st.searchQuery || '';
    const tokens = normalizeText(rawQuery).split(/\s+/).filter(Boolean);
    const isSearching = tokens.length > 0;

    // Recent strip (only when not searching)
    const recentWrap = popoverEl.querySelector('.fc-np-recent-wrap');
    if (recentWrap) {
      if (!isSearching) {
        const recents = getRecentNodesForSubject(st.subjectKey, st.opts).slice(0, 3);
        const sub = getSubjectById(st.subjectKey);
        const idx = sub ? buildSubjectIndex(sub) : null;
        if (recents.length && idx) {
          recentWrap.classList.remove('hidden');
          recentWrap.innerHTML = `
            <span class="fc-np-recent-label">⚡ Gần đây:</span>
            <div class="fc-np-recent-chips">
              ${recents.map((rid) => {
                const n = idx.nodeById.get(rid);
                const fullPath = (idx.pathNamesById.get(rid) || []).join(' › ');
                const activeCls = rid === currentVal ? ' is-selected' : '';
                return `<button type="button" class="fc-np-recent-chip${activeCls}" data-np-select="${esc(rid)}" title="${esc(fullPath)}">${esc(n?.name || rid)}</button>`;
              }).join('')}
            </div>
          `;
        } else {
          recentWrap.classList.add('hidden');
          recentWrap.innerHTML = '';
        }
      } else {
        recentWrap.classList.add('hidden');
        recentWrap.innerHTML = '';
      }
    }

    // Root option active state
    const rootBtn = popoverEl.querySelector('[data-np-select=""]');
    if (rootBtn) {
      rootBtn.classList.toggle('is-selected', !currentVal);
    }

    const listEl = popoverEl.querySelector('.fc-np-list');
    if (!listEl) return;

    if (!tree.length) {
      listEl.innerHTML = '<div class="fc-np-empty">Môn này chưa có Chuyên đề / Bài học nào. Bạn có thể chọn gắn ở cấp Môn chung.</div>';
      return;
    }

    // Filter tree if searching
    function filterNodes(nodes) {
      const matched = [];
      nodes.forEach((n) => {
        const selfMatch = tokens.every((t) => n.normName.includes(t) || n.normPath.includes(t));
        const filteredChildren = n.children.length ? filterNodes(n.children) : [];
        if (selfMatch || filteredChildren.length) {
          matched.push({
            ...n,
            selfMatch,
            children: selfMatch && !filteredChildren.length ? n.children : filteredChildren
          });
        }
      });
      return matched;
    }

    const visibleTree = isSearching ? filterNodes(tree) : tree;
    if (!visibleTree.length) {
      listEl.innerHTML = `<div class="fc-np-empty">Không tìm thấy chuyên đề nào khớp với "<strong>${esc(rawQuery)}</strong>".</div>`;
      return;
    }

    const rowsHtml = [];
    function renderNodes(nodes) {
      nodes.forEach((n) => {
        const hasChildren = n.children.length > 0;
        const isExpanded = isSearching || st.expandedIds.has(n.id);
        const isSelected = n.id === currentVal;
        const guidesCount = Math.max(0, n.depth - 1);
        let guidesHtml = '';
        for (let g = 0; g < guidesCount; g++) {
          guidesHtml += `<span class="fc-np-guide fc-np-guide-d${Math.min(g + 1, 3)}" aria-hidden="true"></span>`;
        }
        const toggleHtml = hasChildren
          ? `<button type="button" class="fc-np-toggle${isExpanded ? ' is-open' : ''}" data-np-toggle="${esc(n.id)}" aria-label="${isExpanded ? 'Thu gọn' : 'Mở rộng'}" tabindex="-1">${isExpanded ? '▾' : '▸'}</button>`
          : '<span class="fc-np-toggle-spacer" aria-hidden="true"></span>';

        const icon = n.depth === 1 ? '📂' : (n.depth === 2 ? '📄' : '•');
        const labelHtml = isSearching ? highlightMatchHtml(n.name, rawQuery) : esc(n.name);
        const countPill = hasChildren && !isExpanded
          ? `<span class="fc-np-child-count">${n.children.length} mục</span>`
          : '';
        const checkHtml = isSelected ? '<span class="fc-np-check" aria-hidden="true">✓</span>' : '';

        rowsHtml.push(`
          <div class="fc-np-row fc-np-depth-${Math.min(n.depth, 4)}${isSelected ? ' is-selected' : ''}${isSearching && n.selfMatch ? ' is-match' : ''}">
            <div class="fc-np-guides">${guidesHtml}</div>
            ${toggleHtml}
            <button type="button" class="fc-np-item-btn" data-np-select="${esc(n.id)}" title="${esc(n.path.join(' › '))}">
              <span class="fc-np-icon" aria-hidden="true">${icon}</span>
              <span class="fc-np-name">${labelHtml}</span>
              ${countPill}
              ${checkHtml}
            </button>
          </div>
        `);

        if (hasChildren && isExpanded) {
          renderNodes(n.children);
        }
      });
    }

    renderNodes(visibleTree);
    listEl.innerHTML = rowsHtml.join('');
  }

  function openNodeTreePicker(selectEl) {
    const st = nodePickerStateMap.get(selectEl);
    if (!st) return;

    if (activeNodePicker && activeNodePicker.selectEl === selectEl) {
      closeNodeTreePicker(false);
      return;
    }
    closeNodeTreePicker(false);

    // Prepare initial expanded state: expand ancestors of selected node, or top-level if <= 2 chapters
    st.searchQuery = '';
    const sub = getSubjectById(st.subjectKey);
    const idx = sub ? buildSubjectIndex(sub) : null;
    if (selectEl.value && idx) {
      let cur = idx.parentById.get(selectEl.value) || '';
      let guard = 0;
      while (cur && guard < 10) {
        st.expandedIds.add(cur);
        cur = idx.parentById.get(cur) || '';
        guard += 1;
      }
    } else if (st.expandedIds.size === 0) {
      const topTree = buildPickerTopicTree(
        st.subjectKey,
        st.opts.maxDepth || MAX_TREE_DEPTH,
        Boolean(st.opts.includeHidden),
        Boolean(st.opts.includeExamNodes)
      );
      if (topTree.length <= 2) {
        topTree.forEach((n) => st.expandedIds.add(n.id));
      }
    }

    // Determine z-index above parent modal
    const parentModal = selectEl.closest('.modal-backdrop');
    let popZ = 2200;
    if (parentModal) {
      const mz = parseInt(root.getComputedStyle(parentModal).zIndex, 10);
      if (Number.isFinite(mz) && mz > 0) popZ = mz + 30;
    }

    const backdropEl = document.createElement('div');
    backdropEl.className = 'fc-np-backdrop';
    backdropEl.style.zIndex = String(popZ - 1);

    const popoverEl = document.createElement('div');
    popoverEl.id = 'fc-np-popover';
    popoverEl.className = 'fc-np-popover';
    popoverEl.style.zIndex = String(popZ);
    popoverEl.setAttribute('role', 'dialog');
    popoverEl.setAttribute('aria-label', 'Chọn Chuyên đề / Bài học');

    const rootLabel = st.opts.rootLabel || '— Gắn ở cấp Môn (chung) —';
    popoverEl.innerHTML = `
      <div class="fc-np-header">
        <div class="fc-np-search-box">
          <span class="fc-np-search-ico" aria-hidden="true">🔍</span>
          <input type="text" class="fc-np-search-input" id="fc-np-search-input" placeholder="Tìm chuyên đề, bài học (gõ không dấu)..." autocomplete="off" />
          <button type="button" class="fc-np-search-clear hidden" id="fc-np-search-clear" aria-label="Xóa tìm kiếm">✕</button>
        </div>
        <div class="fc-np-toolbar">
          <button type="button" class="fc-np-tool-btn" data-np-action="expand-all">Mở hết</button>
          <button type="button" class="fc-np-tool-btn" data-np-action="collapse-all">Thu gọn</button>
          <button type="button" class="fc-np-root-btn" data-np-select="">${esc(rootLabel)}</button>
        </div>
      </div>
      <div class="fc-np-recent-wrap hidden"></div>
      <div class="fc-np-list" role="tree"></div>
    `;

    document.body.appendChild(backdropEl);
    document.body.appendChild(popoverEl);

    st.triggerBtn.classList.add('is-open');
    st.triggerBtn.setAttribute('aria-expanded', 'true');
    activeNodePicker = { selectEl, state: st, triggerBtn: st.triggerBtn, popoverEl, backdropEl };

    renderNodePickerPopoverBody(selectEl, popoverEl);
    positionNodeTreePopover(st.triggerBtn, popoverEl);

    if (typeof root.hardenVietnameseTextInputs === 'function') {
      root.hardenVietnameseTextInputs(popoverEl);
    }

    const searchInput = popoverEl.querySelector('#fc-np-search-input');
    const clearSearchBtn = popoverEl.querySelector('#fc-np-search-clear');
    const onSearchUpdate = () => {
      st.searchQuery = searchInput?.value || '';
      if (clearSearchBtn) clearSearchBtn.classList.toggle('hidden', !st.searchQuery);
      renderNodePickerPopoverBody(selectEl, popoverEl);
    };
    if (searchInput) {
      if (typeof root.bindImeSafeInput === 'function') {
        root.bindImeSafeInput(searchInput, onSearchUpdate, 0);
      } else {
        searchInput.addEventListener('input', onSearchUpdate);
      }
      setTimeout(() => {
        try { searchInput.focus(); } catch {}
      }, 20);
    }

    clearSearchBtn?.addEventListener('click', () => {
      if (searchInput) searchInput.value = '';
      onSearchUpdate();
      searchInput?.focus();
    });

    backdropEl.addEventListener('mousedown', (e) => {
      e.preventDefault();
      closeNodeTreePicker(false);
    });

    popoverEl.addEventListener('click', (e) => {
      const toggleBtn = e.target.closest('[data-np-toggle]');
      if (toggleBtn) {
        e.stopPropagation();
        const tid = toggleBtn.dataset.npToggle;
        if (st.expandedIds.has(tid)) st.expandedIds.delete(tid);
        else st.expandedIds.add(tid);
        renderNodePickerPopoverBody(selectEl, popoverEl);
        return;
      }

      const actionBtn = e.target.closest('[data-np-action]');
      if (actionBtn) {
        e.stopPropagation();
        const act = actionBtn.dataset.npAction;
        if (act === 'expand-all') {
          const allTree = buildPickerTopicTree(
            st.subjectKey,
            st.opts.maxDepth || MAX_TREE_DEPTH,
            Boolean(st.opts.includeHidden),
            Boolean(st.opts.includeExamNodes)
          );
          const collectAll = (arr) => arr.forEach((n) => {
            if (n.children.length) {
              st.expandedIds.add(n.id);
              collectAll(n.children);
            }
          });
          collectAll(allTree);
        } else if (act === 'collapse-all') {
          st.expandedIds.clear();
        }
        renderNodePickerPopoverBody(selectEl, popoverEl);
        return;
      }

      const selBtn = e.target.closest('[data-np-select]');
      if (selBtn) {
        e.stopPropagation();
        selectNodeInPicker(selectEl, selBtn.dataset.npSelect || '');
      }
    });

    // Scroll selected row into view smoothly
    const selectedRow = popoverEl.querySelector('.fc-np-row.is-selected');
    if (selectedRow && typeof selectedRow.scrollIntoView === 'function') {
      selectedRow.scrollIntoView({ block: 'nearest' });
    }
  }

  function ensureNodeTreePickerMounted(selectEl) {
    if (!selectEl) return null;
    let st = nodePickerStateMap.get(selectEl);
    if (st) return st;

    selectEl.classList.add('fc-np-native-select');
    selectEl.setAttribute('aria-hidden', 'true');
    selectEl.tabIndex = -1;

    const wrap = document.createElement('div');
    wrap.className = 'fc-np-wrap';

    const triggerBtn = document.createElement('button');
    triggerBtn.type = 'button';
    triggerBtn.className = 'fc-np-trigger';
    triggerBtn.setAttribute('aria-haspopup', 'dialog');
    triggerBtn.setAttribute('aria-expanded', 'false');
    triggerBtn.innerHTML = `
      <span class="fc-np-trigger-content"></span>
      <span class="fc-np-trigger-actions">
        <span class="fc-np-clear-btn hidden" role="button" tabindex="-1" title="Bỏ chọn (về cấp Môn)" aria-label="Bỏ chọn">✕</span>
        <span class="fc-np-caret" aria-hidden="true">▾</span>
      </span>
    `;
    wrap.appendChild(triggerBtn);
    selectEl.insertAdjacentElement('afterend', wrap);

    st = {
      subjectKey: '',
      selectedNodeId: '',
      opts: {},
      expandedIds: new Set(),
      searchQuery: '',
      wrapEl: wrap,
      triggerBtn
    };
    nodePickerStateMap.set(selectEl, st);

    triggerBtn.addEventListener('click', (e) => {
      const clearHit = e.target.closest('.fc-np-clear-btn');
      if (clearHit) {
        e.stopPropagation();
        selectNodeInPicker(selectEl, '');
        return;
      }
      openNodeTreePicker(selectEl);
    });

    // Clicking the associated <label for="..."> opens the picker
    if (selectEl.id) {
      const lbl = selectEl.closest('.fc-field')?.querySelector(`label[for="${selectEl.id}"]`);
      if (lbl && !lbl.dataset.fcNpBound) {
        lbl.dataset.fcNpBound = '1';
        lbl.addEventListener('click', (e) => {
          e.preventDefault();
          openNodeTreePicker(selectEl);
        });
      }
    }

    return st;
  }

  // Global Esc & resize handler for active FcNodePicker
  if (!root.__fcNodePickerGlobalBound) {
    root.__fcNodePickerGlobalBound = true;
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && activeNodePicker) {
        e.preventDefault();
        e.stopImmediatePropagation();
        closeNodeTreePicker(true);
      }
    }, true);
    root.addEventListener('resize', () => {
      if (activeNodePicker) {
        positionNodeTreePopover(activeNodePicker.triggerBtn, activeNodePicker.popoverEl);
      }
    });
  }

  function populateNodeSelectOptions(selectEl, subjectKey, selectedNodeId, opts = {}) {
    if (!selectEl) return;
    const sub = getSubjectById(subjectKey);
    const maxDepth = opts.maxDepth || MAX_TREE_DEPTH;
    const rootLabel = opts.rootLabel || '— Gắn ở cấp Môn (chung) —';
    const includeHidden = Boolean(opts.includeHidden);
    const includeExamNodes = Boolean(opts.includeExamNodes);
    const hiddenSet = includeHidden ? null : getHiddenNodeSet();
    const items = [];
    if (sub && Array.isArray(sub.topics)) {
      collectFlattenedOptions(sub.topics, 1, items, hiddenSet, includeHidden, false, selectedNodeId, includeExamNodes);
    }
    const filtered = items.filter((it) => it.depth <= maxDepth);
    const html = [
      `<option value="">${esc(rootLabel)}</option>`,
      ...filtered.map((it) => {
        const indent = '\u00A0\u00A0'.repeat(Math.max(0, it.depth - 1));
        const prefix = it.depth > 1 ? '└ ' : '';
        const hiddenTag = it.isHidden ? ' (đang ẩn)' : '';
        return `<option value="${esc(it.id)}">${indent}${prefix}${esc(it.name)} (Tầng ${it.depth})${hiddenTag}</option>`;
      })
    ];
    selectEl.innerHTML = html.join('');
    if (selectedNodeId && filtered.some((it) => it.id === selectedNodeId)) {
      selectEl.value = selectedNodeId;
    } else {
      selectEl.value = '';
    }

    // Mount & sync FcNodePicker tree UI
    const st = ensureNodeTreePickerMounted(selectEl);
    if (st) {
      const subjectChanged = st.subjectKey !== subjectKey;
      st.subjectKey = subjectKey;
      st.selectedNodeId = selectEl.value || '';
      st.opts = {
        maxDepth,
        rootLabel,
        includeHidden,
        includeExamNodes,
        suggestedRecent: Boolean(opts.suggestedRecent),
        promptSelectNode: Boolean(opts.promptSelectNode)
      };
      if (subjectChanged) {
        st.expandedIds.clear();
        st.searchQuery = '';
      }
      updateNodePickerTrigger(selectEl);
      if (activeNodePicker && activeNodePicker.selectEl === selectEl) {
        closeNodeTreePicker(false);
      }
    }
  }

  // ================= NAV BADGE =================
  function refreshDueBadge() {
    const badge = document.getElementById('nav-fc-due-badge');
    const store = getStore();
    const due = store && typeof store.getTotalDueCount === 'function' ? store.getTotalDueCount() : 0;
    if (badge) {
      badge.textContent = String(due);
      badge.classList.toggle('hidden', due <= 0);
      badge.title = due > 0 ? `${due} thẻ Flashcard đến hạn hôm nay` : 'Đã ôn hết thẻ hôm nay';
    }
    const headerPill = document.getElementById('fc-header-due-pill');
    if (headerPill) {
      headerPill.textContent = due > 0 ? `Đến hạn: ${due} thẻ` : '✓ Đã xong hôm nay';
      headerPill.classList.toggle('is-zero', due <= 0);
    }
  }

  // ================= INJECT NAV, VIEW & MODALS =================
  function injectNavAndView() {
    const nav = document.querySelector('.nav-menu');
    const main = document.querySelector('.main-content');
    if (!nav || !main) return false;

    if (!nav.querySelector('[data-tab="flashcards"]')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'nav-item';
      btn.dataset.tab = 'flashcards';
      btn.innerHTML = `
        <span class="nav-icon">🃏</span>
        <span>Flashcard</span>
        <span class="nav-badge is-fc-due hidden" id="nav-fc-due-badge">0</span>
      `;
      const masteryBtn = nav.querySelector('[data-tab="mastery"]');
      if (masteryBtn && masteryBtn.parentNode === nav) {
        masteryBtn.insertAdjacentElement('afterend', btn);
      } else {
        const pomoBtn = nav.querySelector('[data-tab="pomodoro"]');
        if (pomoBtn && pomoBtn.parentNode === nav) nav.insertBefore(btn, pomoBtn);
        else nav.appendChild(btn);
      }
      btn.addEventListener('click', () => {
        document.body.classList.remove('mobile-menu-open');
        if (typeof root.switchTab === 'function') {
          root.switchTab('flashcards');
        }
      });
    }

    if (!document.getElementById('view-flashcards')) {
      const sec = document.createElement('section');
      sec.className = 'view';
      sec.id = 'view-flashcards';
      sec.innerHTML = `
        <header class="view-header fc-view-header">
          <div class="header-left">
            <button type="button" class="fc-mobile-tree-btn" id="btn-fc-open-tree" aria-label="Mở cây bài học">
              ☰ Chọn bài học
            </button>
            <h1>🃏 Flashcard</h1>
            <span class="fc-due-dot-pill is-zero" id="fc-header-due-pill">✓ Đã xong hôm nay</span>
          </div>
          <div class="header-right">
            <button type="button" class="btn-ghost btn-sm" id="btn-fc-header-manage-decks" title="Ẩn/hiện các chuyên đề &amp; bộ đề hiển thị trong Flashcard (không ảnh hưởng bên Chuyên đề)">⚙ Quản lý bộ</button>
            <button type="button" class="btn-ghost btn-sm" id="btn-fc-header-add-node" title="Thêm nhanh bài học / mục nhỏ vào cây Chuyên đề">+ Mục mới</button>
          </div>
        </header>

        <div class="fc-layout">
          <div class="fc-tree-backdrop" id="fc-tree-backdrop"></div>
          <aside class="fc-tree-sidebar" id="fc-tree-sidebar" aria-label="Cây chuyên đề và bài học">
            <div class="fc-tree-mobile-head">
              <span class="fc-tree-mobile-title">📚 Chọn bài học</span>
              <button type="button" class="btn-icon" id="btn-fc-close-tree" aria-label="Đóng">✕</button>
            </div>
            <div class="fc-subject-tabs" id="fc-subject-tabs" role="tablist" aria-label="Chọn môn học"></div>
            <div class="fc-tree-tools">
              <div class="fc-tree-tools-left">
                <button type="button" class="fc-mini-btn" id="btn-fc-expand-all" title="Mở rộng toàn bộ cây">Mở hết</button>
                <button type="button" class="fc-mini-btn" id="btn-fc-collapse-all" title="Thu gọn cây">Thu gọn</button>
              </div>
              <div class="fc-tree-tools-right">
                <button type="button" class="fc-mini-btn" id="btn-fc-manage-decks" title="Quản lý &amp; ẩn các chuyên đề không cần thiết trong Flashcard">⚙ Quản lý bộ</button>
                <button type="button" class="fc-mini-btn is-accent" id="btn-fc-quick-add-node" title="Thêm nhanh mục con vào StudyOSMastery">+ Thêm mục</button>
              </div>
            </div>
            <div class="fc-tree-scroll" id="fc-tree-scroll"></div>
          </aside>

          <div class="fc-workspace-main">
            <div class="fc-branch-card">
              <div class="fc-branch-top">
                <div class="fc-branch-info">
                  <div class="fc-breadcrumb" id="fc-breadcrumb"></div>
                  <div class="fc-branch-title-row">
                    <h2 class="fc-branch-title" id="fc-branch-title">Tất cả thẻ</h2>
                    <label class="fc-desc-toggle" id="fc-desc-toggle-wrap" title="Bao gồm cả thẻ ở các chương, bài học và mục nhỏ con">
                      <input type="checkbox" id="fc-include-desc" checked />
                      <span>Gộp cả mục con</span>
                    </label>
                    <button type="button" class="fc-jump-mastery-btn hidden" id="btn-fc-jump-mastery" title="Mở nhánh này bên tab Chuyên đề &amp; Luyện đề">↗ Mở bên Chuyên đề</button>
                  </div>
                </div>
                <div class="fc-branch-actions">
                  <button type="button" class="fc-act-btn is-study" id="btn-fc-study-due">▶ Ôn đến hạn (<span id="fc-due-btn-cnt">0</span>)</button>
                  <button type="button" class="fc-act-btn is-cram" id="btn-fc-study-cram">🔥 Ôn tự do / Nhồi</button>
                  <button type="button" class="fc-act-btn is-ai" id="btn-fc-open-ai">✨ Tạo từ AI / Prompt</button>
                  <button type="button" class="fc-act-btn is-add" id="btn-fc-add-card">+ Thêm thẻ</button>
                </div>
              </div>
              <div class="fc-kpi-row" id="fc-kpi-row"></div>
            </div>

            <div class="fc-toolbar">
              <div class="fc-toolbar-row">
                <div class="fc-deck-switch" id="fc-deck-switch" role="tablist" aria-label="Lọc bộ thẻ">
                  <button type="button" class="fc-deck-btn active" data-fc-deck="all" role="tab" aria-selected="true">Tất cả</button>
                  <button type="button" class="fc-deck-btn" data-fc-deck="theory" role="tab" aria-selected="false">📘 Lý thuyết</button>
                  <button type="button" class="fc-deck-btn" data-fc-deck="mistake" role="tab" aria-selected="false">⚠️ Lỗi sai</button>
                </div>
                <div class="fc-search-wrap">
                  <span class="fc-search-ico" aria-hidden="true">🔍</span>
                  <input type="text" id="fc-search-input" class="fc-search-input" placeholder="Tìm câu hỏi, công thức, gợi ý, tag..." />
                </div>
              </div>
              <div class="fc-status-chips" id="fc-status-chips">
                <button type="button" class="fc-chip active" data-fc-status="all">Tất cả</button>
                <button type="button" class="fc-chip" data-fc-status="due">Đến hạn</button>
                <button type="button" class="fc-chip" data-fc-status="new">Mới</button>
                <button type="button" class="fc-chip" data-fc-status="forgotten">Đã từng quên</button>
              </div>
            </div>

            <div id="fc-orphan-banner" class="fc-orphan-banner hidden"></div>
            <div class="fc-card-list" id="fc-card-list"></div>
          </div>
        </div>
      `;
      main.appendChild(sec);
    }

    injectModals();

    if (typeof root.hardenVietnameseTextInputs === 'function') {
      root.hardenVietnameseTextInputs(document.getElementById('view-flashcards'));
    }
    if (root.StudyOSMotion && typeof root.StudyOSMotion.initSlidingPills === 'function') {
      root.StudyOSMotion.initSlidingPills('#fc-deck-switch', '.fc-deck-btn');
      root.StudyOSMotion.initSlidingPills('#fc-ai-tab-switch', '.fc-ai-tab-btn');
    }
    return true;
  }

  function injectModals() {
    if (!document.getElementById('modal-fc-editor')) {
      const m = document.createElement('div');
      m.className = 'modal-backdrop hidden';
      m.id = 'modal-fc-editor';
      m.innerHTML = `
        <div class="modal-box fc-editor-box" role="dialog" aria-modal="true" aria-labelledby="fc-editor-title">
          <div class="modal-header">
            <h2 id="fc-editor-title">+ Thêm thẻ Flashcard</h2>
            <button type="button" class="btn-icon" id="btn-fc-editor-close" data-close-modal="modal-fc-editor" aria-label="Đóng">✕</button>
          </div>
          <form id="form-fc-editor" class="modal-body fc-editor-body">
            <div class="fc-field">
              <label>Bộ thẻ</label>
              <div class="fc-deck-radio-row" id="fc-editor-deck-row">
                <button type="button" class="fc-deck-radio-btn active" data-deck="theory">📘 Lý thuyết</button>
                <button type="button" class="fc-deck-radio-btn" data-deck="mistake">⚠️ Lỗi sai hay mắc</button>
              </div>
            </div>

            <div class="fc-form-grid-2">
              <div class="fc-field">
                <label for="fc-ed-subject">Môn học</label>
                <select id="fc-ed-subject"></select>
              </div>
              <div class="fc-field">
                <label for="fc-ed-node">Chuyên đề / Bài học / Mục nhỏ</label>
                <select id="fc-ed-node"></select>
              </div>
            </div>

            <div class="fc-form-grid-2">
              <div class="fc-field">
                <label for="fc-ed-front" id="fc-ed-front-label">Mặt trước — Câu hỏi / Định lý / Công thức</label>
                <textarea id="fc-ed-front" rows="4" placeholder="VD: Nêu **dấu hiệu 2** tìm cực trị hàm số tại $x_0$?"></textarea>
                <div class="fc-img-zone" id="fc-front-img-zone" data-paste-side="front">
                  <div class="fc-img-zone-meta" id="fc-front-img-meta">Ảnh mặt trước: Dán <strong>Ctrl+V</strong> hoặc chọn tệp (tự nén ≤ 800px).</div>
                  <div class="fc-img-zone-btns">
                    <label class="fc-mini-btn" style="cursor:pointer;">
                      📎 Chọn ảnh
                      <input type="file" id="fc-front-img-file" accept="image/*" hidden />
                    </label>
                    <button type="button" class="fc-mini-btn hidden" id="btn-fc-front-img-zoom">🔍 Xem</button>
                    <button type="button" class="fc-mini-btn hidden" id="btn-fc-front-img-remove">✕ Gỡ</button>
                  </div>
                </div>
              </div>

              <div class="fc-field">
                <label for="fc-ed-back" id="fc-ed-back-label">Mặt sau — Đáp án / Cách làm cô đọng</label>
                <textarea id="fc-ed-back" rows="4" placeholder="VD: Nếu $f'(x_0)=0$ và $f''(x_0)>0 \\Rightarrow$ **cực tiểu**..."></textarea>
                <div class="fc-img-zone" id="fc-back-img-zone" data-paste-side="back">
                  <div class="fc-img-zone-meta" id="fc-back-img-meta">Ảnh mặt sau: Dán <strong>Ctrl+V</strong> hoặc chọn tệp (tự nén ≤ 800px).</div>
                  <div class="fc-img-zone-btns">
                    <label class="fc-mini-btn" style="cursor:pointer;">
                      📎 Chọn ảnh
                      <input type="file" id="fc-back-img-file" accept="image/*" hidden />
                    </label>
                    <button type="button" class="fc-mini-btn hidden" id="btn-fc-back-img-zoom">🔍 Xem</button>
                    <button type="button" class="fc-mini-btn hidden" id="btn-fc-back-img-remove">✕ Gỡ</button>
                  </div>
                </div>
              </div>
            </div>

            <div class="fc-form-grid-2">
              <div class="fc-field">
                <label for="fc-ed-hint">Gợi ý (tùy chọn)</label>
                <input type="text" id="fc-ed-hint" placeholder="VD: Xét dấu đạo hàm cấp 2 tại điểm dừng" />
              </div>
              <div class="fc-field">
                <label for="fc-ed-tags">Tags (phân cách bằng dấu phẩy)</label>
                <input type="text" id="fc-ed-tags" placeholder="VD: dao-ham, cuc-tri, cong-thuc" />
              </div>
            </div>

            <div class="fc-preview-panel">
              <div class="fc-preview-title">
                <span>👁 Xem trước trực tiếp (KaTeX)</span>
                <span style="font-size:10.5px;color:var(--text-dim);font-weight:500;">Hỗ trợ $...$, $$...$$, **đậm**, *nghiêng*</span>
              </div>
              <div class="fc-preview-grid">
                <div class="fc-preview-box">
                  <div class="fc-face-label" id="fc-prev-front-label" style="margin-bottom:4px;">Mặt trước</div>
                  <div class="fc-face-text" id="fc-prev-front"></div>
                </div>
                <div class="fc-preview-box">
                  <div class="fc-face-label" id="fc-prev-back-label" style="margin-bottom:4px;">Mặt sau</div>
                  <div class="fc-face-text" id="fc-prev-back"></div>
                </div>
              </div>
            </div>

            <div class="modal-footer" style="padding:10px 0 0 0;">
              <button type="button" class="btn-danger hidden" id="btn-fc-editor-delete">🗑 Xóa thẻ</button>
              <div class="modal-footer-right">
                <button type="button" class="btn-ghost" id="btn-fc-editor-cancel">Hủy</button>
                <button type="submit" class="btn-primary" id="btn-fc-editor-save">💾 Lưu thẻ</button>
              </div>
            </div>
          </form>
        </div>
      `;
      document.body.appendChild(m);
    }

    if (!document.getElementById('modal-fc-quick-node')) {
      const m = document.createElement('div');
      m.className = 'modal-backdrop hidden';
      m.id = 'modal-fc-quick-node';
      m.innerHTML = `
        <div class="modal-box fc-small-modal-box" role="dialog" aria-modal="true" aria-labelledby="fc-qn-title">
          <div class="modal-header">
            <h2 id="fc-qn-title">+ Thêm nhanh mục học</h2>
            <button type="button" class="btn-icon" id="btn-fc-qn-close" data-close-modal="modal-fc-quick-node" aria-label="Đóng">✕</button>
          </div>
          <form id="form-fc-quick-node" class="modal-body" style="display:flex;flex-direction:column;gap:11px;">
            <p style="font-size:12px;color:var(--text-muted);line-height:1.45;">
              Mục mới sẽ được ghi thẳng vào cây 4 tầng bên tab <strong>Chuyên đề &amp; Luyện đề</strong> (dùng chung 100%).
            </p>
            <div class="fc-field">
              <label for="fc-qn-subject">Môn học</label>
              <select id="fc-qn-subject"></select>
            </div>
            <div class="fc-field">
              <label for="fc-qn-parent">Đặt bên trong mục cha (tối đa Tầng 3)</label>
              <select id="fc-qn-parent"></select>
            </div>
            <div class="fc-field">
              <label for="fc-qn-name">Tên chuyên đề / bài học / mục nhỏ</label>
              <input type="text" id="fc-qn-name" placeholder="VD: Dấu hiệu 2 tìm cực trị" required />
            </div>
            <div class="modal-footer" style="padding:8px 0 0 0;">
              <div class="modal-footer-right">
                <button type="button" class="btn-ghost" id="btn-fc-qn-cancel">Hủy</button>
                <button type="submit" class="btn-primary">+ Tạo mục &amp; chọn</button>
              </div>
            </div>
          </form>
        </div>
      `;
      document.body.appendChild(m);
    }

    if (!document.getElementById('modal-fc-move-orphan')) {
      const m = document.createElement('div');
      m.className = 'modal-backdrop hidden';
      m.id = 'modal-fc-move-orphan';
      m.innerHTML = `
        <div class="modal-box fc-small-modal-box" role="dialog" aria-modal="true" aria-labelledby="fc-mv-title">
          <div class="modal-header">
            <h2 id="fc-mv-title">↗ Dời thẻ sang nhánh khác</h2>
            <button type="button" class="btn-icon" id="btn-fc-mv-close" data-close-modal="modal-fc-move-orphan" aria-label="Đóng">✕</button>
          </div>
          <form id="form-fc-move-orphan" class="modal-body" style="display:flex;flex-direction:column;gap:11px;">
            <div id="fc-mv-card-preview" style="font-size:12.5px;color:var(--text-muted);background:var(--bg-root);border:1px solid var(--border);border-radius:9px;padding:8px 10px;line-height:1.45;overflow-wrap:anywhere;"></div>
            <div class="fc-field">
              <label for="fc-mv-subject">Môn học đích</label>
              <select id="fc-mv-subject"></select>
            </div>
            <div class="fc-field">
              <label for="fc-mv-node">Nhánh đích</label>
              <select id="fc-mv-node"></select>
            </div>
            <div class="modal-footer" style="padding:8px 0 0 0;">
              <div class="modal-footer-right">
                <button type="button" class="btn-ghost" id="btn-fc-mv-cancel">Hủy</button>
                <button type="submit" class="btn-primary">↗ Dời thẻ</button>
              </div>
            </div>
          </form>
        </div>
      `;
      document.body.appendChild(m);
    }

    if (!document.getElementById('modal-fc-img-preview')) {
      const m = document.createElement('div');
      m.className = 'modal-backdrop hidden';
      m.id = 'modal-fc-img-preview';
      m.innerHTML = `
        <div class="modal-box fc-img-modal-box" role="dialog" aria-modal="true" aria-label="Xem ảnh phóng to">
          <div class="modal-header">
            <h2 id="fc-img-preview-title">Ảnh minh họa</h2>
            <button type="button" class="btn-icon" id="btn-fc-img-preview-close" data-close-modal="modal-fc-img-preview" aria-label="Đóng">✕</button>
          </div>
          <div class="modal-body fc-img-modal-body">
            <img id="fc-img-preview-el" alt="Ảnh minh họa Flashcard" />
          </div>
        </div>
      `;
      document.body.appendChild(m);
    }

    if (!document.getElementById('modal-fc-study')) {
      const m = document.createElement('div');
      m.className = 'modal-backdrop hidden';
      m.id = 'modal-fc-study';
      m.innerHTML = `
        <div class="modal-box fc-study-box" tabindex="-1" role="dialog" aria-modal="true" aria-label="Phiên học Flashcard">
          <header class="fc-study-header">
            <div class="fc-study-head-left">
              <span class="fc-study-mode-pill is-sm2" id="fc-study-mode-pill">SM-2</span>
              <div class="fc-study-title-wrap">
                <h2 class="fc-study-branch" id="fc-study-branch">Đang ôn</h2>
              </div>
            </div>
            <div class="fc-study-head-right">
              <span class="fc-study-counter" id="fc-study-counter">0 / 0</span>
              <button type="button" class="fc-mini-btn hidden" id="btn-fc-study-cram-toggle" title="Tùy chọn Ôn tự do / Nhồi">⚙ Tùy chọn</button>
              <button type="button" class="fc-mini-btn hidden" id="btn-fc-study-edit" title="Sửa thẻ hiện tại (E)">✎ Sửa</button>
              <button type="button" class="btn-icon" id="btn-fc-study-close" data-close-modal="modal-fc-study" title="Đóng phiên học (Esc)" aria-label="Đóng">✕</button>
            </div>
          </header>

          <div class="fc-study-progress-track" aria-hidden="true">
            <div class="fc-study-progress-fill" id="fc-study-progress-fill" style="width:0%;"></div>
          </div>

          <div class="fc-cram-inline-bar hidden" id="fc-study-cram-bar"></div>

          <div class="modal-body fc-study-body" id="fc-study-stage"></div>
        </div>
      `;
      document.body.appendChild(m);
    }

    if (!document.getElementById('modal-fc-ai-hub')) {
      const m = document.createElement('div');
      m.className = 'modal-backdrop hidden';
      m.id = 'modal-fc-ai-hub';
      m.innerHTML = `
        <div class="modal-box fc-ai-box" role="dialog" aria-modal="true" aria-labelledby="fc-ai-title">
          <header class="fc-ai-header">
            <div class="fc-ai-head-left">
              <h2 id="fc-ai-title">✨ Trợ lý AI &amp; Nhập JSON Flashcard</h2>
              <div class="fc-ai-tab-switch" id="fc-ai-tab-switch" role="tablist" aria-label="Chọn chế độ AI Flashcard">
                <button type="button" class="fc-ai-tab-btn active" data-ai-tab="prompt" role="tab" aria-selected="true">✨ Tạo Prompt cho AI Agent</button>
                <button type="button" class="fc-ai-tab-btn" data-ai-tab="import" role="tab" aria-selected="false">📥 Dán JSON từ AI &amp; Xem trước</button>
              </div>
            </div>
            <button type="button" class="btn-icon" id="btn-fc-ai-close" data-close-modal="modal-fc-ai-hub" aria-label="Đóng">✕</button>
          </header>

          <div class="modal-body fc-ai-body">
            <!-- TAB 1: PROMPT BUILDER -->
            <section class="fc-ai-pane" id="fc-ai-pane-prompt" role="tabpanel">
              <div class="fc-ai-section">
                <div class="fc-ai-sec-head">
                  <span class="fc-ai-sec-title">1. Ngữ cảnh bài học (tự điền từ cây 4 tầng, có thể sửa tay)</span>
                </div>
                <div class="fc-ai-ctx-grid">
                  <div class="fc-field">
                    <label for="fc-ai-ctx-subject">Môn học</label>
                    <input type="text" id="fc-ai-ctx-subject" placeholder="VD: Toán TN" />
                  </div>
                  <div class="fc-field">
                    <label for="fc-ai-ctx-topic">Chuyên đề (Tầng 1)</label>
                    <input type="text" id="fc-ai-ctx-topic" placeholder="VD: Ứng dụng đạo hàm" />
                  </div>
                  <div class="fc-field">
                    <label for="fc-ai-ctx-chapter">Chương / Phần (Tầng 2)</label>
                    <input type="text" id="fc-ai-ctx-chapter" placeholder="VD: Cực trị hàm số" />
                  </div>
                  <div class="fc-field">
                    <label for="fc-ai-ctx-lesson">Bài học (Tầng 3)</label>
                    <input type="text" id="fc-ai-ctx-lesson" placeholder="VD: Điều kiện cần &amp; đủ" />
                  </div>
                  <div class="fc-field fc-ai-ctx-span">
                    <label for="fc-ai-ctx-subtopic">Mục nhỏ (Tầng 4 — tùy chọn)</label>
                    <input type="text" id="fc-ai-ctx-subtopic" placeholder="Để trống nếu muốn AI tự chia mục nhỏ" />
                  </div>
                </div>
              </div>

              <div class="fc-ai-section">
                <div class="fc-ai-sec-head">
                  <span class="fc-ai-sec-title">2. Nguồn tài liệu đầu vào</span>
                </div>
                <div class="fc-ai-source-grid" id="fc-ai-source-grid">
                  <button type="button" class="fc-ai-source-card active" data-ai-source="image">
                    <span class="fc-ai-src-ico">📸</span>
                    <span class="fc-ai-src-body">
                      <strong>Ảnh chụp vở / SGK / Slide</strong>
                      <small>OCR kỹ công thức, BBT, ĐKXĐ, chú thích viết tay / bôi đỏ bên lề.</small>
                    </span>
                  </button>
                  <button type="button" class="fc-ai-source-card" data-ai-source="video">
                    <span class="fc-ai-src-ico">🎬</span>
                    <span class="fc-ai-src-body">
                      <strong>Video bài giảng / Transcript / Ghi chú dài</strong>
                      <small>Lọc ý cốt lõi, bỏ lời dẫn thừa, tách câu "hay sai / lưu ý" thành thẻ lỗi sai.</small>
                    </span>
                  </button>
                  <button type="button" class="fc-ai-source-card" data-ai-source="mistake">
                    <span class="fc-ai-src-ico">📝</span>
                    <span class="fc-ai-src-body">
                      <strong>Ảnh bài làm bị sai / Đề kiểm tra</strong>
                      <small>Bắt đúng nguyên nhân sai và lập cặp Bẫy dễ sai → Cách tránh &amp; làm đúng.</small>
                    </span>
                  </button>
                </div>
              </div>

              <div class="fc-ai-opts-split">
                <div class="fc-ai-section">
                  <div class="fc-ai-sec-head">
                    <span class="fc-ai-sec-title">3. Loại bộ thẻ cần tạo</span>
                  </div>
                  <div class="fc-ai-seg-row" id="fc-ai-deck-mode-row">
                    <button type="button" class="fc-ai-seg-btn active" data-ai-deck-mode="theory">📘 Chỉ Lý thuyết</button>
                    <button type="button" class="fc-ai-seg-btn" data-ai-deck-mode="mistake">⚠️ Chỉ Lỗi sai</button>
                    <button type="button" class="fc-ai-seg-btn" data-ai-deck-mode="both">✨ Cả 2 bộ</button>
                  </div>
                </div>

                <div class="fc-ai-section">
                  <div class="fc-ai-sec-head">
                    <span class="fc-ai-sec-title">4. Mức độ chi tiết</span>
                  </div>
                  <div class="fc-ai-seg-row" id="fc-ai-detail-row">
                    <button type="button" class="fc-ai-seg-btn active" data-ai-detail="concise">Cô đọng công thức</button>
                    <button type="button" class="fc-ai-seg-btn" data-ai-detail="standard">Chuẩn HSG / TN</button>
                    <button type="button" class="fc-ai-seg-btn" data-ai-detail="deep">Phân tích sâu bẫy</button>
                  </div>
                </div>
              </div>

              <div class="fc-ai-section">
                <div class="fc-ai-sec-head">
                  <span class="fc-ai-sec-title">5. Tùy chọn nâng cao</span>
                </div>
                <div class="fc-ai-adv-row">
                  <div class="fc-ai-count-group">
                    <span class="fc-ai-mini-lbl">Số thẻ gợi ý</span>
                    <div class="fc-ai-count-chips" id="fc-ai-count-chips">
                      <button type="button" class="fc-ai-chip active" data-ai-count="auto">Tự động</button>
                      <button type="button" class="fc-ai-chip" data-ai-count="5">5</button>
                      <button type="button" class="fc-ai-chip" data-ai-count="10">10</button>
                      <button type="button" class="fc-ai-chip" data-ai-count="15">15</button>
                      <button type="button" class="fc-ai-chip" data-ai-count="20">20</button>
                      <input type="number" id="fc-ai-count-custom" class="fc-ai-count-input" min="1" max="50" placeholder="Số khác" aria-label="Số thẻ tùy chỉnh" />
                    </div>
                  </div>
                  <label class="fc-ai-check">
                    <input type="checkbox" id="fc-ai-auto-subtopic" checked />
                    <span>Cho phép AI tự chia mục nhỏ (<code>subtopic</code>)</span>
                  </label>
                </div>
                <div class="fc-field" style="margin-top:8px;">
                  <label for="fc-ai-extra-note">Ghi chú thêm cho AI (tùy chọn)</label>
                  <textarea id="fc-ai-extra-note" rows="2" placeholder="VD: Tập trung phần tham số m, nhấn mạnh lỗi quên kiểm tra điều kiện xác định..."></textarea>
                </div>
              </div>

              <div class="fc-ai-section fc-ai-prompt-wrap">
                <div class="fc-ai-sec-head">
                  <span class="fc-ai-sec-title">👁 Xem trước Prompt (cập nhật trực tiếp)</span>
                  <div class="fc-ai-preview-actions">
                    <span class="fc-ai-char-cnt" id="fc-ai-prompt-chars">0 ký tự</span>
                    <button type="button" class="fc-mini-btn" id="btn-fc-ai-go-import">Đã có JSON → Tab Nhập</button>
                    <button type="button" class="fc-act-btn is-ai" id="btn-fc-ai-copy-prompt">📋 Copy Prompt (1 chạm)</button>
                  </div>
                </div>
                <textarea id="fc-ai-prompt-preview" class="fc-ai-prompt-pre" readonly rows="11" spellcheck="false" aria-label="Nội dung Prompt sinh ra"></textarea>
              </div>
            </section>

            <!-- TAB 2: IMPORT JSON & PREVIEW -->
            <section class="fc-ai-pane hidden" id="fc-ai-pane-import" role="tabpanel">
              <div class="fc-ai-section">
                <div class="fc-ai-sec-head">
                  <span class="fc-ai-sec-title">1. Vị trí lưu vào cây Chuyên đề 4 tầng</span>
                </div>
                <div class="fc-form-grid-2">
                  <div class="fc-field">
                    <label for="fc-ai-imp-subject">Môn học đích</label>
                    <select id="fc-ai-imp-subject"></select>
                  </div>
                  <div class="fc-field">
                    <label for="fc-ai-imp-node">Nhánh mặc định</label>
                    <select id="fc-ai-imp-node"></select>
                  </div>
                </div>
                <label class="fc-ai-check" style="margin-top:8px;">
                  <input type="checkbox" id="fc-ai-imp-auto-subtopic" checked />
                  <span>Tự tạo <strong>Mục nhỏ (subtopic)</strong> con bên Chuyên đề nếu chưa có (tối đa Tầng 4)</span>
                </label>
                <div class="fc-ai-depth-note hidden" id="fc-ai-imp-depth-note"></div>
              </div>

              <div class="fc-ai-section">
                <div class="fc-ai-sec-head">
                  <span class="fc-ai-sec-title">2. Dán kết quả JSON từ AI (chịu được văn bản thừa &amp; lỗi backslash LaTeX đơn)</span>
                  <div class="fc-ai-tool-row">
                    <button type="button" class="fc-mini-btn" id="btn-fc-ai-paste">📋 Dán nhanh</button>
                    <button type="button" class="fc-mini-btn is-accent" id="btn-fc-ai-sample">🧪 Nạp mẫu thử</button>
                    <button type="button" class="fc-mini-btn" id="btn-fc-ai-clear">✕ Xóa ô</button>
                  </div>
                </div>
                <textarea id="fc-ai-json-input" class="fc-ai-json-input" rows="6" spellcheck="false" placeholder='Dán nguyên văn câu trả lời của AI (có thể kèm chữ thừa hoặc khối \`\`\`json ... \`\`\`) rồi bấm Phân tích & Xem trước...'></textarea>
                <div class="fc-ai-parse-bar">
                  <button type="button" class="fc-act-btn is-study" id="btn-fc-ai-parse">🔍 Phân tích &amp; Xem trước</button>
                  <span class="fc-ai-parse-hint">Tự động nhận diện công thức KaTeX và cảnh báo thẻ trùng lặp trong môn học.</span>
                </div>
              </div>

              <div id="fc-ai-parse-banners" class="fc-ai-banners"></div>

              <div id="fc-ai-preview-wrap" class="fc-ai-section hidden">
                <div class="fc-ai-preview-toolbar">
                  <div class="fc-ai-preview-stats" id="fc-ai-preview-stats"></div>
                  <div class="fc-ai-tool-row">
                    <button type="button" class="fc-mini-btn" id="btn-fc-ai-sel-all">Chọn tất cả</button>
                    <button type="button" class="fc-mini-btn" id="btn-fc-ai-sel-none">Bỏ chọn</button>
                    <button type="button" class="fc-mini-btn" id="btn-fc-ai-desel-dup">Bỏ chọn thẻ trùng</button>
                  </div>
                </div>
                <div id="fc-ai-preview-list" class="fc-ai-preview-list"></div>
              </div>
            </section>
          </div>

          <footer class="fc-ai-footer">
            <div class="fc-ai-footer-left" id="fc-ai-footer-info">
              Sẵn sàng tạo Prompt chuẩn JSON + KaTeX.
            </div>
            <div class="fc-ai-footer-right">
              <button type="button" class="btn-ghost" id="btn-fc-ai-cancel">Đóng</button>
              <button type="button" class="fc-act-btn is-ai" id="btn-fc-ai-footer-copy">📋 Copy Prompt</button>
              <button type="button" class="fc-act-btn is-add hidden" id="btn-fc-ai-save-batch" disabled>💾 Lưu 0 thẻ vào Kho Flashcard</button>
            </div>
          </footer>
        </div>
      `;
      document.body.appendChild(m);
    }

    if (!document.getElementById('modal-fc-manage-decks')) {
      const m = document.createElement('div');
      m.className = 'modal-backdrop hidden';
      m.id = 'modal-fc-manage-decks';
      m.innerHTML = `
        <div class="modal-box fc-md-box" role="dialog" aria-modal="true" aria-labelledby="fc-md-title">
          <div class="modal-header">
            <h2 id="fc-md-title">⚙ Quản lý bộ Flashcard</h2>
            <button type="button" class="btn-icon" id="btn-fc-md-close" data-close-modal="modal-fc-manage-decks" aria-label="Đóng">✕</button>
          </div>
          <div class="modal-body fc-md-body">
            <div class="fc-md-note">
              Ẩn / bỏ chọn chuyên đề ở đây chỉ <strong>lọc gọn tab Flashcard</strong> — toàn bộ dữ liệu bên tab <strong>Chuyên đề &amp; Luyện đề</strong> (và các thẻ đã tạo) đều được giữ nguyên an toàn.
            </div>
            <div class="fc-md-subjects" id="fc-md-subjects" role="tablist" aria-label="Chọn môn học"></div>
            <div class="fc-md-toolbar">
              <div class="fc-md-filters" id="fc-md-filters">
                <button type="button" class="fc-chip active" data-md-filter="all">Tất cả</button>
                <button type="button" class="fc-chip" data-md-filter="visible">Đang hiện</button>
                <button type="button" class="fc-chip" data-md-filter="hidden">Đã ẩn <span id="fc-md-hidden-cnt">0</span></button>
              </div>
              <div class="fc-search-wrap fc-md-search-wrap">
                <span class="fc-search-ico" aria-hidden="true">🔍</span>
                <input type="text" id="fc-md-search" class="fc-search-input" placeholder="Tìm chuyên đề / bộ đề..." />
              </div>
            </div>
            <div class="fc-md-quick-bar">
              <button type="button" class="fc-mini-btn" id="btn-fc-md-hide-exams" title="Ẩn nhanh mọi Bộ đề thi / Đề lẻ của môn này khỏi Flashcard">🙈 Ẩn bộ đề thi</button>
              <button type="button" class="fc-mini-btn" id="btn-fc-md-unhide-all" title="Hiện lại tất cả chuyên đề đang ẩn của môn này">👁 Hiện lại tất cả</button>
              <button type="button" class="fc-mini-btn is-accent" id="btn-fc-md-add-node">+ Thêm mục mới</button>
            </div>
            <div class="fc-md-list" id="fc-md-list" role="group" aria-label="Danh sách chuyên đề"></div>
          </div>
          <div class="modal-footer fc-md-footer">
            <span class="fc-md-summary" id="fc-md-summary">Đang tải...</span>
            <div class="modal-footer-right">
              <button type="button" class="btn-primary" id="btn-fc-md-done">Xong</button>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(m);
    }
  }

  // ================= RENDER: SUBJECT TABS & 4-LEVEL TREE =================
  function renderSubjectTabs() {
    const wrap = document.getElementById('fc-subject-tabs');
    if (!wrap) return;
    const subjects = getSubjectsList();
    const store = getStore();
    if (!subjects.some((s) => s.id === ui.subjectKey) && subjects[0]) {
      ui.subjectKey = subjects[0].id;
    }

    wrap.innerHTML = subjects.map((sub) => {
      const isActive = sub.id === ui.subjectKey;
      const cnt = store ? store.listCards({ subjectKey: sub.id, includeDescendants: false }).length : 0;
      const color = sub.color || '#9f85f7';
      return `
        <button type="button"
                class="fc-sub-tab ${isActive ? 'active' : ''}"
                style="--fc-sub-color:${esc(color)};"
                data-fc-sub="${esc(sub.id)}"
                role="tab"
                aria-selected="${isActive ? 'true' : 'false'}">
          <span class="fc-sub-dot"></span>
          <span class="fc-sub-name">${esc(sub.name)}</span>
          <span class="fc-sub-cnt">${cnt}</span>
        </button>
      `;
    }).join('');
  }

  function renderTreeSidebar() {
    const scroll = document.getElementById('fc-tree-scroll');
    if (!scroll) return;
    const sub = getSubjectById(ui.subjectKey);
    if (!sub) {
      scroll.innerHTML = '<div class="fc-tree-empty">Chưa có dữ liệu môn học từ StudyOSMastery.</div>';
      return;
    }
    const idx = buildSubjectIndex(sub);
    const hiddenSet = getHiddenNodeSet();
    const { directHidden } = countHiddenInSubject(sub, hiddenSet);

    // If selected node no longer exists or is hidden, fall back to root gracefully
    if (ui.nodeId && ui.nodeId !== ORPHAN_NODE_ID && (!idx.allIds.has(ui.nodeId) || isNodeOrAncestorHidden(ui.nodeId, idx, hiddenSet))) {
      ui.nodeId = '';
    }

    const { statsById, rootStats, orphanCount } = computeTreeCountsForSubject(sub, idx);
    const rows = [];

    // Subject root row
    const rootBadges = buildTreeBadgesHtml(rootStats.theory, rootStats.mistake, rootStats.due);
    rows.push(`
      <div class="fc-tree-row is-root-row ${ui.nodeId === '' ? 'active' : ''}"
           data-fc-node-id=""
           role="treeitem"
           aria-selected="${ui.nodeId === '' ? 'true' : 'false'}">
        <span class="fc-sub-dot" style="background:${esc(sub.color || '#9f85f7')};margin:0 4px;"></span>
        <span class="fc-tree-label">Tất cả ${esc(sub.name)}</span>
        <span class="fc-tree-badges">${rootBadges}</span>
      </div>
    `);

    let visibleTopCount = 0;
    function renderNode(node, depth) {
      if (!node || !node.id || hiddenSet.has(node.id)) return;
      if (depth === 1) visibleTopCount += 1;
      const children = Array.isArray(node.subtopics)
        ? node.subtopics.filter((c) => c && c.id && !hiddenSet.has(c.id))
        : [];
      const hasChildren = children.length > 0;
      const isExpanded = hasChildren && ui.expandedNodeIds.has(node.id);
      const isActive = ui.nodeId === node.id;
      const st = statsById.get(node.id) || { theory: 0, mistake: 0, due: 0, total: 0 };

      const guides = [];
      for (let g = 1; g < depth; g++) {
        guides.push(`<span class="fc-tree-guide g-${Math.min(g, 3)}"></span>`);
      }

      const caretHtml = hasChildren
        ? `<button type="button" class="fc-tree-caret" data-fc-caret="${esc(node.id)}" aria-label="${isExpanded ? 'Thu gọn' : 'Mở rộng'}">${isExpanded ? '▾' : '▸'}</button>`
        : `<span class="fc-tree-caret is-leaf">•</span>`;

      rows.push(`
        <div class="fc-tree-row depth-${depth} ${isActive ? 'active' : ''}"
             data-fc-node-id="${esc(node.id)}"
             role="treeitem"
             aria-selected="${isActive ? 'true' : 'false'}"
             title="${esc(node.name)}">
          ${guides.length ? `<span class="fc-tree-guides">${guides.join('')}</span>` : ''}
          ${caretHtml}
          <span class="fc-tree-label">${esc(node.name)}</span>
          <span class="fc-tree-badges">${buildTreeBadgesHtml(st.theory, st.mistake, st.due)}</span>
          <button type="button" class="fc-tree-hide-btn" data-fc-hide-node="${esc(node.id)}" title="Ẩn khỏi Flashcard (vẫn giữ bên Chuyên đề)" aria-label="Ẩn ${esc(node.name)} khỏi Flashcard">×</button>
        </div>
      `);

      if (hasChildren && isExpanded) {
        children.forEach((child) => renderNode(child, depth + 1));
      }
    }

    if (Array.isArray(sub.topics) && sub.topics.length) {
      sub.topics.forEach((t) => renderNode(t, 1));
      if (visibleTopCount === 0) {
        rows.push('<div class="fc-tree-empty">Tất cả chuyên đề của môn này đang được ẩn khỏi Flashcard. Bấm <strong>⚙ Quản lý bộ</strong> để hiện lại.</div>');
      }
    } else {
      rows.push('<div class="fc-tree-empty">Môn này chưa có chuyên đề nào. Bấm <strong>+ Thêm mục</strong> để tạo.</div>');
    }

    // Special orphan row (only shown when orphan cards exist in this subject)
    if (orphanCount > 0) {
      rows.push(`
        <div class="fc-tree-row is-orphan-row ${ui.nodeId === ORPHAN_NODE_ID ? 'active' : ''}"
             data-fc-node-id="${ORPHAN_NODE_ID}"
             role="treeitem"
             aria-selected="${ui.nodeId === ORPHAN_NODE_ID ? 'true' : 'false'}"
             title="Các thẻ có mục cũ đã bị xóa bên Chuyên đề">
          <span style="margin:0 4px;font-size:13px;">📦</span>
          <span class="fc-tree-label">Thẻ chưa gắn mục</span>
          <span class="fc-tree-badges"><span class="fc-tbadge is-orphan">${orphanCount}</span></span>
        </div>
      `);
    } else if (ui.nodeId === ORPHAN_NODE_ID) {
      ui.nodeId = '';
    }

    if (directHidden > 0) {
      rows.push(`
        <button type="button" class="fc-tree-hidden-note" id="btn-fc-tree-manage-hidden" title="Mở Quản lý bộ Flashcard để xem hoặc hiện lại">
          <span>🙈 Đang ẩn ${directHidden} mục (giữ nguyên bên Chuyên đề)</span>
          <strong>Quản lý</strong>
        </button>
      `);
    }

    scroll.innerHTML = rows.join('');
  }

  function buildTreeBadgesHtml(theory, mistake, due) {
    const out = [];
    if (theory > 0) out.push(`<span class="fc-tbadge is-theory" title="${theory} thẻ Lý thuyết">${theory}</span>`);
    if (mistake > 0) out.push(`<span class="fc-tbadge is-mistake" title="${mistake} thẻ Lỗi sai">${mistake}</span>`);
    if (due > 0) out.push(`<span class="fc-tbadge is-due" title="${due} thẻ đến hạn hôm nay"></span>`);
    return out.join('');
  }

  // ================= RENDER: HEADER, KPI, CARDS =================
  function renderBranchHeaderAndKpis() {
    const store = getStore();
    const sub = getSubjectById(ui.subjectKey);
    const bcEl = document.getElementById('fc-breadcrumb');
    const titleEl = document.getElementById('fc-branch-title');
    const descWrap = document.getElementById('fc-desc-toggle-wrap');
    const descCb = document.getElementById('fc-include-desc');
    const kpiEl = document.getElementById('fc-kpi-row');
    const dueBtnCnt = document.getElementById('fc-due-btn-cnt');
    const orphanBanner = document.getElementById('fc-orphan-banner');

    if (!sub || !store) return;
    const idx = buildSubjectIndex(sub);

    const crumbs = [`<span class="fc-bc-sub" style="color:${esc(sub.color || '#9f85f7')};">${esc(sub.name)}</span>`];
    let branchTitle = `Tất cả ${sub.name}`;
    let showDescToggle = true;

    if (ui.nodeId === ORPHAN_NODE_ID) {
      crumbs.push('<span class="fc-bc-sep">›</span><span>📦 Thẻ chưa gắn mục</span>');
      branchTitle = '📦 Thẻ chưa gắn mục';
      showDescToggle = false;
    } else if (ui.nodeId && idx.pathNamesById.has(ui.nodeId)) {
      const names = idx.pathNamesById.get(ui.nodeId);
      names.forEach((n) => crumbs.push(`<span class="fc-bc-sep">›</span><span>${esc(n)}</span>`));
      branchTitle = names[names.length - 1];
    }

    const jumpMasteryBtn = document.getElementById('btn-fc-jump-mastery');
    const canJumpMastery = Boolean(ui.nodeId && ui.nodeId !== ORPHAN_NODE_ID && idx.pathNamesById.has(ui.nodeId));
    if (bcEl) bcEl.innerHTML = crumbs.join('');
    if (titleEl) titleEl.textContent = branchTitle;
    if (descWrap) descWrap.classList.toggle('hidden', !showDescToggle);
    if (descCb) descCb.checked = Boolean(ui.includeDescendants);
    if (jumpMasteryBtn) jumpMasteryBtn.classList.toggle('hidden', !canJumpMastery);

    const stats = store.getBranchStats(sub.id, ui.nodeId, {
      includeDescendants: ui.includeDescendants,
      deckType: 'all',
      orphansOnly: ui.nodeId === ORPHAN_NODE_ID
    });
    const streak = store.getStreak();

    if (dueBtnCnt) dueBtnCnt.textContent = String(stats.dueCount);

    if (kpiEl) {
      kpiEl.innerHTML = `
        <div class="fc-kpi-pill">
          <span class="fc-kpi-label">Tổng thẻ</span>
          <span class="fc-kpi-val">${stats.total}</span>
        </div>
        <div class="fc-kpi-pill is-due">
          <span class="fc-kpi-label">Đến hạn</span>
          <span class="fc-kpi-val">${stats.dueCount}</span>
        </div>
        <div class="fc-kpi-pill is-theory">
          <span class="fc-kpi-label">📘 Lý thuyết</span>
          <span class="fc-kpi-val">${stats.theoryCount}</span>
        </div>
        <div class="fc-kpi-pill is-mistake">
          <span class="fc-kpi-label">⚠️ Lỗi sai</span>
          <span class="fc-kpi-val">${stats.mistakeCount}</span>
        </div>
        <div class="fc-kpi-pill is-mastered">
          <span class="fc-kpi-label">Đã vững</span>
          <span class="fc-kpi-val">${stats.masteredCount}</span>
        </div>
        <div class="fc-kpi-pill is-streak">
          <span class="fc-kpi-label">🔥 Streak</span>
          <span class="fc-kpi-val">${streak.current}n</span>
        </div>
      `;
    }

    if (orphanBanner) {
      if (ui.nodeId === ORPHAN_NODE_ID && stats.total > 0) {
        orphanBanner.classList.remove('hidden');
        orphanBanner.innerHTML = `
          <span>📦 Các thẻ này không còn gắn với mục nào trong cây <strong>${esc(sub.name)}</strong> (do mục cũ đã bị xóa bên Chuyên đề). Hãy bấm <strong>↗ Dời mục</strong> trên từng thẻ để xếp lại gọn gàng.</span>
        `;
      } else {
        orphanBanner.classList.add('hidden');
        orphanBanner.innerHTML = '';
      }
    }
  }

  function getFilteredCards() {
    const store = getStore();
    if (!store) return [];
    const today = store.getTodayISO();
    const list = store.listCards({
      subjectKey: ui.subjectKey,
      nodeId: ui.nodeId,
      includeDescendants: ui.includeDescendants,
      deckType: ui.deckFilter,
      orphansOnly: ui.nodeId === ORPHAN_NODE_ID,
      search: ui.searchQuery,
      todayISO: today
    });
    if (ui.statusFilter === 'due') {
      return list.filter((c) => store.isCardDue(c, today));
    }
    if (ui.statusFilter === 'new') {
      return list.filter((c) => store.isCardNew(c));
    }
    if (ui.statusFilter === 'forgotten' || ui.statusFilter === 'weak') {
      return list.filter((c) => isEverForgottenCard(c, store));
    }
    return list;
  }

  function buildStatusBadge(card, store, today, isOrphan) {
    const lapses = Number(card?.srs?.lapses || 0);
    let statusHtml = '';
    if (store.isCardNew(card)) {
      statusHtml = lapses > 0
        ? `<span class="fc-pill is-forgot">Quên (${lapses})</span>`
        : '<span class="fc-pill is-new">Mới</span>';
    } else if (store.isCardDue(card, today)) {
      statusHtml = lapses > 0
        ? '<span class="fc-pill is-forgot">Quên · Đến hạn</span>'
        : '<span class="fc-pill is-due">Đến hạn</span>';
    } else {
      const nextLbl = store.formatIntervalLabel(card.srs.interval || 1);
      statusHtml = `<span class="fc-pill is-remembered">Nhớ · ${esc(nextLbl)}</span>`;
    }
    if (isOrphan) {
      return `${statusHtml}<span class="fc-pill is-orphan">📦 Chưa gắn mục</span>`;
    }
    return statusHtml;
  }

  function renderCardList() {
    const listEl = document.getElementById('fc-card-list');
    const store = getStore();
    if (!listEl || !store) return;

    const sub = getSubjectById(ui.subjectKey);
    const idx = sub ? buildSubjectIndex(sub) : { allIds: new Set(), pathNamesById: new Map() };
    const today = store.getTodayISO();
    const cards = getFilteredCards();

    const hasActiveFilter = ui.deckFilter !== 'all' || ui.statusFilter !== 'all' || Boolean(ui.searchQuery.trim());

    if (!cards.length) {
      if (hasActiveFilter) {
        listEl.innerHTML = `
          <div class="fc-empty-state">
            <div class="fc-empty-ico">🔍</div>
            <div class="fc-empty-title">Không tìm thấy thẻ phù hợp bộ lọc</div>
            <div class="fc-empty-sub">Thử đổi từ khóa tìm kiếm, chuyển bộ thẻ Lý thuyết / Lỗi sai hoặc xóa bộ lọc trạng thái.</div>
            <div class="fc-empty-actions">
              <button type="button" class="fc-act-btn" id="btn-fc-reset-filters">↺ Xóa bộ lọc</button>
              <button type="button" class="fc-act-btn is-add" id="btn-fc-empty-add">+ Thêm thẻ mới</button>
            </div>
          </div>
        `;
      } else {
        listEl.innerHTML = `
          <div class="fc-empty-state">
            <div class="fc-empty-ico">🃏</div>
            <div class="fc-empty-title">Nhánh này chưa có thẻ Flashcard nào</div>
            <div class="fc-empty-sub">Bạn có thể tạo Prompt để AI soạn nhanh trọn bộ thẻ <strong>Lý thuyết</strong> &amp; <strong>Lỗi sai</strong>, hoặc tự thêm thẻ đầu tiên kèm công thức KaTeX và ảnh minh họa.</div>
            <div class="fc-empty-actions">
              <button type="button" class="fc-act-btn is-ai" id="btn-fc-empty-ai">✨ Tạo Prompt cho AI</button>
              <button type="button" class="fc-act-btn is-add" id="btn-fc-empty-add">+ Tự thêm thẻ đầu tiên</button>
            </div>
          </div>
        `;
      }
      return;
    }

    listEl.innerHTML = cards.map((card) => {
      const isMistake = card.deckType === 'mistake';
      const isOrphan = !card.nodeId || !idx.allIds.has(card.nodeId);
      const pathArr = idx.pathNamesById.get(card.nodeId);
      const pathText = isOrphan
        ? (card.nodePathHint ? `Mục cũ: ${card.nodePathHint}` : 'Chưa gắn mục')
        : (pathArr ? pathArr.join(' › ') : '');

      const frontLabel = isMistake ? '⚠️ Bẫy / Tình huống dễ sai' : 'Mặt trước';
      const backLabel = isMistake ? '✓ Cách tránh & Lời giải đúng' : 'Mặt sau';

      const deckPill = isMistake
        ? '<span class="fc-pill is-mistake">⚠️ Lỗi sai</span>'
        : '<span class="fc-pill is-theory">📘 Lý thuyết</span>';

      const statusPill = buildStatusBadge(card, store, today, isOrphan);

      const frontImgHtml = card.frontImage
        ? `<img src="${esc(card.frontImage)}" class="fc-card-thumb" data-fc-zoom-src="${esc(card.frontImage)}" data-fc-zoom-title="Ảnh mặt trước" alt="Ảnh mặt trước" loading="lazy" />`
        : '';
      const backImgHtml = card.backImage
        ? `<img src="${esc(card.backImage)}" class="fc-card-thumb" data-fc-zoom-src="${esc(card.backImage)}" data-fc-zoom-title="Ảnh mặt sau" alt="Ảnh mặt sau" loading="lazy" />`
        : '';

      const tagsHtml = Array.isArray(card.tags) && card.tags.length
        ? card.tags.map((t) => `<span class="fc-tag">#${esc(t)}</span>`).join('')
        : '';
      const hintHtml = card.hint
        ? `<div class="fc-hint-line">💡 <strong>Gợi ý:</strong> ${formatCardContentHtml(card.hint)}</div>`
        : '';

      return `
        <article class="fc-card-item ${isMistake ? 'is-mistake' : ''} ${isOrphan ? 'is-orphan' : ''}" data-fc-card-id="${esc(card.id)}">
          <div class="fc-card-head">
            <div class="fc-card-meta">
              ${deckPill}
              ${statusPill}
              ${pathText ? `<span class="fc-card-path" title="${esc(pathText)}">${esc(pathText)}</span>` : ''}
            </div>
            <div class="fc-card-actions">
              <button type="button" class="fc-icon-btn ${isOrphan ? 'is-move' : ''}" data-fc-move="${esc(card.id)}" title="Dời thẻ sang bài học / mục khác">↗ Dời mục</button>
              <button type="button" class="fc-icon-btn" data-fc-edit="${esc(card.id)}" title="Sửa thẻ">✎ Sửa</button>
              <button type="button" class="fc-icon-btn is-danger" data-fc-delete="${esc(card.id)}" title="Xóa thẻ">🗑</button>
            </div>
          </div>

          <div class="fc-card-faces">
            <div class="fc-face-box is-front">
              <div class="fc-face-label">${frontLabel}</div>
              <div class="fc-face-text">${formatCardContentHtml(card.front)}</div>
              ${frontImgHtml}
            </div>
            <div class="fc-face-box is-back">
              <div class="fc-face-label">${backLabel}</div>
              <div class="fc-face-text">${formatCardContentHtml(card.back)}</div>
              ${backImgHtml}
            </div>
          </div>

          ${(tagsHtml || hintHtml) ? `
            <div class="fc-card-foot">
              <div style="min-width:0;flex:1 1 200px;">${hintHtml}</div>
              <div class="fc-tags-wrap">${tagsHtml}</div>
            </div>
          ` : ''}
        </article>
      `;
    }).join('');

    const token = ++mathRenderToken;
    requestAnimationFrame(() => {
      if (token !== mathRenderToken) return;
      renderMathInScope(listEl);
    });
  }

  function syncFilterControlsUI() {
    document.querySelectorAll('#fc-deck-switch .fc-deck-btn').forEach((btn) => {
      const active = btn.dataset.fcDeck === ui.deckFilter;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    document.querySelectorAll('#fc-status-chips .fc-chip').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.fcStatus === ui.statusFilter);
    });
    if (root.StudyOSMotion && typeof root.StudyOSMotion.initSlidingPills === 'function') {
      requestAnimationFrame(() => {
        root.StudyOSMotion.initSlidingPills('#fc-deck-switch', '.fc-deck-btn');
        if (typeof root.StudyOSMotion.refreshAllSlidingPills === 'function') {
          root.StudyOSMotion.refreshAllSlidingPills(false);
        }
      });
    }
  }

  function setMobileDrawerOpen(open) {
    ui.mobileDrawerOpen = Boolean(open);
    const sidebar = document.getElementById('fc-tree-sidebar');
    const backdrop = document.getElementById('fc-tree-backdrop');
    if (sidebar) sidebar.classList.toggle('is-open', ui.mobileDrawerOpen);
    if (backdrop) backdrop.classList.toggle('is-open', ui.mobileDrawerOpen);
  }

  function render() {
    if (!ui.initialized) init();
    refreshDueBadge();
    renderSubjectTabs();
    renderTreeSidebar();
    renderBranchHeaderAndKpis();
    syncFilterControlsUI();
    renderCardList();
  }

  // ================= EDITOR MODAL (#modal-fc-editor) =================
  function updateEditorDeckLabels() {
    const isMistake = ui.editorDeckType === 'mistake';
    document.querySelectorAll('#fc-editor-deck-row .fc-deck-radio-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.deck === ui.editorDeckType);
    });
    const fl = document.getElementById('fc-ed-front-label');
    const bl = document.getElementById('fc-ed-back-label');
    const fi = document.getElementById('fc-ed-front');
    const bi = document.getElementById('fc-ed-back');
    const pfl = document.getElementById('fc-prev-front-label');
    const pbl = document.getElementById('fc-prev-back-label');

    if (isMistake) {
      if (fl) fl.textContent = 'Mặt trước — Bẫy / Tình huống dễ sai';
      if (bl) bl.textContent = 'Mặt sau — Cách tránh & Lời giải đúng';
      if (fi) fi.placeholder = "VD: Bẫy: Nếu $f'(x_0)=0$ thì kết luận $x_0$ là cực trị đúng không?";
      if (bi) bi.placeholder = "VD: SAI! Xét $f(x)=x^3$. Phải kiểm tra $f'(x)$ **đổi dấu** qua $x_0$...";
      if (pfl) pfl.textContent = '⚠️ Bẫy / Tình huống dễ sai';
      if (pbl) pbl.textContent = '✓ Cách tránh & Lời giải đúng';
    } else {
      if (fl) fl.textContent = 'Mặt trước — Câu hỏi / Định lý / Công thức';
      if (bl) bl.textContent = 'Mặt sau — Đáp án / Cách làm cô đọng';
      if (fi) fi.placeholder = "VD: Nêu **dấu hiệu 2** tìm cực trị hàm số tại $x_0$?";
      if (bi) bi.placeholder = "VD: Nếu $f'(x_0)=0$ và $f''(x_0)>0 \\Rightarrow$ **cực tiểu**...";
      if (pfl) pfl.textContent = 'Mặt trước';
      if (pbl) pbl.textContent = 'Mặt sau';
    }
  }

  function renderEditorImageZone(side) {
    const dataUrl = side === 'back' ? ui.editorBackImage : ui.editorFrontImage;
    const zone = document.getElementById(`fc-${side}-img-zone`);
    const meta = document.getElementById(`fc-${side}-img-meta`);
    const zoomBtn = document.getElementById(`btn-fc-${side}-img-zoom`);
    const rmBtn = document.getElementById(`btn-fc-${side}-img-remove`);
    if (!zone || !meta) return;

    zone.classList.toggle('is-paste-target', ui.editorPasteSide === side);

    let prevImg = zone.querySelector('.fc-img-zone-preview');
    if (dataUrl) {
      if (!prevImg) {
        prevImg = document.createElement('img');
        prevImg.className = 'fc-img-zone-preview';
        prevImg.alt = side === 'back' ? 'Ảnh mặt sau' : 'Ảnh mặt trước';
        zone.insertBefore(prevImg, zone.firstChild);
        prevImg.addEventListener('click', () => openImagePreview(prevImg.src, side === 'back' ? 'Ảnh mặt sau' : 'Ảnh mặt trước'));
      }
      prevImg.src = dataUrl;
      meta.innerHTML = `Đã đính kèm JPEG (<strong>~${approxDataUrlKB(dataUrl)} KB</strong>, ≤ 800px).`;
      if (zoomBtn) zoomBtn.classList.remove('hidden');
      if (rmBtn) rmBtn.classList.remove('hidden');
    } else {
      if (prevImg) prevImg.remove();
      const label = side === 'back' ? 'mặt sau' : 'mặt trước';
      meta.innerHTML = `Ảnh ${label}: Dán <strong>Ctrl+V</strong> hoặc chọn tệp (tự nén ≤ 800px).`;
      if (zoomBtn) zoomBtn.classList.add('hidden');
      if (rmBtn) rmBtn.classList.add('hidden');
    }
  }

  function updateEditorPreview() {
    const frontVal = document.getElementById('fc-ed-front')?.value || '';
    const backVal = document.getElementById('fc-ed-back')?.value || '';
    const pf = document.getElementById('fc-prev-front');
    const pb = document.getElementById('fc-prev-back');
    if (pf) {
      pf.innerHTML = frontVal.trim()
        ? formatCardContentHtml(frontVal)
        : '<span class="fc-preview-placeholder">Nhập mặt trước để xem trước công thức KaTeX...</span>';
    }
    if (pb) {
      pb.innerHTML = backVal.trim()
        ? formatCardContentHtml(backVal)
        : '<span class="fc-preview-placeholder">Nhập mặt sau để xem trước công thức KaTeX...</span>';
    }
    const token = ++editorPreviewToken;
    const grid = document.querySelector('#modal-fc-editor .fc-preview-grid');
    if (grid) {
      requestAnimationFrame(() => {
        if (token !== editorPreviewToken) return;
        renderMathInScope(grid);
      });
    }
  }

  function scheduleEditorPreview() {
    clearTimeout(ui.editorPreviewTimer);
    ui.editorPreviewTimer = setTimeout(updateEditorPreview, 200);
  }

  async function handleEditorImageBlob(side, fileOrBlob) {
    try {
      const res = await compressImageToDataUrl(fileOrBlob);
      if (side === 'back') ui.editorBackImage = res.dataUrl;
      else ui.editorFrontImage = res.dataUrl;
      renderEditorImageZone(side);
      notifyToast(`Đã nén & đính kèm ảnh ${side === 'back' ? 'mặt sau' : 'mặt trước'} (${res.width}×${res.height}px, ~${res.kb} KB).`, { type: 'success' });
    } catch (err) {
      notifyToast(err?.message || 'Không thể xử lý ảnh này.', { type: 'error' });
    }
  }

  function openEditor(cardId = null, defaults = {}) {
    if (!ui.initialized) init();
    const store = getStore();
    if (!store) return;

    const modal = document.getElementById('modal-fc-editor');
    const titleEl = document.getElementById('fc-editor-title');
    const subSel = document.getElementById('fc-ed-subject');
    const nodeSel = document.getElementById('fc-ed-node');
    const frontEl = document.getElementById('fc-ed-front');
    const backEl = document.getElementById('fc-ed-back');
    const hintEl = document.getElementById('fc-ed-hint');
    const tagsEl = document.getElementById('fc-ed-tags');
    const delBtn = document.getElementById('btn-fc-editor-delete');

    const existing = cardId ? store.getCard(cardId) : null;
    ui.editorCardId = existing ? existing.id : null;

    const subjects = getSubjectsList();
    if (subSel) {
      subSel.innerHTML = subjects.map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('');
    }

    if (existing) {
      if (titleEl) titleEl.textContent = '✎ Sửa thẻ Flashcard';
      ui.editorDeckType = existing.deckType || 'theory';
      ui.editorSourceType = existing.sourceType || 'manual';
      ui.editorSourceRef = existing.sourceRef || '';
      const targetSub = subjects.some((s) => s.id === existing.subjectKey) ? existing.subjectKey : (subjects[0]?.id || 'toan');
      if (subSel) subSel.value = targetSub;
      populateNodeSelectOptions(nodeSel, targetSub, existing.nodeId || '');
      if (frontEl) frontEl.value = existing.front || '';
      if (backEl) backEl.value = existing.back || '';
      if (hintEl) hintEl.value = existing.hint || '';
      if (tagsEl) tagsEl.value = (existing.tags || []).join(', ');
      ui.editorFrontImage = existing.frontImage || '';
      ui.editorBackImage = existing.backImage || '';
      if (delBtn) delBtn.classList.remove('hidden');
    } else {
      if (titleEl) titleEl.textContent = '+ Thêm thẻ Flashcard';
      const defaultDeck = defaults.deckType || (ui.deckFilter === 'mistake' ? 'mistake' : 'theory');
      ui.editorDeckType = defaultDeck === 'mistake' ? 'mistake' : 'theory';
      ui.editorSourceType = defaults.sourceType || 'manual';
      ui.editorSourceRef = typeof defaults.sourceRef === 'string' ? defaults.sourceRef.trim() : '';
      const defaultSub = defaults.subjectKey || ui.subjectKey || (subjects[0]?.id || 'toan');
      const targetSub = subjects.some((s) => s.id === defaultSub) ? defaultSub : (subjects[0]?.id || 'toan');
      const defaultNode = defaults.nodeId !== undefined
        ? defaults.nodeId
        : (ui.nodeId && ui.nodeId !== ORPHAN_NODE_ID ? ui.nodeId : '');
      if (subSel) subSel.value = targetSub;
      populateNodeSelectOptions(nodeSel, targetSub, defaultNode, {
        suggestedRecent: Boolean(defaults.suggestedRecent),
        promptSelectNode: Boolean(defaults.promptSelectNode)
      });
      if (frontEl) frontEl.value = defaults.front || '';
      if (backEl) backEl.value = defaults.back || '';
      if (hintEl) hintEl.value = defaults.hint || '';
      if (tagsEl) tagsEl.value = Array.isArray(defaults.tags) ? defaults.tags.join(', ') : (defaults.tags || '');
      ui.editorFrontImage = defaults.frontImage || '';
      ui.editorBackImage = defaults.backImage || '';
      if (delBtn) delBtn.classList.add('hidden');
    }

    ui.editorOnSaved = (defaults && typeof defaults.onSaved === 'function') ? defaults.onSaved : null;
    ui.editorPasteSide = 'front';
    updateEditorDeckLabels();
    renderEditorImageZone('front');
    renderEditorImageZone('back');
    updateEditorPreview();
    openModalEl(modal);
    setTimeout(() => {
      if (frontEl) frontEl.focus();
    }, 60);
  }

  function closeEditor() {
    closeModalEl(document.getElementById('modal-fc-editor'));
    ui.editorCardId = null;
    ui.editorSourceType = 'manual';
    ui.editorSourceRef = '';
    ui.editorOnSaved = null;
  }

  function openFlashcardEditorFromMistake(prefill = {}) {
    if (!ui.initialized) init();
    const store = getStore();
    if (!store) return null;
    const p = (prefill && typeof prefill === 'object') ? prefill : {};
    const sourceRef = typeof p.sourceRef === 'string' ? p.sourceRef.trim() : '';

    if (sourceRef && typeof store.findBySourceRef === 'function') {
      const existing = store.findBySourceRef(sourceRef);
      if (existing) {
        openEditor(existing.id, { onSaved: p.onSaved });
        notifyToast('Đã có thẻ Flashcard cho câu này — mở chỉnh sửa để tránh tạo trùng.', { type: 'info' });
        return existing;
      }
    }

    const subjects = getSubjectsList();
    const requestedSub = p.subjectKey || ui.subjectKey || (subjects[0]?.id || 'toan');
    const targetSub = subjects.some((s) => s.id === requestedSub) ? requestedSub : (subjects[0]?.id || 'toan');
    const rawNodeId = typeof p.nodeId === 'string' ? p.nodeId.trim() : '';

    let resolvedNodeId = '';
    let suggestedRecent = false;
    let promptSelectNode = false;

    if (rawNodeId && isNodeSelectableTopic(targetSub, rawNodeId)) {
      resolvedNodeId = rawNodeId;
    } else {
      const recentList = getRecentNodesForSubject(targetSub);
      if (recentList.length) {
        resolvedNodeId = recentList[0];
        suggestedRecent = true;
      } else {
        resolvedNodeId = '';
        promptSelectNode = true;
      }
    }

    openEditor(null, {
      deckType: p.deckType === 'theory' ? 'theory' : 'mistake',
      subjectKey: targetSub,
      nodeId: resolvedNodeId,
      suggestedRecent,
      promptSelectNode,
      front: p.front || '',
      back: p.back || '',
      hint: p.hint || '',
      tags: Array.isArray(p.tags) ? p.tags : (p.tags || ['loi-sai']),
      frontImage: p.frontImage || '',
      backImage: p.backImage || '',
      sourceType: p.sourceType || 'exam_extract',
      sourceRef,
      onSaved: p.onSaved
    });
    return null;
  }

  function deleteCardWithUndo(cardId) {
    const store = getStore();
    if (!store || !cardId) return;
    const snap = store.deleteCard(cardId);
    if (!snap) return;
    notifyToast('Đã xóa thẻ Flashcard.', {
      type: 'warn',
      duration: 5000,
      undoLabel: 'Hoàn tác',
      onUndo: () => {
        store.restoreCardSnapshot(snap);
        notifyToast('Đã khôi phục thẻ Flashcard.', { type: 'success' });
      }
    });
  }

  // ================= QUICK ADD NODE MODAL =================
  function openQuickAddNode() {
    const modal = document.getElementById('modal-fc-quick-node');
    const subSel = document.getElementById('fc-qn-subject');
    const parentSel = document.getElementById('fc-qn-parent');
    const nameEl = document.getElementById('fc-qn-name');
    const subjects = getSubjectsList();
    if (!subSel || !parentSel) return;

    subSel.innerHTML = subjects.map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('');
    subSel.value = subjects.some((s) => s.id === ui.subjectKey) ? ui.subjectKey : (subjects[0]?.id || 'toan');

    const defaultParent = (ui.nodeId && ui.nodeId !== ORPHAN_NODE_ID) ? ui.nodeId : '';
    populateNodeSelectOptions(parentSel, subSel.value, defaultParent, {
      maxDepth: MAX_TREE_DEPTH - 1,
      rootLabel: '— Đặt ở Tầng 1 (Chuyên đề gốc) —'
    });
    if (nameEl) nameEl.value = '';
    openModalEl(modal);
    setTimeout(() => nameEl?.focus(), 60);
  }

  // ================= MOVE ORPHAN / CARD MODAL =================
  function openMoveOrphanModal(cardId) {
    const store = getStore();
    if (!store || !cardId) return;
    const card = store.getCard(cardId);
    if (!card) return;
    ui.moveCardId = card.id;

    const modal = document.getElementById('modal-fc-move-orphan');
    const prevEl = document.getElementById('fc-mv-card-preview');
    const subSel = document.getElementById('fc-mv-subject');
    const nodeSel = document.getElementById('fc-mv-node');
    const subjects = getSubjectsList();

    if (prevEl) {
      const snippet = String(card.front || '').replace(/\s+/g, ' ').trim();
      prevEl.textContent = snippet.length > 140 ? snippet.slice(0, 140) + '…' : snippet;
    }
    if (subSel) {
      subSel.innerHTML = subjects.map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('');
      const targetSub = subjects.some((s) => s.id === card.subjectKey) ? card.subjectKey : (subjects[0]?.id || 'toan');
      subSel.value = targetSub;
      populateNodeSelectOptions(nodeSel, targetSub, card.nodeId || '');
    }
    openModalEl(modal);
  }

  // ================= MANAGE DECKS MODAL (#modal-fc-manage-decks) =================
  function openManageDecksModal(subjectKey) {
    if (!ui.initialized) init();
    const subjects = getSubjectsList();
    const targetSub = subjectKey && subjects.some((s) => s.id === subjectKey)
      ? subjectKey
      : (subjects.some((s) => s.id === ui.subjectKey) ? ui.subjectKey : (subjects[0]?.id || 'toan'));
    ui.mdSubjectKey = targetSub;
    ui.mdFilter = 'all';
    ui.mdSearch = '';
    const searchEl = document.getElementById('fc-md-search');
    if (searchEl) searchEl.value = '';
    renderManageDecksModal();
    openModalEl(document.getElementById('modal-fc-manage-decks'));
  }

  function renderManageDecksModal() {
    const subjectsWrap = document.getElementById('fc-md-subjects');
    const listEl = document.getElementById('fc-md-list');
    const summaryEl = document.getElementById('fc-md-summary');
    const hiddenCntEl = document.getElementById('fc-md-hidden-cnt');
    const unhideAllBtn = document.getElementById('btn-fc-md-unhide-all');
    const hideExamsBtn = document.getElementById('btn-fc-md-hide-exams');
    if (!listEl) return;

    const subjects = getSubjectsList();
    if (!subjects.some((s) => s.id === ui.mdSubjectKey) && subjects[0]) {
      ui.mdSubjectKey = subjects[0].id;
    }
    const sub = getSubjectById(ui.mdSubjectKey);
    const hiddenSet = getHiddenNodeSet();

    if (subjectsWrap) {
      subjectsWrap.innerHTML = subjects.map((s) => {
        const active = s.id === ui.mdSubjectKey;
        const { directHidden } = countHiddenInSubject(s, hiddenSet);
        const color = s.color || '#9f85f7';
        return `
          <button type="button"
                  class="fc-sub-tab ${active ? 'active' : ''}"
                  style="--fc-sub-color:${esc(color)};"
                  data-md-sub="${esc(s.id)}"
                  role="tab"
                  aria-selected="${active ? 'true' : 'false'}">
            <span class="fc-sub-dot"></span>
            <span class="fc-sub-name">${esc(s.name)}</span>
            ${directHidden > 0 ? `<span class="fc-md-sub-hidden" title="${directHidden} mục đang ẩn">-${directHidden}</span>` : ''}
          </button>
        `;
      }).join('');
    }

    document.querySelectorAll('#fc-md-filters .fc-chip').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mdFilter === ui.mdFilter);
    });

    if (!sub) {
      listEl.innerHTML = '<div class="fc-tree-empty">Chưa có dữ liệu môn học.</div>';
      return;
    }

    const idx = buildSubjectIndex(sub);
    const { statsById } = computeTreeCountsForSubject(sub, idx);
    const { directHidden, totalNodes } = countHiddenInSubject(sub, hiddenSet);
    const examIdsToHide = collectExamSetIdsToHide(sub, hiddenSet);

    if (hiddenCntEl) hiddenCntEl.textContent = String(directHidden);
    if (unhideAllBtn) {
      unhideAllBtn.disabled = directHidden <= 0;
      unhideAllBtn.textContent = directHidden > 0 ? `👁 Hiện lại tất cả (${directHidden})` : '👁 Hiện lại tất cả';
    }
    if (hideExamsBtn) {
      hideExamsBtn.disabled = examIdsToHide.length <= 0;
      hideExamsBtn.textContent = examIdsToHide.length > 0 ? `🙈 Ẩn bộ đề thi (${examIdsToHide.length})` : '🙈 Ẩn bộ đề thi';
    }

    const flatRows = [];
    function walk(nodes, depth, ancestorHidden, pathNames) {
      if (!Array.isArray(nodes)) return;
      nodes.forEach((n) => {
        if (!n || !n.id) return;
        const selfHidden = hiddenSet.has(n.id);
        const effHidden = Boolean(ancestorHidden || selfHidden);
        const nextPath = pathNames.concat([String(n.name || 'Không tên')]);
        flatRows.push({
          id: n.id,
          name: String(n.name || 'Không tên'),
          nodeKind: n.nodeKind || 'topic',
          depth,
          selfHidden,
          ancestorHidden,
          effHidden,
          pathText: nextPath.join(' › '),
          cards: (statsById.get(n.id) || { total: 0 }).total
        });
        if (Array.isArray(n.subtopics) && n.subtopics.length) {
          walk(n.subtopics, depth + 1, effHidden, nextPath);
        }
      });
    }
    walk(sub.topics || [], 1, false, []);

    const qNorm = normalizeText(ui.mdSearch || '');
    const filtered = flatRows.filter((row) => {
      if (ui.mdFilter === 'visible' && row.effHidden) return false;
      if (ui.mdFilter === 'hidden' && !row.effHidden) return false;
      if (qNorm && !normalizeText(row.pathText).includes(qNorm)) return false;
      return true;
    });

    const visibleCount = flatRows.filter((r) => !r.effHidden).length;
    if (summaryEl) {
      summaryEl.textContent = `Đang hiện ${visibleCount} / ${totalNodes} mục · Đang ẩn trực tiếp ${directHidden} mục`;
    }

    if (!filtered.length) {
      const msg = ui.mdFilter === 'hidden'
        ? 'Chưa có chuyên đề nào bị ẩn trong môn này.'
        : (qNorm ? 'Không tìm thấy chuyên đề / bộ đề khớp từ khóa.' : 'Môn này chưa có chuyên đề nào.');
      listEl.innerHTML = `<div class="fc-tree-empty">${msg}</div>`;
      return;
    }

    listEl.innerHTML = filtered.map((row) => {
      const indentPx = qNorm ? 0 : Math.max(0, row.depth - 1) * 18;
      const kindBadge = row.nodeKind === 'exam_set'
        ? '<span class="fc-md-kind is-exam-set">Bộ đề</span>'
        : (row.nodeKind === 'exam' ? '<span class="fc-md-kind is-exam">Đề lẻ</span>' : '');
      const cardBadge = row.cards > 0
        ? `<span class="fc-md-cards has-cards" title="Vẫn giữ nguyên thẻ trong Tất cả ${esc(sub.name)}">${row.cards} thẻ</span>`
        : '<span class="fc-md-cards">0</span>';
      const parentHint = row.ancestorHidden && !row.selfHidden
        ? '<span class="fc-md-parent-hint">(ẩn theo mục cha)</span>'
        : '';

      return `
        <label class="fc-md-row depth-${row.depth} ${row.effHidden ? 'is-hidden' : ''} ${row.ancestorHidden ? 'is-parent-hidden' : ''}"
               style="padding-left:${10 + indentPx}px;"
               title="${esc(row.pathText)}">
          <input type="checkbox"
                 class="fc-md-check"
                 data-md-toggle-node="${esc(row.id)}"
                 ${row.effHidden ? '' : 'checked'}
                 ${row.ancestorHidden ? 'disabled' : ''} />
          <span class="fc-md-name-wrap">
            <span class="fc-md-name">${esc(qNorm ? row.pathText : row.name)}</span>
            ${kindBadge}
            ${parentHint}
          </span>
          <span class="fc-md-right">
            ${cardBadge}
            <span class="fc-md-depth">T${row.depth}</span>
          </span>
        </label>
      `;
    }).join('');
  }

  function openImagePreview(src, title = 'Ảnh minh họa') {
    if (!src) return;
    const modal = document.getElementById('modal-fc-img-preview');
    const img = document.getElementById('fc-img-preview-el');
    const titleEl = document.getElementById('fc-img-preview-title');
    if (img) img.src = src;
    if (titleEl) titleEl.textContent = title;
    openModalEl(modal);
  }

  // ================= NAVIGATION API =================
  function setSubject(subjectKey) {
    const sub = getSubjectById(subjectKey);
    if (!sub) return;
    ui.subjectKey = sub.id;
    ui.nodeId = '';
    const store = getStore();
    if (store && typeof store.updateSettings === 'function') {
      store.updateSettings({ lastSubjectKey: ui.subjectKey, lastNodeId: '' });
    }
    render();
  }

  function selectNode(nodeId) {
    ui.nodeId = nodeId || '';
    if (ui.nodeId && ui.nodeId !== ORPHAN_NODE_ID) {
      expandAncestors(ui.subjectKey, ui.nodeId);
    }
    const store = getStore();
    if (store && typeof store.updateSettings === 'function') {
      store.updateSettings({ lastSubjectKey: ui.subjectKey, lastNodeId: ui.nodeId === ORPHAN_NODE_ID ? '' : ui.nodeId });
    }
    setMobileDrawerOpen(false);
    render();
  }

  function openFlashcardsForNode(subjectKey, nodeId = '', opts = {}) {
    if (!ui.initialized) init();
    const subjects = getSubjectsList();
    if (subjectKey && subjects.some((s) => s.id === subjectKey)) {
      ui.subjectKey = subjectKey;
    }
    ui.nodeId = nodeId || '';
    if (ui.nodeId && ui.nodeId !== ORPHAN_NODE_ID) {
      const sub = getSubjectById(ui.subjectKey);
      const idx = sub ? buildSubjectIndex(sub) : null;
      const hiddenSet = getHiddenNodeSet();
      if (idx && hiddenSet.size) {
        const toUnhide = getHiddenAncestorsAndSelf(ui.nodeId, idx, hiddenSet);
        if (toUnhide.length) {
          const store = getStore();
          if (store && typeof store.unhideNodes === 'function') {
            store.unhideNodes(toUnhide);
            const names = idx.pathNamesById.get(ui.nodeId);
            const label = names ? names[names.length - 1] : 'mục này';
            notifyToast(`Đã hiện lại "${label}" trong Flashcard.`, { type: 'info' });
          }
        }
      }
      expandAncestors(ui.subjectKey, ui.nodeId);
    }
    if (opts && (opts.deckType === 'theory' || opts.deckType === 'mistake' || opts.deckType === 'all')) {
      ui.deckFilter = opts.deckType;
    }
    if (opts && typeof opts.includeDescendants === 'boolean') {
      ui.includeDescendants = opts.includeDescendants;
    }
    if (typeof root.switchTab === 'function') {
      root.switchTab('flashcards');
    } else {
      render();
    }
  }

  // ================= STUDY SESSION ENGINE (#modal-fc-study) =================
  function shuffleArray(arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function formatDurationVi(ms) {
    const totalSec = Math.max(0, Math.round((ms || 0) / 1000));
    if (totalSec < 60) return `${totalSec}s`;
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    if (mins < 60) return secs > 0 ? `${mins}p ${secs}s` : `${mins}p`;
    const hrs = Math.floor(mins / 60);
    const remM = mins % 60;
    return remM > 0 ? `${hrs}g ${remM}p` : `${hrs}g`;
  }

  function resolveBranchLabel(subjectKey, nodeId) {
    const sub = getSubjectById(subjectKey);
    const subName = sub ? sub.name : 'Tất cả';
    if (nodeId === ORPHAN_NODE_ID) return `${subName} › Thẻ chưa gắn mục`;
    if (!nodeId || !sub) return `Tất cả ${subName}`;
    const idx = buildSubjectIndex(sub);
    const names = idx.pathNamesById.get(nodeId);
    if (!names || !names.length) return `Tất cả ${subName}`;
    return names.length > 1 ? `${names[names.length - 2]} › ${names[names.length - 1]}` : names[0];
  }

  function getActiveStudyCard() {
    const store = getStore();
    if (!store || study.stage !== 'study') return null;
    while (study.cursor < study.queue.length) {
      const cid = study.queue[study.cursor];
      const card = store.getCard(cid);
      if (card) return card;
      study.cursor += 1;
    }
    return null;
  }

  function isEverForgottenCard(card, store) {
    if (store && typeof store.isCardEverForgotten === 'function') {
      return store.isCardEverForgotten(card);
    }
    return Number(card?.srs?.lapses || 0) > 0;
  }

  function getCramCandidateCards(opts = study.cramOpts) {
    const store = getStore();
    if (!store) return [];
    const o = opts || {};
    const filterForgotten = o.levelFilter === 'forgotten' || o.levelFilter === 'weak';
    if (Array.isArray(study.customCardIds) && study.customCardIds.length) {
      const out = [];
      study.customCardIds.forEach((cid) => {
        const c = store.getCard(cid);
        if (!c) return;
        if (o.deckType && o.deckType !== 'all' && c.deckType !== o.deckType) return;
        if (filterForgotten && !isEverForgottenCard(c, store)) return;
        out.push(c);
      });
      return out;
    }
    const list = store.listCards({
      subjectKey: study.subjectKey,
      nodeId: study.nodeId,
      includeDescendants: study.nodeId === ORPHAN_NODE_ID ? false : o.includeDescendants !== false,
      deckType: o.deckType || 'all',
      orphansOnly: study.nodeId === ORPHAN_NODE_ID
    });
    if (filterForgotten) {
      return list.filter((c) => isEverForgottenCard(c, store));
    }
    return list;
  }

  function isStudyModalTop() {
    const modal = document.getElementById('modal-fc-study');
    if (!modal || modal.classList.contains('hidden')) return false;
    const confirmModal = document.getElementById('modal-confirm');
    if (confirmModal && !confirmModal.classList.contains('hidden')) return false;
    if (root.StudyOSModalStack && typeof root.StudyOSModalStack.getTopModal === 'function') {
      return root.StudyOSModalStack.getTopModal() === modal;
    }
    return true;
  }

  function syncStudyHeader() {
    const modePill = document.getElementById('fc-study-mode-pill');
    const branchEl = document.getElementById('fc-study-branch');
    const counterEl = document.getElementById('fc-study-counter');
    const fillEl = document.getElementById('fc-study-progress-fill');
    const cramToggleBtn = document.getElementById('btn-fc-study-cram-toggle');
    const editBtn = document.getElementById('btn-fc-study-edit');

    const isCram = study.mode === 'cram';
    if (modePill) {
      modePill.textContent = isCram ? '🔥 Ôn tự do' : 'SM-2';
      modePill.className = `fc-study-mode-pill ${isCram ? 'is-cram' : 'is-sm2'}`;
    }
    const label = study.customLabel || study.branchLabel || resolveBranchLabel(study.subjectKey, study.nodeId);
    if (branchEl) {
      branchEl.textContent = label;
      branchEl.title = label;
    }

    if (cramToggleBtn) {
      cramToggleBtn.classList.toggle('hidden', !isCram || study.stage === 'cram-setup' || study.stage === 'summary');
      cramToggleBtn.classList.toggle('is-accent', Boolean(study.cramBarOpen));
    }
    if (editBtn) {
      editBtn.classList.toggle('hidden', study.stage !== 'study');
    }

    if (study.stage === 'cram-setup') {
      const cnt = getCramCandidateCards().length;
      if (counterEl) counterEl.textContent = `${cnt} thẻ`;
      if (fillEl) fillEl.style.width = '0%';
      return;
    }

    if (study.stage === 'empty-due') {
      if (counterEl) counterEl.textContent = '0 đến hạn';
      if (fillEl) fillEl.style.width = '100%';
      return;
    }

    if (study.stage === 'summary') {
      const total = Math.max(study.initialCount, isCram ? study.cramPassedIds.size : study.doneIds.size);
      if (counterEl) counterEl.textContent = `${total} / ${total}`;
      if (fillEl) fillEl.style.width = '100%';
      return;
    }

    if (isCram) {
      const totalQueue = Math.max(1, study.queue.length);
      const currentPos = Math.min(totalQueue, Math.max(1, study.cursor + 1));
      const extraRequeued = Math.max(0, study.queue.length - study.initialCount);
      if (counterEl) {
        counterEl.innerHTML = `${currentPos} / ${totalQueue}` + (extraRequeued > 0 ? ` <span class="fc-requeue-badge" title="Số lượt thẻ Quên đã thêm vào cuối phiên">↻${extraRequeued}</span>` : '');
      }
      if (fillEl) {
        const pct = Math.max(0, Math.min(100, Math.round((currentPos / totalQueue) * 100)));
        fillEl.style.width = `${pct}%`;
      }
      return;
    }

    const total = Math.max(1, study.initialCount);
    const done = isCram ? study.cramPassedIds.size : study.doneIds.size;
    const remainingRequeued = Math.max(0, (study.queue.length - study.cursor) - (total - done));
    if (counterEl) {
      const displayIdx = Math.min(total, done + 1);
      counterEl.innerHTML = `${displayIdx} / ${total}` + (remainingRequeued > 0 ? ` <span class="fc-requeue-badge" title="Số thẻ cần ôn lại ở cuối hàng đợi">↻${remainingRequeued}</span>` : '');
    }
    if (fillEl) {
      const pct = Math.max(0, Math.min(100, Math.round((done / total) * 100)));
      fillEl.style.width = `${pct}%`;
    }
  }

  function buildCramOptionsFormHtml(prefix, opts, showDescToggle) {
    const o = opts || study.cramOpts;
    const isForgottenActive = o.levelFilter === 'forgotten' || o.levelFilter === 'weak';
    const forgottenCnt = getCramCandidateCards({ ...o, levelFilter: 'forgotten' }).length;
    return `
      <div class="fc-cram-opt-grid">
        <div class="fc-cram-opt-group">
          <span class="fc-cram-opt-label">Bộ thẻ</span>
          <div class="fc-cram-seg">
            <button type="button" class="fc-cram-seg-btn ${o.deckType === 'all' ? 'active' : ''}" data-cram-field="deckType" data-cram-val="all">Tất cả</button>
            <button type="button" class="fc-cram-seg-btn ${o.deckType === 'theory' ? 'active' : ''}" data-cram-field="deckType" data-cram-val="theory">📘 Lý thuyết</button>
            <button type="button" class="fc-cram-seg-btn ${o.deckType === 'mistake' ? 'active' : ''}" data-cram-field="deckType" data-cram-val="mistake">⚠️ Lỗi sai</button>
          </div>
        </div>
        <div class="fc-cram-opt-group">
          <span class="fc-cram-opt-label">Mức độ</span>
          <div class="fc-cram-seg">
            <button type="button" class="fc-cram-seg-btn ${!isForgottenActive ? 'active' : ''}" data-cram-field="levelFilter" data-cram-val="all">Tất cả thẻ</button>
            <button type="button" class="fc-cram-seg-btn ${isForgottenActive ? 'active' : ''}" data-cram-field="levelFilter" data-cram-val="forgotten">Đã từng quên (${forgottenCnt})</button>
          </div>
        </div>
      </div>
      <div class="fc-cram-checks">
        ${showDescToggle ? `
          <label class="fc-cram-check">
            <input type="checkbox" data-cram-check="includeDescendants" id="${prefix}-desc" ${o.includeDescendants !== false ? 'checked' : ''} />
            <span>Gộp toàn bộ mục con</span>
          </label>
        ` : ''}
        <label class="fc-cram-check">
          <input type="checkbox" data-cram-check="shuffle" id="${prefix}-shuffle" ${o.shuffle ? 'checked' : ''} />
          <span>Xáo trộn thứ tự</span>
        </label>
        <label class="fc-cram-check">
          <input type="checkbox" data-cram-check="reverse" id="${prefix}-reverse" ${o.reverse ? 'checked' : ''} />
          <span>Đảo mặt (Sau → Trước)</span>
        </label>
      </div>
    `;
  }

  function renderCramInlineBar() {
    const bar = document.getElementById('fc-study-cram-bar');
    if (!bar) return;
    if (study.mode !== 'cram' || !study.cramBarOpen || study.stage === 'cram-setup' || study.stage === 'summary') {
      bar.classList.add('hidden');
      bar.innerHTML = '';
      return;
    }
    const showDesc = study.nodeId !== ORPHAN_NODE_ID && !study.customCardIds;
    const cnt = getCramCandidateCards().length;
    bar.classList.remove('hidden');
    bar.innerHTML = `
      ${buildCramOptionsFormHtml('fc-cram-inline', study.cramOpts, showDesc)}
      <div class="fc-cram-inline-foot">
        <span class="fc-cram-match-note">Tìm thấy <strong>${cnt}</strong> thẻ phù hợp · Không thay đổi lịch SM-2</span>
        <button type="button" class="fc-act-btn is-cram" id="btn-fc-cram-apply" ${cnt <= 0 ? 'disabled' : ''}>↻ Áp dụng &amp; ôn lại</button>
      </div>
    `;
  }

  function renderStudyCramSetup(stage) {
    const showDesc = study.nodeId !== ORPHAN_NODE_ID && !study.customCardIds;
    const candidates = getCramCandidateCards();
    const isForgottenMode = study.cramOpts.levelFilter === 'forgotten' || study.cramOpts.levelFilter === 'weak';
    const theoryCnt = candidates.filter((c) => c.deckType !== 'mistake').length;
    const mistakeCnt = candidates.filter((c) => c.deckType === 'mistake').length;

    stage.innerHTML = `
      <div class="fc-cram-setup">
        <div class="fc-cram-setup-head">
          <div class="fc-cram-setup-ico">🔥</div>
          <div>
            <h3>Ôn tự do / Nhồi trước thi</h3>
            <p>Ôn thoải mái toàn bộ nhánh — <strong>không làm lệch lịch SM-2 / dueDate</strong>.</p>
          </div>
        </div>

        ${buildCramOptionsFormHtml('fc-cram-setup', study.cramOpts, showDesc)}

        <div class="fc-cram-preview-strip">
          <span class="fc-pill is-due">Tổng: ${candidates.length} thẻ</span>
          <span class="fc-pill is-theory">📘 Lý thuyết: ${theoryCnt}</span>
          <span class="fc-pill is-mistake">⚠️ Lỗi sai: ${mistakeCnt}</span>
        </div>

        ${isForgottenMode && candidates.length === 0
          ? '<div class="fc-cram-empty-note">Chưa có câu nào bạn từng chọn <strong>Quên</strong> trong nhánh này.</div>'
          : ''}

        <div class="fc-cram-setup-actions">
          <button type="button" class="btn-ghost" data-fc-study-act="close">Đóng</button>
          <button type="button" class="fc-act-btn is-cram fc-cram-start-btn" id="btn-fc-cram-start" ${candidates.length <= 0 ? 'disabled' : ''}>
            ▶ Bắt đầu ôn tự do (${candidates.length})
          </button>
        </div>
      </div>
    `;
  }

  function renderStudyEmptyDue(stage) {
    const store = getStore();
    const totalInBranch = store ? store.listCards({
      subjectKey: study.subjectKey,
      nodeId: study.nodeId,
      includeDescendants: study.nodeId === ORPHAN_NODE_ID ? false : study.cramOpts.includeDescendants !== false,
      deckType: study.cramOpts.deckType || 'all',
      orphansOnly: study.nodeId === ORPHAN_NODE_ID
    }).length : 0;

    stage.innerHTML = `
      <div class="fc-study-empty">
        <div class="fc-study-empty-ico">🎉</div>
        <h3>Không còn thẻ đến hạn trong nhánh này!</h3>
        <p>${totalInBranch > 0
          ? `Bạn đã hoàn tất toàn bộ thẻ cần ôn hôm nay. Vẫn còn <strong>${totalInBranch}</strong> thẻ trong nhánh để ôn tự do trước khi thi.`
          : 'Nhánh này chưa có thẻ nào để ôn tập. Hãy thêm thẻ mới hoặc chọn nhánh khác.'}</p>
        <div class="fc-study-empty-actions">
          ${totalInBranch > 0 ? '<button type="button" class="fc-act-btn is-cram" data-fc-study-act="switch-cram">🔥 Chuyển sang Ôn tự do</button>' : '<button type="button" class="fc-act-btn is-add" data-fc-study-act="add-card">+ Thêm thẻ mới</button>'}
          <button type="button" class="btn-ghost" data-fc-study-act="close">Đóng</button>
        </div>
      </div>
    `;
  }

  function renderStudyCardStage(stage) {
    const store = getStore();
    const card = getActiveStudyCard();
    if (!card || !store) {
      finishStudySession();
      return;
    }

    const isMistake = card.deckType === 'mistake';
    const isCram = study.mode === 'cram';
    const isReversed = isCram && Boolean(study.cramOpts.reverse);
    const hasHint = Boolean(String(card.hint || '').trim());

    const origFrontLabel = isMistake ? '⚠️ BẪY HAY SAI' : 'MẶT TRƯỚC';
    const origBackLabel = isMistake ? '✓ CÁCH TRÁNH & LÀM ĐÚNG' : 'MẶT SAU';

    const showFrontText = isReversed ? card.back : card.front;
    const showFrontImg = isReversed ? card.backImage : card.frontImage;
    const showFrontLabel = isReversed ? origBackLabel : origFrontLabel;
    const showFrontSubType = isReversed ? 'back' : 'front';

    const showBackText = isReversed ? card.front : card.back;
    const showBackImg = isReversed ? card.frontImage : card.backImage;
    const showBackLabel = isReversed ? origFrontLabel : origBackLabel;
    const showBackSubType = isReversed ? 'front' : 'back';

    const deckBadge = isMistake
      ? '<span class="fc-pill is-mistake">⚠️ Lỗi sai</span>'
      : '<span class="fc-pill is-theory">📘 Lý thuyết</span>';
    const reverseBadge = isReversed
      ? '<span class="fc-pill is-cram-tag">⇄ Đảo mặt</span>'
      : '';
    const pathText = card.nodePathHint || resolveBranchLabel(card.subjectKey, card.nodeId);
    const tagsHtml = Array.isArray(card.tags) && card.tags.length
      ? card.tags.map((t) => `<span class="fc-tag">#${esc(t)}</span>`).join('')
      : '';

    const frontImgHtml = showFrontImg
      ? `<div class="fc-study-img-wrap"><img src="${esc(showFrontImg)}" class="fc-study-img" data-fc-zoom-src="${esc(showFrontImg)}" data-fc-zoom-title="Ảnh ${isReversed ? 'mặt sau' : 'mặt trước'}" alt="Ảnh minh họa" /></div>`
      : '';
    const backImgHtml = showBackImg
      ? `<div class="fc-study-img-wrap"><img src="${esc(showBackImg)}" class="fc-study-img" data-fc-zoom-src="${esc(showBackImg)}" data-fc-zoom-title="Ảnh ${isReversed ? 'mặt trước' : 'mặt sau'}" alt="Ảnh minh họa" /></div>`
      : '';

    const hintBlockHtml = hasHint
      ? `<div class="fc-study-hint-box ${study.hintVisible ? '' : 'hidden'}" id="fc-study-hint-box">
          <div class="fc-study-hint-label">💡 Gợi ý</div>
          <div class="fc-face-text">${formatCardContentHtml(card.hint)}</div>
        </div>`
      : '';

    const previews = !isCram ? store.previewIntervals(card) : null;
    const canGoPrev = isCram && findAdjacentStudyIndex(study.cursor, -1) >= 0;
    const canGoNext = isCram && findAdjacentStudyIndex(study.cursor, 1) >= 0;
    const cramNavHtml = isCram
      ? `
      <div class="fc-cram-nav-row" aria-label="Chuyển thẻ ôn tự do">
        <button type="button" class="fc-cram-nav-btn is-prev" id="btn-fc-cram-prev" data-fc-study-act="cram-prev" ${canGoPrev ? '' : 'disabled'} title="Xem lại thẻ trước (←)" aria-label="Thẻ trước">
          <span class="fc-cram-nav-arrow" aria-hidden="true">←</span>
          <span class="fc-cram-nav-text">Thẻ trước</span>
        </button>
        <span class="fc-cram-nav-pos" id="fc-cram-nav-pos">${Math.min(study.queue.length, study.cursor + 1)} / ${study.queue.length}</span>
        <button type="button" class="fc-cram-nav-btn is-next" id="btn-fc-cram-next" data-fc-study-act="cram-next" ${canGoNext ? '' : 'disabled'} title="Chuyển sang thẻ tiếp theo (→)" aria-label="Thẻ sau">
          <span class="fc-cram-nav-text">Thẻ sau</span>
          <span class="fc-cram-nav-arrow" aria-hidden="true">→</span>
        </button>
      </div>
      `
      : '';

    stage.innerHTML = `
      <div class="fc-study-meta-row">
        <div class="fc-study-meta-left">
          ${deckBadge}
          ${reverseBadge}
          ${pathText ? `<span class="fc-study-path" title="${esc(pathText)}">${esc(pathText)}</span>` : ''}
        </div>
        ${tagsHtml ? `<div class="fc-tags-wrap">${tagsHtml}</div>` : ''}
      </div>

      <div class="fc-flip-scene ${isMistake ? 'is-mistake' : 'is-theory'}" id="fc-flip-scene">
        <div class="fc-flip-card ${study.flipped ? 'is-flipped' : ''}" id="fc-flip-card" data-fc-card-id="${esc(card.id)}">
          <section class="fc-flip-face is-front is-kind-${showFrontSubType}" aria-hidden="${study.flipped ? 'true' : 'false'}" data-fc-flip-surface="1">
            <div class="fc-flip-face-head">
              <span class="fc-flip-label ${isMistake ? (isReversed ? 'is-safe' : 'is-trap') : ''}">${showFrontLabel}</span>
              <span class="fc-flip-tap-hint">Chạm thẻ để lật</span>
            </div>
            <div class="fc-flip-content">
              <div class="fc-face-text fc-study-text">${formatCardContentHtml(showFrontText)}</div>
              ${frontImgHtml}
              ${hintBlockHtml}
            </div>
          </section>

          <section class="fc-flip-face is-back is-kind-${showBackSubType}" aria-hidden="${study.flipped ? 'false' : 'true'}" data-fc-flip-surface="1">
            <div class="fc-flip-face-head">
              <span class="fc-flip-label ${isMistake ? (isReversed ? 'is-trap' : 'is-safe') : 'is-answer'}">${showBackLabel}</span>
              <span class="fc-flip-tap-hint">${isCram ? 'Đang ở Ôn tự do' : `EF ${card.srs.easeFactor} · Lần ${card.srs.repetitions}`}</span>
            </div>
            <div class="fc-flip-content">
              <div class="fc-face-text fc-study-text">${formatCardContentHtml(showBackText)}</div>
              ${backImgHtml}
            </div>
          </section>
        </div>
      </div>

      ${cramNavHtml}

      <div class="fc-study-actions" id="fc-study-actions">
        ${buildStudyActionsHtml(card, hasHint, isCram, previews)}
      </div>

      <div class="fc-study-shortcuts" aria-hidden="true">
        <span><kbd>Space</kbd> / <kbd>Enter</kbd> Lật thẻ</span>
        ${isCram ? '<span><kbd>←</kbd> / <kbd>→</kbd> Chuyển thẻ</span>' : ''}
        <span><kbd>1</kbd> Quên · <kbd>2</kbd> Nhớ</span>
        ${hasHint ? '<span><kbd>H</kbd> Gợi ý</span>' : ''}
        <span><kbd>E</kbd> Sửa</span>
        <span><kbd>Esc</kbd> Đóng</span>
      </div>
    `;

    const token = ++studyMathToken;
    const cardEl = document.getElementById('fc-flip-card');
    if (cardEl) {
      requestAnimationFrame(() => {
        if (token !== studyMathToken) return;
        renderMathInScope(cardEl);
      });
    }
  }

  function buildStudyActionsHtml(card, hasHint, isCram, previews) {
    const hintBtn = hasHint
      ? `<button type="button" class="fc-study-hint-btn ${study.hintVisible ? 'active' : ''}" id="btn-fc-study-hint" data-fc-study-act="toggle-hint" aria-expanded="${study.hintVisible ? 'true' : 'false'}">💡 ${study.hintVisible ? 'Ẩn gợi ý' : 'Gợi ý'} <kbd class="fc-inline-kbd">H</kbd></button>`
      : '';

    if (!study.flipped) {
      return `
        <div class="fc-study-flip-row">
          ${hintBtn}
          <button type="button" class="fc-study-reveal-btn" id="btn-fc-study-flip" data-fc-study-act="flip">
            👁 Lật xem đáp án <kbd class="fc-inline-kbd">Space</kbd>
          </button>
        </div>
      `;
    }

    if (isCram) {
      return `
        <div class="fc-study-cram-rate-row">
          <button type="button" class="fc-rate-btn is-again" data-fc-study-act="cram-requeue">
            <span class="fc-rate-key">1</span>
            <span class="fc-rate-title">Quên</span>
            <span class="fc-rate-sub">Xem lại cuối phiên · lưu đã quên</span>
          </button>
          <button type="button" class="fc-rate-btn is-good" data-fc-study-act="cram-pass">
            <span class="fc-rate-key">2</span>
            <span class="fc-rate-title">Nhớ</span>
            <span class="fc-rate-sub">Tiếp theo</span>
          </button>
        </div>
      `;
    }

    const p = previews || getStore()?.previewIntervals(card);
    return `
      <div class="fc-study-rate-grid">
        <button type="button" class="fc-rate-btn is-again" data-fc-rate="1">
          <span class="fc-rate-key">1</span>
          <span class="fc-rate-title">Quên</span>
          <span class="fc-rate-sub">${esc(p?.[1]?.label || 'Ngay')} · lặp lại</span>
        </button>
        <button type="button" class="fc-rate-btn is-good" data-fc-rate="3">
          <span class="fc-rate-key">2</span>
          <span class="fc-rate-title">Nhớ</span>
          <span class="fc-rate-sub">${esc(p?.[3]?.label || '1n')}</span>
        </button>
      </div>
    `;
  }

  function renderStudySummary(stage) {
    const store = getStore();
    const isCram = study.mode === 'cram';
    const elapsedMs = Math.max(0, (study.endedAt || Date.now()) - (study.startedAt || Date.now()));
    const streak = store ? store.getStreak() : { current: 0 };

    const forgottenCnt = isCram ? study.cramRequeuedIds.size : study.forgottenIds.size;
    const totalUniqueDone = isCram ? study.cramPassedIds.size : study.doneIds.size;

    const c1 = study.counts[1] || 0;
    const rememberedCnt = (study.counts[2] || 0) + (study.counts[3] || 0) + (study.counts[4] || 0);
    const totalRated = Math.max(1, c1 + rememberedCnt);

    const breakdownHtml = isCram
      ? `
        <div class="fc-sum-stats-grid is-cram">
          <div class="fc-sum-stat is-again">
            <div class="fc-sum-stat-val">${study.cramRequeuedIds.size}</div>
            <div class="fc-sum-stat-lbl">Quên</div>
          </div>
          <div class="fc-sum-stat is-good">
            <div class="fc-sum-stat-val">${study.cramPassedIds.size}</div>
            <div class="fc-sum-stat-lbl">Nhớ</div>
          </div>
        </div>
        <div class="fc-sum-note">Chế độ <strong>Ôn tự do</strong> giữ nguyên lịch SM-2 &amp; ngày đến hạn (thẻ chọn <strong>Quên</strong> được lưu vào mục <em>Đã từng quên</em>).</div>
      `
      : `
        <div class="fc-sum-dist-bar" aria-label="Phân bố đánh giá">
          ${c1 > 0 ? `<span class="seg is-again" style="width:${(c1 / totalRated) * 100}%;" title="Quên: ${c1}"></span>` : ''}
          ${rememberedCnt > 0 ? `<span class="seg is-good" style="width:${(rememberedCnt / totalRated) * 100}%;" title="Nhớ: ${rememberedCnt}"></span>` : ''}
        </div>
        <div class="fc-sum-stats-grid is-binary">
          <div class="fc-sum-stat is-again">
            <div class="fc-sum-stat-val">${c1}</div>
            <div class="fc-sum-stat-lbl">Quên</div>
          </div>
          <div class="fc-sum-stat is-good">
            <div class="fc-sum-stat-val">${rememberedCnt}</div>
            <div class="fc-sum-stat-lbl">Nhớ</div>
          </div>
        </div>
      `;

    stage.innerHTML = `
      <div class="fc-study-summary" id="fc-study-summary">
        <div class="fc-sum-hero">
          <div class="fc-sum-ico">${isCram ? '🔥' : '🎉'}</div>
          <h3>${isCram ? 'Hoàn thành phiên Ôn tự do!' : 'Hoàn thành 100% thẻ đến hạn!'}</h3>
          <p>${isCram
            ? `Bạn đã ôn xong <strong>${totalUniqueDone}</strong> thẻ trong nhánh này.`
            : `Bạn đã ghi nhớ xong <strong>${totalUniqueDone}</strong> thẻ (${study.totalActions} lượt đánh giá).`}</p>
        </div>

        <div class="fc-sum-kpis">
          <div class="fc-sum-kpi">
            <span class="fc-kpi-label">Đã ôn</span>
            <span class="fc-sum-kpi-val">${totalUniqueDone} thẻ</span>
          </div>
          <div class="fc-sum-kpi">
            <span class="fc-kpi-label">Thời lượng</span>
            <span class="fc-sum-kpi-val">${esc(formatDurationVi(elapsedMs))}</span>
          </div>
          <div class="fc-sum-kpi is-streak">
            <span class="fc-kpi-label">🔥 Streak</span>
            <span class="fc-sum-kpi-val">${streak.current} ngày</span>
          </div>
        </div>

        ${breakdownHtml}

        <div class="fc-sum-actions">
          ${forgottenCnt > 0 ? `<button type="button" class="fc-act-btn is-study" data-fc-study-act="retry-forgotten">↻ Ôn lại thẻ vừa quên (${forgottenCnt})</button>` : ''}
          <button type="button" class="fc-act-btn is-cram" data-fc-study-act="switch-cram">🔥 Chuyển sang Ôn tự do</button>
          <button type="button" class="btn-ghost" data-fc-study-act="close">Đóng</button>
        </div>
      </div>
    `;

    // Trigger soft pastel confetti once when completing 100% due cards in SM-2
    if (!isCram && study.initialCount > 0 && !study.celebrated) {
      study.celebrated = true;
      const summaryEl = document.getElementById('fc-study-summary');
      requestAnimationFrame(() => {
        if (root.StudyOSMotion && typeof root.StudyOSMotion.celebrate === 'function') {
          root.StudyOSMotion.celebrate({ originEl: summaryEl || undefined, intensity: 1 });
        }
      });
    }
  }

  function renderStudyStage() {
    const stage = document.getElementById('fc-study-stage');
    if (!stage) return;
    syncStudyHeader();
    renderCramInlineBar();

    if (study.stage === 'cram-setup') {
      renderStudyCramSetup(stage);
      return;
    }
    if (study.stage === 'empty-due') {
      renderStudyEmptyDue(stage);
      return;
    }
    if (study.stage === 'summary') {
      renderStudySummary(stage);
      return;
    }
    renderStudyCardStage(stage);
  }

  function finishStudySession() {
    study.stage = 'summary';
    study.endedAt = Date.now();
    study.cramBarOpen = false;
    study.flipped = false;
    renderStudyStage();
  }

  function flipStudyCard(forceVal) {
    if (study.stage !== 'study') return;
    const next = typeof forceVal === 'boolean' ? forceVal : !study.flipped;
    study.flipped = next;

    const flipCard = document.getElementById('fc-flip-card');
    if (flipCard) {
      flipCard.classList.toggle('is-flipped', next);
      const front = flipCard.querySelector('.fc-flip-face.is-front');
      const back = flipCard.querySelector('.fc-flip-face.is-back');
      if (front) front.setAttribute('aria-hidden', next ? 'true' : 'false');
      if (back) back.setAttribute('aria-hidden', next ? 'false' : 'true');
    }

    const card = getActiveStudyCard();
    const actionsEl = document.getElementById('fc-study-actions');
    if (actionsEl && card) {
      const hasHint = Boolean(String(card.hint || '').trim());
      const isCram = study.mode === 'cram';
      const previews = !isCram ? getStore()?.previewIntervals(card) : null;
      actionsEl.innerHTML = buildStudyActionsHtml(card, hasHint, isCram, previews);
    }
  }

  function toggleStudyHint(forceVal) {
    if (study.stage !== 'study') return;
    const card = getActiveStudyCard();
    if (!card || !String(card.hint || '').trim()) return;
    const next = typeof forceVal === 'boolean' ? forceVal : !study.hintVisible;
    study.hintVisible = next;

    const hintBox = document.getElementById('fc-study-hint-box');
    if (hintBox) {
      hintBox.classList.toggle('hidden', !next);
      if (next) renderMathInScope(hintBox);
    }
    const hintBtn = document.getElementById('btn-fc-study-hint');
    if (hintBtn) {
      hintBtn.classList.toggle('active', next);
      hintBtn.setAttribute('aria-expanded', next ? 'true' : 'false');
      hintBtn.innerHTML = `💡 ${next ? 'Ẩn gợi ý' : 'Gợi ý'} <kbd class="fc-inline-kbd">H</kbd>`;
    }
  }

  function advanceToNextStudyCard() {
    const store = getStore();
    study.cursor += 1;
    study.flipped = false;
    study.hintVisible = Boolean(store?.getSettings?.().showHintByDefault);
    if (study.cursor >= study.queue.length || !getActiveStudyCard()) {
      finishStudySession();
      return;
    }
    renderStudyStage();
  }

  function rateStudyCard(quality) {
    if (study.stage !== 'study' || study.mode !== 'sm2' || !study.flipped || study.isAdvancing) return false;
    const store = getStore();
    const card = getActiveStudyCard();
    if (!store || !card) return false;

    const q = Math.max(1, Math.min(4, Math.round(Number(quality) || 3)));
    study.isAdvancing = true;
    study.internalUpdate = true;
    let res = null;
    try {
      res = store.reviewCard(card.id, q);
    } finally {
      study.internalUpdate = false;
    }

    study.counts[q] = (study.counts[q] || 0) + 1;
    study.totalActions += 1;

    if (q === 1) {
      // Quên: re-queue at end of this session until recalled
      study.forgottenIds.add(card.id);
      study.queue.push(card.id);
      const remaining = study.queue.length - study.cursor - 1;
      notifyToast(
        remaining > 0
          ? 'Đã đưa thẻ Quên về cuối hàng đợi để ôn lại.'
          : 'Hãy xem lại thẻ này ngay nhé!',
        { type: 'warn', durationMs: 1800 }
      );
    } else {
      study.doneIds.add(card.id);
    }

    setTimeout(() => {
      study.isAdvancing = false;
    }, 90);
    advanceToNextStudyCard();
    return Boolean(res);
  }

  function findAdjacentStudyIndex(fromIdx, step) {
    const store = getStore();
    if (!store || !Array.isArray(study.queue) || !study.queue.length) return -1;
    let idx = fromIdx + step;
    while (idx >= 0 && idx < study.queue.length) {
      if (store.getCard(study.queue[idx])) return idx;
      idx += step;
    }
    return -1;
  }

  function cramPrevCard() {
    if (study.stage !== 'study' || study.mode !== 'cram' || study.isAdvancing) return false;
    const prevIdx = findAdjacentStudyIndex(study.cursor, -1);
    if (prevIdx < 0) return false;
    const store = getStore();
    study.cursor = prevIdx;
    study.flipped = false;
    study.hintVisible = Boolean(store?.getSettings?.().showHintByDefault);
    renderStudyStage();
    focusStudyBox();
    return true;
  }

  function cramNextCard() {
    if (study.stage !== 'study' || study.mode !== 'cram' || study.isAdvancing) return false;
    const nextIdx = findAdjacentStudyIndex(study.cursor, 1);
    if (nextIdx < 0) return false;
    const store = getStore();
    study.cursor = nextIdx;
    study.flipped = false;
    study.hintVisible = Boolean(store?.getSettings?.().showHintByDefault);
    renderStudyStage();
    focusStudyBox();
    return true;
  }

  function cramPassCard() {
    if (study.stage !== 'study' || study.mode !== 'cram' || study.isAdvancing) return;
    const card = getActiveStudyCard();
    if (!card) {
      finishStudySession();
      return;
    }
    study.isAdvancing = true;
    study.cramPassedIds.add(card.id);
    study.totalActions += 1;
    setTimeout(() => {
      study.isAdvancing = false;
    }, 80);
    advanceToNextStudyCard();
  }

  function cramRequeueCard() {
    if (study.stage !== 'study' || study.mode !== 'cram' || study.isAdvancing) return;
    const card = getActiveStudyCard();
    if (!card) {
      finishStudySession();
      return;
    }
    const store = getStore();
    study.isAdvancing = true;
    study.internalUpdate = true;
    try {
      if (store && typeof store.markCardForgotten === 'function') {
        store.markCardForgotten(card.id);
      }
    } finally {
      study.internalUpdate = false;
    }
    study.cramRequeuedIds.add(card.id);
    study.queue.push(card.id);
    study.totalActions += 1;
    notifyToast('Đã lưu thẻ vào "Đã từng quên" & đưa về cuối phiên.', { type: 'warn', durationMs: 1800 });
    setTimeout(() => {
      study.isAdvancing = false;
    }, 80);
    advanceToNextStudyCard();
  }

  function startCramQueueFromOpts() {
    const store = getStore();
    if (!store) return false;
    const candidates = getCramCandidateCards(study.cramOpts);
    if (!candidates.length) {
      notifyToast('Không có thẻ nào khớp bộ lọc Ôn tự do này.', { type: 'warn' });
      return false;
    }
    let ids = candidates.map((c) => c.id);
    if (study.cramOpts.shuffle) {
      ids = shuffleArray(ids);
    }
    study.stage = 'study';
    study.mode = 'cram';
    study.queue = ids;
    study.cursor = 0;
    study.initialCount = ids.length;
    study.doneIds = new Set();
    study.forgottenIds = new Set();
    study.cramPassedIds = new Set();
    study.cramRequeuedIds = new Set();
    study.counts = { 1: 0, 2: 0, 3: 0, 4: 0 };
    study.totalActions = 0;
    study.startedAt = Date.now();
    study.endedAt = 0;
    study.flipped = false;
    study.hintVisible = Boolean(store.getSettings?.().showHintByDefault);
    study.celebrated = false;
    study.cramBarOpen = false;
    renderStudyStage();
    focusStudyBox();
    return true;
  }

  function focusStudyBox() {
    try {
      const box = document.querySelector('#modal-fc-study .fc-study-box');
      if (box && typeof box.focus === 'function') {
        box.focus({ preventScroll: true });
      }
    } catch {}
  }

  function openStudySession(options = {}) {
    if (!ui.initialized) init();
    const store = getStore();
    if (!store) return false;

    const opts = (options && typeof options === 'object') ? options : {};
    const mode = opts.mode === 'cram' ? 'cram' : 'sm2';
    const settings = store.getSettings ? store.getSettings() : { cramShuffle: true, showHintByDefault: false };

    study.mode = mode;
    study.allSubjects = Boolean(opts.allSubjects);
    study.subjectKey = study.allSubjects
      ? ''
      : (opts.subjectKey !== undefined ? (opts.subjectKey || ui.subjectKey) : ui.subjectKey);
    study.nodeId = study.allSubjects
      ? ''
      : (opts.nodeId !== undefined ? (opts.nodeId || '') : ui.nodeId);
    study.customCardIds = Array.isArray(opts.customCardIds) && opts.customCardIds.length
      ? opts.customCardIds.slice()
      : null;
    study.customLabel = opts.customLabel || (study.allSubjects ? 'Tất cả môn học — Đến hạn hôm nay' : '');
    study.branchLabel = study.allSubjects
      ? 'Tất cả môn học'
      : resolveBranchLabel(study.subjectKey, study.nodeId);

    study.cramOpts = {
      includeDescendants: typeof opts.includeDescendants === 'boolean' ? opts.includeDescendants : ui.includeDescendants,
      deckType: (opts.deckType === 'theory' || opts.deckType === 'mistake' || opts.deckType === 'all') ? opts.deckType : ui.deckFilter,
      levelFilter: (opts.levelFilter === 'forgotten' || opts.levelFilter === 'weak') ? 'forgotten' : 'all',
      shuffle: typeof opts.shuffle === 'boolean' ? opts.shuffle : (settings.cramShuffle !== false),
      reverse: Boolean(opts.reverse)
    };
    study.cramBarOpen = false;
    study.doneIds = new Set();
    study.forgottenIds = new Set();
    study.cramPassedIds = new Set();
    study.cramRequeuedIds = new Set();
    study.counts = { 1: 0, 2: 0, 3: 0, 4: 0 };
    study.totalActions = 0;
    study.startedAt = Date.now();
    study.endedAt = 0;
    study.flipped = false;
    study.hintVisible = Boolean(settings.showHintByDefault);
    study.celebrated = false;
    study.open = true;

    const modal = document.getElementById('modal-fc-study');

    if (mode === 'cram') {
      if (opts.skipSetup) {
        if (!startCramQueueFromOpts()) {
          study.stage = 'cram-setup';
        }
      } else {
        study.stage = 'cram-setup';
        study.queue = [];
        study.cursor = 0;
        study.initialCount = 0;
        renderStudyStage();
      }
      openModalEl(modal);
      focusStudyBox();
      return true;
    }

    // SM-2 Mode
    let dueIds = [];
    if (study.customCardIds) {
      dueIds = study.customCardIds.filter((cid) => Boolean(store.getCard(cid)));
    } else {
      const dueCards = store.getDueQueue({
        subjectKey: study.allSubjects ? '' : study.subjectKey,
        nodeId: study.allSubjects ? '' : study.nodeId,
        includeDescendants: study.nodeId === ORPHAN_NODE_ID ? false : study.cramOpts.includeDescendants !== false,
        deckType: study.cramOpts.deckType || 'all',
        orphansOnly: study.nodeId === ORPHAN_NODE_ID
      });
      dueIds = dueCards.map((c) => c.id);
    }

    if (!dueIds.length) {
      study.stage = 'empty-due';
      study.queue = [];
      study.cursor = 0;
      study.initialCount = 0;
    } else {
      study.stage = 'study';
      study.queue = dueIds;
      study.cursor = 0;
      study.initialCount = dueIds.length;
    }

    renderStudyStage();
    openModalEl(modal);
    focusStudyBox();
    return true;
  }

  function closeStudySession() {
    study.open = false;
    study.cramBarOpen = false;
    closeModalEl(document.getElementById('modal-fc-study'));
  }

  // Extensible hooks for Phase 3 & Phase 4
  function handleStudyClick(mode) {
    openStudySession({
      mode,
      subjectKey: ui.subjectKey,
      nodeId: ui.nodeId,
      includeDescendants: ui.includeDescendants,
      deckType: ui.deckFilter
    });
  }

  // ================= PHASE 4: AI HUB (#modal-fc-ai-hub) =================
  function getEffectiveAiCardCount(opts) {
    const preset = opts.cardCountPreset || 'auto';
    if (preset === 'auto') return null;
    if (preset === 'custom') {
      const n = Math.round(Number(opts.cardCountCustom) || 0);
      return n >= 1 && n <= 50 ? n : null;
    }
    const n = Math.round(Number(preset) || 0);
    return n >= 1 && n <= 50 ? n : null;
  }

  function getValidTopicOptionsForSubject(subjectKey) {
    const sub = getSubjectById(subjectKey);
    if (!sub || !Array.isArray(sub.topics)) return [];
    const hiddenSet = getHiddenNodeSet();
    const out = [];
    function walk(nodes, depth, pathNames) {
      if (!Array.isArray(nodes) || depth > MAX_TREE_DEPTH) return;
      nodes.forEach((n) => {
        if (!n || !n.id) return;
        if (isExamKindNode(n)) return;
        if (hiddenSet && hiddenSet.has(n.id)) return;
        const name = String(n.name || 'Không tên').trim() || 'Không tên';
        const curPath = pathNames.concat([name]);
        out.push({
          id: String(n.id),
          name,
          depth,
          pathLabel: curPath.join(' › '),
          node: n
        });
        if (Array.isArray(n.subtopics) && n.subtopics.length) {
          walk(n.subtopics, depth + 1, curPath);
        }
      });
    }
    walk(sub.topics, 1, []);
    return out;
  }

  function buildSubjectSyllabusForPrompt(subjectKey) {
    const sub = getSubjectById(subjectKey);
    const subjectName = sub ? String(sub.name || 'Môn học') : 'Môn học';
    const items = getValidTopicOptionsForSubject(subjectKey);
    if (!items.length) {
      return { text: '', count: 0, totalCount: 0, truncated: false, subjectName };
    }
    const MAX_PROMPT_NODES = 250;
    const truncated = items.length > MAX_PROMPT_NODES;
    const sliced = truncated ? items.slice(0, MAX_PROMPT_NODES) : items;
    const lines = sliced.map((it) => {
      const indent = '  '.repeat(Math.max(0, it.depth - 1));
      return `${indent}- [${it.id}] ${it.name}`;
    });
    if (truncated) {
      lines.push(`... (đã rút gọn ở ${MAX_PROMPT_NODES}/${items.length} mục đầu để prompt gọn nhẹ)`);
    }
    return {
      text: lines.join('\n'),
      count: sliced.length,
      totalCount: items.length,
      truncated,
      subjectName
    };
  }

  function resolveAiCardTargetNode(subjectKey, rawNodeId, rawNodePath) {
    const items = getValidTopicOptionsForSubject(subjectKey);
    if (!items.length) return '';
    const cleanId = String(rawNodeId || '').trim();
    if (cleanId) {
      const exact = items.find((it) => it.id === cleanId);
      if (exact) return exact.id;
    }
    const cleanPath = String(rawNodePath || '').trim();
    const candidates = [];
    if (cleanPath) {
      const parts = cleanPath.split(/[›>/]+/).map((p) => p.trim()).filter(Boolean);
      if (parts.length) candidates.push(parts[parts.length - 1]);
      candidates.push(cleanPath);
    }
    if (cleanId) candidates.push(cleanId);

    for (let i = 0; i < candidates.length; i++) {
      const norm = normalizeText(candidates[i]);
      if (!norm) continue;
      // Prefer exact normalized node name match (deepest match wins when tied? keep first deepest)
      let best = null;
      for (let j = 0; j < items.length; j++) {
        const it = items[j];
        if (normalizeText(it.name) === norm || normalizeText(it.pathLabel) === norm) {
          if (!best || it.depth > best.depth) best = it;
        }
      }
      if (best) return best.id;
    }
    return '';
  }

  function buildAiFlashcardPrompt(options = {}) {
    const activeSubjectKey = options.subjectKey || aiHub.impSubjectKey || ui.subjectKey;
    const o = Object.assign({
      subject: aiHub.ctxSubject || 'Toán TN THPT',
      topic: aiHub.ctxTopic || '',
      chapter: aiHub.ctxChapter || '',
      lesson: aiHub.ctxLesson || '',
      subtopic: aiHub.ctxSubtopic || '',
      sourceType: aiHub.sourceType || 'image',
      deckMode: aiHub.deckMode || 'theory',
      detailLevel: aiHub.detailLevel || 'concise',
      cardCountPreset: aiHub.cardCountPreset || 'auto',
      cardCountCustom: aiHub.cardCountCustom || 12,
      autoSubtopic: aiHub.autoSubtopic !== false,
      extraNote: aiHub.extraNote || ''
    }, options || {});

    const subjectLabel = String(o.subject || 'Toán / Vật lí / Hóa học').trim() || 'Toán / Vật lí / Hóa học';
    const syllabus = o.sourceType === 'mistake' ? buildSubjectSyllabusForPrompt(activeSubjectKey) : null;
    const hasSyllabus = Boolean(syllabus && syllabus.count > 0);

    const ctxLines = [
      `- Môn học: ${subjectLabel}`,
      `- Chuyên đề (Tầng 1): ${String(o.topic || '').trim() || '(theo tài liệu đính kèm)'}`,
      `- Chương / Phần (Tầng 2): ${String(o.chapter || '').trim() || '(theo tài liệu đính kèm)'}`,
      `- Bài học (Tầng 3): ${String(o.lesson || '').trim() || '(theo tài liệu đính kèm)'}`
    ];
    if (String(o.subtopic || '').trim()) {
      ctxLines.push(`- Mục nhỏ (Tầng 4): ${String(o.subtopic).trim()}`);
    }

    let sourceTitle = '';
    let sourceBlock = '';
    if (o.sourceType === 'video') {
      sourceTitle = 'Video bài giảng / Transcript / Ghi chú dài';
      sourceBlock = [
        '### HƯỚNG DẪN XỬ LÝ NGUỒN (VIDEO / TRANSCRIPT / GHI CHÚ DÀI):',
        '- Lọc đúng các ý cốt lõi theo trình tự mạch giảng; **bỏ qua toàn bộ** lời chào, dẫn nhập, lặp lại, ví dụ lan man không cần thiết.',
        '- Tách định nghĩa, công thức, định lý, dấu hiệu nhận biết và quy trình giải nhanh thành thẻ `theory`.',
        '- Bất kỳ chỗ nào giáo viên nhấn mạnh *"chỗ này hay sai"*, *"lưu ý"*, *"cẩn thận bẫy"*, *"quên điều kiện"* đều phải tách riêng thành thẻ `mistake` theo cặp *Bẫy / Tình huống dễ sai* → *Cách tránh & Cách làm đúng*.',
        '- Nếu transcript bị lỗi nghe nhầm ký hiệu toán/lí/hóa, hãy tự đối chiếu ngữ cảnh và chuẩn hóa lại chính xác bằng LaTeX.'
      ].join('\n');
    } else if (o.sourceType === 'mistake') {
      sourceTitle = 'Ảnh bài làm bị sai / Đề kiểm tra';
      const mistakeLines = [
        '### HƯỚNG DẪN XỬ LÝ NGUỒN (ẢNH BÀI LÀM SAI / ĐỀ KIỂM TRA):',
        '- Đọc kỹ cả đề bài gốc lẫn phần bài làm sai / chỗ giáo viên gạch đỏ, chấm sai của học sinh.',
        '- Xác định **chính xác nguyên nhân gốc rễ gây sai** (thiếu điều kiện xác định, nhầm dấu, sai đơn vị, quên trường hợp biên, đọc nhầm đề, chọn nhầm công thức, hoặc biến đổi sai).',
        '- Tạo thẻ `mistake` theo cấu trúc bắt buộc: Mặt trước mô tả **bẫy / tình huống sai cụ thể** (ngắn gọn, kích hoạt phản xạ phát hiện lỗi), Mặt sau chỉ rõ **vì sao sai + cách tránh + công thức/bước làm đúng** (có thể kèm 1 ví dụ cực ngắn minh họa).',
        '- Nếu người dùng chọn chế độ có lý thuyết, tạo thẻ `theory` nhắc lại ngắn gọn đúng công thức/định lý nền đang bị hổng (mỗi công thức 1 thẻ riêng).'
      ];
      if (hasSyllabus) {
        mistakeLines.push('- **BẮT BUỘC PHÂN LOẠI CHUYÊN ĐỀ**: Với MỖI câu làm sai trong ảnh, hãy đối chiếu mục lục bên dưới, chọn đúng chuyên đề/bài học cụ thể nhất và ghi chính xác mã ID trong ngoặc vuông `[...]` vào trường `"nodeId"` của thẻ đó (nếu không khớp mục nào thì để `"nodeId": ""`).');
      }
      sourceBlock = mistakeLines.join('\n');
    } else {
      sourceTitle = 'Ảnh chụp vở / SGK / Slide bài giảng';
      sourceBlock = [
        '### HƯỚNG DẪN XỬ LÝ NGUỒN (ẢNH CHỤP VỞ / SGK / SLIDE):',
        '- OCR cực kỹ mọi ký hiệu toán/lí/hóa, **bảng biến thiên / bảng xét dấu**, phân số, căn thức, tích phân, giới hạn, chỉ số trên/dưới, mũi tên phản ứng và **điều kiện xác định / điều kiện có nghiệm**.',
        '- Đọc cả **chú thích viết tay, phần đóng khung, gạch chân, bôi đỏ bên lề** — đây thường là mẹo giải nhanh hoặc lỗi hay mắc rất quan trọng.',
        '- Tuyệt đối không bỏ sót điều kiện áp dụng công thức (miền xác định, đơn vị chuẩn SI, điều kiện xảy ra phản ứng, dấu `=`).',
        '- Tự chuyển các bảng / sơ đồ / dòng ghi chép rời rạc thành câu hỏi gợi nhớ súc tích theo nguyên tắc Active Recall.'
      ].join('\n');
    }

    const syllabusBlock = hasSyllabus
      ? [
        `### MỤC LỤC CÁC CHUYÊN ĐỀ CỦA MÔN ${syllabus.subjectName} (BẮT BUỘC PHÂN LOẠI):`,
        'Dưới đây là toàn bộ cây chuyên đề hiện có (đã lọc bỏ mục Đề thi). Hãy tự động gắn mỗi thẻ vào đúng ID `[...]` cụ thể nhất (ưu tiên Bài / Chương sát nhất với câu hỏi):',
        '```text',
        syllabus.text,
        '```'
      ].join('\n')
      : '';

    let deckBlock = '';
    if (o.deckMode === 'theory') {
      deckBlock = 'CHỈ tạo thẻ thuộc bộ **`"theory"`** (định nghĩa, công thức, định lý, phương pháp giải, dấu hiệu nhận biết, điều kiện áp dụng). Không tạo thẻ `"mistake"`.';
    } else if (o.deckMode === 'mistake') {
      deckBlock = 'CHỈ tạo thẻ thuộc bộ **`"mistake"`** (bẫy trắc nghiệm, lỗi điều kiện, nhầm dấu/đơn vị, trường hợp đặc biệt dễ quên). Không tạo thẻ `"theory"`. Mỗi thẻ phải nêu rõ *Bẫy / Tình huống dễ sai* ở `front` và *Tại sao sai + Cách tránh & Cách làm đúng* ở `back`.';
    } else {
      deckBlock = 'Tạo **CẢ 2 bộ thẻ** (`"theory"` và `"mistake"`): khoảng 60–70% thẻ `"theory"` (kiến thức nền, công thức, quy trình giải) và 30–40% thẻ `"mistake"` (bẫy hay gặp, lỗi điều kiện, trường hợp biên, phản ví dụ).';
    }

    let detailBlock = '';
    if (o.detailLevel === 'concise') {
      detailBlock = '**Cô đọng công thức**: Siêu ngắn gọn để ôn cấp tốc; tập trung công thức cốt lõi, dấu hiệu nhận biết 1–2 dòng, không giải thích dài dòng.';
    } else if (o.detailLevel === 'deep') {
      detailBlock = '**Phân tích sâu bẫy & mẹo**: Đào sâu bản chất, kèm điều kiện biên, phản ví dụ ngắn, mẹo kiểm tra nhanh bằng CASIO/thử số và phân biệt với dạng dễ nhầm (vẫn giữ mỗi thẻ 1 ý nguyên tử, không viết thành bài luận dài).';
    } else {
      detailBlock = '**Chuẩn thi HSG TP.HCM / TN THPT**: Cân bằng giữa công thức chính xác, điều kiện áp dụng và các bẫy/lưu ý thực chiến hay xuất hiện trong đề thi.';
    }

    const explicitCount = typeof o.cardCount === 'number' && o.cardCount > 0
      ? Math.min(50, Math.round(o.cardCount))
      : getEffectiveAiCardCount(o);
    const countLine = explicitCount
      ? `Tạo đúng khoảng **${explicitCount} thẻ** chất lượng cao nhất, không nhồi thẻ trùng ý.`
      : 'Số lượng thẻ: **Tự động** chọn hợp lý theo mật độ kiến thức trong tài liệu (thường 8–18 thẻ), ưu tiên chất lượng hơn số lượng.';

    const subtopicRule = o.autoSubtopic
      ? 'ĐƯỢC PHÉP tự chia nhóm kiến thức vào trường `"subtopic"` (tên ngắn 3–7 từ, rõ ràng, nhất quán giữa các thẻ cùng mục — ví dụ `"Điều kiện cần cực trị"`, `"Dấu hiệu 2 tìm cực trị"`).'
      : `KHÔNG tự chia mục nhỏ mới: để \`"subtopic": "${String(o.subtopic || '').replace(/"/g, '\\"').trim()}"\` (hoặc chuỗi rỗng \`""\` nếu không có).`;

    const extraNote = String(o.extraNote || '').trim();
    const extraNoteBlock = extraNote
      ? `\n### GHI CHÚ RIÊNG TỪ HỌC SINH:\n- ${extraNote}\n`
      : '';

    const sampleNodeId = hasSyllabus
      ? (getValidTopicOptionsForSubject(activeSubjectKey)[0]?.id || 'node_id_tu_muc_luc')
      : '';

    const exampleCards = [];
    if (o.deckMode === 'theory' || o.deckMode === 'both') {
      const theoryCard = {
        deckType: 'theory',
        subtopic: String(o.subtopic || 'Dấu hiệu 2 tìm cực trị').trim() || 'Dấu hiệu 2 tìm cực trị',
        front: 'Khi $f\'(x_0) = 0$ và $f\'\'(x_0) > 0$ thì $x_0$ là cực đại hay cực tiểu?',
        back: '$x_0$ là **điểm cực tiểu**.',
        hint: 'Dấu dương → đáy (tiểu).',
        tags: ['cuc-tri', 'dao-ham']
      };
      if (hasSyllabus) theoryCard.nodeId = sampleNodeId;
      exampleCards.push(theoryCard);
    }
    if (o.deckMode === 'mistake' || o.deckMode === 'both') {
      const mistakeCard = {
        deckType: 'mistake',
        subtopic: String(o.subtopic || 'Điều kiện cần cực trị').trim() || 'Điều kiện cần cực trị',
        front: "Bẫy: Nếu $f'(x_0) = 0$ thì kết luận $x_0$ là điểm cực trị đúng không?",
        back: "**SAI!** Phải kiểm tra $f'(x)$ **đổi dấu** qua $x_0$ (phản ví dụ: $f(x) = x^3$ tại $x=0$).",
        hint: 'Kiểm tra đổi dấu $f\'(x)$.',
        tags: ['bay-thuong-gap', 'dieu-kien-du']
      };
      if (hasSyllabus) mistakeCard.nodeId = sampleNodeId;
      exampleCards.push(mistakeCard);
    }

    const exampleJson = JSON.stringify({
      format: 'studyos_flashcards_v1',
      context: {
        subject: subjectLabel,
        topic: String(o.topic || 'Ứng dụng đạo hàm').trim() || 'Ứng dụng đạo hàm',
        lesson: String(o.lesson || o.chapter || 'Cực trị của hàm số').trim() || 'Cực trị của hàm số'
      },
      cards: exampleCards
    }, null, 2);

    const fieldDocs = [
      '   - `"deckType"`: chỉ nhận `"theory"` (Lý thuyết) hoặc `"mistake"` (Lỗi sai hay mắc).',
      '   - `"subtopic"`: tên mục nhỏ ngắn gọn (hoặc `""`).'
    ];
    if (hasSyllabus) {
      fieldDocs.push('   - `"nodeId"`: mã ID chính xác lấy trong `[...]` của mục lục chuyên đề ở trên (hoặc `""` nếu không khớp mục nào).');
    }
    fieldDocs.push(
      '   - `"front"`: câu hỏi / tình huống gợi nhớ (bắt buộc, hỗ trợ `$...$` và `**đậm**`).',
      '   - `"back"`: câu trả lời cô đọng / cách tránh & làm đúng (bắt buộc, hỗ trợ `$...$`, `$$...$$`, xuống dòng `\\n`).',
      '   - `"hint"`: gợi ý ngắn (có thể `""`).',
      '   - `"tags"`: mảng 1–4 từ khóa không dấu/viết thường nối gạch ngang (VD: `["cuc-tri", "bay-thuong-gap"]`).'
    );

    return [
      `Bạn là **Chuyên gia sư phạm ${subjectLabel}** luyện thi **Học sinh giỏi TP.HCM** và **Tốt nghiệp THPT 2027**, chuyên thiết kế Flashcard Active Recall & Spaced Repetition (SM-2) chất lượng cao.`,
      '',
      '### NGỮ CẢNH BÀI HỌC:',
      ...ctxLines,
      `- Nguồn đầu vào: ${sourceTitle}`,
      '',
      sourceBlock,
      syllabusBlock ? '' : null,
      syllabusBlock || null,
      '',
      '### YÊU CẦU BỘ THẺ, MỨC ĐỘ & SỐ LƯỢNG:',
      `- **Loại bộ thẻ**: ${deckBlock}`,
      `- **Mức độ chi tiết**: ${detailBlock}`,
      `- **Số lượng thẻ**: ${countLine}`,
      `- **Quy tắc \`subtopic\`**: ${subtopicRule}`,
      extraNoteBlock.trimEnd(),
      '',
      '### QUY TẮC SƯ PHẠM BẮT BUỘC (ATOMIC CARD):',
      '1. **CHIA NHỎ THÀNH NHIỀU THẺ — 1 thẻ = 1 ý nguyên tử**: Bắt buộc tách nhỏ kiến thức thành nhiều thẻ rời; mỗi thẻ chỉ hỏi và trả lời **1 ý / 1 công thức / 1 tính chất / 1 lỗi sai nhỏ nhất**. **TUYỆT ĐỐI KHÔNG bao nguyên một phần kiến thức, cả mục lớn hay gộp 3–4 ý vào chung 1 thẻ flashcard.**',
      '2. **Mặt trước (`front`)** phải hỏi trúng trọng tâm, rõ ràng, buộc não phải tự truy xuất kiến thức (không viết mơ hồ kiểu "Nói về phần A").',
      '3. **Mặt sau (`back`)** **cực ngắn gọn (chỉ 1–3 dòng)**, chuẩn xác, dễ quét mắt (dùng `**in đậm**` từ khóa quan trọng), tuyệt đối không chép nguyên đoạn văn dài hay giải thích lan man.',
      '4. **Gợi ý (`hint`)** ngắn gọn (1 cụm định hướng tư duy, không lộ đáp án) hoặc để chuỗi rỗng `""`.',
      '5. Không tạo các thẻ trùng ý hoặc chỉ đổi cách diễn đạt.',
      '',
      '### QUY TẮC ĐỊNH DẠNG JSON & KATEX NGHIÊM NGẶT:',
      '1. **CHỈ xuất DUY NHẤT 1 khối JSON hợp lệ** đặt trong ```` ```json ... ``` ```` — **không** viết thêm giải thích ngoài khối JSON.',
      '2. Trường gốc bắt buộc có `"format": "studyos_flashcards_v1"`, `"context": { "subject", "topic", "lesson" }`, và `"cards": [...]`.',
      '3. **BẮT BUỘC dùng double-backslash trong JSON cho MỌI lệnh LaTeX**: viết `\\\\frac{a}{b}`, `\\\\sqrt{x}`, `\\\\Rightarrow`, `\\\\int`, `\\\\sum`, `\\\\lim`, `\\\\alpha`, `\\\\le`, `\\\\ge`, `\\\\neq`, `\\\\vec{u}`, `\\\\text{...}`. Tuyệt đối **KHÔNG** dùng single backslash (`\\frac`) vì sẽ làm hỏng `JSON.parse`.',
      '4. Bọc mọi công thức toán/lí/hóa trong `$...$` (inline) hoặc `$$...$$` (block). Không dùng ký tự Unicode lỗi thay cho công thức LaTeX.',
      '5. Giải thích các trường bắt buộc trong mỗi phần tử của `"cards"`:',
      ...fieldDocs,
      '',
      '### VÍ DỤ MẪU ĐÚNG CHUẨN JSON:',
      '```json',
      exampleJson,
      '```',
      '',
      'Bây giờ hãy đọc kỹ tài liệu tôi cung cấp ngay bên dưới / đính kèm và xuất ra **duy nhất 1 khối JSON** đúng chuẩn trên.'
    ].filter((line) => line !== null).filter((line, idx, arr) => !(line === '' && arr[idx - 1] === '')).join('\n');
  }

  async function copyTextWithFallback(text) {
    const val = String(text || '');
    if (!val) return false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(val);
        return true;
      }
    } catch {}
    try {
      const ta = document.createElement('textarea');
      ta.value = val;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return Boolean(ok);
    } catch {
      return false;
    }
  }

  function buildSampleAiResponseJson() {
    // Intentionally includes explanatory text around ```json and single-backslash LaTeX
    // to verify resilient extraction + automatic LaTeX backslash repair + dedupe + subtopic creation.
    const subjectName = aiHub.ctxSubject || getSubjectById(aiHub.impSubjectKey || ui.subjectKey)?.name || 'Toán TN';
    const topicName = aiHub.ctxTopic || 'Ứng dụng đạo hàm';
    const lessonName = aiHub.ctxLesson || aiHub.ctxChapter || 'Cực trị của hàm số';
    return [
      'Dưới đây là bộ thẻ Flashcard gợi ý dựa trên nội dung bài học:',
      '',
      '```json',
      '{',
      '  "format": "studyos_flashcards_v1",',
      '  "context": {',
      `    "subject": ${JSON.stringify(subjectName)},`,
      `    "topic": ${JSON.stringify(topicName)},`,
      `    "lesson": ${JSON.stringify(lessonName)}`,
      '  },',
      '  "cards": [',
      '    {',
      '      "deckType": "theory",',
      '      "subtopic": "Dấu hiệu 2 tìm cực trị",',
      '      "front": "Nêu công thức **dấu hiệu 2** tìm cực trị tại $x_0$ với $f\'(x_0) = 0$?",',
      '      "back": "Nếu $f\'\'(x_0) > 0 \\Rightarrow$ **cực tiểu**; nếu $f\'\'(x_0) < 0 \\Rightarrow$ **cực đại**. Ví dụ với phân thức $y = \\frac{a}{b} x^2 + c$ thì $y\'\' = \\frac{2a}{b}$.",',
      '      "hint": "Dấu của $f\'\'(x_0)$ ngược với tên gọi (dương = tiểu, âm = đại).",',
      '      "tags": ["cuc-tri", "dau-hieu-2"]',
      '    },',
      '    {',
      '      "deckType": "mistake",',
      '      "subtopic": "Điều kiện cần cực trị",',
      '      "front": "Bẫy: Giải phương trình $f\'(x) = 0$ ra nghiệm $x_0$ thì có được kết luận ngay $x_0$ là cực trị?",',
      '      "back": "**SAI!** Ví dụ $f(x) = x^3$ có $f\'(0) = 0$ nhưng $f\'(x) = 3x^2 \\ge 0$ không đổi dấu qua $0$ nên không có cực trị.",',
      '      "hint": "Kiểm tra điều kiện đổi dấu hoặc nghiệm bội lẻ của $f\'(x)$.",',
      '      "tags": ["bay-thuong-gap", "dieu-kien-du"]',
      '    },',
      '    {',
      '      "deckType": "theory",',
      '      "subtopic": "Dấu hiệu 2 tìm cực trị",',
      '      "front": "Công thức tìm giá trị cực trị của hàm bậc ba $y = \\frac{1}{3}x^3 - x + 2$ tại $x = 1$?",',
      '      "back": "Ta có $y\' = x^2 - 1 = 0 \\Leftrightarrow x = \\pm 1$ và $y\'\'(1) = 2 > 0$ nên $x=1$ là điểm cực tiểu với $y_{\\text{CT}} = \\frac{4}{3}$.",',
      '      "hint": "Thay $x_0$ vào hàm gốc $y$, không phải $y\'$.",',
      '      "tags": ["ham-bac-ba", "gia-tri-cuc-tri"]',
      '    }',
      '  ]',
      '}',
      '```',
      '',
      'Chúc bạn ôn tập hiệu quả!'
    ].join('\n');
  }

  function resolveParentDepthInfo(subjectKey, parentNodeId) {
    const sub = getSubjectById(subjectKey);
    if (!sub || !parentNodeId || parentNodeId === ORPHAN_NODE_ID) {
      return { subject: sub, parentNode: null, depth: 0, children: Array.isArray(sub?.topics) ? sub.topics : [] };
    }
    const idx = buildSubjectIndex(sub);
    const parentNode = idx.nodeById.get(parentNodeId) || null;
    if (!parentNode) {
      return { subject: sub, parentNode: null, depth: 0, children: Array.isArray(sub?.topics) ? sub.topics : [] };
    }
    return {
      subject: sub,
      parentNode,
      depth: idx.depthById.get(parentNodeId) || 1,
      children: Array.isArray(parentNode.subtopics) ? parentNode.subtopics : []
    };
  }

  function getSubtopicStatus(subtopicName, overrideParentId) {
    const clean = String(subtopicName || '').trim();
    if (!clean || !aiHub.impAutoSubtopic) return { kind: 'none', label: '' };
    const effectiveParent = overrideParentId !== undefined ? overrideParentId : aiHub.impNodeId;
    const info = resolveParentDepthInfo(aiHub.impSubjectKey, effectiveParent);
    const norm = normalizeText(clean);
    const existing = info.children.find((c) => c && normalizeText(c.name || '') === norm);
    if (existing) {
      return { kind: 'existing', label: '✓ Mục đã có', existingId: existing.id };
    }
    if (info.depth >= MAX_TREE_DEPTH) {
      return { kind: 'max_depth', label: '⚠ Tầng 4 — gắn mục hiện tại' };
    }
    return { kind: 'new', label: `✨ Sẽ tạo Tầng ${info.depth + 1}` };
  }

  function syncAiPromptInputsFromState() {
    const map = [
      ['fc-ai-ctx-subject', aiHub.ctxSubject],
      ['fc-ai-ctx-topic', aiHub.ctxTopic],
      ['fc-ai-ctx-chapter', aiHub.ctxChapter],
      ['fc-ai-ctx-lesson', aiHub.ctxLesson],
      ['fc-ai-ctx-subtopic', aiHub.ctxSubtopic],
      ['fc-ai-extra-note', aiHub.extraNote]
    ];
    map.forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (el) el.value = val || '';
    });
    const autoSub = document.getElementById('fc-ai-auto-subtopic');
    if (autoSub) autoSub.checked = Boolean(aiHub.autoSubtopic);

    document.querySelectorAll('#fc-ai-source-grid .fc-ai-source-card').forEach((b) => {
      b.classList.toggle('active', b.dataset.aiSource === aiHub.sourceType);
    });
    document.querySelectorAll('#fc-ai-deck-mode-row .fc-ai-seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.aiDeckMode === aiHub.deckMode);
    });
    document.querySelectorAll('#fc-ai-detail-row .fc-ai-seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.aiDetail === aiHub.detailLevel);
    });
    document.querySelectorAll('#fc-ai-count-chips .fc-ai-chip').forEach((b) => {
      b.classList.toggle('active', b.dataset.aiCount === aiHub.cardCountPreset);
    });
    const customCnt = document.getElementById('fc-ai-count-custom');
    if (customCnt) {
      customCnt.value = aiHub.cardCountPreset === 'custom' ? String(aiHub.cardCountCustom || '') : '';
    }
  }

  function updateAiPromptPreview() {
    const prompt = buildAiFlashcardPrompt();
    const ta = document.getElementById('fc-ai-prompt-preview');
    const charEl = document.getElementById('fc-ai-prompt-chars');
    if (ta) ta.value = prompt;
    if (charEl) charEl.textContent = `${prompt.length.toLocaleString('vi-VN')} ký tự`;
    if (aiHub.activeTab === 'prompt') {
      const infoEl = document.getElementById('fc-ai-footer-info');
      if (infoEl) {
        if (aiHub.sourceType === 'mistake') {
          const syl = buildSubjectSyllabusForPrompt(aiHub.impSubjectKey || ui.subjectKey);
          if (syl.count > 0) {
            const truncNote = syl.truncated ? ` (rút gọn từ ${syl.totalCount})` : '';
            infoEl.textContent = `🎯 Đã tự động đính kèm ${syl.count} mục chuyên đề của môn ${syl.subjectName}${truncNote} vào Prompt.`;
            return;
          }
        }
        infoEl.textContent = 'Sẵn sàng Copy Prompt gửi cho AI Agent (ChatGPT / Gemini / Claude...).';
      }
    }
  }

  function syncAiTabUI() {
    const isPrompt = aiHub.activeTab !== 'import';
    document.querySelectorAll('#fc-ai-tab-switch .fc-ai-tab-btn').forEach((b) => {
      const active = b.dataset.aiTab === (isPrompt ? 'prompt' : 'import');
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    document.getElementById('fc-ai-pane-prompt')?.classList.toggle('hidden', !isPrompt);
    document.getElementById('fc-ai-pane-import')?.classList.toggle('hidden', isPrompt);
    document.getElementById('btn-fc-ai-footer-copy')?.classList.toggle('hidden', !isPrompt);
    document.getElementById('btn-fc-ai-save-batch')?.classList.toggle('hidden', isPrompt);

    if (root.StudyOSMotion && typeof root.StudyOSMotion.initSlidingPills === 'function') {
      requestAnimationFrame(() => {
        root.StudyOSMotion.initSlidingPills('#fc-ai-tab-switch', '.fc-ai-tab-btn');
        if (typeof root.StudyOSMotion.refreshAllSlidingPills === 'function') {
          root.StudyOSMotion.refreshAllSlidingPills(false);
        }
      });
    }

    if (isPrompt) {
      updateAiPromptPreview();
    } else {
      syncAiImportTargetUI();
      updateAiSaveFooter();
    }
  }

  function syncAiImportTargetUI() {
    const subSel = document.getElementById('fc-ai-imp-subject');
    const nodeSel = document.getElementById('fc-ai-imp-node');
    const autoCb = document.getElementById('fc-ai-imp-auto-subtopic');
    const noteEl = document.getElementById('fc-ai-imp-depth-note');
    const subjects = getSubjectsList();

    if (subSel && !subSel.options.length) {
      subSel.innerHTML = subjects.map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('');
    }
    if (subSel) {
      if (!subjects.some((s) => s.id === aiHub.impSubjectKey) && subjects[0]) {
        aiHub.impSubjectKey = subjects[0].id;
      }
      subSel.value = aiHub.impSubjectKey;
    }
    if (nodeSel) {
      populateNodeSelectOptions(nodeSel, aiHub.impSubjectKey, aiHub.impNodeId || '');
    }
    if (autoCb) autoCb.checked = Boolean(aiHub.impAutoSubtopic);

    if (noteEl) {
      const info = resolveParentDepthInfo(aiHub.impSubjectKey, aiHub.impNodeId);
      if (aiHub.impAutoSubtopic && info.depth >= MAX_TREE_DEPTH) {
        noteEl.classList.remove('hidden');
        noteEl.textContent = '⚠ Nhánh đích đang ở Tầng 4 (độ sâu tối đa). Các thẻ mới vẫn lưu đầy đủ vào nhánh này và không tạo thêm tầng 5.';
      } else {
        noteEl.classList.add('hidden');
        noteEl.textContent = '';
      }
    }
  }

  function parseAiJsonIntoHub(rawText, opts = {}) {
    const store = getStore();
    if (!store) return;
    const raw = rawText !== undefined ? String(rawText) : (document.getElementById('fc-ai-json-input')?.value || '');
    const res = store.parseAiFlashcardsJson(raw);

    aiHub.impParsed = true;
    aiHub.impRepaired = Boolean(res.repaired);
    aiHub.impWarnings = Array.isArray(res.warnings) ? res.warnings.slice() : [];
    aiHub.impErrors = Array.isArray(res.errors) ? res.errors.slice() : [];
    aiHub.impContext = res.context || null;

    if (!res.ok) {
      aiHub.items = [];
      renderAiImportPreview();
      return;
    }

    // Detect duplicates against all existing cards in the target subject
    const existingCards = store.listCards({ subjectKey: aiHub.impSubjectKey, includeDescendants: false, deckType: 'all' });
    const deduped = store.detectDuplicates(res.cards, {
      existingCards,
      threshold: 0.65
    });

    // Also flag intra-batch duplicates so user doesn't import identical cards twice in one paste
    const seenBatch = [];
    aiHub.items = deduped.map((c) => {
      let dupInBatch = false;
      let batchSim = 0;
      for (let i = 0; i < seenBatch.length; i++) {
        const sim = store.computeTextSimilarity(c.front || '', seenBatch[i].front || '');
        if (sim >= 0.85) {
          dupInBatch = true;
          batchSim = Math.max(batchSim, sim);
          break;
        }
      }
      seenBatch.push(c);

      const storeSim = Number(c.similarity || 0);
      const isStrongDup = Boolean(c.isDuplicate && storeSim >= 0.85);
      const shouldAutoUncheck = isStrongDup || dupInBatch;

      const resolvedTargetId = resolveAiCardTargetNode(aiHub.impSubjectKey, c.nodeId, c.nodePath);
      return {
        uid: 'aic_' + (aiCtxUidSeq++),
        selected: !shouldAutoUncheck,
        deckType: c.deckType === 'mistake' ? 'mistake' : 'theory',
        subtopic: String(c.subtopic || '').trim(),
        targetNodeId: resolvedTargetId,
        aiSuggestedNode: Boolean(resolvedTargetId),
        rawNodeId: String(c.nodeId || '').trim(),
        rawNodePath: String(c.nodePath || '').trim(),
        front: String(c.front || ''),
        back: String(c.back || ''),
        hint: String(c.hint || ''),
        tags: Array.isArray(c.tags) ? c.tags.slice() : [],
        sourceRef: String(c.sourceRef || ''),
        isDuplicate: Boolean(c.isDuplicate),
        isStrongDup,
        dupInBatch,
        similarity: Math.max(storeSim, Math.round(batchSim * 100) / 100),
        matchedFront: String(c.matchedFront || ''),
        editing: false
      };
    });

    renderAiImportPreview();

    if (!opts.silentToast) {
      const dupCnt = aiHub.items.filter((it) => it.isStrongDup || it.dupInBatch).length;
      const routedCnt = aiHub.items.filter((it) => it.targetNodeId).length;
      if (dupCnt > 0) {
        notifyToast(`Đã phân tích ${aiHub.items.length} thẻ (tự bỏ tích ${dupCnt} thẻ trùng lặp).`, { type: 'warn' });
      } else if (routedCnt > 0) {
        const distinctTopics = new Set(aiHub.items.filter((it) => it.targetNodeId).map((it) => it.targetNodeId)).size;
        notifyToast(`Đã phân tích ${aiHub.items.length} thẻ — AI tự phân loại ${routedCnt} thẻ vào ${distinctTopics} chuyên đề!`, { type: 'success' });
      } else {
        notifyToast(`Đã phân tích ${aiHub.items.length} thẻ sẵn sàng xem trước!`, { type: 'success' });
      }
    }
  }

  function refreshAiPreviewStats() {
    const statsEl = document.getElementById('fc-ai-preview-stats');
    if (statsEl) {
      const total = aiHub.items.length;
      const selected = aiHub.items.filter((it) => it.selected).length;
      const dupCnt = aiHub.items.filter((it) => it.isDuplicate || it.dupInBatch).length;
      const newSubSet = new Set();
      if (aiHub.impAutoSubtopic) {
        aiHub.items.forEach((it) => {
          if (!it.selected || !it.subtopic.trim()) return;
          const effParent = it.targetNodeId || aiHub.impNodeId;
          const st = getSubtopicStatus(it.subtopic, effParent);
          if (st.kind === 'new') newSubSet.add(`${effParent}::${normalizeText(it.subtopic)}`);
        });
      }
      statsEl.innerHTML = [
        `<span class="fc-pill is-due">Đã chọn: <strong>${selected}</strong>/${total}</span>`,
        dupCnt > 0 ? `<span class="fc-pill is-mistake">⚠ Trùng / gần giống: ${dupCnt}</span>` : '',
        newSubSet.size > 0 ? `<span class="fc-pill is-mastered">✨ Tạo mới ${newSubSet.size} mục nhỏ</span>` : ''
      ].filter(Boolean).join('');
    }
    updateAiSaveFooter();
  }

  function updateAiSaveFooter() {
    const saveBtn = document.getElementById('btn-fc-ai-save-batch');
    const infoEl = document.getElementById('fc-ai-footer-info');
    const selectedItems = aiHub.items.filter((it) => it.selected);
    const selected = selectedItems.length;
    if (saveBtn) {
      saveBtn.disabled = selected <= 0;
      saveBtn.textContent = `💾 Lưu ${selected} thẻ vào Kho Flashcard`;
    }
    if (aiHub.activeTab === 'import' && infoEl) {
      if (!aiHub.impParsed) {
        infoEl.textContent = 'Dán JSON từ AI và bấm "Phân tích & Xem trước".';
      } else if (aiHub.impErrors.length) {
        infoEl.textContent = 'Không đọc được JSON — hãy kiểm tra thông báo lỗi ở trên.';
      } else {
        const distinctDest = new Set(selectedItems.map((it) => it.targetNodeId || aiHub.impNodeId || '__root__'));
        if (distinctDest.size > 1) {
          infoEl.textContent = `Sẵn sàng phân phối ${selected}/${aiHub.items.length} thẻ vào ${distinctDest.size} chuyên đề của ${getSubjectById(aiHub.impSubjectKey)?.name || 'môn đã chọn'}.`;
        } else {
          infoEl.textContent = `Sẵn sàng lưu ${selected}/${aiHub.items.length} thẻ vào ${getSubjectById(aiHub.impSubjectKey)?.name || 'môn đã chọn'}.`;
        }
      }
    }
  }

  function renderAiImportPreview() {
    const bannersEl = document.getElementById('fc-ai-parse-banners');
    const wrapEl = document.getElementById('fc-ai-preview-wrap');
    const listEl = document.getElementById('fc-ai-preview-list');

    const routedItems = aiHub.items.filter((it) => Boolean(it.targetNodeId));
    const distinctRoutedTopics = new Set(routedItems.map((it) => it.targetNodeId));
    const hasAnyRoutingHint = aiHub.items.some((it) => it.targetNodeId || it.rawNodeId || it.rawNodePath);

    if (bannersEl) {
      const bHtml = [];
      if (aiHub.impErrors.length) {
        bHtml.push(`
          <div class="fc-ai-banner is-error">
            <strong>✕ Chưa đọc được JSON:</strong>
            <ul>${aiHub.impErrors.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>
          </div>
        `);
      }
      if (aiHub.impRepaired && !aiHub.impErrors.length) {
        bHtml.push(`
          <div class="fc-ai-banner is-repaired">
            ✨ <strong>Đã tự động sửa lỗi backslash LaTeX</strong> để đọc JSON sạch sẽ và hiển thị KaTeX chính xác.
          </div>
        `);
      }
      if (routedItems.length > 0 && !aiHub.impErrors.length) {
        bHtml.push(`
          <div class="fc-ai-banner is-routed">
            🎯 <strong>AI đã tự động phân loại ${routedItems.length}/${aiHub.items.length} thẻ</strong> vào <strong>${distinctRoutedTopics.size} chuyên đề</strong> khác nhau. Bạn có thể đổi lại từng thẻ ngay bên dưới trước khi lưu.
          </div>
        `);
      }
      if (aiHub.impWarnings.length) {
        bHtml.push(`
          <div class="fc-ai-banner is-warn">
            <strong>⚠ Lưu ý khi phân tích:</strong>
            <ul>${aiHub.impWarnings.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>
          </div>
        `);
      }
      bannersEl.innerHTML = bHtml.join('');
    }

    if (!wrapEl || !listEl) return;
    if (!aiHub.items.length) {
      wrapEl.classList.add('hidden');
      listEl.innerHTML = '';
      updateAiSaveFooter();
      return;
    }

    const topicOptions = getValidTopicOptionsForSubject(aiHub.impSubjectKey);
    const topicSelectOptionsCache = topicOptions.map((opt) => ({
      id: opt.id,
      label: opt.pathLabel
    }));

    wrapEl.classList.remove('hidden');
    listEl.innerHTML = aiHub.items.map((item, idx) => {
      const isMistake = item.deckType === 'mistake';
      const pct = Math.round((item.similarity || 0) * 100);
      let dupBadge = '';
      if (item.dupInBatch) {
        dupBadge = `<span class="fc-ai-dup-badge is-strong" title="Trùng với thẻ phía trên trong cùng lần dán">⚠ Trùng trong bản dán (${pct}%)</span>`;
      } else if (item.isStrongDup) {
        dupBadge = `<span class="fc-ai-dup-badge is-strong" title="${esc('Trùng với: ' + item.matchedFront)}">⚠ Có thể trùng (${pct}%)</span>`;
      } else if (item.isDuplicate) {
        dupBadge = `<span class="fc-ai-dup-badge is-soft" title="${esc('Gần giống: ' + item.matchedFront)}">⚠ Gần giống (${pct}%)</span>`;
      }

      const effParentId = item.targetNodeId || aiHub.impNodeId;
      const subStatus = getSubtopicStatus(item.subtopic, effParentId);
      const subBadgeHtml = subStatus.kind !== 'none'
        ? `<span class="fc-ai-sub-pill is-${subStatus.kind}">${esc(subStatus.label)}</span>`
        : '';

      const targetSelectHtml = (hasAnyRoutingHint && topicSelectOptionsCache.length)
        ? `
          <div class="fc-ai-target-row">
            <span class="fc-ai-target-label">${item.targetNodeId ? '📂 Chuyên đề đích:' : '📂 Chưa khớp chuyên đề:'}</span>
            <select class="fc-ai-target-select ${item.targetNodeId ? 'is-routed' : ''}" data-ai-target-node="${esc(item.uid)}" aria-label="Chọn chuyên đề đích cho thẻ #${idx + 1}">
              <option value="">— Theo mục đích chung phía trên —</option>
              ${topicSelectOptionsCache.map((opt) => `<option value="${esc(opt.id)}" ${item.targetNodeId === opt.id ? 'selected' : ''}>${esc(opt.label)}</option>`).join('')}
            </select>
          </div>
        `
        : '';

      const bodyHtml = item.editing
        ? `
          <div class="fc-ai-inline-edit">
            <div class="fc-form-grid-2">
              <div class="fc-field">
                <label>Mặt trước (hỗ trợ $...$)</label>
                <textarea rows="3" data-ai-edit-field="front" data-ai-uid="${esc(item.uid)}">${esc(item.front)}</textarea>
              </div>
              <div class="fc-field">
                <label>Mặt sau (hỗ trợ $...$, $$...$$)</label>
                <textarea rows="3" data-ai-edit-field="back" data-ai-uid="${esc(item.uid)}">${esc(item.back)}</textarea>
              </div>
            </div>
            <div class="fc-form-grid-2">
              <div class="fc-field">
                <label>Gợi ý</label>
                <input type="text" data-ai-edit-field="hint" data-ai-uid="${esc(item.uid)}" value="${esc(item.hint)}" />
              </div>
              <div class="fc-field">
                <label>Tags (cách nhau bởi dấu phẩy)</label>
                <input type="text" data-ai-edit-field="tags" data-ai-uid="${esc(item.uid)}" value="${esc((item.tags || []).join(', '))}" />
              </div>
            </div>
          </div>
        `
        : `
          <div class="fc-ai-prev-faces">
            <div class="fc-face-box is-front">
              <div class="fc-face-label">${isMistake ? '⚠️ Bẫy / Tình huống sai' : 'Mặt trước'}</div>
              <div class="fc-face-text">${formatCardContentHtml(item.front)}</div>
            </div>
            <div class="fc-face-box is-back">
              <div class="fc-face-label">${isMistake ? '✓ Cách tránh & Làm đúng' : 'Mặt sau'}</div>
              <div class="fc-face-text">${formatCardContentHtml(item.back)}</div>
            </div>
          </div>
          ${(item.hint || (item.tags && item.tags.length)) ? `
            <div class="fc-ai-prev-foot">
              ${item.hint ? `<span class="fc-hint-line">💡 ${formatCardContentHtml(item.hint)}</span>` : '<span></span>'}
              <div class="fc-tags-wrap">${(item.tags || []).map((t) => `<span class="fc-tag">#${esc(t)}</span>`).join('')}</div>
            </div>
          ` : ''}
        `;

      return `
        <article class="fc-ai-prev-card ${isMistake ? 'is-mistake' : ''} ${item.selected ? '' : 'is-unselected'} ${(item.isStrongDup || item.dupInBatch) ? 'is-dup' : ''}" data-ai-card-uid="${esc(item.uid)}">
          <div class="fc-ai-prev-head">
            <label class="fc-ai-sel-label">
              <input type="checkbox" class="fc-ai-item-cb" data-ai-sel="${esc(item.uid)}" ${item.selected ? 'checked' : ''} />
              <span class="fc-ai-idx">#${idx + 1}</span>
            </label>
            <button type="button" class="fc-ai-deck-toggle ${isMistake ? 'is-mistake' : 'is-theory'}" data-ai-toggle-deck="${esc(item.uid)}" title="Bấm để đổi giữa Lý thuyết và Lỗi sai">
              ${isMistake ? '⚠️ Lỗi sai' : '📘 Lý thuyết'} ⇄
            </button>
            <div class="fc-ai-sub-edit-wrap">
              <input type="text" class="fc-ai-sub-input" data-ai-subtopic="${esc(item.uid)}" value="${esc(item.subtopic)}" placeholder="Mục nhỏ (tùy chọn)..." aria-label="Mục nhỏ" />
              ${subBadgeHtml}
            </div>
            ${dupBadge}
            <button type="button" class="fc-mini-btn ${item.editing ? 'is-accent' : ''}" data-ai-edit-toggle="${esc(item.uid)}">
              ${item.editing ? '✓ Xong' : '✎ Sửa nhanh'}
            </button>
          </div>
          ${targetSelectHtml}
          ${item.isDuplicate && item.matchedFront ? `<div class="fc-ai-dup-hint">Trùng với thẻ đã có: “${esc(item.matchedFront.slice(0, 110))}${item.matchedFront.length > 110 ? '…' : ''}”</div>` : ''}
          ${bodyHtml}
        </article>
      `;
    }).join('');

    if (typeof root.hardenVietnameseTextInputs === 'function') {
      root.hardenVietnameseTextInputs(listEl);
    }

    refreshAiPreviewStats();

    const token = ++aiPreviewMathToken;
    requestAnimationFrame(() => {
      if (token !== aiPreviewMathToken) return;
      renderMathInScope(listEl);
    });
  }

  function saveSelectedAiCards() {
    const store = getStore();
    if (!store) return false;
    const selected = aiHub.items.filter((it) => it.selected && it.front.trim() && it.back.trim());
    if (!selected.length) {
      notifyToast('Chưa có thẻ nào được chọn để lưu.', { type: 'warn' });
      return false;
    }

    const mastery = getMastery();
    const targetSub = aiHub.impSubjectKey || ui.subjectKey;
    const baseParentId = aiHub.impNodeId && aiHub.impNodeId !== ORPHAN_NODE_ID ? aiHub.impNodeId : '';
    const autoCreate = Boolean(aiHub.impAutoSubtopic);

    const parentCache = new Map();
    const getParentBucket = (pid) => {
      const key = pid || '';
      if (parentCache.has(key)) return parentCache.get(key);
      const info = resolveParentDepthInfo(targetSub, key);
      const existingChildMap = new Map();
      info.children.forEach((c) => {
        if (c && c.id && c.name) {
          existingChildMap.set(normalizeText(c.name), c.id);
        }
      });
      const bucket = {
        info,
        existingChildMap,
        createdSubMap: new Map()
      };
      parentCache.set(key, bucket);
      return bucket;
    };

    let createdNodeCount = 0;
    const distinctDestNodes = new Set();
    const sourceTypeMap = {
      image: 'ai_image',
      video: 'ai_video',
      mistake: 'ai_mistake'
    };
    const resolvedSourceType = sourceTypeMap[aiHub.sourceType] || 'ai_image';

    const batchPayload = selected.map((item) => {
      const effectiveParentId = item.targetNodeId || baseParentId;
      let finalNodeId = effectiveParentId;
      const subName = String(item.subtopic || '').trim();

      if (autoCreate && subName) {
        const bucket = getParentBucket(effectiveParentId);
        const normName = normalizeText(subName);
        if (bucket.existingChildMap.has(normName)) {
          finalNodeId = bucket.existingChildMap.get(normName);
        } else if (bucket.createdSubMap.has(normName)) {
          finalNodeId = bucket.createdSubMap.get(normName);
        } else if (bucket.info.depth < MAX_TREE_DEPTH && mastery && typeof mastery.addNode === 'function') {
          const addRes = mastery.addNode(targetSub, effectiveParentId || null, { name: subName, nodeKind: 'topic' });
          if (addRes && addRes.ok && addRes.node?.id) {
            finalNodeId = addRes.node.id;
            bucket.createdSubMap.set(normName, addRes.node.id);
            bucket.existingChildMap.set(normName, addRes.node.id);
            createdNodeCount += 1;
          }
        }
      }

      if (effectiveParentId) distinctDestNodes.add(effectiveParentId);
      else distinctDestNodes.add('__root__');

      const pathHint = getPathHintForNode(targetSub, finalNodeId);
      return {
        subjectKey: targetSub,
        nodeId: finalNodeId,
        nodePathHint: pathHint,
        deckType: item.deckType === 'mistake' ? 'mistake' : 'theory',
        front: item.front.trim(),
        back: item.back.trim(),
        hint: String(item.hint || '').trim(),
        tags: Array.isArray(item.tags) ? item.tags : [],
        sourceType: resolvedSourceType,
        sourceRef: String(item.sourceRef || '').trim()
      };
    });

    const created = store.addCardsBatch(batchPayload);
    if (!created.length) {
      notifyToast('Không thể lưu thẻ. Vui lòng thử lại.', { type: 'error' });
      return false;
    }

    // Update workspace view so user immediately sees newly imported cards & created subtopics
    ui.subjectKey = targetSub;
    if (distinctDestNodes.size === 1) {
      const onlyDest = [...distinctDestNodes][0];
      ui.nodeId = onlyDest === '__root__' ? '' : onlyDest;
    } else {
      ui.nodeId = baseParentId;
      ui.includeDescendants = true;
    }
    distinctDestNodes.forEach((destId) => {
      if (destId && destId !== '__root__') {
        ui.expandedNodeIds.add(destId);
        expandAncestors(targetSub, destId);
      }
    });
    if (createdNodeCount > 0) {
      ui.includeDescendants = true;
    }
    if (typeof store.updateSettings === 'function') {
      store.updateSettings({ lastSubjectKey: ui.subjectKey, lastNodeId: ui.nodeId });
    }

    // Reset import buffer
    aiHub.items = [];
    aiHub.impParsed = false;
    aiHub.impRepaired = false;
    aiHub.impWarnings = [];
    aiHub.impErrors = [];
    const jsonTa = document.getElementById('fc-ai-json-input');
    if (jsonTa) jsonTa.value = '';
    renderAiImportPreview();
    closeAiHub();

    const topicNote = distinctDestNodes.size > 1 ? ` vào ${distinctDestNodes.size} chuyên đề` : '';
    const subNote = createdNodeCount > 0 ? ` (tự tạo mới ${createdNodeCount} mục nhỏ bên Chuyên đề)` : '';
    notifyToast(`Đã lưu ${created.length} thẻ Flashcard${topicNote}${subNote}!`, { type: 'success', duration: 4200 });
    render();
    return true;
  }

  function openAiHub(options = {}) {
    if (!ui.initialized) init();
    const opts = options && typeof options === 'object' ? options : {};
    const targetSub = opts.subjectKey || ui.subjectKey || (getSubjectsList()[0]?.id || 'toan');
    const targetNode = opts.nodeId !== undefined
      ? (opts.nodeId === ORPHAN_NODE_ID ? '' : opts.nodeId)
      : (ui.nodeId === ORPHAN_NODE_ID ? '' : ui.nodeId);

    const sub = getSubjectById(targetSub);
    const idx = sub ? buildSubjectIndex(sub) : { pathNamesById: new Map(), depthById: new Map() };
    const names = targetNode ? (idx.pathNamesById.get(targetNode) || []) : [];

    aiHub.ctxSubject = sub ? sub.name : 'Toán TN';
    aiHub.ctxTopic = names[0] || '';
    aiHub.ctxChapter = names[1] || '';
    aiHub.ctxLesson = names[2] || '';
    aiHub.ctxSubtopic = names[3] || '';
    aiHub.autoSubtopic = names.length < 4;

    if (opts.deckType === 'mistake') aiHub.deckMode = 'mistake';
    else if (opts.deckType === 'both') aiHub.deckMode = 'both';
    else aiHub.deckMode = 'theory';

    if (opts.detailLevel === 'standard' || opts.detailLevel === 'deep' || opts.detailLevel === 'concise') {
      aiHub.detailLevel = opts.detailLevel;
    } else {
      aiHub.detailLevel = 'concise';
    }

    if (opts.sourceType === 'image' || opts.sourceType === 'video' || opts.sourceType === 'mistake') {
      aiHub.sourceType = opts.sourceType;
    }

    aiHub.impSubjectKey = sub ? sub.id : targetSub;
    aiHub.impNodeId = targetNode || '';
    aiHub.impAutoSubtopic = names.length < 4;
    aiHub.activeTab = opts.tab === 'import' ? 'import' : 'prompt';
    aiHub.open = true;

    syncAiPromptInputsFromState();
    syncAiImportTargetUI();
    updateAiPromptPreview();
    renderAiImportPreview();

    const modal = document.getElementById('modal-fc-ai-hub');
    openModalEl(modal);
    syncAiTabUI();
    return true;
  }

  function closeAiHub() {
    aiHub.open = false;
    closeModalEl(document.getElementById('modal-fc-ai-hub'));
  }

  function handleAiHubClick() {
    openAiHub({
      subjectKey: ui.subjectKey,
      nodeId: ui.nodeId === ORPHAN_NODE_ID ? '' : ui.nodeId,
      deckType: ui.deckFilter
    });
  }

  // ================= EVENT BINDING =================
  function bindEvents() {
    const view = document.getElementById('view-flashcards');
    if (view && !view.dataset.fcBound) {
      view.dataset.fcBound = '1';

      view.addEventListener('click', (e) => {
        const subBtn = e.target.closest('[data-fc-sub]');
        if (subBtn) {
          setSubject(subBtn.dataset.fcSub);
          return;
        }
        const caret = e.target.closest('[data-fc-caret]');
        if (caret) {
          e.stopPropagation();
          const cid = caret.dataset.fcCaret;
          if (ui.expandedNodeIds.has(cid)) ui.expandedNodeIds.delete(cid);
          else ui.expandedNodeIds.add(cid);
          renderTreeSidebar();
          return;
        }
        const hideBtn = e.target.closest('[data-fc-hide-node]');
        if (hideBtn) {
          e.stopPropagation();
          hideNodeWithUndo(hideBtn.dataset.fcHideNode);
          return;
        }
        if (e.target.closest('#btn-fc-tree-manage-hidden')) {
          openManageDecksModal(ui.subjectKey);
          return;
        }
        const row = e.target.closest('[data-fc-node-id]');
        if (row) {
          selectNode(row.dataset.fcNodeId);
          return;
        }
        const deckBtn = e.target.closest('[data-fc-deck]');
        if (deckBtn) {
          ui.deckFilter = deckBtn.dataset.fcDeck;
          syncFilterControlsUI();
          renderCardList();
          return;
        }
        const chipBtn = e.target.closest('[data-fc-status]');
        if (chipBtn) {
          ui.statusFilter = chipBtn.dataset.fcStatus;
          syncFilterControlsUI();
          renderCardList();
          return;
        }
        const zoomImg = e.target.closest('[data-fc-zoom-src]');
        if (zoomImg) {
          openImagePreview(zoomImg.dataset.fcZoomSrc, zoomImg.dataset.fcZoomTitle || 'Ảnh minh họa');
          return;
        }
        const editBtn = e.target.closest('[data-fc-edit]');
        if (editBtn) {
          openEditor(editBtn.dataset.fcEdit);
          return;
        }
        const mvBtn = e.target.closest('[data-fc-move]');
        if (mvBtn) {
          openMoveOrphanModal(mvBtn.dataset.fcMove);
          return;
        }
        const delBtn = e.target.closest('[data-fc-delete]');
        if (delBtn) {
          deleteCardWithUndo(delBtn.dataset.fcDelete);
          return;
        }
        if (e.target.closest('#btn-fc-reset-filters')) {
          ui.deckFilter = 'all';
          ui.statusFilter = 'all';
          ui.searchQuery = '';
          const sEl = document.getElementById('fc-search-input');
          if (sEl) sEl.value = '';
          syncFilterControlsUI();
          renderCardList();
          return;
        }
        if (e.target.closest('#btn-fc-empty-add')) {
          openEditor(null);
          return;
        }
        if (e.target.closest('#btn-fc-empty-ai')) {
          handleAiHubClick();
        }
      });

      document.getElementById('btn-fc-open-tree')?.addEventListener('click', () => setMobileDrawerOpen(true));
      document.getElementById('btn-fc-close-tree')?.addEventListener('click', () => setMobileDrawerOpen(false));
      document.getElementById('fc-tree-backdrop')?.addEventListener('click', () => setMobileDrawerOpen(false));
      document.getElementById('btn-fc-manage-decks')?.addEventListener('click', () => openManageDecksModal(ui.subjectKey));
      document.getElementById('btn-fc-header-manage-decks')?.addEventListener('click', () => openManageDecksModal(ui.subjectKey));
      document.getElementById('btn-fc-quick-add-node')?.addEventListener('click', openQuickAddNode);
      document.getElementById('btn-fc-header-add-node')?.addEventListener('click', openQuickAddNode);
      document.getElementById('btn-fc-add-card')?.addEventListener('click', () => openEditor(null));
      document.getElementById('btn-fc-jump-mastery')?.addEventListener('click', () => {
        if (!ui.nodeId || ui.nodeId === ORPHAN_NODE_ID) return;
        if (typeof root.jumpToMasteryNode === 'function') {
          root.jumpToMasteryNode(ui.subjectKey, ui.nodeId, { expandSelf: true });
        } else if (typeof root.switchTab === 'function') {
          root.switchTab('mastery');
        }
      });
      document.getElementById('btn-fc-study-due')?.addEventListener('click', () => handleStudyClick('sm2'));
      document.getElementById('btn-fc-study-cram')?.addEventListener('click', () => handleStudyClick('cram'));
      document.getElementById('btn-fc-open-ai')?.addEventListener('click', handleAiHubClick);

      document.getElementById('btn-fc-expand-all')?.addEventListener('click', () => {
        const sub = getSubjectById(ui.subjectKey);
        if (!sub) return;
        const idx = buildSubjectIndex(sub);
        idx.allIds.forEach((id) => ui.expandedNodeIds.add(id));
        renderTreeSidebar();
      });
      document.getElementById('btn-fc-collapse-all')?.addEventListener('click', () => {
        ui.expandedNodeIds.clear();
        renderTreeSidebar();
      });

      document.getElementById('fc-include-desc')?.addEventListener('change', (e) => {
        ui.includeDescendants = Boolean(e.target.checked);
        renderBranchHeaderAndKpis();
        renderCardList();
      });

      const searchEl = document.getElementById('fc-search-input');
      if (searchEl && !searchDebounceElBound) {
        searchDebounceElBound = true;
        const applySearch = () => {
          ui.searchQuery = searchEl.value || '';
          renderCardList();
        };
        if (typeof root.bindImeSafeInput === 'function') {
          root.bindImeSafeInput(searchEl, applySearch, 160);
        } else {
          let t = null;
          searchEl.addEventListener('input', () => {
            clearTimeout(t);
            t = setTimeout(applySearch, 160);
          });
        }
      }
    }

    // Editor modal bindings
    const edModal = document.getElementById('modal-fc-editor');
    if (edModal && !edModal.dataset.fcBound) {
      edModal.dataset.fcBound = '1';

      document.getElementById('btn-fc-editor-close')?.addEventListener('click', closeEditor);
      document.getElementById('btn-fc-editor-cancel')?.addEventListener('click', closeEditor);

      document.getElementById('fc-editor-deck-row')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-deck]');
        if (!btn) return;
        ui.editorDeckType = btn.dataset.deck === 'mistake' ? 'mistake' : 'theory';
        updateEditorDeckLabels();
      });

      document.getElementById('fc-ed-subject')?.addEventListener('change', (e) => {
        populateNodeSelectOptions(document.getElementById('fc-ed-node'), e.target.value, '');
      });

      const frontEl = document.getElementById('fc-ed-front');
      const backEl = document.getElementById('fc-ed-back');
      [frontEl, backEl].forEach((el) => {
        if (!el) return;
        const side = el === backEl ? 'back' : 'front';
        el.addEventListener('focus', () => {
          if (ui.editorPasteSide !== side) {
            ui.editorPasteSide = side;
            renderEditorImageZone('front');
            renderEditorImageZone('back');
          }
        });
        if (typeof root.bindImeSafeInput === 'function') {
          root.bindImeSafeInput(el, scheduleEditorPreview, 0);
        } else {
          el.addEventListener('input', scheduleEditorPreview);
        }
      });

      // Clicking paste target zone switches active Ctrl+V side
      ['front', 'back'].forEach((side) => {
        const zone = document.getElementById(`fc-${side}-img-zone`);
        zone?.addEventListener('click', () => {
          ui.editorPasteSide = side;
          renderEditorImageZone('front');
          renderEditorImageZone('back');
        });
        document.getElementById(`fc-${side}-img-file`)?.addEventListener('change', (e) => {
          const f = e.target.files?.[0];
          if (f) handleEditorImageBlob(side, f);
          e.target.value = '';
        });
        document.getElementById(`btn-fc-${side}-img-zoom`)?.addEventListener('click', (e) => {
          e.stopPropagation();
          const url = side === 'back' ? ui.editorBackImage : ui.editorFrontImage;
          if (url) openImagePreview(url, side === 'back' ? 'Ảnh mặt sau' : 'Ảnh mặt trước');
        });
        document.getElementById(`btn-fc-${side}-img-remove`)?.addEventListener('click', (e) => {
          e.stopPropagation();
          if (side === 'back') ui.editorBackImage = '';
          else ui.editorFrontImage = '';
          renderEditorImageZone(side);
        });
      });

      // Ctrl+V paste image support inside #modal-fc-editor
      edModal.addEventListener('paste', (e) => {
        const items = e.clipboardData?.items;
        if (!items) return;
        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          if (item && item.type && item.type.startsWith('image/')) {
            const blob = item.getAsFile();
            if (blob) {
              e.preventDefault();
              handleEditorImageBlob(ui.editorPasteSide || 'front', blob);
              return;
            }
          }
        }
      });

      document.getElementById('btn-fc-editor-delete')?.addEventListener('click', () => {
        const id = ui.editorCardId;
        closeEditor();
        if (id) deleteCardWithUndo(id);
      });

      document.getElementById('form-fc-editor')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const store = getStore();
        if (!store) return;
        const subjectKey = document.getElementById('fc-ed-subject')?.value || ui.subjectKey;
        const nodeId = document.getElementById('fc-ed-node')?.value || '';
        const front = (document.getElementById('fc-ed-front')?.value || '').trim();
        const back = (document.getElementById('fc-ed-back')?.value || '').trim();
        const hint = (document.getElementById('fc-ed-hint')?.value || '').trim();
        const tagsRaw = document.getElementById('fc-ed-tags')?.value || '';
        const tags = tagsRaw.split(/[,;]+/).map((t) => t.trim()).filter(Boolean);

        if (!front || !back) {
          notifyToast('Vui lòng nhập đầy đủ Mặt trước và Mặt sau.', { type: 'warn' });
          return;
        }
        const pathHint = getPathHintForNode(subjectKey, nodeId);

        const savedCb = ui.editorOnSaved;
        let savedCard = null;
        if (ui.editorCardId) {
          savedCard = store.updateCard(ui.editorCardId, {
            subjectKey,
            nodeId,
            nodePathHint: pathHint,
            deckType: ui.editorDeckType,
            front,
            back,
            hint,
            tags,
            frontImage: ui.editorFrontImage,
            backImage: ui.editorBackImage,
            sourceType: ui.editorSourceType || 'manual',
            sourceRef: ui.editorSourceRef || ''
          });
          notifyToast('Đã cập nhật thẻ Flashcard.', { type: 'success' });
        } else {
          savedCard = store.addCard({
            subjectKey,
            nodeId,
            nodePathHint: pathHint,
            deckType: ui.editorDeckType,
            front,
            back,
            hint,
            tags,
            frontImage: ui.editorFrontImage,
            backImage: ui.editorBackImage,
            sourceType: ui.editorSourceType || 'manual',
            sourceRef: ui.editorSourceRef || ''
          });
          notifyToast('Đã thêm thẻ Flashcard mới.', { type: 'success' });
        }
        if (nodeId) recordRecentNode(subjectKey, nodeId);
        closeEditor();
        if (typeof savedCb === 'function') {
          try { savedCb(savedCard); } catch {}
        }
      });
    }

    // Quick add node modal
    const qnModal = document.getElementById('modal-fc-quick-node');
    if (qnModal && !qnModal.dataset.fcBound) {
      qnModal.dataset.fcBound = '1';
      document.getElementById('btn-fc-qn-close')?.addEventListener('click', () => closeModalEl(qnModal));
      document.getElementById('btn-fc-qn-cancel')?.addEventListener('click', () => closeModalEl(qnModal));
      document.getElementById('fc-qn-subject')?.addEventListener('change', (e) => {
        populateNodeSelectOptions(document.getElementById('fc-qn-parent'), e.target.value, '', {
          maxDepth: MAX_TREE_DEPTH - 1,
          rootLabel: '— Đặt ở Tầng 1 (Chuyên đề gốc) —'
        });
      });
      document.getElementById('form-fc-quick-node')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const mastery = getMastery();
        if (!mastery || typeof mastery.addNode !== 'function') {
          notifyToast('Chưa sẵn sàng kết nối StudyOSMastery.', { type: 'error' });
          return;
        }
        const subId = document.getElementById('fc-qn-subject')?.value || ui.subjectKey;
        const parentId = document.getElementById('fc-qn-parent')?.value || null;
        const name = (document.getElementById('fc-qn-name')?.value || '').trim();
        if (!name) {
          notifyToast('Vui lòng nhập tên mục học.', { type: 'warn' });
          return;
        }
        const res = mastery.addNode(subId, parentId || null, { name, nodeKind: 'topic' });
        if (!res || !res.ok) {
          const msg = res?.reason === 'MAX_DEPTH'
            ? 'Cây chuyên đề chỉ hỗ trợ tối đa 4 tầng.'
            : 'Không thể thêm mục mới.';
          notifyToast(msg, { type: 'error' });
          return;
        }
        ui.subjectKey = subId;
        if (parentId) ui.expandedNodeIds.add(parentId);
        ui.nodeId = res.node.id;
        expandAncestors(subId, res.node.id);
        closeModalEl(qnModal);
        notifyToast(`Đã thêm "${name}" vào cây Chuyên đề.`, { type: 'success' });
        render();
      });
    }

    // Move orphan / card modal
    const mvModal = document.getElementById('modal-fc-move-orphan');
    if (mvModal && !mvModal.dataset.fcBound) {
      mvModal.dataset.fcBound = '1';
      document.getElementById('btn-fc-mv-close')?.addEventListener('click', () => closeModalEl(mvModal));
      document.getElementById('btn-fc-mv-cancel')?.addEventListener('click', () => closeModalEl(mvModal));
      document.getElementById('fc-mv-subject')?.addEventListener('change', (e) => {
        populateNodeSelectOptions(document.getElementById('fc-mv-node'), e.target.value, '');
      });
      document.getElementById('form-fc-move-orphan')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const store = getStore();
        if (!store || !ui.moveCardId) return;
        const targetSub = document.getElementById('fc-mv-subject')?.value || ui.subjectKey;
        const targetNode = document.getElementById('fc-mv-node')?.value || '';
        const pathHint = getPathHintForNode(targetSub, targetNode);
        store.moveCardToNode(ui.moveCardId, targetSub, targetNode, pathHint);
        if (targetNode) recordRecentNode(targetSub, targetNode);
        closeModalEl(mvModal);
        notifyToast('Đã dời thẻ sang nhánh mới.', { type: 'success' });
      });
    }

    // Image preview modal
    const imgModal = document.getElementById('modal-fc-img-preview');
    if (imgModal && !imgModal.dataset.fcBound) {
      imgModal.dataset.fcBound = '1';
      document.getElementById('btn-fc-img-preview-close')?.addEventListener('click', () => closeModalEl(imgModal));
    }

    // Manage Decks modal (#modal-fc-manage-decks)
    const mdModal = document.getElementById('modal-fc-manage-decks');
    if (mdModal && !mdModal.dataset.fcBound) {
      mdModal.dataset.fcBound = '1';
      const closeMd = () => closeModalEl(mdModal);
      document.getElementById('btn-fc-md-close')?.addEventListener('click', closeMd);
      document.getElementById('btn-fc-md-done')?.addEventListener('click', closeMd);

      document.getElementById('fc-md-subjects')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-md-sub]');
        if (!btn) return;
        ui.mdSubjectKey = btn.dataset.mdSub;
        renderManageDecksModal();
      });

      document.getElementById('fc-md-filters')?.addEventListener('click', (e) => {
        const chip = e.target.closest('[data-md-filter]');
        if (!chip) return;
        ui.mdFilter = chip.dataset.mdFilter || 'all';
        renderManageDecksModal();
      });

      const mdSearch = document.getElementById('fc-md-search');
      if (mdSearch) {
        const applyMdSearch = () => {
          ui.mdSearch = mdSearch.value || '';
          renderManageDecksModal();
        };
        if (typeof root.bindImeSafeInput === 'function') {
          root.bindImeSafeInput(mdSearch, applyMdSearch, 140);
        } else {
          let t = null;
          mdSearch.addEventListener('input', () => {
            clearTimeout(t);
            t = setTimeout(applyMdSearch, 140);
          });
        }
      }

      document.getElementById('fc-md-list')?.addEventListener('change', (e) => {
        const cb = e.target.closest('[data-md-toggle-node]');
        if (!cb) return;
        const nid = cb.dataset.mdToggleNode;
        const store = getStore();
        if (!store || !nid) return;
        if (cb.checked) {
          store.unhideNodes([nid]);
        } else {
          store.hideNodes([nid]);
          const sub = getSubjectById(ui.subjectKey);
          const idx = sub ? buildSubjectIndex(sub) : null;
          const hiddenSet = getHiddenNodeSet();
          if (idx && ui.nodeId && ui.nodeId !== ORPHAN_NODE_ID && isNodeOrAncestorHidden(ui.nodeId, idx, hiddenSet)) {
            ui.nodeId = '';
          }
        }
        renderManageDecksModal();
        render();
      });

      document.getElementById('btn-fc-md-hide-exams')?.addEventListener('click', () => {
        const store = getStore();
        const sub = getSubjectById(ui.mdSubjectKey);
        if (!store || !sub) return;
        const hiddenSet = getHiddenNodeSet();
        const ids = collectExamSetIdsToHide(sub, hiddenSet);
        if (!ids.length) return;
        store.hideNodes(ids);
        renderManageDecksModal();
        render();
        notifyToast(`Đã ẩn ${ids.length} bộ đề / đề lẻ khỏi Flashcard (vẫn giữ nguyên bên Chuyên đề).`, {
          type: 'info',
          duration: 5000,
          undoLabel: 'Hoàn tác',
          onUndo: () => {
            store.unhideNodes(ids);
            renderManageDecksModal();
            render();
            notifyToast('Đã hiện lại các bộ đề thi trong Flashcard.', { type: 'success' });
          }
        });
      });

      document.getElementById('btn-fc-md-unhide-all')?.addEventListener('click', () => {
        const store = getStore();
        const sub = getSubjectById(ui.mdSubjectKey);
        if (!store || !sub) return;
        const idx = buildSubjectIndex(sub);
        const hiddenSet = getHiddenNodeSet();
        const toUnhide = [];
        idx.allIds.forEach((id) => {
          if (hiddenSet.has(id)) toUnhide.push(id);
        });
        if (!toUnhide.length) return;
        store.unhideNodes(toUnhide);
        renderManageDecksModal();
        render();
        notifyToast(`Đã hiện lại toàn bộ ${toUnhide.length} mục của ${sub.name} trong Flashcard.`, { type: 'success' });
      });

      document.getElementById('btn-fc-md-add-node')?.addEventListener('click', () => {
        ui.subjectKey = ui.mdSubjectKey || ui.subjectKey;
        openQuickAddNode();
      });
    }

    // Study session modal (#modal-fc-study)
    const studyModal = document.getElementById('modal-fc-study');
    if (studyModal && !studyModal.dataset.fcBound) {
      studyModal.dataset.fcBound = '1';

      document.getElementById('btn-fc-study-close')?.addEventListener('click', closeStudySession);
      document.getElementById('btn-fc-study-cram-toggle')?.addEventListener('click', () => {
        if (study.mode !== 'cram') return;
        study.cramBarOpen = !study.cramBarOpen;
        syncStudyHeader();
        renderCramInlineBar();
      });
      document.getElementById('btn-fc-study-edit')?.addEventListener('click', () => {
        const card = getActiveStudyCard();
        if (card) openEditor(card.id);
      });

      studyModal.addEventListener('click', (e) => {
        // Cram segment buttons (both setup & inline bar)
        const segBtn = e.target.closest('[data-cram-field]');
        if (segBtn) {
          const field = segBtn.dataset.cramField;
          const val = segBtn.dataset.cramVal;
          if (field && val !== undefined) {
            study.cramOpts[field] = val;
            if (study.stage === 'cram-setup') {
              renderStudyStage();
            } else {
              renderCramInlineBar();
            }
          }
          return;
        }

        if (e.target.closest('#btn-fc-cram-start') || e.target.closest('#btn-fc-cram-apply')) {
          startCramQueueFromOpts();
          return;
        }

        const rateBtn = e.target.closest('[data-fc-rate]');
        if (rateBtn) {
          rateStudyCard(Number(rateBtn.dataset.fcRate));
          return;
        }

        const zoomImg = e.target.closest('[data-fc-zoom-src]');
        if (zoomImg) {
          e.stopPropagation();
          openImagePreview(zoomImg.dataset.fcZoomSrc, zoomImg.dataset.fcZoomTitle || 'Ảnh minh họa');
          return;
        }

        const actEl = e.target.closest('[data-fc-study-act]');
        if (actEl) {
          const act = actEl.dataset.fcStudyAct;
          if (act === 'close') {
            closeStudySession();
          } else if (act === 'flip') {
            flipStudyCard();
          } else if (act === 'toggle-hint') {
            toggleStudyHint();
          } else if (act === 'cram-prev') {
            cramPrevCard();
          } else if (act === 'cram-next') {
            cramNextCard();
          } else if (act === 'cram-pass') {
            cramPassCard();
          } else if (act === 'cram-requeue') {
            cramRequeueCard();
          } else if (act === 'add-card') {
            closeStudySession();
            openEditor(null);
          } else if (act === 'switch-cram') {
            openStudySession({
              mode: 'cram',
              subjectKey: study.subjectKey,
              nodeId: study.nodeId,
              includeDescendants: study.cramOpts.includeDescendants,
              deckType: study.cramOpts.deckType,
              levelFilter: 'all',
              shuffle: study.cramOpts.shuffle,
              reverse: study.cramOpts.reverse
            });
          } else if (act === 'retry-forgotten') {
            const isCram = study.mode === 'cram';
            const ids = isCram ? Array.from(study.cramRequeuedIds) : Array.from(study.forgottenIds);
            if (!ids.length) return;
            openStudySession({
              mode: isCram ? 'cram' : 'sm2',
              skipSetup: true,
              subjectKey: study.subjectKey,
              nodeId: study.nodeId,
              includeDescendants: study.cramOpts.includeDescendants,
              deckType: 'all',
              customCardIds: ids,
              customLabel: `Ôn lại thẻ vừa quên (${ids.length})`,
              shuffle: isCram ? study.cramOpts.shuffle : false,
              reverse: isCram ? study.cramOpts.reverse : false
            });
          }
          return;
        }

        // Click on card surface flips the card (ignore links, buttons, images, or active text selection)
        const flipSurface = e.target.closest('[data-fc-flip-surface]');
        if (flipSurface && study.stage === 'study') {
          if (e.target.closest('button, a, img, input, textarea, select, kbd')) return;
          const sel = root.getSelection ? String(root.getSelection() || '').trim() : '';
          if (sel) return;
          flipStudyCard();
        }
      });

      studyModal.addEventListener('change', (e) => {
        const cb = e.target.closest('[data-cram-check]');
        if (!cb) return;
        const field = cb.dataset.cramCheck;
        if (!field) return;
        study.cramOpts[field] = Boolean(cb.checked);
        if (field === 'shuffle') {
          getStore()?.updateSettings?.({ cramShuffle: Boolean(cb.checked) });
        }
        if (study.stage === 'cram-setup') {
          renderStudyStage();
        } else {
          renderCramInlineBar();
        }
      });
    }

    // Global PC keyboard shortcuts for #modal-fc-study
    if (!root.__fcStudyKeyBound) {
      root.__fcStudyKeyBound = true;
      document.addEventListener('keydown', (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (!isStudyModalTop()) return;

        const target = e.target;
        const isEditable = Boolean(
          target &&
          (target.isContentEditable ||
            (typeof target.closest === 'function' && target.closest('input, textarea, select, [contenteditable="true"]')))
        );
        if (isEditable) return;

        if (study.stage !== 'study') return;

        const key = e.key;
        const lower = typeof key === 'string' ? key.toLowerCase() : '';

        if (key === ' ' || key === 'Enter') {
          // Don't double-fire if user pressed Space/Enter while focusing a button/link
          if (target && typeof target.closest === 'function' && target.closest('button, a')) return;
          e.preventDefault();
          flipStudyCard();
          return;
        }

        if (study.mode === 'cram' && (key === 'ArrowLeft' || key === 'ArrowRight')) {
          e.preventDefault();
          if (key === 'ArrowLeft') cramPrevCard();
          else cramNextCard();
          return;
        }

        if (study.flipped && (key === '1' || key === '2')) {
          e.preventDefault();
          if (study.mode === 'cram') {
            if (key === '1') cramRequeueCard();
            else cramPassCard();
          } else {
            // 1 = Quên (quality 1), 2 = Nhớ (quality 3 / Good)
            rateStudyCard(key === '1' ? 1 : 3);
          }
          return;
        }

        if (lower === 'h') {
          const card = getActiveStudyCard();
          if (card && String(card.hint || '').trim()) {
            e.preventDefault();
            toggleStudyHint();
          }
          return;
        }

        if (lower === 'e') {
          const card = getActiveStudyCard();
          if (card) {
            e.preventDefault();
            openEditor(card.id);
          }
        }
      });
    }

    // AI Hub modal (#modal-fc-ai-hub — Phase 4)
    const aiModal = document.getElementById('modal-fc-ai-hub');
    if (aiModal && !aiModal.dataset.fcBound) {
      aiModal.dataset.fcBound = '1';

      document.getElementById('btn-fc-ai-close')?.addEventListener('click', closeAiHub);
      document.getElementById('btn-fc-ai-cancel')?.addEventListener('click', closeAiHub);

      // Tab switch (Sliding Pill)
      document.getElementById('fc-ai-tab-switch')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-ai-tab]');
        if (!btn) return;
        aiHub.activeTab = btn.dataset.aiTab === 'import' ? 'import' : 'prompt';
        syncAiTabUI();
      });

      document.getElementById('btn-fc-ai-go-import')?.addEventListener('click', () => {
        aiHub.activeTab = 'import';
        syncAiTabUI();
        setTimeout(() => document.getElementById('fc-ai-json-input')?.focus(), 60);
      });

      // Tab 1: Context & extra note inputs (IME-safe)
      const bindPromptField = (id, key) => {
        const el = document.getElementById(id);
        if (!el) return;
        const onUpdate = () => {
          aiHub[key] = el.value || '';
          updateAiPromptPreview();
        };
        if (typeof root.bindImeSafeInput === 'function') {
          root.bindImeSafeInput(el, onUpdate, 80);
        } else {
          el.addEventListener('input', onUpdate);
        }
      };
      bindPromptField('fc-ai-ctx-subject', 'ctxSubject');
      bindPromptField('fc-ai-ctx-topic', 'ctxTopic');
      bindPromptField('fc-ai-ctx-chapter', 'ctxChapter');
      bindPromptField('fc-ai-ctx-lesson', 'ctxLesson');
      bindPromptField('fc-ai-ctx-subtopic', 'ctxSubtopic');
      bindPromptField('fc-ai-extra-note', 'extraNote');

      document.getElementById('fc-ai-auto-subtopic')?.addEventListener('change', (e) => {
        aiHub.autoSubtopic = Boolean(e.target.checked);
        updateAiPromptPreview();
      });

      document.getElementById('fc-ai-source-grid')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-ai-source]');
        if (!btn) return;
        aiHub.sourceType = btn.dataset.aiSource || 'image';
        document.querySelectorAll('#fc-ai-source-grid .fc-ai-source-card').forEach((c) => {
          c.classList.toggle('active', c === btn);
        });
        updateAiPromptPreview();
      });

      document.getElementById('fc-ai-deck-mode-row')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-ai-deck-mode]');
        if (!btn) return;
        aiHub.deckMode = btn.dataset.aiDeckMode || 'both';
        document.querySelectorAll('#fc-ai-deck-mode-row .fc-ai-seg-btn').forEach((c) => {
          c.classList.toggle('active', c === btn);
        });
        updateAiPromptPreview();
      });

      document.getElementById('fc-ai-detail-row')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-ai-detail]');
        if (!btn) return;
        aiHub.detailLevel = btn.dataset.aiDetail || 'standard';
        document.querySelectorAll('#fc-ai-detail-row .fc-ai-seg-btn').forEach((c) => {
          c.classList.toggle('active', c === btn);
        });
        updateAiPromptPreview();
      });

      document.getElementById('fc-ai-count-chips')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-ai-count]');
        if (!btn) return;
        aiHub.cardCountPreset = btn.dataset.aiCount || 'auto';
        document.querySelectorAll('#fc-ai-count-chips .fc-ai-chip').forEach((c) => {
          c.classList.toggle('active', c === btn);
        });
        const customInput = document.getElementById('fc-ai-count-custom');
        if (customInput) customInput.value = '';
        updateAiPromptPreview();
      });

      document.getElementById('fc-ai-count-custom')?.addEventListener('input', (e) => {
        const v = Math.round(Number(e.target.value) || 0);
        if (v >= 1 && v <= 50) {
          aiHub.cardCountPreset = 'custom';
          aiHub.cardCountCustom = v;
          document.querySelectorAll('#fc-ai-count-chips .fc-ai-chip').forEach((c) => c.classList.remove('active'));
        } else if (!e.target.value.trim()) {
          aiHub.cardCountPreset = 'auto';
          document.querySelectorAll('#fc-ai-count-chips .fc-ai-chip').forEach((c) => {
            c.classList.toggle('active', c.dataset.aiCount === 'auto');
          });
        }
        updateAiPromptPreview();
      });

      const doCopyPrompt = async () => {
        const prompt = buildAiFlashcardPrompt();
        const ok = await copyTextWithFallback(prompt);
        if (ok) {
          notifyToast('📋 Đã Copy Prompt chuẩn JSON + KaTeX! Hãy dán vào AI Agent kèm tài liệu.', { type: 'success' });
        } else {
          const ta = document.getElementById('fc-ai-prompt-preview');
          if (ta) { ta.focus(); ta.select(); }
          notifyToast('Trình duyệt chặn tự động copy — đã bôi đen toàn bộ Prompt, hãy bấm Ctrl+C.', { type: 'warn' });
        }
      };
      document.getElementById('btn-fc-ai-copy-prompt')?.addEventListener('click', doCopyPrompt);
      document.getElementById('btn-fc-ai-footer-copy')?.addEventListener('click', doCopyPrompt);

      // Tab 2: Import target selectors
      document.getElementById('fc-ai-imp-subject')?.addEventListener('change', (e) => {
        aiHub.impSubjectKey = e.target.value || ui.subjectKey;
        aiHub.impNodeId = '';
        syncAiImportTargetUI();
        if (aiHub.items.length) {
          // Re-run duplicate detection against newly selected subject
          const raw = document.getElementById('fc-ai-json-input')?.value || '';
          if (raw.trim()) parseAiJsonIntoHub(raw, { silentToast: true });
          else renderAiImportPreview();
        }
      });

      document.getElementById('fc-ai-imp-node')?.addEventListener('change', (e) => {
        aiHub.impNodeId = e.target.value || '';
        syncAiImportTargetUI();
        if (aiHub.items.length) renderAiImportPreview();
      });

      document.getElementById('fc-ai-imp-auto-subtopic')?.addEventListener('change', (e) => {
        aiHub.impAutoSubtopic = Boolean(e.target.checked);
        syncAiImportTargetUI();
        if (aiHub.items.length) renderAiImportPreview();
      });

      // Tab 2: Parse / Paste / Sample / Clear
      document.getElementById('btn-fc-ai-parse')?.addEventListener('click', () => {
        parseAiJsonIntoHub();
      });

      document.getElementById('btn-fc-ai-paste')?.addEventListener('click', async () => {
        try {
          if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
            const text = await navigator.clipboard.readText();
            const ta = document.getElementById('fc-ai-json-input');
            if (ta && text) {
              ta.value = text;
              parseAiJsonIntoHub(text);
              return;
            }
            if (!text) {
              notifyToast('Bộ nhớ tạm đang trống.', { type: 'info' });
              return;
            }
          }
        } catch {}
        const ta = document.getElementById('fc-ai-json-input');
        if (ta) ta.focus();
        notifyToast('Trình duyệt chặn đọc clipboard — hãy bấm Ctrl+V vào ô JSON.', { type: 'warn' });
      });

      document.getElementById('btn-fc-ai-sample')?.addEventListener('click', () => {
        const sample = buildSampleAiResponseJson();
        const ta = document.getElementById('fc-ai-json-input');
        if (ta) ta.value = sample;
        parseAiJsonIntoHub(sample, { silentToast: true });
        notifyToast('Đã nạp mẫu thử (kèm chữ thừa + lỗi backslash đơn) để kiểm tra Parser & KaTeX.', { type: 'info' });
      });

      document.getElementById('btn-fc-ai-clear')?.addEventListener('click', () => {
        const ta = document.getElementById('fc-ai-json-input');
        if (ta) ta.value = '';
        aiHub.impParsed = false;
        aiHub.impRepaired = false;
        aiHub.impWarnings = [];
        aiHub.impErrors = [];
        aiHub.items = [];
        renderAiImportPreview();
      });

      // Tab 2: Bulk selection toolbar
      document.getElementById('btn-fc-ai-sel-all')?.addEventListener('click', () => {
        aiHub.items.forEach((it) => { it.selected = true; });
        renderAiImportPreview();
      });
      document.getElementById('btn-fc-ai-sel-none')?.addEventListener('click', () => {
        aiHub.items.forEach((it) => { it.selected = false; });
        renderAiImportPreview();
      });
      document.getElementById('btn-fc-ai-desel-dup')?.addEventListener('click', () => {
        aiHub.items.forEach((it) => {
          if (it.isDuplicate || it.dupInBatch) it.selected = false;
        });
        renderAiImportPreview();
      });

      // Tab 2: Preview list delegation
      const prevList = document.getElementById('fc-ai-preview-list');
      if (prevList) {
        prevList.addEventListener('change', (e) => {
          const targetSel = e.target.closest('[data-ai-target-node]');
          if (targetSel) {
            const uid = targetSel.dataset.aiTargetNode;
            const item = aiHub.items.find((it) => it.uid === uid);
            if (!item) return;
            item.targetNodeId = targetSel.value || '';
            targetSel.classList.toggle('is-routed', Boolean(item.targetNodeId));
            const cardEl = targetSel.closest('.fc-ai-prev-card');
            if (cardEl) {
              const lblEl = cardEl.querySelector('.fc-ai-target-label');
              if (lblEl) {
                lblEl.textContent = item.targetNodeId ? '📂 Chuyên đề đích:' : '📂 Theo mục đích chung:';
              }
              const wrap = cardEl.querySelector('.fc-ai-sub-edit-wrap');
              if (wrap) {
                const oldPill = wrap.querySelector('.fc-ai-sub-pill');
                const st = getSubtopicStatus(item.subtopic, item.targetNodeId || aiHub.impNodeId);
                if (st.kind === 'none') {
                  if (oldPill) oldPill.remove();
                } else {
                  const pill = oldPill || document.createElement('span');
                  pill.className = `fc-ai-sub-pill is-${st.kind}`;
                  pill.textContent = st.label;
                  if (!oldPill) wrap.appendChild(pill);
                }
              }
            }
            refreshAiPreviewStats();
            return;
          }

          const cb = e.target.closest('[data-ai-sel]');
          if (!cb) return;
          const uid = cb.dataset.aiSel;
          const item = aiHub.items.find((it) => it.uid === uid);
          if (!item) return;
          item.selected = Boolean(cb.checked);
          const cardEl = cb.closest('.fc-ai-prev-card');
          if (cardEl) cardEl.classList.toggle('is-unselected', !item.selected);
          refreshAiPreviewStats();
        });

        prevList.addEventListener('click', (e) => {
          const toggleDeckBtn = e.target.closest('[data-ai-toggle-deck]');
          if (toggleDeckBtn) {
            const uid = toggleDeckBtn.dataset.aiToggleDeck;
            const item = aiHub.items.find((it) => it.uid === uid);
            if (!item) return;
            item.deckType = item.deckType === 'mistake' ? 'theory' : 'mistake';
            renderAiImportPreview();
            return;
          }

          const editBtn = e.target.closest('[data-ai-edit-toggle]');
          if (editBtn) {
            const uid = editBtn.dataset.aiEditToggle;
            const item = aiHub.items.find((it) => it.uid === uid);
            if (!item) return;
            item.editing = !item.editing;
            renderAiImportPreview();
          }
        });

        prevList.addEventListener('input', (e) => {
          const subInput = e.target.closest('[data-ai-subtopic]');
          if (subInput) {
            const uid = subInput.dataset.aiSubtopic;
            const item = aiHub.items.find((it) => it.uid === uid);
            if (!item) return;
            item.subtopic = subInput.value || '';
            const wrap = subInput.closest('.fc-ai-sub-edit-wrap');
            if (wrap) {
              const oldPill = wrap.querySelector('.fc-ai-sub-pill');
              const st = getSubtopicStatus(item.subtopic, item.targetNodeId || aiHub.impNodeId);
              if (st.kind === 'none') {
                if (oldPill) oldPill.remove();
              } else {
                const pill = oldPill || document.createElement('span');
                pill.className = `fc-ai-sub-pill is-${st.kind}`;
                pill.textContent = st.label;
                if (!oldPill) wrap.appendChild(pill);
              }
            }
            refreshAiPreviewStats();
            return;
          }

          const editField = e.target.closest('[data-ai-edit-field]');
          if (editField) {
            const uid = editField.dataset.aiUid;
            const field = editField.dataset.aiEditField;
            const item = aiHub.items.find((it) => it.uid === uid);
            if (!item || !field) return;
            if (field === 'tags') {
              item.tags = String(editField.value || '').split(/[,;]+/).map((t) => t.trim()).filter(Boolean);
            } else {
              item[field] = editField.value || '';
            }
          }
        });
      }

      document.getElementById('btn-fc-ai-save-batch')?.addEventListener('click', saveSelectedAiCards);
    }

    // Cross-module reactive events
    root.addEventListener('studyos:flashcards-changed', () => {
      refreshDueBadge();
      const viewEl = document.getElementById('view-flashcards');
      if (viewEl && viewEl.classList.contains('active')) {
        renderSubjectTabs();
        renderTreeSidebar();
        renderBranchHeaderAndKpis();
        renderCardList();
      }
      // Keep active study card synced when edited/deleted via #modal-fc-editor
      if (!study.internalUpdate && study.open) {
        const studyModalEl = document.getElementById('modal-fc-study');
        if (studyModalEl && !studyModalEl.classList.contains('hidden')) {
          if (study.stage === 'study' || study.stage === 'cram-setup') {
            renderStudyStage();
          }
        }
      }
    });

    root.addEventListener('studyos:mastery-changed', () => {
      const viewEl = document.getElementById('view-flashcards');
      if (viewEl && viewEl.classList.contains('active')) {
        renderSubjectTabs();
        renderTreeSidebar();
        renderBranchHeaderAndKpis();
        renderCardList();
      }
      const mdModalEl = document.getElementById('modal-fc-manage-decks');
      if (mdModalEl && !mdModalEl.classList.contains('hidden')) {
        renderManageDecksModal();
      }
    });

    root.addEventListener('studyos:synced', () => {
      refreshDueBadge();
      const viewEl = document.getElementById('view-flashcards');
      if (viewEl && viewEl.classList.contains('active')) {
        render();
      }
      const mdModalEl = document.getElementById('modal-fc-manage-decks');
      if (mdModalEl && !mdModalEl.classList.contains('hidden')) {
        renderManageDecksModal();
      }
    });
  }

  // ================= INIT =================
  function init() {
    if (ui.initialized) return;
    if (!document.querySelector('.nav-menu') || !document.querySelector('.main-content')) return;

    injectNavAndView();
    bindEvents();

    const store = getStore();
    if (store && typeof store.getSettings === 'function') {
      const s = store.getSettings();
      const subjects = getSubjectsList();
      if (s.lastSubjectKey && subjects.some((x) => x.id === s.lastSubjectKey)) {
        ui.subjectKey = s.lastSubjectKey;
      } else if (subjects[0]) {
        ui.subjectKey = subjects[0].id;
      }
      if (s.lastNodeId) {
        const sub = getSubjectById(ui.subjectKey);
        const idx = sub ? buildSubjectIndex(sub) : null;
        const hiddenSet = getHiddenNodeSet();
        if (idx && idx.allIds.has(s.lastNodeId) && !isNodeOrAncestorHidden(s.lastNodeId, idx, hiddenSet)) {
          ui.nodeId = s.lastNodeId;
          expandAncestors(ui.subjectKey, ui.nodeId);
        }
      }
    }

    ui.initialized = true;
    refreshDueBadge();
  }

  // Public API
  const api = {
    init,
    render,
    refreshDueBadge,
    openEditor,
    openFlashcardEditorFromMistake,
    closeEditor,
    openQuickAddNode,
    openManageDecksModal,
    hideNodeWithUndo,
    openMoveOrphanModal,
    openImagePreview,
    openStudySession,
    closeStudySession,
    flipStudyCard,
    rateStudyCard,
    toggleStudyHint,
    cramPrevCard,
    cramNextCard,
    cramPassCard,
    cramRequeueCard,
    openAiHub,
    closeAiHub,
    buildAiFlashcardPrompt,
    parseAiJsonIntoHub,
    setSubject,
    selectNode,
    openFlashcardsForNode,
    renderMathInScope,
    compressImageToDataUrl,
    formatCardContentHtml,
    getUiState: () => ({
      subjectKey: ui.subjectKey,
      nodeId: ui.nodeId,
      includeDescendants: ui.includeDescendants,
      deckFilter: ui.deckFilter,
      statusFilter: ui.statusFilter,
      searchQuery: ui.searchQuery
    }),
    getAiHubState: () => ({
      open: aiHub.open,
      activeTab: aiHub.activeTab,
      sourceType: aiHub.sourceType,
      deckMode: aiHub.deckMode,
      detailLevel: aiHub.detailLevel,
      cardCountPreset: aiHub.cardCountPreset,
      autoSubtopic: aiHub.autoSubtopic,
      impSubjectKey: aiHub.impSubjectKey,
      impNodeId: aiHub.impNodeId,
      impAutoSubtopic: aiHub.impAutoSubtopic,
      impRepaired: aiHub.impRepaired,
      itemCount: aiHub.items.length,
      selectedCount: aiHub.items.filter((it) => it.selected).length,
      duplicateCount: aiHub.items.filter((it) => it.isDuplicate || it.dupInBatch).length
    }),
    getStudyState: () => ({
      open: study.open,
      stage: study.stage,
      mode: study.mode,
      cursor: study.cursor,
      queueLength: study.queue.length,
      initialCount: study.initialCount,
      flipped: study.flipped,
      hintVisible: study.hintVisible,
      counts: { ...study.counts },
      forgottenCount: study.forgottenIds.size,
      cramOpts: { ...study.cramOpts }
    })
  };

  root.StudyOSFlashcardsUI = api;
  root.openFlashcardsForNode = openFlashcardsForNode;
  root.openFlashcardEditorFromMistake = openFlashcardEditorFromMistake;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof window !== 'undefined' ? window : globalThis);
