/* ============================================================================
   StudyOS 2027 — Firebase Real-Time Sync (Firestore + Google Auth) & Native Bridge
============================================================================ */
// ================== FIREBASE CONFIG ==================
const firebaseConfig = {
  apiKey: "AIzaSyADd6iS8ls9aV4BxUnBVsZKHKUKK2u-G6U",
  authDomain: "studyos-2027-9e79b.firebaseapp.com",
  projectId: "studyos-2027-9e79b",
  storageBucket: "studyos-2027-9e79b.firebasestorage.app",
  messagingSenderId: "811390083997",
  appId: "1:811390083997:web:1edaa570c98171a8788574"
};
// =====================================================

const CLIENT_ID = 'dev_' + Math.random().toString(36).slice(2, 10);
const MAX_DOC_BYTES = 850 * 1024;

let fbSdk = null;
let auth = null;
let db = null;
let currentUser = null;
let unsubscribers = [];
let pushTimer = null;
let isApplyingRemote = false;
let nativeAuthInfo = null;
let nativeCbSeq = 0;
let nativePullInFlight = false;
const nativePendingCallbacks = new Map();

const isConfigured =
  firebaseConfig.apiKey &&
  !firebaseConfig.apiKey.includes('DAN_API_KEY');

function getNativeBridge() {
  const b = window.StudyOSNativeBridge;
  if (!b || typeof b.isInNativeApp !== 'function') return null;
  try {
    return b.isInNativeApp() ? b : null;
  } catch {
    return null;
  }
}

function isNativeBridgeMode() {
  return Boolean(getNativeBridge());
}

function readNativeAuthInfo() {
  const bridge = getNativeBridge();
  if (!bridge || typeof bridge.getAuthInfo !== 'function') {
    nativeAuthInfo = null;
    return null;
  }
  try {
    const raw = bridge.getAuthInfo();
    const parsed = raw ? JSON.parse(raw) : null;
    nativeAuthInfo = parsed && typeof parsed === 'object'
      ? {
          paired: Boolean(parsed.paired),
          uid: String(parsed.uid || ''),
          email: String(parsed.email || ''),
          displayName: String(parsed.displayName || '')
        }
      : { paired: false, uid: '', email: '', displayName: '' };
  } catch {
    nativeAuthInfo = { paired: false, uid: '', email: '', displayName: '' };
  }
  return nativeAuthInfo;
}

function canSyncToCloud() {
  if (isNativeBridgeMode()) {
    return Boolean(nativeAuthInfo && nativeAuthInfo.paired);
  }
  return Boolean(currentUser && db);
}

function invokeNativeAsync(invoker, prefix = 'nb', timeoutMs = 25000) {
  return new Promise((resolve, reject) => {
    const cbId = `${prefix}_${Date.now()}_${++nativeCbSeq}`;
    const timer = setTimeout(() => {
      nativePendingCallbacks.delete(cbId);
      reject(new Error('Native bridge timeout'));
    }, timeoutMs);
    nativePendingCallbacks.set(cbId, { resolve, reject, timer });
    try {
      invoker(cbId);
    } catch (err) {
      clearTimeout(timer);
      nativePendingCallbacks.delete(cbId);
      reject(err);
    }
  });
}

function settleNativeCallback(callbackId, rawPayload) {
  const entry = nativePendingCallbacks.get(callbackId);
  if (!entry) return;
  nativePendingCallbacks.delete(callbackId);
  clearTimeout(entry.timer);
  try {
    const parsed = typeof rawPayload === 'string' ? JSON.parse(rawPayload) : rawPayload;
    entry.resolve(parsed);
  } catch (err) {
    entry.reject(err);
  }
}

window.__onStudyOSNativeDocs = settleNativeCallback;
window.__onStudyOSNativePushResult = settleNativeCallback;

async function loadFirebaseSdk() {
  if (fbSdk) return fbSdk;
  const [appMod, authMod, fsMod] = await Promise.all([
    import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js'),
    import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js')
  ]);
  fbSdk = { ...appMod, ...authMod, ...fsMod };
  return fbSdk;
}

// ================= UI ĐỒNG BỘ TRÊN SIDEBAR =================
function injectSyncPanel() {
  const footer = document.querySelector('.sidebar-footer');
  if (!footer || document.getElementById('cloud-sync-box')) return;

  const box = document.createElement('div');
  box.id = 'cloud-sync-box';
  box.className = 'cloud-sync-box';
  box.innerHTML = `
    <div class="cloud-sync-head">
      <span class="footer-label" style="margin:0;">Đồng bộ đám mây</span>
      <span class="sync-status-dot" id="sync-status-text">Chưa đăng nhập</span>
    </div>
    <div id="sync-logged-out">
      <button type="button" class="btn-primary full-btn btn-sm" id="btn-google-signin">
        Đăng nhập Google để đồng bộ
      </button>
    </div>
    <div id="sync-logged-in" class="hidden">
      <div class="sync-user-row">
        <img id="sync-user-avatar" class="sync-avatar" alt="" />
        <div class="sync-user-info">
          <div id="sync-user-name" class="sync-user-name"></div>
          <div id="sync-user-email" class="sync-user-email"></div>
        </div>
      </div>
      <div class="backup-actions" style="margin-top:6px;">
        <button type="button" class="btn-ghost btn-sm" id="btn-sync-now">↻ Đồng bộ</button>
        <button type="button" class="btn-ghost btn-sm" id="btn-google-signout">Đăng xuất</button>
      </div>
    </div>`;

  footer.insertBefore(box, footer.firstChild);

  document.getElementById('btn-google-signin').addEventListener('click', handleSignIn);
  document.getElementById('btn-google-signout').addEventListener('click', handleSignOut);
  document.getElementById('btn-sync-now').addEventListener('click', async () => {
    if (!canSyncToCloud()) return;
    if (isNativeBridgeMode()) {
      if (pushTimer) {
        clearTimeout(pushTimer);
        pushTimer = null;
        await pushAllToCloud(false);
      }
      if (jrnPushTimer) {
        clearTimeout(jrnPushTimer);
        jrnPushTimer = null;
        await pushJournalToCloud();
      }
      if (examExtractsPushTimer) {
        clearTimeout(examExtractsPushTimer);
        examExtractsPushTimer = null;
        await pushExamExtractsToCloud();
      }
      if (flashcardsPushTimer) {
        clearTimeout(flashcardsPushTimer);
        flashcardsPushTimer = null;
        await pushFlashcardsToCloud();
      }
      await nativePullAllDocs(true);
      return;
    }
    pushAllToCloud(true);
    pushJournalToCloud();
    pushExamExtractsToCloud();
    pushFlashcardsToCloud();
    pushWidgetSnapshotToCloud(false);
  });
}

function setSyncStatus(text, type = 'muted') {
  const el = document.getElementById('sync-status-text');
  if (!el) return;
  el.textContent = text;
  el.className = `sync-status-dot ${type}`;
}

async function handleSignIn() {
  const bridge = getNativeBridge();
  if (bridge) {
    if (typeof bridge.startGooglePairing === 'function') {
      bridge.startGooglePairing();
    } else if (typeof bridge.openNativeSettings === 'function') {
      bridge.openNativeSettings();
    } else {
      bridge.openNativeTab?.('settings');
    }
    return;
  }
  if (!isConfigured || !auth || !fbSdk) {
    showToast('Bạn chưa dán firebaseConfig vào đầu file sync.js!');
    return;
  }
  const provider = new fbSdk.GoogleAuthProvider();
  try {
    setSyncStatus('Đang đăng nhập...', 'syncing');
    await fbSdk.signInWithPopup(auth, provider);
  } catch (err) {
    if (err.code === 'auth/popup-blocked' || err.code === 'auth/popup-closed-by-user') {
      try {
        await fbSdk.signInWithRedirect(auth, provider);
      } catch {
        setSyncStatus('Lỗi đăng nhập', 'error');
        showToast('Không thể đăng nhập Google. Kiểm tra lại Authorized domains trên Firebase.');
      }
    } else {
      setSyncStatus('Lỗi đăng nhập', 'error');
      showToast(`Lỗi đăng nhập: ${err.code || err.message}`);
    }
  }
}

async function handleSignOut() {
  const bridge = getNativeBridge();
  if (bridge) {
    if (typeof bridge.openNativeSettings === 'function') {
      bridge.openNativeSettings();
    } else {
      bridge.openNativeTab?.('settings');
    }
    return;
  }
  if (!auth || !fbSdk) return;
  const ok = await askConfirm({
    title: 'Đăng xuất tài khoản Google?',
    message: 'Dữ liệu hiện tại vẫn được giữ trên máy này nhưng sẽ tạm ngừng đồng bộ cho đến khi bạn đăng nhập lại.',
    confirmText: 'Đăng xuất'
  });
  if (!ok) return;
  stopCloudListeners();
  await fbSdk.signOut(auth);
  showToast('Đã đăng xuất.');
}

// ================= CHIA GÓI DỮ LIỆU & ĐỒNG BỘ 2 CHIỀU =================
function getUserDocRef(section) {
  return fbSdk.doc(db, 'users', currentUser.uid, 'studyos', section);
}

function buildCalendarPayload() {
  let tasksCopy = state.tasks || [];
  let payload = {
    settings: state.settings || {},
    fixedTkb: state.fixedTkb || [],
    schoolSchedule: state.schoolSchedule || {},
    schoolDayTasks: state.schoolDayTasks || {},
    tasks: tasksCopy,
    goals: state.goals || {},
    updatedAt: Date.now(),
    clientId: CLIENT_ID
  };

  if (new Blob([JSON.stringify(payload)]).size > MAX_DOC_BYTES) {
    payload.tasks = tasksCopy.map(t => ({
      ...t,
      attachments: (t.attachments || []).map(a =>
        (a.dataUrl && a.dataUrl.length > 150000) ? { ...a, dataUrl: '' } : a
      )
    }));
  }
  return payload;
}

