// ================= EXAM PAPERS (INDEXEDDB) & EXTRACTS STORE (PHASE 4) =================
// Lưu file đề gốc (PDF / nhiều ảnh) 100% cục bộ bằng IndexedDB (studyos_exam_papers_db_v1).
// Lưu dữ liệu câu sai & câu lưu ý đã tách tại localStorage (studyos_exam_extracts_v1),
// đồng bộ 2 chiều Firestore qua document riêng exam_extracts (+ mảnh exam_extracts_c* <= 700 KB).
(function (root) {
  'use strict';

  const IDB_NAME = 'studyos_exam_papers_db_v1';
  const IDB_VERSION = 1;
  const IDB_STORE = 'papers';
  const EXTRACTS_STORAGE_KEY = 'studyos_exam_extracts_v1';
  const MAX_CHUNK_BYTES = 700 * 1024;
  const MAX_PDF_WARN_BYTES = 25 * 1024 * 1024;
  const MAX_PDF_BUNDLE_WARN_BYTES = 120 * 1024 * 1024;
  const BUNDLE_KEY_PREFIX = 'node:';
  const MAX_IMG_DIM = 1800;
  const IMG_QUALITY = 0.85;

  const isBrowser = typeof window !== 'undefined' && typeof document !== 'undefined';

  // ================= UTILS =================
  function utf8ByteLength(str) {
    const s = String(str || '');
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(s).length;
    }
    if (typeof Buffer !== 'undefined') {
      return Buffer.byteLength(s, 'utf8');
    }
    return s.length * 2;
  }

  function formatBytes(bytes) {
    const n = Number(bytes) || 0;
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  }

  function escHtml(s) {
    if (typeof root.escapeHtml === 'function') return root.escapeHtml(s);
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function genImgId() {
    return 'img_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function clonePlain(obj) {
    try {
      return JSON.parse(JSON.stringify(obj));
    } catch {
      return null;
    }
  }

  // ================= INDEXEDDB LAYER (FAIL-SOFT) =================
  let idbPromise = null;

  function openPaperDB() {
    if (!isBrowser || !('indexedDB' in window)) {
      return Promise.resolve(null);
    }
    if (idbPromise) return idbPromise;
    idbPromise = new Promise((resolve) => {
      try {
        const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE, { keyPath: 'examId' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => {
          idbPromise = null;
          resolve(null);
        };
      } catch {
        idbPromise = null;
        resolve(null);
      }
    });
    return idbPromise;
  }

  function compressImageBlob(fileOrBlob, name = 'page.jpg') {
    return new Promise((resolve) => {
      if (!isBrowser || !fileOrBlob || !(fileOrBlob instanceof Blob)) {
        resolve(null);
        return;
      }
      const url = URL.createObjectURL(fileOrBlob);
      const img = new Image();
      img.onload = () => {
        try {
          const origW = img.naturalWidth || img.width || 0;
          const origH = img.naturalHeight || img.height || 0;
          let targetW = origW;
          let targetH = origH;
          if (origW > MAX_IMG_DIM || origH > MAX_IMG_DIM) {
            const ratio = Math.min(MAX_IMG_DIM / origW, MAX_IMG_DIM / origH);
            targetW = Math.max(1, Math.round(origW * ratio));
            targetH = Math.max(1, Math.round(origH * ratio));
          }
          // Chỉ nén lại nếu ảnh vượt MAX_IMG_DIM hoặc quá lớn (> 1.2 MB)
          if (targetW === origW && targetH === origH && fileOrBlob.size <= 1200 * 1024) {
            URL.revokeObjectURL(url);
            resolve({
              id: genImgId(),
              name: name || fileOrBlob.name || 'page.jpg',
              mimeType: fileOrBlob.type || 'image/jpeg',
              blob: fileOrBlob,
              width: origW,
              height: origH
            });
            return;
          }
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, targetW, targetH);
          ctx.drawImage(img, 0, 0, targetW, targetH);
          canvas.toBlob((outBlob) => {
            URL.revokeObjectURL(url);
            const finalBlob = outBlob || fileOrBlob;
            resolve({
              id: genImgId(),
              name: name || fileOrBlob.name || 'page.jpg',
              mimeType: finalBlob.type || 'image/jpeg',
              blob: finalBlob,
              width: targetW,
              height: targetH
            });
          }, 'image/jpeg', IMG_QUALITY);
        } catch {
          URL.revokeObjectURL(url);
          resolve({
            id: genImgId(),
            name: name || fileOrBlob.name || 'page.jpg',
            mimeType: fileOrBlob.type || 'image/jpeg',
            blob: fileOrBlob,
            width: 0,
            height: 0
          });
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    });
  }

  async function savePaperFile(examId, record) {
    if (!examId || !record) return false;
    const db = await openPaperDB();
    if (!db) return false;

    const kind = record.kind === 'pdf' ? 'pdf' : 'images';
    let pdfBlob = null;
    let images = [];
    let totalBytes = 0;
    let pageCount = 0;

    if (kind === 'pdf') {
      pdfBlob = record.pdfBlob || null;
      totalBytes = pdfBlob ? (pdfBlob.size || 0) : 0;
      pageCount = Number(record.pageCount) || 1;
    } else {
      const rawImgs = Array.isArray(record.images) ? record.images : [];
      images = rawImgs.filter(it => it && it.blob instanceof Blob).map(it => ({
        id: it.id || genImgId(),
        name: String(it.name || 'page.jpg'),
        mimeType: String(it.mimeType || it.blob.type || 'image/jpeg'),
        blob: it.blob,
        width: Number(it.width) || 0,
        height: Number(it.height) || 0
      }));
      totalBytes = images.reduce((acc, it) => acc + (it.blob.size || 0), 0);
      pageCount = images.length;
    }

    const payload = {
      examId: String(examId),
      kind,
      fileName: String(record.fileName || (kind === 'pdf' ? 'de-thi.pdf' : `${pageCount} ảnh đề thi`)),
      mimeType: kind === 'pdf' ? String(record.mimeType || 'application/pdf') : 'image/jpeg',
      pdfBlob,
      images,
      pageCount,
      totalBytes,
      updatedAt: Number(record.updatedAt) || Date.now()
    };

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(payload);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }

  async function getPaperFile(examId) {
    if (!examId) return null;
    const db = await openPaperDB();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(String(examId));
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  async function hasPaperFile(examId) {
    const rec = await getPaperFile(examId);
    return Boolean(rec && (rec.pdfBlob || (Array.isArray(rec.images) && rec.images.length > 0)));
  }

  async function deletePaperFile(examId) {
    if (!examId) return false;
    const db = await openPaperDB();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).delete(String(examId));
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }

  async function listPaperMetaSummary() {
    const db = await openPaperDB();
    if (!db) return {};
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).getAll();
        req.onsuccess = () => {
          const map = {};
          (req.result || []).forEach((rec) => {
            if (!rec || !rec.examId) return;
            map[rec.examId] = {
              kind: rec.kind,
              fileName: rec.fileName,
              pageCount: rec.pageCount,
              totalBytes: rec.totalBytes,
              updatedAt: rec.updatedAt
            };
          });
          resolve(map);
        };
        req.onerror = () => resolve({});
      } catch {
        resolve({});
      }
    });
  }

  // ================= BUNDLE PDF (node:<nodeId>) INDEXEDDB HELPERS =================
  function getBundleKey(nodeId) {
    const id = String(nodeId || '').trim();
    if (!id) return '';
    return id.startsWith(BUNDLE_KEY_PREFIX) ? id : `${BUNDLE_KEY_PREFIX}${id}`;
  }

  async function saveBundlePaperFile(nodeId, fileOrBlobOrRecord, extraMeta = {}) {
    const key = getBundleKey(nodeId);
    if (!key || !fileOrBlobOrRecord) return false;
    let pdfBlob = null;
    let fileName = 'bo-de.pdf';
    let mimeType = 'application/pdf';
    let pageCount = Number(extraMeta.pageCount) || 1;
    let updatedAt = Number(extraMeta.updatedAt) || Date.now();

    if (typeof Blob !== 'undefined' && fileOrBlobOrRecord instanceof Blob) {
      pdfBlob = fileOrBlobOrRecord;
      fileName = fileOrBlobOrRecord.name || extraMeta.fileName || 'bo-de.pdf';
      mimeType = fileOrBlobOrRecord.type || 'application/pdf';
    } else if (typeof fileOrBlobOrRecord === 'object') {
      pdfBlob = fileOrBlobOrRecord.pdfBlob || fileOrBlobOrRecord.blob || null;
      fileName = fileOrBlobOrRecord.fileName || fileOrBlobOrRecord.name || extraMeta.fileName || 'bo-de.pdf';
      mimeType = fileOrBlobOrRecord.mimeType || (pdfBlob && pdfBlob.type) || 'application/pdf';
      pageCount = Number(fileOrBlobOrRecord.pageCount || fileOrBlobOrRecord.numPages) || pageCount;
      updatedAt = Number(fileOrBlobOrRecord.updatedAt) || updatedAt;
    }
    if (!pdfBlob) return false;
    return await savePaperFile(key, {
      kind: 'pdf',
      fileName,
      mimeType,
      pdfBlob,
      pageCount,
      updatedAt
    });
  }

  async function getBundlePaperFile(nodeId) {
    const key = getBundleKey(nodeId);
    if (!key) return null;
    return await getPaperFile(key);
  }

  async function hasBundlePaperFile(nodeId) {
    const key = getBundleKey(nodeId);
    if (!key) return false;
    return await hasPaperFile(key);
  }

  async function deleteBundlePaperFile(nodeId) {
    const key = getBundleKey(nodeId);
    if (!key) return false;
    return await deletePaperFile(key);
  }

  // ================= EXTRACTS STORE (localStorage + Firestore sync) =================
  let extractsCache = null;

  function defaultExtractsState() {
    return {
      itemsByExamId: {},
      tombstones: {},
      updatedAt: 0
    };
  }

  // ================= LATEX REPAIR & AUTO-WRAP (LEGACY + NEW DATA) =================
  const BARE_ARG_COMMANDS = {
    frac: { optionalBracket: false, braces: 2 },
    dfrac: { optionalBracket: false, braces: 2 },
    tfrac: { optionalBracket: false, braces: 2 },
    sqrt: { optionalBracket: true, braces: 1 },
    vec: { optionalBracket: false, braces: 1 },
    overline: { optionalBracket: false, braces: 1 },
    widehat: { optionalBracket: false, braces: 1 }
  };

  const BARE_LATEX_RE = /\\(frac|dfrac|tfrac|sqrt|vec|overline|widehat|int|sum|lim|infty|pi|alpha|beta|gamma|delta|theta|lambda|mu|sigma|omega|phi|varphi|le|leq|ge|geq|neq|approx|pm|mp|times|cdot|div|in|notin|subset|subseteq|cup|cap|forall|exists|rightarrow|Rightarrow|Leftrightarrow|leftrightarrow)(?![a-zA-Z])/g;

  const MATH_SEGMENT_RE = /(\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\$(?:\\.|[^$\\])+\$)/g;

  function readBalancedGroup(str, startIdx, openCh = '{', closeCh = '}') {
    let pos = startIdx;
    while (pos < str.length && str[pos] === ' ') pos += 1;
    if (pos >= str.length || str[pos] !== openCh) return -1;
    let depth = 0;
    for (let i = pos; i < str.length; i += 1) {
      const ch = str[i];
      if (ch === '\\') {
        i += 1; // skip escaped char
        continue;
      }
      if (ch === openCh) depth += 1;
      else if (ch === closeCh) {
        depth -= 1;
        if (depth === 0) return i + 1;
      }
    }
    return -1;
  }

  function wrapBareLatexInPlainText(text) {
    let out = '';
    let cursor = 0;
    BARE_LATEX_RE.lastIndex = 0;
    let m;
    while ((m = BARE_LATEX_RE.exec(text)) !== null) {
      const cmdStart = m.index;
      if (cmdStart < cursor) continue;
      // Avoid touching already-escaped double backslash before command
      if (cmdStart > 0 && text[cmdStart - 1] === '\\') continue;

      const cmdName = m[1];
      let endIdx = cmdStart + m[0].length;
      const spec = BARE_ARG_COMMANDS[cmdName];

      if (spec) {
        let pos = endIdx;
        if (spec.optionalBracket) {
          let probe = pos;
          while (probe < text.length && text[probe] === ' ') probe += 1;
          if (text[probe] === '[') {
            const bracketEnd = readBalancedGroup(text, probe, '[', ']');
            if (bracketEnd > 0) pos = bracketEnd;
          }
        }
        let allFound = true;
        for (let b = 0; b < spec.braces; b += 1) {
          const gEnd = readBalancedGroup(text, pos, '{', '}');
          if (gEnd < 0) {
            allFound = false;
            break;
          }
          pos = gEnd;
        }
        if (allFound) {
          endIdx = pos;
        } else {
          // Leave incomplete command untouched
          continue;
        }
      }

      out += text.slice(cursor, cmdStart);
      out += '$' + text.slice(cmdStart, endIdx) + '$';
      cursor = endIdx;
      BARE_LATEX_RE.lastIndex = endIdx;
    }
    out += text.slice(cursor);
    return out;
  }

  function autoWrapBareLatex(str) {
    const s = String(str == null ? '' : str);
    if (!s || s.indexOf('\\') === -1) return s;
    const parts = s.split(MATH_SEGMENT_RE);
    for (let i = 0; i < parts.length; i += 1) {
      // Even indices are plain text outside math delimiters; odd indices are matched math segments
      if (i % 2 === 0 && parts[i]) {
        parts[i] = wrapBareLatexInPlainText(parts[i]);
      }
    }
    return parts.join('');
  }

  function repairLatexText(text) {
    if (text == null) return '';
    let s = String(text);
    if (!s) return '';

    // 1. Restore control chars eaten by JSON.parse (e.g. \frac -> \u000crac, \times -> \t+imes, \beta -> \u0008+eta)
    s = s.replace(/\u000c(rac|orall)/g, '\\f$1');
    s = s.replace(/\u0008(egin|eta|ar|inom|ig|oldsymbol|ot|ullet)/g, '\\b$1');
    s = s.replace(/\r(ight|ho|angle|arrow)/g, '\\r$1');
    s = s.replace(/\t(imes|ext|heta|anh|an|au|frac|riangle|ilde|op|herefore)/g, '\\t$1');
    s = s.replace(/\t(o)(?=[\s$\\(\[{0-9]|$)/g, '\\t$1');
    s = s.replace(/\n(eq|abla|otin)(?![a-zA-Z\u00C0-\u024F\u1EA0-\u1EF9])/g, '\\n$1');

    // 2. Strip leftover garbage control characters that cause missing-glyph boxes
    s = s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');

    // 3. Normalize non-standard LaTeX commands to KaTeX standard
    s = s.replace(/\\sen(?![a-zA-Z])/g, '\\sin');
    s = s.replace(/\\arctg(?![a-zA-Z])/g, '\\arctan');
    s = s.replace(/\\cotg(?![a-zA-Z])/g, '\\cot');
    s = s.replace(/\\tg(?![a-zA-Z])/g, '\\tan');

    // 4. Auto-wrap bare LaTeX commands outside math delimiters
    s = autoWrapBareLatex(s);
    return s;
  }

  function normalizeQuestionItem(q, recordSourceKind = '') {
    if (!q || typeof q !== 'object') return null;
    const part = ['p1', 'p2', 'p3', 'hsg', 'custom'].includes(q.part) ? q.part : 'p1';
    const num = Number(q.num) || 1;
    const uid = String(q.uid || `${part}_${num}`);
    const stemLatex = repairLatexText(String(q.stemLatex || ''));
    const options = Array.isArray(q.options) ? q.options.map(o => repairLatexText(String(o || ''))) : [];

    const rawAnswerShort = repairLatexText(String(q.answerShort || ''));
    let manualAnswer = repairLatexText(String(q.manualAnswer || ''));
    let aiAnswer = repairLatexText(String(q.aiAnswer || ''));
    let answerSource = (q.answerSource === 'manual' || q.answerSource === 'ai') ? q.answerSource : '';
    let answerShort = '';

    if (manualAnswer) {
      answerShort = manualAnswer;
      answerSource = 'manual';
    } else if (aiAnswer) {
      answerShort = aiAnswer;
      answerSource = 'ai';
    } else if (rawAnswerShort) {
      answerShort = rawAnswerShort;
      if (answerSource === 'manual') {
        manualAnswer = rawAnswerShort;
      } else if (answerSource === 'ai') {
        aiAnswer = rawAnswerShort;
      } else if (recordSourceKind === 'gemini' || recordSourceKind === 'manual_json') {
        aiAnswer = rawAnswerShort;
        answerSource = 'ai';
      } else {
        answerSource = '';
      }
    } else {
      answerSource = '';
    }

    return {
      uid,
      part,
      num,
      label: String(q.label || `Câu ${num}`),
      isWrong: Boolean(q.isWrong),
      isFlagged: Boolean(q.isFlagged),
      userNote: String(q.userNote || ''),
      stemLatex,
      options,
      answerShort,
      manualAnswer,
      aiAnswer,
      answerSource
    };
  }

  function normalizeExtractRecord(examId, rec) {
    if (!rec || typeof rec !== 'object') return null;
    const id = String(examId || rec.examId || '').trim();
    if (!id) return null;
    const sourceKind = ['gemini', 'manual_json', 'manual_edit'].includes(rec.sourceKind) ? rec.sourceKind : 'manual_edit';
    const questions = Array.isArray(rec.questions)
      ? rec.questions.map(q => normalizeQuestionItem(q, sourceKind)).filter(Boolean)
      : [];
    return {
      examId: id,
      updatedAt: Number(rec.updatedAt) || Date.now(),
      sourceKind,
      model: String(rec.model || ''),
      questions
    };
  }

  function ensureExtractsState() {
    if (extractsCache) return extractsCache;
    let raw = null;
    if (isBrowser && window.localStorage) {
      try {
        const str = window.localStorage.getItem(EXTRACTS_STORAGE_KEY);
        if (str) raw = JSON.parse(str);
      } catch {
        raw = null;
      }
    }
    const base = defaultExtractsState();
    if (raw && typeof raw === 'object') {
      const items = raw.itemsByExamId && typeof raw.itemsByExamId === 'object' ? raw.itemsByExamId : {};
      Object.keys(items).forEach((k) => {
        const norm = normalizeExtractRecord(k, items[k]);
        if (norm) base.itemsByExamId[norm.examId] = norm;
      });
      if (raw.tombstones && typeof raw.tombstones === 'object') {
        Object.keys(raw.tombstones).forEach((k) => {
          const ts = Number(raw.tombstones[k]) || 0;
          if (ts > 0) base.tombstones[k] = ts;
        });
      }
      base.updatedAt = Number(raw.updatedAt) || 0;
    }
    extractsCache = base;
    return extractsCache;
  }

  function persistExtractsState(kind = 'local') {
    const st = ensureExtractsState();
    if (isBrowser && window.localStorage) {
      try {
        window.localStorage.setItem(EXTRACTS_STORAGE_KEY, JSON.stringify(st));
      } catch (err) {
        console.warn('[StudyOSExamPapers] Failed to persist extracts:', err);
      }
    }
    if (isBrowser) {
      window.dispatchEvent(new CustomEvent('studyos:exam-extracts-changed', {
        detail: { kind, updatedAt: st.updatedAt }
      }));
    }
  }

  function getExtract(examId) {
    if (!examId) return null;
    const st = ensureExtractsState();
    return st.itemsByExamId[String(examId)] || null;
  }

  function upsertExtract(examId, record, opts = {}) {
    const norm = normalizeExtractRecord(examId, record);
    if (!norm) return null;
    const st = ensureExtractsState();
    const now = Number(opts.updatedAt) || Date.now();
    norm.updatedAt = now;
    st.itemsByExamId[norm.examId] = norm;
    if (st.tombstones[norm.examId]) delete st.tombstones[norm.examId];
    st.updatedAt = Math.max(st.updatedAt || 0, now);
    if (!opts.silent) persistExtractsState(opts.kind || 'local');
    return norm;
  }

  function deleteExtract(examId, opts = {}) {
    const id = String(examId || '').trim();
    if (!id) return false;
    const st = ensureExtractsState();
    const existed = Boolean(st.itemsByExamId[id]);
    const now = Number(opts.updatedAt) || Date.now();
    if (existed) delete st.itemsByExamId[id];
    st.tombstones[id] = now;
    st.updatedAt = Math.max(st.updatedAt || 0, now);
    if (!opts.silent) persistExtractsState(opts.kind || 'local');
    return existed;
  }

  function getExtractsSyncSnapshot() {
    const st = ensureExtractsState();
    return clonePlain({
      itemsByExamId: st.itemsByExamId,
      tombstones: st.tombstones,
      updatedAt: st.updatedAt
    });
  }

  function mergeRemoteExtracts(remoteData) {
    if (!remoteData || typeof remoteData !== 'object') return false;
    const st = ensureExtractsState();
    let changed = false;

    const remoteItems = remoteData.itemsByExamId && typeof remoteData.itemsByExamId === 'object'
      ? remoteData.itemsByExamId
      : {};
    const remoteTombs = remoteData.tombstones && typeof remoteData.tombstones === 'object'
      ? remoteData.tombstones
      : {};

    // 1. Merge tombstones (keep newest deletion timestamp)
    Object.keys(remoteTombs).forEach((examId) => {
      const rTs = Number(remoteTombs[examId]) || 0;
      if (rTs <= 0) return;
      const lTs = Number(st.tombstones[examId]) || 0;
      if (rTs > lTs) {
        st.tombstones[examId] = rTs;
        changed = true;
      }
      const localRec = st.itemsByExamId[examId];
      if (localRec && (Number(localRec.updatedAt) || 0) <= st.tombstones[examId]) {
        delete st.itemsByExamId[examId];
        changed = true;
      }
    });

    // 2. Merge items by updatedAt, respecting tombstones
    Object.keys(remoteItems).forEach((examId) => {
      const norm = normalizeExtractRecord(examId, remoteItems[examId]);
      if (!norm) return;
      const tombTs = Number(st.tombstones[examId]) || 0;
      if (tombTs > 0 && norm.updatedAt <= tombTs) {
        return; // Deleted more recently
      }
      const localRec = st.itemsByExamId[examId];
      if (!localRec || norm.updatedAt > (Number(localRec.updatedAt) || 0)) {
        st.itemsByExamId[examId] = norm;
        if (tombTs > 0 && norm.updatedAt > tombTs) {
          delete st.tombstones[examId];
        }
        changed = true;
      }
    });

    const remoteUpdated = Number(remoteData.updatedAt) || 0;
    if (remoteUpdated > (st.updatedAt || 0)) {
      st.updatedAt = remoteUpdated;
    }

    if (changed) {
      persistExtractsState('remote');
    }
    return changed;
  }

  function exportExtractsData() {
    return getExtractsSyncSnapshot();
  }

  function importExtractsData(raw, opts = {}) {
    if (!raw || typeof raw !== 'object') return false;
    const base = defaultExtractsState();
    const now = Date.now();
    const bump = Boolean(opts.bumpTimestamps);
    const items = raw.itemsByExamId && typeof raw.itemsByExamId === 'object' ? raw.itemsByExamId : {};
    Object.keys(items).forEach((k) => {
      const norm = normalizeExtractRecord(k, items[k]);
      if (norm) {
        if (bump) norm.updatedAt = now;
        base.itemsByExamId[norm.examId] = norm;
      }
    });
    if (raw.tombstones && typeof raw.tombstones === 'object') {
      Object.keys(raw.tombstones).forEach((k) => {
        const ts = Number(raw.tombstones[k]) || 0;
        if (ts > 0) base.tombstones[k] = bump ? now : ts;
      });
    }
    base.updatedAt = bump ? now : (Number(raw.updatedAt) || now);
    extractsCache = base;
    persistExtractsState('local');
    return true;
  }

  // ================= CHUNKING <= 700 KB =================
  function packExtractsIntoChunks(payload, maxBytes = MAX_CHUNK_BYTES) {
    const safeMax = Math.max(1024, Number(maxBytes) || MAX_CHUNK_BYTES);
    const itemsByExamId = (payload && payload.itemsByExamId && typeof payload.itemsByExamId === 'object')
      ? payload.itemsByExamId
      : {};
    const tombstones = (payload && payload.tombstones && typeof payload.tombstones === 'object')
      ? payload.tombstones
      : {};
    const updatedAt = Number(payload?.updatedAt) || Date.now();

    const examIds = Object.keys(itemsByExamId);
    const chunks = [];
    let currentItems = {};
    // Chunk 0 carries tombstones & base metadata
    const baseOverhead = utf8ByteLength(JSON.stringify({
      itemsByExamId: {},
      tombstones,
      updatedAt,
      chunkCount: 99,
      chunkIndex: 0
    })) + 64;
    let currentSize = baseOverhead;

    examIds.forEach((id) => {
      const rec = itemsByExamId[id];
      const entryBytes = utf8ByteLength(JSON.stringify({ [id]: rec })) + 4;
      if (Object.keys(currentItems).length > 0 && currentSize + entryBytes > safeMax) {
        chunks.push({
          itemsByExamId: currentItems,
          tombstones: chunks.length === 0 ? tombstones : undefined,
          updatedAt
        });
        currentItems = {};
        currentSize = 180;
      }
      currentItems[id] = rec;
      currentSize += entryBytes;
    });

    chunks.push({
      itemsByExamId: currentItems,
      tombstones: chunks.length === 0 ? tombstones : undefined,
      updatedAt
    });

    const total = chunks.length;
    return chunks.map((ch, idx) => {
      const doc = {
        itemsByExamId: ch.itemsByExamId,
        updatedAt,
        chunkCount: total,
        chunkIndex: idx
      };
      if (idx === 0) doc.tombstones = tombstones;
      return doc;
    });
  }

  function unpackExtractsChunks(baseDoc, chunkDocs = []) {
    const merged = defaultExtractsState();
    if (!baseDoc || typeof baseDoc !== 'object') return merged;
    merged.updatedAt = Number(baseDoc.updatedAt) || 0;
    if (baseDoc.tombstones && typeof baseDoc.tombstones === 'object') {
      merged.tombstones = { ...baseDoc.tombstones };
    }
    const allDocs = [baseDoc, ...(Array.isArray(chunkDocs) ? chunkDocs : [])];
    allDocs.forEach((doc) => {
      if (!doc || typeof doc !== 'object') return;
      const items = doc.itemsByExamId && typeof doc.itemsByExamId === 'object' ? doc.itemsByExamId : {};
      Object.keys(items).forEach((k) => {
        const norm = normalizeExtractRecord(k, items[k]);
        if (norm) merged.itemsByExamId[norm.examId] = norm;
      });
    });
    return merged;
  }

  // ================= FLAGGED & TARGET QUESTIONS HELPERS =================
  function normalizeScoringFlags(scoring, subject) {
    if (!scoring || typeof scoring !== 'object') return scoring;
    if (subject === 'hsg' || scoring.mode === 'hsg') {
      if (Array.isArray(scoring.questions)) {
        scoring.questions.forEach((q) => {
          if (!q || typeof q !== 'object') return;
          q.flagged = Boolean(q.flagged);
          if (typeof q.flagNote !== 'string') q.flagNote = '';
        });
      }
      return scoring;
    }
    if (scoring.parts && typeof scoring.parts === 'object') {
      ['p1', 'p2', 'p3'].forEach((pk) => {
        const part = scoring.parts[pk];
        if (!part || typeof part !== 'object') return;
        if (!part.flagged || typeof part.flagged !== 'object' || Array.isArray(part.flagged)) {
          part.flagged = {};
        }
      });
    }
    return scoring;
  }

  function extractFlaggedItems(exam) {
    const list = [];
    if (!exam || !exam.scoring) return list;

    if (exam.subject === 'hsg' || exam.scoring.mode === 'hsg') {
      const qs = Array.isArray(exam.scoring.questions) ? exam.scoring.questions : [];
      qs.forEach((q, idx) => {
        if (!q || !q.flagged) return;
        const num = Number(q.num) || (idx + 1);
        const isWrong = Number(q.score) < Number(q.max);
        const note = String(q.flagNote || q.note || '').trim();
        list.push({
          uid: `hsg_${num}`,
          part: 'hsg',
          num,
          label: String(q.label || `Câu ${num}`),
          note,
          isWrong
        });
      });
      return list;
    }

    const parts = exam.scoring.parts || {};
    const partLabels = { p1: 'Phần I', p2: 'Phần II', p3: 'Phần III' };
    ['p1', 'p2', 'p3'].forEach((pk) => {
      const part = parts[pk];
      if (!part || !part.flagged || typeof part.flagged !== 'object') return;
      const nums = Object.keys(part.flagged)
        .map(Number)
        .filter(n => !Number.isNaN(n) && part.flagged[n])
        .sort((a, b) => a - b);

      nums.forEach((n) => {
        const flagObj = part.flagged[n];
        let isWrong = false;
        let fallbackNote = '';
        if (pk === 'p2') {
          const qObj = part.questions && part.questions[n];
          isWrong = Boolean(qObj && Number(qObj.correctItems) < 4);
          fallbackNote = qObj?.note || '';
        } else {
          const wObj = part.wrongs && part.wrongs[n];
          isWrong = Boolean(wObj);
          fallbackNote = wObj?.note || '';
        }
        const note = String((typeof flagObj === 'object' ? flagObj.note : '') || fallbackNote || '').trim();
        list.push({
          uid: `${pk}_${n}`,
          part: pk,
          num: n,
          label: `${partLabels[pk]} · Câu ${n}`,
          note,
          isWrong
        });
      });
    });

    return list;
  }

  function extractTargetQuestions(exam) {
    const map = new Map();
    if (!exam || !exam.scoring) return [];

    // 1. Collect wrong & flagged items
    if (exam.subject === 'hsg' || exam.scoring.mode === 'hsg') {
      const qs = Array.isArray(exam.scoring.questions) ? exam.scoring.questions : [];
      qs.forEach((q, idx) => {
        if (!q) return;
        const num = Number(q.num) || (idx + 1);
        const isWrong = Number(q.score) < Number(q.max);
        const isFlagged = Boolean(q.flagged);
        if (!isWrong && !isFlagged) return;
        const uid = `hsg_${num}`;
        const note = [q.note, q.flagNote].map(s => String(s || '').trim()).filter(Boolean);
        const dedupNote = [...new Set(note)].join(' · ');
        const manualAnswer = String(q.manualAnswer || '').trim();
        map.set(uid, {
          uid,
          part: 'hsg',
          num,
          label: String(q.label || `Câu ${num}`),
          isWrong,
          isFlagged,
          userNote: dedupNote,
          manualAnswer
        });
      });
    } else {
      const parts = exam.scoring.parts || {};
      const partLabels = { p1: 'Phần I', p2: 'Phần II', p3: 'Phần III' };

      ['p1', 'p3'].forEach((pk) => {
        const part = parts[pk];
        if (!part) return;
        const wrongs = part.wrongs || {};
        const flagged = part.flagged || {};
        const allNums = new Set([
          ...Object.keys(wrongs).map(Number),
          ...Object.keys(flagged).map(Number)
        ]);
        [...allNums].filter(n => !Number.isNaN(n)).sort((a, b) => a - b).forEach((n) => {
          const w = wrongs[n];
          const f = flagged[n];
          if (!w && !f) return;
          const uid = `${pk}_${n}`;
          const notes = [w?.note, typeof f === 'object' ? f.note : '']
            .map(s => String(s || '').trim())
            .filter(Boolean);
          const manualAnswer = String(w?.manualAnswer || (typeof f === 'object' ? f.manualAnswer : '') || '').trim();
          map.set(uid, {
            uid,
            part: pk,
            num: n,
            label: `${partLabels[pk]} · Câu ${n}`,
            isWrong: Boolean(w),
            isFlagged: Boolean(f),
            userNote: [...new Set(notes)].join(' · '),
            manualAnswer
          });
        });
      });

      const p2 = parts.p2;
      if (p2) {
        const qs = p2.questions || {};
        const flagged = p2.flagged || {};
        const allNums = new Set([
          ...Object.keys(qs).map(Number),
          ...Object.keys(flagged).map(Number)
        ]);
        [...allNums].filter(n => !Number.isNaN(n)).sort((a, b) => a - b).forEach((n) => {
          const q = qs[n];
          const f = flagged[n];
          const isWrong = Boolean(q && Number(q.correctItems) < 4);
          const isFlagged = Boolean(f);
          if (!isWrong && !isFlagged) return;
          const uid = `p2_${n}`;
          const notes = [isWrong ? q?.note : '', typeof f === 'object' ? f.note : '']
            .map(s => String(s || '').trim())
            .filter(Boolean);
          const manualAnswer = String((isWrong ? q?.manualAnswer : '') || (typeof f === 'object' ? f.manualAnswer : '') || '').trim();
          map.set(uid, {
            uid,
            part: 'p2',
            num: n,
            label: `${partLabels.p2} · Câu ${n}`,
            isWrong,
            isFlagged,
            userNote: [...new Set(notes)].join(' · '),
            manualAnswer
          });
        });
      }
    }

    const partOrder = { p1: 1, p2: 2, p3: 3, hsg: 4 };
    return [...map.values()].sort((a, b) => {
      const pa = partOrder[a.part] || 9;
      const pb = partOrder[b.part] || 9;
      if (pa !== pb) return pa - pb;
      return a.num - b.num;
    });
  }

  function hasExplicitManualAnswerField(exam, part, num) {
    if (!exam || !exam.scoring) return false;
    if (part === 'hsg' || exam.subject === 'hsg' || exam.scoring.mode === 'hsg') {
      const qs = Array.isArray(exam.scoring.questions) ? exam.scoring.questions : [];
      const q = qs.find((item, idx) => item && (Number(item.num) || (idx + 1)) === Number(num));
      return Boolean(q && typeof q.manualAnswer === 'string');
    }
    const pObj = exam.scoring.parts?.[part];
    if (!pObj) return false;
    const fObj = pObj.flagged?.[num];
    if (fObj && typeof fObj === 'object' && typeof fObj.manualAnswer === 'string') return true;
    if (part === 'p2') {
      const qObj = pObj.questions?.[num];
      if (qObj && Number(qObj.correctItems) < 4 && typeof qObj.manualAnswer === 'string') return true;
      return false;
    }
    const wObj = pObj.wrongs?.[num];
    return Boolean(wObj && typeof wObj.manualAnswer === 'string');
  }

  function syncManualAnswersFromExam(exam) {
    if (!exam || !exam.id) return null;
    const rec = getExtract(exam.id);
    if (!rec || !Array.isArray(rec.questions) || !rec.questions.length) return null;

    const targets = extractTargetQuestions(exam);
    const targetByUid = new Map(targets.map(t => [String(t.uid).toLowerCase(), t]));
    let changed = false;

    const nextQuestions = rec.questions.map((rawQ) => {
      const q = { ...rawQ };
      const t = targetByUid.get(String(q.uid || '').toLowerCase());
      if (!t) return q;

      const nextIsWrong = Boolean(t.isWrong);
      const nextIsFlagged = Boolean(t.isFlagged);
      if (q.isWrong !== nextIsWrong) {
        q.isWrong = nextIsWrong;
        changed = true;
      }
      if (q.isFlagged !== nextIsFlagged) {
        q.isFlagged = nextIsFlagged;
        changed = true;
      }
      if (t.userNote && q.userNote !== t.userNote) {
        q.userNote = t.userNote;
        changed = true;
      }

      const targetAns = repairLatexText(String(t.manualAnswer || '').trim());
      if (targetAns) {
        if (q.manualAnswer !== targetAns || q.answerSource !== 'manual' || q.answerShort !== targetAns) {
          q.manualAnswer = targetAns;
          q.answerSource = 'manual';
          q.answerShort = targetAns;
          changed = true;
        }
      } else if (q.answerSource === 'manual' && hasExplicitManualAnswerField(exam, q.part, q.num)) {
        const fallbackAi = repairLatexText(String(q.aiAnswer || ''));
        q.manualAnswer = '';
        q.answerSource = fallbackAi ? 'ai' : '';
        q.answerShort = fallbackAi;
        changed = true;
      }
      return q;
    });

    if (!changed) return null;
    return upsertExtract(exam.id, {
      sourceKind: rec.sourceKind,
      model: rec.model || '',
      questions: nextQuestions
    });
  }

  function getMissingExtractTargets(exam) {
    const targets = extractTargetQuestions(exam);
    if (!targets.length) return [];
    const rec = exam?.id ? getExtract(exam.id) : null;
    if (!rec || !Array.isArray(rec.questions) || !rec.questions.length) {
      return targets;
    }
    const existingUids = new Set(
      rec.questions
        .map(q => String(q?.uid || '').trim().toLowerCase())
        .filter(Boolean)
    );
    return targets.filter(t => !existingUids.has(String(t.uid || '').trim().toLowerCase()));
  }

  function getAppState() {
    if (typeof state !== 'undefined' && state) return state;
    if (root && root.state) return root.state;
    return null;
  }

  function applyManualAnswerBackToStateExam(examId, uid, manualAnswer) {
    const appState = getAppState();
    if (!examId || !uid || !appState || !Array.isArray(appState.exams)) return false;
    const exam = appState.exams.find(ex => ex && ex.id === examId);
    if (!exam || !exam.scoring) return false;

    const m = String(uid).match(/^(p1|p2|p3|hsg)_(\d+)$/i);
    if (!m) return false;
    const partKey = m[1].toLowerCase();
    const num = Number(m[2]);
    let updated = false;

    if (partKey === 'hsg' || exam.subject === 'hsg' || exam.scoring.mode === 'hsg') {
      const qs = Array.isArray(exam.scoring.questions) ? exam.scoring.questions : [];
      const q = qs.find((item, idx) => item && (Number(item.num) || (idx + 1)) === num);
      if (q) {
        q.manualAnswer = manualAnswer;
        updated = true;
      }
    } else {
      const part = exam.scoring.parts?.[partKey];
      if (part) {
        if (partKey === 'p2') {
          const q = part.questions?.[num];
          if (q && Number(q.correctItems) < 4) {
            q.manualAnswer = manualAnswer;
            updated = true;
          }
        } else if (part.wrongs?.[num]) {
          part.wrongs[num].manualAnswer = manualAnswer;
          updated = true;
        }
        if (part.flagged?.[num]) {
          if (typeof part.flagged[num] !== 'object') {
            part.flagged[num] = { note: '', manualAnswer };
          } else {
            part.flagged[num].manualAnswer = manualAnswer;
          }
          updated = true;
        }
      }
    }

    if (updated) {
      exam.updatedAt = Date.now();
      if (typeof saveState === 'function') saveState();
      else if (typeof root.saveState === 'function') root.saveState();
    }
    return updated;
  }

  // ================= DRAFT PAPER STATE & MODAL UI =================
  let draftPaper = {
    examId: '',
    dirty: false,
    removed: false,
    kind: null, // 'pdf' | 'images' | null
    fileName: '',
    mimeType: '',
    pdfBlob: null,
    images: [], // [{ id, name, mimeType, blob, width, height, _previewUrl }]
    pageCount: 0,
    totalBytes: 0
  };
  let activeAttachHost = null;
  let pasteListenerBound = false;

  function revokeDraftPreviewUrls() {
    (draftPaper.images || []).forEach((img) => {
      if (img && img._previewUrl) {
        try { URL.revokeObjectURL(img._previewUrl); } catch { /* ignore */ }
        img._previewUrl = '';
      }
    });
  }

  function resetDraftPaper() {
    revokeDraftPreviewUrls();
    draftPaper = {
      examId: '',
      dirty: false,
      removed: false,
      kind: null,
      fileName: '',
      mimeType: '',
      pdfBlob: null,
      images: [],
      pageCount: 0,
      totalBytes: 0
    };
  }

  async function loadDraftPaperForExam(examId) {
    resetDraftPaper();
    draftPaper.examId = String(examId || '');
    if (!examId) return draftPaper;
    const rec = await getPaperFile(examId);
    if (rec) {
      draftPaper.kind = rec.kind;
      draftPaper.fileName = rec.fileName || '';
      draftPaper.mimeType = rec.mimeType || '';
      draftPaper.pdfBlob = rec.pdfBlob || null;
      draftPaper.images = Array.isArray(rec.images)
        ? rec.images.map(it => ({ ...it, _previewUrl: '' }))
        : [];
      draftPaper.pageCount = Number(rec.pageCount) || (rec.kind === 'images' ? draftPaper.images.length : 1);
      draftPaper.totalBytes = Number(rec.totalBytes) || 0;
    }
    return draftPaper;
  }

  function getDraftPaperMeta() {
    if (draftPaper.removed || !draftPaper.kind) return null;
    if (draftPaper.kind === 'pdf' && !draftPaper.pdfBlob) return null;
    if (draftPaper.kind === 'images' && (!draftPaper.images || !draftPaper.images.length)) return null;
    return {
      hasLocalFile: true,
      fileKind: draftPaper.kind,
      fileName: draftPaper.fileName || (draftPaper.kind === 'pdf' ? 'de-thi.pdf' : `${draftPaper.images.length} ảnh đề thi`),
      pageCount: draftPaper.kind === 'images' ? draftPaper.images.length : (Number(draftPaper.pageCount) || 1),
      updatedAt: Date.now()
    };
  }

  async function commitDraftPaper(examId) {
    if (!examId) return false;
    if (draftPaper.removed) {
      await deletePaperFile(examId);
      resetDraftPaper();
      return true;
    }
    if (!draftPaper.dirty && draftPaper.examId === String(examId)) {
      return true;
    }
    if (!draftPaper.kind) return false;
    const ok = await savePaperFile(examId, {
      kind: draftPaper.kind,
      fileName: draftPaper.fileName,
      mimeType: draftPaper.mimeType,
      pdfBlob: draftPaper.pdfBlob,
      images: draftPaper.images.map(({ _previewUrl, ...rest }) => rest),
      pageCount: draftPaper.kind === 'images' ? draftPaper.images.length : (draftPaper.pageCount || 1),
      updatedAt: Date.now()
    });
    draftPaper.examId = String(examId);
    draftPaper.dirty = false;
    return ok;
  }

  async function addFilesToDraft(files) {
    const fileList = Array.from(files || []).filter(Boolean);
    if (!fileList.length) return;

    const pdfFile = fileList.find(f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name || ''));
    if (pdfFile) {
      if (pdfFile.size > MAX_PDF_WARN_BYTES && typeof root.showToast === 'function') {
        root.showToast(`File PDF khá lớn (${formatBytes(pdfFile.size)}). Vẫn lưu cục bộ vào IndexedDB.`, { type: 'warn' });
      }
      revokeDraftPreviewUrls();
      draftPaper.kind = 'pdf';
      draftPaper.fileName = pdfFile.name || 'de-thi.pdf';
      draftPaper.mimeType = 'application/pdf';
      draftPaper.pdfBlob = pdfFile;
      draftPaper.images = [];
      draftPaper.pageCount = 1;
      draftPaper.totalBytes = pdfFile.size || 0;
      draftPaper.dirty = true;
      draftPaper.removed = false;
      if (activeAttachHost) renderPaperAttachmentSection(activeAttachHost);
      return;
    }

    const imgFiles = fileList.filter(f => (f.type && f.type.startsWith('image/')) || /\.(png|jpe?g|webp|gif|bmp)$/i.test(f.name || ''));
    if (!imgFiles.length) {
      if (typeof root.showToast === 'function') {
        root.showToast('Chỉ hỗ trợ file PDF hoặc ảnh (JPG, PNG, WEBP).', { type: 'warn' });
      }
      return;
    }

    if (draftPaper.kind === 'pdf') {
      draftPaper.pdfBlob = null;
      draftPaper.images = [];
    }
    draftPaper.kind = 'images';
    for (const f of imgFiles) {
      const processed = await compressImageBlob(f, f.name || `trang-${draftPaper.images.length + 1}.jpg`);
      if (processed) {
        draftPaper.images.push({ ...processed, _previewUrl: '' });
      }
    }
    draftPaper.pageCount = draftPaper.images.length;
    draftPaper.totalBytes = draftPaper.images.reduce((acc, it) => acc + (it.blob?.size || 0), 0);
    draftPaper.fileName = `${draftPaper.images.length} trang ảnh đề thi`;
    draftPaper.mimeType = 'image/jpeg';
    draftPaper.dirty = true;
    draftPaper.removed = false;
    if (activeAttachHost) renderPaperAttachmentSection(activeAttachHost);
  }

  function bindGlobalPasteForExamModal() {
    if (!isBrowser || pasteListenerBound) return;
    pasteListenerBound = true;
    window.addEventListener('paste', (e) => {
      const modal = document.getElementById('modal-exam');
      if (!modal || modal.classList.contains('hidden')) return;
      // Bỏ qua nếu đang dán vào thanh AI Scan ảnh bảng điểm
      if (e.target && e.target.closest && e.target.closest('#exam-ai-scan-bar')) return;
      const items = e.clipboardData?.items;
      if (!items || !items.length) return;
      const imgFiles = [];
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (it.kind === 'file' && it.type && it.type.startsWith('image/')) {
          const f = it.getAsFile();
          if (f) imgFiles.push(f);
        }
      }
      if (!imgFiles.length) return;
      e.preventDefault();
      addFilesToDraft(imgFiles);
      if (typeof root.showToast === 'function') {
        root.showToast(`📋 Đã dán ${imgFiles.length} ảnh đề thi vào nháp!`, { type: 'success' });
      }
    });
  }

  function renderPaperAttachmentSection(containerEl) {
    if (!isBrowser || !containerEl) return;
    activeAttachHost = containerEl;
    bindGlobalPasteForExamModal();

    const hasPdf = draftPaper.kind === 'pdf' && Boolean(draftPaper.pdfBlob);
    const hasImgs = draftPaper.kind === 'images' && Array.isArray(draftPaper.images) && draftPaper.images.length > 0;

    let bodyHtml = '';
    if (hasPdf) {
      bodyHtml = `
        <div class="ep-pdf-card">
          <div class="ep-pdf-icon">📄</div>
          <div class="ep-pdf-info">
            <div class="ep-pdf-name" title="${escHtml(draftPaper.fileName)}">${escHtml(draftPaper.fileName)}</div>
            <div class="ep-pdf-meta">PDF · ${formatBytes(draftPaper.totalBytes)} · Lưu cục bộ trên máy (IndexedDB)</div>
          </div>
          <div class="ep-pdf-actions">
            <button type="button" class="btn-ghost btn-sm" data-ep-action="preview">👁 Xem đề</button>
            <button type="button" class="btn-ghost btn-sm" data-ep-action="pick-pdf">Đổi PDF</button>
            <button type="button" class="btn-ghost btn-sm ep-danger-btn" data-ep-action="clear">× Gỡ file</button>
          </div>
        </div>`;
    } else if (hasImgs) {
      const thumbsHtml = draftPaper.images.map((img, idx) => {
        if (!img._previewUrl && img.blob instanceof Blob) {
          img._previewUrl = URL.createObjectURL(img.blob);
        }
        return `
          <div class="ep-thumb-card" data-ep-idx="${idx}">
            <div class="ep-thumb-img-wrap" data-ep-action="preview-img" data-ep-idx="${idx}" title="Nhấn để phóng to">
              <img src="${img._previewUrl}" alt="Trang ${idx + 1}" loading="lazy" />
              <span class="ep-thumb-badge">Trang ${idx + 1}</span>
            </div>
            <div class="ep-thumb-controls">
              <button type="button" class="ep-thumb-btn" data-ep-action="move-left" data-ep-idx="${idx}" ${idx === 0 ? 'disabled' : ''} title="Chuyển sang trái">◀</button>
              <button type="button" class="ep-thumb-btn" data-ep-action="move-right" data-ep-idx="${idx}" ${idx === draftPaper.images.length - 1 ? 'disabled' : ''} title="Chuyển sang phải">▶</button>
              <button type="button" class="ep-thumb-btn is-del" data-ep-action="del-img" data-ep-idx="${idx}" title="Xóa trang này">×</button>
            </div>
          </div>`;
      }).join('');
      bodyHtml = `
        <div class="ep-imgs-toolbar">
          <span class="ep-imgs-summary">🖼 ${draftPaper.images.length} trang ảnh · ${formatBytes(draftPaper.totalBytes)}</span>
          <div class="ep-imgs-actions">
            <button type="button" class="btn-ghost btn-sm" data-ep-action="preview">👁 Xem đề</button>
            <button type="button" class="btn-ghost btn-sm" data-ep-action="pick-imgs">+ Thêm trang ảnh</button>
            <button type="button" class="btn-ghost btn-sm ep-danger-btn" data-ep-action="clear">× Gỡ tất cả</button>
          </div>
        </div>
        <div class="ep-thumb-grid">${thumbsHtml}</div>`;
    } else {
      bodyHtml = `
        <div class="ep-dropzone" data-ep-dropzone="1">
          <div class="ep-drop-text">
            <strong>Kéo thả PDF / ảnh đề thi vào đây</strong> hoặc nhấn <kbd>Ctrl+V</kbd> để dán ảnh chụp màn hình
          </div>
          <div class="ep-drop-btns">
            <button type="button" class="btn-ghost btn-sm" data-ep-action="pick-pdf">📄 Chọn 1 file PDF</button>
            <button type="button" class="btn-ghost btn-sm" data-ep-action="pick-imgs">🖼 Chọn nhiều ảnh</button>
          </div>
        </div>`;
    }

    containerEl.innerHTML = `
      <div class="ep-paper-box">
        <div class="ep-paper-header">
          <div class="ep-paper-title">📎 Đính kèm Đề thi gốc <span class="ep-local-pill">Lưu cục bộ · Không tốn Cloud</span></div>
          <div class="ep-paper-sub">Hỗ trợ 1 PDF (≤ 25 MB) hoặc nhiều ảnh chụp / dán Ctrl+V. Sẵn sàng cho AI tách câu sai & câu lưu ý.</div>
        </div>
        ${bodyHtml}
        <input type="file" class="hidden" data-ep-input="pdf" accept="application/pdf,.pdf" />
        <input type="file" class="hidden" data-ep-input="imgs" accept="image/*" multiple />
      </div>`;

    if (containerEl.dataset.epBound !== '1') {
      containerEl.dataset.epBound = '1';
      containerEl.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-ep-action]');
        if (!btn) return;
        const act = btn.dataset.epAction;
        const idx = Number(btn.dataset.epIdx);
        if (act === 'pick-pdf') {
          containerEl.querySelector('[data-ep-input="pdf"]')?.click();
        } else if (act === 'pick-imgs') {
          containerEl.querySelector('[data-ep-input="imgs"]')?.click();
        } else if (act === 'clear') {
          revokeDraftPreviewUrls();
          draftPaper.kind = null;
          draftPaper.pdfBlob = null;
          draftPaper.images = [];
          draftPaper.fileName = '';
          draftPaper.pageCount = 0;
          draftPaper.totalBytes = 0;
          draftPaper.dirty = true;
          draftPaper.removed = true;
          renderPaperAttachmentSection(containerEl);
        } else if (act === 'move-left' && idx > 0) {
          const arr = draftPaper.images;
          [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
          draftPaper.dirty = true;
          renderPaperAttachmentSection(containerEl);
        } else if (act === 'move-right' && idx < draftPaper.images.length - 1) {
          const arr = draftPaper.images;
          [arr[idx], arr[idx + 1]] = [arr[idx + 1], arr[idx]];
          draftPaper.dirty = true;
          renderPaperAttachmentSection(containerEl);
        } else if (act === 'del-img' && idx >= 0 && idx < draftPaper.images.length) {
          const [removedImg] = draftPaper.images.splice(idx, 1);
          if (removedImg?._previewUrl) {
            try { URL.revokeObjectURL(removedImg._previewUrl); } catch { /* ignore */ }
          }
          draftPaper.pageCount = draftPaper.images.length;
          draftPaper.totalBytes = draftPaper.images.reduce((acc, it) => acc + (it.blob?.size || 0), 0);
          if (!draftPaper.images.length) {
            draftPaper.kind = null;
            draftPaper.removed = true;
          } else {
            draftPaper.fileName = `${draftPaper.images.length} trang ảnh đề thi`;
          }
          draftPaper.dirty = true;
          renderPaperAttachmentSection(containerEl);
        } else if (act === 'preview' || act === 'preview-img') {
          const examName = document.getElementById('exam-name')?.value?.trim() || 'Đề thi đang soạn';
          openPaperViewerModal(draftPaper, examName, Number.isNaN(idx) ? 0 : idx);
        }
      });

      containerEl.addEventListener('change', (e) => {
        const inp = e.target.closest('[data-ep-input]');
        if (!inp || !inp.files?.length) return;
        addFilesToDraft(inp.files);
        inp.value = '';
      });

      containerEl.addEventListener('dragover', (e) => {
        const dz = e.target.closest('[data-ep-dropzone], .ep-paper-box');
        if (!dz) return;
        e.preventDefault();
        containerEl.querySelector('.ep-paper-box')?.classList.add('is-dragover');
      });
      containerEl.addEventListener('dragleave', () => {
        containerEl.querySelector('.ep-paper-box')?.classList.remove('is-dragover');
      });
      containerEl.addEventListener('drop', (e) => {
        e.preventDefault();
        containerEl.querySelector('.ep-paper-box')?.classList.remove('is-dragover');
        if (e.dataTransfer?.files?.length) {
          addFilesToDraft(e.dataTransfer.files);
        }
      });
    }
  }

  // ================= PAPER VIEWER MODAL (PDF / IMAGE GALLERY / PAGE RANGE) =================
  let viewerBlobUrls = [];
  let viewerRenderSeq = 0;

  function revokeViewerUrls() {
    viewerBlobUrls.forEach((u) => {
      try { URL.revokeObjectURL(u); } catch { /* ignore */ }
    });
    viewerBlobUrls = [];
  }

  function clearViewerCanvases(modal) {
    if (!modal) return;
    modal.querySelectorAll('canvas').forEach((c) => {
      try {
        c.width = 0;
        c.height = 0;
      } catch { /* ignore */ }
    });
  }

  function closePaperViewerModal() {
    const modal = document.getElementById('modal-exam-paper-viewer');
    if (!modal) return;
    viewerRenderSeq += 1;
    const cleanup = () => {
      clearViewerCanvases(modal);
      revokeViewerUrls();
      const body = modal.querySelector('#ep-viewer-body');
      if (body) body.innerHTML = '';
      const toggleBtn = modal.querySelector('#ep-viewer-range-toggle');
      if (toggleBtn) toggleBtn.classList.add('hidden');
      const srcPill = modal.querySelector('#ep-viewer-source-pill');
      if (srcPill) {
        srcPill.textContent = '';
        srcPill.classList.add('hidden');
      }
    };
    if (window.StudyOSModalStack && typeof window.StudyOSModalStack.hideModalSmooth === 'function') {
      window.StudyOSModalStack.hideModalSmooth(modal, cleanup);
    } else {
      modal.classList.add('hidden');
      cleanup();
    }
  }

  function ensurePaperViewerModal() {
    let modal = document.getElementById('modal-exam-paper-viewer');
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'modal-exam-paper-viewer';
    modal.className = 'modal-backdrop hidden';
    modal.innerHTML = `
      <div class="modal-box modal-xl ep-viewer-box">
        <div class="modal-header">
          <div class="ep-viewer-title-wrap">
            <h2 id="ep-viewer-title">📄 Xem đề thi gốc</h2>
            <span id="ep-viewer-source-pill" class="ep-viewer-source-pill hidden"></span>
          </div>
          <div class="ep-viewer-head-actions">
            <button type="button" id="ep-viewer-range-toggle" class="btn-ghost btn-sm hidden">Xem toàn bộ PDF</button>
            <a id="ep-viewer-download" class="btn-ghost btn-sm hidden" download>⬇ Tải xuống</a>
            <button type="button" class="btn-icon" id="btn-ep-viewer-close">✕</button>
          </div>
        </div>
        <div class="modal-body ep-viewer-body" id="ep-viewer-body"></div>
      </div>`;
    document.body.appendChild(modal);
    modal.addEventListener('click', (e) => {
      if (e.target === modal || e.target.closest('#btn-ep-viewer-close')) {
        closePaperViewerModal();
      }
    });
    return modal;
  }

  async function renderPdfRangeInViewer(bodyEl, pdfBlob, pageRange, seq) {
    bodyEl.innerHTML = `<div class="ep-viewer-loading">⏳ Đang kết xuất trang ${pageRange.startPage}–${pageRange.endPage}...</div>`;
    const ok = await ensurePdfJsLoaded();
    if (seq !== viewerRenderSeq) return;
    if (!ok || !window.pdfjsLib) {
      const pdfUrl = URL.createObjectURL(pdfBlob);
      viewerBlobUrls.push(pdfUrl);
      bodyEl.innerHTML = `
        <div class="ep-viewer-range-note">⚠ Không tải được PDF.js để tách trang. Đang hiển thị toàn bộ PDF ở trang ${pageRange.startPage}.</div>
        <div class="ep-pdf-viewer-wrap">
          <iframe src="${pdfUrl}#page=${pageRange.startPage}" title="Đề thi PDF" class="ep-pdf-iframe"></iframe>
        </div>`;
      return;
    }

    let pdfDoc = null;
    try {
      const buf = await pdfBlob.arrayBuffer();
      if (seq !== viewerRenderSeq) return;
      pdfDoc = await window.pdfjsLib.getDocument({ data: buf }).promise;
      if (seq !== viewerRenderSeq) return;

      const totalPages = pdfDoc.numPages || 1;
      const startP = Math.max(1, Math.min(totalPages, Math.round(Number(pageRange.startPage) || 1)));
      const endP = Math.max(startP, Math.min(totalPages, Math.round(Number(pageRange.endPage) || startP)));
      const count = endP - startP + 1;

      bodyEl.innerHTML = `
        <div class="ep-viewer-range-note">
          Hiển thị <strong>${count} trang</strong> (tr. ${startP}–${endP} / ${totalPages})
        </div>
        <div class="ep-gallery-list ep-pdf-canvas-list" id="ep-viewer-canvas-list"></div>`;
      const listEl = bodyEl.querySelector('#ep-viewer-canvas-list');
      const targetWidth = Math.min(Math.max(bodyEl.clientWidth - 28, 300), 880);

      for (let p = startP; p <= endP; p += 1) {
        if (seq !== viewerRenderSeq) return;
        const page = await pdfDoc.getPage(p);
        const baseVp = page.getViewport({ scale: 1 });
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const cssScale = Math.max(0.75, Math.min(2.2, targetWidth / Math.max(1, baseVp.width)));
        const renderVp = page.getViewport({ scale: cssScale * dpr });

        const fig = document.createElement('figure');
        fig.className = 'ep-gallery-item ep-pdf-canvas-item';
        fig.dataset.epPage = String(p);
        const cap = document.createElement('figcaption');
        cap.textContent = `Trang ${p} / ${totalPages}`;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(renderVp.width);
        canvas.height = Math.round(renderVp.height);
        canvas.style.width = `${Math.round(baseVp.width * cssScale)}px`;
        canvas.style.maxWidth = '100%';
        canvas.style.height = 'auto';
        canvas.className = 'ep-pdf-page-canvas';

        fig.appendChild(cap);
        fig.appendChild(canvas);
        listEl.appendChild(fig);

        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport: renderVp }).promise;
      }
    } catch (err) {
      if (seq !== viewerRenderSeq) return;
      bodyEl.innerHTML = `<div class="ep-viewer-range-note is-error">⚠ Không thể hiển thị khoảng trang: ${escHtml(err?.message || 'Lỗi PDF')}</div>`;
    } finally {
      if (pdfDoc && typeof pdfDoc.destroy === 'function') {
        try { await pdfDoc.destroy(); } catch { /* ignore */ }
      }
    }
  }

  async function openPaperViewerModal(examIdOrRecord, examName = 'Đề thi gốc', startIndexOrOpts = 0) {
    if (!isBrowser) return;
    const opts = (startIndexOrOpts && typeof startIndexOrOpts === 'object')
      ? startIndexOrOpts
      : { startIndex: Number(startIndexOrOpts) || 0 };
    const startIndex = Number(opts.startIndex) || 0;
    let pageRange = opts.pageRange && opts.pageRange.startPage
      ? {
          startPage: Math.max(1, Math.round(Number(opts.pageRange.startPage) || 1)),
          endPage: Math.max(1, Math.round(Number(opts.pageRange.endPage || opts.pageRange.startPage) || 1))
        }
      : null;
    let sourceLabel = String(opts.sourceLabel || '').trim();
    let rec = null;

    if (typeof examIdOrRecord === 'string') {
      const resolved = await resolveExamPaperSource(examIdOrRecord);
      rec = resolved?.record || await getPaperFile(examIdOrRecord);
      if (resolved?.kind === 'bundle' && !pageRange && resolved.pageRange) {
        pageRange = resolved.pageRange;
      }
      if (resolved?.kind === 'bundle' && !sourceLabel && resolved.bundleNode) {
        sourceLabel = `Từ ${resolved.bundleNode.name || 'Bộ đề'} (tr. ${pageRange.startPage}–${pageRange.endPage})`;
      }
    } else if (examIdOrRecord && !examIdOrRecord.pdfBlob && !Array.isArray(examIdOrRecord.images) && examIdOrRecord.id) {
      // Passed an exam object instead of a paper record
      const resolved = await resolveExamPaperSource(examIdOrRecord);
      rec = resolved?.record || null;
      if (resolved?.kind === 'bundle' && !pageRange && resolved.pageRange) {
        pageRange = resolved.pageRange;
      }
      if (resolved?.kind === 'bundle' && !sourceLabel && resolved.bundleNode) {
        sourceLabel = `Từ ${resolved.bundleNode.name || 'Bộ đề'} (tr. ${pageRange.startPage}–${pageRange.endPage})`;
      }
    } else {
      rec = examIdOrRecord;
    }

    if (!rec || (!rec.pdfBlob && (!Array.isArray(rec.images) || !rec.images.length))) {
      if (typeof root.showToast === 'function') {
        root.showToast('Không tìm thấy file đề gốc trên máy này (file chỉ lưu cục bộ ở máy đã đính kèm).', { type: 'warn' });
      }
      return;
    }

    const modal = ensurePaperViewerModal();
    viewerRenderSeq += 1;
    const seq = viewerRenderSeq;
    clearViewerCanvases(modal);
    revokeViewerUrls();

    const titleEl = modal.querySelector('#ep-viewer-title');
    const srcPillEl = modal.querySelector('#ep-viewer-source-pill');
    const rangeToggleBtn = modal.querySelector('#ep-viewer-range-toggle');
    const dlEl = modal.querySelector('#ep-viewer-download');
    const bodyEl = modal.querySelector('#ep-viewer-body');

    const displayTitle = opts.fullTitle || examName || rec.fileName || 'Đề thi gốc';
    titleEl.textContent = `📄 ${displayTitle}`;
    if (sourceLabel && srcPillEl) {
      srcPillEl.textContent = sourceLabel;
      srcPillEl.classList.remove('hidden');
    } else if (srcPillEl) {
      srcPillEl.textContent = '';
      srcPillEl.classList.add('hidden');
    }

    if (rec.kind === 'pdf' && rec.pdfBlob instanceof Blob) {
      const pdfUrl = URL.createObjectURL(rec.pdfBlob);
      viewerBlobUrls.push(pdfUrl);
      dlEl.href = pdfUrl;
      dlEl.download = rec.fileName || 'de-thi.pdf';
      dlEl.classList.remove('hidden');

      const showFullPdf = () => {
        clearViewerCanvases(modal);
        bodyEl.innerHTML = `
          <div class="ep-pdf-viewer-wrap">
            <iframe src="${pdfUrl}${pageRange ? `#page=${pageRange.startPage}` : ''}" title="${escHtml(rec.fileName || 'Đề thi PDF')}" class="ep-pdf-iframe"></iframe>
          </div>`;
      };

      if (pageRange && rangeToggleBtn) {
        let showingFull = false;
        rangeToggleBtn.textContent = 'Xem toàn bộ PDF';
        rangeToggleBtn.classList.remove('hidden');
        rangeToggleBtn.onclick = () => {
          showingFull = !showingFull;
          viewerRenderSeq += 1;
          const nextSeq = viewerRenderSeq;
          if (showingFull) {
            rangeToggleBtn.textContent = `← Chỉ xem tr. ${pageRange.startPage}–${pageRange.endPage}`;
            showFullPdf();
          } else {
            rangeToggleBtn.textContent = 'Xem toàn bộ PDF';
            renderPdfRangeInViewer(bodyEl, rec.pdfBlob, pageRange, nextSeq);
          }
        };
        renderPdfRangeInViewer(bodyEl, rec.pdfBlob, pageRange, seq);
      } else {
        rangeToggleBtn?.classList.add('hidden');
        showFullPdf();
      }
    } else {
      rangeToggleBtn?.classList.add('hidden');
      dlEl.classList.add('hidden');
      const urls = (rec.images || []).map((img) => {
        const u = URL.createObjectURL(img.blob);
        viewerBlobUrls.push(u);
        return { url: u, name: img.name || 'Trang' };
      });
      bodyEl.innerHTML = `
        <div class="ep-gallery-list">
          ${urls.map((u, i) => `
            <figure class="ep-gallery-item" data-ep-page="${i}">
              <figcaption>Trang ${i + 1} / ${urls.length}</figcaption>
              <img src="${u.url}" alt="Trang ${i + 1}" />
            </figure>`).join('')}
        </div>`;
      if (startIndex > 0) {
        requestAnimationFrame(() => {
          bodyEl.querySelector(`[data-ep-page="${startIndex}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      }
    }

    modal.classList.remove('hidden');
    if (window.StudyOSModalStack && typeof window.StudyOSModalStack.bringToFront === 'function') {
      window.StudyOSModalStack.bringToFront(modal);
    }
  }

  // ================= PHASE 5: LAZY CDN LOADERS (KATEX & PDF.JS) =================
  const KATEX_CSS_URL = 'https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.css';
  const KATEX_JS_URL = 'https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.js';
  const KATEX_AUTORENDER_URL = 'https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/contrib/auto-render.min.js';
  const PDFJS_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
  const PDFJS_WORKER_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  const MAX_DIRECT_PDF_BYTES = 12 * 1024 * 1024;

  let katexLoadPromise = null;
  let pdfJsLoadPromise = null;

  function loadExternalStylesheet(href) {
    return new Promise((resolve) => {
      if (!isBrowser) { resolve(false); return; }
      const existing = document.querySelector(`link[href="${href}"]`);
      if (existing) { resolve(true); return; }
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      link.crossOrigin = 'anonymous';
      link.onload = () => resolve(true);
      link.onerror = () => resolve(false);
      document.head.appendChild(link);
    });
  }

  function loadExternalScript(src) {
    return new Promise((resolve) => {
      if (!isBrowser) { resolve(false); return; }
      const existing = document.querySelector(`script[src="${src}"]`);
      if (existing) {
        if (existing.dataset.loaded === '1') { resolve(true); return; }
        existing.addEventListener('load', () => resolve(true), { once: true });
        existing.addEventListener('error', () => resolve(false), { once: true });
        return;
      }
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.crossOrigin = 'anonymous';
      s.onload = () => {
        s.dataset.loaded = '1';
        resolve(true);
      };
      s.onerror = () => resolve(false);
      document.head.appendChild(s);
    });
  }

  function ensureKatexLoaded() {
    if (!isBrowser) return Promise.resolve(false);
    if (window.katex && typeof window.renderMathInElement === 'function') {
      return Promise.resolve(true);
    }
    if (katexLoadPromise) return katexLoadPromise;
    katexLoadPromise = (async () => {
      try {
        await loadExternalStylesheet(KATEX_CSS_URL);
        const okCore = await loadExternalScript(KATEX_JS_URL);
        if (!okCore || !window.katex) {
          katexLoadPromise = null;
          return false;
        }
        const okAuto = await loadExternalScript(KATEX_AUTORENDER_URL);
        if (!okAuto || typeof window.renderMathInElement !== 'function') {
          katexLoadPromise = null;
          return false;
        }
        return true;
      } catch {
        katexLoadPromise = null;
        return false;
      }
    })();
    return katexLoadPromise;
  }

  function ensurePdfJsLoaded() {
    if (!isBrowser) return Promise.resolve(false);
    if (window.pdfjsLib && typeof window.pdfjsLib.getDocument === 'function') {
      return Promise.resolve(true);
    }
    if (pdfJsLoadPromise) return pdfJsLoadPromise;
    pdfJsLoadPromise = (async () => {
      try {
        const ok = await loadExternalScript(PDFJS_URL);
        if (!ok || !window.pdfjsLib) {
          pdfJsLoadPromise = null;
          return false;
        }
        if (window.pdfjsLib.GlobalWorkerOptions) {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL;
        }
        return true;
      } catch {
        pdfJsLoadPromise = null;
        return false;
      }
    })();
    return pdfJsLoadPromise;
  }

  async function renderMathInScope(el) {
    if (!isBrowser || !el) return false;
    const text = el.textContent || '';
    if (!/\$|\\\(|\\\[|\\(?:frac|dfrac|tfrac|sqrt|vec|overline|widehat|int|sum|lim|alpha|beta|pi|le|ge|neq|times|cdot)/.test(text)) return false;
    const loaded = await ensureKatexLoaded();
    if (!loaded || typeof window.renderMathInElement !== 'function') return false;
    try {
      window.renderMathInElement(el, {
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

  // ================= PHASE 5: PROMPT & PARSER (PURE LOGIC) =================
  function getExtractSummary(examId) {
    if (!examId) return null;
    const rec = getExtract(examId);
    if (!rec || !Array.isArray(rec.questions) || !rec.questions.length) return null;
    let wrongCount = 0;
    let flaggedCount = 0;
    rec.questions.forEach((q) => {
      if (q && q.isWrong) wrongCount += 1;
      if (q && q.isFlagged) flaggedCount += 1;
    });
    return {
      count: rec.questions.length,
      wrongCount,
      flaggedCount,
      updatedAt: rec.updatedAt || 0
    };
  }

  function buildExtractQuestionsPrompt(exam, targetQuestions) {
    const targets = Array.isArray(targetQuestions) ? targetQuestions : extractTargetQuestions(exam);
    const examName = String(exam?.name || 'Đề thi').trim();
    const listLines = targets.map((t, idx) => {
      const tag = (t.isWrong && t.isFlagged) ? 'SAI + LƯU Ý' : (t.isWrong ? 'SAI' : 'LƯU Ý');
      const notePart = t.userNote ? ` — Ghi chú: ${t.userNote}` : '';
      return `${idx + 1}. uid="${t.uid}" | ${t.label} [${tag}]${notePart}`;
    }).join('\n');

    return [
      `Bạn là trợ lý tách đề thi chính xác cho học sinh lớp 12. Đề thi: "${examName}".`,
      `NHIỆM VỤ: Đọc tài liệu đề thi đính kèm (PDF hoặc ảnh) và CHỈ trích xuất ĐÚNG các câu hỏi trong danh sách sau (KHÔNG trích xuất các câu khác):`,
      listLines || '(Không có câu cụ thể — hãy trích xuất các câu quan trọng nhất)',
      '',
      'QUY TẮC BẮT BUỘC:',
      '1. Giữ nguyên văn đề bài tiếng Việt. Bắt buộc bọc MỌI công thức toán/lý/hóa vào $...$ (inline) hoặc $$...$$ (display), viết bằng LaTeX chuẩn KaTeX (không dùng \\sen, \\tg, \\cotg, \\arctg).',
      '2. Trong JSON phải **escape kép \\\\** cho MỌI lệnh LaTeX (ví dụ: "\\\\frac{1}{2}", "\\\\sqrt{3}", "\\\\times", "\\\\text{...}", "\\\\right)", "\\\\beta", "\\\\neq") để JSON.parse không làm hỏng ký tự.',
      '3. Với Phần I trắc nghiệm (uid bắt đầu bằng p1_): mảng "options" gồm ["A. ...", "B. ...", "C. ...", "D. ..."], "answerShort" chỉ ghi chữ cái đáp án đúng (VD: "B").',
      '4. Với Phần II đúng/sai (uid bắt đầu bằng p2_): mảng "options" gồm ["a) ...", "b) ...", "c) ...", "d) ..."], "answerShort" ghi ngắn gọn dạng "a) Đúng, b) Sai, c) Đúng, d) Đúng".',
      '5. Với Phần III trả lời ngắn (p3_) hoặc Tự luận HSG (hsg_): "options" là mảng rỗng [], "answerShort" chỉ ghi đáp số / kết quả ngắn gọn (tối đa 1–2 dòng).',
      '6. TUYỆT ĐỐI KHÔNG viết lời giải dài, không giải thích dài dòng — chỉ trả về nguyên văn đề bài + phương án + đáp án đúng ngắn gọn để tiết kiệm token.',
      '7. Trả về DUY NHẤT 1 JSON hợp lệ (không thêm markdown hay chữ thừa) theo đúng cấu trúc:',
      '{',
      '  "questions": [',
      '    {',
      '      "uid": "p1_5",',
      '      "stemLatex": "Cho hàm số $f(x) = x^3 - 3x$. Giá trị cực đại của hàm số là",',
      '      "options": ["A. $2$", "B. $-2$", "C. $0$", "D. $1$"],',
      '      "answerShort": "A"',
      '    }',
      '  ]',
      '}'
    ].join('\n');
  }

  function clampStr(val, maxLen) {
    const s = String(val == null ? '' : val).trim();
    return s.length > maxLen ? s.slice(0, maxLen) : s;
  }

  function normalizeExtractedQuestionsResponse(parsedJson, targetQuestions, opts = {}) {
    const targets = Array.isArray(targetQuestions) ? targetQuestions : [];
    const existingList = Array.isArray(opts.existingQuestions) ? opts.existingQuestions : [];
    const rawList = Array.isArray(parsedJson)
      ? parsedJson
      : (Array.isArray(parsedJson?.questions) ? parsedJson.questions : []);

    const targetByUid = new Map();
    const targetByPartNum = new Map();
    targets.forEach((t) => {
      if (!t) return;
      if (t.uid) targetByUid.set(String(t.uid).trim().toLowerCase(), t);
      if (t.part && t.num != null) {
        targetByPartNum.set(`${String(t.part).toLowerCase()}_${Number(t.num)}`, t);
      }
    });

    const existingByUid = new Map();
    existingList.forEach((q) => {
      if (!q || !q.uid) return;
      existingByUid.set(String(q.uid).trim().toLowerCase(), q);
    });

    const usedUids = new Set();
    const out = [];

    rawList.forEach((raw, idx) => {
      if (!raw || typeof raw !== 'object') return;
      const rawUid = String(raw.uid || '').trim().toLowerCase();
      let matched = rawUid ? targetByUid.get(rawUid) : null;
      if (!matched && raw.part && raw.num != null) {
        matched = targetByPartNum.get(`${String(raw.part).toLowerCase()}_${Number(raw.num)}`);
      }
      if (!matched && targets.length === rawList.length && targets[idx] && !usedUids.has(targets[idx].uid)) {
        matched = targets[idx];
      }

      const uid = matched ? matched.uid : (rawUid || `q_${idx + 1}`);
      if (usedUids.has(uid)) return;
      usedUids.add(uid);

      const existingQ = existingByUid.get(String(uid).toLowerCase()) || null;
      const part = matched ? matched.part : String(raw.part || (uid.split('_')[0] || 'p1'));
      const num = matched ? matched.num : (Number(raw.num) || (idx + 1));
      const label = matched ? matched.label : clampStr(raw.label || `Câu ${num}`, 80);
      const isWrong = matched ? Boolean(matched.isWrong) : Boolean(raw.isWrong);
      const isFlagged = matched ? Boolean(matched.isFlagged) : Boolean(raw.isFlagged);
      const userNote = matched ? clampStr(matched.userNote || '', 400) : clampStr(raw.userNote || '', 400);

      const stemLatex = clampStr(repairLatexText(raw.stemLatex || raw.stem || raw.question || ''), 4000);
      const options = Array.isArray(raw.options)
        ? raw.options.map((o) => clampStr(repairLatexText(o), 600)).filter(Boolean).slice(0, 8)
        : [];
      const aiRawAnswer = clampStr(repairLatexText(raw.answerShort || raw.answer || ''), 600);
      const targetManual = clampStr(repairLatexText(matched?.manualAnswer || ''), 600);
      const existingManual = clampStr(repairLatexText(existingQ?.manualAnswer || ''), 600);
      const manualAnswer = targetManual || existingManual;
      const aiAnswer = aiRawAnswer || clampStr(repairLatexText(existingQ?.aiAnswer || ''), 600);

      let answerSource = '';
      let answerShort = '';
      if (manualAnswer) {
        answerSource = 'manual';
        answerShort = manualAnswer;
      } else if (aiAnswer) {
        answerSource = 'ai';
        answerShort = aiAnswer;
      }

      if (!stemLatex && !options.length && !answerShort) return;

      out.push({
        uid,
        part,
        num,
        label,
        isWrong,
        isFlagged,
        userNote,
        stemLatex,
        options,
        answerShort,
        manualAnswer,
        aiAnswer,
        answerSource
      });
    });

    return out;
  }

  // ================= PHASE 5: INDEXEDDB -> GEMINI ATTACHMENTS =================
  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const str = String(reader.result || '');
        const commaIdx = str.indexOf(',');
        resolve(commaIdx >= 0 ? str.slice(commaIdx + 1) : str);
      };
      reader.onerror = () => reject(new Error('Không thể đọc dữ liệu file đề thi.'));
      reader.readAsDataURL(blob);
    });
  }

  // ================= PHASE 4 (USM): BUNDLE PDF SCANNER & RANGE MAPPING =================
  const EXAM_HEADING_RE = /^(?:(?:ubnd|sở\s*gd\s*&?\s*đt|trường\s*thpt|bộ\s*gd\s*&?\s*đt)[^:\n]{0,60}[-–—·:\s]+)?đề\s*(?:thi(?:\s*thử)?|kiểm\s*tra|luyện(?:\s*tập)?|tham\s*khảo|minh\s*họa|tổng\s*ôn|ôn\s*tập|giữa\s*k[ìỳ]|cuối\s*k[ìỳ]|thực\s*chiến|chuẩn|phát\s*triển|hsg|mã\s*đề)?\s*(?:số\s*|#\s*)?(\d{1,3})(?=$|[\s.:,;\-–—/()])/i;
  const EXAM_GENERIC_HEADING_RE = /^đề\s+(?:số|mã\s*đề)\s*(\d{1,3})\b/i;
  const EXAM_SUB_HEADING_RE = /^(?:đề\s*bài|đáp\s*án|hướng\s*dẫn\s*giải|lời\s*giải)/i;

  function normHeaderLine(line) {
    return String(line || '')
      .normalize('NFC')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  }

  function extractExamNumberFromLabel(label) {
    const s = String(label || '').trim();
    if (!s) return null;
    const m = s.match(/(?:đề\s*(?:thi(?:\s*thử)?|kiểm\s*tra|luyện(?:\s*tập)?|tham\s*khảo|minh\s*họa|tổng\s*ôn|ôn\s*tập|giữa\s*k[ìỳ]|cuối\s*k[ìỳ]|thực\s*chiến|hsg|số)?\s*(?:số\s*|#\s*)?|(?:^|\s)test\s*#?\s*)(\d{1,3})\b/i);
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > 0) return n;
    }
    const numOnly = s.match(/^0*(\d{1,3})$/);
    if (numOnly) {
      const n = Number(numOnly[1]);
      if (Number.isFinite(n) && n > 0) return n;
    }
    return null;
  }

  function buildEvenRanges(numPages, pagesPerExam = 4, labelPrefix = 'Đề số') {
    const total = Math.max(0, Math.round(Number(numPages) || 0));
    const step = Math.max(1, Math.min(total || 1, Math.round(Number(pagesPerExam) || 4)));
    if (total <= 0) return [];
    const ranges = [];
    let idx = 1;
    for (let start = 1; start <= total; start += step) {
      const end = Math.min(total, start + step - 1);
      ranges.push({
        index: idx,
        label: `${labelPrefix} ${String(idx).padStart(2, '0')}`,
        startPage: start,
        endPage: end
      });
      idx += 1;
    }
    return ranges;
  }

  function buildBundleRangeMap(pageInputs, totalPagesHint = 0) {
    const pages = Array.isArray(pageInputs) ? pageInputs : [];
    const numPages = Math.max(pages.length, Math.round(Number(totalPagesHint) || 0));
    if (numPages <= 0) {
      return { numPages: 0, isLikelyScan: false, detectedRanges: [], repeatedHeaderCount: 0 };
    }

    const pageLines = pages.map((entry) => {
      if (Array.isArray(entry)) {
        return entry.map(s => String(s || '').trim()).filter(Boolean);
      }
      return String(entry || '')
        .split(/\r?\n/)
        .map(s => s.trim())
        .filter(Boolean);
    });

    // Check average non-whitespace chars to detect scanned PDFs
    let totalChars = 0;
    pageLines.forEach((lines) => {
      lines.forEach((l) => {
        totalChars += l.replace(/\s+/g, '').length;
      });
    });
    const isLikelyScan = (totalChars / numPages) < 25;

    // Count distinct pages where each normalized line appears to filter repeated headers/footers
    const linePageCounts = new Map();
    if (numPages >= 3) {
      pageLines.forEach((lines) => {
        const seen = new Set();
        // Check top 4 & bottom 3 lines for running headers/footers
        const candidates = lines.length <= 8
          ? lines
          : [...lines.slice(0, 4), ...lines.slice(-3)];
        candidates.forEach((l) => {
          const norm = normHeaderLine(l);
          if (!norm || norm.length < 4 || seen.has(norm)) return;
          seen.add(norm);
          linePageCounts.set(norm, (linePageCounts.get(norm) || 0) + 1);
        });
      });
    }
    const repeatThreshold = Math.max(2, Math.floor(numPages * 0.4) + 1);
    const repeatedHeaders = new Set();
    linePageCounts.forEach((cnt, norm) => {
      if (cnt >= repeatThreshold) {
        repeatedHeaders.add(norm);
      }
    });

    const hits = [];
    for (let i = 0; i < pageLines.length; i += 1) {
      const pageNum = i + 1;
      const lines = pageLines[i];
      if (!lines.length) continue;

      const topCount = Math.max(6, Math.ceil(lines.length * 0.35));
      const topLines = lines.slice(0, Math.min(lines.length, topCount));

      let matchedHit = null;
      for (let j = 0; j < topLines.length; j += 1) {
        const line = topLines[j];
        if (line.length > 130) continue;
        const norm = normHeaderLine(line);
        if (!norm || repeatedHeaders.has(norm)) continue;
        if (EXAM_SUB_HEADING_RE.test(norm)) continue;

        let m = line.match(EXAM_HEADING_RE) || line.match(EXAM_GENERIC_HEADING_RE);
        if (!m) continue;

        const examNum = Number(m[1]);
        if (!Number.isFinite(examNum) || examNum <= 0) continue;

        // Avoid matching "Trang 2 - Đề 1" continuation or repeating the exact same exam number
        const prev = hits[hits.length - 1];
        if (prev && prev.num === examNum) {
          break;
        }
        // Reject illogical backward jump (e.g., inside exam 3 text mentioning "Đề 1")
        if (prev && examNum < prev.num) {
          continue;
        }
        const shortMatch = m[0].trim();
        const label = shortMatch.length >= 4 && shortMatch.length <= 48
          ? `Đề số ${String(examNum).padStart(2, '0')}`
          : `Đề số ${String(examNum).padStart(2, '0')}`;
        matchedHit = { page: pageNum, num: examNum, label, rawHeading: line.slice(0, 120) };
        break;
      }
      if (matchedHit) hits.push(matchedHit);
    }

    const detectedRanges = hits.map((h, idx) => {
      const next = hits[idx + 1];
      const endPage = next ? Math.max(h.page, next.page - 1) : numPages;
      return {
        index: h.num || (idx + 1),
        label: h.label,
        startPage: h.page,
        endPage
      };
    });

    return {
      numPages,
      isLikelyScan,
      detectedRanges,
      repeatedHeaderCount: repeatedHeaders.size
    };
  }

  function autoMapRangesToExamNodes(ranges, examNodes) {
    const srcRanges = Array.isArray(ranges) ? ranges : [];
    const nodes = Array.isArray(examNodes) ? examNodes.filter(n => n && n.nodeKind === 'exam') : [];
    const usedNodeIds = new Set();

    const byNumber = new Map();
    const byId = new Map();
    nodes.forEach((n) => {
      byId.set(n.id, n);
      const num = extractExamNumberFromLabel(n.name);
      if (num !== null && !byNumber.has(num)) {
        byNumber.set(num, n);
      }
    });

    // Pass 1: keep explicit valid links
    const out = srcRanges.map((r, idx) => {
      const copy = {
        index: Math.max(1, Math.round(Number(r.index) || (idx + 1))),
        label: String(r.label || `Đề số ${String(idx + 1).padStart(2, '0')}`).trim(),
        startPage: Math.max(1, Math.round(Number(r.startPage) || 1)),
        endPage: Math.max(1, Math.round(Number(r.endPage || r.startPage) || 1))
      };
      if (r.linkedExamNodeId && byId.has(r.linkedExamNodeId) && !usedNodeIds.has(r.linkedExamNodeId)) {
        const node = byId.get(r.linkedExamNodeId);
        copy.linkedExamNodeId = node.id;
        if (node.examId) copy.linkedExamId = node.examId;
        usedNodeIds.add(node.id);
      }
      return copy;
    });

    // Pass 2: match by extracted exam number
    out.forEach((r) => {
      if (r.linkedExamNodeId) return;
      const num = extractExamNumberFromLabel(r.label) ?? r.index;
      const candidate = byNumber.get(num);
      if (candidate && !usedNodeIds.has(candidate.id)) {
        r.linkedExamNodeId = candidate.id;
        if (candidate.examId) r.linkedExamId = candidate.examId;
        usedNodeIds.add(candidate.id);
      }
    });

    // Pass 3: fallback positional match for remaining unmapped nodes
    const remainingNodes = nodes.filter(n => !usedNodeIds.has(n.id));
    let remPtr = 0;
    out.forEach((r) => {
      if (r.linkedExamNodeId) return;
      if (remPtr < remainingNodes.length) {
        const node = remainingNodes[remPtr++];
        r.linkedExamNodeId = node.id;
        if (node.examId) r.linkedExamId = node.examId;
        usedNodeIds.add(node.id);
      }
    });

    return out;
  }

  function groupPdfTextItemsIntoLines(items) {
    if (!Array.isArray(items) || !items.length) return [];
    const lines = [];
    for (let i = 0; i < items.length; i += 1) {
      const it = items[i];
      if (!it || typeof it.str !== 'string') continue;
      const txt = it.str;
      if (!txt.trim()) {
        // Record whitespace spacer items on the matching line so real spaces are kept
        if (txt.length > 0 && Array.isArray(it.transform)) {
          const ySp = Math.round((Number(it.transform[5]) || 0) / 3) * 3;
          const xSp = Number(it.transform[4]) || 0;
          const lineSp = lines.find(l => Math.abs(l.y - ySp) <= 4);
          if (lineSp) lineSp.parts.push({ x: xSp, w: Number(it.width) || 0, h: Number(it.height) || 0, str: ' ', order: i, isSpace: true });
        }
        continue;
      }
      const y = Array.isArray(it.transform) ? Math.round((Number(it.transform[5]) || 0) / 3) * 3 : 0;
      const x = Array.isArray(it.transform) ? Number(it.transform[4]) || 0 : 0;
      const w = Math.max(0, Number(it.width) || 0);
      const h = Math.max(0, Number(it.height) || (Array.isArray(it.transform) ? Math.abs(Number(it.transform[3]) || 0) : 0));
      let line = lines.find(l => Math.abs(l.y - y) <= 4);
      if (!line) {
        line = { y, parts: [] };
        lines.push(line);
      }
      line.parts.push({ x, w, h, str: txt, order: i, isSpace: false });
    }
    // Sort top-to-bottom (higher Y first in PDF coordinates)
    lines.sort((a, b) => b.y - a.y);
    return lines
      .map((l) => {
        const sorted = l.parts.sort((a, b) => {
          if (Math.abs(a.x - b.x) > 0.5) return a.x - b.x;
          return a.order - b.order;
        });
        let out = '';
        let prev = null;
        for (let k = 0; k < sorted.length; k += 1) {
          const cur = sorted[k];
          if (cur.isSpace) {
            if (out && !out.endsWith(' ')) out += ' ';
            continue;
          }
          if (prev) {
            const gap = cur.x - (prev.x + prev.w);
            const refH = Math.max(prev.h, cur.h, 8);
            const needsSpace = !out.endsWith(' ') && !cur.str.startsWith(' ') && gap > Math.max(1.8, refH * 0.18);
            if (needsSpace) out += ' ';
          }
          out += cur.str;
          prev = cur;
        }
        return out.replace(/\s+/g, ' ').trim();
      })
      .filter(Boolean);
  }

  async function scanBundlePdfBoundaries(pdfBlob, opts = {}) {
    if (!pdfBlob) throw new Error('Chưa có file PDF để quét.');
    const ok = await ensurePdfJsLoaded();
    if (!ok || !window.pdfjsLib) {
      throw new Error('Không tải được PDF.js. Vui lòng kiểm tra kết nối mạng hoặc thử lại.');
    }
    const { onProgress, signal } = opts || {};
    const BATCH_SIZE = 5;
    let pdf = null;
    try {
      const buf = await pdfBlob.arrayBuffer();
      if (signal?.aborted) throw new Error('Đã hủy quét PDF.');
      pdf = await window.pdfjsLib.getDocument({ data: buf }).promise;
      const numPages = pdf.numPages || 0;
      const pageLines = new Array(numPages);

      for (let start = 1; start <= numPages; start += BATCH_SIZE) {
        if (signal?.aborted) throw new Error('Đã hủy quét PDF.');
        const end = Math.min(numPages, start + BATCH_SIZE - 1);
        const batchNums = [];
        for (let p = start; p <= end; p += 1) batchNums.push(p);

        await Promise.all(batchNums.map(async (p) => {
          const page = await pdf.getPage(p);
          const content = await page.getTextContent();
          pageLines[p - 1] = groupPdfTextItemsIntoLines(content?.items || []);
        }));

        if (typeof onProgress === 'function') {
          onProgress({
            done: end,
            total: numPages,
            percent: Math.round((end / Math.max(1, numPages)) * 100)
          });
        }
        // Yield briefly to keep UI responsive on large PDFs
        await new Promise(resolve => setTimeout(resolve, 0));
      }

      return buildBundleRangeMap(pageLines, numPages);
    } finally {
      if (pdf && typeof pdf.destroy === 'function') {
        try { await pdf.destroy(); } catch { /* ignore */ }
      }
    }
  }

  async function resolveExamPaperSource(examOrId) {
    const empty = {
      kind: 'none',
      key: '',
      record: null,
      pageRange: null,
      bundleNode: null,
      bundleMeta: null,
      subjectId: '',
      range: null
    };
    if (!examOrId) return empty;

    let examObj = null;
    let examId = '';
    if (typeof examOrId === 'string') {
      examId = examOrId.trim();
      const globalExams = (typeof root.state !== 'undefined' && Array.isArray(root.state?.exams))
        ? root.state.exams
        : [];
      examObj = globalExams.find(ex => ex && ex.id === examId) || { id: examId };
    } else if (typeof examOrId === 'object') {
      examObj = examOrId;
      examId = String(examOrId.id || examOrId.examId || '').trim();
    }

    // Priority 1: individual file attached directly to the exam
    if (examId) {
      const directRec = await getPaperFile(examId);
      if (directRec && (directRec.pdfBlob || (Array.isArray(directRec.images) && directRec.images.length > 0))) {
        return {
          kind: 'exam',
          key: examId,
          record: directRec,
          pageRange: null,
          bundleNode: null,
          bundleMeta: null,
          subjectId: examObj?.masteryRef?.subjectId || '',
          range: null
        };
      }
    }

    // Priority 2: parent bundle PDF mapped via node.paperBundleMeta
    const M = root.StudyOSMastery;
    if (M && typeof M.findBundleMetaForExam === 'function' && examObj) {
      const hit = M.findBundleMetaForExam(examObj);
      if (hit && hit.bundleNode && hit.range) {
        const bundleKey = getBundleKey(hit.bundleNode.id);
        const bundleRec = await getPaperFile(bundleKey);
        if (bundleRec && bundleRec.pdfBlob) {
          return {
            kind: 'bundle',
            key: bundleKey,
            record: bundleRec,
            pageRange: {
              startPage: Math.max(1, Math.round(Number(hit.range.startPage) || 1)),
              endPage: Math.max(1, Math.round(Number(hit.range.endPage || hit.range.startPage) || 1))
            },
            bundleNode: hit.bundleNode,
            bundleMeta: hit.bundleMeta,
            subjectId: hit.subjectId || '',
            range: hit.range
          };
        }
      }
    }

    return empty;
  }

  async function renderPdfPagesToAttachments(pdfBlob, maxPagesOrOpts = 12) {
    const opts = (maxPagesOrOpts && typeof maxPagesOrOpts === 'object')
      ? maxPagesOrOpts
      : { maxPages: Number(maxPagesOrOpts) || 12 };
    const startPageReq = Math.max(1, Math.round(Number(opts.startPage) || 1));
    const endPageReq = opts.endPage ? Math.max(startPageReq, Math.round(Number(opts.endPage))) : null;
    const maxPages = Math.max(1, Math.round(Number(opts.maxPages) || 12));
    const scale = Number(opts.scale) || 1.5;
    const quality = Number(opts.quality) || 0.82;

    const ok = await ensurePdfJsLoaded();
    if (!ok || !window.pdfjsLib) {
      throw new Error('Không tải được PDF.js để kết xuất trang. Hãy dùng chế độ "📋 Copy Prompt → Dán JSON (0đ)" trên Gemini Web.');
    }
    let pdf = null;
    try {
      const buf = await pdfBlob.arrayBuffer();
      pdf = await window.pdfjsLib.getDocument({ data: buf }).promise;
      const numPages = pdf.numPages || 0;
      if (numPages <= 0) return [];
      const startP = Math.max(1, Math.min(numPages, startPageReq));
      const rawEndP = endPageReq ? Math.min(numPages, endPageReq) : numPages;
      const endP = Math.max(startP, Math.min(rawEndP, startP + maxPages - 1));
      const attachments = [];
      for (let p = startP; p <= endP; p += 1) {
        const page = await pdf.getPage(p);
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport }).promise;
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const commaIdx = dataUrl.indexOf(',');
        attachments.push({
          mimeType: 'image/jpeg',
          data: commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl,
          pageNumber: p
        });
        canvas.width = 0;
        canvas.height = 0;
      }
      return attachments;
    } finally {
      if (pdf && typeof pdf.destroy === 'function') {
        try { await pdf.destroy(); } catch { /* ignore */ }
      }
    }
  }

  async function prepareAttachmentsForGemini(examOrId, opts = {}) {
    const source = await resolveExamPaperSource(examOrId);
    const rec = source?.record;
    if (!rec) {
      throw new Error('Không tìm thấy file đề thi trên máy này. Hãy đính kèm file đề trong "✎ Sửa kết quả" hoặc gắn PDF vào Bộ đề cha, hoặc dùng "📋 Copy Prompt → Dán JSON (0đ)".');
    }

    const explicitRange = opts.pageRange && opts.pageRange.startPage
      ? opts.pageRange
      : source.pageRange;

    if (rec.kind === 'pdf' && rec.pdfBlob instanceof Blob) {
      // Bundle PDF (or explicit page range): strictly render only [startPage..endPage]
      if (source.kind === 'bundle' || explicitRange) {
        const startPage = Math.max(1, Math.round(Number(explicitRange?.startPage) || 1));
        const endPage = Math.max(startPage, Math.round(Number(explicitRange?.endPage || startPage)));
        return await renderPdfPagesToAttachments(rec.pdfBlob, {
          startPage,
          endPage,
          maxPages: Number(opts.maxPages) || 12,
          scale: Number(opts.scale) || 1.5,
          quality: Number(opts.quality) || 0.82
        });
      }
      // Single exam PDF within direct limit
      if (rec.pdfBlob.size <= MAX_DIRECT_PDF_BYTES) {
        const b64 = await blobToBase64(rec.pdfBlob);
        return [{ mimeType: 'application/pdf', data: b64 }];
      }
      return await renderPdfPagesToAttachments(rec.pdfBlob, {
        startPage: 1,
        maxPages: Number(opts.maxPages) || 12,
        scale: Number(opts.scale) || 1.5,
        quality: Number(opts.quality) || 0.82
      });
    }
    if (Array.isArray(rec.images) && rec.images.length > 0) {
      const attachments = [];
      for (const img of rec.images) {
        if (!img || !(img.blob instanceof Blob)) continue;
        const b64 = await blobToBase64(img.blob);
        attachments.push({
          mimeType: img.mimeType || img.blob.type || 'image/jpeg',
          data: b64
        });
      }
      if (attachments.length) return attachments;
    }
    throw new Error('File đề thi rỗng hoặc không hợp lệ.');
  }

  const activeAiExtractJobs = new Map(); // examId -> { promise, startedAt, targetCount }

  function emitExtractStatus(examId, status, detail = {}) {
    if (!isBrowser) return;
    window.dispatchEvent(new CustomEvent('studyos:extract-status', {
      detail: { examId: String(examId || ''), status, ...detail }
    }));
  }

  function isAiExtracting(examId) {
    if (!examId) return false;
    return activeAiExtractJobs.has(String(examId));
  }

  function getAiExtractJob(examId) {
    if (!examId) return null;
    const job = activeAiExtractJobs.get(String(examId));
    if (!job) return null;
    return {
      startedAt: job.startedAt,
      targetCount: job.targetCount
    };
  }

  function mergeCustomQuestions(normalizedList, existingList) {
    const out = Array.isArray(normalizedList) ? [...normalizedList] : [];
    const seen = new Set(out.map(q => String(q?.uid || '').trim().toLowerCase()).filter(Boolean));
    (Array.isArray(existingList) ? existingList : []).forEach((q) => {
      if (!q || q.part !== 'custom') return;
      const uidKey = String(q.uid || '').trim().toLowerCase();
      if (uidKey && seen.has(uidKey)) return;
      if (uidKey) seen.add(uidKey);
      out.push(normalizeQuestionItem(q, 'manual_edit'));
    });
    return out;
  }

  async function runAiExtractForExam(exam, opts = {}) {
    if (!isBrowser || !exam || !exam.id) return null;
    const examId = String(exam.id);
    if (activeAiExtractJobs.has(examId)) {
      const existingJob = activeAiExtractJobs.get(examId);
      if (typeof opts.onDone === 'function') {
        existingJob.promise.then((saved) => {
          if (saved) opts.onDone(saved);
        }).catch(() => {});
      }
      return existingJob.promise;
    }

    const silentIfNoSource = Boolean(opts.silentIfNoSource);
    const silentIfNoKey = Boolean(opts.silentIfNoKey);
    const targets = extractTargetQuestions(exam);
    if (!targets.length) {
      if (!silentIfNoSource) {
        root.showToast?.('Đề này chưa có câu sai hoặc câu đánh dấu ⭐ Lưu ý nào để tách.', { type: 'warn' });
      }
      return null;
    }
    if (!window.StudyOSAuto || typeof window.StudyOSAuto.callGeminiJson !== 'function') {
      if (!silentIfNoKey) {
        root.showToast?.('Không tìm thấy module AI (automation.js).', { type: 'error' });
      }
      return null;
    }
    const cfg = window.StudyOSAuto.getGeminiConfig?.() || {};
    if (silentIfNoKey && !cfg.apiKey) {
      return null;
    }

    const source = await resolveExamPaperSource(exam);
    if (source.kind === 'none') {
      if (silentIfNoSource) return null;
      throw new Error('Không tìm thấy file đề thi (file riêng hoặc PDF Bộ đề cha) trên máy này.');
    }

    const startedAt = Date.now();
    const jobPromise = (async () => {
      try {
        const attachments = await prepareAttachmentsForGemini(exam, {
          pageRange: opts.pageRange || source.pageRange || undefined
        });
        const prompt = buildExtractQuestionsPrompt(exam, targets);
        const parsed = await window.StudyOSAuto.callGeminiJson({
          prompt,
          attachments
        });
        const existingRec = getExtract(examId);
        const existingQuestions = Array.isArray(existingRec?.questions) ? existingRec.questions : [];
        const normalized = normalizeExtractedQuestionsResponse(parsed, targets, { existingQuestions });
        if (!normalized.length) {
          throw new Error('AI không trả về câu hỏi hợp lệ nào. Hãy thử lại hoặc dùng chế độ Copy Prompt → Dán JSON (0đ).');
        }
        const questions = mergeCustomQuestions(normalized, existingQuestions);

        const saved = upsertExtract(examId, {
          sourceKind: 'gemini',
          model: cfg.model || '',
          questions
        });
        activeAiExtractJobs.delete(examId);
        emitExtractStatus(examId, 'done', { saved, count: questions.length });
        root.showToast?.(`✨ Đã tách xong ${questions.length} câu sai / lưu ý!`, { type: 'success' });
        if (typeof opts.onDone === 'function') opts.onDone(saved);
        return saved;
      } catch (err) {
        activeAiExtractJobs.delete(examId);
        emitExtractStatus(examId, 'error', { message: err?.message || 'Lỗi tách AI' });
        throw err;
      }
    })();

    activeAiExtractJobs.set(examId, {
      promise: jobPromise,
      startedAt,
      targetCount: targets.length
    });
    emitExtractStatus(examId, 'running', { targetCount: targets.length });
    return jobPromise;
  }

  // ================= PHASE 5: MANUAL JSON & EDIT QUESTION MODALS =================
  function copyTextToClipboard(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text).then(() => true).catch(() => false);
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return Promise.resolve(ok);
    } catch {
      return Promise.resolve(false);
    }
  }

  let manualJsonContext = null;

  function ensureManualJsonModal() {
    let modal = document.getElementById('modal-ep-manual-json');
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'modal-ep-manual-json';
    modal.className = 'modal-backdrop hidden';
    modal.innerHTML = `
      <div class="modal-box modal-lg ep-modal-card">
        <div class="modal-header">
          <h3 id="ep-mj-title">📋 Copy Prompt → Dán JSON (0đ)</h3>
          <button type="button" class="btn-icon" id="btn-ep-mj-close" aria-label="Đóng">✕</button>
        </div>
        <div class="modal-body ep-mj-body">
          <p class="ep-mj-hint">Bước 1: Nhấn <strong>Copy Prompt</strong> rồi gửi kèm ảnh/PDF đề thi lên Gemini Web hoặc ChatGPT.<br/>Bước 2: Dán đoạn JSON kết quả vào ô bên dưới và nhấn <strong>Kiểm tra & Lưu</strong>.</p>
          <div class="ep-mj-actions-top">
            <button type="button" class="btn-ghost btn-sm" id="btn-ep-mj-copy">📋 Copy Prompt tách câu</button>
            <span class="ep-mj-target-info" id="ep-mj-target-info"></span>
          </div>
          <textarea id="ep-mj-textarea" class="ep-mj-textarea" rows="10" placeholder='Dán JSON kết quả vào đây, VD:\n{\n  "questions": [\n    { "uid": "p1_5", "stemLatex": "Cho hàm số $f(x)=x^2$...", "options": ["A. 1", "B. 2"], "answerShort": "A" }\n  ]\n}'></textarea>
          <div class="ep-mj-error hidden" id="ep-mj-error"></div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn-ghost btn-sm" id="btn-ep-mj-cancel">Hủy</button>
          <button type="button" class="btn-primary btn-sm" id="btn-ep-mj-save">✓ Kiểm tra & Lưu</button>
        </div>
      </div>`;
    document.body.appendChild(modal);

    const closeModal = () => {
      if (window.StudyOSModalStack?.hideModalSmooth) window.StudyOSModalStack.hideModalSmooth(modal);
      else modal.classList.add('hidden');
    };
    modal.querySelector('#btn-ep-mj-close').addEventListener('click', closeModal);
    modal.querySelector('#btn-ep-mj-cancel').addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

    modal.querySelector('#btn-ep-mj-copy').addEventListener('click', async () => {
      if (!manualJsonContext) return;
      const prompt = buildExtractQuestionsPrompt(manualJsonContext.exam, manualJsonContext.targets);
      const ok = await copyTextToClipboard(prompt);
      root.showToast?.(ok ? '📋 Đã copy Prompt! Hãy dán kèm file đề lên Gemini Web.' : 'Không thể copy tự động.', { type: ok ? 'success' : 'warn' });
    });

    modal.querySelector('#btn-ep-mj-save').addEventListener('click', () => {
      if (!manualJsonContext) return;
      const raw = modal.querySelector('#ep-mj-textarea').value.trim();
      const errEl = modal.querySelector('#ep-mj-error');
      errEl.classList.add('hidden');
      if (!raw) {
        errEl.textContent = 'Hãy dán JSON kết quả từ AI trước khi lưu.';
        errEl.classList.remove('hidden');
        return;
      }
      try {
        const parsed = (window.StudyOSAuto && typeof window.StudyOSAuto.extractJsonFromText === 'function')
          ? window.StudyOSAuto.extractJsonFromText(raw)
          : JSON.parse(raw);
        const existingRec = getExtract(manualJsonContext.exam.id);
        const existingQuestions = Array.isArray(existingRec?.questions) ? existingRec.questions : [];
        const normalized = normalizeExtractedQuestionsResponse(parsed, manualJsonContext.targets, { existingQuestions });
        if (!normalized.length) {
          throw new Error('Không tìm thấy câu hỏi nào trong JSON (cần mảng "questions").');
        }
        const questions = mergeCustomQuestions(normalized, existingQuestions);
        const saved = upsertExtract(manualJsonContext.exam.id, {
          sourceKind: 'manual_json',
          model: '',
          questions
        });
        closeModal();
        root.showToast?.(`✓ Đã lưu ${questions.length} câu hỏi từ JSON!`, { type: 'success' });
        manualJsonContext.onSaved?.(saved);
      } catch (err) {
        errEl.textContent = err?.message || 'JSON không hợp lệ. Hãy kiểm tra lại.';
        errEl.classList.remove('hidden');
      }
    });

    if (typeof window.hardenVietnameseTextInputs === 'function') {
      window.hardenVietnameseTextInputs(modal);
    }
    return modal;
  }

  function openManualJsonModal(exam, onSaved) {
    if (!isBrowser || !exam || !exam.id) return;
    const targets = extractTargetQuestions(exam);
    manualJsonContext = { exam, targets, onSaved };
    const modal = ensureManualJsonModal();
    modal.querySelector('#ep-mj-target-info').textContent = targets.length
      ? `Sẽ tách ${targets.length} câu sai / lưu ý`
      : 'Chưa có câu sai/lưu ý đánh dấu (vẫn có thể dán JSON tùy ý)';
    modal.querySelector('#ep-mj-textarea').value = '';
    modal.querySelector('#ep-mj-error').classList.add('hidden');
    modal.classList.remove('hidden');
    if (window.StudyOSModalStack?.bringToFront) window.StudyOSModalStack.bringToFront(modal);
  }

  let editQContext = null;

  function ensureEditQuestionModal() {
    let modal = document.getElementById('modal-ep-edit-question');
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'modal-ep-edit-question';
    modal.className = 'modal-backdrop hidden';
    modal.innerHTML = `
      <div class="modal-box modal-lg ep-modal-card">
        <div class="modal-header">
          <h3 id="ep-eq-title">✎ Chỉnh sửa câu hỏi đã tách</h3>
          <button type="button" class="btn-icon" id="btn-ep-eq-close" aria-label="Đóng">✕</button>
        </div>
        <div class="modal-body ep-eq-body">
          <div class="ep-eq-row">
            <label for="ep-eq-label">Nhãn câu</label>
            <input type="text" id="ep-eq-label" class="ep-eq-input" placeholder="VD: Phần I · Câu 5" />
          </div>
          <div class="ep-eq-row">
            <label for="ep-eq-stem">Nguyên văn đề bài (hỗ trợ KaTeX <code>$...$</code> / <code>$$...$$</code>)</label>
            <textarea id="ep-eq-stem" class="ep-eq-textarea" rows="4" placeholder="Nhập đề bài..."></textarea>
          </div>
          <div class="ep-eq-row">
            <label for="ep-eq-options">Các phương án (mỗi phương án 1 dòng, để trống nếu tự luận / trả lời ngắn)</label>
            <textarea id="ep-eq-options" class="ep-eq-textarea" rows="4" placeholder="A. ...\nB. ...\nC. ...\nD. ..."></textarea>
          </div>
          <div class="ep-eq-row">
            <label for="ep-eq-answer">Đáp án đúng ngắn gọn</label>
            <input type="text" id="ep-eq-answer" class="ep-eq-input" placeholder="VD: B hoặc a) Đúng, b) Sai..." />
          </div>
          <div class="ep-eq-row">
            <label for="ep-eq-note">Ghi chú cá nhân</label>
            <input type="text" id="ep-eq-note" class="ep-eq-input" placeholder="Ghi chú lỗi sai / mẹo nhớ..." />
          </div>
          <div class="ep-eq-preview-wrap">
            <div class="ep-eq-preview-head">
              <span>Xem trước KaTeX</span>
              <button type="button" class="btn-ghost btn-xs" id="btn-ep-eq-preview">↻ Cập nhật xem trước</button>
            </div>
            <div class="ep-eq-preview-box" id="ep-eq-preview-box"></div>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn-ghost btn-sm" id="btn-ep-eq-cancel">Hủy</button>
          <button type="button" class="btn-primary btn-sm" id="btn-ep-eq-save">💾 Lưu thay đổi</button>
        </div>
      </div>`;
    document.body.appendChild(modal);

    const closeModal = () => {
      if (window.StudyOSModalStack?.hideModalSmooth) window.StudyOSModalStack.hideModalSmooth(modal);
      else modal.classList.add('hidden');
    };
    const updatePreview = () => {
      const box = modal.querySelector('#ep-eq-preview-box');
      const stem = modal.querySelector('#ep-eq-stem').value.trim();
      const opts = modal.querySelector('#ep-eq-options').value.split('\n').map(s => s.trim()).filter(Boolean);
      const ans = modal.querySelector('#ep-eq-answer').value.trim();
      box.innerHTML = `
        <div class="ep-q-stem">${escHtml(stem || '(Chưa nhập đề bài)').replace(/\n/g, '<br>')}</div>
        ${opts.length ? `<div class="ep-q-options">${opts.map(o => `<div class="ep-q-opt">${escHtml(o)}</div>`).join('')}</div>` : ''}
        ${ans ? `<div class="ep-q-ans-inline"><strong>Đáp án:</strong> ${escHtml(ans)}</div>` : ''}`;
      renderMathInScope(box);
    };

    modal.querySelector('#btn-ep-eq-close').addEventListener('click', closeModal);
    modal.querySelector('#btn-ep-eq-cancel').addEventListener('click', closeModal);
    modal.querySelector('#btn-ep-eq-preview').addEventListener('click', updatePreview);
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

    modal.querySelector('#btn-ep-eq-save').addEventListener('click', () => {
      if (!editQContext) return;
      const { examId, questionIndex, existingRec, onSaved } = editQContext;
      const label = clampStr(modal.querySelector('#ep-eq-label').value || 'Câu hỏi', 80);
      const stemLatex = clampStr(repairLatexText(modal.querySelector('#ep-eq-stem').value), 4000);
      const options = modal.querySelector('#ep-eq-options').value
        .split('\n')
        .map(s => clampStr(repairLatexText(s), 600))
        .filter(Boolean)
        .slice(0, 8);
      const manualAnswer = clampStr(repairLatexText(modal.querySelector('#ep-eq-answer').value), 600);
      const userNote = clampStr(modal.querySelector('#ep-eq-note').value, 400);

      if (!stemLatex) {
        root.showToast?.('Vui lòng nhập nguyên văn đề bài.', { type: 'warn' });
        return;
      }

      const list = Array.isArray(existingRec?.questions) ? clonePlain(existingRec.questions) : [];
      let savedUid = '';
      if (questionIndex >= 0 && list[questionIndex]) {
        const prevQ = list[questionIndex];
        const aiAnswer = repairLatexText(String(prevQ.aiAnswer || ''));
        const answerSource = manualAnswer ? 'manual' : (aiAnswer ? 'ai' : '');
        const answerShort = manualAnswer || aiAnswer || '';
        savedUid = prevQ.uid || '';
        list[questionIndex] = {
          ...prevQ,
          label,
          stemLatex,
          options,
          answerShort,
          manualAnswer,
          aiAnswer,
          answerSource,
          userNote
        };
      } else {
        savedUid = `custom_${Date.now().toString(36)}`;
        list.push({
          uid: savedUid,
          part: 'custom',
          num: list.length + 1,
          label,
          isWrong: false,
          isFlagged: true,
          userNote,
          stemLatex,
          options,
          answerShort: manualAnswer,
          manualAnswer,
          aiAnswer: '',
          answerSource: manualAnswer ? 'manual' : ''
        });
      }

      const saved = upsertExtract(examId, {
        sourceKind: existingRec?.sourceKind || 'manual_edit',
        model: existingRec?.model || '',
        questions: list
      });
      if (savedUid) {
        applyManualAnswerBackToStateExam(examId, savedUid, manualAnswer);
      }
      closeModal();
      root.showToast?.('Đã lưu chỉnh sửa câu hỏi!', { type: 'success' });
      onSaved?.(saved);
    });

    if (typeof window.hardenVietnameseTextInputs === 'function') {
      window.hardenVietnameseTextInputs(modal);
    }
    return modal;
  }

  function openEditQuestionModal(examId, questionIndex, onSaved, opts = {}) {
    if (!isBrowser || !examId) return;
    const existingRec = getExtract(examId);
    const q = (questionIndex >= 0 && existingRec?.questions?.[questionIndex]) ? existingRec.questions[questionIndex] : null;
    editQContext = { examId, questionIndex, existingRec, onSaved };
    const modal = ensureEditQuestionModal();
    modal.querySelector('#ep-eq-title').textContent = q ? `✎ Sửa ${q.label || 'câu hỏi'}` : '+ Thêm câu lưu ý thủ công';
    modal.querySelector('#ep-eq-label').value = q ? (q.label || '') : '';
    modal.querySelector('#ep-eq-stem').value = q ? (q.stemLatex || '') : '';
    modal.querySelector('#ep-eq-options').value = q && Array.isArray(q.options) ? q.options.join('\n') : '';
    modal.querySelector('#ep-eq-answer').value = q ? (q.manualAnswer || q.answerShort || '') : '';
    modal.querySelector('#ep-eq-note').value = q ? (q.userNote || '') : '';
    modal.querySelector('#ep-eq-preview-box').innerHTML = '';
    modal.classList.remove('hidden');
    if (window.StudyOSModalStack?.bringToFront) window.StudyOSModalStack.bringToFront(modal);
    if (opts && opts.focusAnswer) {
      setTimeout(() => {
        const ansEl = modal.querySelector('#ep-eq-answer');
        if (ansEl) {
          ansEl.focus();
          try { ansEl.select(); } catch { /* ignore */ }
        }
      }, 40);
    }
  }

  // ================= PHASE 5: EXAM DETAIL EXTRACTS SECTION =================
  function renderExamDetailExtractsSection(hostEl, exam, opts = {}) {
    if (!isBrowser || !hostEl || !exam || !exam.id) return;
    const targets = extractTargetQuestions(exam);
    const rec = getExtract(exam.id);
    const questions = Array.isArray(rec?.questions) ? rec.questions : [];
    const activeJobNow = getAiExtractJob(exam.id);

    if (!questions.length && !targets.length && !activeJobNow) {
      hostEl.innerHTML = '';
      hostEl.classList.add('hidden');
      hostEl._epExtractCtx = null;
      return;
    }

    hostEl.classList.remove('hidden');
    let filterMode = opts.filterMode || 'all'; // 'all' | 'wrong' | 'flagged'
    let revealAll = Boolean(opts.revealAll);

    const applyJobRunningUi = (targetCount) => {
      const statusEl = hostEl.querySelector('#ep-ai-status');
      const runBtn = hostEl.querySelector('#btn-ep-run-ai');
      if (statusEl) {
        statusEl.textContent = `⏳ AI đang tự động tách ${targetCount || targets.length || ''} câu sai / lưu ý từ tài liệu...`;
        statusEl.classList.remove('hidden', 'is-error');
      }
      if (runBtn) runBtn.disabled = true;
    };

    const applyJobErrorUi = (message) => {
      const statusEl = hostEl.querySelector('#ep-ai-status');
      const runBtn = hostEl.querySelector('#btn-ep-run-ai');
      if (statusEl) {
        statusEl.textContent = `⚠ ${message || 'Không thể chạy AI tách đề.'}`;
        statusEl.classList.remove('hidden');
        statusEl.classList.add('is-error');
      }
      if (runBtn) runBtn.disabled = false;
    };

    const paint = () => {
      const curTargets = extractTargetQuestions(exam);
      const curRec = getExtract(exam.id);
      const curList = Array.isArray(curRec?.questions) ? curRec.questions : [];
      const wrongCount = curList.filter(q => q.isWrong).length;
      const flaggedCount = curList.filter(q => q.isFlagged).length;
      const filtered = curList.filter((q) => {
        if (filterMode === 'wrong') return Boolean(q.isWrong);
        if (filterMode === 'flagged') return Boolean(q.isFlagged);
        return true;
      });

      hostEl.innerHTML = `
        <div class="ep-extracts-section">
          <div class="ep-extracts-head">
            <div class="ep-extracts-title">
              <span>📑 Câu sai & Câu lưu ý đã tách (${curList.length})</span>
            </div>
            <div class="ep-extracts-head-actions">
              ${curTargets.length ? `<button type="button" class="btn-ghost btn-xs ep-btn-ai-run" id="btn-ep-run-ai">${curList.length ? '✨ AI tách lại' : `✨ AI tách ${curTargets.length} câu`}</button>` : ''}
              <button type="button" class="btn-ghost btn-xs" id="btn-ep-open-mj">📋 Dán JSON (0đ)</button>
              <button type="button" class="btn-ghost btn-xs" id="btn-ep-add-manual">+ Thêm câu</button>
            </div>
          </div>
          <div class="ep-source-note hidden" id="ep-source-note"></div>
          <div class="ep-ai-status hidden" id="ep-ai-status"></div>
          ${curList.length ? `
            <div class="ep-extracts-toolbar">
              <div class="ep-filter-chips">
                <button type="button" class="ep-filter-chip ${filterMode === 'all' ? 'active' : ''}" data-ep-filter="all">Tất cả (${curList.length})</button>
                <button type="button" class="ep-filter-chip ${filterMode === 'wrong' ? 'active' : ''}" data-ep-filter="wrong">❌ Sai (${wrongCount})</button>
                <button type="button" class="ep-filter-chip ${filterMode === 'flagged' ? 'active' : ''}" data-ep-filter="flagged">⭐ Lưu ý (${flaggedCount})</button>
              </div>
              <button type="button" class="btn-ghost btn-xs" id="btn-ep-toggle-all-ans">${revealAll ? '🙈 Ẩn hết đáp án' : '👁 Hiện hết đáp án'}</button>
            </div>
            <div class="ep-q-list" id="ep-q-list">
              ${filtered.length ? filtered.map((q) => {
                const origIdx = curList.indexOf(q);
                const optsHtml = Array.isArray(q.options) && q.options.length
                  ? `<div class="ep-q-options">${q.options.map(o => `<div class="ep-q-opt">${escHtml(o)}</div>`).join('')}</div>`
                  : '';
                const hasAns = Boolean(q.answerShort);
                const isManualAns = q.answerSource === 'manual';
                const ansBadgeHtml = isManualAns
                  ? '<span class="ep-ans-badge is-manual">✓ Đáp án của bạn</span>'
                  : '<span class="ep-ans-badge is-ai">🤖 Gợi ý AI (nên đối chiếu)</span>';
                const qKey = String(q.uid || `q_${origIdx}`).trim();
                const fcSourceRef = `exam:${exam.id}:${qKey}`;
                const existingFc = root.StudyOSFlashcards?.findBySourceRef?.(fcSourceRef) || null;
                const fcBtnHtml = (typeof root.openFlashcardEditorFromMistake === 'function' || root.StudyOSFlashcards)
                  ? `<button type="button" class="btn-ghost btn-xs ep-q-fc-btn ${existingFc ? 'is-linked' : ''}" data-ep-fc-q="${origIdx}" title="${existingFc ? 'Đã tạo thẻ Flashcard — nhấn để mở chỉnh sửa' : 'Tạo thẻ Flashcard Lỗi sai từ câu này'}">${existingFc ? '🃏 Đã tạo thẻ' : '🃏 Tạo Flashcard Lỗi sai'}</button>`
                  : '';
                return `
                  <article class="ep-q-card" data-ep-q-idx="${origIdx}">
                    <div class="ep-q-card-head">
                      <div class="ep-q-card-badges">
                        <strong class="ep-q-label">${escHtml(q.label || `Câu ${origIdx + 1}`)}</strong>
                        ${q.isWrong ? '<span class="ep-q-badge is-wrong">❌ Sai</span>' : ''}
                        ${q.isFlagged ? '<span class="ep-q-badge is-flagged">⭐ Lưu ý</span>' : ''}
                      </div>
                      <div class="ep-q-card-actions">
                        ${fcBtnHtml}
                        <button type="button" class="btn-ghost btn-xs" data-ep-edit-q="${origIdx}" title="Chỉnh sửa câu này">✎ Sửa</button>
                        <button type="button" class="btn-ghost btn-xs ep-q-del-btn" data-ep-del-q="${origIdx}" title="Xóa câu này">🗑</button>
                      </div>
                    </div>
                    ${q.userNote ? `<div class="ep-q-note">💡 ${escHtml(q.userNote)}</div>` : ''}
                    <div class="ep-q-stem">${escHtml(q.stemLatex || '').replace(/\n/g, '<br>')}</div>
                    ${optsHtml}
                    ${hasAns ? `
                      <div class="ep-q-ans-wrap">
                        <button type="button" class="btn-ghost btn-xs ep-q-ans-toggle" data-ep-toggle-ans="${origIdx}">${revealAll ? '🙈 Ẩn đáp án' : '👁 Xem đáp án'}</button>
                        <div class="ep-q-ans-box ${isManualAns ? 'is-manual' : 'is-ai'} ${revealAll ? '' : 'hidden'}" data-ep-ans-box="${origIdx}">
                          <span><strong>Đáp án:</strong> ${escHtml(q.answerShort)}</span>
                          ${ansBadgeHtml}
                        </div>
                      </div>` : `
                      <div class="ep-q-ans-wrap">
                        <button type="button" class="btn-ghost btn-xs ep-q-add-ans-btn" data-ep-add-ans="${origIdx}">+ Nhập đáp án</button>
                      </div>`}
                  </article>`;
              }).join('') : '<div class="ep-extracts-empty">Không có câu nào khớp bộ lọc này.</div>'}
            </div>
          ` : `
            <div class="ep-extracts-empty">
              Đề này có <strong>${curTargets.length} câu sai / lưu ý</strong> chưa tách đề bài. Nhấn <strong>✨ AI tách ${curTargets.length} câu</strong> (nếu đã đính kèm file đề) hoặc <strong>📋 Dán JSON (0đ)</strong> để lưu nguyên văn đề bài KaTeX + đáp án ngắn gọn.
            </div>
          `}
        </div>`;

      // Bind events
      hostEl.querySelector('#btn-ep-run-ai')?.addEventListener('click', async () => {
        applyJobRunningUi(curTargets.length);
        try {
          await runAiExtractForExam(exam);
        } catch (err) {
          applyJobErrorUi(err?.message || 'Không thể chạy AI tách đề.');
        }
      });

      hostEl.querySelector('#btn-ep-open-mj')?.addEventListener('click', () => {
        openManualJsonModal(exam, () => paint());
      });

      hostEl.querySelector('#btn-ep-add-manual')?.addEventListener('click', () => {
        openEditQuestionModal(exam.id, -1, () => paint());
      });

      hostEl.querySelectorAll('[data-ep-filter]').forEach((btn) => {
        btn.addEventListener('click', () => {
          filterMode = btn.dataset.epFilter || 'all';
          paint();
        });
      });

      hostEl.querySelector('#btn-ep-toggle-all-ans')?.addEventListener('click', () => {
        revealAll = !revealAll;
        paint();
      });

      hostEl.querySelectorAll('[data-ep-toggle-ans]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = btn.dataset.epToggleAns;
          const box = hostEl.querySelector(`[data-ep-ans-box="${idx}"]`);
          if (!box) return;
          const willShow = box.classList.contains('hidden');
          box.classList.toggle('hidden', !willShow);
          btn.textContent = willShow ? '🙈 Ẩn đáp án' : '👁 Xem đáp án';
        });
      });

      hostEl.querySelectorAll('[data-ep-fc-q]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.epFcQ);
          const q = curList[idx];
          if (!q) return;
          const opener = root.openFlashcardEditorFromMistake || root.StudyOSFlashcardsUI?.openFlashcardEditorFromMistake;
          if (typeof opener !== 'function') {
            root.showToast?.('Module Flashcard chưa sẵn sàng, hãy tải lại trang.', { type: 'warn' });
            return;
          }
          const qKey = String(q.uid || `q_${idx}`).trim();
          const sourceRef = `exam:${exam.id}:${qKey}`;
          const qLabel = String(q.label || `Câu ${idx + 1}`).trim();
          const header = `**[${String(exam.name || 'Đề thi').trim()} · ${qLabel}]**`;
          const optsBlock = Array.isArray(q.options) && q.options.length
            ? '\n' + q.options.map(o => String(o || '').trim()).filter(Boolean).join('\n')
            : '';
          const front = `${header}\n${String(q.stemLatex || '').trim()}${optsBlock}`.trim();

          const backParts = [];
          if (q.answerShort) backParts.push(`**Đáp án đúng:** ${String(q.answerShort).trim()}`);
          if (q.userNote) backParts.push(`**Nguyên nhân / Ghi chú lỗi sai:** ${String(q.userNote).trim()}`);
          if (!backParts.length && Array.isArray(exam.reasons) && exam.reasons.length) {
            backParts.push(`**Nguyên nhân mất điểm:** ${exam.reasons.join(', ')}`);
          }
          const back = backParts.join('\n\n') || 'Ghi lại cách tránh bẫy và lời giải đúng.';
          const hint = q.userNote
            ? String(q.userNote).trim().slice(0, 120)
            : (Array.isArray(exam.reasons) && exam.reasons[0] ? String(exam.reasons[0]) : '');
          const tags = ['loi-sai', exam.subject || 'toan'];
          if (q.isFlagged) tags.push('luu-y');

          opener({
            deckType: 'mistake',
            subjectKey: exam.masteryRef?.subjectId || exam.subject || 'toan',
            nodeId: exam.masteryRef?.nodeId || '',
            front,
            back,
            hint,
            tags,
            sourceType: 'exam_extract',
            sourceRef,
            onSaved: () => paint()
          });
        });
      });

      hostEl.querySelectorAll('[data-ep-edit-q]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.epEditQ);
          openEditQuestionModal(exam.id, idx, () => paint());
        });
      });

      hostEl.querySelectorAll('[data-ep-add-ans]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.epAddAns);
          openEditQuestionModal(exam.id, idx, () => paint(), { focusAnswer: true });
        });
      });

      hostEl.querySelectorAll('[data-ep-del-q]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.epDelQ);
          const latest = getExtract(exam.id);
          if (!latest || !Array.isArray(latest.questions)) return;
          const next = latest.questions.filter((_, i) => i !== idx);
          if (next.length === 0) {
            deleteExtract(exam.id);
          } else {
            upsertExtract(exam.id, {
              sourceKind: 'manual_edit',
              model: latest.model || '',
              questions: next
            });
          }
          paint();
        });
      });

      // If an AI extraction job is currently running for this exam, display progress immediately
      const job = getAiExtractJob(exam.id);
      if (job) {
        applyJobRunningUi(job.targetCount);
      }

      // Lazy render KaTeX strictly after escapeHtml DOM injection
      if (curList.length) {
        const listEl = hostEl.querySelector('#ep-q-list');
        if (listEl) renderMathInScope(listEl);
      }

      // Async show resolved paper source (exam file vs parent bundle page range)
      const noteEl = hostEl.querySelector('#ep-source-note');
      if (noteEl) {
        resolveExamPaperSource(exam).then((src) => {
          if (!hostEl.isConnected || !noteEl.isConnected) return;
          if (src.kind === 'bundle' && src.bundleNode && src.pageRange) {
            noteEl.textContent = `📎 Lấy từ ${src.bundleNode.name || 'Bộ đề cha'} (tr. ${src.pageRange.startPage}–${src.pageRange.endPage})`;
            noteEl.className = 'ep-source-note is-bundle';
          } else if (src.kind === 'exam' && src.record) {
            const label = src.record.kind === 'pdf'
              ? (src.record.fileName || 'File PDF riêng')
              : `${src.record.pageCount || src.record.images?.length || 1} ảnh đề riêng`;
            noteEl.textContent = `📎 Tài liệu đề riêng: ${label}`;
            noteEl.className = 'ep-source-note is-exam';
          } else {
            noteEl.className = 'ep-source-note hidden';
            noteEl.textContent = '';
          }
        }).catch(() => {});
      }
    };

    hostEl._epExtractCtx = {
      examId: String(exam.id),
      paint,
      applyJobRunningUi,
      applyJobErrorUi
    };

    if (!hostEl._epStatusBound) {
      hostEl._epStatusBound = true;
      const onExtractStatus = (e) => {
        if (!hostEl.isConnected) {
          window.removeEventListener('studyos:extract-status', onExtractStatus);
          hostEl._epStatusBound = false;
          return;
        }
        const ctx = hostEl._epExtractCtx;
        if (!ctx || !e.detail || String(e.detail.examId) !== ctx.examId) return;
        const st = e.detail.status;
        if (st === 'running') {
          ctx.applyJobRunningUi(e.detail.targetCount);
        } else if (st === 'done') {
          ctx.paint();
        } else if (st === 'error') {
          ctx.applyJobErrorUi(e.detail.message);
        }
      };
      window.addEventListener('studyos:extract-status', onExtractStatus);
      const onFcChanged = () => {
        if (!hostEl.isConnected) {
          window.removeEventListener('studyos:flashcards-changed', onFcChanged);
          return;
        }
        const ctx = hostEl._epExtractCtx;
        if (!ctx || typeof ctx.paint !== 'function') return;
        const fcStore = root.StudyOSFlashcards;
        hostEl.querySelectorAll('[data-ep-fc-q]').forEach((btn) => {
          const idx = Number(btn.dataset.epFcQ);
          const latest = getExtract(ctx.examId);
          const q = latest?.questions?.[idx];
          if (!q) return;
          const qKey = String(q.uid || `q_${idx}`).trim();
          const exists = Boolean(fcStore?.findBySourceRef?.(`exam:${ctx.examId}:${qKey}`));
          btn.classList.toggle('is-linked', exists);
          btn.textContent = exists ? '🃏 Đã tạo thẻ' : '🃏 Tạo Flashcard Lỗi sai';
          btn.title = exists ? 'Đã tạo thẻ Flashcard — nhấn để mở chỉnh sửa' : 'Tạo thẻ Flashcard Lỗi sai từ câu này';
        });
      };
      window.addEventListener('studyos:flashcards-changed', onFcChanged);
    }

    paint();
  }

  // ================= PHASE 4 (USM): BUNDLE PAPER MANAGER MODAL =================
  let bmCtx = null; // { subjectId, nodeId, pdfRecord, numPages, fileName, fileSize, ranges[], isLikelyScan, repeatedHeaderCount, scanning, progress, scanError, abortCtrl, dirty }

  function getBundleChildExamNodes(subjectId, nodeId) {
    const M = root.StudyOSMastery;
    if (!M || typeof M.findNode !== 'function') return [];
    const hit = M.findNode(nodeId, subjectId);
    if (!hit || !hit.node) return [];
    const list = [];
    const collect = (arr) => {
      if (!Array.isArray(arr)) return;
      arr.forEach((c) => {
        if (!c) return;
        if (c.nodeKind === 'exam') list.push(c);
        else if (Array.isArray(c.subtopics) && c.subtopics.length) collect(c.subtopics);
      });
    };
    collect(hit.node.subtopics);
    return list;
  }

  function closeBundlePaperManagerModal() {
    const modal = document.getElementById('modal-bundle-paper-manager');
    if (bmCtx?.abortCtrl) {
      try { bmCtx.abortCtrl.abort(); } catch { /* ignore */ }
      bmCtx.abortCtrl = null;
    }
    if (!modal) return;
    const cleanup = () => {
      bmCtx = null;
    };
    if (window.StudyOSModalStack?.hideModalSmooth) {
      window.StudyOSModalStack.hideModalSmooth(modal, cleanup);
    } else {
      modal.classList.add('hidden');
      cleanup();
    }
  }

  function ensureBundlePaperManagerModal() {
    let modal = document.getElementById('modal-bundle-paper-manager');
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'modal-bundle-paper-manager';
    modal.className = 'modal-backdrop hidden';
    modal.innerHTML = `
      <div class="modal-box modal-xl ep-bm-box">
        <div class="modal-header">
          <div class="ep-bm-head-title-wrap">
            <h2 id="ep-bm-title">📎 PDF Bộ đề / Chuyên đề</h2>
            <span class="ep-local-pill">Lưu cục bộ IndexedDB · Không tốn Cloud</span>
          </div>
          <button type="button" class="btn-icon" id="btn-ep-bm-close" aria-label="Đóng">✕</button>
        </div>
        <div class="modal-body ep-bm-body" id="ep-bm-body"></div>
        <div class="modal-footer ep-bm-footer">
          <button type="button" class="btn-ghost btn-sm" id="btn-ep-bm-cancel">Hủy</button>
          <button type="button" class="btn-primary btn-sm" id="btn-ep-bm-save">💾 Lưu ánh xạ trang</button>
        </div>
      </div>`;
    document.body.appendChild(modal);

    modal.addEventListener('click', (e) => {
      if (e.target === modal || e.target.closest('#btn-ep-bm-close') || e.target.closest('#btn-ep-bm-cancel')) {
        closeBundlePaperManagerModal();
      }
    });
    modal.querySelector('#btn-ep-bm-save')?.addEventListener('click', () => {
      saveBundlePaperManagerMapping();
    });

    if (typeof window.hardenVietnameseTextInputs === 'function') {
      window.hardenVietnameseTextInputs(modal);
    }
    return modal;
  }

  function saveBundlePaperManagerMapping() {
    if (!bmCtx) return;
    const M = root.StudyOSMastery;
    if (!M || typeof M.setNodePaperBundleMeta !== 'function') {
      root.showToast?.('Không tìm thấy module Chuyên đề (mastery-store.js).', { type: 'error' });
      return;
    }
    const { subjectId, nodeId, fileName, fileSize, numPages, ranges } = bmCtx;
    if (!bmCtx.pdfRecord && (!fileName || !ranges.length)) {
      M.clearNodePaperBundleMeta?.(subjectId, nodeId, { source: 'bundle-paper-modal' });
      closeBundlePaperManagerModal();
      root.showToast?.('Đã gỡ thông tin PDF Bộ đề.', { type: 'info' });
      return;
    }
    const childExams = getBundleChildExamNodes(subjectId, nodeId);
    const examNodeMap = new Map(childExams.map(n => [n.id, n]));
    const cleanRanges = ranges
      .map((r, idx) => {
        let startPage = Math.max(1, Math.round(Number(r.startPage) || 1));
        let endPage = Math.max(startPage, Math.round(Number(r.endPage) || startPage));
        if (numPages > 0) {
          startPage = Math.min(startPage, numPages);
          endPage = Math.min(Math.max(startPage, endPage), numPages);
        }
        const entry = {
          index: Math.max(1, Math.round(Number(r.index) || (idx + 1))),
          label: String(r.label || `Đề số ${String(idx + 1).padStart(2, '0')}`).trim().slice(0, 140),
          startPage,
          endPage
        };
        if (r.linkedExamNodeId && examNodeMap.has(r.linkedExamNodeId)) {
          const n = examNodeMap.get(r.linkedExamNodeId);
          entry.linkedExamNodeId = n.id;
          if (n.examId) entry.linkedExamId = n.examId;
        }
        return entry;
      })
      .sort((a, b) => a.startPage - b.startPage || a.index - b.index);

    const meta = {
      fileName: fileName || 'bo-de.pdf',
      fileSize: Number(fileSize) || 0,
      numPages: Number(numPages) || (cleanRanges.reduce((mx, r) => Math.max(mx, r.endPage), 0) || 1),
      updatedAt: Date.now(),
      ranges: cleanRanges
    };

    const res = M.setNodePaperBundleMeta(subjectId, nodeId, meta, { source: 'bundle-paper-modal' });
    if (res?.ok) {
      root.showToast?.(`💾 Đã lưu ánh xạ ${cleanRanges.length} đề trong PDF!`, { type: 'success' });
      closeBundlePaperManagerModal();
    } else {
      root.showToast?.('Không thể lưu ánh xạ PDF Bộ đề.', { type: 'error' });
    }
  }

  async function runScanInBundleManager(pdfBlob) {
    if (!bmCtx || !pdfBlob) return;
    if (bmCtx.abortCtrl) {
      try { bmCtx.abortCtrl.abort(); } catch { /* ignore */ }
    }
    const ctrl = new AbortController();
    bmCtx.abortCtrl = ctrl;
    bmCtx.scanning = true;
    bmCtx.scanError = '';
    bmCtx.progress = { done: 0, total: bmCtx.numPages || 0, percent: 0 };
    renderBundlePaperManagerBody();

    try {
      const scanRes = await scanBundlePdfBoundaries(pdfBlob, {
        signal: ctrl.signal,
        onProgress: (p) => {
          if (!bmCtx || bmCtx.abortCtrl !== ctrl) return;
          bmCtx.progress = p;
          const bar = document.getElementById('ep-bm-progress-fill');
          const txt = document.getElementById('ep-bm-progress-text');
          if (bar) bar.style.width = `${p.percent}%`;
          if (txt) txt.textContent = `Đang quét ${p.done}/${p.total} trang (${p.percent}%)...`;
        }
      });
      if (!bmCtx || bmCtx.abortCtrl !== ctrl) return;
      bmCtx.numPages = scanRes.numPages || bmCtx.numPages || 1;
      bmCtx.isLikelyScan = Boolean(scanRes.isLikelyScan);
      bmCtx.repeatedHeaderCount = scanRes.repeatedHeaderCount || 0;
      const childExams = getBundleChildExamNodes(bmCtx.subjectId, bmCtx.nodeId);
      if (scanRes.detectedRanges.length > 0) {
        bmCtx.ranges = autoMapRangesToExamNodes(scanRes.detectedRanges, childExams);
      } else if (!bmCtx.ranges.length && scanRes.numPages > 0) {
        bmCtx.ranges = [];
      }
      bmCtx.dirty = true;
    } catch (err) {
      if (!bmCtx || bmCtx.abortCtrl !== ctrl) return;
      bmCtx.scanError = ctrl.signal.aborted
        ? 'Đã hủy quét trang.'
        : (err?.message || 'Không thể quét ranh giới đề trong PDF.');
    } finally {
      if (bmCtx && bmCtx.abortCtrl === ctrl) {
        bmCtx.abortCtrl = null;
        bmCtx.scanning = false;
        renderBundlePaperManagerBody();
      }
    }
  }

  async function handleBundlePdfPicked(file) {
    if (!bmCtx || !file) return;
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
    if (!isPdf) {
      root.showToast?.('Vui lòng chọn file định dạng PDF.', { type: 'warn' });
      return;
    }
    if (file.size > MAX_PDF_BUNDLE_WARN_BYTES) {
      root.showToast?.(`File PDF rất lớn (${formatBytes(file.size)} > 120 MB). Vẫn lưu cục bộ vào IndexedDB nếu ổ đĩa còn đủ dung lượng.`, { type: 'warn', durationMs: 5000 });
    }
    const ok = await saveBundlePaperFile(bmCtx.nodeId, file);
    if (!ok) {
      root.showToast?.('Không thể lưu file PDF vào IndexedDB (kiểm tra dung lượng trống).', { type: 'error' });
      return;
    }
    const savedRec = await getBundlePaperFile(bmCtx.nodeId);
    bmCtx.pdfRecord = savedRec;
    bmCtx.fileName = file.name || 'bo-de.pdf';
    bmCtx.fileSize = file.size || 0;
    bmCtx.ranges = [];
    bmCtx.isLikelyScan = false;
    bmCtx.repeatedHeaderCount = 0;
    bmCtx.scanError = '';
    bmCtx.dirty = true;

    // Immediately save basic metadata so reloads remember the attached file
    root.StudyOSMastery?.setNodePaperBundleMeta?.(bmCtx.subjectId, bmCtx.nodeId, {
      fileName: bmCtx.fileName,
      fileSize: bmCtx.fileSize,
      numPages: bmCtx.numPages || 1,
      updatedAt: Date.now(),
      ranges: []
    }, { source: 'bundle-paper-modal' });

    await runScanInBundleManager(file);
  }

  function renderBundlePaperManagerBody() {
    const modal = document.getElementById('modal-bundle-paper-manager');
    if (!modal || !bmCtx) return;
    const bodyEl = modal.querySelector('#ep-bm-body');
    const saveBtn = modal.querySelector('#btn-ep-bm-save');
    if (!bodyEl) return;

    const M = root.StudyOSMastery;
    const hit = M?.findNode?.(bmCtx.nodeId, bmCtx.subjectId);
    const node = hit?.node;
    const depth = hit?.depth || 1;
    const maxDepth = M?.MAX_DEPTH || 4;
    const canAddChildren = depth < maxDepth;
    const childExams = getBundleChildExamNodes(bmCtx.subjectId, bmCtx.nodeId);

    const titleEl = modal.querySelector('#ep-bm-title');
    if (titleEl) {
      titleEl.textContent = `📎 PDF Bộ đề: ${node?.name || 'Tài liệu'}`;
    }
    if (saveBtn) {
      saveBtn.disabled = Boolean(bmCtx.scanning);
    }

    const hasPdf = Boolean(bmCtx.pdfRecord && bmCtx.pdfRecord.pdfBlob);
    const isLargeWarn = bmCtx.fileSize > MAX_PDF_BUNDLE_WARN_BYTES;
    const unmappedCount = bmCtx.ranges.filter(r => !r.linkedExamNodeId).length;
    const missingChildCount = Math.max(0, bmCtx.ranges.length - childExams.length);
    const suggestCreateCount = Math.max(missingChildCount, unmappedCount > 0 && childExams.length < bmCtx.ranges.length ? unmappedCount : 0);

    let fileSectionHtml = '';
    if (!hasPdf) {
      fileSectionHtml = `
        <div class="ep-dropzone ep-bm-dropzone" id="ep-bm-dropzone">
          <div class="ep-drop-text">
            <strong>Kéo thả file PDF lớn chứa nhiều đề vào đây</strong><br/>
            <span class="ep-bm-sub-hint">Hỗ trợ PDF 50–100+ MB lưu cục bộ trên máy. Tự động quét nhận diện số thứ tự & khoảng trang từng đề bằng PDF.js.</span>
          </div>
          <div class="ep-drop-btns">
            <button type="button" class="btn-primary btn-sm" id="btn-ep-bm-pick">📄 Chọn file PDF Bộ đề</button>
          </div>
        </div>`;
    } else {
      fileSectionHtml = `
        <div class="ep-pdf-card ep-bm-file-card">
          <div class="ep-pdf-icon">📚</div>
          <div class="ep-pdf-info">
            <div class="ep-pdf-name" title="${escHtml(bmCtx.fileName)}">${escHtml(bmCtx.fileName)}</div>
            <div class="ep-pdf-meta">PDF · ${formatBytes(bmCtx.fileSize)}${bmCtx.numPages ? ` · ${bmCtx.numPages} trang` : ''} · ${bmCtx.ranges.length} đề đã tách</div>
          </div>
          <div class="ep-pdf-actions">
            <button type="button" class="btn-ghost btn-sm" id="btn-ep-bm-view-all">👁 Xem toàn bộ</button>
            <button type="button" class="btn-ghost btn-sm" id="btn-ep-bm-rescan" ${bmCtx.scanning ? 'disabled' : ''}>🔍 Quét lại</button>
            <button type="button" class="btn-ghost btn-sm" id="btn-ep-bm-pick" ${bmCtx.scanning ? 'disabled' : ''}>Đổi PDF</button>
            <button type="button" class="btn-ghost btn-sm ep-danger-btn" id="btn-ep-bm-remove" ${bmCtx.scanning ? 'disabled' : ''}>× Gỡ PDF</button>
          </div>
        </div>`;
    }

    const warnSizeHtml = isLargeWarn
      ? `<div class="ep-bm-banner is-warn">⚠ File PDF lớn hơn 120 MB (${formatBytes(bmCtx.fileSize)}). Trình duyệt vẫn lưu cục bộ nhưng có thể tốn RAM hơn khi quét/xem.</div>`
      : '';

    const scanProgressHtml = bmCtx.scanning ? `
      <div class="ep-bm-progress-wrap">
        <div class="ep-bm-progress-row">
          <span id="ep-bm-progress-text">Đang quét ${bmCtx.progress?.done || 0}/${bmCtx.progress?.total || bmCtx.numPages || '?'} trang (${bmCtx.progress?.percent || 0}%)...</span>
          <button type="button" class="btn-ghost btn-xs" id="btn-ep-bm-abort">Hủy quét</button>
        </div>
        <div class="ep-bm-progress-track">
          <div class="ep-bm-progress-fill" id="ep-bm-progress-fill" style="width:${bmCtx.progress?.percent || 0}%"></div>
        </div>
      </div>` : '';

    const scanErrorHtml = bmCtx.scanError
      ? `<div class="ep-bm-banner is-error">⚠ ${escHtml(bmCtx.scanError)}</div>`
      : '';

    const scanResultHtml = (hasPdf && !bmCtx.scanning && bmCtx.isLikelyScan)
      ? `<div class="ep-bm-banner is-warn"><span>🖼 <strong>Phát hiện PDF Scan (ít lớp văn bản):</strong> Không tự nhận diện được tiêu đề đề. Hãy dùng công cụ <strong>Chia đều số trang mỗi đề</strong> bên dưới hoặc nhập tay <em>Từ trang – Đến trang</em>.</span></div>`
      : (hasPdf && !bmCtx.scanning && bmCtx.ranges.length > 0)
        ? `<div class="ep-bm-banner is-ok"><span>✨ Đã nhận diện <strong>${bmCtx.ranges.length} đề</strong>${bmCtx.repeatedHeaderCount > 0 ? ` (đã lọc bỏ ${bmCtx.repeatedHeaderCount} dòng header/footer lặp)` : ''}. Bạn có thể sửa tay khoảng trang hoặc gắn lại vào đúng đề con.</span></div>`
        : '';

    const evenSplitToolHtml = hasPdf ? `
      <div class="ep-bm-toolbar">
        <div class="ep-bm-even-tool">
          <label for="ep-bm-pages-per-exam">Chia đều:</label>
          <input type="number" id="ep-bm-pages-per-exam" class="ep-bm-num-input" min="1" max="${Math.max(1, bmCtx.numPages || 200)}" value="4" />
          <span>trang / đề</span>
          <button type="button" class="btn-ghost btn-xs" id="btn-ep-bm-even-split">Áp dụng</button>
        </div>
        <button type="button" class="btn-ghost btn-xs" id="btn-ep-bm-add-row">+ Thêm dòng đề</button>
      </div>` : '';

    const suggestCreateHtml = (hasPdf && !bmCtx.scanning && canAddChildren && suggestCreateCount > 0) ? `
      <div class="ep-bm-banner is-info">
        <span>💡 PDF có nhiều đề hơn số đề con hiện tại (<strong>${childExams.length}</strong> đề con / <strong>${bmCtx.ranges.length}</strong> đề trong PDF).</span>
        <button type="button" class="btn-primary btn-xs" id="btn-ep-bm-create-missing">+ Tạo thêm ${suggestCreateCount} đề con còn thiếu</button>
      </div>` : '';

    const tableRowsHtml = bmCtx.ranges.map((r, idx) => {
      const optionsHtml = [
        `<option value="">— Chưa gắn đề —</option>`,
        ...childExams.map(n => `<option value="${escHtml(n.id)}" ${r.linkedExamNodeId === n.id ? 'selected' : ''}>${escHtml(n.name)}</option>`)
      ].join('');
      return `
        <tr data-bm-row="${idx}">
          <td><input type="text" class="ep-bm-input ep-bm-label-input" data-bm-field="label" data-bm-idx="${idx}" value="${escHtml(r.label)}" placeholder="Đề số ${String(idx + 1).padStart(2, '0')}" /></td>
          <td class="ep-bm-td-num"><input type="number" class="ep-bm-input ep-bm-num-input" data-bm-field="startPage" data-bm-idx="${idx}" min="1" max="${Math.max(1, bmCtx.numPages || 999)}" value="${r.startPage}" /></td>
          <td class="ep-bm-td-num"><input type="number" class="ep-bm-input ep-bm-num-input" data-bm-field="endPage" data-bm-idx="${idx}" min="1" max="${Math.max(1, bmCtx.numPages || 999)}" value="${r.endPage}" /></td>
          <td><select class="ep-bm-input ep-bm-select" data-bm-field="linkedExamNodeId" data-bm-idx="${idx}">${optionsHtml}</select></td>
          <td class="ep-bm-td-act">
            <button type="button" class="btn-ghost btn-xs" data-bm-preview="${idx}" title="Xem thử khoảng trang này">👁</button>
            <button type="button" class="btn-ghost btn-xs ep-danger-btn" data-bm-del="${idx}" title="Xóa dòng">🗑</button>
          </td>
        </tr>`;
    }).join('');

    const tableHtml = hasPdf ? `
      <div class="ep-bm-table-wrap">
        <table class="ep-bm-table">
          <thead>
            <tr>
              <th>Nhãn đề</th>
              <th>Từ trang</th>
              <th>Đến trang</th>
              <th>Gắn vào đề con</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            ${tableRowsHtml || `<tr><td colspan="5" class="ep-bm-empty-td">Chưa có khoảng trang nào. Hãy bấm <strong>Quét lại</strong>, <strong>Chia đều trang / đề</strong> hoặc <strong>+ Thêm dòng đề</strong>.</td></tr>`}
          </tbody>
        </table>
      </div>` : '';

    bodyEl.innerHTML = `
      ${fileSectionHtml}
      ${warnSizeHtml}
      ${scanProgressHtml}
      ${scanErrorHtml}
      ${scanResultHtml}
      ${evenSplitToolHtml}
      ${suggestCreateHtml}
      ${tableHtml}
      <input type="file" id="ep-bm-file-input" class="hidden" accept="application/pdf,.pdf" />
    `;

    // Bind events inside body
    const fileInp = bodyEl.querySelector('#ep-bm-file-input');
    bodyEl.querySelector('#btn-ep-bm-pick')?.addEventListener('click', () => fileInp?.click());
    fileInp?.addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      if (f) handleBundlePdfPicked(f);
      e.target.value = '';
    });

    const dz = bodyEl.querySelector('#ep-bm-dropzone');
    if (dz) {
      dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('is-dragover'); });
      dz.addEventListener('dragleave', () => dz.classList.remove('is-dragover'));
      dz.addEventListener('drop', (e) => {
        e.preventDefault();
        dz.classList.remove('is-dragover');
        const f = e.dataTransfer?.files?.[0];
        if (f) handleBundlePdfPicked(f);
      });
    }

    bodyEl.querySelector('#btn-ep-bm-abort')?.addEventListener('click', () => {
      bmCtx?.abortCtrl?.abort();
    });

    bodyEl.querySelector('#btn-ep-bm-rescan')?.addEventListener('click', () => {
      if (bmCtx?.pdfRecord?.pdfBlob) runScanInBundleManager(bmCtx.pdfRecord.pdfBlob);
    });

    bodyEl.querySelector('#btn-ep-bm-view-all')?.addEventListener('click', () => {
      if (bmCtx?.pdfRecord) {
        openPaperViewerModal(bmCtx.pdfRecord, bmCtx.fileName || node?.name || 'PDF Bộ đề', {
          fullTitle: bmCtx.fileName || node?.name || 'PDF Bộ đề'
        });
      }
    });

    bodyEl.querySelector('#btn-ep-bm-remove')?.addEventListener('click', async () => {
      const ok = typeof root.askConfirm === 'function'
        ? await root.askConfirm({
            title: 'Gỡ file PDF Bộ đề?',
            message: `Gỡ "${bmCtx.fileName}" khỏi "${node?.name || 'Bộ đề'}"? Dữ liệu điểm và câu đã tách không bị mất.`,
            confirmText: 'Gỡ PDF',
            danger: true
          })
        : true;
      if (!ok || !bmCtx) return;
      await deleteBundlePaperFile(bmCtx.nodeId);
      M?.clearNodePaperBundleMeta?.(bmCtx.subjectId, bmCtx.nodeId, { source: 'bundle-paper-modal' });
      bmCtx.pdfRecord = null;
      bmCtx.fileName = '';
      bmCtx.fileSize = 0;
      bmCtx.numPages = 0;
      bmCtx.ranges = [];
      bmCtx.isLikelyScan = false;
      bmCtx.repeatedHeaderCount = 0;
      bmCtx.scanError = '';
      renderBundlePaperManagerBody();
      root.showToast?.('Đã gỡ file PDF khỏi Bộ đề.', { type: 'info' });
    });

    bodyEl.querySelector('#btn-ep-bm-even-split')?.addEventListener('click', () => {
      if (!bmCtx) return;
      const val = Math.max(1, Math.round(Number(bodyEl.querySelector('#ep-bm-pages-per-exam')?.value) || 4));
      const total = Math.max(1, bmCtx.numPages || 4);
      const splitRanges = buildEvenRanges(total, val, 'Đề số');
      bmCtx.ranges = autoMapRangesToExamNodes(splitRanges, childExams);
      bmCtx.dirty = true;
      renderBundlePaperManagerBody();
    });

    bodyEl.querySelector('#btn-ep-bm-add-row')?.addEventListener('click', () => {
      if (!bmCtx) return;
      const last = bmCtx.ranges[bmCtx.ranges.length - 1];
      const nextStart = last ? Math.min(Math.max(1, bmCtx.numPages || 999), last.endPage + 1) : 1;
      const nextIdx = bmCtx.ranges.length + 1;
      bmCtx.ranges.push({
        index: nextIdx,
        label: `Đề số ${String(nextIdx).padStart(2, '0')}`,
        startPage: nextStart,
        endPage: Math.min(Math.max(nextStart, bmCtx.numPages || nextStart), nextStart + 3)
      });
      bmCtx.dirty = true;
      renderBundlePaperManagerBody();
    });

    bodyEl.querySelector('#btn-ep-bm-create-missing')?.addEventListener('click', () => {
      if (!bmCtx || !M) return;
      const existing = getBundleChildExamNodes(bmCtx.subjectId, bmCtx.nodeId);
      const needCount = Math.max(0, bmCtx.ranges.length - existing.length, bmCtx.ranges.filter(r => !r.linkedExamNodeId).length);
      if (needCount <= 0) return;

      const missingRanges = bmCtx.ranges.filter(r => !r.linkedExamNodeId).slice(0, needCount);
      if (typeof M.generateBatchExams === 'function' && existing.length === 0) {
        const res = M.generateBatchExams(bmCtx.subjectId, bmCtx.nodeId, {
          count: missingRanges.length,
          startNum: 1,
          prefix: 'Đề số ',
          padZero: true
        }, { source: 'bundle-paper-modal' });
        if (!res?.ok) {
          root.showToast?.('Không thể tạo thêm đề con (kiểm tra giới hạn độ sâu cây).', { type: 'warn' });
          return;
        }
      } else if (typeof M.addNode === 'function') {
        for (let i = 0; i < missingRanges.length; i++) {
          const r = missingRanges[i];
          M.addNode(bmCtx.subjectId, bmCtx.nodeId, {
            name: r.label || `Đề số ${String(r.index || (existing.length + i + 1)).padStart(2, '0')}`,
            nodeKind: 'exam'
          }, { source: 'bundle-paper-modal' });
        }
      }
      const updatedExams = getBundleChildExamNodes(bmCtx.subjectId, bmCtx.nodeId);
      bmCtx.ranges = autoMapRangesToExamNodes(bmCtx.ranges, updatedExams);
      bmCtx.dirty = true;
      renderBundlePaperManagerBody();
      root.showToast?.(`✓ Đã tạo thêm ${missingRanges.length} đề con & tự ghép khoảng trang!`, { type: 'success' });
    });

    bodyEl.querySelectorAll('[data-bm-field]').forEach((el) => {
      const evtName = el.tagName === 'SELECT' ? 'change' : 'input';
      el.addEventListener(evtName, () => {
        if (!bmCtx) return;
        const idx = Number(el.dataset.bmIdx);
        const field = el.dataset.bmField;
        const row = bmCtx.ranges[idx];
        if (!row) return;
        if (field === 'label') {
          row.label = el.value;
        } else if (field === 'startPage' || field === 'endPage') {
          const v = Math.max(1, Math.round(Number(el.value) || 1));
          row[field] = v;
        } else if (field === 'linkedExamNodeId') {
          const nid = el.value || '';
          row.linkedExamNodeId = nid || undefined;
          const matchedNode = childExams.find(n => n.id === nid);
          row.linkedExamId = matchedNode?.examId || undefined;
        }
        bmCtx.dirty = true;
      });
    });

    bodyEl.querySelectorAll('[data-bm-preview]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!bmCtx?.pdfRecord) return;
        const idx = Number(btn.dataset.bmPreview);
        const r = bmCtx.ranges[idx];
        if (!r) return;
        const s = Math.max(1, Math.round(Number(r.startPage) || 1));
        const e = Math.max(s, Math.round(Number(r.endPage) || s));
        openPaperViewerModal(bmCtx.pdfRecord, r.label || `Đề ${idx + 1}`, {
          fullTitle: `${r.label || `Đề ${idx + 1}`} (tr. ${s}–${e})`,
          sourceLabel: bmCtx.fileName || '',
          pageRange: { startPage: s, endPage: e }
        });
      });
    });

    bodyEl.querySelectorAll('[data-bm-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!bmCtx) return;
        const idx = Number(btn.dataset.bmDel);
        bmCtx.ranges.splice(idx, 1);
        bmCtx.dirty = true;
        renderBundlePaperManagerBody();
      });
    });

    if (typeof window.hardenVietnameseTextInputs === 'function') {
      window.hardenVietnameseTextInputs(bodyEl);
    }
  }

  async function openBundlePaperManagerModal(subjectId, nodeId) {
    if (!isBrowser || !nodeId) return;
    const M = root.StudyOSMastery;
    const hit = M?.findNode?.(nodeId, subjectId);
    if (!hit || !hit.node) {
      root.showToast?.('Không tìm thấy Bộ đề / Chuyên đề.', { type: 'warn' });
      return;
    }
    const existingMeta = hit.node.paperBundleMeta || null;
    const pdfRecord = await getBundlePaperFile(nodeId);
    const childExams = getBundleChildExamNodes(hit.subject.id, hit.node.id);
    const initialRanges = existingMeta?.ranges
      ? autoMapRangesToExamNodes(clonePlain(existingMeta.ranges) || [], childExams)
      : [];

    bmCtx = {
      subjectId: hit.subject.id,
      nodeId: hit.node.id,
      pdfRecord,
      fileName: existingMeta?.fileName || pdfRecord?.fileName || '',
      fileSize: existingMeta?.fileSize || pdfRecord?.totalBytes || 0,
      numPages: existingMeta?.numPages || pdfRecord?.pageCount || 0,
      ranges: initialRanges,
      isLikelyScan: false,
      repeatedHeaderCount: 0,
      scanning: false,
      progress: { done: 0, total: 0, percent: 0 },
      scanError: '',
      abortCtrl: null,
      dirty: false
    };

    const modal = ensureBundlePaperManagerModal();
    renderBundlePaperManagerBody();
    modal.classList.remove('hidden');
    if (window.StudyOSModalStack?.bringToFront) {
      window.StudyOSModalStack.bringToFront(modal);
    }
  }

  // ================= EXPORT API =================
  const api = {
    IDB_NAME,
    IDB_VERSION,
    IDB_STORE,
    EXTRACTS_STORAGE_KEY,
    MAX_CHUNK_BYTES,
    MAX_PDF_BUNDLE_WARN_BYTES,
    BUNDLE_KEY_PREFIX,
    // IndexedDB (exam & bundle)
    savePaperFile,
    getPaperFile,
    hasPaperFile,
    deletePaperFile,
    listPaperMetaSummary,
    getBundleKey,
    saveBundlePaperFile,
    getBundlePaperFile,
    hasBundlePaperFile,
    deleteBundlePaperFile,
    // Extracts store
    ensureExtractsState,
    getExtract,
    getExtractSummary,
    upsertExtract,
    deleteExtract,
    getExtractsSyncSnapshot,
    mergeRemoteExtracts,
    exportExtractsData,
    importExtractsData,
    packExtractsIntoChunks,
    unpackExtractsChunks,
    // Flagged & Target Questions
    normalizeScoringFlags,
    extractFlaggedItems,
    extractTargetQuestions,
    syncManualAnswersFromExam,
    getMissingExtractTargets,
    // AI Job Tracking
    isAiExtracting,
    getAiExtractJob,
    // LaTeX Repair & Auto-wrap
    repairLatexText,
    autoWrapBareLatex,
    // Phase 4 (USM): Bundle PDF scanner & range mapping
    extractExamNumberFromLabel,
    buildEvenRanges,
    buildBundleRangeMap,
    autoMapRangesToExamNodes,
    scanBundlePdfBoundaries,
    resolveExamPaperSource,
    openBundlePaperManagerModal,
    closeBundlePaperManagerModal,
    // Phase 5: Lazy CDN, Prompt, Parser & AI Runner
    ensureKatexLoaded,
    ensurePdfJsLoaded,
    renderMathInScope,
    buildExtractQuestionsPrompt,
    normalizeExtractedQuestionsResponse,
    renderPdfPagesToAttachments,
    prepareAttachmentsForGemini,
    runAiExtractForExam,
    openManualJsonModal,
    openEditQuestionModal,
    renderExamDetailExtractsSection,
    // Modal Draft & Viewer UI
    loadDraftPaperForExam,
    getDraftPaperMeta,
    commitDraftPaper,
    resetDraftPaper,
    renderPaperAttachmentSection,
    openPaperViewerModal,
    closePaperViewerModal
  };

  if (isBrowser) {
    root.StudyOSExamPapers = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
