/* ============================================================================
   StudyOS 2027 — Firebase Real-Time Sync (Firestore + Google Auth) & Mobile Shell
============================================================================ */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  onSnapshot
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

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

let auth = null;
let db = null;
let currentUser = null;
let unsubscribers = [];
let pushTimer = null;
let isApplyingRemote = false;

const isConfigured =
  firebaseConfig.apiKey &&
  !firebaseConfig.apiKey.includes('DAN_API_KEY');

if (isConfigured) {
  const app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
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
  document.getElementById('btn-sync-now').addEventListener('click', () => {
    if (!currentUser) return;
    pushAllToCloud(true);
    pushFinanceToCloud();
    pushJournalToCloud();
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
  if (!isConfigured || !auth) {
    showToast('Bạn chưa dán firebaseConfig vào đầu file sync.js!');
    return;
  }
  const provider = new GoogleAuthProvider();
  try {
    setSyncStatus('Đang đăng nhập...', 'syncing');
    await signInWithPopup(auth, provider);
  } catch (err) {
    if (err.code === 'auth/popup-blocked' || err.code === 'auth/popup-closed-by-user') {
      try {
        await signInWithRedirect(auth, provider);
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
  if (!auth) return;
  const ok = await askConfirm({
    title: 'Đăng xuất tài khoản Google?',
    message: 'Dữ liệu hiện tại vẫn được giữ trên máy này nhưng sẽ tạm ngừng đồng bộ cho đến khi bạn đăng nhập lại.',
    confirmText: 'Đăng xuất'
  });
  if (!ok) return;
  stopCloudListeners();
  await signOut(auth);
  showToast('Đã đăng xuất.');
}

// ================= CHIA GÓI DỮ LIỆU & ĐỒNG BỘ 2 CHIỀU =================
function getUserDocRef(section) {
  return doc(db, 'users', currentUser.uid, 'studyos', section);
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

async function pushAllToCloud(showDoneToast = false) {
  if (!currentUser || !db || isApplyingRemote) return;
  try {
    setSyncStatus('↻ Đang đồng bộ...', 'syncing');
    const ops = [
      setDoc(getUserDocRef('calendar'), buildCalendarPayload()),
      setDoc(getUserDocRef('exams'), buildExamsPayload()),
      setDoc(getUserDocRef('pomodoro'), buildPomoPayload()),
      setDoc(getUserDocRef('mastery'), buildMasteryPayload()),
      setDoc(getUserDocRef('resources'), buildResourcesPayload())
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
        setDoc(getUserDocRef('studyos_hsg_sets_bridge'), bridgePayload).then(() => {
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
  if (!currentUser || !db || isApplyingRemote) return;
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
}

let lastAppliedHsgMetaStamp = 0;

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
      getDoc(getUserDocRef('calendar')),
      getDoc(getUserDocRef('exams')),
      getDoc(getUserDocRef('pomodoro')),
      getDoc(getUserDocRef('mastery')),
      getDoc(getUserDocRef('resources')),
      getDoc(getUserDocRef('hsg_progress')),
      getDoc(getUserDocRef('hsg_exam_inbox')),
      getDoc(getUserDocRef('hsg_exam_sets_meta')),
      getDoc(getUserDocRef('studyos_hsg_sets_bridge'))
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
        setDoc(getUserDocRef('resources'), buildResourcesPayload()).catch(() => {});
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

    const listenDoc = (name, applyFn) => onSnapshot(getUserDocRef(name), (snap) => {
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

    const unsubHsgProg = onSnapshot(getUserDocRef('hsg_progress'), (snap) => {
      if (!snap.exists()) return;
      applyRemoteHsgProgress(snap.data());
    });

    const unsubHsgInbox = onSnapshot(getUserDocRef('hsg_exam_inbox'), (snap) => {
      if (!snap.exists()) return;
      processHsgExamInbox(snap.data());
    });

    const unsubHsgMeta = onSnapshot(getUserDocRef('hsg_exam_sets_meta'), (snap) => {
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

    const unsubWidgetActions = onSnapshot(getUserDocRef('widget_actions'), (snap) => {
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
      await startFinanceSync();
    } catch (err) {
      console.error('Finance sync start error:', err);
    }

    try {
      await startJournalSync();
    } catch (err) {
      console.error('Journal sync start error:', err);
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
    if (currentUser && db) {
      Promise.all([
        setDoc(getUserDocRef('exams'), buildExamsPayload()),
        setDoc(getUserDocRef('calendar'), buildCalendarPayload())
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

// ================= ĐỒNG BỘ CHI TIÊU 4 NGĂN (finance_*) =================
const FIN_CHUNK_BYTES = 700 * 1024;
let finPushTimer = null;
let finApplying = false;
const finLastStamp = { finance_settings: 0, finance_incomes: 0, finance_expenses: 0 };

function finBytes(v) { return new Blob([JSON.stringify(v)]).size; }

function finChunkItems(items) {
  const chunks = [];
  let cur = [];
  let size = 200;
  items.forEach(it => {
    const b = finBytes(it) + 2;
    if (cur.length && size + b > FIN_CHUNK_BYTES) { chunks.push(cur); cur = []; size = 200; }
    cur.push(it);
    size += b;
  });
  chunks.push(cur);
  return chunks;
}

async function finPushList(name, items) {
  const stamp = Date.now();
  const chunks = finChunkItems(items.map(sanitizeBridgePayload));
  const ops = chunks.map((arr, idx) => setDoc(
    getUserDocRef(idx === 0 ? name : `${name}_c${idx}`),
    { items: arr, chunkCount: chunks.length, updatedAt: stamp, clientId: CLIENT_ID }
  ));
  finLastStamp[name] = stamp;
  await Promise.all(ops);
}

async function pushFinanceToCloud() {
  const fin = window.StudyOSFinance;
  if (!currentUser || !db || !fin || typeof fin.getSyncSnapshot !== 'function') return;
  const snap = fin.getSyncSnapshot();
  const stamp = Date.now();
  finLastStamp.finance_settings = stamp;
  try {
    await Promise.all([
      setDoc(getUserDocRef('finance_settings'), sanitizeBridgePayload({
        settings: snap.settings,
        settingsUpdatedAt: snap.settingsUpdatedAt,
        tombstones: snap.tombstones,
        updatedAt: stamp,
        clientId: CLIENT_ID
      })),
      finPushList('finance_incomes', snap.incomes),
      finPushList('finance_expenses', snap.expenses)
    ]);
  } catch (err) {
    console.error('Finance push error:', err);
  }
}

function scheduleFinancePush() {
  if (!currentUser || !db || finApplying) return;
  clearTimeout(finPushTimer);
  finPushTimer = setTimeout(pushFinanceToCloud, 900);
}

async function finReadList(name, mainData) {
  let items = Array.isArray(mainData?.items) ? mainData.items.slice() : [];
  const count = Math.min(Number(mainData?.chunkCount) || 1, 200);
  if (count > 1) {
    const rest = await Promise.all(
      Array.from({ length: count - 1 }, (_, i) => getDoc(getUserDocRef(`${name}_c${i + 1}`)))
    );
    rest.forEach(sn => { if (sn.exists() && Array.isArray(sn.data().items)) items = items.concat(sn.data().items); });
  }
  return items;
}

async function applyRemoteFinance(parts) {
  const fin = window.StudyOSFinance;
  if (!fin || typeof fin.mergeRemote !== 'function') return false;
  finApplying = true;
  try {
    return fin.mergeRemote(parts);
  } finally {
    finApplying = false;
  }
}

async function startFinanceSync() {
  const fin = window.StudyOSFinance;
  if (!fin || typeof fin.mergeRemote !== 'function') return;
  const [setSnap, incSnap, expSnap] = await Promise.all([
    getDoc(getUserDocRef('finance_settings')),
    getDoc(getUserDocRef('finance_incomes')),
    getDoc(getUserDocRef('finance_expenses'))
  ]);
  const parts = {};
  if (setSnap.exists()) {
    const d = setSnap.data();
    finLastStamp.finance_settings = Number(d.updatedAt) || 0;
    parts.settings = d.settings; parts.settingsUpdatedAt = d.settingsUpdatedAt; parts.tombstones = d.tombstones;
  }
  if (incSnap.exists()) {
    finLastStamp.finance_incomes = Number(incSnap.data().updatedAt) || 0;
    parts.incomes = await finReadList('finance_incomes', incSnap.data());
  }
  if (expSnap.exists()) {
    finLastStamp.finance_expenses = Number(expSnap.data().updatedAt) || 0;
    parts.expenses = await finReadList('finance_expenses', expSnap.data());
  }
  await applyRemoteFinance(parts);
  const snap = fin.getSyncSnapshot();
  if (snap.incomes.length || snap.expenses.length || snap.settingsUpdatedAt || Object.keys(snap.tombstones).length) {
    pushFinanceToCloud();
  }

  const listen = (name) => onSnapshot(getUserDocRef(name), async (sn) => {
    if (!sn.exists()) return;
    const d = sn.data();
    if (!d || d.clientId === CLIENT_ID) return;
    const stamp = Number(d.updatedAt) || 0;
    if (stamp > 0 && stamp <= finLastStamp[name]) return;
    finLastStamp[name] = stamp || Date.now();
    try {
      if (name === 'finance_settings') {
        await applyRemoteFinance({ settings: d.settings, settingsUpdatedAt: d.settingsUpdatedAt, tombstones: d.tombstones });
      } else {
        const items = await finReadList(name, d);
        await applyRemoteFinance(name === 'finance_incomes' ? { incomes: items } : { expenses: items });
      }
      setSyncStatus('● Đã đồng bộ', 'ok');
    } catch (err) {
      console.error('Finance listen error:', err);
    }
  });
  unsubscribers.push(listen('finance_settings'), listen('finance_incomes'), listen('finance_expenses'));
}

window.addEventListener('studyos:finance-changed', (e) => {
  if (e?.detail?.kind === 'remote') return;
  scheduleFinancePush();
});

// ================= ĐỒNG BỘ NHẬT KÝ CUỐI NGÀY (journal_*) =================
const JRN_CHUNK_BYTES = 700 * 1024;
let jrnPushTimer = null;
let jrnApplying = false;
const jrnLastStamp = { journal_settings: 0, journal: 0 };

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
  const ops = chunks.map((arr, idx) => setDoc(
    getUserDocRef(idx === 0 ? 'journal' : `journal_c${idx}`),
    { items: arr, chunkCount: chunks.length, updatedAt: stamp, clientId: CLIENT_ID }
  ));
  jrnLastStamp.journal = stamp;
  await Promise.all(ops);
}

async function pushJournalToCloud() {
  const jrn = window.StudyOSJournal;
  if (!currentUser || !db || !jrn || typeof jrn.getSyncSnapshot !== 'function') return;
  const snap = jrn.getSyncSnapshot();
  const stamp = Date.now();
  jrnLastStamp.journal_settings = stamp;
  try {
    await Promise.all([
      setDoc(getUserDocRef('journal_settings'), sanitizeBridgePayload({
        settings: snap.settings,
        settingsUpdatedAt: snap.settingsUpdatedAt,
        tombstones: snap.tombstones,
        updatedAt: stamp,
        clientId: CLIENT_ID
      })),
      jrnPushList(snap.items || [])
    ]);
  } catch (err) {
    console.error('Journal push error:', err);
  }
}

function scheduleJournalPush() {
  if (!currentUser || !db || jrnApplying) return;
  clearTimeout(jrnPushTimer);
  jrnPushTimer = setTimeout(pushJournalToCloud, 900);
}

async function jrnReadList(mainData) {
  let items = Array.isArray(mainData?.items) ? mainData.items.slice() : [];
  const count = Math.min(Number(mainData?.chunkCount) || 1, 200);
  if (count > 1) {
    const rest = await Promise.all(
      Array.from({ length: count - 1 }, (_, i) => getDoc(getUserDocRef(`journal_c${i + 1}`)))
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
    getDoc(getUserDocRef('journal_settings')),
    getDoc(getUserDocRef('journal'))
  ]);
  const parts = {};
  if (setSnap.exists()) {
    const d = setSnap.data();
    jrnLastStamp.journal_settings = Number(d.updatedAt) || 0;
    parts.settings = d.settings;
    parts.settingsUpdatedAt = d.settingsUpdatedAt;
    parts.tombstones = d.tombstones;
  }
  if (listSnap.exists()) {
    jrnLastStamp.journal = Number(listSnap.data().updatedAt) || 0;
    parts.items = await jrnReadList(listSnap.data());
  }
  await applyRemoteJournal(parts);

  const snap = jrn.getSyncSnapshot();
  if (snap.items.length || snap.settingsUpdatedAt || Object.keys(snap.tombstones).length) {
    pushJournalToCloud();
  }

  const listen = (name) => onSnapshot(getUserDocRef(name), async (sn) => {
    if (!sn.exists()) return;
    const d = sn.data();
    if (!d || d.clientId === CLIENT_ID) return;
    const stamp = Number(d.updatedAt) || 0;
    if (stamp > 0 && stamp <= jrnLastStamp[name]) return;
    jrnLastStamp[name] = stamp || Date.now();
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

window.addEventListener('studyos:mastery-changed', () => {
  scheduleWidgetSnapshotPush();
});

window.addEventListener('studyos:widget-settings-changed', () => {
  scheduleWidgetSnapshotPush();
});

// ================= WIDGET SNAPSHOT & CLOUD AUTH PAIRING (PHASE 4) =================
let widgetSnapshotTimer = null;

async function pushWidgetSnapshotToCloud(showDoneToast = false) {
  if (!currentUser || !db || isApplyingRemote) return false;
  if (!window.StudyOSWidgetBridge || typeof window.StudyOSWidgetBridge.buildWidgetSnapshot !== 'function') {
    return false;
  }
  try {
    const snapshot = window.StudyOSWidgetBridge.buildWidgetSnapshot();
    const payload = sanitizeBridgePayload({
      ...snapshot,
      clientId: CLIENT_ID
    });
    await setDoc(getUserDocRef('widget_snapshot'), payload);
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
  if (!currentUser || !db || isApplyingRemote) return;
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
  isSignedIn() {
    return Boolean(currentUser);
  },
  isAndroidAuthMode() {
    return isAndroidAuthMode;
  },
  getUserSummary() {
    if (!currentUser) return null;
    return {
      uid: currentUser.uid || '',
      email: currentUser.email || '',
      displayName: currentUser.displayName || ''
    };
  },
  getPairingPayload() {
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
    return getAndroidPairingUri();
  },
  pushWidgetSnapshotNow(showDoneToast = true) {
    return pushWidgetSnapshotToCloud(showDoneToast);
  },
  triggerSignIn() {
    return handleSignIn();
  }
};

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
function initSyncModule() {
  injectSyncPanel();
  hookSaveState();
  initMobileNavigation();
  initMobileCalendarSync();
  window.StudyOSHsgSetsSync?.init?.();
  if (isAndroidAuthMode) {
    renderAndroidAuthBanner();
  }

  if (!isConfigured || !auth) {
    setSyncStatus('Chưa cấu hình', 'muted');
    return;
  }

  getRedirectResult(auth).catch(() => {});

  onAuthStateChanged(auth, (user) => {
    currentUser = user;
    const outBox = document.getElementById('sync-logged-out');
    const inBox = document.getElementById('sync-logged-in');

    if (user) {
      outBox?.classList.add('hidden');
      inBox?.classList.remove('hidden');
      const av = document.getElementById('sync-user-avatar');
      if (av) av.src = user.photoURL || '';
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