function buildExamsPayload() {
  return {
    examCategories: state.examCategories || [],
    errorReasons: Array.isArray(state.errorReasons) ? state.errorReasons : null,
    exams: state.exams || [],
    updatedAt: Date.now(),
    clientId: CLIENT_ID
  };
}

function buildPomoPayload() {
  return {
    pomodoro: state.pomodoro || null,
    updatedAt: Date.now(),
    clientId: CLIENT_ID
  };
}

function buildMasteryPayload() {
  const payload = {
    mastery: state.mastery || [],
    updatedAt: Date.now(),
    clientId: CLIENT_ID
  };
  try {
    const size = new Blob([JSON.stringify(payload)]).size;
    if (size > MAX_DOC_BYTES) {
      console.warn(`[StudyOS Sync] Document mastery vượt ngưỡng an toàn (${Math.round(size / 1024)} KB / ${Math.round(MAX_DOC_BYTES / 1024)} KB).`);
      if (typeof showToast === 'function') {
        showToast('Dữ liệu Chuyên đề đã vượt ngưỡng đồng bộ đám mây (850 KB).');
      }
    } else if (size > MAX_DOC_BYTES * 0.85) {
      console.warn(`[StudyOS Sync] Document mastery đạt ${Math.round(size / 1024)} KB (gần ngưỡng ${Math.round(MAX_DOC_BYTES / 1024)} KB).`);
    }
  } catch {}
  return payload;
}

function buildResourcesPayload() {
  return {
    resources: Array.isArray(state.resources) ? state.resources : [],
    updatedAt: Date.now(),
    clientId: CLIENT_ID
  };
}

function sanitizeBridgePayload(value) {
  if (value === null || value === undefined) return null;
  const t = typeof value;
  if (t === 'boolean' || t === 'string') return value;
  if (t === 'number') return Number.isFinite(value) ? value : 0;
  if (Array.isArray(value)) {
    return value
      .filter(el => el !== undefined && typeof el !== 'function' && typeof el !== 'symbol')
      .map(el => sanitizeBridgePayload(el));
  }
  if (t === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (!k || v === undefined || typeof v === 'function' || typeof v === 'symbol') continue;
      out[k] = sanitizeBridgePayload(v);
    }
    return out;
  }
  return String(value);
}

async function nativePushDoc(section, payload) {
  const bridge = getNativeBridge();
  if (!bridge || typeof bridge.pushDoc !== 'function') return { ok: false, error: 'Bridge unavailable' };
  const cleanPayload = sanitizeBridgePayload(payload);
  return invokeNativeAsync(
    (cbId) => bridge.pushDoc(section, JSON.stringify(cleanPayload), cbId),
    `push_${section}`
  );
}

async function nativePushChunkedList(baseName, items) {
  const bridge = getNativeBridge();
  if (!bridge || typeof bridge.pushChunkedList !== 'function') return { ok: false, error: 'Bridge unavailable' };
  const cleanItems = (Array.isArray(items) ? items : []).map(sanitizeBridgePayload);
  return invokeNativeAsync(
    (cbId) => bridge.pushChunkedList(baseName, JSON.stringify(cleanItems), cbId),
    `pushlist_${baseName}`
  );
}

function syncNativeLocalCalendarCache() {
  const bridge = getNativeBridge();
  if (!bridge) return;
  try {
    if (typeof bridge.syncCalendarCache === 'function') {
      bridge.syncCalendarCache(JSON.stringify(sanitizeBridgePayload(buildCalendarPayload())));
    }
    if (typeof bridge.notifyCalendarChanged === 'function') {
      bridge.notifyCalendarChanged();
    }
  } catch (err) {
    console.warn('syncNativeLocalCalendarCache error:', err);
  }
}

async function pushAllToCloud(showDoneToast = false) {
  if (isApplyingRemote) return;
  if (isNativeBridgeMode()) {
    if (!canSyncToCloud()) {
      syncNativeLocalCalendarCache();
      if (showDoneToast && typeof showToast === 'function') {
        showToast('Hãy ghép nối Google ở Tab Cài đặt để đồng bộ lên đám mây.');
      }
      return;
    }
    try {
      setSyncStatus('↻ Đang đồng bộ...', 'syncing');
      const ops = [
        nativePushDoc('calendar', buildCalendarPayload()),
        nativePushDoc('exams', buildExamsPayload()),
        nativePushDoc('pomodoro', buildPomoPayload()),
        nativePushDoc('mastery', buildMasteryPayload()),
        nativePushDoc('resources', buildResourcesPayload())
      ];
      if (
        (window.__studyosHsgBridgeDirty || showDoneToast) &&
        window.StudyOSHsgSetsSync &&
        typeof window.StudyOSHsgSetsSync.buildStudyOSBridgePayload === 'function'
      ) {
        const bridgePayload = sanitizeBridgePayload({
          ...window.StudyOSHsgSetsSync.buildStudyOSBridgePayload(),
          clientId: CLIENT_ID
        });
        ops.push(
          nativePushDoc('studyos_hsg_sets_bridge', bridgePayload).then((r) => {
            if (r?.ok) window.__studyosHsgBridgeDirty = false;
            return r;
          })
        );
      }
      const results = await Promise.all(ops);
      getNativeBridge()?.notifyCalendarChanged?.();
      const firstErr = results.find(r => r && r.ok === false);
      if (firstErr) {
        setSyncStatus('Lỗi đồng bộ', 'error');
        if (showDoneToast && typeof showToast === 'function') {
          showToast(firstErr.error || 'Lỗi đồng bộ qua Native Bridge.');
        }
        return;
      }
      scheduleWidgetSnapshotPush();
      setSyncStatus('● Đã đồng bộ', 'ok');
      if (showDoneToast) showToast('Đã đồng bộ dữ liệu lên đám mây!');
    } catch (err) {
      console.error('Native bridge push error:', err);
      setSyncStatus('Lỗi đồng bộ', 'error');
      if (showDoneToast) showToast('Lỗi đồng bộ qua Native Bridge.');
    }
    return;
  }

  if (!currentUser || !db || !fbSdk) return;
  try {
    setSyncStatus('↻ Đang đồng bộ...', 'syncing');
    const ops = [
      fbSdk.setDoc(getUserDocRef('calendar'), buildCalendarPayload()),
      fbSdk.setDoc(getUserDocRef('exams'), buildExamsPayload()),
      fbSdk.setDoc(getUserDocRef('pomodoro'), buildPomoPayload()),
      fbSdk.setDoc(getUserDocRef('mastery'), buildMasteryPayload()),
      fbSdk.setDoc(getUserDocRef('resources'), buildResourcesPayload())
    ];

    if (
      (window.__studyosHsgBridgeDirty || showDoneToast) &&
      window.StudyOSHsgSetsSync &&
      typeof window.StudyOSHsgSetsSync.buildStudyOSBridgePayload === 'function'
    ) {
      const bridgePayload = sanitizeBridgePayload({
        ...window.StudyOSHsgSetsSync.buildStudyOSBridgePayload(),
        clientId: CLIENT_ID
      });
      ops.push(
        fbSdk.setDoc(getUserDocRef('studyos_hsg_sets_bridge'), bridgePayload).then(() => {
          window.__studyosHsgBridgeDirty = false;
        })
      );
    }

    await Promise.all(ops);
    scheduleWidgetSnapshotPush();
    setSyncStatus('● Đã đồng bộ', 'ok');
    if (showDoneToast) showToast('Đã đồng bộ dữ liệu lên đám mây!');
  } catch (err) {
    console.error('Firestore push error:', err);
    setSyncStatus('Lỗi đồng bộ', 'error');
    showToast('Lỗi đồng bộ lên Firebase. Kiểm tra kết nối mạng hoặc Firestore Rules.');
  }
}

function scheduleCloudPush() {
  if (isApplyingRemote) return;
  if (isNativeBridgeMode()) {
    syncNativeLocalCalendarCache();
    if (!canSyncToCloud()) return;
    clearTimeout(pushTimer);
    setSyncStatus('↻ Chờ lưu...', 'syncing');
    pushTimer = setTimeout(() => pushAllToCloud(false), 700);
    return;
  }
  if (!currentUser || !db) return;
  clearTimeout(pushTimer);
  setSyncStatus('↻ Chờ lưu...', 'syncing');
  pushTimer = setTimeout(() => pushAllToCloud(false), 700);
}

function refreshAllViewsAfterRemote() {
  try {
    if (typeof refreshCategorySelects === 'function') refreshCategorySelects();
    if (typeof renderCountdowns === 'function') renderCountdowns();
    if (typeof renderCalendar === 'function') renderCalendar();
    if (typeof renderExamsTable === 'function') renderExamsTable();
    if (typeof renderMistakes === 'function') renderMistakes();
    if (typeof renderAnalytics === 'function') renderAnalytics();
    window.dispatchEvent(new CustomEvent('studyos:synced'));
  } catch (e) {
    console.error('Refresh UI error:', e);
  }
}

function stopCloudListeners() {
  unsubscribers.forEach(fn => { try { fn(); } catch {} });
  unsubscribers = [];
  if (flashcardsPushTimer) {
    clearTimeout(flashcardsPushTimer);
    flashcardsPushTimer = null;
  }
}

let lastAppliedHsgMetaStamp = 0;

