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

  // ================= EXTRACTS STORE (localStorage + Firestore sync) =================
  let extractsCache = null;

  function defaultExtractsState() {
    return {
      itemsByExamId: {},
      tombstones: {},
      updatedAt: 0
    };
  }

  function normalizeQuestionItem(q) {
    if (!q || typeof q !== 'object') return null;
    const part = ['p1', 'p2', 'p3', 'hsg'].includes(q.part) ? q.part : 'p1';
    const num = Number(q.num) || 1;
    const uid = String(q.uid || `${part}_${num}`);
    return {
      uid,
      part,
      num,
      label: String(q.label || `Câu ${num}`),
      isWrong: Boolean(q.isWrong),
      isFlagged: Boolean(q.isFlagged),
      userNote: String(q.userNote || ''),
      stemLatex: String(q.stemLatex || ''),
      options: Array.isArray(q.options) ? q.options.map(o => String(o || '')) : [],
      answerShort: String(q.answerShort || '')
    };
  }

  function normalizeExtractRecord(examId, rec) {
    if (!rec || typeof rec !== 'object') return null;
    const id = String(examId || rec.examId || '').trim();
    if (!id) return null;
    const questions = Array.isArray(rec.questions)
      ? rec.questions.map(normalizeQuestionItem).filter(Boolean)
      : [];
    return {
      examId: id,
      updatedAt: Number(rec.updatedAt) || Date.now(),
      sourceKind: ['gemini', 'manual_json', 'manual_edit'].includes(rec.sourceKind) ? rec.sourceKind : 'manual_edit',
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

    // 1. Collect wrong items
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
        map.set(uid, {
          uid,
          part: 'hsg',
          num,
          label: String(q.label || `Câu ${num}`),
          isWrong,
          isFlagged,
          userNote: dedupNote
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
          map.set(uid, {
            uid,
            part: pk,
            num: n,
            label: `${partLabels[pk]} · Câu ${n}`,
            isWrong: Boolean(w),
            isFlagged: Boolean(f),
            userNote: [...new Set(notes)].join(' · ')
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
          map.set(uid, {
            uid,
            part: 'p2',
            num: n,
            label: `${partLabels.p2} · Câu ${n}`,
            isWrong,
            isFlagged,
            userNote: [...new Set(notes)].join(' · ')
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

  // ================= PAPER VIEWER MODAL (PDF / IMAGE GALLERY) =================
  let viewerBlobUrls = [];

  function revokeViewerUrls() {
    viewerBlobUrls.forEach((u) => {
      try { URL.revokeObjectURL(u); } catch { /* ignore */ }
    });
    viewerBlobUrls = [];
  }

  function closePaperViewerModal() {
    const modal = document.getElementById('modal-exam-paper-viewer');
    if (!modal) return;
    const cleanup = () => {
      revokeViewerUrls();
      const body = modal.querySelector('#ep-viewer-body');
      if (body) body.innerHTML = '';
    };
    if (window.StudyOSModalStack && typeof window.StudyOSModalStack.close === 'function') {
      window.StudyOSModalStack.close(modal);
    }
    modal.classList.add('hidden');
    cleanup();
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
          <h2 id="ep-viewer-title">📄 Xem đề thi gốc</h2>
          <div class="ep-viewer-head-actions">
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

  async function openPaperViewerModal(examIdOrRecord, examName = 'Đề thi gốc', startIndex = 0) {
    if (!isBrowser) return;
    const rec = typeof examIdOrRecord === 'string'
      ? await getPaperFile(examIdOrRecord)
      : examIdOrRecord;
    if (!rec || (!rec.pdfBlob && (!Array.isArray(rec.images) || !rec.images.length))) {
      if (typeof root.showToast === 'function') {
        root.showToast('Không tìm thấy file đề gốc trên máy này (file chỉ lưu cục bộ ở máy đã đính kèm).', { type: 'warn' });
      }
      return;
    }

    const modal = ensurePaperViewerModal();
    revokeViewerUrls();

    const titleEl = modal.querySelector('#ep-viewer-title');
    const dlEl = modal.querySelector('#ep-viewer-download');
    const bodyEl = modal.querySelector('#ep-viewer-body');

    titleEl.textContent = `📄 ${examName || rec.fileName || 'Đề thi gốc'}`;

    if (rec.kind === 'pdf' && rec.pdfBlob instanceof Blob) {
      const pdfUrl = URL.createObjectURL(rec.pdfBlob);
      viewerBlobUrls.push(pdfUrl);
      dlEl.href = pdfUrl;
      dlEl.download = rec.fileName || 'de-thi.pdf';
      dlEl.classList.remove('hidden');
      bodyEl.innerHTML = `
        <div class="ep-pdf-viewer-wrap">
          <iframe src="${pdfUrl}" title="${escHtml(rec.fileName || 'Đề thi PDF')}" class="ep-pdf-iframe"></iframe>
        </div>`;
    } else {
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

    if (window.StudyOSModalStack && typeof window.StudyOSModalStack.open === 'function') {
      window.StudyOSModalStack.open(modal);
    } else {
      modal.classList.remove('hidden');
    }
  }

  // ================= EXPORT API =================
  const api = {
    IDB_NAME,
    IDB_VERSION,
    IDB_STORE,
    EXTRACTS_STORAGE_KEY,
    MAX_CHUNK_BYTES,
    // IndexedDB
    savePaperFile,
    getPaperFile,
    hasPaperFile,
    deletePaperFile,
    listPaperMetaSummary,
    // Extracts store
    ensureExtractsState,
    getExtract,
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
