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
    if (!/\$|\\\(|\\\[/.test(text)) return false;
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
      '1. Giữ nguyên văn đề bài tiếng Việt. Mọi công thức toán/lý/hóa phải viết bằng LaTeX chuẩn KaTeX bọc trong $...$ (inline) hoặc $$...$$ (display).',
      '2. Với Phần I trắc nghiệm (uid bắt đầu bằng p1_): mảng "options" gồm ["A. ...", "B. ...", "C. ...", "D. ..."], "answerShort" chỉ ghi chữ cái đáp án đúng (VD: "B").',
      '3. Với Phần II đúng/sai (uid bắt đầu bằng p2_): mảng "options" gồm ["a) ...", "b) ...", "c) ...", "d) ..."], "answerShort" ghi ngắn gọn dạng "a) Đúng, b) Sai, c) Đúng, d) Đúng".',
      '4. Với Phần III trả lời ngắn (p3_) hoặc Tự luận HSG (hsg_): "options" là mảng rỗng [], "answerShort" chỉ ghi đáp số / kết quả ngắn gọn (tối đa 1–2 dòng).',
      '5. TUYỆT ĐỐI KHÔNG viết lời giải dài, không giải thích dài dòng — chỉ trả về nguyên văn đề bài + phương án + đáp án đúng ngắn gọn để tiết kiệm token.',
      '6. Trả về DUY NHẤT 1 JSON hợp lệ (không thêm markdown hay chữ thừa) theo đúng cấu trúc:',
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

  function normalizeExtractedQuestionsResponse(parsedJson, targetQuestions) {
    const targets = Array.isArray(targetQuestions) ? targetQuestions : [];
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

      const part = matched ? matched.part : String(raw.part || (uid.split('_')[0] || 'p1'));
      const num = matched ? matched.num : (Number(raw.num) || (idx + 1));
      const label = matched ? matched.label : clampStr(raw.label || `Câu ${num}`, 80);
      const isWrong = matched ? Boolean(matched.isWrong) : Boolean(raw.isWrong);
      const isFlagged = matched ? Boolean(matched.isFlagged) : Boolean(raw.isFlagged);
      const userNote = matched ? clampStr(matched.userNote || '', 400) : clampStr(raw.userNote || '', 400);

      const stemLatex = clampStr(raw.stemLatex || raw.stem || raw.question || '', 4000);
      const options = Array.isArray(raw.options)
        ? raw.options.map((o) => clampStr(o, 600)).filter(Boolean).slice(0, 8)
        : [];
      const answerShort = clampStr(raw.answerShort || raw.answer || '', 600);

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
        answerShort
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

  async function renderPdfPagesToAttachments(pdfBlob, maxPages = 10) {
    const ok = await ensurePdfJsLoaded();
    if (!ok || !window.pdfjsLib) {
      throw new Error('File PDF lớn hơn 12 MB và không tải được PDF.js. Hãy dùng chế độ "📋 Copy Prompt → Dán JSON (0đ)" trên Gemini Web.');
    }
    const buf = await pdfBlob.arrayBuffer();
    const pdf = await window.pdfjsLib.getDocument({ data: buf }).promise;
    const total = Math.min(pdf.numPages || 0, maxPages);
    const attachments = [];
    for (let p = 1; p <= total; p += 1) {
      const page = await pdf.getPage(p);
      const viewport = page.getViewport({ scale: 1.5 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport }).promise;
      const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
      const commaIdx = dataUrl.indexOf(',');
      attachments.push({
        mimeType: 'image/jpeg',
        data: commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl
      });
      canvas.width = 0;
      canvas.height = 0;
    }
    return attachments;
  }

  async function prepareAttachmentsForGemini(examId) {
    const rec = await getPaperFile(examId);
    if (!rec) {
      throw new Error('Không tìm thấy file đề thi trên máy này. Hãy đính kèm file đề trong "✎ Sửa kết quả" hoặc dùng "📋 Copy Prompt → Dán JSON (0đ)".');
    }
    if (rec.kind === 'pdf' && rec.pdfBlob instanceof Blob) {
      if (rec.pdfBlob.size <= MAX_DIRECT_PDF_BYTES) {
        const b64 = await blobToBase64(rec.pdfBlob);
        return [{ mimeType: 'application/pdf', data: b64 }];
      }
      return await renderPdfPagesToAttachments(rec.pdfBlob, 10);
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

  async function runAiExtractForExam(exam, opts = {}) {
    if (!isBrowser || !exam || !exam.id) return null;
    const targets = extractTargetQuestions(exam);
    if (!targets.length) {
      root.showToast?.('Đề này chưa có câu sai hoặc câu đánh dấu ⭐ Lưu ý nào để tách.', { type: 'warn' });
      return null;
    }
    if (!window.StudyOSAuto || typeof window.StudyOSAuto.callGeminiJson !== 'function') {
      root.showToast?.('Không tìm thấy module AI (automation.js).', { type: 'error' });
      return null;
    }

    const attachments = await prepareAttachmentsForGemini(exam.id);
    const prompt = buildExtractQuestionsPrompt(exam, targets);
    const cfg = window.StudyOSAuto.getGeminiConfig?.() || {};
    const parsed = await window.StudyOSAuto.callGeminiJson({
      prompt,
      attachments
    });
    const questions = normalizeExtractedQuestionsResponse(parsed, targets);
    if (!questions.length) {
      throw new Error('AI không trả về câu hỏi hợp lệ nào. Hãy thử lại hoặc dùng chế độ Copy Prompt → Dán JSON (0đ).');
    }

    const saved = upsertExtract(exam.id, {
      sourceKind: 'gemini',
      model: cfg.model || '',
      questions
    });
    root.showToast?.(`✨ Đã tách xong ${questions.length} câu sai / lưu ý!`, { type: 'success' });
    if (typeof opts.onDone === 'function') opts.onDone(saved);
    return saved;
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
        const questions = normalizeExtractedQuestionsResponse(parsed, manualJsonContext.targets);
        if (!questions.length) {
          throw new Error('Không tìm thấy câu hỏi nào trong JSON (cần mảng "questions").');
        }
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
      const stemLatex = clampStr(modal.querySelector('#ep-eq-stem').value, 4000);
      const options = modal.querySelector('#ep-eq-options').value
        .split('\n')
        .map(s => clampStr(s, 600))
        .filter(Boolean)
        .slice(0, 8);
      const answerShort = clampStr(modal.querySelector('#ep-eq-answer').value, 600);
      const userNote = clampStr(modal.querySelector('#ep-eq-note').value, 400);

      if (!stemLatex) {
        root.showToast?.('Vui lòng nhập nguyên văn đề bài.', { type: 'warn' });
        return;
      }

      const list = Array.isArray(existingRec?.questions) ? clonePlain(existingRec.questions) : [];
      if (questionIndex >= 0 && list[questionIndex]) {
        list[questionIndex] = {
          ...list[questionIndex],
          label,
          stemLatex,
          options,
          answerShort,
          userNote
        };
      } else {
        list.push({
          uid: `custom_${Date.now().toString(36)}`,
          part: 'custom',
          num: list.length + 1,
          label,
          isWrong: false,
          isFlagged: true,
          userNote,
          stemLatex,
          options,
          answerShort
        });
      }

      const saved = upsertExtract(examId, {
        sourceKind: 'manual_edit',
        model: existingRec?.model || '',
        questions: list
      });
      closeModal();
      root.showToast?.('Đã lưu chỉnh sửa câu hỏi!', { type: 'success' });
      onSaved?.(saved);
    });

    if (typeof window.hardenVietnameseTextInputs === 'function') {
      window.hardenVietnameseTextInputs(modal);
    }
    return modal;
  }

  function openEditQuestionModal(examId, questionIndex, onSaved) {
    if (!isBrowser || !examId) return;
    const existingRec = getExtract(examId);
    const q = (questionIndex >= 0 && existingRec?.questions?.[questionIndex]) ? existingRec.questions[questionIndex] : null;
    editQContext = { examId, questionIndex, existingRec, onSaved };
    const modal = ensureEditQuestionModal();
    modal.querySelector('#ep-eq-title').textContent = q ? `✎ Sửa ${q.label || 'câu hỏi'}` : '+ Thêm câu lưu ý thủ công';
    modal.querySelector('#ep-eq-label').value = q ? (q.label || '') : '';
    modal.querySelector('#ep-eq-stem').value = q ? (q.stemLatex || '') : '';
    modal.querySelector('#ep-eq-options').value = q && Array.isArray(q.options) ? q.options.join('\n') : '';
    modal.querySelector('#ep-eq-answer').value = q ? (q.answerShort || '') : '';
    modal.querySelector('#ep-eq-note').value = q ? (q.userNote || '') : '';
    modal.querySelector('#ep-eq-preview-box').innerHTML = '';
    modal.classList.remove('hidden');
    if (window.StudyOSModalStack?.bringToFront) window.StudyOSModalStack.bringToFront(modal);
  }

  // ================= PHASE 5: EXAM DETAIL EXTRACTS SECTION =================
  function renderExamDetailExtractsSection(hostEl, exam, opts = {}) {
    if (!isBrowser || !hostEl || !exam || !exam.id) return;
    const targets = extractTargetQuestions(exam);
    const rec = getExtract(exam.id);
    const questions = Array.isArray(rec?.questions) ? rec.questions : [];

    if (!questions.length && !targets.length) {
      hostEl.innerHTML = '';
      hostEl.classList.add('hidden');
      return;
    }

    hostEl.classList.remove('hidden');
    let filterMode = opts.filterMode || 'all'; // 'all' | 'wrong' | 'flagged'
    let revealAll = Boolean(opts.revealAll);

    const paint = () => {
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
              ${targets.length ? `<button type="button" class="btn-ghost btn-xs ep-btn-ai-run" id="btn-ep-run-ai">${curList.length ? '✨ AI tách lại' : `✨ AI tách ${targets.length} câu`}</button>` : ''}
              <button type="button" class="btn-ghost btn-xs" id="btn-ep-open-mj">📋 Dán JSON (0đ)</button>
              <button type="button" class="btn-ghost btn-xs" id="btn-ep-add-manual">+ Thêm câu</button>
            </div>
          </div>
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
                return `
                  <article class="ep-q-card" data-ep-q-idx="${origIdx}">
                    <div class="ep-q-card-head">
                      <div class="ep-q-card-badges">
                        <strong class="ep-q-label">${escHtml(q.label || `Câu ${origIdx + 1}`)}</strong>
                        ${q.isWrong ? '<span class="ep-q-badge is-wrong">❌ Sai</span>' : ''}
                        ${q.isFlagged ? '<span class="ep-q-badge is-flagged">⭐ Lưu ý</span>' : ''}
                      </div>
                      <div class="ep-q-card-actions">
                        <button type="button" class="btn-ghost btn-xs" data-ep-edit-q="${origIdx}" title="Chỉnh sửa câu này">✎ Sửa</button>
                        <button type="button" class="btn-ghost btn-xs ep-q-del-btn" data-ep-del-q="${origIdx}" title="Xóa câu này">🗑</button>
                      </div>
                    </div>
                    ${q.userNote ? `<div class="ep-q-note">💡 ${escHtml(q.userNote)}</div>` : ''}
                    <div class="ep-q-stem">${escHtml(q.stemLatex || '').replace(/\n/g, '<br>')}</div>
                    ${optsHtml}
                    ${q.answerShort ? `
                      <div class="ep-q-ans-wrap">
                        <button type="button" class="btn-ghost btn-xs ep-q-ans-toggle" data-ep-toggle-ans="${origIdx}">${revealAll ? '🙈 Ẩn đáp án' : '👁 Xem đáp án'}</button>
                        <div class="ep-q-ans-box ${revealAll ? '' : 'hidden'}" data-ep-ans-box="${origIdx}">
                          <strong>Đáp án:</strong> ${escHtml(q.answerShort)}
                        </div>
                      </div>` : ''}
                  </article>`;
              }).join('') : '<div class="ep-extracts-empty">Không có câu nào khớp bộ lọc này.</div>'}
            </div>
          ` : `
            <div class="ep-extracts-empty">
              Đề này có <strong>${targets.length} câu sai / lưu ý</strong> chưa tách đề bài. Nhấn <strong>✨ AI tách ${targets.length} câu</strong> (nếu đã đính kèm file đề) hoặc <strong>📋 Dán JSON (0đ)</strong> để lưu nguyên văn đề bài KaTeX + đáp án ngắn gọn.
            </div>
          `}
        </div>`;

      // Bind events
      hostEl.querySelector('#btn-ep-run-ai')?.addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        const statusEl = hostEl.querySelector('#ep-ai-status');
        btn.disabled = true;
        if (statusEl) {
          statusEl.textContent = `⏳ Đang đọc file đề & tách ${targets.length} câu sai / lưu ý...`;
          statusEl.classList.remove('hidden', 'is-error');
        }
        try {
          await runAiExtractForExam(exam, { onDone: () => paint() });
        } catch (err) {
          if (statusEl) {
            statusEl.textContent = `⚠ ${err?.message || 'Không thể chạy AI tách đề.'}`;
            statusEl.classList.remove('hidden');
            statusEl.classList.add('is-error');
          }
          btn.disabled = false;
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

      hostEl.querySelectorAll('[data-ep-edit-q]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.epEditQ);
          openEditQuestionModal(exam.id, idx, () => paint());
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

      // Lazy render KaTeX strictly after escapeHtml DOM injection
      if (curList.length) {
        const listEl = hostEl.querySelector('#ep-q-list');
        if (listEl) renderMathInScope(listEl);
      }
    };

    paint();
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
    // Phase 5: Lazy CDN, Prompt, Parser & AI Runner
    ensureKatexLoaded,
    ensurePdfJsLoaded,
    renderMathInScope,
    buildExtractQuestionsPrompt,
    normalizeExtractedQuestionsResponse,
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