async function nativePullAllDocs(showDoneToast = false) {
  const bridge = getNativeBridge();
  if (!bridge || typeof bridge.pullAllDocs !== 'function') return;
  if (nativePullInFlight) return;
  nativePullInFlight = true;
  setSyncStatus(canSyncToCloud() ? '↻ Đang kết nối...' : 'Chưa ghép nối', canSyncToCloud() ? 'syncing' : 'muted');

  try {
    const res = await invokeNativeAsync((cbId) => bridge.pullAllDocs(cbId), 'pull_all', 30000);
    const docs = (res && res.docs && typeof res.docs === 'object') ? res.docs : {};

    if (!res?.paired) {
      if (docs.calendar && typeof docs.calendar === 'object') {
        isApplyingRemote = true;
        applyRemoteCalendar(docs.calendar);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        isApplyingRemote = false;
        refreshAllViewsAfterRemote();
      }
      setSyncStatus('Chưa ghép nối', 'muted');
      return;
    }

    const hasCloudData = Boolean(
      docs.calendar || docs.exams || docs.pomodoro || docs.mastery || docs.resources
    );

    if (res.ok && !hasCloudData) {
      await pushAllToCloud(false);
    } else if (hasCloudData) {
      isApplyingRemote = true;
      if (docs.calendar) applyRemoteCalendar(docs.calendar);
      if (docs.exams) applyRemoteExams(docs.exams);
      if (docs.pomodoro) applyRemotePomo(docs.pomodoro);
      if (docs.mastery) applyRemoteMastery(docs.mastery);
      if (docs.resources) applyRemoteResources(docs.resources);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      isApplyingRemote = false;
      refreshAllViewsAfterRemote();

      if (res.ok && !docs.resources && Array.isArray(state.resources)) {
        nativePushDoc('resources', buildResourcesPayload()).catch(() => {});
      }
    }

    if (docs.hsg_progress) {
      applyRemoteHsgProgress(docs.hsg_progress);
    }
    if (docs.hsg_exam_inbox) {
      processHsgExamInbox(docs.hsg_exam_inbox);
    }
    if (docs.studyos_hsg_sets_bridge) {
      window.__studyosHsgBridgeLastCloudStamp = Number(docs.studyos_hsg_sets_bridge?.updatedAt) || 0;
    }
    if (docs.hsg_exam_sets_meta && window.StudyOSHsgSetsSync?.reconcileFromHsgMeta) {
      const hsgMetaData = docs.hsg_exam_sets_meta;
      const incomingStamp = Number(hsgMetaData?.updatedAt) || 0;
      if (incomingStamp > lastAppliedHsgMetaStamp || lastAppliedHsgMetaStamp === 0) {
        lastAppliedHsgMetaStamp = incomingStamp || Date.now();
        isApplyingRemote = true;
        try {
          window.StudyOSHsgSetsSync.reconcileFromHsgMeta(hsgMetaData, { fromCloud: true });
        } finally {
          isApplyingRemote = false;
        }
        refreshAllViewsAfterRemote();
      }
    }

    if (window.StudyOSJournal && typeof window.StudyOSJournal.mergeRemote === 'function') {
      const jrnParts = {};
      if (docs.journal_settings) {
        jrnParts.settings = docs.journal_settings.settings;
        jrnParts.settingsUpdatedAt = docs.journal_settings.settingsUpdatedAt;
        jrnParts.tombstones = docs.journal_settings.tombstones;
      }
      if (docs.journal && Array.isArray(docs.journal.items)) {
        jrnParts.items = docs.journal.items;
      }
      if (Object.keys(jrnParts).length) {
        await applyRemoteJournal(jrnParts);
      }
      const jrnSnap = window.StudyOSJournal.getSyncSnapshot?.();
      if (res.ok && jrnSnap && (jrnSnap.items.length || jrnSnap.settingsUpdatedAt || Object.keys(jrnSnap.tombstones).length) && !docs.journal_settings && !docs.journal) {
        pushJournalToCloud();
      }
    }

    if (window.StudyOSExamPapers && typeof window.StudyOSExamPapers.mergeRemoteExtracts === 'function') {
      let unpackedEx = null;
      if (docs.exam_extracts) {
        const extraChunks = [];
        const cCount = Math.min(Number(docs.exam_extracts.chunkCount) || 1, 200);
        for (let i = 1; i < cCount; i++) {
          if (docs[`exam_extracts_c${i}`]) extraChunks.push(docs[`exam_extracts_c${i}`]);
        }
        unpackedEx = window.StudyOSExamPapers.unpackExtractsChunks(docs.exam_extracts, extraChunks);
        await applyRemoteExamExtracts(unpackedEx);
      }
      const exSnap = window.StudyOSExamPapers.getExtractsSyncSnapshot?.();
      if (res.ok && doesLocalExamExtractsNeedPush(exSnap, unpackedEx)) {
        await pushExamExtractsToCloud();
      }
    }

    if (window.StudyOSFlashcards && typeof window.StudyOSFlashcards.mergeRemote === 'function') {
      let unpackedFc = null;
      if (docs.flashcards) {
        const extraChunks = [];
        const cCount = Math.min(Number(docs.flashcards.chunkCount) || 1, 200);
        for (let i = 1; i < cCount; i++) {
          if (docs[`flashcards_c${i}`]) extraChunks.push(docs[`flashcards_c${i}`]);
        }
        unpackedFc = window.StudyOSFlashcards.unpackChunks(docs.flashcards, extraChunks);
        await applyRemoteFlashcards(unpackedFc);
      }
      const fcSnap = window.StudyOSFlashcards.getSyncSnapshot?.();
      if (res.ok && doesLocalFlashcardsNeedPush(fcSnap, unpackedFc)) {
        await pushFlashcardsToCloud();
      }
    }

    if (res?.ok) {
      scheduleWidgetSnapshotPush();
      setSyncStatus('● Đã đồng bộ', 'ok');
      if (showDoneToast && typeof showToast === 'function') {
        showToast('Đã đồng bộ dữ liệu mới nhất từ Cloud!');
      }
    } else {
      setSyncStatus('Ngoại tuyến', 'muted');
    }
  } catch (err) {
    console.error('Native pull error:', err);
    setSyncStatus('Ngoại tuyến', 'muted');
  } finally {
    nativePullInFlight = false;
  }
}

window.__onStudyOSNativeCalendarUpdated = function (calendarPayload) {
  try {
    const data = typeof calendarPayload === 'string' ? JSON.parse(calendarPayload) : calendarPayload;
    if (!data || typeof data !== 'object') return;
    if (data.clientId && data.clientId === CLIENT_ID) return;
    isApplyingRemote = true;
    applyRemoteCalendar(data);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    isApplyingRemote = false;
    refreshAllViewsAfterRemote();
    if (canSyncToCloud()) setSyncStatus('● Đã đồng bộ', 'ok');
  } catch (err) {
    console.error('Apply native calendar update error:', err);
    isApplyingRemote = false;
  }
};

async function startCloudSync() {
  stopCloudListeners();
  setSyncStatus('↻ Đang kết nối...', 'syncing');
  lastAppliedHsgMetaStamp = 0;

  try {
    const [
      calSnap,
      examSnap,
      pomoSnap,
      masterySnap,
      resSnap,
      hsgProgSnap,
      hsgInboxSnap,
      hsgMetaSnap,
      hsgBridgeSnap
    ] = await Promise.all([
      fbSdk.getDoc(getUserDocRef('calendar')),
      fbSdk.getDoc(getUserDocRef('exams')),
      fbSdk.getDoc(getUserDocRef('pomodoro')),
      fbSdk.getDoc(getUserDocRef('mastery')),
      fbSdk.getDoc(getUserDocRef('resources')),
      fbSdk.getDoc(getUserDocRef('hsg_progress')),
      fbSdk.getDoc(getUserDocRef('hsg_exam_inbox')),
      fbSdk.getDoc(getUserDocRef('hsg_exam_sets_meta')),
      fbSdk.getDoc(getUserDocRef('studyos_hsg_sets_bridge'))
    ]);

    const hasCloudData = calSnap.exists() || examSnap.exists() || pomoSnap.exists() || masterySnap.exists() || resSnap.exists();

    if (!hasCloudData) {
      await pushAllToCloud(false);
      showToast('Đã đồng bộ toàn bộ dữ liệu hiện có của bạn lên đám mây!');
    } else {
      isApplyingRemote = true;
      if (calSnap.exists()) applyRemoteCalendar(calSnap.data());
      if (examSnap.exists()) applyRemoteExams(examSnap.data());
      if (pomoSnap.exists()) applyRemotePomo(pomoSnap.data());
      if (masterySnap.exists()) applyRemoteMastery(masterySnap.data());
      if (resSnap.exists()) applyRemoteResources(resSnap.data());
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      isApplyingRemote = false;
      refreshAllViewsAfterRemote();

      // Nếu người dùng cũ đã có 4 doc kia trên cloud nhưng chưa có doc resources -> đẩy lên lần đầu
      if (!resSnap.exists() && Array.isArray(state.resources)) {
        fbSdk.setDoc(getUserDocRef('resources'), buildResourcesPayload()).catch(() => {});
      }
    }

    if (hsgProgSnap.exists()) {
      applyRemoteHsgProgress(hsgProgSnap.data());
    }
    if (hsgInboxSnap.exists()) {
      processHsgExamInbox(hsgInboxSnap.data());
    }
    if (hsgBridgeSnap.exists()) {
      window.__studyosHsgBridgeLastCloudStamp = Number(hsgBridgeSnap.data()?.updatedAt) || 0;
    }
    if (hsgMetaSnap.exists() && window.StudyOSHsgSetsSync?.reconcileFromHsgMeta) {
      const hsgMetaData = hsgMetaSnap.data();
      const incomingStamp = Number(hsgMetaData?.updatedAt) || 0;
      if (incomingStamp > lastAppliedHsgMetaStamp || lastAppliedHsgMetaStamp === 0) {
        lastAppliedHsgMetaStamp = incomingStamp || Date.now();
        isApplyingRemote = true;
        try {
          window.StudyOSHsgSetsSync.reconcileFromHsgMeta(hsgMetaData, { fromCloud: true });
        } finally {
          isApplyingRemote = false;
        }
        refreshAllViewsAfterRemote();
      }
    }

    const listenDoc = (name, applyFn) => fbSdk.onSnapshot(getUserDocRef(name), (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      if (data.clientId === CLIENT_ID) return;
      isApplyingRemote = true;
      applyFn(data);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      isApplyingRemote = false;
      refreshAllViewsAfterRemote();
      setSyncStatus('● Đã đồng bộ', 'ok');
    });

    const unsubHsgProg = fbSdk.onSnapshot(getUserDocRef('hsg_progress'), (snap) => {
      if (!snap.exists()) return;
      applyRemoteHsgProgress(snap.data());
    });

    const unsubHsgInbox = fbSdk.onSnapshot(getUserDocRef('hsg_exam_inbox'), (snap) => {
      if (!snap.exists()) return;
      processHsgExamInbox(snap.data());
    });

    const unsubHsgMeta = fbSdk.onSnapshot(getUserDocRef('hsg_exam_sets_meta'), (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      if (!data || data.clientId === CLIENT_ID) return;
      const incomingStamp = Number(data.updatedAt) || 0;
      if (incomingStamp > 0 && incomingStamp <= lastAppliedHsgMetaStamp) return;
      lastAppliedHsgMetaStamp = incomingStamp || Date.now();
      if (window.StudyOSHsgSetsSync?.reconcileFromHsgMeta) {
        isApplyingRemote = true;
        try {
          window.StudyOSHsgSetsSync.reconcileFromHsgMeta(data, { fromCloud: true });
        } finally {
          isApplyingRemote = false;
        }
        refreshAllViewsAfterRemote();
      }
      setSyncStatus('● Đã đồng bộ', 'ok');
    });

    const unsubWidgetActions = fbSdk.onSnapshot(getUserDocRef('widget_actions'), (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      if (!data || data.clientId === CLIENT_ID) return;
      if (window.StudyOSWidgetBridge && typeof window.StudyOSWidgetBridge.applyIncomingWidgetActions === 'function') {
        try {
          const res = window.StudyOSWidgetBridge.applyIncomingWidgetActions(data);
          if (res && res.appliedCount > 0) {
            scheduleCloudPush();
            scheduleWidgetSnapshotPush();
          }
        } catch (err) {
          console.error('Apply widget_actions error:', err);
        }
      }
    });

    unsubscribers.push(
      listenDoc('calendar', applyRemoteCalendar),
      listenDoc('exams', applyRemoteExams),
      listenDoc('pomodoro', applyRemotePomo),
      listenDoc('mastery', applyRemoteMastery),
      listenDoc('resources', applyRemoteResources),
      unsubHsgProg,
      unsubHsgInbox,
      unsubHsgMeta,
      unsubWidgetActions
    );

    try {
      await startJournalSync();
    } catch (err) {
      console.error('Journal sync start error:', err);
    }

    try {
      await startExamExtractsSync();
    } catch (err) {
      console.error('Exam extracts sync start error:', err);
    }

    try {
      await startFlashcardsSync();
    } catch (err) {
      console.error('Flashcards sync start error:', err);
    }

    scheduleWidgetSnapshotPush();
    setSyncStatus('● Đã đồng bộ', 'ok');
  } catch (err) {
    console.error('Start sync error:', err);
    setSyncStatus('Lỗi kết nối', 'error');
  }
}

function applyRemoteCalendar(data) {
  if (data.settings) state.settings = { ...state.settings, ...data.settings };
  if (Array.isArray(data.fixedTkb)) state.fixedTkb = data.fixedTkb;
  if (data.schoolSchedule) state.schoolSchedule = data.schoolSchedule;
  if (data.schoolDayTasks) state.schoolDayTasks = data.schoolDayTasks;
  if (Array.isArray(data.tasks)) state.tasks = data.tasks;
  if (data.goals) state.goals = data.goals;
}

function applyRemoteExams(data) {
  if (Array.isArray(data.examCategories) && data.examCategories.length) {
    state.examCategories = data.examCategories;
  }
  if (Array.isArray(data.errorReasons) && data.errorReasons.length) {
    state.errorReasons = typeof window.normalizeErrorReasonsList === 'function'
      ? window.normalizeErrorReasonsList(data.errorReasons)
      : data.errorReasons.map(r => String(r || '').normalize('NFC').trim()).filter(Boolean);
  }
  if (Array.isArray(data.exams)) state.exams = data.exams;
  if (state.settings?.hsgExamSetsMetaCache && window.StudyOSHsgSetsSync?.reconcileFromHsgMeta) {
    window.StudyOSHsgSetsSync.reconcileFromHsgMeta(state.settings.hsgExamSetsMetaCache, { fromCloud: true });
  }
}

function applyRemotePomo(data) {
  if (data.pomodoro) state.pomodoro = data.pomodoro;
}

function applyRemoteMastery(data) {
  if (Array.isArray(data.mastery) && data.mastery.length) {
    state.mastery = data.mastery;
    if (window.StudyOSMastery && typeof window.StudyOSMastery.ensureState === 'function') {
      window.StudyOSMastery.ensureState();
    }
    if (state.settings?.hsgExamSetsMetaCache && window.StudyOSHsgSetsSync?.reconcileFromHsgMeta) {
      window.StudyOSHsgSetsSync.reconcileFromHsgMeta(state.settings.hsgExamSetsMetaCache, { fromCloud: true });
    }
  }
}

function applyRemoteResources(data) {
  if (Array.isArray(data?.resources)) {
    state.resources = data.resources;
  }
}

function applyRemoteHsgProgress(data) {
  if (!data || typeof data !== 'object') return;
  window.hsgRemoteProgress = data;
  if (data.topicSummary && Array.isArray(data.topicSummary.topics)) {
    if (!state.settings) state.settings = {};
    state.settings.hsgTopicSummaryCache = data.topicSummary;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}
  }
  window.dispatchEvent(new CustomEvent('studyos:hsg-synced'));
}

function processHsgExamInbox(data) {
  if (!data || !Array.isArray(data.items) || !data.items.length) return;
  if (!state.settings) state.settings = {};
  if (!Array.isArray(state.settings.importedHsgInboxIds)) {
    state.settings.importedHsgInboxIds = [];
  }
  if (!Array.isArray(state.exams)) state.exams = [];

  const defaultMaxes = [4, 4, 3, 3, 3, 3];
  let importedCount = 0;

  data.items.forEach((item) => {
    if (!item || !item.inboxId) return;
    const inboxId = String(item.inboxId);
    if (state.settings.importedHsgInboxIds.includes(inboxId)) return;
    if (state.exams.some((e) => e && e.hsgInboxId === inboxId)) {
      state.settings.importedHsgInboxIds.push(inboxId);
      return;
    }

    const rawQs = Array.isArray(item.questions) && item.questions.length
      ? item.questions
      : defaultMaxes.map((mx, i) => ({ num: i + 1, max: mx, score: mx, note: '' }));

    const questions = rawQs.map((q, i) => {
      const mx = Number(q?.max) > 0 ? Number(q.max) : (defaultMaxes[i] || 3);
      let sc = Number(q?.score);
      if (isNaN(sc) || sc < 0) sc = 0;
      if (sc > mx) sc = mx;
      return {
        num: Number(q?.num) || (i + 1),
        max: typeof round2 === 'function' ? round2(mx) : Math.round(mx * 100) / 100,
        score: typeof round2 === 'function' ? round2(sc) : Math.round(sc * 100) / 100,
        note: String(q?.note || '').trim()
      };
    });

    const scoring = { mode: 'hsg', questions };
    const totals = typeof calcDraftTotal === 'function'
      ? calcDraftTotal('hsg', scoring)
      : {
          total: Math.round(questions.reduce((a, q) => a + q.score, 0) * 100) / 100,
          max: Math.round((questions.reduce((a, q) => a + q.max, 0) || 20) * 100) / 100
        };

    const isPending = Boolean(item.pending);
    const estRaw = item.estimatedScore;
    const estimatedScore = (estRaw !== null && estRaw !== undefined && estRaw !== '' && !isNaN(Number(estRaw)))
      ? (typeof round2 === 'function' ? round2(Number(estRaw)) : Math.round(Number(estRaw) * 100) / 100)
      : null;

    const newExam = {
      id: typeof uid === 'function'
        ? uid('exam')
        : ('exam_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5)),
      subject: 'hsg',
      categoryId: typeof getDefaultCategoryIdForSubject === 'function'
        ? getDefaultCategoryIdForSubject('hsg')
        : 'cat_hsg_main',
      name: String(item.name || 'Đề thi thử HSG TP.HCM').trim(),
      date: item.date || (typeof formatDateISO === 'function' ? formatDateISO(new Date()) : new Date().toISOString().slice(0, 10)),
      duration: Math.max(1, Number(item.duration) || 120),
      pending: isPending,
      estimatedScore,
      scoring,
      totalScore: isPending ? null : totals.total,
      maxScore: totals.max,
      topics: String(item.topics || '').trim(),
      mistakes: '',
      reasons: [],
      comment: String(item.comment || '').trim(),
      hsgInboxId: inboxId
    };

    state.exams.push(newExam);
    state.settings.importedHsgInboxIds.push(inboxId);
    importedCount++;
  });

  if (importedCount > 0) {
    state.settings.importedHsgInboxIds = state.settings.importedHsgInboxIds.slice(-60);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}
    if (isNativeBridgeMode()) {
      if (canSyncToCloud()) {
        Promise.all([
          nativePushDoc('exams', buildExamsPayload()),
          nativePushDoc('calendar', buildCalendarPayload())
        ]).catch((err) => console.error('Push imported HSG exams error:', err));
      } else {
        syncNativeLocalCalendarCache();
      }
    } else if (currentUser && db && fbSdk) {
      Promise.all([
        fbSdk.setDoc(getUserDocRef('exams'), buildExamsPayload()),
        fbSdk.setDoc(getUserDocRef('calendar'), buildCalendarPayload())
      ]).catch((err) => console.error('Push imported HSG exams error:', err));
    }
    if (typeof renderExamsTable === 'function') renderExamsTable();
    if (typeof renderMistakes === 'function') renderMistakes();
    if (typeof renderAnalytics === 'function') renderAnalytics();
    window.dispatchEvent(new CustomEvent('studyos:synced'));
    if (typeof showToast === 'function') {
      showToast(
        importedCount === 1
          ? 'Đã nhận đề thi thử từ Ngân hàng đề HSG Toán!'
          : `Đã nhận ${importedCount} đề thi thử từ Ngân hàng đề HSG Toán!`
      );
    }
  }
}

function hookSaveState() {
  const originalSave = window.saveState;
  if (typeof originalSave !== 'function') return;
  window.saveState = function () {
    originalSave();
    if (!isApplyingRemote) scheduleCloudPush();
  };
}

// ================= ĐỒNG BỘ NHẬT KÝ CUỐI NGÀY (journal_*) =================
const JRN_CHUNK_BYTES = 700 * 1024;
let jrnPushTimer = null;
let jrnApplying = false;
const jrnLastRemoteKey = { journal_settings: '', journal: '' };

function makeRemoteKey(doc) {
  if (!doc || typeof doc !== 'object') return '';
  return `${doc.clientId || ''}:${Number(doc.updatedAt) || 0}`;
}

function jrnBytes(v) { return new Blob([JSON.stringify(v)]).size; }

function jrnChunkItems(items) {
  const chunks = [];
  let cur = [];
  let size = 200;
  items.forEach(it => {
    const b = jrnBytes(it) + 2;
    if (cur.length && size + b > JRN_CHUNK_BYTES) {
      chunks.push(cur);
      cur = [];
      size = 200;
    }
    cur.push(it);
    size += b;
  });
  chunks.push(cur);
  return chunks;
}

async function jrnPushList(items) {
  const stamp = Date.now();
  const chunks = jrnChunkItems(items.map(sanitizeBridgePayload));
  const ops = chunks.map((arr, idx) => fbSdk.setDoc(
    getUserDocRef(idx === 0 ? 'journal' : `journal_c${idx}`),
    { items: arr, chunkCount: chunks.length, updatedAt: stamp, clientId: CLIENT_ID }
  ));
  await Promise.all(ops);
}

async function pushJournalToCloud() {
  const jrn = window.StudyOSJournal;
  if (!canSyncToCloud() || !jrn || typeof jrn.getSyncSnapshot !== 'function') return;
  const snap = jrn.getSyncSnapshot();
  const stamp = Date.now();
  try {
    const settingsPayload = sanitizeBridgePayload({
      settings: snap.settings,
      settingsUpdatedAt: snap.settingsUpdatedAt,
      tombstones: snap.tombstones,
      updatedAt: stamp,
      clientId: CLIENT_ID
    });
    if (isNativeBridgeMode()) {
      const results = await Promise.all([
        nativePushDoc('journal_settings', settingsPayload),
        nativePushChunkedList('journal', snap.items || [])
      ]);
      const firstErr = results.find(r => r && r.ok === false);
      if (firstErr) console.warn('Journal native push error:', firstErr.error || firstErr);
      return;
    }
    await Promise.all([
      fbSdk.setDoc(getUserDocRef('journal_settings'), settingsPayload),
      jrnPushList(snap.items || [])
    ]);
  } catch (err) {
    console.error('Journal push error:', err);
  }
}

function scheduleJournalPush() {
  if (!canSyncToCloud() || jrnApplying) return;
  clearTimeout(jrnPushTimer);
  jrnPushTimer = setTimeout(pushJournalToCloud, 900);
}

async function jrnReadList(mainData) {
  let items = Array.isArray(mainData?.items) ? mainData.items.slice() : [];
  const count = Math.min(Number(mainData?.chunkCount) || 1, 200);
  if (count > 1) {
    const rest = await Promise.all(
      Array.from({ length: count - 1 }, (_, i) => fbSdk.getDoc(getUserDocRef(`journal_c${i + 1}`)))
    );
    rest.forEach(sn => {
      if (sn.exists() && Array.isArray(sn.data().items)) items = items.concat(sn.data().items);
    });
  }
  return items;
}

async function applyRemoteJournal(parts) {
  const jrn = window.StudyOSJournal;
  if (!jrn || typeof jrn.mergeRemote !== 'function') return false;
  jrnApplying = true;
  try {
    return jrn.mergeRemote(parts);
  } finally {
    jrnApplying = false;
  }
}

async function startJournalSync() {
  const jrn = window.StudyOSJournal;
  if (!jrn || typeof jrn.mergeRemote !== 'function') return;
  const [setSnap, listSnap] = await Promise.all([
    fbSdk.getDoc(getUserDocRef('journal_settings')),
    fbSdk.getDoc(getUserDocRef('journal'))
  ]);
  const parts = {};
  if (setSnap.exists()) {
    const d = setSnap.data();
    jrnLastRemoteKey.journal_settings = makeRemoteKey(d);
    parts.settings = d.settings;
    parts.settingsUpdatedAt = d.settingsUpdatedAt;
    parts.tombstones = d.tombstones;
  }
  if (listSnap.exists()) {
    const ld = listSnap.data();
    jrnLastRemoteKey.journal = makeRemoteKey(ld);
    parts.items = await jrnReadList(ld);
  }
  await applyRemoteJournal(parts);

  const snap = jrn.getSyncSnapshot();
  if (snap.items.length || snap.settingsUpdatedAt || Object.keys(snap.tombstones).length) {
    pushJournalToCloud();
  }

  const listen = (name) => fbSdk.onSnapshot(getUserDocRef(name), async (sn) => {
    if (!sn.exists()) return;
    const d = sn.data();
    if (!d || d.clientId === CLIENT_ID) return;
    const remoteKey = makeRemoteKey(d);
    if (remoteKey && remoteKey === jrnLastRemoteKey[name]) return;
    jrnLastRemoteKey[name] = remoteKey;
    try {
      if (name === 'journal_settings') {
        await applyRemoteJournal({ settings: d.settings, settingsUpdatedAt: d.settingsUpdatedAt, tombstones: d.tombstones });
      } else {
        const items = await jrnReadList(d);
        await applyRemoteJournal({ items });
      }
      setSyncStatus('● Đã đồng bộ', 'ok');
    } catch (err) {
      console.error('Journal listen error:', err);
    }
  });
  unsubscribers.push(listen('journal_settings'), listen('journal'));
}

window.addEventListener('studyos:journal-changed', (e) => {
  if (e?.detail?.kind === 'remote') return;
  scheduleJournalPush();
  scheduleWidgetSnapshotPush();
});

// ================= ĐỒNG BỘ CÂU SAI & LƯU Ý ĐÃ TÁCH (exam_extracts*) =================
let examExtractsPushTimer = null;
let examExtractsApplying = false;
let examExtractsLastRemoteKey = '';

function doesLocalExamExtractsNeedPush(localSnap, remoteUnpacked) {
  if (!localSnap || typeof localSnap !== 'object') return false;
  const localItems = (localSnap.itemsByExamId && typeof localSnap.itemsByExamId === 'object') ? localSnap.itemsByExamId : {};
  const localTombs = (localSnap.tombstones && typeof localSnap.tombstones === 'object') ? localSnap.tombstones : {};
  const hasLocalData = Object.keys(localItems).length > 0 || Object.keys(localTombs).length > 0;
  if (!remoteUnpacked || typeof remoteUnpacked !== 'object') return hasLocalData;

  const remoteItems = (remoteUnpacked.itemsByExamId && typeof remoteUnpacked.itemsByExamId === 'object') ? remoteUnpacked.itemsByExamId : {};
  const remoteTombs = (remoteUnpacked.tombstones && typeof remoteUnpacked.tombstones === 'object') ? remoteUnpacked.tombstones : {};

  for (const [id, tsRaw] of Object.entries(localTombs)) {
    const lTs = Number(tsRaw) || 0;
    if (!id || lTs <= 0) continue;
    const rTs = Number(remoteTombs[id]) || 0;
    if (lTs > rTs) return true;
    const rItem = remoteItems[id];
    if (rItem && (Number(rItem.updatedAt) || 0) <= lTs) return true;
  }

  for (const [examId, lItem] of Object.entries(localItems)) {
    if (!examId || !lItem) continue;
    const lUpdated = Number(lItem.updatedAt) || 0;
    const rTombTs = Number(remoteTombs[examId]) || 0;
    if (rTombTs > 0 && lUpdated <= rTombTs) continue;
    const rItem = remoteItems[examId];
    if (!rItem || lUpdated > (Number(rItem.updatedAt) || 0)) return true;
  }

  return false;
}

async function pushExamExtractsToCloud() {
  const ep = window.StudyOSExamPapers;
  if (!canSyncToCloud() || !ep || typeof ep.getExtractsSyncSnapshot !== 'function') return;
  const snap = ep.getExtractsSyncSnapshot();
  const stamp = Date.now();
  const chunks = ep.packExtractsIntoChunks({ ...snap, updatedAt: stamp }, ep.MAX_CHUNK_BYTES);
  try {
    if (isNativeBridgeMode()) {
      const ops = chunks.map((ch, idx) => nativePushDoc(
        idx === 0 ? 'exam_extracts' : `exam_extracts_c${idx}`,
        sanitizeBridgePayload({ ...ch, updatedAt: stamp, clientId: CLIENT_ID })
      ));
      const results = await Promise.all(ops);
      const firstErr = results.find(r => r && r.ok === false);
      if (firstErr) console.warn('Exam extracts native push error:', firstErr.error || firstErr);
      return;
    }
    const ops = chunks.map((ch, idx) => fbSdk.setDoc(
      getUserDocRef(idx === 0 ? 'exam_extracts' : `exam_extracts_c${idx}`),
      sanitizeBridgePayload({ ...ch, updatedAt: stamp, clientId: CLIENT_ID })
    ));
    await Promise.all(ops);
  } catch (err) {
    console.error('Exam extracts push error:', err);
  }
}

function scheduleExamExtractsPush() {
  if (!canSyncToCloud() || examExtractsApplying) return;
  clearTimeout(examExtractsPushTimer);
  examExtractsPushTimer = setTimeout(pushExamExtractsToCloud, 900);
}

async function readExamExtractsDoc(mainData) {
  const ep = window.StudyOSExamPapers;
  if (!ep || !mainData) return null;
  const count = Math.min(Number(mainData?.chunkCount) || 1, 200);
  const extraDocs = [];
  if (count > 1) {
    const rest = await Promise.all(
      Array.from({ length: count - 1 }, (_, i) => fbSdk.getDoc(getUserDocRef(`exam_extracts_c${i + 1}`)))
    );
    rest.forEach((sn) => {
      if (sn.exists()) extraDocs.push(sn.data());
    });
  }
  return ep.unpackExtractsChunks(mainData, extraDocs);
}

async function applyRemoteExamExtracts(unpacked) {
  const ep = window.StudyOSExamPapers;
  if (!ep || typeof ep.mergeRemoteExtracts !== 'function' || !unpacked) return false;
  examExtractsApplying = true;
  try {
    return ep.mergeRemoteExtracts(unpacked);
  } finally {
    examExtractsApplying = false;
  }
}

async function startExamExtractsSync() {
  const ep = window.StudyOSExamPapers;
  if (!ep || typeof ep.mergeRemoteExtracts !== 'function') return;
  let unpacked = null;
  const mainSnap = await fbSdk.getDoc(getUserDocRef('exam_extracts'));
  if (mainSnap.exists()) {
    const d = mainSnap.data();
    examExtractsLastRemoteKey = makeRemoteKey(d);
    unpacked = await readExamExtractsDoc(d);
    await applyRemoteExamExtracts(unpacked);
  }

  const snap = ep.getExtractsSyncSnapshot();
  if (doesLocalExamExtractsNeedPush(snap, unpacked)) {
    pushExamExtractsToCloud();
  }

  const unsub = fbSdk.onSnapshot(getUserDocRef('exam_extracts'), async (sn) => {
    if (!sn.exists()) return;
    const d = sn.data();
    if (!d || d.clientId === CLIENT_ID) return;
    const remoteKey = makeRemoteKey(d);
    if (remoteKey && remoteKey === examExtractsLastRemoteKey) return;
    examExtractsLastRemoteKey = remoteKey;
    try {
      const remoteUnpacked = await readExamExtractsDoc(d);
      await applyRemoteExamExtracts(remoteUnpacked);
      setSyncStatus('● Đã đồng bộ', 'ok');
    } catch (err) {
      console.error('Exam extracts listen error:', err);
    }
  });
  unsubscribers.push(unsub);
}

window.addEventListener('studyos:exam-extracts-changed', (e) => {
  if (e?.detail?.kind === 'remote') return;
  scheduleExamExtractsPush();
});

// ================= ĐỒNG BỘ FLASHCARD THÔNG MINH (flashcards*) =================
let flashcardsPushTimer = null;
let flashcardsApplying = false;
let flashcardsLastRemoteKey = '';

function doesLocalFlashcardsNeedPush(localSnap, remoteUnpacked) {
  if (!localSnap || typeof localSnap !== 'object') return false;
  const localCards = Array.isArray(localSnap.cards) ? localSnap.cards : [];
  const localTombs = (localSnap.tombstones && typeof localSnap.tombstones === 'object') ? localSnap.tombstones : {};
  const localReviews = (localSnap.dailyReviews && typeof localSnap.dailyReviews === 'object') ? localSnap.dailyReviews : {};
  const localSettingsTs = Number(localSnap.settingsUpdatedAt) || 0;
  const hasLocalData = Boolean(
    localCards.length > 0 ||
    Object.keys(localTombs).length > 0 ||
    Object.keys(localReviews).length > 0 ||
    localSettingsTs > 0
  );
  if (!remoteUnpacked || typeof remoteUnpacked !== 'object') return hasLocalData;

  const remoteCardsById = new Map();
  const rCardsRaw = Array.isArray(remoteUnpacked.cards)
    ? remoteUnpacked.cards
    : (remoteUnpacked.cards && typeof remoteUnpacked.cards === 'object'
        ? Object.keys(remoteUnpacked.cards).map((k) => ({ ...remoteUnpacked.cards[k], id: remoteUnpacked.cards[k]?.id || k }))
        : []);
  rCardsRaw.forEach((c) => {
    if (c && c.id) remoteCardsById.set(String(c.id), c);
  });
  const remoteTombs = (remoteUnpacked.tombstones && typeof remoteUnpacked.tombstones === 'object') ? remoteUnpacked.tombstones : {};
  const remoteReviews = (remoteUnpacked.dailyReviews && typeof remoteUnpacked.dailyReviews === 'object') ? remoteUnpacked.dailyReviews : {};

  if (localSettingsTs > (Number(remoteUnpacked.settingsUpdatedAt) || 0)) return true;

  for (const [id, tsRaw] of Object.entries(localTombs)) {
    const lTs = Number(tsRaw) || 0;
    if (!id || lTs <= 0) continue;
    const rTs = Number(remoteTombs[id]) || 0;
    if (lTs > rTs) return true;
    const rCard = remoteCardsById.get(String(id));
    if (rCard && (Number(rCard.updatedAt) || 0) <= lTs) return true;
  }

  for (let i = 0; i < localCards.length; i++) {
    const lCard = localCards[i];
    if (!lCard || !lCard.id) continue;
    const id = String(lCard.id);
    const lUpdated = Number(lCard.updatedAt) || 0;
    const rTombTs = Number(remoteTombs[id]) || 0;
    if (rTombTs > 0 && lUpdated <= rTombTs) continue;
    const rCard = remoteCardsById.get(id);
    if (!rCard || lUpdated > (Number(rCard.updatedAt) || 0)) return true;
  }

  for (const [dayKey, lEntry] of Object.entries(localReviews)) {
    if (!lEntry || typeof lEntry !== 'object') continue;
    const rEntry = (remoteReviews[dayKey] && typeof remoteReviews[dayKey] === 'object') ? remoteReviews[dayKey] : {};
    if (
      (Number(lEntry.reviewed) || 0) > (Number(rEntry.reviewed) || 0) ||
      (Number(lEntry.again) || 0) > (Number(rEntry.again) || 0) ||
      (Number(lEntry.hard) || 0) > (Number(rEntry.hard) || 0) ||
      (Number(lEntry.good) || 0) > (Number(rEntry.good) || 0) ||
      (Number(lEntry.easy) || 0) > (Number(rEntry.easy) || 0)
    ) {
      return true;
    }
  }

  return false;
}

async function pushFlashcardsToCloud() {
  const fc = window.StudyOSFlashcards;
  if (!canSyncToCloud() || !fc || typeof fc.getSyncSnapshot !== 'function') return;
  const snap = fc.getSyncSnapshot();
  const stamp = Date.now();
  const chunks = fc.packIntoChunks({ ...snap, updatedAt: stamp }, fc.MAX_CHUNK_BYTES);
  try {
    if (isNativeBridgeMode()) {
      const ops = chunks.map((ch, idx) => nativePushDoc(
        idx === 0 ? 'flashcards' : `flashcards_c${idx}`,
        sanitizeBridgePayload({ ...ch, updatedAt: stamp, clientId: CLIENT_ID })
      ));
      const results = await Promise.all(ops);
      const firstErr = results.find(r => r && r.ok === false);
      if (firstErr) console.warn('Flashcards native push error:', firstErr.error || firstErr);
      return;
    }
    const ops = chunks.map((ch, idx) => fbSdk.setDoc(
      getUserDocRef(idx === 0 ? 'flashcards' : `flashcards_c${idx}`),
      sanitizeBridgePayload({ ...ch, updatedAt: stamp, clientId: CLIENT_ID })
    ));
    await Promise.all(ops);
  } catch (err) {
    console.error('Flashcards push error:', err);
  }
}

function scheduleFlashcardsPush() {
  if (!canSyncToCloud() || flashcardsApplying) return;
  clearTimeout(flashcardsPushTimer);
  flashcardsPushTimer = setTimeout(pushFlashcardsToCloud, 900);
}

async function readFlashcardsDoc(mainData) {
  const fc = window.StudyOSFlashcards;
  if (!fc || !mainData) return null;
  const count = Math.min(Number(mainData?.chunkCount) || 1, 200);
  const extraDocs = [];
  if (count > 1) {
    const rest = await Promise.all(
      Array.from({ length: count - 1 }, (_, i) => fbSdk.getDoc(getUserDocRef(`flashcards_c${i + 1}`)))
    );
    rest.forEach((sn) => {
      if (sn.exists()) extraDocs.push(sn.data());
    });
  }
  return fc.unpackChunks(mainData, extraDocs);
}

async function applyRemoteFlashcards(unpacked) {
  const fc = window.StudyOSFlashcards;
  if (!fc || typeof fc.mergeRemote !== 'function' || !unpacked) return false;
  flashcardsApplying = true;
  try {
    return fc.mergeRemote(unpacked);
  } finally {
    flashcardsApplying = false;
  }
}

async function startFlashcardsSync() {
  const fc = window.StudyOSFlashcards;
  if (!fc || typeof fc.mergeRemote !== 'function') return;
  let unpacked = null;
  const mainSnap = await fbSdk.getDoc(getUserDocRef('flashcards'));
  if (mainSnap.exists()) {
    const d = mainSnap.data();
    flashcardsLastRemoteKey = makeRemoteKey(d);
    unpacked = await readFlashcardsDoc(d);
    await applyRemoteFlashcards(unpacked);
  }

  const snap = fc.getSyncSnapshot();
  if (doesLocalFlashcardsNeedPush(snap, unpacked)) {
    pushFlashcardsToCloud();
  }

  const unsub = fbSdk.onSnapshot(getUserDocRef('flashcards'), async (sn) => {
    if (!sn.exists()) return;
    const d = sn.data();
    if (!d || d.clientId === CLIENT_ID) return;
    const remoteKey = makeRemoteKey(d);
    if (remoteKey && remoteKey === flashcardsLastRemoteKey) return;
    flashcardsLastRemoteKey = remoteKey;
    try {
      const remoteUnpacked = await readFlashcardsDoc(d);
      await applyRemoteFlashcards(remoteUnpacked);
      setSyncStatus('● Đã đồng bộ', 'ok');
    } catch (err) {
      console.error('Flashcards listen error:', err);
    }
  });
  unsubscribers.push(unsub);
}

window.addEventListener('studyos:flashcards-changed', (e) => {
  if (e?.detail?.kind === 'remote' || e?.detail?.reason === 'remote') return;
  scheduleFlashcardsPush();
});

function flushPendingCloudPushes() {
  if (!canSyncToCloud() || isApplyingRemote) return;
  if (pushTimer) {
    clearTimeout(pushTimer);
    pushTimer = null;
    pushAllToCloud(false);
  }
  if (jrnPushTimer) {
    clearTimeout(jrnPushTimer);
    jrnPushTimer = null;
    pushJournalToCloud();
  }
  if (examExtractsPushTimer) {
    clearTimeout(examExtractsPushTimer);
    examExtractsPushTimer = null;
    pushExamExtractsToCloud();
  }
  if (flashcardsPushTimer) {
    clearTimeout(flashcardsPushTimer);
    flashcardsPushTimer = null;
    pushFlashcardsToCloud();
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    flushPendingCloudPushes();
  }
});
window.addEventListener('pagehide', flushPendingCloudPushes);

window.addEventListener('studyos:mastery-changed', () => {
  scheduleWidgetSnapshotPush();
});

window.addEventListener('studyos:widget-settings-changed', () => {
  scheduleWidgetSnapshotPush();
});

// ================= WIDGET SNAPSHOT & CLOUD AUTH PAIRING (PHASE 4) =================
let widgetSnapshotTimer = null;

async function pushWidgetSnapshotToCloud(showDoneToast = false) {
  if (!canSyncToCloud() || isApplyingRemote) return false;
  if (!window.StudyOSWidgetBridge || typeof window.StudyOSWidgetBridge.buildWidgetSnapshot !== 'function') {
    return false;
  }
  try {
    const snapshot = window.StudyOSWidgetBridge.buildWidgetSnapshot();
    const payload = sanitizeBridgePayload({
      ...snapshot,
      clientId: CLIENT_ID
    });
    if (isNativeBridgeMode()) {
      const res = await nativePushDoc('widget_snapshot', payload);
      if (showDoneToast && typeof showToast === 'function') {
        showToast(res?.ok ? 'Đã đồng bộ dữ liệu Widget Android!' : (res?.error || 'Không thể đồng bộ Widget.'));
      }
      return Boolean(res?.ok);
    }
    await fbSdk.setDoc(getUserDocRef('widget_snapshot'), payload);
    if (showDoneToast && typeof showToast === 'function') {
      showToast('Đã đẩy dữ liệu Widget Android lên đám mây!');
    }
    return true;
  } catch (err) {
    console.error('Widget snapshot push error:', err);
    if (showDoneToast && typeof showToast === 'function') {
      showToast('Không thể đẩy dữ liệu Widget. Kiểm tra kết nối mạng.');
    }
    return false;
  }
}

function scheduleWidgetSnapshotPush() {
  if (!canSyncToCloud() || isApplyingRemote) return;
  clearTimeout(widgetSnapshotTimer);
  widgetSnapshotTimer = setTimeout(() => {
    pushWidgetSnapshotToCloud(false);
  }, 1200);
}

function encodeBase64UrlUtf8(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

const isAndroidAuthMode = (() => {
  try {
    return new URLSearchParams(window.location.search).get('androidAuth') === '1';
  } catch {
    return false;
  }
})();

let androidAuthAutoRedirected = false;
let androidAuthDismissed = false;

function getAndroidPairingUri() {
  const payload = window.StudyOSCloudAuth?.getPairingPayload?.();
  return payload ? `studyos://pair?payload=${encodeURIComponent(payload)}` : null;
}

function escapeBannerHtml(str) {
  if (typeof window.escapeHtml === 'function') return window.escapeHtml(str);
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderAndroidAuthBanner() {
  const existing = document.getElementById('android-auth-banner');
  if (!isAndroidAuthMode || androidAuthDismissed) {
    existing?.remove();
    return;
  }

  let banner = existing;
  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'android-auth-banner';
    banner.className = 'android-auth-banner';
    banner.setAttribute('role', 'region');
    banner.setAttribute('aria-label', 'Ghép nối App StudyOS Android');
    document.body.appendChild(banner);
  }

  if (!currentUser) {
    banner.innerHTML = `
      <div class="aa-banner-head">
        <div class="aa-banner-title">📱 Kết nối App StudyOS Android</div>
        <button type="button" class="btn-icon aa-close-btn" id="btn-aa-close" aria-label="Đóng">✕</button>
      </div>
      <p class="aa-banner-desc">
        Đăng nhập tài khoản Google của bạn để tự động ghép nối &amp; đồng bộ 2 chiều với Widget và App StudyOS Android.
      </p>
      <div class="aa-banner-actions">
        <button type="button" class="btn-primary aa-main-btn" id="btn-aa-signin">
          🔐 Đăng nhập Google để ghép nối App Android
        </button>
      </div>
    `;
    document.getElementById('btn-aa-close')?.addEventListener('click', () => {
      androidAuthDismissed = true;
      banner.remove();
    });
    document.getElementById('btn-aa-signin')?.addEventListener('click', () => {
      handleSignIn();
    });
    return;
  }

  const payload = window.StudyOSCloudAuth?.getPairingPayload?.();
  const pairUri = payload ? `studyos://pair?payload=${encodeURIComponent(payload)}` : null;
  const userLabel = currentUser.email || currentUser.displayName || currentUser.uid || 'Tài khoản Google';

  banner.innerHTML = `
    <div class="aa-banner-head">
      <div class="aa-banner-title">${pairUri ? '✅ Sẵn sàng quay lại App StudyOS Android' : '⚠ Chưa tạo được mã ghép nối'}</div>
      <button type="button" class="btn-icon aa-close-btn" id="btn-aa-close" aria-label="Đóng">✕</button>
    </div>
    <p class="aa-banner-desc">
      Đã đăng nhập: <strong>${escapeBannerHtml(userLabel)}</strong>.
      ${pairUri
        ? 'Nếu trình duyệt không tự mở lại App, hãy bấm nút bên dưới hoặc sao chép mã dự phòng.'
        : 'Hãy thử đăng xuất rồi đăng nhập lại Google để cấp lại phiên ghép nối.'}
    </p>
    ${pairUri ? `
      <div class="aa-banner-actions">
        <button type="button" class="btn-primary aa-main-btn" id="btn-aa-return">
          📲 Quay lại App StudyOS Android
        </button>
        <button type="button" class="btn-ghost aa-copy-btn" id="btn-aa-copy">
          📋 Sao chép mã dự phòng
        </button>
      </div>
    ` : ''}
  `;

  document.getElementById('btn-aa-close')?.addEventListener('click', () => {
    androidAuthDismissed = true;
    banner.remove();
  });

  if (pairUri) {
    document.getElementById('btn-aa-return')?.addEventListener('click', () => {
      pushWidgetSnapshotToCloud(false);
      window.location.href = pairUri;
    });

    document.getElementById('btn-aa-copy')?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(payload);
        if (typeof showToast === 'function') {
          showToast('Đã sao chép mã kết nối dự phòng!');
        }
      } catch {
        window.prompt('Sao chép mã kết nối dự phòng dưới đây:', payload);
      }
    });

    if (!androidAuthAutoRedirected) {
      androidAuthAutoRedirected = true;
      pushWidgetSnapshotToCloud(false);
      setTimeout(() => {
        try {
          window.location.href = pairUri;
        } catch {}
      }, 350);
    }
  }
}

window.StudyOSCloudAuth = {
  isInNativeApp() {
    return isNativeBridgeMode();
  },
  isSignedIn() {
    if (isNativeBridgeMode()) return Boolean(nativeAuthInfo && nativeAuthInfo.paired);
    return Boolean(currentUser);
  },
  isAndroidAuthMode() {
    return isAndroidAuthMode;
  },
  getUserSummary() {
    if (isNativeBridgeMode()) {
      if (!nativeAuthInfo || !nativeAuthInfo.paired) return null;
      return {
        uid: nativeAuthInfo.uid || '',
        email: nativeAuthInfo.email || '',
        displayName: nativeAuthInfo.displayName || ''
      };
    }
    if (!currentUser) return null;
    return {
      uid: currentUser.uid || '',
      email: currentUser.email || '',
      displayName: currentUser.displayName || ''
    };
  },
  getPairingPayload() {
    if (isNativeBridgeMode()) return null;
    // TUYỆT ĐỐI chỉ đọc refreshToken trong RAM lúc người dùng bấm kết nối, không lưu vào localStorage/state/.json/Firestore
    if (!currentUser || !currentUser.refreshToken) return null;
    const raw = {
      uid: currentUser.uid,
      email: currentUser.email || '',
      rt: currentUser.refreshToken,
      apiKey: firebaseConfig.apiKey,
      projectId: firebaseConfig.projectId
    };
    return encodeBase64UrlUtf8(JSON.stringify(raw));
  },
  getPairingUri() {
    if (isNativeBridgeMode()) return null;
    return getAndroidPairingUri();
  },
  pushWidgetSnapshotNow(showDoneToast = true) {
    return pushWidgetSnapshotToCloud(showDoneToast);
  },
  triggerSignIn() {
    return handleSignIn();
  }
};

function applyNativeAuthUi(info) {
  const outBox = document.getElementById('sync-logged-out');
  const inBox = document.getElementById('sync-logged-in');
  const signInBtn = document.getElementById('btn-google-signin');
  const signOutBtn = document.getElementById('btn-google-signout');

  if (info && info.paired) {
    outBox?.classList.add('hidden');
    inBox?.classList.remove('hidden');
    const av = document.getElementById('sync-user-avatar');
    if (av) {
      av.src = '';
      av.style.display = 'none';
    }
    const nm = document.getElementById('sync-user-name');
    if (nm) nm.textContent = info.displayName || info.email || 'StudyOS Android';
    const em = document.getElementById('sync-user-email');
    if (em) em.textContent = info.email || info.uid || '';
    if (signOutBtn) signOutBtn.textContent = '⚙ Cài đặt';
  } else {
    outBox?.classList.remove('hidden');
    inBox?.classList.add('hidden');
    if (signInBtn) signInBtn.textContent = '🔐 Đăng nhập Google 1 chạm';
    setSyncStatus('Chưa ghép nối', 'muted');
  }
}

window.__onStudyOSNativeAuthChanged = function (authPayload) {
  try {
    const wasPaired = Boolean(nativeAuthInfo && nativeAuthInfo.paired);
    const parsed = typeof authPayload === 'string' ? JSON.parse(authPayload) : authPayload;
    nativeAuthInfo = parsed && typeof parsed === 'object'
      ? {
          paired: Boolean(parsed.paired),
          uid: String(parsed.uid || ''),
          email: String(parsed.email || ''),
          displayName: String(parsed.displayName || '')
        }
      : readNativeAuthInfo();
    applyNativeAuthUi(nativeAuthInfo);
    window.dispatchEvent(new CustomEvent('studyos:auth-changed', {
      detail: { signedIn: Boolean(nativeAuthInfo?.paired), androidAuth: false, nativeApp: true }
    }));
    if (!wasPaired && nativeAuthInfo?.paired) {
      nativePullAllDocs();
    }
  } catch (err) {
    console.warn('Native auth change handler error:', err);
  }
};

window.__onStudyOSNativeResumeSync = function () {
  if (
    isNativeBridgeMode() &&
    canSyncToCloud() &&
    !pushTimer &&
    !jrnPushTimer &&
    !examExtractsPushTimer &&
    !flashcardsPushTimer &&
    !isApplyingRemote &&
    !nativePullInFlight
  ) {
    nativePullAllDocs(false);
  }
};

function ensureViewportMetaTag() {
  let meta = document.querySelector('meta[name="viewport"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'viewport';
    document.head?.appendChild(meta);
  }
  return meta;
}

function updateNativeDesktopModeButtonUi(desktopEnabled) {
  const btn = document.getElementById('btn-native-desktop-mode');
  if (!btn) return;
  const active = Boolean(desktopEnabled);
  btn.classList.toggle('is-desktop-active', active);
  btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  btn.textContent = active
    ? '📱 Quay về giao diện điện thoại'
    : '🖥 Xem kiểu máy tính (PC)';
}

window.__applyStudyOSViewportMode = function (
  desktopEnabled,
  desktopWidthPx = 1120,
  initScale = 0.32,
  showNotice = false
) {
  const enabled = Boolean(desktopEnabled);
  const safeWidth = Math.max(980, Math.min(1440, Number(desktopWidthPx) || 1120));
  const rawScale = Number(initScale);
  const safeScale = Number.isFinite(rawScale) ? Math.max(0.25, Math.min(1.0, rawScale)) : 0.32;
  const meta = ensureViewportMetaTag();

  if (enabled) {
    document.body.classList.remove('mobile-menu-open');
    document.body.classList.add('android-desktop-mode');
    meta.setAttribute(
      'content',
      `width=${safeWidth}, initial-scale=${safeScale.toFixed(3)}, minimum-scale=0.25, maximum-scale=3.0, user-scalable=yes`
    );
  } else {
    document.body.classList.remove('android-desktop-mode');
    meta.setAttribute(
      'content',
      'width=device-width, initial-scale=1.0, minimum-scale=1.0, maximum-scale=1.0, user-scalable=no'
    );
    requestAnimationFrame(() => {
      if (!document.body.classList.contains('android-desktop-mode')) {
        meta.setAttribute('content', 'width=device-width, initial-scale=1.0');
      }
    });
  }

  updateNativeDesktopModeButtonUi(enabled);

  setTimeout(() => {
    window.dispatchEvent(new Event('resize'));
    window.StudyOSMotion?.refreshAllSlidingPills?.(true);
    const calView = document.getElementById('view-calendar');
    if (calView && calView.classList.contains('active') && typeof window.renderCalendar === 'function') {
      window.renderCalendar();
    }
  }, 90);

  if (showNotice && typeof showToast === 'function') {
    showToast(
      enabled
        ? 'Đã bật chế độ Xem kiểu máy tính (chụm 2 ngón để zoom)'
        : 'Đã chuyển về giao diện chuẩn điện thoại'
    );
  }
};

function injectNativeDisplayModeButton() {
  // Đã chuyển vào Modal Cài đặt trung tâm (#modal-settings-hub)
}

// ================= GIAO DIỆN MOBILE: CHỈ DÙNG NÚT ☰ GÓC TRÊN TRÁI =================
function initMobileNavigation() {
  if (document.getElementById('mobile-menu-fab')) return;

  const backdrop = document.createElement('div');
  backdrop.id = 'mobile-sidebar-backdrop';
  backdrop.className = 'mobile-sidebar-backdrop';
  backdrop.addEventListener('click', () => {
    document.body.classList.remove('mobile-menu-open');
  });
  document.body.appendChild(backdrop);

  const menuBtn = document.createElement('button');
  menuBtn.id = 'mobile-menu-fab';
  menuBtn.className = 'mobile-menu-fab';
  menuBtn.title = 'Mở menu chức năng';
  menuBtn.innerHTML = '☰';
  menuBtn.addEventListener('click', () => {
    document.body.classList.toggle('mobile-menu-open');
  });
  document.body.appendChild(menuBtn);

  const syncMenuFabVisibility = (tabName) => {
    menuBtn.classList.toggle('hidden', tabName === 'pomodoro');
  };
  window.__syncMobileMenuFab = syncMenuFabVisibility;
  const activeViewId = document.querySelector('.view.active')?.id || '';
  if (activeViewId.startsWith('view-')) {
    syncMenuFabVisibility(activeViewId.slice(5));
  }

  document.querySelector('.nav-menu')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.nav-item');
    if (!btn) return;
    document.body.classList.remove('mobile-menu-open');
    syncMenuFabVisibility(btn.dataset.tab);
  });

  document.addEventListener('click', (e) => {
    if (window.innerWidth <= 960 && e.target.closest('#btn-pomo-toggle-sidebar')) {
      document.body.classList.toggle('mobile-menu-open');
    }
  });
}

// ================= ĐỒNG BỘ CUỘN NGANG LỊCH TUẦN TRÊN ĐIỆN THOẠI =================
function initMobileCalendarSync() {
  const daysHeader = document.getElementById('cal-days-header');
  const goalsRow = document.getElementById('cal-goals-row');
  const gridScroll = document.getElementById('cal-grid-scroll');
  if (!daysHeader || !goalsRow || !gridScroll) return;

  const targets = [daysHeader, goalsRow, gridScroll];
  let activeSource = null;

  targets.forEach(src => {
    src.addEventListener('scroll', () => {
      if (activeSource && activeSource !== src) return;
      activeSource = src;
      const left = src.scrollLeft;
      targets.forEach(dst => {
        if (dst !== src && dst.scrollLeft !== left) {
          dst.scrollLeft = left;
        }
      });
      requestAnimationFrame(() => {
        activeSource = null;
      });
    }, { passive: true });
  });

  if (window.innerWidth <= 960) {
    setTimeout(() => {
      const wrapper = document.querySelector('#view-calendar .calendar-wrapper');
      const viewMode = wrapper?.dataset?.calView || 'week';
      if (viewMode !== 'week') {
        gridScroll.scrollLeft = 0;
        daysHeader.scrollLeft = 0;
        goalsRow.scrollLeft = 0;
        return;
      }
      const todayCol = gridScroll.querySelector('.cal-col.today-col');
      if (todayCol) {
        const targetLeft = Math.max(0, todayCol.offsetLeft - 48);
        gridScroll.scrollLeft = targetLeft;
        daysHeader.scrollLeft = targetLeft;
        goalsRow.scrollLeft = targetLeft;
      }
    }, 180);
  }
}

// ================= KHỞI CHẠY =================
async function initSyncModule() {
  injectSyncPanel();
  hookSaveState();
  initMobileNavigation();
  initMobileCalendarSync();
  window.StudyOSHsgSetsSync?.init?.();

  if (isNativeBridgeMode()) {
    injectNativeDisplayModeButton();
    const info = readNativeAuthInfo();
    applyNativeAuthUi(info);
    window.dispatchEvent(new CustomEvent('studyos:auth-changed', {
      detail: { signedIn: Boolean(info?.paired), androidAuth: false, nativeApp: true }
    }));
    await nativePullAllDocs();
    return;
  }

  if (isAndroidAuthMode) {
    renderAndroidAuthBanner();
  }

  if (!isConfigured) {
    setSyncStatus('Chưa cấu hình', 'muted');
    return;
  }

  try {
    const sdk = await loadFirebaseSdk();
    const app = sdk.initializeApp(firebaseConfig);
    auth = sdk.getAuth(app);
    db = sdk.getFirestore(app);
  } catch (err) {
    console.error('Load Firebase SDK error:', err);
    setSyncStatus('Ngoại tuyến', 'muted');
    return;
  }

  fbSdk.getRedirectResult(auth).catch(() => {});

  fbSdk.onAuthStateChanged(auth, (user) => {
    currentUser = user;
    const outBox = document.getElementById('sync-logged-out');
    const inBox = document.getElementById('sync-logged-in');

    if (user) {
      outBox?.classList.add('hidden');
      inBox?.classList.remove('hidden');
      const av = document.getElementById('sync-user-avatar');
      if (av) {
        av.src = user.photoURL || '';
        av.style.display = user.photoURL ? '' : 'none';
      }
      const nm = document.getElementById('sync-user-name');
      if (nm) nm.textContent = user.displayName || 'Tài khoản Google';
      const em = document.getElementById('sync-user-email');
      if (em) em.textContent = user.email || '';
      startCloudSync();
    } else {
      stopCloudListeners();
      outBox?.classList.remove('hidden');
      inBox?.classList.add('hidden');
      setSyncStatus('Chưa đăng nhập', 'muted');
    }
    if (isAndroidAuthMode) {
      renderAndroidAuthBanner();
    }
    window.dispatchEvent(new CustomEvent('studyos:auth-changed', { detail: { signedIn: Boolean(user), androidAuth: isAndroidAuthMode } }));
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initSyncModule);
} else {
  initSyncModule();
}
