/* ============================================================================
   StudyOS 2027 — Today Dashboard (Mobile-first), Topic Mastery & Exam 1-Click Submit
============================================================================ */
(function () {
  const MASTERY_LEVELS = [
    { val: 0, key: 'none',   label: 'Chưa ôn', weight: 0 },
    { val: 1, key: 'weak',   label: 'Còn yếu', weight: 0.2 },
    { val: 2, key: 'ok',     label: 'Tạm ổn',  weight: 0.6 },
    { val: 3, key: 'strong', label: 'Vững',    weight: 1.0 }
  ];

  const SUBJECT_COLORS = ['#8ab4f8', '#fdd663', '#81c995', '#f28b82', '#c58af9', '#4dd0e1', '#ffab91', '#f48fb1'];

  function getDefaultMasteryData() {
    const mk = (names) => names.map((name, i) => ({
      id: 'tp_' + Date.now().toString(36) + '_' + i + '_' + Math.random().toString(36).slice(2, 5),
      name,
      level: 0,
      note: '',
      subtopics: []
    }));
    return [
      {
        id: 'toan',
        name: 'Toán TN',
        color: '#8ab4f8',
        topics: mk([
          'Ứng dụng đạo hàm & Khảo sát hàm số',
          'Vectơ & Hệ tọa độ Oxyz',
          'Các số đặc trưng mẫu số liệu ghép nhóm',
          'Nguyên hàm & Tích phân',
          'Phương trình mặt phẳng, đường thẳng, mặt cầu',
          'Xác suất có điều kiện & Công thức Bayes',
          'Ôn tập 11: Mũ - Logarit, Tổ hợp, Khoảng cách'
        ])
      },
      {
        id: 'ly',
        name: 'Vật lí',
        color: '#fdd663',
        topics: mk([
          'Vật lí nhiệt',
          'Khí lí tưởng',
          'Từ trường & Cảm ứng điện từ',
          'Vật lí hạt nhân',
          'Ôn tập 11: Dao động, Sóng, Điện trường, Dòng điện'
        ])
      },
      {
        id: 'hoa',
        name: 'Hóa học',
        color: '#81c995',
        topics: mk([
          'Ester - Lipid',
          'Carbohydrate',
          'Hợp chất chứa Nitrogen (Amine, Amino acid, Peptide, Protein)',
          'Polymer',
          'Pin điện & Điện phân',
          'Đại cương về kim loại',
          'Nguyên tố nhóm IA & IIA',
          'Kim loại chuyển tiếp dãy thứ nhất & Phức chất',
          'Ôn tập 11: Cân bằng hóa học, Chuẩn độ, Hữu cơ'
        ])
      },
      {
        id: 'hsg',
        name: 'HSG Toán',
        color: '#f28b82',
        topics: mk([
          'Phương trình, Hệ phương trình & Đa thức',
          'Phương trình hàm',
          'Bất đẳng thức & Cực trị',
          'Dãy số & Giới hạn',
          'Giải tích & Ứng dụng đạo hàm',
          'Hình học phẳng & Hình học tọa độ',
          'Số học & Tổ hợp'
        ])
      }
    ];
  }

  const MASTERY_LAYOUT_STORAGE_KEY = 'studyos_mastery_layout_v1';
  let activeMasterySubId = 'toan';
  let activeMasteryLevelFilter = 'all';
  let activeMasteryKindFilter = 'all'; // 'all' | 'topic' | 'exam'
  let masterySearchQuery = '';
  let activeMasterySubView = 'tree'; // 'tree' | 'history'
  let treeLayoutMode = 'tree'; // 'tree' | 'heatmap'
  try {
    const savedLayout = window.sessionStorage?.getItem(MASTERY_LAYOUT_STORAGE_KEY);
    if (savedLayout === 'heatmap' || savedLayout === 'tree') {
      treeLayoutMode = savedLayout;
    }
  } catch {}
  let bulkMode = false;
  const selectedBulkIds = new Set();
  let lastHeatmapGroups = [];
  let activeHeatmapPopoverCleanup = null;
  let mhSubjectFilter = 'all';
  let mhCategoryFilter = 'all';
  let mhReasonFilter = 'all';
  let mhLevelFilter = 'all';
  let mhSearchQuery = '';
  let mhGroupMode = 'latest'; // 'latest' | 'grouped'
  let expandedStandaloneBlock = true;
  const expandedStandaloneCatIds = new Set();
  const knownStandaloneCatIds = new Set();
  const expandedHistoryGroupIds = new Set();
  const knownHistoryGroupIds = new Set();
  let editingNodeRef = null; // { subId, nodeId, origLevel, origStatus, origKind }
  let editingSubjectId = null;
  let editingGoalCtx = null; // { scope: 'subject'|'exam_set', subId, nodeId, maxScore, title }
  const expandedNodeIds = new Set();
  const justExpandedNodeIds = new Set();
  let justPickedLevelNodeId = null;
  let lastSummaryAnimatedSubId = null;
  let lastSummaryAnimatedPct = null;
  const openAddChildIds = new Set();
  const selectedGridExamBySet = new Map();
  let lastExamMaxSec = 0;

  function expandTouchedBranchIds(ids, subIdHint, parentId) {
    const M = window.StudyOSMastery;
    if (!M || typeof M.findNode !== 'function') return;
    (ids || []).forEach(id => {
      const hit = M.findNode(id, subIdHint);
      if (hit?.node && Array.isArray(hit.node.subtopics) && hit.node.subtopics.length > 0) {
        expandedNodeIds.add(id);
      }
    });
    if (parentId) {
      const pHit = M.findNode(parentId, subIdHint);
      if (pHit?.node && Array.isArray(pHit.node.subtopics) && pHit.node.subtopics.length > 0) {
        expandedNodeIds.add(parentId);
      }
    }
  }

  function openQuickAddExamForSet(subId, setNodeId) {
    const M = window.StudyOSMastery;
    if (!M || typeof M.findNode !== 'function' || typeof openExamModal !== 'function') return;
    const found = M.findNode(setNodeId, subId);
    if (!found || !found.node) return;
    const realSubId = found.subject?.id || subId;

    if (found.node.nodeKind === 'exam_set' && !found.node.examCategoryId && typeof M.ensureExamCategoryForNode === 'function') {
      M.ensureExamCategoryForNode(realSubId, setNodeId);
    }

    const eCtx = typeof M.resolveExamContext === 'function'
      ? M.resolveExamContext(realSubId, setNodeId)
      : null;
    const examSubject = eCtx?.examSubject || (typeof SUBJECTS !== 'undefined' && SUBJECTS[realSubId] ? realSubId : 'toan');
    const duration = eCtx?.duration || (typeof SUBJECTS !== 'undefined' && SUBJECTS[examSubject]?.defaultTime) || 50;
    const categoryId = found.node.examCategoryId || eCtx?.categoryId || '';
    const suggestName = typeof M.suggestNextExamNameInSet === 'function'
      ? M.suggestNextExamNameInSet(realSubId, setNodeId)
      : 'Đề số 01';

    openExamModal(null, {
      subject: examSubject,
      categoryId,
      duration,
      name: suggestName,
      masteryRef: {
        subjectId: realSubId,
        setNodeId,
        setName: found.node.name || 'Bộ đề',
        createInSet: true,
        nodeId: ''
      }
    });
  }

  function extractShortExamLabel(name, fallbackIdx) {
    const raw = String(name || '').trim();
    const m = raw.match(/(?:đề\s*(?:số|minh\s*họa|luyện|tổng\s*ôn|kiểm\s*tra|thi\s*thử)?|số|test|exam|mock|#)\s*(\d+)/i)
      || raw.match(/(\d+)\s*$/)
      || raw.match(/(\d+)/);
    if (m && m[1]) {
      return m[1].length === 1 ? ('0' + m[1]) : m[1];
    }
    if (raw && raw.length <= 5) return raw;
    return String((fallbackIdx || 0) + 1).padStart(2, '0');
  }

  function getExamCategoryObjSafe(catId) {
    if (!catId || typeof state === 'undefined' || !Array.isArray(state?.examCategories)) return null;
    return state.examCategories.find(c => c && c.id === catId) || null;
  }

  function countStrongTopicLeaves(node) {
    if (!node || typeof node !== 'object') return 0;
    const subs = Array.isArray(node.subtopics) ? node.subtopics : [];
    if (subs.length === 0) {
      return (node.nodeKind !== 'exam' && node.nodeKind !== 'exam_set' && Number(node.level) === 3) ? 1 : 0;
    }
    let sum = 0;
    for (let i = 0; i < subs.length; i++) {
      sum += countStrongTopicLeaves(subs[i]);
    }
    return sum;
  }

  function getExamScoreLevelClass(exam) {
    if (!exam) return 'is-todo';
    if (exam.pending) return 'is-pending';
    const M = window.StudyOSMastery;
    const lvl = M && typeof M.suggestLevelFromScore === 'function'
      ? M.suggestLevelFromScore(exam.totalScore, exam.maxScore, exam.subject)
      : 2;
    if (lvl === 3) return 'is-done-strong';
    if (lvl === 1) return 'is-done-weak';
    return 'is-done-ok';
  }

  function buildExamDetailChipsHtml(exam) {
    if (!exam || exam.pending) return '';
    let partsHtml = '';
    if (exam.subject === 'hsg' && Array.isArray(exam.scoring?.questions)) {
      const scoredQs = exam.scoring.questions.filter(q => q.score !== null && q.score !== undefined && q.score !== '');
      partsHtml = scoredQs
        .map(q => `<span class="mini-chip">${escapeHtml(q.label || `C${q.num}`)}: ${q.score}/${q.max}</span>`)
        .join('');
    } else if (exam.scoring?.parts) {
      const p = exam.scoring.parts;
      partsHtml = `<span class="mini-chip">PI: ${p.p1?.score ?? 0}</span><span class="mini-chip">PII: ${p.p2?.score ?? 0}</span><span class="mini-chip">PIII: ${p.p3?.score ?? 0}</span>`;
    }
    const reasonsHtml = Array.isArray(exam.reasons) && exam.reasons.length
      ? exam.reasons.map(r => `<span class="reason-tag-sm">${escapeHtml(r)}</span>`).join('')
      : '';
    return { partsHtml, reasonsHtml };
  }

  const FALLBACK_DEPTH_LABELS = ['Chuyên đề / Sách', 'Chương / Phần', 'Dạng / Bài học', 'Mục nhỏ'];
  const PRIORITY_META = {
    high:   { label: '↑ Cao',  cls: 'prio-high' },
    medium: { label: '• TB',   cls: 'prio-med' },
    low:    { label: '↓ Thấp', cls: 'prio-low' }
  };

  function getMaxDepth() {
    return (window.StudyOSMastery && window.StudyOSMastery.MAX_DEPTH) || 4;
  }

  function getDepthLabel(depthIndex) {
    const labels = (window.StudyOSMastery && window.StudyOSMastery.DEPTH_LABELS) || FALLBACK_DEPTH_LABELS;
    return labels[Math.max(0, Math.min(labels.length - 1, depthIndex))] || 'Mục con';
  }

  function formatFocusTime(totalSeconds) {
    const sec = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    if (sec <= 0) return '';
    if (window.StudyOSMastery && typeof window.StudyOSMastery.formatDurationShort === 'function') {
      return window.StudyOSMastery.formatDurationShort(sec);
    }
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    if (h > 0 && m > 0) return `${h}g${m}p`;
    if (h > 0) return `${h}g`;
    if (m > 0) return `${m}p`;
    return `${sec}s`;
  }

  function stripDiacritics(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D');
  }

  function getNextQuickStatus(curStatus) {
    if (curStatus === 'todo' || curStatus === 'backlog') return 'in_progress';
    if (curStatus === 'in_progress') return 'done';
    return 'todo';
  }

  function ensureMasteryState() {
    if (typeof state === 'undefined' || !state) return;
    if (window.StudyOSMastery && typeof window.StudyOSMastery.ensureState === 'function') {
      window.StudyOSMastery.ensureState();
    } else {
      if (!Array.isArray(state.mastery) || !state.mastery.length) {
        state.mastery = getDefaultMasteryData();
      }
      state.mastery.forEach((sub, sIdx) => {
        if (!sub.id) sub.id = 'sub_' + uid();
        if (typeof sub.name !== 'string' || !sub.name.trim()) sub.name = 'Môn học';
        if (!sub.color) sub.color = SUBJECT_COLORS[sIdx % SUBJECT_COLORS.length];
        if (!Array.isArray(sub.topics)) sub.topics = [];
        sub.topics.forEach(t => {
          if (!t.id) t.id = 'tp_' + uid();
          if (typeof t.name !== 'string') t.name = '';
          t.level = Math.max(0, Math.min(3, Number(t.level) || 0));
          if (typeof t.note !== 'string') t.note = '';
          if (!Array.isArray(t.subtopics)) t.subtopics = [];
          t.subtopics.forEach(st => {
            if (!st.id) st.id = 'st_' + uid();
            if (typeof st.name !== 'string') st.name = '';
            st.level = Math.max(0, Math.min(3, Number(st.level) || 0));
            if (typeof st.note !== 'string') st.note = '';
            if (typeof st.link !== 'string') st.link = '';
          });
        });
      });
    }
    if (Array.isArray(state.mastery) && state.mastery.length && !state.mastery.some(s => s.id === activeMasterySubId)) {
      activeMasterySubId = state.mastery[0].id;
    }
  }

  function getTopicMetrics(topic) {
    if (window.StudyOSMastery && typeof window.StudyOSMastery.getNodeMetrics === 'function') {
      const m = window.StudyOSMastery.getNodeMetrics(topic, 1);
      return {
        ...m,
        hasSubs: m.hasChildren,
        totalSubs: m.hasChildren ? m.leafCount : 0,
        strongSubCount: m.strongLeafCount,
        weakSubCount: m.weakLeafCount
      };
    }
    const subs = Array.isArray(topic.subtopics) ? topic.subtopics : [];
    if (!subs.length) {
      const lvl = Math.max(0, Math.min(3, Number(topic.level) || 0));
      const w = MASTERY_LEVELS[lvl]?.weight || 0;
      return {
        hasSubs: false,
        totalSubs: 0,
        strongSubCount: lvl === 3 ? 1 : 0,
        weakSubCount: lvl === 1 ? 1 : 0,
        weight: w,
        pct: Math.round(w * 100),
        derivedLevel: lvl
      };
    }
    const totalSubs = subs.length;
    const strongSubCount = subs.filter(s => Number(s.level) === 3).length;
    const weakSubCount = subs.filter(s => Number(s.level) === 1).length;
    const untouchedCount = subs.filter(s => Number(s.level || 0) === 0).length;
    const weightSum = subs.reduce((acc, s) => acc + (MASTERY_LEVELS[Number(s.level) || 0]?.weight || 0), 0);
    const weight = weightSum / totalSubs;
    const pct = Math.round(weight * 100);

    let derivedLevel = 2;
    if (untouchedCount === totalSubs) derivedLevel = 0;
    else if (weakSubCount > 0 || pct < 45) derivedLevel = 1;
    else if (pct >= 85 && weakSubCount === 0 && untouchedCount === 0) derivedLevel = 3;

    return { hasSubs: true, totalSubs, strongSubCount, weakSubCount, weight, pct, derivedLevel };
  }

  let autoReviewPlan = [];
  let autoReviewUnscheduled = [];
  let autoReviewTotalWeak = 0;

  // ================= PHASE 4: MATCHING, MISTAKE STATS & AUTO-SCHEDULER =================
  function normalizeTopicToken(raw) {
    return String(raw || '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .replace(/^[.,;:!?\-–—•*+()[\]{}"'`]+|[.,;:!?\-–—•*+()[\]{}"'`]+$/g, '')
      .trim();
  }

  function stripSubtopicPrefix(norm) {
    return String(norm || '')
      .replace(/^(?:dạng|dang|bài|bai|phần|phan|chương|chuong|chuyên\s*đề|chuyen\s*de)\s*\d+[a-z]?\s*[:.\-–—]\s*/i, '')
      .trim();
  }

  function examHasLostPoints(exam) {
    if (!exam || exam.pending) return false;
    const total = Number(exam.totalScore);
    const max = Number(exam.maxScore);
    const lostPoints = Number.isFinite(total) && Number.isFinite(max) && max > 0 && total < max;
    const wrongs = typeof extractWrongItemsFromExam === 'function' ? extractWrongItemsFromExam(exam) : [];
    return lostPoints || wrongs.length > 0;
  }

  function buildExamMatchContext(exam) {
    const rawTopics = String(exam.topics || '')
      .split(/[,;\n]+/)
      .map(s => normalizeTopicToken(s))
      .filter(s => s.length >= 2);
    const topicPairs = rawTopics.map(tok => ({
      full: tok,
      stripped: stripSubtopicPrefix(tok)
    }));
    const wrongs = typeof extractWrongItemsFromExam === 'function' ? extractWrongItemsFromExam(exam) : [];
    const noteParts = [exam.mistakes || '', ...wrongs.map(w => w.note || '')];
    const noteCorpus = normalizeTopicToken(noteParts.join(' | '));
    return { topicPairs, noteCorpus };
  }

  function isNameMatchedInExam(name, ctx) {
    const norm = normalizeTopicToken(name);
    if (!norm || norm.length < 3) return false;
    const stripped = stripSubtopicPrefix(norm);

    for (let i = 0; i < ctx.topicPairs.length; i++) {
      const tok = ctx.topicPairs[i];
      if (tok.full === norm) return true;
      if (stripped.length >= 3 && tok.stripped === stripped) return true;
      if (norm.length >= 4 && tok.full.includes(norm)) return true;
      if (stripped.length >= 4 && tok.stripped.includes(stripped)) return true;
      if (tok.full.length >= 4 && norm.includes(tok.full)) return true;
      if (tok.stripped.length >= 4 && stripped.includes(tok.stripped)) return true;
    }

    if (ctx.noteCorpus) {
      if (norm.length >= 4 && ctx.noteCorpus.includes(norm)) return true;
      if (stripped.length >= 4 && ctx.noteCorpus.includes(stripped)) return true;
    }
    return false;
  }

  function computeMasteryMistakeStats() {
    const nodeStats = new Map();
    if (typeof state === 'undefined' || !state || !Array.isArray(state.exams) || !Array.isArray(state.mastery)) {
      return { nodeStats, topicStats: nodeStats, subtopicStats: nodeStats };
    }

    const examsBySub = new Map();
    state.exams.forEach(ex => {
      if (!examHasLostPoints(ex)) return;
      const list = examsBySub.get(ex.subject) || [];
      list.push({ exam: ex, ctx: buildExamMatchContext(ex) });
      examsBySub.set(ex.subject, list);
    });

    const walk = (sub, fn) => {
      if (window.StudyOSMastery && typeof window.StudyOSMastery.walkSubject === 'function') {
        window.StudyOSMastery.walkSubject(sub, fn);
      } else {
        const rec = (node, depth, parent, path) => {
          const curPath = path.concat([node]);
          fn(node, depth, parent, curPath);
          (node.subtopics || []).forEach(c => rec(c, depth + 1, node, curPath));
        };
        (sub.topics || []).forEach(t => rec(t, 1, null, []));
      }
    };

    state.mastery.forEach(sub => {
      const subExams = examsBySub.get(sub.id);
      if (!subExams || !subExams.length) return;

      const examMapByNode = new Map();
      const addExamToNode = (nodeId, info) => {
        let m = examMapByNode.get(nodeId);
        if (!m) {
          m = new Map();
          examMapByNode.set(nodeId, m);
        }
        m.set(info.id, info);
      };

      walk(sub, (node, _depth, _parent, path) => {
        if (node.nodeKind === 'exam' || node.nodeKind === 'exam_set') return;
        subExams.forEach(({ exam, ctx }) => {
          if (isNameMatchedInExam(node.name, ctx)) {
            const info = { id: exam.id, name: exam.name || 'Đề thi', date: exam.date || '' };
            for (let i = 0; i < path.length; i++) {
              if (path[i].nodeKind === 'exam' || path[i].nodeKind === 'exam_set') continue;
              addExamToNode(path[i].id, info);
            }
          }
        });
      });

      examMapByNode.forEach((exMap, nodeId) => {
        if (exMap.size > 0) {
          const list = Array.from(exMap.values()).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
          nodeStats.set(nodeId, { count: list.length, exams: list });
        }
      });
    });

    return { nodeStats, topicStats: nodeStats, subtopicStats: nodeStats };
  }

  function buildMistakeTooltip(stat) {
    if (!stat || !stat.count) return '';
    const lines = stat.exams.slice(0, 6).map(ex => `• ${ex.name}${ex.date ? ' (' + formatDateVN(ex.date) + ')' : ''}`);
    if (stat.exams.length > 6) lines.push(`• ...và ${stat.exams.length - 6} đề khác`);
    return `Sai trong ${stat.count} đề:\n${lines.join('\n')}`;
  }

  function getSafeBusyIntervalsForDate(isoDate) {
    if (window.StudyOSAuto && typeof window.StudyOSAuto.getBusyIntervalsForDate === 'function') {
      return window.StudyOSAuto.getBusyIntervalsForDate(isoDate);
    }
    if (!isoDate || typeof state === 'undefined') return [];
    const date = parseDateISO(isoDate);
    if (!date || isNaN(date.getTime())) return [];
    const dow = date.getDay();
    const intervals = [];
    if (state.settings?.showSchoolTkb && dow >= 1 && dow <= 5 && Array.isArray(SCHOOL_PERIODS)) {
      SCHOOL_PERIODS.forEach(p => {
        if (p.onlyMonday && dow !== 1) return;
        const cfg = state.schoolSchedule?.[`${dow}_${p.id}`];
        const dayTasks = state.schoolDayTasks?.[`${isoDate}_${p.id}`];
        if ((cfg && cfg.name && cfg.name.trim()) || (Array.isArray(dayTasks) && dayTasks.length)) {
          intervals.push({ startMin: p.startMin, endMin: p.endMin, label: cfg?.name || p.label, source: 'school' });
        }
      });
    }
    if (state.settings?.showFixedTkb && Array.isArray(state.fixedTkb)) {
      state.fixedTkb.forEach(f => {
        if (Number(f.dayOfWeek) === dow && f.endMin > f.startMin) {
          intervals.push({ startMin: f.startMin, endMin: f.endMin, label: f.title || 'TKB cố định', source: 'fixed' });
        }
      });
    }
    (state.tasks || []).forEach(t => {
      if (t.date === isoDate && t.status !== 'canceled' && t.endMin > t.startMin) {
        intervals.push({ startMin: t.startMin, endMin: t.endMin, label: t.title || 'Nhiệm vụ', source: 'task' });
      }
    });
    intervals.sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);
    return intervals;
  }

  function getUpcomingScheduledTaskForExamNode(nodeId) {
    if (!nodeId || !Array.isArray(state?.tasks)) return null;
    const todayISO = formatDateISO(new Date());
    let best = null;
    state.tasks.forEach(t => {
      if (!t || t.status === 'done' || t.status === 'canceled') return;
      if (!t.masteryExamRef || t.masteryExamRef.nodeId !== nodeId) return;
      if (!t.date || t.date < todayISO) return;
      if (!best || t.date < best.date || (t.date === best.date && t.startMin < best.startMin)) {
        best = t;
      }
    });
    return best;
  }

  function findFirstFreeExamSlot(durationMin) {
    const dur = Math.max(30, Math.min(360, Number(durationMin) || 120));
    const bufferMin = 15;
    const now = new Date();
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const minTodayStart = Math.ceil((nowMin + 15) / 15) * 15;

    for (let d = 0; d < 14; d++) {
      const dateObj = addDays(todayMidnight, d);
      const isoDate = formatDateISO(dateObj);
      const dow = dateObj.getDay();
      const windows = [];
      if (dow === 0 || dow === 6) {
        windows.push([480, 690]);  // 08:00 - 11:30
        windows.push([840, 1050]); // 14:00 - 17:30
      }
      windows.push([1140, 1380]); // 19:00 - 23:00

      const dayBusy = getSafeBusyIntervalsForDate(isoDate);
      const bufferedBusy = mergeIntervals(
        dayBusy.map(b => ({
          start: Math.max(0, b.startMin - bufferMin),
          end: Math.min(1440, b.endMin + bufferMin)
        }))
      );

      for (let w = 0; w < windows.length; w++) {
        const [wStart, wEnd] = windows[w];
        const effStart = d === 0 ? Math.max(wStart, minTodayStart) : wStart;
        if (wEnd - effStart < dur) continue;
        let cursor = effStart;
        for (let bi = 0; bi <= bufferedBusy.length; bi++) {
          const bStart = bi < bufferedBusy.length ? bufferedBusy[bi].start : wEnd;
          const bEnd = bi < bufferedBusy.length ? bufferedBusy[bi].end : wEnd;
          if (bEnd <= cursor) continue;
          const gapEnd = Math.min(bStart, wEnd);
          if (gapEnd - cursor >= dur) {
            return { date: isoDate, startMin: cursor, endMin: cursor + dur };
          }
          if (bEnd > cursor) cursor = bEnd;
          if (cursor >= wEnd) break;
        }
      }
    }
    const tomorrow = formatDateISO(addDays(todayMidnight, 1));
    return { date: tomorrow, startMin: 19 * 60 + 30, endMin: Math.min(1440, 19 * 60 + 30 + dur) };
  }

  window.scheduleMasteryExamOnCalendar = function (subjectId, nodeId) {
    const M = window.StudyOSMastery;
    const ctx = M && typeof M.resolveExamContext === 'function'
      ? M.resolveExamContext(subjectId, nodeId)
      : null;
    if (!ctx || !ctx.node) return false;
    if (typeof openTaskModal !== 'function') return false;

    const slot = findFirstFreeExamSlot(ctx.duration || 120);
    const setNode = ctx.setNode;
    const node = ctx.node;
    const title = setNode ? `Làm đề: ${setNode.name} — ${node.name}` : `Làm đề: ${node.name}`;
    const hsgRef = node.hsgSyncRef;
    const lessonLinks = [];
    if (hsgRef && hsgRef.setId && hsgRef.examId && window.StudyOSHsgSetsSync?.buildExamDeepLink) {
      lessonLinks.push({
        id: uid(),
        title: 'Mở đề trên Kho HSG',
        url: window.StudyOSHsgSetsSync.buildExamDeepLink(hsgRef.setId, hsgRef.examId, { tab: 'exam' })
      });
    } else if (node.link) {
      lessonLinks.push({ id: uid(), title: 'Mở đề / tài liệu', url: node.link });
    }

    openTaskModal(null, slot.date, slot.startMin, slot.endMin, {
      title,
      subject: ctx.examSubject || 'hsg',
      notes: node.note || '',
      lessonLinks,
      masteryExamRef: {
        subjectId: ctx.subject.id,
        nodeId: node.id,
        setNodeId: setNode ? setNode.id : '',
        hsgSetId: hsgRef?.setId || '',
        hsgExamId: hsgRef?.examId || '',
        mode: 'exam'
      }
    });
    return true;
  };

  function collectWeakReviewQueue(scope) {
    ensureMasteryState();
    const { nodeStats } = computeMasteryMistakeStats();
    const todayISO = formatDateISO(new Date());
    const upcomingTitles = (state.tasks || [])
      .filter(t => t.status !== 'canceled' && t.date >= todayISO && typeof t.title === 'string')
      .map(t => normalizeTopicToken(t.title));

    const queue = [];
    const subjects = scope === 'current'
      ? state.mastery.filter(s => s.id === activeMasterySubId)
      : state.mastery;

    subjects.forEach(sub => {
      const taskSubjectId = (typeof SUBJECTS !== 'undefined' && SUBJECTS[sub.id]) ? sub.id : 'other';
      const leaves = window.StudyOSMastery && typeof window.StudyOSMastery.getAllLeaves === 'function'
        ? window.StudyOSMastery.getAllLeaves(sub)
        : [];

      leaves.forEach(({ node, depth, path, pathNames }) => {
        if (node.nodeKind === 'exam_set') return;
        if (Number(node.level) !== 1) return;
        const isExam = node.nodeKind === 'exam';
        const normName = normalizeTopicToken(node.name);
        const recentlyScheduled = normName.length >= 3 && upcomingTitles.some(tt => tt.includes(normName));
        const stat = nodeStats.get(node.id);
        const breadcrumb = pathNames.length > 1 ? pathNames.slice(0, -1).join(' › ') : '';
        let examLink = node.link || '';
        let setNodeId = '';
        if (isExam) {
          const parentSet = Array.isArray(path) ? [...path].reverse().find(p => p && p.id !== node.id && p.nodeKind === 'exam_set') : null;
          setNodeId = parentSet ? parentSet.id : '';
          if (!examLink && node.hsgSyncRef?.setId && node.hsgSyncRef?.examId && window.StudyOSHsgSetsSync?.buildExamDeepLink) {
            examLink = window.StudyOSHsgSetsSync.buildExamDeepLink(node.hsgSyncRef.setId, node.hsgSyncRef.examId, { tab: 'exam' });
          }
        }
        queue.push({
          id: node.id,
          type: isExam ? 'exam' : (depth === 1 ? 'topic' : 'subtopic'),
          isExam,
          subjectId: taskSubjectId,
          masterySubId: sub.id,
          subjectName: sub.name,
          subjectColor: sub.color,
          topicName: breadcrumb,
          name: node.name,
          note: node.note || '',
          link: examLink,
          errCount: stat ? stat.count : 0,
          recentlyScheduled,
          masteryExamRef: isExam ? {
            subjectId: sub.id,
            nodeId: node.id,
            setNodeId,
            hsgSetId: node.hsgSyncRef?.setId || '',
            hsgExamId: node.hsgSyncRef?.examId || '',
            mode: 'review'
          } : null
        });
      });
    });

    queue.sort((a, b) => {
      if (b.errCount !== a.errCount) return b.errCount - a.errCount;
      if (Boolean(b.isExam) !== Boolean(a.isExam)) return b.isExam ? -1 : 1;
      if (a.recentlyScheduled !== b.recentlyScheduled) return a.recentlyScheduled ? 1 : -1;
      return 0;
    });

    return queue;
  }

  function mergeIntervals(intervals) {
    if (!intervals.length) return [];
    const sorted = intervals
      .map(iv => ({ start: iv.start, end: iv.end }))
      .sort((a, b) => a.start - b.start || a.end - b.end);
    const merged = [sorted[0]];
    for (let i = 1; i < sorted.length; i++) {
      const prev = merged[merged.length - 1];
      if (sorted[i].start <= prev.end) {
        prev.end = Math.max(prev.end, sorted[i].end);
      } else {
        merged.push(sorted[i]);
      }
    }
    return merged;
  }

  function findFreeSlotsForWeakReview(weakQueue, config) {
    const daysAhead = Math.max(1, Number(config.daysAhead) || 7);
    const duration = Math.max(30, Number(config.sessionDuration) || 60);
    const maxPerDay = Math.max(1, Number(config.maxPerDay) || 2);
    const bufferMin = Number.isFinite(config.bufferMin) ? config.bufferMin : 15;

    const now = new Date();
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const minTodayStart = Math.ceil((nowMin + 15) / 15) * 15;

    const plan = [];
    let qIdx = 0;

    for (let d = 0; d < daysAhead && qIdx < weakQueue.length; d++) {
      const dateObj = addDays(todayMidnight, d);
      const isoDate = formatDateISO(dateObj);
      const dow = dateObj.getDay();

      const windows = [];
      if (config.earlyMorning && dow >= 1 && dow <= 5) {
        windows.push([300, 390]); // 05:00 - 06:30
      }
      if (config.weekendDay && (dow === 0 || dow === 6)) {
        windows.push([480, 690]);  // 08:00 - 11:30
        windows.push([840, 1050]); // 14:00 - 17:30
      }
      if (config.evening) {
        windows.push([1140, 1380]); // 19:00 - 23:00
      }
      if (!windows.length) continue;

      const rawBusy = getSafeBusyIntervalsForDate(isoDate);
      const dayBusy = rawBusy.map(b => ({ startMin: b.startMin, endMin: b.endMin }));
      let assignedToday = 0;

      for (let w = 0; w < windows.length && assignedToday < maxPerDay && qIdx < weakQueue.length; w++) {
        const [wStart, wEnd] = windows[w];
        const effStart = d === 0 ? Math.max(wStart, minTodayStart) : wStart;
        if (wEnd - effStart < duration) continue;

        const bufferedBusy = mergeIntervals(
          dayBusy.map(b => ({
            start: Math.max(0, b.startMin - bufferMin),
            end: Math.min(1440, b.endMin + bufferMin)
          }))
        );

        let cursor = effStart;
        for (let bi = 0; bi <= bufferedBusy.length && assignedToday < maxPerDay && qIdx < weakQueue.length; bi++) {
          const bStart = bi < bufferedBusy.length ? bufferedBusy[bi].start : wEnd;
          const bEnd = bi < bufferedBusy.length ? bufferedBusy[bi].end : wEnd;

          if (bEnd <= cursor) continue;
          const gapEnd = Math.min(bStart, wEnd);

          while (gapEnd - cursor >= duration && assignedToday < maxPerDay && qIdx < weakQueue.length) {
            const item = weakQueue[qIdx];
            const slotStart = cursor;
            const slotEnd = cursor + duration;
            plan.push({
              selected: true,
              type: item.type,
              isExam: Boolean(item.isExam),
              date: isoDate,
              startMin: slotStart,
              endMin: slotEnd,
              title: item.isExam ? `[Chữa đề] ${item.name}` : `[Ôn tập] ${item.name}`,
              itemName: item.name,
              subjectId: item.subjectId,
              subjectName: item.subjectName,
              subjectColor: item.subjectColor,
              topicName: item.topicName,
              note: item.note,
              link: item.link,
              errCount: item.errCount,
              recentlyScheduled: item.recentlyScheduled,
              masteryExamRef: item.masteryExamRef || null
            });
            dayBusy.push({ startMin: slotStart, endMin: slotEnd });
            cursor = slotEnd + bufferMin;
            assignedToday++;
            qIdx++;
          }

          if (bEnd > cursor) cursor = bEnd;
          if (cursor >= wEnd) break;
        }
      }
    }

    return {
      plan,
      unscheduled: weakQueue.slice(qIdx)
    };
  }

  // ================= 1. INJECT NAV ITEMS & VIEWS =================
  function injectViewsAndNav() {
    const nav = document.querySelector('.nav-menu');
    const main = document.querySelector('.main-content');
    if (!nav || !main) return;

    if (!nav.querySelector('[data-tab="today"]')) {
      const btnToday = document.createElement('button');
      btnToday.className = 'nav-item';
      btnToday.dataset.tab = 'today';
      btnToday.innerHTML = `<span class="nav-icon">◉</span><span>Hôm nay</span>`;
      nav.insertBefore(btnToday, nav.firstChild);
    }

    if (!nav.querySelector('[data-tab="mastery"]')) {
      const btnMastery = document.createElement('button');
      btnMastery.className = 'nav-item';
      btnMastery.dataset.tab = 'mastery';
      btnMastery.innerHTML = `<span class="nav-icon">▦</span><span>Chuyên đề &amp; Luyện đề</span>`;
      const calBtn = nav.querySelector('[data-tab="calendar"]');
      if (calBtn && calBtn.parentNode === nav) {
        calBtn.insertAdjacentElement('afterend', btnMastery);
      } else {
        const pomoBtn = nav.querySelector('[data-tab="pomodoro"]');
        if (pomoBtn) nav.insertBefore(btnMastery, pomoBtn);
        else nav.appendChild(btnMastery);
      }
    }

    if (!document.getElementById('view-today')) {
      const secToday = document.createElement('section');
      secToday.className = 'view';
      secToday.id = 'view-today';
      secToday.innerHTML = `
        <header class="view-header today-view-header">
          <div class="header-left">
            <h1 id="today-heading-date">Hôm nay</h1>
          </div>
          <div class="header-right today-quick-actions">
            <button type="button" class="today-action-btn today-action-cal" id="btn-today-goto-cal">
              <span class="today-action-ico">◫</span>
              <span>Lịch tuần</span>
            </button>
            <button type="button" class="today-action-btn today-action-focus" id="btn-today-goto-pomo">
              <span class="today-action-ico">◎</span>
              <span>Focus</span>
            </button>
            <button type="button" class="today-action-btn today-action-add" id="btn-today-add-task">
              <span class="today-action-ico">＋</span>
              <span>Thêm việc</span>
            </button>
          </div>
        </header>
        <div class="today-dashboard-scroll" id="today-dashboard-body"></div>
      `;
      main.appendChild(secToday);
    }

    if (!document.getElementById('view-mastery')) {
      const secMastery = document.createElement('section');
      secMastery.className = 'view';
      secMastery.id = 'view-mastery';
      secMastery.innerHTML = `
        <header class="view-header">
          <div class="header-left">
            <h1>Chuyên đề &amp; Luyện đề</h1>
          </div>
          <div class="header-right">
            <button type="button" class="btn-primary btn-sm" id="btn-mastery-add-exam">+ Thêm đề thi</button>
            <button type="button" class="btn-ghost btn-sm" id="btn-mastery-ai-syllabus" title="Dán mục lục nhanh hoặc dùng AI tách từ ảnh/văn bản">📥 Nhập mục lục</button>
            <button type="button" class="btn-ghost btn-sm accent-outline" id="btn-mastery-auto-schedule">⚡ Xếp lịch ôn dạng yếu</button>
            <button type="button" class="btn-ghost btn-sm" id="btn-mastery-add-sub">+ Thêm môn</button>
          </div>
        </header>
        <div class="mastery-scroll-wrap">
          <div class="ms-subview-switch" id="mastery-subview-switch" role="tablist">
            <button type="button" class="ms-subview-btn active" data-ms-subview="tree" role="tab">🌳 Cây Chuyên đề &amp; Bộ đề</button>
            <button type="button" class="ms-subview-btn" data-ms-subview="history" role="tab">📋 Lịch sử đề đã làm <span class="ms-pending-pill hidden" id="ms-history-pending-pill"></span></button>
          </div>

          <div id="mastery-tree-pane">
            <div class="filter-bar" id="mastery-subject-tabs"></div>
            <div class="mastery-summary-card" id="mastery-summary-card"></div>
            <div id="mastery-hsg-sync-panel"></div>
            <form class="mastery-add-form" id="form-mastery-add-topic" autocomplete="off">
              <input type="text" id="input-mastery-topic-name" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="Nhập tên chuyên đề / sách / khóa học mới..." required />
              <input type="text" id="input-mastery-topic-note" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="Ghi chú ngắn (tùy chọn)..." />
              <div class="mastery-add-form-btns">
                <button type="submit" class="btn-primary btn-sm">+ Thêm mục</button>
                <button type="button" class="btn-ghost btn-sm accent-outline" id="btn-mastery-batch-exams" title="Tạo nhanh Bộ đề / Sách luyện đề N câu (VD: 40 đề)">+ Bộ đề nhanh</button>
              </div>
            </form>
            <div class="ms-layout-bulk-bar">
              <div class="ms-layout-switch mastery-view-switcher" id="ms-layout-switch" role="tablist" aria-label="Kiểu hiển thị Chuyên đề">
                <button type="button" class="ms-layout-btn mastery-view-btn active" data-ms-layout="tree" role="tab" aria-selected="true">🌳 Cây</button>
                <button type="button" class="ms-layout-btn mastery-view-btn" data-ms-layout="heatmap" role="tab" aria-selected="false">🟩 Bản đồ nhiệt</button>
              </div>
              <button type="button" class="btn-ghost btn-sm ms-bulk-toggle-btn" id="btn-mastery-bulk-toggle" aria-pressed="false">☑ Chọn nhiều</button>
            </div>
            <div class="mastery-toolbar-row">
              <div class="mastery-filter-groups">
                <div class="filter-bar compact" id="mastery-kind-filters">
                  <button type="button" class="filter-pill active" data-mkind="all">Tất cả</button>
                  <button type="button" class="filter-pill" data-mkind="topic">📚 Chuyên đề</button>
                  <button type="button" class="filter-pill" data-mkind="exam">📝 Bộ đề / Đề thi</button>
                </div>
                <div class="filter-bar compact" id="mastery-level-filters">
                  <button type="button" class="filter-pill active" data-mlvl="all">Tất cả mức</button>
                  <button type="button" class="filter-pill" data-mlvl="0">Chưa ôn</button>
                  <button type="button" class="filter-pill" data-mlvl="1">Còn yếu</button>
                  <button type="button" class="filter-pill" data-mlvl="2">Tạm ổn</button>
                  <button type="button" class="filter-pill" data-mlvl="3">Vững</button>
                </div>
              </div>
              <div class="mastery-search-tools">
                <div class="mastery-search-box">
                  <input type="text" class="input-search" id="input-mastery-search" placeholder="🔍 Tìm sách, chương, đề thi..." autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" />
                  <button type="button" class="mastery-search-clear hidden" id="btn-mastery-search-clear" title="Xóa tìm kiếm">✕</button>
                </div>
                <button type="button" class="btn-ghost btn-sm" id="btn-mastery-toggle-all" title="Mở rộng hoặc thu gọn tất cả nhánh">Mở rộng hết</button>
              </div>
            </div>
            <div class="mastery-topic-list" id="mastery-topic-list"></div>
            <div class="hm-groups-list hidden" id="mastery-heatmap-list"></div>
            <div class="mastery-standalone-wrap" id="mastery-standalone-exams-block"></div>
          </div>

          <div id="mastery-history-pane" class="hidden">
            <div class="mh-toolbar">
              <div class="filter-bar compact" id="mh-subject-filters">
                <button type="button" class="filter-pill active" data-mh-sub="all">Tất cả</button>
                <button type="button" class="filter-pill" data-mh-sub="hsg">HSG Toán</button>
                <button type="button" class="filter-pill" data-mh-sub="toan">Toán TN</button>
                <button type="button" class="filter-pill" data-mh-sub="ly">Vật lí</button>
                <button type="button" class="filter-pill" data-mh-sub="hoa">Hóa học</button>
                <button type="button" class="filter-pill pending-filter-pill" id="mh-filter-pill-pending" data-mh-sub="pending">⏳ Chờ chấm (0)</button>
              </div>
              <div class="mh-controls-row">
                <div class="mh-cat-group">
                  <select id="mh-category-filter" class="select-control" title="Lọc theo loại đề"></select>
                  <button type="button" class="btn-ghost btn-sm" id="btn-mh-manage-cats" title="Quản lý &amp; gộp loại đề">⚙ Loại đề</button>
                </div>
                <select id="mh-reason-filter" class="select-control" title="Lọc theo nguyên nhân mất điểm"></select>
                <select id="mh-level-filter" class="select-control" title="Lọc theo mức độ câu sai">
                  <option value="all">Mức độ câu sai (tất cả)</option>
                  <option value="NB">NB · Nhận biết</option>
                  <option value="TH">TH · Thông hiểu</option>
                  <option value="VDT">VDT · Vận dụng thấp</option>
                  <option value="VDC">VDC · Vận dụng cao</option>
                </select>
              </div>
              <div class="mh-search-mode-row">
                <div class="mastery-search-box mh-search-box">
                  <input type="text" class="input-search" id="mh-search-input" placeholder="🔍 Tìm tên đề, chuyên đề, lỗi sai, nhận xét..." autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" />
                  <button type="button" class="mastery-search-clear hidden" id="btn-mh-search-clear" title="Xóa tìm kiếm">✕</button>
                </div>
                <div class="mastery-view-switcher mh-mode-switch" id="mh-group-mode-switch">
                  <button type="button" class="mastery-view-btn active" data-mh-mode="latest">🕒 Mới nhất</button>
                  <button type="button" class="mastery-view-btn" data-mh-mode="grouped">🗂 Gom theo Bộ đề / Loại đề</button>
                </div>
              </div>
            </div>
            <div class="mh-results-meta" id="mh-results-meta"></div>
            <div class="mh-exams-list" id="mh-exams-list"></div>
          </div>
        </div>
      `;
      main.appendChild(secMastery);
    }

    if (!document.getElementById('modal-mastery-subject')) {
      const wrap = document.createElement('div');
      wrap.innerHTML = `
        <div class="modal-backdrop hidden" id="modal-mastery-subject">
          <div class="modal-box">
            <div class="modal-header">
              <h2 id="mastery-sub-modal-title">Thêm môn học</h2>
              <button type="button" class="btn-icon" id="btn-close-mastery-subject">✕</button>
            </div>
            <form class="modal-body" id="form-mastery-subject">
              <div class="form-group">
                <label>Tên môn học *</label>
                <input type="text" id="mastery-sub-name" placeholder="VD: Toán TN, Vật lí, Tiếng Anh..." required />
              </div>
              <div class="form-group">
                <label>Màu đại diện</label>
                <input type="hidden" id="mastery-sub-color" value="${SUBJECT_COLORS[0]}" />
                <div class="color-swatch-picker" id="mastery-sub-color-picker">
                  ${SUBJECT_COLORS.map(c => `
                    <button type="button" class="color-swatch-opt" data-sub-color="${c}" style="background:${c};" title="${c}"></button>
                  `).join('')}
                </div>
              </div>
              <div class="modal-footer">
                <button type="button" class="btn-ghost" id="btn-cancel-mastery-subject">Hủy</button>
                <button type="submit" class="btn-primary" id="btn-save-mastery-subject">Lưu môn học</button>
              </div>
            </form>
          </div>
        </div>`;
      document.body.appendChild(wrap.firstElementChild);
    }

    if (!document.getElementById('modal-mastery-node-edit')) {
      const wrap = document.createElement('div');
      wrap.innerHTML = `
        <div class="modal-backdrop hidden" id="modal-mastery-node-edit">
          <div class="modal-box">
            <div class="modal-header">
              <div style="min-width:0;">
                <h2 id="edit-mn-modal-title">Chỉnh sửa mục</h2>
                <div class="mastery-modal-breadcrumb" id="edit-mn-breadcrumb"></div>
              </div>
              <button type="button" class="btn-icon" id="btn-close-mn-edit">✕</button>
            </div>
            <form class="modal-body" id="form-mastery-node-edit">
              <div class="form-row-2">
                <div class="form-group">
                  <label for="edit-mn-name">Tên mục *</label>
                  <input type="text" id="edit-mn-name" required />
                </div>
                <div class="form-group">
                  <label for="edit-mn-kind">Loại mục</label>
                  <select id="edit-mn-kind">
                    <option value="topic">📚 Chuyên đề / Bài học</option>
                    <option value="exam_set">🗂 Bộ đề / Sách luyện đề</option>
                    <option value="exam">📝 Đề thi cụ thể</option>
                  </select>
                </div>
              </div>
              <div class="form-row-2">
                <div class="form-group">
                  <label for="edit-mn-subject">Thuộc môn học</label>
                  <select id="edit-mn-subject"></select>
                </div>
                <div class="form-group">
                  <label for="edit-mn-parent">Nằm trong mục cha</label>
                  <select id="edit-mn-parent"></select>
                </div>
              </div>
              <div class="mastery-auto-level-box hidden" id="edit-mn-exam-set-box">
                <div class="form-row-2">
                  <div class="form-group" style="margin:0;">
                    <label for="edit-mn-exam-cat">Loại đề liên kết (Bảng luyện đề &amp; Biểu đồ)</label>
                    <select id="edit-mn-exam-cat"></select>
                  </div>
                  <div class="form-group" style="margin:0;">
                    <label for="edit-mn-set-dur">Thời gian làm mặc định (phút)</label>
                    <input type="number" id="edit-mn-set-dur" min="0" max="360" placeholder="0 = mặc định môn" />
                  </div>
                </div>
                <div class="form-row-2" id="edit-mn-scoring-tpl-row" style="margin-top:8px;">
                  <div class="form-group" style="margin:0;">
                    <label for="edit-mn-scoring-preset">Thang điểm mặc định</label>
                    <select id="edit-mn-scoring-preset"></select>
                  </div>
                  <div class="form-group" style="margin:0;">
                    <label for="edit-mn-scoring-maxes">Điểm từng câu/phần <small id="edit-mn-scoring-total-hint" style="color:var(--accent);">(Tổng 20đ)</small></label>
                    <input type="text" id="edit-mn-scoring-maxes" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="VD: 4, 4, 3, 3, 3, 3" />
                  </div>
                </div>
                <div class="form-row-2" id="edit-mn-goal-row" style="margin-top:8px;">
                  <div class="form-group" style="margin:0;">
                    <label for="edit-mn-goal-score">🎯 Mục tiêu điểm Bộ đề</label>
                    <input type="number" id="edit-mn-goal-score" step="0.25" min="0" max="100" placeholder="VD: 18.5 (để trống = không đặt)" />
                  </div>
                  <div class="form-group" style="margin:0;">
                    <label for="edit-mn-goal-deadline">📅 Hạn hoàn thành Bộ đề</label>
                    <input type="date" id="edit-mn-goal-deadline" />
                  </div>
                </div>
                <div class="mastery-auto-level-controls">
                  <button type="button" class="btn-ghost btn-sm" id="btn-mn-apply-cat-to-exams">Áp dụng Loại đề này cho các đề đã chấm bên trong</button>
                </div>
              </div>
              <div class="mastery-auto-level-box hidden" id="edit-mn-exam-item-box">
                <div class="mastery-auto-level-text" id="edit-mn-exam-result-info">Chưa làm</div>
                <div class="form-row-2" style="align-items:end;">
                  <div class="form-group" style="margin:0;">
                    <label for="edit-mn-exam-dur">Thời gian làm riêng (phút)</label>
                    <input type="number" id="edit-mn-exam-dur" min="0" max="360" placeholder="0 = theo bộ đề / môn" />
                  </div>
                  <button type="button" class="btn-ghost btn-sm accent-outline" id="btn-mn-open-exam-modal">✎ Mở bảng nhập/sửa điểm</button>
                </div>
              </div>
              <div class="form-row-2" id="edit-mn-leaf-fields">
                <div class="form-group">
                  <label for="edit-mn-status">Trạng thái Pomodoro</label>
                  <select id="edit-mn-status">
                    <option value="backlog">Backlog</option>
                    <option value="todo">Todo</option>
                    <option value="in_progress">In Progress</option>
                    <option value="done">Done</option>
                    <option value="canceled">Canceled</option>
                  </select>
                </div>
                <div class="form-group">
                  <label for="edit-mn-level">Mức độ làm chủ</label>
                  <select id="edit-mn-level">
                    <option value="0">Chưa ôn</option>
                    <option value="1">Còn yếu</option>
                    <option value="2">Tạm ổn</option>
                    <option value="3">Vững</option>
                  </select>
                </div>
              </div>
              <div class="mastery-auto-level-box hidden" id="edit-mn-branch-box">
                <div class="mastery-auto-level-text" id="edit-mn-auto-text"></div>
                <div class="mastery-auto-level-controls">
                  <select id="edit-mn-bulk-level">
                    <option value="0">Chưa ôn</option>
                    <option value="1">Còn yếu</option>
                    <option value="2">Tạm ổn</option>
                    <option value="3">Vững</option>
                  </select>
                  <button type="button" class="btn-ghost btn-sm" id="btn-mn-apply-bulk-level">Đặt mức độ cho toàn bộ con</button>
                </div>
                <div class="mastery-auto-level-controls">
                  <select id="edit-mn-bulk-status">
                    <option value="backlog">Backlog</option>
                    <option value="todo">Todo</option>
                    <option value="in_progress">In Progress</option>
                    <option value="done">Done</option>
                    <option value="canceled">Canceled</option>
                  </select>
                  <button type="button" class="btn-ghost btn-sm" id="btn-mn-apply-bulk-status">Đặt trạng thái cho toàn bộ con</button>
                </div>
              </div>
              <div class="form-row-2">
                <div class="form-group">
                  <label for="edit-mn-priority">Độ ưu tiên (Priority)</label>
                  <select id="edit-mn-priority">
                    <option value="none">Không</option>
                    <option value="low">↓ Thấp</option>
                    <option value="medium">• Trung bình</option>
                    <option value="high">↑ Cao</option>
                  </select>
                </div>
                <div class="form-group">
                  <label for="edit-mn-due">Hạn chót (Due date)</label>
                  <input type="date" id="edit-mn-due" />
                </div>
              </div>
              <div class="form-group">
                <label for="edit-mn-note">Ghi chú ôn tập / công thức / bẫy hay gặp</label>
                <textarea id="edit-mn-note" rows="3" placeholder="VD: Chú ý điều kiện cực trị, kiểm tra TXĐ..."></textarea>
              </div>
              <div class="form-group">
                <label for="edit-mn-link">Link bài giảng / tài liệu (tùy chọn)</label>
                <input type="text" id="edit-mn-link" placeholder="https://..." />
                <div class="subtopic-res-picker-wrap hidden" id="edit-mn-res-wrap">
                  <select id="edit-mn-res-picker"></select>
                </div>
              </div>
              <div class="modal-footer">
                <button type="button" class="btn-ghost" id="btn-cancel-mn-edit">Hủy</button>
                <button type="submit" class="btn-primary">Lưu thay đổi</button>
              </div>
            </form>
          </div>
        </div>`;
      document.body.appendChild(wrap.firstElementChild);
    }

    if (!document.getElementById('modal-mastery-batch-exams')) {
      const wrap = document.createElement('div');
      wrap.innerHTML = `
        <div class="modal-backdrop hidden" id="modal-mastery-batch-exams">
          <div class="modal-box">
            <div class="modal-header">
              <h2>🗂 Tạo nhanh Bộ đề / Sinh thêm đề</h2>
              <button type="button" class="btn-icon" id="btn-close-batch-exams">✕</button>
            </div>
            <form class="modal-body" id="form-mastery-batch-exams">
              <div class="form-row-2">
                <div class="form-group">
                  <label for="batch-ex-subject">Môn học</label>
                  <select id="batch-ex-subject"></select>
                </div>
                <div class="form-group">
                  <label for="batch-ex-parent">Vị trí / Nhánh đích</label>
                  <select id="batch-ex-parent"></select>
                </div>
              </div>
              <div class="form-group" id="batch-ex-set-name-group">
                <label for="batch-ex-set-name">Tên Bộ đề / Sách luyện đề *</label>
                <input type="text" id="batch-ex-set-name" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="VD: Thực chiến luyện đề hóa, Bộ 18 đề cuối kì..." />
              </div>
              <div class="form-row-2">
                <div class="form-group">
                  <label for="batch-ex-prefix">Tiền tố tên đề</label>
                  <input type="text" id="batch-ex-prefix" value="Đề số" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="VD: Đề số, Đề minh họa" required />
                </div>
                <div class="form-group">
                  <label for="batch-ex-pad">Độ rộng số (đệm 0)</label>
                  <select id="batch-ex-pad">
                    <option value="1">Không đệm (1, 2...)</option>
                    <option value="2" selected>2 chữ số (01, 02...)</option>
                    <option value="3">3 chữ số (001, 002...)</option>
                  </select>
                </div>
              </div>
              <div class="form-row-3">
                <div class="form-group">
                  <label for="batch-ex-start">Số bắt đầu</label>
                  <input type="number" id="batch-ex-start" min="0" max="9999" value="1" required />
                </div>
                <div class="form-group">
                  <label for="batch-ex-count">Số lượng (1–200)</label>
                  <input type="number" id="batch-ex-count" min="1" max="200" value="40" required />
                </div>
                <div class="form-group">
                  <label for="batch-ex-duration">Thời gian (phút)</label>
                  <input type="number" id="batch-ex-duration" min="1" max="360" value="50" required />
                </div>
              </div>
              <div class="form-group">
                <label for="batch-ex-category">Loại đề (phân tách biểu đồ &amp; bảng luyện đề)</label>
                <select id="batch-ex-category"></select>
              </div>
              <div class="form-group hidden" id="batch-ex-hsg-options">
                <label for="batch-ex-scoring-preset">Thang điểm mặc định (HSG Toán)</label>
                <select id="batch-ex-scoring-preset"></select>
                <label class="batch-hsg-sync-check" id="batch-ex-sync-hsg-wrap" style="margin-top:8px;">
                  <input type="checkbox" id="batch-ex-sync-hsg" />
                  <span>🔗 Đồng bộ Bộ đề này sang Kho Bộ Đề Riêng (HSG)</span>
                </label>
              </div>
              <div class="outline-live-preview has-data" id="batch-ex-preview"></div>
              <div class="modal-footer">
                <button type="button" class="btn-ghost" id="btn-cancel-batch-exams">Hủy</button>
                <button type="submit" class="btn-primary">✓ Tạo bộ đề ngay</button>
              </div>
            </form>
          </div>
        </div>`;
      document.body.appendChild(wrap.firstElementChild);
    }

    if (!document.getElementById('modal-exam-submit-bridge')) {
      const wrap = document.createElement('div');
      wrap.innerHTML = `
        <div class="modal-backdrop hidden" id="modal-exam-submit-bridge">
          <div class="modal-box">
            <div class="modal-header">
              <h2>Hoàn thành bài thi thử</h2>
              <button type="button" class="btn-icon" id="btn-close-exam-bridge">✕</button>
            </div>
            <div class="modal-body">
              <div class="bridge-mastery-ref-badge hidden" id="bridge-mastery-ref-badge"></div>
              <p style="font-size:13px;color:var(--text-muted);margin:0;">
                Kiểm tra lại thông tin trước khi chuyển thẳng sang <strong>Bảng luyện đề</strong>:
              </p>
              <div class="form-row-2">
                <div class="form-group">
                  <label>Môn thi</label>
                  <select id="bridge-exam-subject">
                    <option value="hsg">HSG Toán</option>
                    <option value="toan">Toán TN</option>
                    <option value="ly">Vật lí</option>
                    <option value="hoa">Hóa học</option>
                  </select>
                </div>
                <div class="form-group">
                  <label>Thời gian làm thực tế (phút)</label>
                  <input type="number" id="bridge-exam-duration" min="1" max="300" value="50" />
                </div>
              </div>
              <div class="form-group">
                <label>Tên đề thi</label>
                <input type="text" id="bridge-exam-name" placeholder="VD: Đề thi thử Sở TP.HCM lần 1..." />
              </div>
              <div class="bridge-actions">
                <button type="button" class="btn-primary" id="btn-bridge-grade-now">✓ Nhập điểm ngay</button>
                <button type="button" class="btn-ghost accent-outline" id="btn-bridge-pending">⏳ Lưu Chờ chấm</button>
                <button type="button" class="btn-ghost" id="btn-bridge-cancel">Chỉ đóng</button>
              </div>
            </div>
          </div>
        </div>`;
      document.body.appendChild(wrap.firstElementChild);
    }

    if (!document.getElementById('modal-auto-review')) {
      const wrap = document.createElement('div');
      wrap.innerHTML = `
        <div class="modal-backdrop hidden" id="modal-auto-review">
          <div class="modal-box modal-lg">
            <div class="modal-header">
              <h2>⚡ Xếp lịch ôn dạng yếu tự động</h2>
              <button type="button" class="btn-icon" id="btn-close-auto-review">✕</button>
            </div>
            <div class="modal-body auto-review-body">
              <div class="auto-review-summary" id="auto-review-summary"></div>

              <div class="auto-review-config" id="auto-review-config">
                <div class="auto-review-config-grid">
                  <div class="form-group">
                    <label for="auto-rev-days">Xếp trong</label>
                    <select id="auto-rev-days">
                      <option value="3">3 ngày tới</option>
                      <option value="5">5 ngày tới</option>
                      <option value="7" selected>7 ngày tới</option>
                      <option value="14">14 ngày tới</option>
                    </select>
                  </div>
                  <div class="form-group">
                    <label for="auto-rev-duration">Thời lượng / buổi</label>
                    <select id="auto-rev-duration">
                      <option value="45">45 phút</option>
                      <option value="60" selected>60 phút</option>
                      <option value="90">90 phút</option>
                    </select>
                  </div>
                  <div class="form-group">
                    <label for="auto-rev-max-day">Tối đa / ngày</label>
                    <select id="auto-rev-max-day">
                      <option value="1">1 buổi / ngày</option>
                      <option value="2" selected>2 buổi / ngày</option>
                      <option value="3">3 buổi / ngày</option>
                    </select>
                  </div>
                  <div class="form-group">
                    <label for="auto-rev-scope">Phạm vi môn</label>
                    <select id="auto-rev-scope">
                      <option value="all" selected>Tất cả các môn</option>
                      <option value="current">Chỉ môn đang xem</option>
                    </select>
                  </div>
                </div>

                <div class="auto-review-windows-row">
                  <div class="auto-review-windows">
                    <label class="auto-rev-window-chk">
                      <input type="checkbox" id="auto-rev-slot-evening" checked />
                      <span>Tối (19:00–23:00)</span>
                    </label>
                    <label class="auto-rev-window-chk">
                      <input type="checkbox" id="auto-rev-slot-weekend" checked />
                      <span>T7 &amp; CN (08:00–11:30, 14:00–17:30)</span>
                    </label>
                    <label class="auto-rev-window-chk">
                      <input type="checkbox" id="auto-rev-slot-morning" />
                      <span>Sáng sớm T2–T6 (05:00–06:30)</span>
                    </label>
                  </div>
                  <button type="button" class="btn-ghost btn-sm" id="btn-auto-rev-recalc">↻ Tính lại lịch trống</button>
                </div>
              </div>

              <div class="auto-review-preview-head">
                <span class="auto-review-preview-label">Xem trước lịch ôn (tránh TKB 12A2, lịch cố định &amp; việc đã có · đệm 15p)</span>
                <button type="button" class="btn-link-muted" id="btn-auto-rev-toggle-all">Bỏ chọn tất cả</button>
              </div>
              <div class="auto-review-preview-list" id="auto-review-preview-list"></div>
              <div class="auto-review-overflow-note hidden" id="auto-review-overflow-note"></div>

              <div class="modal-footer auto-review-footer">
                <button type="button" class="btn-ghost" id="btn-cancel-auto-review">Hủy</button>
                <button type="button" class="btn-primary" id="btn-auto-rev-apply">✓ Đẩy 0 buổi vào Lịch tuần</button>
              </div>
            </div>
          </div>
        </div>`;
      document.body.appendChild(wrap.firstElementChild);
    }

    if (!document.getElementById('modal-schedule-exam-set')) {
      const wrap = document.createElement('div');
      wrap.innerHTML = `
        <div class="modal-backdrop hidden" id="modal-schedule-exam-set">
          <div class="modal-box modal-lg">
            <div class="modal-header">
              <h2 id="sched-set-modal-title">📅 Rải lịch bộ đề tự động</h2>
              <button type="button" class="btn-icon" id="btn-close-schedule-set">✕</button>
            </div>
            <div class="modal-body auto-review-body">
              <div class="auto-review-summary" id="sched-set-summary"></div>

              <div class="auto-review-config sched-set-config">
                <div class="sched-set-filter-row">
                  <div class="form-group">
                    <label for="sched-set-pick-mode">Chọn đề cần xếp</label>
                    <select id="sched-set-pick-mode">
                      <option value="todo" selected>Tất cả đề chưa làm</option>
                      <option value="next_n">N đề tiếp theo</option>
                      <option value="range">Khoảng đề (từ số – đến số)</option>
                    </select>
                  </div>
                  <div class="form-group hidden" id="sched-set-nextn-wrap">
                    <label for="sched-set-nextn">Số đề (N)</label>
                    <input type="number" id="sched-set-nextn" min="1" max="100" value="5" />
                  </div>
                  <div class="form-group hidden" id="sched-set-range-wrap">
                    <label>Khoảng từ – đến</label>
                    <div class="sched-set-range-pair">
                      <input type="number" id="sched-set-range-from" min="1" max="200" value="1" />
                      <span>–</span>
                      <input type="number" id="sched-set-range-to" min="1" max="200" value="5" />
                    </div>
                  </div>
                  <div class="form-group">
                    <label for="sched-set-start-date">Ngày bắt đầu</label>
                    <input type="date" id="sched-set-start-date" />
                  </div>
                </div>

                <div class="auto-review-config-grid">
                  <div class="form-group">
                    <label for="sched-set-duration">Thời lượng / đề (phút)</label>
                    <input type="number" id="sched-set-duration" min="30" max="360" value="120" />
                  </div>
                  <div class="form-group">
                    <label for="sched-set-max-per-day">Tối đa / ngày</label>
                    <select id="sched-set-max-per-day">
                      <option value="1" selected>1 đề / ngày</option>
                      <option value="2">2 đề / ngày</option>
                    </select>
                  </div>
                  <div class="form-group">
                    <label for="sched-set-reminder">Nhắc lịch PWA</label>
                    <select id="sched-set-reminder">
                      <option value="inherit" selected>Mặc định (15p)</option>
                      <option value="30">Trước 30 phút</option>
                      <option value="60">Trước 60 phút</option>
                      <option value="off">Tắt nhắc</option>
                    </select>
                  </div>
                </div>

                <div class="sched-set-dow-row">
                  <span class="sched-set-sub-lbl">Các thứ xếp lịch:</span>
                  <div class="sched-set-dow-pills" id="sched-set-dow-pills">
                    <label class="auto-rev-win-check"><input type="checkbox" value="1" /><span>T2</span></label>
                    <label class="auto-rev-win-check"><input type="checkbox" value="2" /><span>T3</span></label>
                    <label class="auto-rev-win-check"><input type="checkbox" value="3" /><span>T4</span></label>
                    <label class="auto-rev-win-check"><input type="checkbox" value="4" /><span>T5</span></label>
                    <label class="auto-rev-win-check"><input type="checkbox" value="5" /><span>T6</span></label>
                    <label class="auto-rev-win-check"><input type="checkbox" value="6" checked /><span>T7</span></label>
                    <label class="auto-rev-win-check"><input type="checkbox" value="0" checked /><span>CN</span></label>
                  </div>
                </div>

                <div class="auto-review-windows">
                  <label class="auto-rev-win-check">
                    <input type="checkbox" id="sched-set-win-evening" checked />
                    <span>Tối (19:00–23:00)</span>
                  </label>
                  <label class="auto-rev-win-check">
                    <input type="checkbox" id="sched-set-win-weekend" checked />
                    <span>Cuối tuần (08:00–11:30 &amp; 14:00–17:30)</span>
                  </label>
                  <label class="auto-rev-win-check">
                    <input type="checkbox" id="sched-set-win-morning" />
                    <span>Sáng sớm (05:00–06:30)</span>
                  </label>
                  <label class="auto-rev-win-check">
                    <input type="checkbox" id="sched-set-win-afternoon" />
                    <span>Chiều (14:00–17:30)</span>
                  </label>
                </div>
              </div>

              <div class="sched-set-quick-list" id="sched-set-quick-list"></div>
              <div class="auto-review-preview-list" id="sched-set-preview-list"></div>
              <div class="auto-review-overflow-note hidden" id="sched-set-overflow-note"></div>

              <div class="modal-footer auto-review-footer">
                <button type="button" class="btn-ghost" id="btn-cancel-schedule-set">Hủy</button>
                <button type="button" class="btn-primary" id="btn-sched-set-apply">✓ Đẩy 0 đề vào Lịch tuần</button>
              </div>
            </div>
          </div>
        </div>`;
      document.body.appendChild(wrap.firstElementChild);
    }

    const topicsInp = document.getElementById('exam-topics');
    if (topicsInp && !document.getElementById('exam-mastery-chips')) {
      const chipWrap = document.createElement('div');
      chipWrap.id = 'exam-mastery-chips';
      chipWrap.className = 'exam-mastery-chips';
      topicsInp.insertAdjacentElement('afterend', chipWrap);
    }

    if (!document.getElementById('ms-bulk-bar')) {
      const wrap = document.createElement('div');
      wrap.innerHTML = `
        <div class="ms-bulk-bar hidden" id="ms-bulk-bar" role="region" aria-label="Thao tác hàng loạt">
          <div class="ms-bulk-bar-info">
            <span class="ms-bulk-count" id="ms-bulk-count">Đã chọn 0</span>
            <button type="button" class="btn-ghost btn-sm ms-bulk-clear-btn" id="btn-bulk-clear">Bỏ chọn</button>
          </div>
          <div class="ms-bulk-bar-actions">
            <div class="ms-bulk-lvl-group" role="group" aria-label="Đổi mức độ hàng loạt">
              <button type="button" class="ms-bulk-lvl-btn lvl-0" data-bulk-level="0" title="Đặt Chưa ôn">0</button>
              <button type="button" class="ms-bulk-lvl-btn lvl-1" data-bulk-level="1" title="Đặt Còn yếu">1</button>
              <button type="button" class="ms-bulk-lvl-btn lvl-2" data-bulk-level="2" title="Đặt Tạm ổn">2</button>
              <button type="button" class="ms-bulk-lvl-btn lvl-3" data-bulk-level="3" title="Đặt Vững">3</button>
            </div>
            <button type="button" class="btn-ghost btn-sm ms-bulk-act-btn" id="btn-bulk-due">📅 Hạn</button>
            <button type="button" class="btn-primary btn-sm ms-bulk-act-btn" id="btn-bulk-move">↪ Chuyển</button>
          </div>
        </div>`;
      document.body.appendChild(wrap.firstElementChild);
    }

    if (!document.getElementById('modal-bulk-due')) {
      const wrap = document.createElement('div');
      wrap.innerHTML = `
        <div class="modal-backdrop hidden" id="modal-bulk-due">
          <div class="modal-box" style="max-width:390px;">
            <div class="modal-header">
              <h2>📅 Gắn hạn ôn hàng loạt</h2>
              <button type="button" class="btn-icon" data-close-modal="modal-bulk-due">✕</button>
            </div>
            <form class="modal-body" id="form-bulk-due">
              <div class="form-group">
                <label for="bulk-due-input">Ngày hạn ôn tập cho <strong id="bulk-due-count-lbl">0</strong> mục đã chọn</label>
                <input type="date" id="bulk-due-input" />
              </div>
              <div class="modal-footer">
                <button type="button" class="btn-ghost btn-sm" id="btn-bulk-due-clear">Xóa hạn</button>
                <div class="modal-footer-right">
                  <button type="button" class="btn-ghost" data-close-modal="modal-bulk-due">Hủy</button>
                  <button type="submit" class="btn-primary">Áp dụng</button>
                </div>
              </div>
            </form>
          </div>
        </div>`;
      document.body.appendChild(wrap.firstElementChild);
    }

    if (!document.getElementById('modal-bulk-move')) {
      const wrap = document.createElement('div');
      wrap.innerHTML = `
        <div class="modal-backdrop hidden" id="modal-bulk-move">
          <div class="modal-box" style="max-width:460px;">
            <div class="modal-header">
              <h2>↪ Chuyển nhánh hàng loạt</h2>
              <button type="button" class="btn-icon" data-close-modal="modal-bulk-move">✕</button>
            </div>
            <form class="modal-body" id="form-bulk-move">
              <div class="ms-bulk-move-hint" id="bulk-move-hint"></div>
              <div class="form-group">
                <label for="bulk-move-target">Chọn mục cha đích</label>
                <select id="bulk-move-target"></select>
              </div>
              <div class="modal-footer">
                <div class="modal-footer-right">
                  <button type="button" class="btn-ghost" data-close-modal="modal-bulk-move">Hủy</button>
                  <button type="submit" class="btn-primary">Chuyển nhánh</button>
                </div>
              </div>
            </form>
          </div>
        </div>`;
      document.body.appendChild(wrap.firstElementChild);
    }

    if (!document.getElementById('modal-goal-editor')) {
      const wrap = document.createElement('div');
      wrap.innerHTML = `
        <div class="modal-backdrop hidden" id="modal-goal-editor">
          <div class="modal-box" style="max-width:460px;">
            <div class="modal-header">
              <div style="min-width:0;">
                <h2 id="goal-editor-title">🎯 Đặt mục tiêu điểm &amp; nhịp độ</h2>
                <div class="mastery-modal-breadcrumb" id="goal-editor-context"></div>
              </div>
              <button type="button" class="btn-icon" data-close-modal="modal-goal-editor">✕</button>
            </div>
            <form class="modal-body" id="form-goal-editor" autocomplete="off">
              <div class="ms-goal-modal-stats hidden" id="goal-editor-stats"></div>
              <div class="form-group">
                <label for="goal-editor-score">Điểm mục tiêu (<span id="goal-editor-max-label">thang 20</span>)</label>
                <input type="number" id="goal-editor-score" step="0.25" min="0" max="100" placeholder="VD: 18.5" />
              </div>
              <div class="form-group">
                <label for="goal-editor-deadline">Hạn hoàn thành</label>
                <input type="date" id="goal-editor-deadline" />
                <div class="ms-goal-preset-row">
                  <button type="button" class="btn-ghost btn-sm" id="btn-goal-preset-hsg">📅 Ngày thi HSG (26/01/2027)</button>
                  <button type="button" class="btn-ghost btn-sm" id="btn-goal-preset-thpt">📅 Ngày thi TN THPT</button>
                </div>
              </div>
              <div class="form-group">
                <label for="goal-editor-note">Ghi chú mục tiêu (tùy chọn)</label>
                <input type="text" id="goal-editor-note" maxlength="140" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="VD: Ưu tiên giữ sạch lỗi câu 1–3" />
              </div>
              <div class="modal-footer">
                <button type="button" class="btn-danger hidden" id="btn-goal-editor-delete">Xóa mục tiêu</button>
                <div class="modal-footer-right">
                  <button type="button" class="btn-ghost" data-close-modal="modal-goal-editor">Hủy</button>
                  <button type="submit" class="btn-primary">Lưu mục tiêu</button>
                </div>
              </div>
            </form>
          </div>
        </div>`;
      const modalEl = wrap.firstElementChild;
      document.body.appendChild(modalEl);
      if (typeof window.hardenVietnameseTextInputs === 'function') {
        window.hardenVietnameseTextInputs(modalEl);
      }
    }
  }

  // ================= 2. TODAY DASHBOARD (MÀN HÌNH HÔM NAY) =================
  function renderTodayDashboard() {
    const body = document.getElementById('today-dashboard-body');
    if (!body || typeof state === 'undefined' || !state) return;

    const now = new Date();
    const todayISO = formatDateISO(now);
    const dow = now.getDay();
    const nowMin = now.getHours() * 60 + now.getMinutes();

    const heading = document.getElementById('today-heading-date');
    if (heading) {
      heading.textContent = `${DAY_NAMES_FULL[dow]}, ${formatDateVN(todayISO)}`;
    }

    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const hsgDiff = Math.ceil((new Date(2027, 0, 26) - todayMidnight) / 86400000);
    const thptDiff = Math.ceil((parseDateISO(state.settings.thptDate) - todayMidnight) / 86400000);

    const goals = getGoalsForDate(todayISO);

    const schoolItems = [];
    if (dow >= 1 && dow <= 5 && Array.isArray(SCHOOL_PERIODS)) {
      SCHOOL_PERIODS.forEach(p => {
        if (p.onlyMonday && dow !== 1) return;
        const cfg = state.schoolSchedule?.[`${dow}_${p.id}`];
        const slotTasks = state.schoolDayTasks?.[`${todayISO}_${p.id}`] || [];
        const hasSubject = cfg && cfg.name && cfg.name.trim();
        if (!hasSubject && !slotTasks.length) return;
        const st = hasSubject ? getSchoolSubjectStyle(cfg.name) : { accent: '#9aa0a6', isCustom: false };
        const isSelfStudy = Boolean(hasSubject && (cfg.kind === 'self_study' || st.isCustom));
        schoolItems.push({
          kind: 'school',
          startMin: p.startMin,
          endMin: p.endMin,
          title: hasSubject ? cfg.name : p.label,
          subLabel: isSelfStudy ? `${p.label} · Giờ khác / Tự học` : p.label,
          accent: st.accent,
          slotTasks,
          slotCfg: cfg || null,
          hasSubject: Boolean(hasSubject),
          meta: `${todayISO}|${dow}|${p.id}`
        });
      });
    }

    const fixedItems = (state.fixedTkb || []).filter(f => Number(f.dayOfWeek) === dow).map(f => {
      const sub = SUBJECTS[f.subject] || SUBJECTS.other;
      return {
        kind: 'fixed',
        startMin: f.startMin,
        endMin: f.endMin,
        title: f.title,
        subLabel: 'Lịch cố định',
        accent: sub.color,
        fixedItem: f
      };
    });

    const taskItems = (state.tasks || []).filter(t => t.date === todayISO).map(t => {
      const sub = SUBJECTS[t.subject] || SUBJECTS.other;
      return {
        kind: 'task',
        startMin: t.startMin,
        endMin: t.endMin,
        title: t.title,
        subLabel: sub.name,
        accent: sub.color,
        task: t
      };
    });

    const showSchoolToday = state.settings?.todayShowSchoolTkb !== false;
    const showFixedToday = state.settings?.todayShowFixedTkb !== false;

    const timeline = [];
    if (showSchoolToday) timeline.push(...schoolItems);
    if (showFixedToday) timeline.push(...fixedItems);
    timeline.push(...taskItems);

    timeline.sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);

    const hiddenSchoolCount = showSchoolToday ? 0 : schoolItems.length;
    const hiddenFixedCount = showFixedToday ? 0 : fixedItems.length;
    const totalHiddenTkb = hiddenSchoolCount + hiddenFixedCount;
    const hiddenSchoolTaskSlots = showSchoolToday
      ? 0
      : schoolItems.filter(it => Array.isArray(it.slotTasks) && it.slotTasks.some(x => !x.done)).length;

    const R = window.StudyOSReminders;
    const renderTodayRemBadge = (kind, obj) => {
      if (!R || typeof R.formatReminderBadgeText !== 'function') return '';
      const txt = R.formatReminderBadgeText(kind, obj);
      if (!txt) return '';
      const tip = typeof R.formatReminderReadable === 'function' ? R.formatReminderReadable(kind, obj) : '';
      return `<span class="today-rem-badge ${txt === '🔕' ? 'is-off' : ''}" title="${escapeHtml(tip)}">${escapeHtml(txt)}</span>`;
    };

    let markedUpcoming = false;
    const timelineHtml = timeline.length ? timeline.map(item => {
      const isNow = nowMin >= item.startMin && nowMin < item.endMin;
      const isPast = nowMin >= item.endMin;
      let stateBadge = '';
      if (isNow) {
        stateBadge = `<span class="today-pill-live">Đang diễn ra</span>`;
      } else if (!isPast && !markedUpcoming) {
        markedUpcoming = true;
        stateBadge = `<span class="today-pill-next">Sắp tới</span>`;
      }

      if (item.kind === 'school') {
        const pendingCnt = item.slotTasks.filter(x => !x.done).length;
        const hasKt = item.slotTasks.some(x => !x.done && x.tag === 'Kiểm tra');
        const taskTag = item.slotTasks.length
          ? (hasKt
              ? `<span class="slot-task-badge has-exam">KT (${pendingCnt})</span>`
              : (pendingCnt > 0
                  ? `<span class="slot-task-badge">${pendingCnt} việc</span>`
                  : `<span class="slot-task-badge all-done">✓ Xong</span>`))
          : '';
        const remBadgeHtml = item.hasSubject ? renderTodayRemBadge('school', item.slotCfg) : '';
        return `
          <div class="today-tl-item ${isNow ? 'is-now' : ''} ${isPast ? 'is-past' : ''}"
               style="--tl-accent:${item.accent};" data-today-school="${item.meta}">
            <div class="today-tl-time">${minToTimeStr(item.startMin)}<small>${minToTimeStr(item.endMin)}</small></div>
            <div class="today-tl-body">
              <div class="today-tl-top">
                <strong class="today-tl-title">${escapeHtml(item.title)}</strong>
                <div class="today-tl-badges">${remBadgeHtml}${stateBadge}${taskTag}</div>
              </div>
              <div class="today-tl-sub">${escapeHtml(item.subLabel)} · TKB trường</div>
            </div>
          </div>`;
      }

      if (item.kind === 'fixed') {
        const remBadgeHtml = renderTodayRemBadge('fixed', item.fixedItem);
        return `
          <div class="today-tl-item ${isNow ? 'is-now' : ''} ${isPast ? 'is-past' : ''}"
               style="--tl-accent:${item.accent};" data-today-fixed="true" title="Nhấn để chỉnh TKB cố định & giờ nhắc">
            <div class="today-tl-time">${minToTimeStr(item.startMin)}<small>${minToTimeStr(item.endMin)}</small></div>
            <div class="today-tl-body">
              <div class="today-tl-top">
                <strong class="today-tl-title">[TKB] ${escapeHtml(item.title)}</strong>
                <div class="today-tl-badges">${remBadgeHtml}${stateBadge}</div>
              </div>
              <div class="today-tl-sub">${escapeHtml(item.subLabel)}</div>
            </div>
          </div>`;
      }

      const t = item.task;
      const remBadgeHtml = renderTodayRemBadge('task', t);
      let todayExamActionsHtml = '';
      if (t.masteryExamRef && t.masteryExamRef.nodeId && !t.done && t.status !== 'done') {
        const foundEx = window.StudyOSMastery?.findNode?.(t.masteryExamRef.nodeId, t.masteryExamRef.subjectId);
        const hsgRef = foundEx?.node?.hsgSyncRef
          || (t.masteryExamRef.hsgSetId && t.masteryExamRef.hsgExamId
            ? { setId: t.masteryExamRef.hsgSetId, examId: t.masteryExamRef.hsgExamId }
            : null);
        const hsgUrl = (hsgRef && hsgRef.setId && hsgRef.examId && window.StudyOSHsgSetsSync?.buildExamDeepLink)
          ? normalizeUrl(window.StudyOSHsgSetsSync.buildExamDeepLink(hsgRef.setId, hsgRef.examId, { tab: 'exam' }))
          : '';
        todayExamActionsHtml = `
          <div class="today-tl-exam-actions">
            <button type="button" class="today-tl-act-btn is-timer" data-today-exam-timer="${t.id}" title="Bấm giờ Thi thật đề này">⏱ Thi</button>
            ${hsgUrl ? `<a class="today-tl-act-btn is-hsg" href="${escapeHtml(hsgUrl)}" target="_blank" rel="noopener noreferrer" data-today-stop="1" title="Mở đề trên Kho HSG">📄 Đề ↗</a>` : ''}
          </div>
        `;
      }
      return `
        <div class="today-tl-item status-${t.status} ${isNow ? 'is-now' : ''} ${isPast ? 'is-past' : ''}"
             style="--tl-accent:${item.accent};" data-today-task="${t.id}">
          <div class="today-tl-time">${minToTimeStr(item.startMin)}<small>${minToTimeStr(item.endMin)}</small></div>
          <div class="today-tl-body">
            <div class="today-tl-top">
              <div style="display:flex;align-items:center;gap:7px;min-width:0;">
                <span class="status-dot ${t.status}" data-today-cycle="${t.id}" title="Đổi trạng thái">${STATUS_SYMBOL[t.status] || ''}</span>
                <strong class="today-tl-title">${escapeHtml(t.title)}</strong>
              </div>
              <div class="today-tl-badges">${remBadgeHtml}${stateBadge}</div>
            </div>
            <div class="today-tl-sub-row">
              <div class="today-tl-sub">${escapeHtml(item.subLabel)} · ${STATUS_LABELS[t.status] || t.status}</div>
              ${todayExamActionsHtml}
            </div>
          </div>
        </div>`;
    }).join('') : (totalHiddenTkb > 0
      ? `<div class="empty-state today-empty-filtered" style="padding:20px 12px;">
           <div>Hôm nay chưa có việc riêng nào.</div>
           <div class="today-empty-hidden-row">
             <span>Đang ẩn ${totalHiddenTkb} mốc thời khóa biểu.</span>
             <button type="button" class="btn-ghost btn-sm" data-today-show-all-tkb="1">Hiện lại TKB</button>
           </div>
         </div>`
      : `<div class="empty-state" style="padding:22px 12px;">Hôm nay chưa có lịch nào. Bấm <strong>＋ Thêm việc</strong> để lên kế hoạch!</div>`);

    const hiddenNoteHtml = totalHiddenTkb > 0
      ? `<span class="today-hidden-note">Đang ẩn ${totalHiddenTkb} mốc TKB${hiddenSchoolTaskSlots > 0 ? ` · <strong>${hiddenSchoolTaskSlots} tiết có việc</strong>` : ''}</span>`
      : '';

    body.innerHTML = `
      <div class="today-cd-grid">
        <div class="today-cd-card">
          <span>HSG Toán TP.HCM</span>
          <strong>${hsgDiff > 0 ? `Còn ${hsgDiff} ngày` : (hsgDiff === 0 ? 'Hôm nay!' : 'Đã thi')}</strong>
        </div>
        <div class="today-cd-card">
          <span>TN THPT (${formatDateVN(state.settings.thptDate)})</span>
          <strong>${thptDiff > 0 ? `Còn ${thptDiff} ngày` : (thptDiff === 0 ? 'Hôm nay!' : 'Đã thi')}</strong>
        </div>
      </div>

      <div class="today-card">
        <div class="today-goals-head">
          <div class="today-card-title">Mục tiêu hôm nay (${goals.filter(g => g && g.done).length}/${goals.length})</div>
          ${(() => {
            const maxG = window.StudyOSGoalsLink?.MAX_DAILY_GOALS || 8;
            return goals.length < maxG
              ? `<button type="button" class="btn-ghost today-goal-add-btn" data-today-goal-add="${todayISO}" title="Thêm mục tiêu mới (tối đa ${maxG})">+ Thêm mục tiêu</button>`
              : `<span class="today-goals-max-badge">Đã đủ ${maxG}/${maxG}</span>`;
          })()}
        </div>
        <div class="today-goals-list">
          ${(() => {
            const GL = window.StudyOSGoalsLink;
            const minG = GL?.DEFAULT_DAILY_GOALS || 3;
            return goals.map((g, idx) => {
              const gLinks = (GL && typeof GL.getGoalLinks === 'function')
                ? GL.getGoalLinks(g)
                : (g.link ? [g.link] : []);
              const hasLinks = gLinks.length > 0;
              const hasContent = Boolean(g.text || g.done || hasLinks || goals.length > minG);
              const chipHtml = (hasLinks && GL && typeof GL.renderGoalLinkChipHtml === 'function')
                ? GL.renderGoalLinkChipHtml(todayISO, idx, gLinks, { scope: 'today' })
                : '';
              const fbHtml = (GL && typeof GL.renderGoalFeedbackHtml === 'function')
                ? GL.renderGoalFeedbackHtml(todayISO, idx, { scope: 'today' })
                : '';
              return `
              <div class="goal-item-wrap">
                <div class="goal-item today-goal-row">
                  <button type="button" class="goal-check ${g.done ? 'done' : ''}" data-today-goal-toggle="${todayISO}|${idx}">
                    ${g.done ? '✓' : ''}
                  </button>
                  <input type="text" class="goal-input ${g.done ? 'done' : ''}"
                         data-today-goal-input="${todayISO}|${idx}"
                         value="${escapeHtml(g.text)}"
                         placeholder="Mục tiêu quan trọng ${idx + 1}..." />
                  <button type="button" class="goal-link-btn ${hasLinks ? 'has-link' : ''}"
                          data-today-goal-link="${todayISO}|${idx}"
                          title="${hasLinks ? `Đang gắn ${gLinks.length} mục — nhấn để thêm/đổi` : 'Gắn Chuyên đề / Đề thi (có thể chọn nhiều)'}"
                          aria-label="Gắn liên kết">🔗</button>
                  <button type="button" class="goal-clear-btn ${hasContent ? '' : 'is-empty'}"
                          data-today-goal-clear="${todayISO}|${idx}"
                          title="${goals.length > minG ? 'Xóa mục tiêu này' : 'Xóa nhanh mục tiêu này'}" aria-label="Xóa mục tiêu">✕</button>
                </div>
                ${chipHtml}
                ${fbHtml}
              </div>`;
            }).join('');
          })()}
        </div>
      </div>

      <div class="today-card">
        <div class="today-card-head">
          <div class="today-card-title-wrap">
            <div class="today-card-title">Lịch trình hôm nay (${timeline.length} khung giờ)</div>
            ${hiddenNoteHtml}
          </div>
          <div class="today-tkb-toggles" role="group" aria-label="Ẩn hoặc hiện thời khóa biểu">
            <button type="button" class="today-tkb-chip ${showSchoolToday ? 'is-on' : 'is-off'}"
                    data-today-toggle-tkb="school" aria-pressed="${showSchoolToday ? 'true' : 'false'}"
                    title="Ẩn/hiện tiết học trên trường trong mục Hôm nay">
              <span class="today-tkb-dot"></span>
              <span>Tiết trường${schoolItems.length ? ` (${schoolItems.length})` : ''}</span>
            </button>
            <button type="button" class="today-tkb-chip ${showFixedToday ? 'is-on' : 'is-off'}"
                    data-today-toggle-tkb="fixed" aria-pressed="${showFixedToday ? 'true' : 'false'}"
                    title="Ẩn/hiện TKB cố định trong mục Hôm nay">
              <span class="today-tkb-dot"></span>
              <span>TKB cố định${fixedItems.length ? ` (${fixedItems.length})` : ''}</span>
            </button>
          </div>
        </div>
        <div class="today-tl-list">${timelineHtml}</div>
      </div>

      ${window.StudyOSJournalUI?.renderTodayJournalCard?.(todayISO) || ''}

      ${renderTodayHsgCard()}
    `;
    if (typeof window.hardenVietnameseTextInputs === 'function') {
      window.hardenVietnameseTextInputs(body);
    }
  }

  // ================= 3. TOPIC MASTERY (BẢN ĐỒ CHUYÊN ĐỀ) =================
  function syncSubjectColorPicker(selectedColor) {
    const colorInp = document.getElementById('mastery-sub-color');
    if (colorInp) colorInp.value = selectedColor;
    document.querySelectorAll('#mastery-sub-color-picker .color-swatch-opt').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.subColor === selectedColor);
    });
  }

  function openSubjectModal(subObj) {
    ensureMasteryState();
    const modal = document.getElementById('modal-mastery-subject');
    if (!modal) return;
    const titleEl = document.getElementById('mastery-sub-modal-title');
    const nameInp = document.getElementById('mastery-sub-name');
    const saveBtn = document.getElementById('btn-save-mastery-subject');
    if (subObj) {
      editingSubjectId = subObj.id;
      titleEl.textContent = 'Chỉnh sửa môn học';
      saveBtn.textContent = 'Lưu thay đổi';
      nameInp.value = subObj.name || '';
      syncSubjectColorPicker(subObj.color || SUBJECT_COLORS[0]);
    } else {
      editingSubjectId = null;
      titleEl.textContent = 'Thêm môn học mới';
      saveBtn.textContent = '+ Thêm môn';
      nameInp.value = '';
      syncSubjectColorPicker(SUBJECT_COLORS[state.mastery.length % SUBJECT_COLORS.length]);
    }
    modal.classList.remove('hidden');
    setTimeout(() => nameInp.focus(), 30);
  }

  function populateNodeParentOptions(targetSubId, currentNodeId, currentParentId) {
    const parentSel = document.getElementById('edit-mn-parent');
    if (!parentSel) return;
    const M = window.StudyOSMastery;
    const maxDepth = getMaxDepth();
    const targetSub = state.mastery.find(s => s.id === targetSubId);
    const srcFound = M ? M.findNode(currentNodeId) : null;
    const excludedIds = srcFound && M ? M.collectSubtreeIds(srcFound.node) : new Set([currentNodeId]);
    const subtreeHeight = srcFound && M ? M.getSubtreeHeight(srcFound.node) : 1;

    const options = [
      `<option value="" ${!currentParentId ? 'selected' : ''}>(Gốc môn học — Cấp 1)</option>`
    ];

    if (targetSub && M && typeof M.walkSubject === 'function') {
      M.walkSubject(targetSub, (node, depth) => {
        if (depth >= maxDepth) return;
        if (excludedIds.has(node.id)) return;
        const wouldExceed = depth + subtreeHeight > maxDepth;
        const indent = '— '.repeat(depth - 1);
        const label = `${indent}${node.name} (C${depth})${wouldExceed ? ' [Quá 4 cấp]' : ''}`;
        const selected = currentParentId && node.id === currentParentId ? 'selected' : '';
        options.push(`<option value="${escapeHtml(node.id)}" ${selected} ${wouldExceed ? 'disabled' : ''}>${escapeHtml(label)}</option>`);
      });
    }

    parentSel.innerHTML = options.join('');
    if (!currentParentId || !parentSel.querySelector(`option[value="${CSS.escape(currentParentId)}"]:not([disabled])`)) {
      parentSel.value = '';
    }
  }

  function refreshNodeEditBranchSummary(node, depth) {
    const M = window.StudyOSMastery;
    const m = M ? M.getNodeMetrics(node, depth) : getTopicMetrics(node);
    const dLvl = MASTERY_LEVELS[m.derivedLevel] || MASTERY_LEVELS[0];
    const autoText = document.getElementById('edit-mn-auto-text');
    if (autoText) {
      autoText.innerHTML = `Tiến độ tự tính từ <strong>${m.leafCount} mục con</strong>: <strong>${dLvl.label} · ${m.pct}%</strong> (${m.doneLeafCount}/${m.activeLeafCount} Done).`;
    }
    const bulkLvl = document.getElementById('edit-mn-bulk-level');
    if (bulkLvl) bulkLvl.value = String(m.derivedLevel);
    const bulkSt = document.getElementById('edit-mn-bulk-status');
    if (bulkSt) bulkSt.value = m.derivedStatus || 'todo';
  }

  function populateNodeEditCategorySelect(selectedCatId) {
    const catSel = document.getElementById('edit-mn-exam-cat');
    if (!catSel) return;
    const cats = (typeof state !== 'undefined' && Array.isArray(state?.examCategories)) ? state.examCategories : [];
    const options = [
      `<option value="__auto__">✨ Tự tạo Loại đề riêng theo tên bộ</option>`,
      `<option value="">— Dùng mặc định theo môn —</option>`
    ].concat(cats.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`));
    catSel.innerHTML = options.join('');
    catSel.value = selectedCatId && cats.some(c => c.id === selectedCatId) ? selectedCatId : '';
  }

  function populateScoringPresetSelect(selEl, selectedKey) {
    if (!selEl) return;
    const presetsObj = window.StudyOSHsgSetsSync?.SCORING_PRESETS || {
      hsg_tphcm_6: { key: 'hsg_tphcm_6', label: 'HSG TP.HCM 6 câu (4-4-3-3-3-3 = 20đ)' }
    };
    const key = selectedKey || 'hsg_tphcm_6';
    selEl.innerHTML = Object.values(presetsObj).map(p =>
      `<option value="${escapeHtml(p.key)}" ${key === p.key ? 'selected' : ''}>${escapeHtml(p.label)}</option>`
    ).join('') + `<option value="custom" ${!presetsObj[key] ? 'selected' : ''}>Tùy chỉnh cấu trúc</option>`;
  }

  function parseScoringMaxesInput(str, existingTpl = null) {
    const nums = String(str || '')
      .split(/[,;\s+/]+/)
      .map(s => Number(s.replace(/đ/gi, '').trim()))
      .filter(n => Number.isFinite(n) && n > 0);
    if (!nums.length) return null;
    const oldQs = Array.isArray(existingTpl?.questions) ? existingTpl.questions : [];
    const questions = nums.map((mx, idx) => ({
      num: idx + 1,
      label: oldQs[idx]?.label || `Câu ${idx + 1}`,
      max: Math.round(Math.min(100, Math.max(0.25, mx)) * 100) / 100
    }));
    const syncApi = window.StudyOSHsgSetsSync;
    return syncApi && typeof syncApi.normalizeScoringTemplate === 'function'
      ? syncApi.normalizeScoringTemplate({ presetKey: 'custom', questions })
      : { presetKey: 'custom', maxScore: questions.reduce((s, q) => s + q.max, 0), questions };
  }

  function updateEditScoringHint() {
    const maxInp = document.getElementById('edit-mn-scoring-maxes');
    const hintEl = document.getElementById('edit-mn-scoring-total-hint');
    if (!maxInp || !hintEl) return;
    const parsed = parseScoringMaxesInput(maxInp.value);
    hintEl.textContent = parsed
      ? `(Tổng ${parsed.maxScore}đ · ${parsed.questions.length} câu)`
      : '(Nhập số, cách nhau dấu phẩy)';
  }

  function updateNodeEditKindUI() {
    const kindSel = document.getElementById('edit-mn-kind');
    if (!kindSel) return;
    const kind = kindSel.value || 'topic';
    const setBox = document.getElementById('edit-mn-exam-set-box');
    const itemBox = document.getElementById('edit-mn-exam-item-box');
    if (setBox) setBox.classList.toggle('hidden', kind !== 'exam_set');
    if (itemBox) itemBox.classList.toggle('hidden', kind !== 'exam');
  }

  function openNodeEditModal(subId, nodeId) {
    ensureMasteryState();
    const M = window.StudyOSMastery;
    const found = M ? M.findNode(nodeId, subId) : null;
    if (!found) return;

    const { subject, node, parent, depth, path } = found;
    editingNodeRef = {
      subId: subject.id,
      nodeId: node.id,
      origLevel: Number(node.level || 0),
      origStatus: node.status || 'todo',
      origKind: node.nodeKind || 'topic'
    };

    const titleEl = document.getElementById('edit-mn-modal-title');
    if (titleEl) {
      titleEl.textContent = `Chỉnh sửa ${getDepthLabel(depth - 1)} (Cấp ${depth})`;
    }
    const bcEl = document.getElementById('edit-mn-breadcrumb');
    if (bcEl) {
      const labels = [subject.name].concat(path.slice(0, -1).map(n => n.name));
      bcEl.textContent = labels.join(' › ');
    }

    document.getElementById('edit-mn-name').value = node.name || '';
    document.getElementById('edit-mn-priority').value = node.priority || 'none';
    document.getElementById('edit-mn-due').value = node.dueDate || '';
    document.getElementById('edit-mn-note').value = node.note || '';
    document.getElementById('edit-mn-link').value = node.link || '';

    const hasChildren = Array.isArray(node.subtopics) && node.subtopics.length > 0;
    const maxDepth = getMaxDepth();
    const kindSel = document.getElementById('edit-mn-kind');
    if (kindSel) {
      const examOpt = kindSel.querySelector('option[value="exam"]');
      const setOpt = kindSel.querySelector('option[value="exam_set"]');
      if (examOpt) examOpt.disabled = hasChildren;
      if (setOpt) setOpt.disabled = depth >= maxDepth;
      kindSel.value = node.nodeKind || 'topic';
    }

    populateNodeEditCategorySelect(node.examCategoryId || '');
    const setDurInp = document.getElementById('edit-mn-set-dur');
    if (setDurInp) setDurInp.value = node.examDuration > 0 ? String(node.examDuration) : '';
    const examDurInp = document.getElementById('edit-mn-exam-dur');
    if (examDurInp) examDurInp.value = node.examDuration > 0 ? String(node.examDuration) : '';

    const scoringPresetSel = document.getElementById('edit-mn-scoring-preset');
    const scoringMaxesInp = document.getElementById('edit-mn-scoring-maxes');
    if (scoringPresetSel && scoringMaxesInp) {
      const syncApi = window.StudyOSHsgSetsSync;
      const defMax = (typeof SUBJECTS !== 'undefined' && SUBJECTS[subject.id]?.maxScore) || 20;
      const rawTpl = node.scoringTemplate || (subject.id === 'hsg' ? null : { presetKey: 'essay_10_5q', questions: [{ num: 1, label: 'Câu 1', max: 2 }, { num: 2, label: 'Câu 2', max: 2 }, { num: 3, label: 'Câu 3', max: 2 }, { num: 4, label: 'Câu 4', max: 2 }, { num: 5, label: 'Câu 5', max: 2 }] });
      const tpl = syncApi?.normalizeScoringTemplate ? syncApi.normalizeScoringTemplate(rawTpl) : { presetKey: 'hsg_tphcm_6', maxScore: defMax, questions: [{ max: 4 }, { max: 4 }, { max: 3 }, { max: 3 }, { max: 3 }, { max: 3 }] };
      populateScoringPresetSelect(scoringPresetSel, tpl.presetKey);
      scoringMaxesInp.value = tpl.questions.map(q => q.max).join(', ');
      updateEditScoringHint();
    }

    const goalScoreInp = document.getElementById('edit-mn-goal-score');
    const goalDeadlineInp = document.getElementById('edit-mn-goal-deadline');
    if (goalScoreInp) {
      const eCtxMax = (M && typeof M.computeGoalPacing === 'function')
        ? M.computeGoalPacing({ subjectObj: subject, nodeObj: node }).maxScore
        : (Number(node.scoringTemplate?.maxScore) || Number(node.examMaxScore) || 20);
      goalScoreInp.max = String(eCtxMax);
      goalScoreInp.value = node.goal?.targetScore != null ? String(node.goal.targetScore) : '';
    }
    if (goalDeadlineInp) {
      goalDeadlineInp.value = node.goal?.targetDeadline || '';
    }

    const examResultEl = document.getElementById('edit-mn-exam-result-info');
    if (examResultEl && M && typeof M.resolveExamContext === 'function') {
      const eCtx = M.resolveExamContext(subject.id, node.id);
      if (eCtx?.linkedExam) {
        const le = eCtx.linkedExam;
        examResultEl.innerHTML = le.pending
          ? `⏳ Đang lưu trạng thái <strong>Chờ chấm</strong> (${formatDateVN(le.date)})`
          : `✓ Đã chấm điểm: <strong>${Number(le.totalScore).toFixed(2)} / ${le.maxScore}đ</strong> (${formatDateVN(le.date)})`;
      } else {
        examResultEl.innerHTML = `Chưa có bài làm · Thời gian mặc định: <strong>${eCtx?.duration || 50} phút</strong>`;
      }
    }
    updateNodeEditKindUI();

    const subSel = document.getElementById('edit-mn-subject');
    if (subSel) {
      subSel.innerHTML = state.mastery.map(s => `
        <option value="${escapeHtml(s.id)}" ${s.id === subject.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>
      `).join('');
    }
    populateNodeParentOptions(subject.id, node.id, parent ? parent.id : '');

    const leafFields = document.getElementById('edit-mn-leaf-fields');
    const branchBox = document.getElementById('edit-mn-branch-box');
    if (hasChildren) {
      leafFields?.classList.add('hidden');
      branchBox?.classList.remove('hidden');
      refreshNodeEditBranchSummary(node, depth);
    } else {
      leafFields?.classList.remove('hidden');
      branchBox?.classList.add('hidden');
      document.getElementById('edit-mn-status').value = node.status || 'todo';
      document.getElementById('edit-mn-level').value = String(node.level || 0);
    }

    const resWrap = document.getElementById('edit-mn-res-wrap');
    const resPicker = document.getElementById('edit-mn-res-picker');
    if (resWrap && resPicker) {
      const links = typeof window.getResourceLinksFlat === 'function' ? window.getResourceLinksFlat() : [];
      if (links.length) {
        resPicker.innerHTML = `<option value="">— Chọn nhanh link từ Khóa học & Tài nguyên —</option>` +
          links.map(l => {
            const label = l.groupName ? `${l.groupName} · ${l.title}` : l.title;
            return `<option value="${escapeHtml(l.url)}">${escapeHtml(label)}</option>`;
          }).join('');
        resWrap.classList.remove('hidden');
      } else {
        resWrap.classList.add('hidden');
      }
    }

    document.getElementById('modal-mastery-node-edit')?.classList.remove('hidden');
    setTimeout(() => document.getElementById('edit-mn-name')?.focus(), 30);
  }

  function detectBatchDefaultsFromNode(node) {
    const subs = Array.isArray(node?.subtopics) ? node.subtopics : [];
    let maxNum = 0;
    let detectedPrefix = '';
    let detectedPad = 2;
    subs.forEach(c => {
      const m = String(c?.name || '').trim().match(/^(.+?)\s*(\d+)\s*$/);
      if (m) {
        const num = parseInt(m[2], 10);
        if (Number.isFinite(num) && num >= maxNum) {
          maxNum = num;
          detectedPrefix = m[1].trim();
          detectedPad = Math.max(1, Math.min(3, m[2].length));
        }
      }
    });
    return {
      prefix: detectedPrefix || 'Đề số',
      startNum: maxNum > 0 ? maxNum + 1 : 1,
      padDigits: detectedPad,
      hasItems: subs.length > 0
    };
  }

  function populateBatchParentOptions(subId, selectedParentId) {
    const parentSel = document.getElementById('batch-ex-parent');
    if (!parentSel) return;
    const M = window.StudyOSMastery;
    const maxDepth = getMaxDepth();
    const sub = state.mastery.find(s => s.id === subId);
    const opts = [`<option value="">(Tạo Bộ đề mới ở gốc môn học)</option>`];
    if (sub && M && typeof M.walkSubject === 'function') {
      M.walkSubject(sub, (node, depth) => {
        if (depth >= maxDepth) return;
        if (node.nodeKind === 'exam') return;
        const indent = '— '.repeat(depth - 1);
        const tag = node.nodeKind === 'exam_set' ? '[Bộ đề] ' : '';
        opts.push(`<option value="${escapeHtml(node.id)}" ${node.id === selectedParentId ? 'selected' : ''}>${escapeHtml(indent + tag + node.name)}</option>`);
      });
    }
    parentSel.innerHTML = opts.join('');
    if (selectedParentId && parentSel.querySelector(`option[value="${CSS.escape(selectedParentId)}"]`)) {
      parentSel.value = selectedParentId;
    } else {
      parentSel.value = '';
    }
  }

  function populateBatchCategoryOptions(selectedCatId) {
    const catSel = document.getElementById('batch-ex-category');
    if (!catSel) return;
    const cats = (typeof state !== 'undefined' && Array.isArray(state?.examCategories)) ? state.examCategories : [];
    catSel.innerHTML = `<option value="__auto__">✨ Tự tạo Loại đề riêng theo tên bộ</option>` +
      cats.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('');
    if (selectedCatId && cats.some(c => c.id === selectedCatId)) {
      catSel.value = selectedCatId;
    } else {
      catSel.value = '__auto__';
    }
  }

  function updateBatchExamsPreview() {
    const prevEl = document.getElementById('batch-ex-preview');
    if (!prevEl) return;
    const prefix = (document.getElementById('batch-ex-prefix')?.value || 'Đề số').trim() || 'Đề số';
    const startNum = Math.max(0, parseInt(document.getElementById('batch-ex-start')?.value, 10) || 1);
    const count = Math.max(1, Math.min(200, parseInt(document.getElementById('batch-ex-count')?.value, 10) || 1));
    const pad = Math.max(1, Math.min(4, parseInt(document.getElementById('batch-ex-pad')?.value, 10) || 2));
    const fmt = (n) => {
      const s = pad > 1 ? String(n).padStart(pad, '0') : String(n);
      return `${prefix} ${s}`;
    };
    if (count === 1) {
      prevEl.textContent = `Sẽ tạo: ${fmt(startNum)} (1 đề)`;
    } else if (count === 2) {
      prevEl.textContent = `Sẽ tạo: ${fmt(startNum)}, ${fmt(startNum + 1)} (2 đề)`;
    } else if (count === 3) {
      prevEl.textContent = `Sẽ tạo: ${fmt(startNum)}, ${fmt(startNum + 1)}, ${fmt(startNum + 2)} (3 đề)`;
    } else {
      prevEl.textContent = `Sẽ tạo: ${fmt(startNum)}, ${fmt(startNum + 1)}, ${fmt(startNum + 2)} ... ${fmt(startNum + count - 1)} (${count} đề)`;
    }
  }

  function syncBatchParentFields() {
    const subId = document.getElementById('batch-ex-subject')?.value || activeMasterySubId;
    const parentId = document.getElementById('batch-ex-parent')?.value || '';
    const nameGroup = document.getElementById('batch-ex-set-name-group');
    const nameInp = document.getElementById('batch-ex-set-name');
    const M = window.StudyOSMastery;

    if (!parentId) {
      if (nameGroup) nameGroup.classList.remove('hidden');
      if (nameInp) nameInp.required = true;
      const defDur = (typeof SUBJECTS !== 'undefined' && SUBJECTS[subId]?.defaultTime) || 50;
      const durInp = document.getElementById('batch-ex-duration');
      if (durInp && !durInp.dataset.userEdited) durInp.value = String(defDur);
      populateBatchCategoryOptions('__auto__');
    } else {
      if (nameGroup) nameGroup.classList.add('hidden');
      if (nameInp) nameInp.required = false;
      const found = M ? M.findNode(parentId, subId) : null;
      if (found) {
        const defs = detectBatchDefaultsFromNode(found.node);
        const prefixInp = document.getElementById('batch-ex-prefix');
        const startInp = document.getElementById('batch-ex-start');
        const padSel = document.getElementById('batch-ex-pad');
        const countInp = document.getElementById('batch-ex-count');
        const durInp = document.getElementById('batch-ex-duration');
        if (prefixInp) prefixInp.value = defs.prefix;
        if (startInp) startInp.value = String(defs.startNum);
        if (padSel) padSel.value = String(defs.padDigits);
        if (countInp && defs.hasItems) countInp.value = '10';
        const eCtx = M.resolveExamContext ? M.resolveExamContext(subId, parentId) : null;
        if (durInp) durInp.value = String(found.node.examDuration || eCtx?.duration || 50);
        populateBatchCategoryOptions(found.node.examCategoryId || '__auto__');
      }
    }

    const hsgOptsBox = document.getElementById('batch-ex-hsg-options');
    const syncWrap = document.getElementById('batch-ex-sync-hsg-wrap');
    const syncCb = document.getElementById('batch-ex-sync-hsg');
    const presetSel = document.getElementById('batch-ex-scoring-preset');
    if (hsgOptsBox) {
      const isHsg = subId === 'hsg';
      hsgOptsBox.classList.toggle('hidden', !isHsg);
      if (isHsg) {
        if (syncWrap) syncWrap.classList.toggle('hidden', Boolean(parentId));
        if (syncCb && !parentId) syncCb.checked = false;
        if (presetSel) {
          const presetsObj = window.StudyOSHsgSetsSync?.SCORING_PRESETS || {
            hsg_tphcm_6: { key: 'hsg_tphcm_6', label: 'HSG TP.HCM 6 câu (4-4-3-3-3-3 = 20đ)' }
          };
          presetSel.innerHTML = Object.values(presetsObj).map(p =>
            `<option value="${escapeHtml(p.key)}" ${p.key === 'hsg_tphcm_6' ? 'selected' : ''}>${escapeHtml(p.label)}</option>`
          ).join('');
        }
      }
    }
    updateBatchExamsPreview();
  }

  function openBatchExamsModal(prefill) {
    ensureMasteryState();
    const modal = document.getElementById('modal-mastery-batch-exams');
    if (!modal) return;
    const p = prefill || {};
    const subId = p.subId || activeMasterySubId;
    const parentId = p.parentId || '';

    const subSel = document.getElementById('batch-ex-subject');
    if (subSel) {
      subSel.innerHTML = state.mastery.map(s => `
        <option value="${escapeHtml(s.id)}" ${s.id === subId ? 'selected' : ''}>${escapeHtml(s.name)}</option>
      `).join('');
    }
    const durInp = document.getElementById('batch-ex-duration');
    if (durInp) delete durInp.dataset.userEdited;
    const setNameInp = document.getElementById('batch-ex-set-name');
    if (setNameInp) setNameInp.value = p.setName || '';
    const countInp = document.getElementById('batch-ex-count');
    if (countInp) countInp.value = p.count ? String(p.count) : '40';
    const prefixInp = document.getElementById('batch-ex-prefix');
    if (prefixInp) prefixInp.value = p.prefix || 'Đề số';
    const startInp = document.getElementById('batch-ex-start');
    if (startInp) startInp.value = p.startNum ? String(p.startNum) : '1';
    const padSel = document.getElementById('batch-ex-pad');
    if (padSel) padSel.value = p.padDigits ? String(p.padDigits) : '2';

    populateBatchParentOptions(subId, parentId);
    syncBatchParentFields();
    modal.classList.remove('hidden');
    setTimeout(() => {
      if (!parentId) setNameInp?.focus();
      else countInp?.focus();
    }, 30);
  }

  function saveTreeLayoutMode(mode) {
    treeLayoutMode = mode === 'heatmap' ? 'heatmap' : 'tree';
    try {
      window.sessionStorage?.setItem(MASTERY_LAYOUT_STORAGE_KEY, treeLayoutMode);
    } catch {}
  }

  window.jumpToMasteryNode = function (subjectId, nodeId, opts) {
    ensureMasteryState();
    activeMasterySubView = 'tree';
    saveTreeLayoutMode('tree');
    const M = window.StudyOSMastery;
    const found = M ? M.findNode(nodeId, subjectId) : null;
    if (!found) {
      if (typeof window.switchTab === 'function') window.switchTab('mastery');
      return;
    }

    activeMasterySubId = found.subject.id;
    activeMasteryLevelFilter = 'all';
    activeMasteryKindFilter = 'all';
    masterySearchQuery = '';

    document.querySelectorAll('#mastery-level-filters .filter-pill').forEach(p => p.classList.toggle('active', p.dataset.mlvl === 'all'));
    document.querySelectorAll('#mastery-kind-filters .filter-pill').forEach(p => p.classList.toggle('active', p.dataset.mkind === 'all'));
    const searchInp = document.getElementById('input-mastery-search');
    if (searchInp) searchInp.value = '';

    found.path.slice(0, -1).forEach(a => expandedNodeIds.add(a.id));
    if (opts && opts.expandSelf && Array.isArray(found.node.subtopics) && found.node.subtopics.length > 0) {
      expandedNodeIds.add(found.node.id);
    }
    if (found.parent && found.parent.viewMode === 'grid' && found.node.nodeKind === 'exam') {
      selectedGridExamBySet.set(found.parent.id, found.node.id);
    }

    if (typeof window.switchTab === 'function') window.switchTab('mastery');
    else renderActiveMasterySubView();

    setTimeout(() => {
      const esc = (id) => (typeof CSS !== 'undefined' && typeof CSS.escape === 'function')
        ? CSS.escape(id)
        : String(id).replace(/"/g, '\\"');
      let targetEl = null;
      if (found.parent && found.parent.viewMode === 'grid' && found.node.nodeKind === 'exam') {
        targetEl = document.querySelector(`[data-mn-grid-pick="${esc(found.parent.id)}|${esc(found.node.id)}"]`)
          || document.querySelector(`[data-node-id="${esc(found.parent.id)}"] .mastery-grid-selected-card`);
      } else {
        targetEl = document.querySelector(`[data-node-id="${esc(found.node.id)}"]`);
      }
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        targetEl.classList.remove('is-jump-highlight');
        void targetEl.offsetWidth;
        targetEl.classList.add('is-jump-highlight');
        setTimeout(() => targetEl.classList.remove('is-jump-highlight'), 1650);
      }
    }, 60);
  };

  const HSG_BANK_URL = 'https://baobaby0612-bot.github.io/hsg_toan_tphcm/';

  function getHsgTopicSummary() {
    const remote = window.hsgRemoteProgress?.topicSummary;
    if (remote && Array.isArray(remote.topics)) return remote;
    const cached = typeof state !== 'undefined' && state?.settings?.hsgTopicSummaryCache;
    if (cached && Array.isArray(cached.topics)) return cached;
    return null;
  }

  function getTodayHsgExamSetsSummary() {
    const M = window.StudyOSMastery;
    const hsgSub = Array.isArray(state?.mastery) ? state.mastery.find(s => s.id === 'hsg') : null;
    if (!hsgSub || !M || typeof M.walkSubject !== 'function') return null;

    let totalExams = 0;
    let doneExams = 0;
    let ratioSum = 0;
    let gradedCount = 0;
    let firstTodo = null;

    M.walkSubject(hsgSub, (node, depth, parent) => {
      if (!node) return;
      const inHsgSet = Boolean(
        (parent && (parent.hsgSyncRef?.setId || parent.syncToHsg)) ||
        node.hsgSyncRef?.setId
      );
      if (node.nodeKind === 'exam' && inHsgSet) {
        totalExams++;
        const linked = M.getLinkedExam(node);
        if (linked && !linked.pending && linked.totalScore !== null && linked.totalScore !== undefined) {
          doneExams++;
          const maxSc = Number(linked.maxScore) || Number(node.examMaxScore) || 20;
          if (maxSc > 0) {
            ratioSum += (Number(linked.totalScore) / maxSc) * 100;
            gradedCount++;
          }
        } else if (node.status === 'done') {
          doneExams++;
        } else if (!firstTodo && node.status !== 'done') {
          firstTodo = {
            subjectId: hsgSub.id,
            nodeId: node.id,
            setNodeId: parent && parent.nodeKind === 'exam_set' ? parent.id : ''
          };
        }
      }
    });

    if (totalExams === 0) return null;
    return {
      totalExams,
      doneExams,
      avgPct: gradedCount > 0 ? Math.round(ratioSum / gradedCount) : null,
      firstTodo
    };
  }

  function renderTodayHsgCard() {
    const hsg = getHsgTopicSummary();
    const setsSum = getTodayHsgExamSetsSummary();
    if ((!hsg || !hsg.totalProblems) && !setsSum) return '';

    const done = Number(hsg?.totalDone) || 0;
    const review = Number(hsg?.totalReview) || 0;
    const total = Number(hsg?.totalProblems) || 0;
    const pct = total ? Math.round((done / total) * 100) : 0;

    return `
      <div class="today-hsg-card">
        <div class="today-hsg-head">
          <span class="today-hsg-title">📐 Ngân hàng đề HSG Toán TP.HCM</span>
          <a class="today-hsg-link" href="${HSG_BANK_URL}" target="_blank" rel="noopener noreferrer">Mở Ngân hàng đề ↗</a>
        </div>
        ${total > 0 ? `
          <div class="today-hsg-stats">
            <span>Đã thành thạo: <strong>${done}/${total}</strong> bài${review > 0 ? ` · <strong style="color:#fdd663;">${review}</strong> cần xem lại` : ''}</span>
            <span class="today-hsg-pct">${pct}%</span>
          </div>
          <div class="mastery-progress-track">
            <div class="mastery-progress-fill" style="width:${pct}%;background:var(--sub-hsg, #f28b82);"></div>
          </div>
        ` : ''}
        ${setsSum ? `
          <div class="today-hsg-sets-row">
            <span class="today-hsg-sets-info">📚 Kho Bộ Đề: <strong>${setsSum.doneExams}/${setsSum.totalExams} đề</strong> xong · ĐTB <strong>${setsSum.avgPct !== null ? `${setsSum.avgPct}%` : '—'}</strong></span>
            ${setsSum.firstTodo ? `<button type="button" class="today-hsg-next-btn" id="btn-today-hsg-next-exam" data-sub-id="${escapeHtml(setsSum.firstTodo.subjectId)}" data-node-id="${escapeHtml(setsSum.firstTodo.nodeId)}" data-set-id="${escapeHtml(setsSum.firstTodo.setNodeId)}">Làm đề kế tiếp →</button>` : ''}
          </div>
        ` : ''}
      </div>
    `;
  }

  function renderMasteryHsgPanel(curSub) {
    const panelWrap = document.getElementById('mastery-hsg-sync-panel');
    if (!panelWrap) return;
    if (!curSub || curSub.id !== 'hsg') {
      panelWrap.innerHTML = '';
      return;
    }

    const M = window.StudyOSMastery;
    const syncApi = window.StudyOSHsgSetsSync;
    let syncedSetsCount = 0;
    let syncedExamsTotal = 0;
    let syncedExamsDone = 0;
    if (M && typeof M.walkSubject === 'function') {
      M.walkSubject(curSub, (node) => {
        if (node.nodeKind === 'exam_set' && (node.hsgSyncRef?.setId || node.syncToHsg)) {
          syncedSetsCount++;
          const m = M.getNodeMetrics(node, 1);
          syncedExamsTotal += Number(m.examCount) || 0;
          syncedExamsDone += Number(m.examDoneCount) || 0;
        }
      });
    }
    const dismissedKeys = Array.isArray(state?.settings?.hsgDismissedSyncKeys)
      ? state.settings.hsgDismissedSyncKeys
      : [];
    const hsg = getHsgTopicSummary();
    const hasBank = Boolean(hsg && Array.isArray(hsg.topics) && hsg.topics.length);
    const hasSetsBar = syncedSetsCount > 0 || dismissedKeys.length > 0;

    if (!hasBank && !hasSetsBar) {
      panelWrap.innerHTML = '';
      return;
    }

    let bankHtml = '';
    if (hasBank) {
      const done = Number(hsg.totalDone) || 0;
      const review = Number(hsg.totalReview) || 0;
      const total = Number(hsg.totalProblems) || 0;
      const pct = total ? Math.round((done / total) * 100) : 0;

      const itemsHtml = hsg.topics.map((t) => {
        const tDone = Number(t.done) || 0;
        const tRev = Number(t.review) || 0;
        const tTot = Number(t.total) || 0;
        const tPct = tTot ? Math.round((tDone / tTot) * 100) : 0;
        return `
          <div class="mastery-hsg-item">
            <div class="mastery-hsg-item-top">
              <span class="mastery-hsg-item-name" title="${escapeHtml(t.shortName || t.id)}">${escapeHtml(t.shortName || t.id)}</span>
              <span class="mastery-hsg-item-meta">${tDone}/${tTot}${tRev > 0 ? ` · <span class="mastery-hsg-review-tag">${tRev} ôn</span>` : ''}</span>
            </div>
            <div class="mastery-hsg-bar-track">
              <div class="mastery-hsg-bar-fill" style="width:${tPct}%;"></div>
            </div>
          </div>
        `;
      }).join('');

      bankHtml = `
        <div class="mastery-hsg-head">
          <div class="mastery-hsg-head-info">
            <div class="mastery-hsg-head-title">📐 Tiến độ đồng bộ từ Ngân hàng đề HSG Toán (${pct}%)</div>
            <div class="mastery-hsg-head-sub">Đã thành thạo <strong>${done}/${total}</strong> bài${review > 0 ? ` · <strong style="color:#fdd663;">${review}</strong> bài cần xem lại` : ''}</div>
          </div>
          <div class="mastery-hsg-head-actions">
            <button type="button" class="btn-primary btn-sm" id="btn-sync-hsg-topics">↻ Đồng bộ 6 chuyên đề vào danh sách bên dưới</button>
            <a class="btn-ghost btn-sm" href="${HSG_BANK_URL}" target="_blank" rel="noopener noreferrer">Mở ngân hàng ↗</a>
          </div>
        </div>
        <div class="mastery-hsg-grid">${itemsHtml}</div>
      `;
    }

    let setsBarHtml = '';
    if (hasSetsBar) {
      const hsgSetsUrl = syncApi && typeof syncApi.buildExamDeepLink === 'function'
        ? normalizeUrl(syncApi.buildExamDeepLink('', '', {}))
        : HSG_BANK_URL;
      setsBarHtml = `
        <div class="mastery-hsg-sets-bar ${hasBank ? 'has-top-border' : ''}">
          <div class="mastery-hsg-sets-info">
            <span class="hsg-source-badge">🔗 Kho Bộ Đề Riêng HSG</span>
            <span><strong>${syncedSetsCount}</strong> bộ đề · <strong>${syncedExamsDone}/${syncedExamsTotal}</strong> đề xong</span>
          </div>
          <div class="mastery-hsg-sets-actions">
            ${dismissedKeys.length > 0 ? `<button type="button" class="btn-ghost btn-sm mastery-restore-hsg-btn" id="btn-restore-hsg-dismissed">↻ Khôi phục bộ đề HSG đã ẩn (${dismissedKeys.length})</button>` : ''}
            ${hsgSetsUrl ? `<a class="btn-ghost btn-sm" href="${escapeHtml(hsgSetsUrl)}" target="_blank" rel="noopener noreferrer">↗ Mở Kho Bộ Đề HSG</a>` : ''}
          </div>
        </div>
      `;
    }

    panelWrap.innerHTML = `
      <div class="mastery-hsg-panel">
        ${bankHtml}
        ${setsBarHtml}
      </div>
    `;
  }

  function syncHsgTopicsToMastery() {
    const hsg = getHsgTopicSummary();
    if (!hsg || !Array.isArray(hsg.topics) || !hsg.topics.length) {
      showToast('Chưa có dữ liệu tiến độ từ Ngân hàng đề HSG Toán.');
      return;
    }
    ensureMasteryState();
    let hsgSub = state.mastery.find(s => s.id === 'hsg');
    if (!hsgSub) {
      hsgSub = { id: 'hsg', name: 'HSG Toán', color: '#f28b82', topics: [] };
      state.mastery.push(hsgSub);
    }
    if (!Array.isArray(hsgSub.topics)) hsgSub.topics = [];

    let added = 0;
    let updated = 0;

    hsg.topics.forEach((ht) => {
      if (!ht || !ht.id) return;
      const cleanTitle = String(ht.shortName || ht.id).trim();
      const bareNorm = normalizeTopicToken(cleanTitle.replace(/^\d+\.\s*/, ''));
      const fullNorm = normalizeTopicToken(cleanTitle);

      let existing = hsgSub.topics.find(t => t.hsgTopicId === ht.id);
      if (!existing && bareNorm) {
        existing = hsgSub.topics.find((t) => {
          const tn = normalizeTopicToken(t.name);
          return tn === fullNorm || tn === bareNorm || tn.includes(bareNorm) || bareNorm.includes(tn);
        });
      }

      const tDone = Number(ht.done) || 0;
      const tRev = Number(ht.review) || 0;
      const tTot = Number(ht.total) || 0;
      const pct = tTot > 0 ? Math.round((tDone / tTot) * 100) : 0;
      const calcLevel = pct === 0 ? 0 : (pct < 50 ? 1 : (pct < 85 ? 2 : 3));
      const syncNoteTag = `Ngân hàng HSG: ${tDone}/${tTot} bài xong${tRev > 0 ? `, ${tRev} cần xem lại` : ''} (${pct}%)`;

      if (!existing) {
        hsgSub.topics.push({
          id: 'tp_hsg_' + ht.id + '_' + Math.random().toString(36).slice(2, 5),
          hsgTopicId: ht.id,
          name: cleanTitle,
          level: calcLevel,
          note: syncNoteTag,
          subtopics: []
        });
        added++;
      } else {
        existing.hsgTopicId = ht.id;
        const oldNote = String(existing.note || '').trim();
        if (/Ngân hàng HSG:[^|]*/i.test(oldNote)) {
          existing.note = oldNote.replace(/Ngân hàng HSG:[^|]*/i, syncNoteTag).trim();
        } else {
          existing.note = oldNote ? `${syncNoteTag} | ${oldNote}` : syncNoteTag;
        }
        if (!Array.isArray(existing.subtopics) || existing.subtopics.length === 0) {
          existing.level = calcLevel;
        }
        updated++;
      }
    });

    saveState();
    renderMastery();
    showToast(`Đã đồng bộ 6 chuyên đề HSG (thêm mới ${added}, cập nhật ${updated})!`);
  }

  function nodeMatchesSearch(node, normQuery, foldQuery) {
    if (!normQuery) return true;
    const cat = node.examCategoryId ? getExamCategoryObjSafe(node.examCategoryId) : null;
    const raw = `${node.name || ''} ${node.note || ''} ${cat ? cat.name : ''}`.toLowerCase();
    if (raw.includes(normQuery)) return true;
    if (foldQuery && stripDiacritics(raw).includes(foldQuery)) return true;
    return false;
  }

  function evaluateBranchMatch(node, depth, filterLvl, filterKind, normQuery, foldQuery, cache) {
    const M = window.StudyOSMastery;
    const m = M ? M.getNodeMetrics(node, depth) : getTopicMetrics(node);
    const kind = node.nodeKind || 'topic';
    const hasFilter = filterLvl !== 'all';
    const filterVal = hasFilter ? Number(filterLvl) : -1;
    const hasKindFilter = Boolean(filterKind && filterKind !== 'all');
    const hasSearch = Boolean(normQuery);

    let selfKindMatch = true;
    if (filterKind === 'topic') {
      selfKindMatch = kind === 'topic' && !(m.topicLeafCount === 0 && m.examCount > 0);
    } else if (filterKind === 'exam') {
      selfKindMatch = kind === 'exam' || kind === 'exam_set';
    }

    const selfFilterMatch = !hasFilter || (m.hasChildren ? m.derivedLevel === filterVal : Number(node.level || 0) === filterVal);
    const selfSearchMatch = !hasSearch || nodeMatchesSearch(node, normQuery, foldQuery);
    const selfMatch = selfFilterMatch && selfKindMatch && selfSearchMatch;

    const children = Array.isArray(node.subtopics) ? node.subtopics : [];
    let anyChildMatches = false;
    for (let i = 0; i < children.length; i++) {
      const cr = evaluateBranchMatch(children[i], depth + 1, filterLvl, filterKind, normQuery, foldQuery, cache);
      if (cr.show) anyChildMatches = true;
    }

    const show = selfMatch || anyChildMatches;
    const info = {
      show,
      selfMatch,
      selfSearchMatch: hasSearch && selfSearchMatch,
      selfFilterMatch: hasFilter && selfFilterMatch,
      selfKindMatch: !hasKindFilter || selfKindMatch,
      hasMatchingDescendant: anyChildMatches,
      metrics: m
    };
    if (cache) cache.set(node.id, info);
    return info;
  }

  function renderNodeMetaBadges(node, m, nodeStats, todayISO) {
    const parts = [];
    if (node.priority && PRIORITY_META[node.priority]) {
      const pm = PRIORITY_META[node.priority];
      parts.push(`<span class="mastery-prio-badge ${pm.cls}" title="Độ ưu tiên">${pm.label}</span>`);
    }
    if (node.dueDate) {
      const isOverdue = node.dueDate < todayISO && m.derivedStatus !== 'done' && m.derivedStatus !== 'canceled';
      const dueStr = typeof formatDateVN === 'function' ? formatDateVN(node.dueDate) : node.dueDate;
      parts.push(`<span class="mastery-due-badge ${isOverdue ? 'is-overdue' : ''}" title="Hạn chót: ${escapeHtml(dueStr)}">📅 ${escapeHtml(dueStr)}</span>`);
    }
    const errStat = nodeStats.get(node.id);
    if (errStat && errStat.count > 0) {
      parts.push(`<span class="mastery-err-badge" data-err-tip="${escapeHtml(buildMistakeTooltip(errStat))}" title="${escapeHtml(buildMistakeTooltip(errStat))}" data-stop-prop="1">⚠ Sai ${errStat.count} đề</span>`);
    }
    if (m.totalSeconds > 0) {
      parts.push(`<span class="mastery-focus-time-badge" title="Tổng thời gian đã Focus (bao gồm mục con)">⏱ ${escapeHtml(formatFocusTime(m.totalSeconds))}</span>`);
    }
    const safeLink = node.link ? normalizeUrl(node.link) : '';
    if (safeLink) {
      parts.push(`<a class="mastery-sub-link" href="${escapeHtml(safeLink)}" target="_blank" rel="noopener noreferrer" title="Mở bài giảng / tài liệu" data-stop-prop="1">↗</a>`);
    }
    return parts.join('');
  }

  function buildHsgExamQuickLinksHtml(hsgSyncRef, compact = false) {
    if (!hsgSyncRef || !hsgSyncRef.setId || !hsgSyncRef.examId) return '';
    const syncApi = window.StudyOSHsgSetsSync;
    if (!syncApi || typeof syncApi.buildExamDeepLink !== 'function') return '';
    const examUrl = normalizeUrl(syncApi.buildExamDeepLink(hsgSyncRef.setId, hsgSyncRef.examId, { tab: 'exam' }));
    const hasAnswer = Boolean(hsgSyncRef.answerPages?.start || hsgSyncRef.mode === 'katex' || hsgSyncRef.mode === 'hybrid');
    const ansUrl = hasAnswer ? normalizeUrl(syncApi.buildExamDeepLink(hsgSyncRef.setId, hsgSyncRef.examId, { tab: 'answer' })) : '';
    const printUrl = normalizeUrl(syncApi.buildExamDeepLink(hsgSyncRef.setId, hsgSyncRef.examId, { tab: 'exam', action: 'print' }));

    if (compact) {
      return `
        ${examUrl ? `<a class="btn-ghost btn-sm hsg-deeplink-btn is-compact" href="${escapeHtml(examUrl)}" target="_blank" rel="noopener noreferrer" title="Mở đề bên Kho HSG" data-stop-prop="1">📄 Đề ↗</a>` : ''}
        ${ansUrl ? `<a class="btn-ghost btn-sm hsg-deeplink-btn is-compact" href="${escapeHtml(ansUrl)}" target="_blank" rel="noopener noreferrer" title="Mở đáp án bên Kho HSG" data-stop-prop="1">🔑 ĐÁ ↗</a>` : ''}
      `;
    }
    return `
      ${examUrl ? `<a class="btn-ghost btn-sm hsg-deeplink-btn" href="${escapeHtml(examUrl)}" target="_blank" rel="noopener noreferrer" data-stop-prop="1">📄 Mở đề ↗</a>` : ''}
      ${ansUrl ? `<a class="btn-ghost btn-sm hsg-deeplink-btn" href="${escapeHtml(ansUrl)}" target="_blank" rel="noopener noreferrer" data-stop-prop="1">🔑 Đáp án ↗</a>` : ''}
      ${printUrl ? `<a class="btn-ghost btn-sm hsg-deeplink-btn" href="${escapeHtml(printUrl)}" target="_blank" rel="noopener noreferrer" data-stop-prop="1">🖨 In</a>` : ''}
    `;
  }

  function renderGridSelectedCardHtml(sub, setNode, examNode) {
    if (!examNode) {
      return `<div class="mastery-sub-empty">Chưa có đề nào trong lưới. Bấm <strong>+ Sinh thêm đề</strong> để tạo nhanh!</div>`;
    }
    const M = window.StudyOSMastery;
    const eCtx = M && typeof M.resolveExamContext === 'function' ? M.resolveExamContext(sub.id, examNode.id) : null;
    const linkedExam = eCtx?.linkedExam || (M ? M.getLinkedExam(examNode) : null);
    const duration = eCtx?.duration || 50;
    const maxScoreHint = Number(eCtx?.maxScore) || Number(examNode.examMaxScore) || Number(setNode?.scoringTemplate?.maxScore) || (typeof SUBJECTS !== 'undefined' && SUBJECTS[sub.id]?.maxScore) || 20;
    const scoreCls = getExamScoreLevelClass(linkedExam);
    const m = M ? M.getNodeMetrics(examNode, 2) : getTopicMetrics(examNode);

    let resultHtml = '';
    let chipsBlock = '';
    if (!linkedExam) {
      resultHtml = `<span class="mastery-exam-score-pill is-todo">Chưa làm · ${duration}p · ${maxScoreHint}đ</span>`;
    } else if (linkedExam.pending) {
      const estHtml = (linkedExam.estimatedScore !== null && linkedExam.estimatedScore !== undefined)
        ? `<span class="mastery-exam-date">Ước lượng: ${Number(linkedExam.estimatedScore).toFixed(2)}đ</span>`
        : '';
      resultHtml = `
        <span class="mastery-exam-score-pill is-pending">⏳ Chờ chấm</span>
        ${estHtml}
        <span class="mastery-exam-date">${formatDateVN(linkedExam.date)} · ${linkedExam.duration || duration}p</span>
      `;
    } else {
      const details = buildExamDetailChipsHtml(linkedExam);
      resultHtml = `
        <span class="mastery-exam-score-pill ${scoreCls}">${Number(linkedExam.totalScore).toFixed(2)} / ${linkedExam.maxScore}đ</span>
        <span class="mastery-exam-date">${formatDateVN(linkedExam.date)} · ${linkedExam.duration || duration}p</span>
      `;
      if (details.partsHtml || details.reasonsHtml) {
        chipsBlock = `
          <div class="mastery-exam-detail-chips">
            ${details.partsHtml}
            ${details.reasonsHtml}
          </div>
        `;
      }
    }

    const focusBadge = m.totalSeconds > 0
      ? `<span class="mastery-focus-time-badge">⏱ ${escapeHtml(formatFocusTime(m.totalSeconds))}</span>`
      : '';
    const schedTask = getUpcomingScheduledTaskForExamNode(examNode.id);
    const schedBadge = schedTask
      ? `<span class="mastery-exam-sched-pill" title="Lịch đã xếp trên Lịch tuần">📅 ${formatDateVN(schedTask.date).slice(0, 5)} ${minToTimeStr(schedTask.startMin)}</span>`
      : '';
    const noteText = examNode.note || linkedExam?.mistakes || '';
    const safeLink = examNode.link ? normalizeUrl(examNode.link) : '';
    const hsgLinksHtml = buildHsgExamQuickLinksHtml(examNode.hsgSyncRef, false);

    return `
      <div class="mastery-grid-selected-card ${scoreCls}" data-selected-exam-id="${examNode.id}">
        <div class="mastery-grid-sel-head is-detail-clickable" data-mn-exam-detail="${examNode.id}" title="Nhấn để xem chi tiết đề & lỗi sai">
          <div class="mastery-grid-sel-title-wrap">
            <strong>${escapeHtml(examNode.name)}</strong>
            ${schedBadge}
            ${focusBadge}
            ${safeLink ? `<a class="mastery-sub-link" href="${escapeHtml(safeLink)}" target="_blank" rel="noopener noreferrer" title="Mở đề / tài liệu" data-stop-prop="1">↗</a>` : ''}
          </div>
          <div class="mastery-grid-sel-res">${resultHtml}</div>
        </div>
        ${chipsBlock ? `<div class="is-detail-clickable" data-mn-exam-detail="${examNode.id}">${chipsBlock}</div>` : ''}
        ${noteText ? `<div class="mastery-sub-note is-detail-clickable" data-mn-exam-detail="${examNode.id}">${escapeHtml(noteText)}</div>` : ''}
        <div class="mastery-grid-sel-actions">
          ${hsgLinksHtml}
          <button type="button" class="btn-ghost btn-sm" data-mn-exam-detail="${examNode.id}">🔍 Chi tiết</button>
          <button type="button" class="btn-ghost btn-sm" data-mn-exam-schedule="${examNode.id}">📅 Xếp lịch</button>
          <button type="button" class="btn-ghost btn-sm mastery-exam-timer-btn" data-mn-exam-timer="${examNode.id}">⏱ Thi thật</button>
          <button type="button" class="btn-primary btn-sm mastery-exam-grade-btn" data-mn-exam-grade="${examNode.id}">${linkedExam && !linkedExam.pending ? '✎ Sửa điểm' : '✎ Nhập điểm'}</button>
          <button type="button" class="btn-ghost btn-sm" data-mn-focus="${examNode.id}">▶ Focus chữa đề</button>
          <button type="button" class="btn-icon" data-mn-edit="${examNode.id}" title="Chỉnh sửa đề">✎</button>
          <button type="button" class="btn-icon" data-mn-del="${examNode.id}" title="Xóa đề">✕</button>
        </div>
      </div>
    `;
  }

  function collectGroupLeafIds(node) {
    const out = [];
    if (!node || typeof node !== 'object') return out;
    const M = window.StudyOSMastery;
    if (M && typeof M.walkNode === 'function') {
      M.walkNode(node, 1, null, (n) => {
        const subs = Array.isArray(n.subtopics) ? n.subtopics : [];
        if (subs.length === 0 && n.id) out.push(n.id);
      }, []);
    } else {
      const rec = (n) => {
        const subs = Array.isArray(n.subtopics) ? n.subtopics : [];
        if (subs.length === 0) {
          if (n.id) out.push(n.id);
        } else {
          subs.forEach(rec);
        }
      };
      rec(node);
    }
    return out;
  }

  function renderLeadControlHtml(nodeId) {
    if (bulkMode) {
      const checked = selectedBulkIds.has(nodeId);
      return `<button type="button" class="ms-bulk-chk ${checked ? 'is-checked' : ''}" data-mn-bulk-check="${nodeId}" aria-pressed="${checked ? 'true' : 'false'}" title="Chọn mục này">${checked ? '✓' : ''}</button>`;
    }
    return `<button type="button" class="mastery-drag-handle" data-mn-drag-handle="${nodeId}" title="Kéo thả để sắp xếp hoặc đổi nhánh (phím ↑/↓)" aria-label="Kéo thả sắp xếp">⋮⋮</button>`;
  }

  function renderExamNodeRow(sub, node, depth, idx, siblingCount, ctx, evalInfo) {
    const M = window.StudyOSMastery;
    const m = evalInfo.metrics;
    const lvl = MASTERY_LEVELS[m.derivedLevel] || MASTERY_LEVELS[0];
    const eCtx = M && typeof M.resolveExamContext === 'function' ? M.resolveExamContext(sub.id, node.id) : null;
    const linkedExam = eCtx?.linkedExam || (M ? M.getLinkedExam(node) : null);
    const duration = eCtx?.duration || 50;
    const maxScoreHint = Number(eCtx?.maxScore) || Number(node.examMaxScore) || (typeof SUBJECTS !== 'undefined' && SUBJECTS[sub.id]?.maxScore) || 20;
    const scoreCls = getExamScoreLevelClass(linkedExam);

    const statusKey = m.derivedStatus || 'todo';
    const statusSym = (typeof STATUS_SYMBOL !== 'undefined' && STATUS_SYMBOL[statusKey]) || '';
    const statusLabel = (typeof STATUS_LABELS !== 'undefined' && STATUS_LABELS[statusKey]) || statusKey;
    const isBulkSelected = bulkMode && selectedBulkIds.has(node.id);

    const highlightCls = [
      evalInfo.selfSearchMatch ? 'is-search-match' : '',
      (!ctx.hasSearch && ctx.isLevelFiltered && evalInfo.selfFilterMatch) ? 'is-filter-match' : '',
      isBulkSelected ? 'is-bulk-selected' : ''
    ].filter(Boolean).join(' ');

    let resultMetaHtml = '';
    let detailChipsHtml = '';
    if (!linkedExam) {
      resultMetaHtml = `<span class="mastery-exam-score-pill is-todo">Chưa làm · ${duration}p · ${maxScoreHint}đ</span>`;
    } else if (linkedExam.pending) {
      const estTag = (linkedExam.estimatedScore !== null && linkedExam.estimatedScore !== undefined)
        ? `<span class="mastery-exam-date">Ước lượng: ${Number(linkedExam.estimatedScore).toFixed(2)}đ</span>`
        : '';
      resultMetaHtml = `<span class="mastery-exam-score-pill is-pending">⏳ Chờ chấm</span>${estTag}<span class="mastery-exam-date">${formatDateVN(linkedExam.date)}</span>`;
    } else {
      const details = buildExamDetailChipsHtml(linkedExam);
      resultMetaHtml = `<span class="mastery-exam-score-pill ${scoreCls}">${Number(linkedExam.totalScore).toFixed(2)} / ${linkedExam.maxScore}đ</span><span class="mastery-exam-date">${formatDateVN(linkedExam.date)} · ${linkedExam.duration || duration}p</span>`;
      if (details.partsHtml || details.reasonsHtml) {
        detailChipsHtml = `<div class="mastery-exam-detail-chips">${details.partsHtml}${details.reasonsHtml}</div>`;
      }
    }

    const focusBadge = m.totalSeconds > 0
      ? `<span class="mastery-focus-time-badge" title="Tổng thời gian Focus / chữa đề">⏱ ${escapeHtml(formatFocusTime(m.totalSeconds))}</span>`
      : '';
    const schedTask = getUpcomingScheduledTaskForExamNode(node.id);
    const schedBadge = schedTask
      ? `<span class="mastery-exam-sched-pill" title="Lịch đã xếp trên Lịch tuần">📅 ${formatDateVN(schedTask.date).slice(0, 5)} ${minToTimeStr(schedTask.startMin)}</span>`
      : '';
    const safeLink = node.link ? normalizeUrl(node.link) : '';
    const linkHtml = safeLink
      ? `<a class="mastery-sub-link" href="${escapeHtml(safeLink)}" target="_blank" rel="noopener noreferrer" title="Mở đề / tài liệu" data-stop-prop="1">↗</a>`
      : '';
    const prioHtml = (node.priority && PRIORITY_META[node.priority])
      ? `<span class="mastery-prio-badge ${PRIORITY_META[node.priority].cls}">${PRIORITY_META[node.priority].label}</span>`
      : '';
    const hsgQuickLinksHtml = buildHsgExamQuickLinksHtml(node.hsgSyncRef, true);

    const notePreview = node.note || (linkedExam && !linkedExam.pending ? (linkedExam.mistakes || '') : '');
    const statusDotHtml = `<button type="button" class="status-dot mastery-node-status-dot ${statusKey}" data-mn-status="${node.id}" title="Trạng thái: ${escapeHtml(statusLabel)} (nhấn để đổi)">${statusSym}</button>`;
    const gradeLabel = linkedExam && !linkedExam.pending ? '✎ Sửa điểm' : '✎ Nhập điểm';
    const actionsHtml = `
      <div class="exam-action-group">
        ${hsgQuickLinksHtml}
        <button type="button" class="btn-ghost btn-sm" data-mn-exam-schedule="${node.id}" title="Xếp lịch làm đề lên Lịch tuần">📅 Lịch</button>
        <button type="button" class="btn-ghost btn-sm mastery-exam-timer-btn" data-mn-exam-timer="${node.id}" title="Bấm giờ Thi thật cho đề này">⏱ Thi</button>
        <button type="button" class="btn-ghost btn-sm accent-outline mastery-exam-grade-btn" data-mn-exam-grade="${node.id}">${gradeLabel}</button>
        <button type="button" class="mastery-focus-btn" data-mn-focus="${node.id}" title="Bắt đầu Focus chữa đề bên Pomodoro">▶ Focus</button>
        <button type="button" class="btn-icon" data-mn-edit="${node.id}" title="Chỉnh sửa đề">✎</button>
        <button type="button" class="btn-icon" data-mn-del="${node.id}" title="Xóa đề">✕</button>
      </div>
    `;

    const bodyHtml = `
      <div class="mastery-node-main">
        ${renderLeadControlHtml(node.id)}
        <span class="mastery-leaf-spacer" aria-hidden="true"></span>
        ${statusDotHtml}
        <div class="mastery-sub-info" ${bulkMode ? `data-mn-bulk-check="${node.id}"` : `data-mn-exam-detail="${node.id}"`} title="${bulkMode ? 'Nhấn để chọn / bỏ chọn' : 'Nhấn để xem chi tiết đề & lỗi sai'}">
          <div class="mastery-sub-name-row">
            <span class="${depth === 1 ? 'mastery-topic-name' : 'mastery-sub-name'}">${escapeHtml(node.name)}</span>
            ${resultMetaHtml}
            ${prioHtml}
            ${schedBadge}
            ${focusBadge}
            ${linkHtml}
          </div>
          ${detailChipsHtml}
          ${notePreview ? `<div class="mastery-sub-note">${escapeHtml(notePreview)}</div>` : ''}
        </div>
      </div>
      ${actionsHtml}
    `;

    if (depth === 1) {
      return `
        <div class="mastery-topic-card mastery-exam-card lvl-${lvl.key} ${highlightCls}" data-node-id="${node.id}" data-depth="1" data-kind="exam">
          <div class="mastery-topic-row mastery-exam-row">${bodyHtml}</div>
        </div>
      `;
    }

    return `
      <div class="mastery-node-branch depth-${depth}" data-node-id="${node.id}" data-depth="${depth}" data-kind="exam">
        <div class="mastery-sub-row mastery-exam-row lvl-${lvl.key} ${highlightCls}">${bodyHtml}</div>
      </div>
    `;
  }

  function formatGoalNumber(num) {
    const n = Number(num);
    if (!Number.isFinite(n)) return '0';
    return n.toFixed(2).replace(/\.?0+$/, '');
  }

  function getPaceBadgeText(pacing) {
    if (!pacing) return '';
    switch (pacing.paceStatus) {
      case 'achieved': return '✓ Đạt mục tiêu!';
      case 'on_track': return 'Đúng nhịp';
      case 'tight': return 'Hơi gấp';
      case 'behind':
        return (pacing.daysLeft !== null && pacing.daysLeft < 0 && (pacing.remainingExams > 0 || !pacing.scoreReached))
          ? 'Quá hạn'
          : 'Cần tăng tốc';
      case 'no_deadline': return 'Chưa đặt hạn';
      default: return '';
    }
  }

  function buildGoalPacingLabel(pacing, opts = {}) {
    if (!pacing) return '';
    const compact = Boolean(opts.compact);
    if (pacing.paceStatus === 'achieved') {
      return pacing.totalExams > 0 ? `Đã xong ${pacing.doneExams}/${pacing.totalExams} đề` : '✓ Đạt mục tiêu!';
    }
    const parts = [];
    if (pacing.remainingExams > 0) {
      parts.push(`Còn ${pacing.remainingExams} đề`);
    } else if (pacing.totalExams === 0) {
      parts.push('Chưa có đề');
    } else {
      parts.push(`Đã xong ${pacing.doneExams}/${pacing.totalExams} đề`);
    }

    if (pacing.paceStatus === 'no_deadline') {
      parts.push('Chưa đặt hạn');
    } else if (pacing.daysLeft !== null) {
      if (pacing.daysLeft < 0) {
        parts.push(`Quá hạn ${Math.abs(pacing.daysLeft)} ngày`);
      } else {
        if (pacing.neededPerWeek > 0) {
          parts.push(`~${pacing.neededPerWeek} đề/tuần`);
        }
        if (!compact) {
          parts.push(pacing.daysLeft === 0 ? 'hạn hôm nay' : `còn ${pacing.daysLeft} ngày`);
        } else if (pacing.goal?.targetDeadline) {
          parts.push(`trước ${formatDateVN(pacing.goal.targetDeadline).slice(0, 5)}`);
        }
      }
    }
    return parts.join(' · ');
  }

  function renderSubjectGoalStripHtml(curSub) {
    const M = window.StudyOSMastery;
    if (!curSub || !M || typeof M.computeGoalPacing !== 'function') return '';
    const pacing = M.computeGoalPacing({ subjectObj: curSub });
    if (!pacing.hasGoal) {
      return `
        <div class="ms-goal-strip is-empty">
          <button type="button" class="ms-goal-empty-pill" id="btn-mastery-sub-goal">+ 🎯 Đặt mục tiêu điểm</button>
        </div>
      `;
    }
    const g = pacing.goal;
    const maxStr = formatGoalNumber(pacing.maxScore);
    const targetText = g.targetScore != null
      ? `Mục tiêu: <strong>${formatGoalNumber(g.targetScore)}/${maxStr}</strong>`
      : 'Mục tiêu tiến độ';
    const avgText = pacing.currentAvg !== null
      ? `Hiện TB: <strong>${formatGoalNumber(pacing.currentAvg)}/${maxStr}</strong>`
      : 'Chưa có điểm TB';
    const bestText = pacing.bestScore !== null
      ? ` · Kỷ lục: <strong>${formatGoalNumber(pacing.bestScore)}/${maxStr}</strong>`
      : '';
    const paceBadgeText = getPaceBadgeText(pacing);
    const pacingText = buildGoalPacingLabel(pacing);
    const deadlineText = g.targetDeadline ? formatDateVN(g.targetDeadline) : '';

    const fillPct = g.targetScore > 0
      ? (pacing.currentAvg !== null ? Math.min(100, Math.max(0, Math.round((pacing.currentAvg / pacing.maxScore) * 100))) : 0)
      : pacing.progressPct;
    const markerPct = g.targetScore > 0
      ? Math.min(100, Math.max(0, Math.round((g.targetScore / pacing.maxScore) * 100)))
      : null;

    return `
      <div class="ms-goal-strip is-${pacing.paceStatus}">
        <div class="ms-goal-strip-top">
          <div class="ms-goal-metrics">
            <span class="ms-goal-main-lbl">🎯 ${targetText}</span>
            <span class="ms-goal-sep">·</span>
            <span>${avgText}${bestText}</span>
            ${pacing.scoreReached && pacing.paceStatus !== 'achieved' ? `<span class="ms-goal-score-ok-chip">✓ Đạt TB</span>` : ''}
          </div>
          <div class="ms-goal-pace-wrap">
            <span class="ms-pace-badge is-${pacing.paceStatus}">${escapeHtml(paceBadgeText)}</span>
            ${pacingText ? `<span class="ms-goal-pace-text">${escapeHtml(pacingText)}</span>` : ''}
            ${deadlineText ? `<span class="ms-goal-deadline-tag">📅 ${escapeHtml(deadlineText)}</span>` : ''}
          </div>
        </div>
        <div class="ms-goal-bar-track" title="${g.targetScore != null ? `Mục tiêu ${formatGoalNumber(g.targetScore)}/${maxStr}` : `Hoàn thành ${pacing.progressPct}%`}">
          <div class="ms-goal-bar-fill is-${pacing.paceStatus}" style="width:${fillPct}%;"></div>
          ${markerPct !== null ? `<div class="ms-goal-marker" style="left:${markerPct}%;" title="Mốc mục tiêu: ${formatGoalNumber(g.targetScore)}/${maxStr}"></div>` : ''}
        </div>
        ${g.targetNote ? `<div class="ms-goal-note">📝 ${escapeHtml(g.targetNote)}</div>` : ''}
      </div>
    `;
  }

  function renderExamSetGoalBarHtml(curSub, node) {
    const M = window.StudyOSMastery;
    if (!curSub || !node || node.nodeKind !== 'exam_set' || !M || typeof M.computeGoalPacing !== 'function') {
      return '';
    }
    const pacing = M.computeGoalPacing({ subjectObj: curSub, nodeObj: node });
    if (!pacing.hasGoal) return '';

    const g = pacing.goal;
    const maxStr = formatGoalNumber(pacing.maxScore);
    const pillLabel = pacing.paceStatus === 'achieved'
      ? '✓ Đạt mục tiêu!'
      : (g.targetScore != null ? `🎯 Mục tiêu ${formatGoalNumber(g.targetScore)}/${maxStr}` : '🎯 Có mục tiêu');

    const details = [];
    if (pacing.currentAvg !== null) {
      details.push(`TB ${formatGoalNumber(pacing.currentAvg)}/${maxStr}`);
    }
    const paceLabel = buildGoalPacingLabel(pacing, { compact: true });
    if (paceLabel) details.push(paceLabel);

    return `
      <div class="ms-set-goal-bar is-${pacing.paceStatus}">
        <button type="button" class="ms-set-goal-pill is-${pacing.paceStatus}" data-mn-edit-goal="${escapeHtml(node.id)}" title="Nhấn để sửa mục tiêu Bộ đề">${escapeHtml(pillLabel)}</button>
        ${details.length ? `<span class="ms-set-goal-detail">${escapeHtml(details.join(' · '))}</span>` : ''}
        ${g.targetNote ? `<span class="ms-set-goal-note" title="${escapeHtml(g.targetNote)}">· ${escapeHtml(g.targetNote)}</span>` : ''}
      </div>
    `;
  }

  function openGoalEditorModal(opts = {}) {
    ensureMasteryState();
    const M = window.StudyOSMastery;
    const modal = document.getElementById('modal-goal-editor');
    if (!M || !modal) return;

    const scope = opts.scope === 'exam_set' ? 'exam_set' : 'subject';
    const sub = M.getSubject(opts.subId || activeMasterySubId);
    if (!sub) return;

    let node = null;
    if (scope === 'exam_set') {
      const found = M.findNode(opts.nodeId, sub.id);
      if (!found || found.node.nodeKind !== 'exam_set') return;
      node = found.node;
    }

    const pacing = M.computeGoalPacing({ subjectObj: sub, nodeObj: node });
    const existingGoal = node ? node.goal : sub.goal;
    editingGoalCtx = {
      scope,
      subId: sub.id,
      nodeId: node ? node.id : null,
      maxScore: pacing.maxScore,
      title: node ? node.name : sub.name
    };

    const titleEl = document.getElementById('goal-editor-title');
    const ctxEl = document.getElementById('goal-editor-context');
    const maxLblEl = document.getElementById('goal-editor-max-label');
    const statsEl = document.getElementById('goal-editor-stats');
    const scoreInp = document.getElementById('goal-editor-score');
    const deadlineInp = document.getElementById('goal-editor-deadline');
    const noteInp = document.getElementById('goal-editor-note');
    const delBtn = document.getElementById('btn-goal-editor-delete');
    const thptBtn = document.getElementById('btn-goal-preset-thpt');

    if (titleEl) {
      titleEl.textContent = scope === 'exam_set' ? '🎯 Mục tiêu Bộ đề' : '🎯 Mục tiêu Môn học';
    }
    if (ctxEl) {
      ctxEl.textContent = scope === 'exam_set'
        ? `${sub.name} › ${node.name} (Thang ${formatGoalNumber(pacing.maxScore)}đ)`
        : `Môn: ${sub.name} (Thang ${formatGoalNumber(pacing.maxScore)}đ)`;
    }
    if (maxLblEl) {
      maxLblEl.textContent = `thang ${formatGoalNumber(pacing.maxScore)}`;
    }
    if (statsEl) {
      if (pacing.totalExams > 0 || pacing.currentAvg !== null) {
        const avgStr = pacing.currentAvg !== null ? `${formatGoalNumber(pacing.currentAvg)}/${formatGoalNumber(pacing.maxScore)}` : 'Chưa có';
        statsEl.innerHTML = `Hiện TB: <strong>${avgStr}</strong> · Đã làm <strong>${pacing.doneExams}/${pacing.totalExams}</strong> đề${pacing.bestScore !== null ? ` · Kỷ lục: <strong>${formatGoalNumber(pacing.bestScore)}</strong>` : ''}`;
        statsEl.classList.remove('hidden');
      } else {
        statsEl.innerHTML = '';
        statsEl.classList.add('hidden');
      }
    }

    if (scoreInp) {
      scoreInp.max = String(pacing.maxScore);
      scoreInp.placeholder = `VD: ${pacing.maxScore >= 20 ? '18.5' : (pacing.maxScore >= 10 ? '9.0' : formatGoalNumber(pacing.maxScore * 0.85))}`;
      scoreInp.value = existingGoal?.targetScore != null ? String(existingGoal.targetScore) : '';
    }
    if (deadlineInp) {
      deadlineInp.value = existingGoal?.targetDeadline || '';
    }
    if (noteInp) {
      noteInp.value = existingGoal?.targetNote || '';
    }
    if (delBtn) {
      delBtn.classList.toggle('hidden', !existingGoal);
    }
    if (thptBtn) {
      const thptIso = typeof M.getSuggestedDeadlineForSubject === 'function'
        ? M.getSuggestedDeadlineForSubject('toan')
        : (state.settings?.thptDate || '2027-06-11');
      thptBtn.textContent = `📅 Ngày thi TN THPT (${formatDateVN(thptIso)})`;
      thptBtn.dataset.presetDate = thptIso;
    }

    modal.classList.remove('hidden');
    if (typeof window.hardenVietnameseTextInputs === 'function') {
      window.hardenVietnameseTextInputs(modal);
    }
    setTimeout(() => scoreInp?.focus(), 30);
  }

  function renderMasteryNode(sub, node, depth, idx, siblingCount, ctx) {
    const M = window.StudyOSMastery;
    const maxDepth = getMaxDepth();
    const evalInfo = ctx.evalCache.get(node.id) || evaluateBranchMatch(node, depth, ctx.filterLvl, ctx.filterKind, ctx.normQuery, ctx.foldQuery, ctx.evalCache);
    if (!evalInfo.show) return '';

    if (node.nodeKind === 'exam') {
      return renderExamNodeRow(sub, node, depth, idx, siblingCount, ctx, evalInfo);
    }

    const m = evalInfo.metrics;
    const lvl = MASTERY_LEVELS[m.derivedLevel] || MASTERY_LEVELS[0];
    const children = Array.isArray(node.subtopics) ? node.subtopics : [];
    const canHaveChildren = depth < maxDepth;
    const autoOpen = (ctx.isFiltered || ctx.hasSearch) && evalInfo.hasMatchingDescendant;
    const isExpanded = canHaveChildren && (expandedNodeIds.has(node.id) || autoOpen);
    const isAddChildOpen = openAddChildIds.has(node.id);
    const isExamSet = node.nodeKind === 'exam_set';
    const isPureExamSet = isExamSet && m.examCount > 0 && m.topicLeafCount === 0;

    const statusKey = m.derivedStatus || 'todo';
    const statusSym = (typeof STATUS_SYMBOL !== 'undefined' && STATUS_SYMBOL[statusKey]) || '';
    const statusLabel = (typeof STATUS_LABELS !== 'undefined' && STATUS_LABELS[statusKey]) || statusKey;
    const badgesHtml = renderNodeMetaBadges(node, m, ctx.nodeStats, ctx.todayISO);

    const catObj = node.examCategoryId ? getExamCategoryObjSafe(node.examCategoryId) : null;
    const catChipHtml = catObj
      ? `<span class="mastery-cat-chip" title="Loại đề liên kết"><span class="cat-dot" style="background:${catObj.color};"></span>${escapeHtml(catObj.name)}</span>`
      : '';
    let hsgSetBadgeHtml = '';
    if (isExamSet && (node.hsgSyncRef?.setId || node.syncToHsg)) {
      const syncApi = window.StudyOSHsgSetsSync;
      const modeMap = { pdf: 'PDF', katex: 'KaTeX', hybrid: 'Hybrid' };
      const modeTxt = modeMap[node.hsgSyncRef?.mode] || '';
      const setId = node.hsgSyncRef?.setId || node.id;
      const setUrl = syncApi && typeof syncApi.buildExamDeepLink === 'function'
        ? normalizeUrl(syncApi.buildExamDeepLink(setId, '', {}))
        : '';
      hsgSetBadgeHtml = `<span class="hsg-source-badge" title="Đồng bộ 2 chiều với Kho Bộ Đề Riêng HSG">🔗 Kho HSG${modeTxt ? ` · ${modeTxt}` : ''}</span>`;
      if (setUrl) {
        hsgSetBadgeHtml += `<a class="btn-ghost btn-sm hsg-deeplink-btn is-compact" href="${escapeHtml(setUrl)}" target="_blank" rel="noopener noreferrer" title="Mở bộ đề này bên Kho Bộ Đề HSG" data-stop-prop="1">↗ Kho HSG</a>`;
      }
    }
    const setTplMax = Number(node.scoringTemplate?.maxScore) || Number(node.examMaxScore) || 0;
    const scalePillHtml = isExamSet && setTplMax > 0
      ? `<span class="mastery-scale-pill" title="Thang điểm mặc định của bộ đề">Thang ${setTplMax}đ</span>`
      : '';

    let kindBadgeHtml = '';
    if (m.isHybrid) {
      kindBadgeHtml = `<span class="mastery-hybrid-badge" title="Sách vừa có Chuyên đề vừa có Đề thi">📚+📝 Sách lai</span>${catChipHtml}${hsgSetBadgeHtml}${scalePillHtml}`;
    } else if (isExamSet) {
      kindBadgeHtml = `<span class="mastery-exam-set-badge">🗂 Bộ đề</span>${catChipHtml}${hsgSetBadgeHtml}${scalePillHtml}`;
    }

    const isBulkSelected = bulkMode && selectedBulkIds.has(node.id);
    const highlightCls = [
      evalInfo.selfSearchMatch ? 'is-search-match' : '',
      (!ctx.hasSearch && ctx.isLevelFiltered && !m.hasChildren && evalInfo.selfFilterMatch) ? 'is-filter-match' : '',
      isBulkSelected ? 'is-bulk-selected' : ''
    ].filter(Boolean).join(' ');

    const eSub = M && typeof M.resolveExamSubject === 'function' ? M.resolveExamSubject(sub.id, node, []) : sub.id;
    const maxHint = setTplMax || (typeof SUBJECTS !== 'undefined' && SUBJECTS[eSub]?.maxScore) || 10;

    let subMetaHtml = '';
    if (isPureExamSet) {
      const donePct = m.examCount > 0 ? Math.round((m.examDoneCount / m.examCount) * 100) : 0;
      const avgLvlKey = m.examAvgScore !== null && M
        ? (MASTERY_LEVELS[M.suggestLevelFromScore(m.examAvgScore, maxHint, eSub)]?.key || 'ok')
        : (m.examPendingCount > 0 ? 'ok' : 'none');
      subMetaHtml = `
        <div class="mastery-topic-submeta">
          <div class="mastery-mini-progress">
            <div class="mastery-mini-fill lvl-${avgLvlKey}" style="width:${donePct}%;"></div>
          </div>
          <span class="mastery-mini-text">Đã làm ${m.examDoneCount}/${m.examCount} đề${m.examPendingCount ? ` (${m.examPendingCount} chờ chấm)` : ''}${m.examAvgScore !== null ? ` · TB ${m.examAvgScore}đ · Cao nhất ${m.examBestScore}đ` : ''}</span>
        </div>
      `;
    } else if (m.isHybrid) {
      const strongTopicLeafCount = countStrongTopicLeaves(node);
      subMetaHtml = `
        <div class="mastery-topic-submeta">
          <div class="mastery-mini-progress">
            <div class="mastery-mini-fill lvl-${lvl.key}" style="width:${m.pct}%;"></div>
          </div>
          <span class="mastery-mini-text">Chuyên đề: ${strongTopicLeafCount}/${m.topicLeafCount} vững · Đề thi: ${m.examDoneCount}/${m.examCount}${m.examAvgScore !== null ? ` (TB ${m.examAvgScore}đ)` : ''}</span>
        </div>
      `;
    } else if (isExamSet && m.examCount === 0 && !m.hasChildren) {
      subMetaHtml = `
        <div class="mastery-topic-submeta">
          <span class="mastery-mini-text">Bộ đề trống (0 đề) · Bấm "+ Đề" hoặc mở ra để "+ Sinh thêm đề"</span>
        </div>
      `;
    } else if (m.hasChildren) {
      subMetaHtml = `
        <div class="mastery-topic-submeta">
          <div class="mastery-mini-progress">
            <div class="mastery-mini-fill lvl-${lvl.key}" style="width:${m.pct}%;"></div>
          </div>
          <span class="mastery-mini-text">${m.strongLeafCount}/${m.leafCount} vững · ${m.doneLeafCount}/${m.activeLeafCount} xong · ${m.pct}%</span>
        </div>
      `;
    }

    const setGoalBarHtml = isExamSet ? renderExamSetGoalBarHtml(sub, node) : '';

    const pillCls = depth === 1 ? 'mastery-lvl-pill' : 'mastery-lvl-pill mastery-lvl-pill-sm';
    let pillHtml = '';
    if (isPureExamSet) {
      const avgLvlKey = m.examAvgScore !== null && M
        ? (MASTERY_LEVELS[M.suggestLevelFromScore(m.examAvgScore, maxHint, eSub)]?.key || 'ok')
        : (m.examPendingCount > 0 ? 'ok' : 'none');
      const pillLabel = m.examAvgScore !== null
        ? `${m.examDoneCount}/${m.examCount} · TB ${m.examAvgScore}đ`
        : `${m.examDoneCount}/${m.examCount} đề`;
      pillHtml = `<button type="button" class="${pillCls} lvl-${avgLvlKey} is-derived" data-mn-derived-pill="${node.id}" title="Tiến độ Bộ đề">${pillLabel}</button>`;
    } else if (m.hasChildren) {
      pillHtml = `<button type="button" class="${pillCls} lvl-${lvl.key} is-derived" data-mn-derived-pill="${node.id}" title="Mức độ tự tính từ các mục con bên trong">${lvl.label} · ${m.pct}%</button>`;
    } else {
      pillHtml = `<button type="button" class="${pillCls} lvl-${lvl.key}${justPickedLevelNodeId === node.id ? ' is-just-picked' : ''}" data-mn-cycle="${node.id}" title="Chạm để đổi mức độ làm chủ">${lvl.label}</button>`;
    }

    const setGoalBtnHtml = isExamSet
      ? `<button type="button" class="btn-icon ms-set-goal-btn ${node.goal ? 'has-goal' : ''}" data-mn-edit-goal="${node.id}" title="${node.goal ? 'Sửa mục tiêu Bộ đề' : 'Đặt mục tiêu điểm & hạn Bộ đề'}">🎯</button>`
      : '';

    const quickSetExamBtnHtml = isExamSet && (depth === 1 || !isExpanded)
      ? `<button type="button" class="btn-ghost btn-sm mastery-quick-exam-btn" data-mn-quick-add-exam="${node.id}" title="Thêm kết quả đề thi vào bộ đề này">+ Đề</button>`
      : '';

    const focusBtnHtml = isPureExamSet
      ? ''
      : `<button type="button" class="mastery-focus-btn" data-mn-focus="${node.id}" title="Bắt đầu Focus mục này bên Pomodoro">▶ Focus</button>`;

    const expandBtnHtml = canHaveChildren
      ? `<button type="button" class="mastery-expand-btn ${depth > 1 ? 'is-sm' : ''} ${isExpanded ? 'is-open' : ''}" data-mn-toggle="${node.id}" title="${isExpanded ? 'Thu gọn' : 'Mở rộng / thêm mục con'}">
           <span>${isExpanded ? '▾' : '▸'}</span>${m.hasChildren ? `<span class="m-sub-cnt">${children.length}</span>` : ''}
         </button>`
      : `<span class="mastery-leaf-spacer" aria-hidden="true"></span>`;

    const statusDotHtml = `<button type="button" class="status-dot mastery-node-status-dot ${statusKey}" data-mn-status="${node.id}" title="Trạng thái: ${escapeHtml(statusLabel)} (nhấn để đổi)">${statusSym}</button>`;

    let panelHtml = '';
    if (isExpanded && canHaveChildren) {
      const nextDepthLabel = getDepthLabel(depth);
      const nextDepthShort = nextDepthLabel.split('/')[0].trim();

      let visibleChildren = children;
      if ((ctx.isFiltered || ctx.hasSearch) && (evalInfo.hasMatchingDescendant || ctx.filterKind !== 'all')) {
        visibleChildren = children.filter(c => {
          const ci = ctx.evalCache.get(c.id);
          return ci ? ci.show : true;
        });
      }

      const directExamsAll = children.filter(c => c.nodeKind === 'exam');
      const directNonExamsAll = children.filter(c => c.nodeKind !== 'exam');
      const visibleExams = visibleChildren.filter(c => c.nodeKind === 'exam');
      const visibleNonExams = visibleChildren.filter(c => c.nodeKind !== 'exam');
      const viewMode = node.viewMode === 'grid' ? 'grid' : 'list';

      let convertBannerHtml = '';
      if (!isExamSet && M && typeof M.convertSubtreeToExamSet === 'function' && children.length >= 2) {
        const dry = M.convertSubtreeToExamSet(sub.id, node.id, { dryRun: true });
        if (dry.ok && dry.examCandidates >= 2 && (dry.examCandidates / Math.max(1, dry.examCandidates + dry.topicKept)) >= 0.6) {
          convertBannerHtml = `
            <div class="mastery-convert-hint-banner">
              <span>💡 Phát hiện <strong>${dry.examCandidates} đề thi</strong> bên trong${dry.topicKept > 0 ? ` (giữ nguyên ${dry.topicKept} mục chuyên đề)` : ''} — chuyển thành Bộ đề để bật Lưới nhanh &amp; Biểu đồ riêng.</span>
              <button type="button" class="btn-primary btn-sm" data-mn-convert-set="${node.id}">🔄 Chuyển thành Bộ đề</button>
            </div>
          `;
        }
      }

      let setToolbarHtml = '';
      if (isExamSet || m.examCount > 0) {
        const showViewSwitcher = isExamSet || directExamsAll.length > 0;
        const showAnalyticsBtn = Boolean(node.examCategoryId || m.examDoneCount > 0);
        setToolbarHtml = `
          <div class="mastery-set-toolbar">
            ${showViewSwitcher ? `
              <div class="mastery-view-switcher">
                <button type="button" class="mastery-view-btn ${viewMode === 'list' ? 'active' : ''}" data-mn-set-view="${node.id}|list">☰ Danh sách</button>
                <button type="button" class="mastery-view-btn ${viewMode === 'grid' ? 'active' : ''}" data-mn-set-view="${node.id}|grid">▦ Lưới nhanh${directExamsAll.length ? ` (${directExamsAll.length})` : ''}</button>
              </div>
            ` : '<div></div>'}
            <div class="mastery-set-toolbar-actions">
              <button type="button" class="btn-ghost btn-sm" data-mn-schedule-set="${node.id}" title="Rải lịch nhiều đề trong bộ đề vào khe giờ trống">📅 Rải lịch</button>
              <button type="button" class="btn-ghost btn-sm" data-mn-add-batch="${node.id}">+ Sinh thêm đề</button>
              <button type="button" class="btn-primary btn-sm" data-mn-quick-add-exam="${node.id}" title="Thêm kết quả đề thi trực tiếp vào bộ đề này">+ Thêm đề</button>
              ${showAnalyticsBtn ? `<button type="button" class="btn-ghost btn-sm" data-mn-open-analytics="${node.id}">📊 Biểu đồ</button>` : ''}
            </div>
          </div>
        `;
      }

      let childrenContentHtml = '';
      if (viewMode === 'grid' && (isExamSet || directExamsAll.length > 0)) {
        if (visibleExams.length > 0) {
          let selectedId = selectedGridExamBySet.get(node.id);
          if (!selectedId || !visibleExams.some(x => x.id === selectedId)) {
            selectedId = visibleExams[0].id;
            selectedGridExamBySet.set(node.id, selectedId);
          }
          const selectedExam = visibleExams.find(x => x.id === selectedId) || visibleExams[0];
          const gridCellsHtml = visibleExams.map((ex, gIdx) => {
            const linkedEx = M ? M.getLinkedExam(ex) : null;
            const cellCls = getExamScoreLevelClass(linkedEx);
            const shortLbl = extractShortExamLabel(ex.name, gIdx);
            const scoreStr = linkedEx
              ? (linkedEx.pending ? '⏳' : Number(linkedEx.totalScore).toFixed(2).replace(/\.?0+$/, ''))
              : '—';
            return `
              <button type="button" class="mastery-grid-cell ${cellCls} ${ex.id === selectedId ? 'is-selected' : ''}"
                      data-mn-grid-pick="${node.id}|${ex.id}" title="${escapeHtml(ex.name)}">
                <span class="m-grid-num">${escapeHtml(shortLbl)}</span>
                <span class="m-grid-score">${escapeHtml(scoreStr)}</span>
              </button>
            `;
          }).join('');

          childrenContentHtml += `
            <div class="mastery-exam-grid">${gridCellsHtml}</div>
            <div class="mastery-grid-selected-slot" data-grid-selected-slot="${node.id}">
              ${renderGridSelectedCardHtml(sub, node, selectedExam)}
            </div>
          `;
        } else if (isExamSet && visibleNonExams.length === 0) {
          childrenContentHtml += `<div class="mastery-sub-empty">Chưa có đề thi nào để hiển thị dạng lưới.</div>`;
        }

        if (visibleNonExams.length > 0) {
          const nonExamRows = visibleNonExams.map(c => {
            const realIdx = children.findIndex(x => x.id === c.id);
            return renderMasteryNode(sub, c, depth + 1, realIdx, children.length, ctx);
          }).join('');
          childrenContentHtml += `<div class="mastery-sub-list">${nonExamRows}</div>`;
        }
      } else {
        const childRowsHtml = visibleChildren.length
          ? visibleChildren.map(c => {
              const realIdx = children.findIndex(x => x.id === c.id);
              return renderMasteryNode(sub, c, depth + 1, realIdx, children.length, ctx);
            }).join('')
          : `<div class="mastery-sub-empty">${isExamSet ? 'Chưa có đề thi nào bên trong.' : 'Chưa có mục con nào.'}</div>`;
        childrenContentHtml = `<div class="mastery-sub-list">${childRowsHtml}</div>`;
      }

      const isPureSetChildren = isExamSet && directNonExamsAll.length === 0;
      const addInputPlaceholder = isPureSetChildren
        ? `Thêm 1 đề mới (VD: Đề số ${children.length + 1})...`
        : `Thêm ${nextDepthLabel} mới...`;
      const addBtnLabel = isPureSetChildren
        ? '+ Thêm đề'
        : `+ Thêm ${nextDepthShort}`;
      const compactAddLabel = isPureSetChildren ? '+ Thêm đề' : '+ Thêm mục con';

      const footerAddHtml = isAddChildOpen
        ? `
          <form class="mastery-sub-add-form" data-mn-add-form="${node.id}">
            <input type="text" class="mn-add-name" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="${escapeHtml(addInputPlaceholder)}" required />
            <input type="text" class="mn-add-note" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="Ghi chú ngắn (tùy chọn)..." />
            <div class="mastery-sub-add-btns">
              <button type="submit" class="btn-primary btn-sm">${escapeHtml(addBtnLabel)}</button>
              <button type="button" class="btn-ghost btn-sm" data-mn-open-import="${node.id}" title="Dán mục lục nhanh hoặc dùng AI tách vào nhánh này">📥 Nhập mục lục</button>
              <button type="button" class="btn-ghost btn-sm" data-mn-toggle-add="${node.id}" title="Thu gọn khung thêm">✕</button>
            </div>
          </form>
        `
        : `
          <div class="mastery-sub-footer-actions">
            <button type="button" class="btn-ghost btn-sm" data-mn-toggle-add="${node.id}">${escapeHtml(compactAddLabel)}</button>
            <button type="button" class="btn-ghost btn-sm" data-mn-open-import="${node.id}" title="Dán mục lục nhanh hoặc dùng AI tách vào nhánh này">📥 Nhập mục lục</button>
          </div>
        `;

      panelHtml = `
        <div class="mastery-subtopics-panel depth-panel-${depth}${justExpandedNodeIds.has(node.id) ? ' is-just-expanded' : ''}">
          ${convertBannerHtml}
          ${setToolbarHtml}
          ${childrenContentHtml}
          ${footerAddHtml}
        </div>
      `;
    }

    const leadCtrlHtml = renderLeadControlHtml(node.id);
    let bulkGroupBtnHtml = '';
    if (bulkMode && m.hasChildren) {
      const leafIds = collectGroupLeafIds(node);
      const allGroupSel = leafIds.length > 0 && leafIds.every(id => selectedBulkIds.has(id));
      bulkGroupBtnHtml = `<button type="button" class="btn-ghost btn-sm ms-tree-group-sel-btn ${allGroupSel ? 'is-active' : ''}" data-mn-bulk-group="${node.id}" title="Chọn / bỏ chọn toàn bộ mục con bên trong">${allGroupSel ? '☑ Bỏ nhóm' : '☑ Chọn nhóm'}</button>`;
    }

    if (depth === 1) {
      return `
        <div class="mastery-topic-card lvl-${lvl.key} ${isExpanded ? 'is-expanded' : ''} ${isExamSet ? 'is-exam-set' : ''} ${m.isHybrid ? 'is-hybrid' : ''} ${highlightCls}" data-node-id="${node.id}" data-depth="1" data-kind="${escapeHtml(node.nodeKind || 'topic')}">
          <div class="mastery-topic-row">
            <div class="mastery-node-main">
              ${leadCtrlHtml}
              ${expandBtnHtml}
              ${statusDotHtml}
              <div class="mastery-topic-info" data-mn-toggle="${node.id}" title="Chạm để mở/thu gọn các mục con">
                <div class="mastery-topic-name-row">
                  <span class="mastery-topic-name">${escapeHtml(node.name)}</span>
                  ${kindBadgeHtml}
                  ${badgesHtml}
                </div>
                ${subMetaHtml}
                ${setGoalBarHtml}
                ${node.note ? `<div class="mastery-topic-note">${escapeHtml(node.note)}</div>` : ''}
              </div>
            </div>
            <div class="mastery-topic-actions">
              ${bulkGroupBtnHtml}
              ${focusBtnHtml}
              ${quickSetExamBtnHtml}
              ${pillHtml}
              ${setGoalBtnHtml}
              <button type="button" class="btn-icon" data-mn-edit="${node.id}" title="Chỉnh sửa mục">✎</button>
              <button type="button" class="btn-icon" data-mn-del="${node.id}" title="Xóa mục">✕</button>
            </div>
          </div>
          ${panelHtml}
        </div>
      `;
    }

    const infoClickAttr = canHaveChildren
      ? `data-mn-toggle="${node.id}"`
      : (bulkMode ? `data-mn-bulk-check="${node.id}"` : `data-mn-edit="${node.id}"`);
    return `
      <div class="mastery-node-branch depth-${depth} ${isExpanded ? 'is-expanded' : ''} ${isExamSet ? 'is-exam-set' : ''}" data-node-id="${node.id}" data-depth="${depth}" data-kind="${escapeHtml(node.nodeKind || 'topic')}">
        <div class="mastery-sub-row lvl-${lvl.key} ${highlightCls}">
          <div class="mastery-node-main">
            ${leadCtrlHtml}
            ${expandBtnHtml}
            ${statusDotHtml}
            <div class="mastery-sub-info" ${infoClickAttr}>
              <div class="mastery-sub-name-row">
                <span class="mastery-sub-name">${escapeHtml(node.name)}</span>
                ${kindBadgeHtml}
                ${badgesHtml}
              </div>
              ${subMetaHtml}
              ${setGoalBarHtml}
              ${node.note ? `<div class="mastery-sub-note">${escapeHtml(node.note)}</div>` : ''}
            </div>
          </div>
          <div class="mastery-sub-actions">
            ${bulkGroupBtnHtml}
            ${focusBtnHtml}
            ${quickSetExamBtnHtml}
            ${pillHtml}
            ${setGoalBtnHtml}
            <button type="button" class="btn-icon" data-mn-edit="${node.id}" title="Chỉnh sửa mục">✎</button>
            <button type="button" class="btn-icon" data-mn-del="${node.id}" title="Xóa mục">✕</button>
          </div>
        </div>
        ${panelHtml}
      </div>
    `;
  }

  function updateMasteryToggleAllButton(curSub) {
    const btn = document.getElementById('btn-mastery-toggle-all');
    if (!btn) return;
    let hasExpandedInSub = false;
    if (curSub && window.StudyOSMastery && typeof window.StudyOSMastery.walkSubject === 'function') {
      window.StudyOSMastery.walkSubject(curSub, (node, depth) => {
        if (depth < getMaxDepth() && expandedNodeIds.has(node.id)) {
          hasExpandedInSub = true;
        }
      });
    } else {
      hasExpandedInSub = expandedNodeIds.size > 0;
    }
    btn.textContent = hasExpandedInSub ? 'Thu gọn hết' : 'Mở rộng hết';
    btn.dataset.mode = hasExpandedInSub ? 'collapse' : 'expand';
  }

  function syncPendingPillBadge() {
    const pendingCount = (typeof state !== 'undefined' && Array.isArray(state?.exams))
      ? state.exams.filter(e => Boolean(e && e.pending)).length
      : 0;
    const subPill = document.getElementById('ms-history-pending-pill');
    if (subPill) {
      subPill.textContent = `⏳ ${pendingCount}`;
      subPill.classList.toggle('hidden', pendingCount === 0);
    }
    const filterPill = document.getElementById('mh-filter-pill-pending');
    if (filterPill) {
      filterPill.textContent = `⏳ Chờ chấm (${pendingCount})`;
    }
  }

  function syncSubviewButtonsUI() {
    const switchEl = document.getElementById('mastery-subview-switch');
    const treePane = document.getElementById('mastery-tree-pane');
    const historyPane = document.getElementById('mastery-history-pane');
    if (switchEl) {
      switchEl.querySelectorAll('.ms-subview-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.msSubview === activeMasterySubView);
      });
    }
    if (treePane) treePane.classList.toggle('hidden', activeMasterySubView !== 'tree');
    if (historyPane) historyPane.classList.toggle('hidden', activeMasterySubView !== 'history');
  }

  function isViewMasteryActive() {
    return Boolean(document.getElementById('view-mastery')?.classList.contains('active'));
  }

  function mapMasterySubToExamSubKey(sub) {
    if (!sub) return null;
    if (typeof SUBJECTS !== 'undefined' && SUBJECTS[sub.id] && sub.id !== 'other') return sub.id;
    const low = stripDiacritics(String(sub.name || '')).toLowerCase().trim();
    if (low.includes('hsg')) return 'hsg';
    if (low.includes('toan')) return 'toan';
    if (low.includes('ly') || low.includes('li')) return 'ly';
    if (low.includes('hoa')) return 'hoa';
    return null;
  }

  function examMatchesSearch(ex, normQ, foldQ, extraLabel = '') {
    if (!normQ) return true;
    const cat = typeof getExamCategoryObj === 'function' ? getExamCategoryObj(ex.categoryId) : getExamCategoryObjSafe(ex.categoryId);
    const wrongs = typeof window.extractWrongItemsFromExam === 'function'
      ? window.extractWrongItemsFromExam(ex)
      : (typeof extractWrongItemsFromExam === 'function' ? extractWrongItemsFromExam(ex) : []);
    const wrongNotes = wrongs.map(w => w.note || '').join(' ');
    const subName = (typeof SUBJECTS !== 'undefined' && SUBJECTS[ex.subject]?.name) || '';
    const corpus = `${ex.name || ''} ${ex.topics || ''} ${ex.mistakes || ''} ${ex.comment || ''} ${cat?.name || ''} ${subName} ${extraLabel} ${wrongNotes}`.toLowerCase();
    if (corpus.includes(normQ)) return true;
    if (foldQ && stripDiacritics(corpus).includes(foldQ)) return true;
    return false;
  }

  function renderStandaloneExamRowHtml(ex) {
    const sub = (typeof SUBJECTS !== 'undefined' && SUBJECTS[ex.subject]) || { name: ex.subject, defaultTime: 50, maxScore: 10 };
    const scoreCls = getExamScoreLevelClass(ex);
    const isPending = Boolean(ex.pending);
    const wrongs = typeof window.extractWrongItemsFromExam === 'function'
      ? window.extractWrongItemsFromExam(ex)
      : (typeof extractWrongItemsFromExam === 'function' ? extractWrongItemsFromExam(ex) : []);

    let resultMetaHtml = '';
    let detailChipsHtml = '';
    if (isPending) {
      const estTag = (ex.estimatedScore !== null && ex.estimatedScore !== undefined)
        ? `<span class="mastery-exam-date">Ước lượng: ${Number(ex.estimatedScore).toFixed(2)}đ</span>`
        : '';
      resultMetaHtml = `<span class="mastery-exam-score-pill is-pending">⏳ Chờ chấm</span>${estTag}<span class="mastery-exam-date">${formatDateVN(ex.date)} · ${ex.duration || sub.defaultTime}p</span>`;
    } else {
      const details = buildExamDetailChipsHtml(ex);
      resultMetaHtml = `<span class="mastery-exam-score-pill ${scoreCls}">${Number(ex.totalScore).toFixed(2)} / ${ex.maxScore}đ</span><span class="mastery-exam-date">${formatDateVN(ex.date)} · ${ex.duration || sub.defaultTime}p</span>`;
      const levelCounts = {};
      wrongs.forEach(w => { if (w.level) levelCounts[w.level] = (levelCounts[w.level] || 0) + 1; });
      const levelBadgesHtml = Object.entries(levelCounts)
        .map(([lvl, cnt]) => `<span class="level-badge ${lvl}">Sai ${cnt} ${lvl}</span>`)
        .join('');
      if (details.partsHtml || details.reasonsHtml || levelBadgesHtml) {
        detailChipsHtml = `<div class="mastery-exam-detail-chips">${details.partsHtml}${levelBadgesHtml}${details.reasonsHtml}</div>`;
      }
    }

    const notePreview = (ex.mistakes || ex.comment || '').trim();
    const rowLvlCls = isPending ? 'lvl-ok' : (scoreCls === 'is-done-strong' ? 'lvl-strong' : (scoreCls === 'is-done-weak' ? 'lvl-weak' : 'lvl-ok'));
    const epSum = window.StudyOSExamPapers?.getExtractSummary?.(ex.id) || null;
    const epFlags = window.StudyOSExamPapers?.extractFlaggedItems?.(ex) || [];
    const epBadgesHtml = `${epSum ? `<span class="ep-mastery-badge" title="Đã tách ${epSum.count} câu sai/lưu ý">📑 ${epSum.count}</span>` : ''}${epFlags.length ? `<span class="ep-mastery-badge is-star" title="${epFlags.length} câu đánh dấu lưu ý">⭐ ${epFlags.length}</span>` : ''}`;

    return `
      <div class="mastery-sub-row mastery-exam-row ${rowLvlCls}" data-ms-sa-detail="${escapeHtml(ex.id)}" title="Nhấn để xem chi tiết đề & lỗi sai">
        <div class="mastery-node-main">
          <div class="mastery-sub-info">
            <div class="mastery-sub-name-row">
              <span class="mastery-sub-name">${escapeHtml(ex.name || 'Đề thi')}</span>
              ${epBadgesHtml}
              ${resultMetaHtml}
            </div>
            ${ex.topics ? `<div class="mastery-sub-note" style="color:var(--text-dim);">Chuyên đề: ${escapeHtml(ex.topics)}</div>` : ''}
            ${detailChipsHtml}
            ${notePreview ? `<div class="mastery-sub-note">${escapeHtml(notePreview)}</div>` : ''}
          </div>
        </div>
        <div class="exam-action-group">
          <button type="button" class="btn-ghost btn-sm mastery-exam-timer-btn" data-ms-sa-retake="${escapeHtml(ex.id)}" title="Bấm giờ Thi lại đề này">⏱ Thi</button>
          <button type="button" class="btn-ghost btn-sm ${isPending ? 'accent-outline' : ''}" data-ms-sa-edit="${escapeHtml(ex.id)}">${isPending ? '✎ Nhập điểm' : '✎ Sửa'}</button>
          <button type="button" class="btn-icon" data-ms-sa-del="${escapeHtml(ex.id)}" title="Xóa đề">✕</button>
        </div>
      </div>
    `;
  }

  function renderStandaloneExamsBlock(curSub, ctx) {
    const wrap = document.getElementById('mastery-standalone-exams-block');
    if (!wrap) return;
    if (!curSub || ctx?.filterKind === 'topic') {
      wrap.innerHTML = '';
      return;
    }

    const subKey = mapMasterySubToExamSubKey(curSub);
    if (!subKey) {
      wrap.innerHTML = '';
      return;
    }

    const M = window.StudyOSMastery;
    const allExams = Array.isArray(state?.exams) ? state.exams : [];
    const standaloneAll = allExams.filter(ex => {
      if (!ex || ex.subject !== subKey) return false;
      if (ex.masteryRef?.nodeId && M && typeof M.findNode === 'function') {
        const hit = M.findNode(ex.masteryRef.nodeId, ex.masteryRef.subjectId);
        if (hit) return false;
      }
      return true;
    });

    const visibleStandalone = standaloneAll.filter(ex => {
      if (ctx?.isLevelFiltered) {
        if (ctx.filterLvl === '0') {
          if (!ex.pending) return false;
        } else {
          if (ex.pending || ex.totalScore === null || ex.totalScore === undefined) return false;
          const lvl = M && typeof M.suggestLevelFromScore === 'function'
            ? M.suggestLevelFromScore(ex.totalScore, ex.maxScore, ex.subject)
            : 2;
          if (lvl !== Number(ctx.filterLvl)) return false;
        }
      }
      if (ctx?.hasSearch && !examMatchesSearch(ex, ctx.normQuery, ctx.foldQuery)) {
        return false;
      }
      return true;
    });

    if (!visibleStandalone.length) {
      wrap.innerHTML = '';
      return;
    }

    visibleStandalone.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || 0) - (a.createdAt || 0));

    const gradedCount = visibleStandalone.filter(ex => !ex.pending && ex.totalScore !== null && ex.totalScore !== undefined).length;
    const pendingCount = visibleStandalone.filter(ex => Boolean(ex.pending)).length;
    const isBlockOpen = expandedStandaloneBlock || Boolean(ctx?.hasSearch || ctx?.isLevelFiltered);

    const groupsMap = new Map();
    visibleStandalone.forEach(ex => {
      const cat = typeof getExamCategoryObj === 'function' ? getExamCategoryObj(ex.categoryId) : { id: ex.categoryId || 'uncat', name: 'Chưa phân loại', color: '#9aa0a6' };
      if (!groupsMap.has(cat.id)) groupsMap.set(cat.id, { cat, exams: [] });
      groupsMap.get(cat.id).exams.push(ex);
    });
    const groups = Array.from(groupsMap.values());

    let categoriesHtml = '';
    if (isBlockOpen) {
      categoriesHtml = `
        <div class="mastery-subtopics-panel">
          <div class="ms-standalone-groups">
            ${groups.map(g => {
              if (!knownStandaloneCatIds.has(g.cat.id)) {
                knownStandaloneCatIds.add(g.cat.id);
                expandedStandaloneCatIds.add(g.cat.id);
              }
              const isCatOpen = expandedStandaloneCatIds.has(g.cat.id) || Boolean(ctx?.hasSearch || ctx?.isLevelFiltered);
              const gGraded = g.exams.filter(x => !x.pending && x.totalScore !== null && x.totalScore !== undefined);
              const gPending = g.exams.filter(x => Boolean(x.pending)).length;
              const scores = gGraded.map(x => Number(x.totalScore));
              const avgStr = scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2) : null;
              const bestStr = scores.length ? Math.max(...scores).toFixed(2) : null;

              return `
                <div class="ms-standalone-cat-card">
                  <div class="ms-standalone-cat-head" data-ms-sa-cat="${escapeHtml(g.cat.id)}">
                    <div class="ms-standalone-cat-left">
                      <button type="button" class="mastery-expand-btn is-sm ${isCatOpen ? 'is-open' : ''}" aria-label="Thu gọn/mở rộng">
                        <span>${isCatOpen ? '▾' : '▸'}</span><span class="m-sub-cnt">${g.exams.length}</span>
                      </button>
                      <span class="cat-dot" style="background:${escapeHtml(g.cat.color || '#9aa0a6')};flex-shrink:0;"></span>
                      <div class="ms-standalone-cat-info">
                        <strong>${escapeHtml(g.cat.name)}</strong>
                        <span class="mastery-mini-text">
                          ${gGraded.length}/${g.exams.length} đã chấm${gPending ? ` · ${gPending} chờ` : ''}${avgStr !== null ? ` · TB ${avgStr}đ · Cao nhất ${bestStr}đ` : ''}
                        </span>
                      </div>
                    </div>
                    <div class="ms-standalone-cat-actions">
                      <button type="button" class="btn-ghost btn-sm" data-ms-sa-add-cat="${escapeHtml(subKey)}|${escapeHtml(g.cat.id)}" title="Thêm đề vào loại đề này">+ Thêm đề</button>
                      <button type="button" class="btn-ghost btn-sm" data-ms-sa-analytics="${escapeHtml(subKey)}|${escapeHtml(g.cat.id)}" title="Xem biểu đồ phong độ nhóm này">📊 Biểu đồ</button>
                    </div>
                  </div>
                  ${isCatOpen ? `<div class="mastery-sub-list ms-standalone-list">${g.exams.map(renderStandaloneExamRowHtml).join('')}</div>` : ''}
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }

    wrap.innerHTML = `
      <div class="mastery-topic-card ms-standalone-card ${isBlockOpen ? 'is-expanded' : ''}">
        <div class="mastery-topic-row">
          <div class="mastery-node-main">
            <button type="button" class="mastery-expand-btn ${isBlockOpen ? 'is-open' : ''}" data-ms-sa-toggle-block="1" title="${isBlockOpen ? 'Thu gọn' : 'Mở rộng'}">
              <span>${isBlockOpen ? '▾' : '▸'}</span><span class="m-sub-cnt">${visibleStandalone.length}</span>
            </button>
            <div class="mastery-topic-info" data-ms-sa-toggle-block="1">
              <div class="mastery-topic-name-row">
                <span class="mastery-topic-name">📝 Đề lẻ / Ngoài sách (${visibleStandalone.length})</span>
                <span class="mastery-cat-chip">${groups.length} loại đề</span>
              </div>
              <div class="mastery-topic-submeta">
                <span class="mastery-mini-text">Đề thi thử Sở/Trường hoặc đề nhận từ HSG · ${gradedCount} đã chấm${pendingCount ? ` · ${pendingCount} chờ chấm` : ''}</span>
              </div>
            </div>
          </div>
          <div class="mastery-topic-actions">
            <button type="button" class="btn-ghost btn-sm" data-ms-sa-add="${escapeHtml(subKey)}">+ Thêm đề</button>
            <button type="button" class="btn-ghost btn-sm" data-ms-sa-history="${escapeHtml(subKey)}">📋 Lịch sử</button>
          </div>
        </div>
        ${categoriesHtml}
      </div>
    `;
  }

  function renderHistoryExamCardHtml(ex, opts = {}) {
    const sub = (typeof SUBJECTS !== 'undefined' && SUBJECTS[ex.subject]) || SUBJECTS.toan || { name: ex.subject, defaultTime: 50, maxScore: 10 };
    const cat = typeof getExamCategoryObj === 'function' ? getExamCategoryObj(ex.categoryId) : { id: 'uncat', name: 'Chưa phân loại', color: '#9aa0a6' };
    const isPending = Boolean(ex.pending);
    const scoreCls = getExamScoreLevelClass(ex);
    const cardLvlCls = isPending ? 'lvl-ok' : (scoreCls === 'is-done-strong' ? 'lvl-strong' : (scoreCls === 'is-done-weak' ? 'lvl-weak' : 'lvl-ok'));

    const M = window.StudyOSMastery;
    let refBadgeHtml = '';
    if (ex.masteryRef?.nodeId && M && typeof M.findNode === 'function') {
      const hit = M.findNode(ex.masteryRef.nodeId, ex.masteryRef.subjectId);
      if (hit) {
        let badgeLabel = 'Bộ đề';
        if (ex.masteryRef.setNodeId) {
          const setHit = M.findNode(ex.masteryRef.setNodeId, ex.masteryRef.subjectId);
          if (setHit?.node?.name) badgeLabel = setHit.node.name;
        } else if (hit.path?.length > 1) {
          badgeLabel = hit.path[hit.path.length - 2].name;
        }
        refBadgeHtml = `<button type="button" class="exam-mastery-ref-badge" data-mh-jump-mastery="${escapeHtml(hit.subject.id)}|${escapeHtml(hit.node.id)}" title="Xem đề này trong Cây Chuyên đề">📘 ${escapeHtml(badgeLabel)}</button>`;
      }
    }

    const cats = Array.isArray(state?.examCategories) ? state.examCategories : [];
    const catSelectHtml = `
      <div class="cat-inline-wrap" title="Nhấn để đổi nhanh loại đề">
        <span class="cat-dot" style="background:${escapeHtml(cat.color || '#9aa0a6')};"></span>
        <select class="cat-inline-select" data-mh-quick-cat="${escapeHtml(ex.id)}">
          ${cats.map(c => `<option value="${escapeHtml(c.id)}" ${c.id === ex.categoryId ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}
        </select>
      </div>
    `;

    const hasEst = ex.estimatedScore !== null && ex.estimatedScore !== undefined;
    const scoreHtml = isPending
      ? `<span class="mastery-exam-score-pill is-pending">⏳ Chờ chấm</span>${hasEst ? `<span class="mh-est-sub">Ước lượng: ${Number(ex.estimatedScore).toFixed(2)}đ</span>` : ''}`
      : `<span class="mastery-exam-score-pill ${scoreCls}">${Number(ex.totalScore).toFixed(2)} <small>/ ${ex.maxScore}</small></span>`;

    const wrongs = typeof window.extractWrongItemsFromExam === 'function'
      ? window.extractWrongItemsFromExam(ex)
      : (typeof extractWrongItemsFromExam === 'function' ? extractWrongItemsFromExam(ex) : []);

    let partsHtml = '';
    let reasonsHtml = '';
    let levelBadgesHtml = '';
    if (!isPending) {
      const details = buildExamDetailChipsHtml(ex);
      partsHtml = details.partsHtml || '';
      reasonsHtml = details.reasonsHtml || '';
      const levelCounts = {};
      wrongs.forEach(w => { if (w.level) levelCounts[w.level] = (levelCounts[w.level] || 0) + 1; });
      levelBadgesHtml = Object.entries(levelCounts)
        .map(([lvl, cnt]) => `<span class="level-badge ${lvl}">Sai ${cnt} ${lvl}</span>`)
        .join('');
    }

    const mistakeStr = (ex.mistakes || '').trim();
    const commentStr = (ex.comment || '').trim();
    const excerptParts = [];
    if (mistakeStr) excerptParts.push(`<strong>${isPending ? 'Phân vân' : 'Lỗi'}:</strong> ${escapeHtml(mistakeStr)}`);
    if (commentStr) excerptParts.push(`<span style="color:var(--text-muted);">${escapeHtml(commentStr)}</span>`);
    const excerptHtml = excerptParts.length
      ? `<div class="mh-card-excerpt">${excerptParts.join(' · ')}</div>`
      : '';

    const epSum = window.StudyOSExamPapers?.getExtractSummary?.(ex.id) || null;
    const epFlags = window.StudyOSExamPapers?.extractFlaggedItems?.(ex) || [];
    const epBadgesHtml = `${epSum ? `<span class="ep-mastery-badge" title="Đã tách ${epSum.count} câu sai/lưu ý">📑 ${epSum.count}</span>` : ''}${epFlags.length ? `<span class="ep-mastery-badge is-star" title="${epFlags.length} câu đánh dấu lưu ý">⭐ ${epFlags.length}</span>` : ''}`;

    return `
      <div class="mastery-topic-card mh-exam-card ${cardLvlCls}" data-mh-open-detail="${escapeHtml(ex.id)}" title="Nhấn để xem Chi tiết Đề thi & Lỗi sai">
        <div class="mh-card-top">
          <div class="mh-card-head-left">
            <div class="mh-card-title-row">
              <span class="mh-card-title">${escapeHtml(ex.name || 'Đề thi')}</span>
              <span class="subject-badge ${escapeHtml(ex.subject)}">${escapeHtml(sub.name)}</span>
              ${epBadgesHtml}
            </div>
            <div class="mh-card-subline">
              <span>📅 ${formatDateVN(ex.date)}</span>
              <span>· ⏱ ${ex.duration || sub.defaultTime}p</span>
              ${ex.topics ? `<span class="mh-topics-inline">· ${escapeHtml(ex.topics)}</span>` : ''}
            </div>
          </div>
          <div class="mh-card-score-col">
            ${scoreHtml}
          </div>
        </div>

        <div class="mh-meta-row">
          ${catSelectHtml}
          ${opts.hideRefBadge ? '' : refBadgeHtml}
          ${ex.hsgSyncRef?.setId ? `<span class="hsg-source-badge is-sm">🔗 Kho HSG</span>` : ''}
          ${ex.hsgDetached ? `<span class="hsg-detached-badge" title="Đề gốc đã xóa bên HSG, lịch sử điểm vẫn được giữ lại">Đã tách HSG</span>` : ''}
        </div>

        ${(partsHtml || levelBadgesHtml || reasonsHtml) ? `
          <div class="mh-chips-block">
            ${partsHtml || levelBadgesHtml ? `<div class="mastery-exam-detail-chips" style="margin-top:0;">${partsHtml}${levelBadgesHtml}</div>` : ''}
            ${reasonsHtml ? `<div class="reason-tags-wrap" style="margin:0;">${reasonsHtml}</div>` : ''}
          </div>
        ` : ''}

        ${excerptHtml}

        <div class="mh-card-actions">
          <button type="button" class="btn-ghost btn-sm" data-mh-open-detail-btn="${escapeHtml(ex.id)}">🔍 Chi tiết</button>
          <button type="button" class="btn-ghost btn-sm mastery-exam-timer-btn" data-mh-retake="${escapeHtml(ex.id)}">⏱ Thi lại</button>
          <button type="button" class="btn-ghost btn-sm ${isPending ? 'accent-outline' : ''}" data-mh-edit="${escapeHtml(ex.id)}">${isPending ? '✎ Nhập điểm' : '✎ Sửa'}</button>
          <button type="button" class="btn-icon" data-mh-del="${escapeHtml(ex.id)}" title="Xóa đề">✕</button>
        </div>
      </div>
    `;
  }

  function syncHistoryFilterControls() {
    syncPendingPillBadge();

    document.querySelectorAll('#mh-subject-filters .filter-pill').forEach(p => {
      p.classList.toggle('active', p.dataset.mhSub === mhSubjectFilter);
    });

    const catSel = document.getElementById('mh-category-filter');
    const cats = Array.isArray(state?.examCategories) ? state.examCategories : [];
    if (mhCategoryFilter !== 'all' && !cats.some(c => c.id === mhCategoryFilter)) {
      mhCategoryFilter = 'all';
    }
    if (catSel) {
      catSel.innerHTML = `<option value="all">Tất cả loại đề</option>` +
        cats.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('');
      catSel.value = mhCategoryFilter;
    }

    const reasonSel = document.getElementById('mh-reason-filter');
    if (reasonSel) {
      const reasons = typeof window.getAllKnownErrorReasons === 'function'
        ? window.getAllKnownErrorReasons()
        : (typeof window.getErrorReasons === 'function'
            ? window.getErrorReasons()
            : (typeof ALL_ERROR_REASONS !== 'undefined' ? ALL_ERROR_REASONS : []));
      reasonSel.innerHTML = `<option value="all">Tất cả nguyên nhân mất điểm</option>` +
        reasons.map(r => `<option value="${escapeHtml(r)}">${escapeHtml(r)}</option>`).join('');
      reasonSel.value = reasons.includes(mhReasonFilter) ? mhReasonFilter : 'all';
      mhReasonFilter = reasonSel.value;
    }

    const levelSel = document.getElementById('mh-level-filter');
    if (levelSel) {
      levelSel.value = ['all', 'NB', 'TH', 'VDT', 'VDC'].includes(mhLevelFilter) ? mhLevelFilter : 'all';
      mhLevelFilter = levelSel.value;
    }

    const searchInp = document.getElementById('mh-search-input');
    if (searchInp && document.activeElement !== searchInp && searchInp.value !== mhSearchQuery) {
      searchInp.value = mhSearchQuery;
    }
    document.getElementById('btn-mh-search-clear')?.classList.toggle('hidden', !mhSearchQuery.trim());

    document.querySelectorAll('#mh-group-mode-switch .mastery-view-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.mhMode === mhGroupMode);
    });
  }

  function renderExamHistoryView() {
    ensureMasteryState();
    syncHistoryFilterControls();

    const listWrap = document.getElementById('mh-exams-list');
    const metaWrap = document.getElementById('mh-results-meta');
    if (!listWrap) return;

    const allExams = Array.isArray(state?.exams) ? state.exams : [];
    const normQ = mhSearchQuery.trim().toLowerCase();
    const foldQ = normQ ? stripDiacritics(normQ) : '';
    const M = window.StudyOSMastery;

    let filtered = allExams.filter(ex => {
      if (!ex) return false;
      if (mhSubjectFilter === 'pending') {
        if (!ex.pending) return false;
      } else if (mhSubjectFilter !== 'all') {
        if (ex.subject !== mhSubjectFilter) return false;
      }
      if (mhCategoryFilter !== 'all' && ex.categoryId !== mhCategoryFilter) {
        return false;
      }
      if (mhReasonFilter !== 'all') {
        if (!Array.isArray(ex.reasons) || !ex.reasons.includes(mhReasonFilter)) return false;
      }
      if (mhLevelFilter !== 'all') {
        const wrongs = typeof window.extractWrongItemsFromExam === 'function'
          ? window.extractWrongItemsFromExam(ex)
          : (typeof extractWrongItemsFromExam === 'function' ? extractWrongItemsFromExam(ex) : []);
        if (!wrongs.some(w => w.level === mhLevelFilter)) return false;
      }
      if (normQ) {
        let extra = '';
        if (ex.masteryRef?.setNodeId && M && typeof M.findNode === 'function') {
          const sh = M.findNode(ex.masteryRef.setNodeId, ex.masteryRef.subjectId);
          if (sh?.node?.name) extra = sh.node.name;
        }
        if (!examMatchesSearch(ex, normQ, foldQ, extra)) return false;
      }
      return true;
    });

    filtered.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || 0) - (a.createdAt || 0));

    const hasAnyFilter = mhSubjectFilter !== 'all' || mhCategoryFilter !== 'all' || mhReasonFilter !== 'all' || mhLevelFilter !== 'all' || Boolean(normQ);
    if (metaWrap) {
      metaWrap.innerHTML = `
        <span>Hiển thị <strong>${filtered.length}</strong> / ${allExams.length} đề thi</span>
        ${hasAnyFilter ? `<button type="button" class="btn-link-muted" id="btn-mh-reset-filters">↺ Xóa bộ lọc</button>` : ''}
      `;
    }

    if (!filtered.length) {
      listWrap.innerHTML = allExams.length === 0
        ? `<div class="empty-state" style="padding:28px 14px;">Chưa có đề thi nào được lưu. Nhấn <strong>+ Thêm đề thi</strong> ở góc trên hoặc bấm <strong>⏱ Thi thật</strong> trong Bộ đề để bắt đầu.</div>`
        : `<div class="empty-state" style="padding:28px 14px;">Không tìm thấy đề thi nào khớp với bộ lọc hiện tại. ${hasAnyFilter ? `<button type="button" class="btn-ghost btn-sm" id="btn-mh-empty-reset" style="margin-left:6px;">↺ Hiện tất cả</button>` : ''}</div>`;
      return;
    }

    if (mhGroupMode === 'latest') {
      listWrap.innerHTML = filtered.map(ex => renderHistoryExamCardHtml(ex)).join('');
      return;
    }

    // Grouped mode: Gom theo Bộ đề (nếu gắn node) hoặc Loại đề (nếu đề lẻ)
    const groupsMap = new Map();
    filtered.forEach(ex => {
      let key = '';
      let groupTitle = '';
      let isSet = false;
      let dotColor = '';
      let setSubjectId = '';
      let setNodeId = '';
      let catId = ex.categoryId || 'uncat';

      if (ex.masteryRef?.nodeId && M && typeof M.findNode === 'function') {
        const hit = M.findNode(ex.masteryRef.nodeId, ex.masteryRef.subjectId);
        if (hit) {
          const setHit = ex.masteryRef.setNodeId
            ? M.findNode(ex.masteryRef.setNodeId, ex.masteryRef.subjectId)
            : (hit.parent ? { subject: hit.subject, node: hit.parent } : null);
          if (setHit?.node) {
            key = `set:${setHit.node.id}`;
            groupTitle = setHit.node.name;
            isSet = true;
            setSubjectId = setHit.subject?.id || hit.subject.id;
            setNodeId = setHit.node.id;
            catId = setHit.node.examCategoryId || ex.categoryId || 'uncat';
          }
        }
      }

      const cat = typeof getExamCategoryObj === 'function' ? getExamCategoryObj(catId) : { id: catId, name: 'Chưa phân loại', color: '#9aa0a6' };
      if (!key) {
        key = `cat:${cat.id}`;
        groupTitle = cat.name;
        dotColor = cat.color || '#9aa0a6';
      } else {
        dotColor = cat.color || '#8ab4f8';
      }

      if (!groupsMap.has(key)) {
        groupsMap.set(key, {
          key,
          title: groupTitle,
          isSet,
          dotColor,
          setSubjectId,
          setNodeId,
          catId: cat.id,
          exams: []
        });
      }
      groupsMap.get(key).exams.push(ex);
    });

    const groups = Array.from(groupsMap.values());
    listWrap.innerHTML = groups.map((g, idx) => {
      if (!knownHistoryGroupIds.has(g.key)) {
        knownHistoryGroupIds.add(g.key);
        if (idx === 0) expandedHistoryGroupIds.add(g.key);
      }
      const isOpen = expandedHistoryGroupIds.has(g.key) || Boolean(normQ);
      const graded = g.exams.filter(x => !x.pending && x.totalScore !== null && x.totalScore !== undefined);
      const pendingCnt = g.exams.filter(x => Boolean(x.pending)).length;
      const maxSet = new Set(graded.map(x => Number(x.maxScore) || 10));
      const sameScale = maxSet.size <= 1;
      const scores = graded.map(x => Number(x.totalScore));
      const avgStr = sameScale && scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2) : null;
      const bestStr = sameScale && scores.length ? Math.max(...scores).toFixed(2) : null;
      const analyticsSub = g.exams[0]?.subject || 'hsg';

      return `
        <div class="mastery-topic-card mh-group-card ${isOpen ? 'is-expanded' : ''}">
          <div class="mastery-topic-row mh-group-head" data-mh-group-toggle="${escapeHtml(g.key)}">
            <div class="mastery-node-main">
              <button type="button" class="mastery-expand-btn ${isOpen ? 'is-open' : ''}">
                <span>${isOpen ? '▾' : '▸'}</span><span class="m-sub-cnt">${g.exams.length}</span>
              </button>
              <span class="cat-dot" style="background:${escapeHtml(g.dotColor)};flex-shrink:0;"></span>
              <div class="mastery-topic-info">
                <div class="mastery-topic-name-row">
                  <span class="mastery-topic-name">${escapeHtml(g.title)}</span>
                  ${g.isSet ? `<span class="mastery-exam-set-badge">🗂 Bộ đề</span>` : `<span class="mastery-cat-chip">📝 Đề lẻ</span>`}
                </div>
                <div class="mastery-topic-submeta">
                  <span class="mastery-mini-text">${graded.length}/${g.exams.length} đã chấm${pendingCnt ? ` · ${pendingCnt} chờ chấm` : ''}${avgStr !== null ? ` · TB ${avgStr}đ · Cao nhất ${bestStr}đ` : ''}</span>
                </div>
              </div>
            </div>
            <div class="mastery-topic-actions">
              ${g.isSet && g.setNodeId ? `<button type="button" class="btn-ghost btn-sm" data-mh-jump-mastery="${escapeHtml(g.setSubjectId)}|${escapeHtml(g.setNodeId)}">🌳 Xem bộ</button>` : ''}
              ${g.isSet && g.setNodeId
                ? `<button type="button" class="btn-ghost btn-sm" data-mh-group-add-set="${escapeHtml(g.setSubjectId)}|${escapeHtml(g.setNodeId)}" title="Thêm kết quả đề thi trực tiếp vào bộ đề này">+ Thêm đề</button>`
                : `<button type="button" class="btn-ghost btn-sm" data-mh-group-add-cat="${escapeHtml(analyticsSub)}|${escapeHtml(g.catId)}" title="Thêm đề vào loại đề này">+ Thêm đề</button>`}
              <button type="button" class="btn-ghost btn-sm" data-mh-group-analytics="${escapeHtml(analyticsSub)}|${escapeHtml(g.catId)}">📊 Biểu đồ</button>
            </div>
          </div>
          ${isOpen ? `<div class="mh-group-body">${g.exams.map(ex => renderHistoryExamCardHtml(ex, { hideRefBadge: g.isSet })).join('')}</div>` : ''}
        </div>
      `;
    }).join('');
  }

  function closeHeatmapPopover() {
    if (typeof activeHeatmapPopoverCleanup === 'function') {
      activeHeatmapPopoverCleanup();
      activeHeatmapPopoverCleanup = null;
    }
    document.querySelectorAll('.hm-cell-popover').forEach(el => el.remove());
  }

  function pruneSelectedBulkIds(curSub) {
    if (!curSub || selectedBulkIds.size === 0) return;
    const M = window.StudyOSMastery;
    const validIds = new Set();
    if (M && typeof M.walkSubject === 'function') {
      M.walkSubject(curSub, (n) => {
        if (n && n.id) validIds.add(n.id);
      });
    }
    Array.from(selectedBulkIds).forEach(id => {
      if (!validIds.has(id)) selectedBulkIds.delete(id);
    });
  }

  function syncBulkActionBar() {
    const bar = document.getElementById('ms-bulk-bar');
    if (!bar) return;
    const show = Boolean(
      isViewMasteryActive() &&
      activeMasterySubView === 'tree' &&
      bulkMode &&
      selectedBulkIds.size > 0
    );
    bar.classList.toggle('hidden', !show);
    const cntEl = document.getElementById('ms-bulk-count');
    if (cntEl) cntEl.textContent = `Đã chọn ${selectedBulkIds.size}`;
  }

  function syncLayoutAndBulkToolbar() {
    const sw = document.getElementById('ms-layout-switch');
    if (sw) {
      sw.querySelectorAll('[data-ms-layout]').forEach(btn => {
        const active = btn.dataset.msLayout === treeLayoutMode;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
      });
    }
    const bulkBtn = document.getElementById('btn-mastery-bulk-toggle');
    if (bulkBtn) {
      bulkBtn.classList.toggle('active', bulkMode);
      bulkBtn.setAttribute('aria-pressed', bulkMode ? 'true' : 'false');
      bulkBtn.textContent = bulkMode ? '☑ Đang chọn nhiều' : '☑ Chọn nhiều';
    }
    const toggleAllBtn = document.getElementById('btn-mastery-toggle-all');
    if (toggleAllBtn) {
      toggleAllBtn.classList.toggle('hidden', treeLayoutMode === 'heatmap');
    }
    const treeListEl = document.getElementById('mastery-topic-list');
    const heatmapListEl = document.getElementById('mastery-heatmap-list');
    if (treeListEl) treeListEl.classList.toggle('hidden', treeLayoutMode !== 'tree');
    if (heatmapListEl) heatmapListEl.classList.toggle('hidden', treeLayoutMode !== 'heatmap');

    window.StudyOSMotion?.initSlidingPills?.('#ms-layout-switch', '.ms-layout-btn');
  }

  function refreshGroupSelectButtonsInDom() {
    const heatmapListEl = document.getElementById('mastery-heatmap-list');
    if (heatmapListEl && !heatmapListEl.classList.contains('hidden')) {
      lastHeatmapGroups.forEach(g => {
        const btn = heatmapListEl.querySelector(`[data-hm-select-group="${CSS.escape ? CSS.escape(g.id) : g.id}"]`);
        if (!btn) return;
        const allSel = g.cells.length > 0 && g.cells.every(c => selectedBulkIds.has(c.id));
        btn.classList.toggle('is-active', allSel);
        btn.textContent = allSel ? '☑ Bỏ nhóm' : '☑ Chọn nhóm';
      });
    }
    const topicListEl = document.getElementById('mastery-topic-list');
    const curSub = state.mastery?.find(s => s.id === activeMasterySubId);
    const M = window.StudyOSMastery;
    if (topicListEl && !topicListEl.classList.contains('hidden') && curSub && M) {
      topicListEl.querySelectorAll('[data-mn-bulk-group]').forEach(btn => {
        const nid = btn.dataset.mnBulkGroup;
        const found = M.findNode(nid, curSub.id);
        if (!found) return;
        const leafIds = collectGroupLeafIds(found.node);
        const allSel = leafIds.length > 0 && leafIds.every(id => selectedBulkIds.has(id));
        btn.classList.toggle('is-active', allSel);
        btn.textContent = allSel ? '☑ Bỏ nhóm' : '☑ Chọn nhóm';
      });
    }
  }

  function patchBulkSelectionInDom(nodeIds) {
    const esc = (id) => (typeof CSS !== 'undefined' && typeof CSS.escape === 'function')
      ? CSS.escape(id)
      : String(id).replace(/"/g, '\\"');
    const ids = Array.isArray(nodeIds) ? nodeIds : [nodeIds];
    ids.forEach(nid => {
      const isSel = selectedBulkIds.has(nid);
      document.querySelectorAll(`.hm-cell[data-hm-cell="${esc(nid)}"]`).forEach(cellEl => {
        cellEl.classList.toggle('is-selected', isSel);
        const chk = cellEl.querySelector('.hm-cell-chk');
        if (chk) chk.textContent = isSel ? '✓' : '';
      });
      document.querySelectorAll(`#mastery-topic-list [data-mn-bulk-check="${esc(nid)}"]`).forEach(chkBtn => {
        if (chkBtn.classList.contains('ms-bulk-chk')) {
          chkBtn.classList.toggle('is-checked', isSel);
          chkBtn.setAttribute('aria-pressed', isSel ? 'true' : 'false');
          chkBtn.textContent = isSel ? '✓' : '';
        }
        const rowEl = chkBtn.closest('.mastery-topic-card, .mastery-sub-row');
        if (rowEl) rowEl.classList.toggle('is-bulk-selected', isSel);
      });
    });
    refreshGroupSelectButtonsInDom();
    syncBulkActionBar();
  }

  function openHeatmapPopover(anchorEl, subId, cellId, point) {
    closeHeatmapPopover();
    const M = window.StudyOSMastery;
    if (!M) return;
    const found = M.findNode(cellId, subId);
    if (!found || !found.node) return;
    const node = found.node;
    const isExam = node.nodeKind === 'exam';

    const pop = document.createElement('div');
    pop.className = 'pt-popover hm-cell-popover';
    pop.setAttribute('role', 'menu');
    pop.innerHTML = `
      <div class="pt-pop-header-lbl" title="${escapeHtml(node.name || '')}">${escapeHtml((node.name || '').slice(0, 34))}${(node.name || '').length > 34 ? '…' : ''}</div>
      ${isExam ? `<button type="button" class="pt-pop-item" data-hm-pop-act="detail">🔍 Chi tiết &amp; Lỗi sai</button>` : ''}
      ${isExam ? `<button type="button" class="pt-pop-item" data-hm-pop-act="timer">⏱ Thi thật</button>` : ''}
      <button type="button" class="pt-pop-item" data-hm-pop-act="focus">${isExam ? '▶ Focus chữa đề' : '⏱ Focus ngay'}</button>
      <button type="button" class="pt-pop-item" data-hm-pop-act="edit">✎ Sửa chi tiết</button>
      <button type="button" class="pt-pop-item" data-hm-pop-act="tree">🌳 Mở trên Cây</button>
    `;
    document.body.appendChild(pop);

    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 800;
    const rect = anchorEl && anchorEl.getBoundingClientRect ? anchorEl.getBoundingClientRect() : null;
    const popW = pop.offsetWidth || 200;
    const popH = pop.offsetHeight || 160;
    let left = point ? point.x : (rect ? rect.right - popW : 16);
    let top = point ? point.y + 6 : (rect ? rect.bottom + 6 : 16);
    left = Math.max(8, Math.min(vw - popW - 8, left));
    if (top + popH > vh - 8 && rect) {
      top = Math.max(8, rect.top - popH - 6);
    } else {
      top = Math.max(8, Math.min(vh - popH - 8, top));
    }
    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;

    const onAct = (e) => {
      const itemBtn = e.target.closest('[data-hm-pop-act]');
      if (!itemBtn) return;
      const act = itemBtn.dataset.hmPopAct;
      closeHeatmapPopover();
      if (act === 'detail') {
        window.openExamDetailForMasteryNode?.(subId, cellId);
      } else if (act === 'timer') {
        if (typeof window.startExamTimerForMasteryNode === 'function') {
          window.startExamTimerForMasteryNode(subId, cellId);
        } else {
          showToast('Trình bấm giờ Thi thật chưa sẵn sàng.');
        }
      } else if (act === 'focus') {
        if (typeof window.startFocusForMasteryNode === 'function') {
          window.startFocusForMasteryNode(subId, cellId);
        } else {
          window.switchTab('pomodoro');
        }
      } else if (act === 'edit') {
        window.openMasteryNodeEditModal?.(subId, cellId);
      } else if (act === 'tree') {
        window.jumpToMasteryNode?.(subId, cellId);
      }
    };

    const onOutside = (e) => {
      if (pop.contains(e.target)) return;
      if (anchorEl && anchorEl.contains && anchorEl.contains(e.target) && e.target.closest('[data-hm-menu]')) return;
      closeHeatmapPopover();
    };
    const onKey = (e) => {
      if (e.key === 'Escape') closeHeatmapPopover();
    };
    const onScroll = () => closeHeatmapPopover();

    pop.addEventListener('click', onAct);
    setTimeout(() => {
      document.addEventListener('pointerdown', onOutside);
      document.addEventListener('keydown', onKey);
      window.addEventListener('scroll', onScroll, true);
    }, 0);

    activeHeatmapPopoverCleanup = () => {
      pop.removeEventListener('click', onAct);
      document.removeEventListener('pointerdown', onOutside);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll, true);
    };
  }

  function renderHeatmapView(curSub, ctx) {
    const wrap = document.getElementById('mastery-heatmap-list');
    if (!wrap || !curSub) return;
    const M = window.StudyOSMastery;
    if (!M || typeof M.getHeatmapGroups !== 'function') {
      wrap.innerHTML = `<div class="empty-state">Trình Bản đồ nhiệt chưa sẵn sàng.</div>`;
      return;
    }

    const groups = M.getHeatmapGroups(curSub, {
      kind: ctx.filterKind,
      level: ctx.filterLvl,
      query: masterySearchQuery
    });
    lastHeatmapGroups = groups;

    if (!groups.length) {
      const msg = ctx.hasSearch
        ? `Không tìm thấy mục lá nào khớp với "${escapeHtml(masterySearchQuery.trim())}".`
        : (ctx.filterKind === 'exam'
            ? 'Chưa có Bộ đề hay Đề thi nào trong môn này.'
            : 'Không có mục lá nào khớp với bộ lọc hiện tại.');
      wrap.innerHTML = `<div class="empty-state" style="padding:26px 12px;">${msg}</div>`;
      return;
    }

    wrap.innerHTML = groups.map(g => {
      const m = g.metrics;
      const lvl = MASTERY_LEVELS[m.derivedLevel] || MASTERY_LEVELS[0];
      const isExamSet = g.nodeKind === 'exam_set';
      const isPureExamSet = isExamSet && m.examCount > 0 && m.topicLeafCount === 0;
      const groupIcon = isExamSet ? '🗂' : '📚';
      const statsText = isPureExamSet
        ? `${m.examDoneCount}/${m.examCount} đề${m.examAvgScore !== null ? ` · TB ${m.examAvgScore}đ` : ''}`
        : `${m.strongLeafCount}/${m.leafCount} vững · ${g.pct}%`;
      const barPct = isPureExamSet && m.examCount > 0
        ? Math.round((m.examDoneCount / m.examCount) * 100)
        : g.pct;

      const setGoalBarHm = isExamSet ? renderExamSetGoalBarHtml(curSub, g.topNode) : '';
      const allGroupSel = bulkMode && g.cells.length > 0 && g.cells.every(c => selectedBulkIds.has(c.id));
      const groupSelBtnHtml = bulkMode && g.cells.length > 0
        ? `<button type="button" class="btn-ghost btn-sm hm-group-sel-btn ${allGroupSel ? 'is-active' : ''}" data-hm-select-group="${escapeHtml(g.id)}">${allGroupSel ? '☑ Bỏ nhóm' : '☑ Chọn nhóm'}</button>`
        : '';

      const cellsHtml = g.cells.length
        ? g.cells.map(cell => {
            const isExam = cell.nodeKind === 'exam';
            const linked = cell.linkedExam;
            const isPendingExam = Boolean(isExam && linked && linked.pending);
            const isSelected = bulkMode && selectedBulkIds.has(cell.id);
            const justPicked = justPickedLevelNodeId === cell.id;

            let cellLvlCls = `hm-lvl-${cell.level}`;
            if (isPendingExam) cellLvlCls = 'hm-lvl-pending';

            let metaLeft = '';
            if (isExam) {
              const scoreText = linked
                ? (linked.pending ? '⏳' : `${Number(linked.totalScore).toFixed(2).replace(/\.?0+$/, '')}đ`)
                : '—';
              metaLeft = `<span class="hm-cell-tag is-exam">📝 ${escapeHtml(scoreText)}</span>`;
            } else {
              const lvlMeta = MASTERY_LEVELS[cell.level] || MASTERY_LEVELS[0];
              metaLeft = `<span class="hm-cell-tag">${escapeHtml(lvlMeta.label)}</span>`;
            }

            const timeTag = cell.directSeconds > 0
              ? `<span class="hm-cell-time">⏱ ${escapeHtml(formatFocusTime(cell.directSeconds))}</span>`
              : '';
            const isOverdue = cell.dueDate && cell.dueDate < ctx.todayISO && cell.status !== 'done' && cell.status !== 'canceled';
            const dueTag = cell.dueDate
              ? `<span class="hm-cell-due ${isOverdue ? 'is-overdue' : ''}">📅 ${escapeHtml(formatDateVN(cell.dueDate).slice(0, 5))}</span>`
              : '';

            const cornerCtrl = bulkMode
              ? `<span class="hm-cell-chk" aria-hidden="true">${isSelected ? '✓' : ''}</span>`
              : `<button type="button" class="hm-cell-more-btn" data-hm-menu="${escapeHtml(cell.id)}" title="Thao tác nhanh" aria-label="Thao tác nhanh">⋯</button>`;

            const titleTip = `${cell.fullPathText}${isExam ? ' · Bấm để xem chi tiết đề' : ' · Bấm để xoay mức độ'}`;
            return `
              <div class="hm-cell ${cellLvlCls} ${isExam ? 'hm-is-exam' : ''} ${isSelected ? 'is-selected' : ''} ${justPicked ? 'is-just-picked' : ''}"
                   data-hm-cell="${escapeHtml(cell.id)}"
                   data-hm-kind="${escapeHtml(cell.nodeKind)}"
                   role="button"
                   tabindex="0"
                   title="${escapeHtml(titleTip)}">
                ${cornerCtrl}
                <div class="hm-cell-name">${escapeHtml(cell.name)}</div>
                ${cell.pathText ? `<div class="hm-cell-path">${escapeHtml(cell.pathText)}</div>` : ''}
                <div class="hm-cell-meta">
                  ${metaLeft}
                  ${timeTag}
                  ${dueTag}
                </div>
              </div>
            `;
          }).join('')
        : `<div class="hm-group-empty">Chưa chia mục con bên trong · Bấm <strong>🌳 Mở trên Cây</strong> để thêm mục.</div>`;

      return `
        <div class="hm-group-card lvl-${lvl.key}" data-hm-group="${escapeHtml(g.id)}">
          <div class="hm-group-head">
            <div class="hm-group-title-wrap">
              <span class="hm-group-ico">${groupIcon}</span>
              <div class="hm-group-title-col">
                <strong class="hm-group-name">${escapeHtml(g.name)}</strong>
                <span class="hm-group-stats">${escapeHtml(statsText)}</span>
              </div>
            </div>
            <div class="hm-group-actions">
              ${groupSelBtnHtml}
              <button type="button" class="btn-ghost btn-sm hm-jump-btn" data-hm-jump-tree="${escapeHtml(g.id)}" title="Mở nhánh này ở chế độ Cây">🌳 Mở trên Cây</button>
            </div>
          </div>
          ${setGoalBarHm}
          <div class="hm-group-progress">
            <div class="hm-group-fill lvl-${lvl.key}" style="width:${barPct}%;"></div>
          </div>
          <div class="hm-cells-grid">
            ${cellsHtml}
          </div>
        </div>
      `;
    }).join('');
  }

  function applyBulkLevel(levelVal) {
    const M = window.StudyOSMastery;
    const curSub = state.mastery?.find(s => s.id === activeMasterySubId);
    if (!M || !curSub || selectedBulkIds.size === 0) return;

    const subIdSnap = curSub.id;
    const res = M.bulkUpdateNodes(subIdSnap, Array.from(selectedBulkIds), { level: levelVal }, { source: 'mastery-ui' });
    if (!res.ok) return;

    renderMastery();
    const lvlLabel = (MASTERY_LEVELS[levelVal] && MASTERY_LEVELS[levelVal].label) || String(levelVal);
    if (res.updatedCount === 0 && res.skippedCount > 0) {
      showToast(`Bỏ qua ${res.skippedCount} đề đã chấm điểm (mức độ khóa theo điểm).`, { type: 'warn' });
      return;
    }
    if (levelVal === 3 && res.updatedCount > 0) {
      const btn = document.querySelector('#ms-bulk-bar [data-bulk-level="3"]');
      window.StudyOSMotion?.celebrate?.({ originEl: btn || undefined, title: 'Vững!' });
    }
    const skipTxt = res.skippedCount ? ` · bỏ qua ${res.skippedCount} đề đã chấm` : '';
    showToast(`Đã đặt ${res.updatedCount} mục → ${lvlLabel}${skipTxt}`, {
      type: levelVal === 3 ? 'success' : 'info',
      durationMs: 5000,
      undoLabel: 'Hoàn tác',
      onUndo: () => {
        M.restoreSubjectSnapshot(subIdSnap, res.previousSnapshot, { source: 'mastery-undo' });
        if (isViewMasteryActive()) renderMastery();
      }
    });
  }

  function applyBulkDue(dueDateVal) {
    const M = window.StudyOSMastery;
    const curSub = state.mastery?.find(s => s.id === activeMasterySubId);
    if (!M || !curSub || selectedBulkIds.size === 0) return;

    const subIdSnap = curSub.id;
    const cleanDue = String(dueDateVal || '').trim();
    const res = M.bulkUpdateNodes(subIdSnap, Array.from(selectedBulkIds), { dueDate: cleanDue }, { source: 'mastery-ui' });
    if (!res.ok) return;

    document.getElementById('modal-bulk-due')?.classList.add('hidden');
    renderMastery();
    const msg = cleanDue
      ? `Đã gắn hạn ${formatDateVN(cleanDue)} cho ${res.updatedCount} mục`
      : `Đã xóa hạn của ${res.updatedCount} mục`;
    showToast(msg, {
      type: 'success',
      durationMs: 5000,
      undoLabel: 'Hoàn tác',
      onUndo: () => {
        M.restoreSubjectSnapshot(subIdSnap, res.previousSnapshot, { source: 'mastery-undo' });
        if (isViewMasteryActive()) renderMastery();
      }
    });
  }

  function openBulkDueModal() {
    if (selectedBulkIds.size === 0) return;
    const modal = document.getElementById('modal-bulk-due');
    if (!modal) return;
    const lbl = document.getElementById('bulk-due-count-lbl');
    if (lbl) lbl.textContent = String(selectedBulkIds.size);
    const inp = document.getElementById('bulk-due-input');
    if (inp) inp.value = formatDateISO(new Date());
    modal.classList.remove('hidden');
    setTimeout(() => inp?.focus(), 30);
  }

  function openBulkMoveModal() {
    const M = window.StudyOSMastery;
    const curSub = state.mastery?.find(s => s.id === activeMasterySubId);
    if (!M || !curSub || selectedBulkIds.size === 0) return;

    const modal = document.getElementById('modal-bulk-move');
    const sel = document.getElementById('bulk-move-target');
    const hint = document.getElementById('bulk-move-hint');
    if (!modal || !sel) return;

    const maxDepth = getMaxDepth();
    const rawSelected = Array.from(selectedBulkIds);
    const foundMap = new Map();
    const descSet = new Set();
    rawSelected.forEach(id => {
      const f = M.findNode(id, curSub.id);
      if (f && f.subject.id === curSub.id) {
        foundMap.set(id, f);
        M.collectSubtreeIds(f.node).forEach(sid => {
          if (sid !== id) descSet.add(sid);
        });
      }
    });
    const topIds = rawSelected.filter(id => foundMap.has(id) && !descSet.has(id));
    if (!topIds.length) return;

    const excludedIds = new Set();
    let maxH = 1;
    let minH = maxDepth;
    topIds.forEach(id => {
      const f = foundMap.get(id);
      M.collectSubtreeIds(f.node).forEach(sid => excludedIds.add(sid));
      const h = M.getSubtreeHeight(f.node);
      if (h > maxH) maxH = h;
      if (h < minH) minH = h;
    });

    if (hint) {
      hint.innerHTML = `Đang chọn <strong>${selectedBulkIds.size}</strong> mục${topIds.length < selectedBulkIds.size ? ` (gộp thành <strong>${topIds.length}</strong> nhánh gốc)` : ''} · Chiều cao nhánh lớn nhất: <strong>${maxH}</strong> tầng (tối đa ${maxDepth} cấp).`;
    }

    const opts = [`<option value="">(Gốc môn học — Cấp 1 · nhận tối đa ${maxDepth} cấp)</option>`];
    M.walkSubject(curSub, (node, depth) => {
      if (depth >= maxDepth) return;
      if (excludedIds.has(node.id)) return;
      if (node.nodeKind === 'exam') return;
      const remain = maxDepth - depth;
      const noneFit = minH > remain;
      const partial = !noneFit && maxH > remain;
      const indent = '— '.repeat(depth - 1);
      const suffix = noneFit
        ? ' [Quá 4 cấp]'
        : (partial ? ` [Còn ${remain} cấp · một phần quá 4 cấp]` : ` [Nhận tối đa ${remain} cấp]`);
      opts.push(`<option value="${escapeHtml(node.id)}" ${noneFit ? 'disabled' : ''}>${escapeHtml(indent + (node.name || 'Mục') + suffix)}</option>`);
    });

    sel.innerHTML = opts.join('');
    sel.value = '';
    modal.classList.remove('hidden');
    setTimeout(() => sel.focus(), 30);
  }

  function applyBulkMove(targetParentId) {
    const M = window.StudyOSMastery;
    const curSub = state.mastery?.find(s => s.id === activeMasterySubId);
    if (!M || !curSub || selectedBulkIds.size === 0) return;

    const subIdSnap = curSub.id;
    const normParentId = (typeof targetParentId === 'string' && targetParentId.trim()) ? targetParentId.trim() : null;
    const res = M.bulkMoveNodes(subIdSnap, Array.from(selectedBulkIds), normParentId, { source: 'mastery-ui' });

    if (!res.ok) {
      const msg = res.reason === 'CONTAINS_SELF'
        ? 'Không thể chuyển vào chính nó hoặc mục con bên trong!'
        : (res.reason === 'INVALID_TARGET_KIND'
            ? 'Không thể chuyển vào bên trong một đề thi!'
            : (res.reason === 'DEPTH_EXCEEDED' ? 'Nhánh đích đã đạt giới hạn 4 cấp!' : 'Không thể chuyển nhánh.'));
      showToast(msg, { type: 'warn' });
      return;
    }

    document.getElementById('modal-bulk-move')?.classList.add('hidden');
    if (normParentId && res.movedCount > 0) {
      const pPath = M.getNodePath(normParentId, subIdSnap);
      pPath?.ancestors?.forEach(a => expandedNodeIds.add(a.id));
      expandedNodeIds.add(normParentId);
    }

    renderMastery();

    if (res.movedCount === 0 && res.skippedCount > 0) {
      showToast(`Không thể chuyển ${res.skippedCount} mục vì sẽ vượt quá 4 cấp!`, { type: 'warn' });
      return;
    }
    if (res.movedCount === 0) {
      showToast('Các mục đã nằm trong nhánh đích rồi.');
      return;
    }

    const targetName = normParentId ? (M.findNode(normParentId, subIdSnap)?.node?.name || 'nhánh mới') : 'Gốc môn học';
    const skipTxt = res.skippedCount ? ` (bỏ qua ${res.skippedCount} mục vượt 4 cấp)` : '';
    showToast(`Đã chuyển ${res.movedCount} mục vào "${targetName}"${skipTxt}`, {
      type: 'success',
      durationMs: 5000,
      undoLabel: 'Hoàn tác',
      onUndo: () => {
        M.restoreSubjectSnapshot(subIdSnap, res.previousSnapshot, { source: 'mastery-undo' });
        if (isViewMasteryActive()) renderMastery();
      }
    });
  }

  function renderActiveMasterySubView() {
    closeHeatmapPopover();
    syncSubviewButtonsUI();
    syncPendingPillBadge();
    window.StudyOSMotion?.initSlidingPills?.('#mastery-subview-switch', '.ms-subview-btn');
    window.StudyOSMotion?.initSlidingPills?.('#mh-group-mode-switch', '.mastery-view-btn');
    if (activeMasterySubView === 'history') {
      renderExamHistoryView();
      syncBulkActionBar();
    } else {
      renderMastery();
    }
    if (window.StudyOSMotion && typeof window.StudyOSMotion.refreshAllSlidingPills === 'function') {
      requestAnimationFrame(() => window.StudyOSMotion.refreshAllSlidingPills(false));
    }
  }

  window.openMasteryHistoryView = function (opts = {}) {
    ensureMasteryState();
    activeMasterySubView = 'history';
    if (opts && typeof opts === 'object') {
      if (opts.subject !== undefined) mhSubjectFilter = opts.subject || 'all';
      if (opts.categoryId !== undefined) mhCategoryFilter = opts.categoryId || 'all';
      if (opts.reason !== undefined) mhReasonFilter = opts.reason || 'all';
      if (opts.level !== undefined) mhLevelFilter = opts.level || 'all';
      if (opts.groupMode === 'latest' || opts.groupMode === 'grouped') mhGroupMode = opts.groupMode;
      if (opts.search !== undefined) mhSearchQuery = String(opts.search || '');
    }
    if (typeof window.switchTab === 'function') {
      window.switchTab('mastery');
    } else {
      renderActiveMasterySubView();
    }
  };

  window.refreshUnifiedExamsView = function () {
    syncPendingPillBadge();
    if (isViewMasteryActive()) {
      renderActiveMasterySubView();
    }
  };

  function renderMastery() {
    closeHeatmapPopover();
    ensureMasteryState();
    syncSubviewButtonsUI();
    syncPendingPillBadge();
    syncLayoutAndBulkToolbar();
    const tabsWrap = document.getElementById('mastery-subject-tabs');
    const summaryWrap = document.getElementById('mastery-summary-card');
    const listWrap = document.getElementById('mastery-topic-list');
    if (!tabsWrap || !summaryWrap || !listWrap) return;

    const scrollWrap = document.querySelector('#view-mastery .mastery-scroll-wrap');
    const prevScrollTop = scrollWrap ? scrollWrap.scrollTop : 0;

    tabsWrap.innerHTML = state.mastery.map(sub => `
      <button type="button" class="filter-pill ${sub.id === activeMasterySubId ? 'active' : ''}" data-msub="${sub.id}">
        <span class="cat-dot" style="background:${sub.color};display:inline-block;margin-right:6px;"></span>${escapeHtml(sub.name)}
      </button>
    `).join('');

    const curSub = state.mastery.find(s => s.id === activeMasterySubId) || state.mastery[0];
    pruneSelectedBulkIds(curSub);
    const topics = curSub.topics || [];
    const M = window.StudyOSMastery;
    const subMetrics = M && typeof M.getSubjectMetrics === 'function'
      ? M.getSubjectMetrics(curSub)
      : { topicCount: topics.length, strongTopicCount: 0, weakTopicCount: 0, leafCount: topics.length, activeLeafCount: topics.length, doneLeafCount: 0, weakLeafCount: 0, pct: 0, totalSeconds: 0, examCount: 0, examDoneCount: 0, examPendingCount: 0, topicLeafCount: topics.length };

    const leafDiffers = subMetrics.leafCount !== subMetrics.topicCount;
    const subStatsHtml = leafDiffers
      ? ` · <span>${subMetrics.leafCount} mục lá${subMetrics.weakLeafCount > 0 ? ` (<strong style="color:#f28b82;">${subMetrics.weakLeafCount} yếu</strong>)` : ''}</span>`
      : '';
    const examStatsHtml = subMetrics.examCount > 0
      ? ` · <span>📝 Đề thi: <strong>${subMetrics.examDoneCount}/${subMetrics.examCount}</strong>${subMetrics.examPendingCount ? ` (<strong style="color:#fdd663;">${subMetrics.examPendingCount} chờ</strong>)` : ''}</span>`
      : '';
    const focusTotalHtml = subMetrics.totalSeconds > 0
      ? ` · <span class="mastery-focus-time-inline">⏱ ${escapeHtml(formatFocusTime(subMetrics.totalSeconds))}</span>`
      : '';

    const subGoalBtnHtml = curSub.goal
      ? `<button type="button" class="btn-ghost btn-sm" id="btn-mastery-sub-goal" title="Đặt hoặc sửa mục tiêu điểm &amp; hạn của môn">🎯 Mục tiêu</button>`
      : '';
    const subGoalStripHtml = renderSubjectGoalStripHtml(curSub);

    summaryWrap.innerHTML = `
      <div class="mastery-sum-top">
        <div style="min-width:0;">
          <strong style="font-size:15px;">${escapeHtml(curSub.name)}</strong>
          <div style="font-size:12px;color:var(--text-muted);margin-top:2px;">
            Vững: <strong>${subMetrics.strongTopicCount}/${subMetrics.topicCount}</strong> · Còn yếu: <strong style="color:#f28b82;">${subMetrics.weakTopicCount}</strong>${subStatsHtml}${examStatsHtml}${focusTotalHtml}
          </div>
        </div>
        <div class="mastery-sum-actions">
          <span class="mastery-pct-badge" id="mastery-summary-pct" style="color:${curSub.color};">${subMetrics.pct}%</span>
          ${subGoalBtnHtml}
          <button type="button" class="btn-ghost btn-sm" id="btn-mastery-edit-sub" title="Đổi tên hoặc màu môn này">✎ Sửa môn</button>
          ${state.mastery.length > 1 ? `<button type="button" class="btn-icon" id="btn-mastery-del-sub" title="Xóa môn này">✕</button>` : ''}
        </div>
      </div>
      <div class="mastery-progress-track">
        <div class="mastery-progress-fill" style="width:${subMetrics.pct}%;background:${curSub.color};"></div>
      </div>
      ${subGoalStripHtml}
    `;

    const pctEl = document.getElementById('mastery-summary-pct');
    if (pctEl && isViewMasteryActive() && window.StudyOSMotion && typeof window.StudyOSMotion.animateCountUp === 'function') {
      const sameSub = lastSummaryAnimatedSubId === curSub.id;
      if (!sameSub || lastSummaryAnimatedPct !== subMetrics.pct) {
        const fromVal = sameSub && lastSummaryAnimatedPct !== null ? lastSummaryAnimatedPct : 0;
        window.StudyOSMotion.animateCountUp(pctEl, subMetrics.pct, { suffix: '%', from: fromVal, durationMs: 360 });
        lastSummaryAnimatedSubId = curSub.id;
        lastSummaryAnimatedPct = subMetrics.pct;
      }
    }

    renderMasteryHsgPanel(curSub);
    updateMasteryToggleAllButton(curSub);

    const searchInpEl = document.getElementById('input-mastery-search');
    if (searchInpEl && document.activeElement !== searchInpEl && searchInpEl.value !== masterySearchQuery) {
      searchInpEl.value = masterySearchQuery;
    }
    const clearSearchBtn = document.getElementById('btn-mastery-search-clear');
    if (clearSearchBtn) clearSearchBtn.classList.toggle('hidden', !masterySearchQuery.trim());

    const isLevelFiltered = activeMasteryLevelFilter !== 'all';
    const isKindFiltered = activeMasteryKindFilter !== 'all';
    const isFiltered = isLevelFiltered || isKindFiltered;
    const normQuery = masterySearchQuery.trim().toLowerCase();
    const foldQuery = normQuery ? stripDiacritics(normQuery) : '';
    const hasSearch = Boolean(normQuery);

    const evalCache = new Map();
    const visibleTop = topics.filter(t => {
      const res = evaluateBranchMatch(t, 1, activeMasteryLevelFilter, activeMasteryKindFilter, normQuery, foldQuery, evalCache);
      return res.show;
    });

    const { nodeStats } = computeMasteryMistakeStats();
    const ctx = {
      filterLvl: activeMasteryLevelFilter,
      filterKind: activeMasteryKindFilter,
      isLevelFiltered,
      isKindFiltered,
      isFiltered,
      normQuery,
      foldQuery,
      hasSearch,
      evalCache,
      nodeStats,
      todayISO: formatDateISO(new Date())
    };

    if (treeLayoutMode === 'heatmap') {
      renderHeatmapView(curSub, ctx);
    } else if (!visibleTop.length) {
      renderStandaloneExamsBlock(curSub, ctx);
      const standaloneBlock = document.getElementById('mastery-standalone-exams-block');
      const hasStandaloneShown = Boolean(standaloneBlock && standaloneBlock.innerHTML.trim());
      if (hasStandaloneShown) {
        listWrap.innerHTML = '';
      } else {
        const msg = hasSearch
          ? `Không tìm thấy mục nào khớp với "${escapeHtml(masterySearchQuery.trim())}".`
          : (activeMasteryKindFilter === 'exam'
              ? 'Chưa có Bộ đề hay Đề thi nào trong môn này. Hãy bấm "+ Bộ đề nhanh" hoặc "+ Thêm đề thi" để tạo!'
              : 'Không có mục nào khớp với bộ lọc hiện tại.');
        listWrap.innerHTML = `<div class="empty-state" style="padding:26px 12px;">${msg}</div>`;
      }
      syncBulkActionBar();
      if (scrollWrap) scrollWrap.scrollTop = prevScrollTop;
      justExpandedNodeIds.clear();
      justPickedLevelNodeId = null;
      return;
    } else {
      listWrap.innerHTML = visibleTop.map(t => {
        const realIdx = topics.findIndex(x => x.id === t.id);
        return renderMasteryNode(curSub, t, 1, realIdx, topics.length, ctx);
      }).join('');
    }

    renderStandaloneExamsBlock(curSub, ctx);
    syncBulkActionBar();
    if (scrollWrap) scrollWrap.scrollTop = prevScrollTop;
    justExpandedNodeIds.clear();
    justPickedLevelNodeId = null;
  }

  function renderExamTopicSuggestions() {
    const wrap = document.getElementById('exam-mastery-chips');
    const subSel = document.getElementById('exam-subject');
    const topicsInp = document.getElementById('exam-topics');
    if (!wrap || !subSel) return;
    ensureMasteryState();
    const subObj = state.mastery.find(s => s.id === subSel.value);
    if (!subObj || !subObj.topics?.length) {
      wrap.innerHTML = '';
      return;
    }

    const pickedSet = new Set(
      String(topicsInp?.value || '')
        .split(/[,;]+/)
        .map(s => normalizeTopicToken(s))
        .filter(Boolean)
    );

    const topicNodes = subObj.topics.filter(t => t.nodeKind !== 'exam' && t.nodeKind !== 'exam_set');
    const topicChipsHtml = topicNodes.map(t => {
      const picked = pickedSet.has(normalizeTopicToken(t.name));
      return `<button type="button" class="exam-topic-chip ${picked ? 'is-picked' : ''}" data-pick-topic="${escapeHtml(t.name)}">${picked ? '✓' : '+'} ${escapeHtml(t.name)}</button>`;
    }).join('');

    const deepLeaves = window.StudyOSMastery && typeof window.StudyOSMastery.getAllLeaves === 'function'
      ? window.StudyOSMastery.getAllLeaves(subObj).filter(l => l.depth >= 2 && l.node.nodeKind !== 'exam' && l.node.nodeKind !== 'exam_set')
      : [];

    let subchipsHtml = '';
    if (deepLeaves.length > 0) {
      const groupMap = new Map();
      deepLeaves.forEach(leaf => {
        const groupLabel = leaf.pathNames.slice(0, -1).join(' › ');
        let list = groupMap.get(groupLabel);
        if (!list) {
          list = [];
          groupMap.set(groupLabel, list);
        }
        list.push(leaf.node);
      });

      const groupsHtml = Array.from(groupMap.entries()).map(([groupLabel, nodes]) => `
        <span class="exam-chip-group">
          <span class="exam-chip-group-title">${escapeHtml(groupLabel)}:</span>
          ${nodes.map(nd => {
            const picked = pickedSet.has(normalizeTopicToken(nd.name));
            return `<button type="button" class="exam-topic-chip subchip ${picked ? 'is-picked' : ''}" data-pick-topic="${escapeHtml(nd.name)}">${picked ? '✓' : '+'} ${escapeHtml(nd.name)}</button>`;
          }).join('')}
        </span>
      `).join('');

      subchipsHtml = `
        <div class="exam-subchips-wrap">
          <span class="exam-chips-label">Dạng toán &amp; mục con:</span>
          ${groupsHtml}
        </div>
      `;
    }

    if (!topicChipsHtml && !subchipsHtml) {
      wrap.innerHTML = '';
      return;
    }

    wrap.innerHTML = `
      ${topicChipsHtml ? `
        <div class="exam-chips-row">
          <span class="exam-chips-label">Gợi ý chuyên đề:</span>
          ${topicChipsHtml}
        </div>
      ` : ''}
      ${subchipsHtml}
    `;
  }

  // ================= PHASE 4 UI: AUTO-REVIEW MODAL & EXAM-SAVED HOOK =================
  function getAutoReviewConfigFromUI() {
    return {
      daysAhead: Number(document.getElementById('auto-rev-days')?.value) || 7,
      sessionDuration: Number(document.getElementById('auto-rev-duration')?.value) || 60,
      maxPerDay: Number(document.getElementById('auto-rev-max-day')?.value) || 2,
      scope: document.getElementById('auto-rev-scope')?.value || 'all',
      evening: Boolean(document.getElementById('auto-rev-slot-evening')?.checked),
      weekendDay: Boolean(document.getElementById('auto-rev-slot-weekend')?.checked),
      earlyMorning: Boolean(document.getElementById('auto-rev-slot-morning')?.checked),
      bufferMin: 15
    };
  }

  function updateAutoReviewApplyButton() {
    const applyBtn = document.getElementById('btn-auto-rev-apply');
    const toggleBtn = document.getElementById('btn-auto-rev-toggle-all');
    const selectedCount = autoReviewPlan.filter(s => s.selected).length;
    if (applyBtn) {
      applyBtn.textContent = `✓ Đẩy ${selectedCount} buổi vào Lịch tuần`;
      applyBtn.disabled = selectedCount === 0;
    }
    if (toggleBtn) {
      const allSelected = autoReviewPlan.length > 0 && selectedCount === autoReviewPlan.length;
      toggleBtn.textContent = allSelected ? 'Bỏ chọn tất cả' : 'Chọn tất cả';
      toggleBtn.style.visibility = autoReviewPlan.length > 0 ? 'visible' : 'hidden';
    }
  }

  function checkAutoReviewRowConflicts(idx) {
    const slot = autoReviewPlan[idx];
    if (!slot || !slot.date || !Number.isFinite(slot.startMin) || !Number.isFinite(slot.endMin) || slot.endMin <= slot.startMin) {
      return [];
    }
    if (window.StudyOSAuto && typeof window.StudyOSAuto.findConflicts === 'function') {
      return window.StudyOSAuto.findConflicts(slot.date, slot.startMin, slot.endMin);
    }
    const busy = getSafeBusyIntervalsForDate(slot.date);
    return busy.filter(b => slot.startMin < b.endMin && slot.endMin > b.startMin);
  }

  function renderAutoReviewPreviewList() {
    const sumEl = document.getElementById('auto-review-summary');
    const listEl = document.getElementById('auto-review-preview-list');
    const overflowEl = document.getElementById('auto-review-overflow-note');
    if (!sumEl || !listEl || !overflowEl) return;

    const cfg = getAutoReviewConfigFromUI();
    if (autoReviewTotalWeak === 0) {
      sumEl.innerHTML = `<span class="auto-rev-sum-ok">✓ Tuyệt vời! Hiện chưa có dạng toán hay chuyên đề nào ở mức <strong>Còn yếu</strong>.</span><div class="auto-rev-sum-sub">Khi bạn đánh dấu mục nào là <strong>Còn yếu</strong> (hoặc lưu đề thi bị mất điểm), công cụ này sẽ tự tìm khe giờ trống để xếp lịch ôn tập.</div>`;
      listEl.innerHTML = `<div class="empty-state" style="padding:20px 12px;">Không có mục nào cần xếp lịch ôn.</div>`;
      overflowEl.classList.add('hidden');
      updateAutoReviewApplyButton();
      return;
    }

    sumEl.innerHTML = `Tìm thấy <strong>${autoReviewTotalWeak}</strong> dạng toán / chuyên đề đang ở mức <strong style="color:#f28b82;">Còn yếu</strong> · Đã tìm được <strong>${autoReviewPlan.length}</strong> khe giờ trống hợp lệ.`;

    if (!autoReviewPlan.length) {
      listEl.innerHTML = `<div class="empty-state" style="padding:20px 12px;">Chưa tìm thấy khe giờ trống phù hợp trong ${cfg.daysAhead} ngày tới. Hãy thử bật thêm khung giờ hoặc tăng số ngày!</div>`;
    } else {
      listEl.innerHTML = autoReviewPlan.map((slot, idx) => {
        const conflicts = checkAutoReviewRowConflicts(idx);
        const conflictHtml = conflicts.length
          ? `<span class="auto-rev-conflict-badge" title="${escapeHtml(conflicts.map(c => `${c.label} (${minToTimeStr(c.startMin)}–${minToTimeStr(c.endMin)})`).join(', '))}">⚠ Trùng: ${escapeHtml(conflicts[0].label)}</span>`
          : '';
        const examBadge = (slot.type === 'exam' || slot.isExam)
          ? `<span class="auto-rev-exam-badge">🔧 Chữa đề</span>`
          : '';
        const errBadge = slot.errCount > 0
          ? `<span class="mastery-err-badge">⚠ Sai ${slot.errCount} đề</span>`
          : '';
        const linkBadge = slot.link
          ? `<span class="auto-rev-link-badge" title="${escapeHtml(slot.link)}">🔗 Có link bài học</span>`
          : '';
        const dowLabel = (() => {
          const d = parseDateISO(slot.date);
          return d && !isNaN(d.getTime()) ? DAY_NAMES_FULL[d.getDay()] : '';
        })();

        return `
          <div class="auto-review-row ${slot.selected ? '' : 'is-unchecked'} ${conflicts.length ? 'has-conflict' : ''}" data-ar-idx="${idx}">
            <div class="auto-review-row-top">
              <input type="checkbox" class="auto-rev-check" data-ar-idx="${idx}" ${slot.selected ? 'checked' : ''} />
              <input type="text" class="auto-rev-title" data-ar-idx="${idx}" value="${escapeHtml(slot.title)}" />
            </div>
            <div class="auto-review-row-meta">
              ${examBadge}
              <span class="auto-rev-sub-pill">
                <span class="cat-dot" style="background:${slot.subjectColor};display:inline-block;"></span>
                ${escapeHtml(slot.subjectName)}
              </span>
              ${slot.topicName ? `<span class="auto-rev-topic-hint">${escapeHtml(slot.topicName)}</span>` : ''}
              ${errBadge}
              ${linkBadge}
              ${slot.recentlyScheduled ? `<span class="auto-rev-sched-hint">Đã có lịch gần đây</span>` : ''}
              ${conflictHtml}
            </div>
            <div class="auto-review-row-controls">
              <div class="auto-rev-date-wrap">
                <span class="auto-rev-dow">${escapeHtml(dowLabel)}</span>
                <input type="date" class="auto-rev-date" data-ar-idx="${idx}" value="${escapeHtml(slot.date)}" />
              </div>
              <div class="auto-rev-time-pair">
                <input type="text" class="auto-rev-start" data-ar-idx="${idx}" value="${minToTimeStr(slot.startMin)}" placeholder="19:00" />
                <span>–</span>
                <input type="text" class="auto-rev-end" data-ar-idx="${idx}" value="${minToTimeStr(slot.endMin)}" placeholder="20:00" />
              </div>
            </div>
          </div>
        `;
      }).join('');
    }

    if (autoReviewUnscheduled.length > 0) {
      overflowEl.textContent = `Còn ${autoReviewUnscheduled.length} mục chưa đủ khe trống trong ${cfg.daysAhead} ngày — có thể tăng số ngày, số buổi/ngày hoặc bật thêm khung giờ.`;
      overflowEl.classList.remove('hidden');
    } else {
      overflowEl.classList.add('hidden');
    }

    updateAutoReviewApplyButton();
  }

  function recalcAndRenderAutoReview() {
    const cfg = getAutoReviewConfigFromUI();
    const queue = collectWeakReviewQueue(cfg.scope);
    autoReviewTotalWeak = queue.length;
    const { plan, unscheduled } = findFreeSlotsForWeakReview(queue, cfg);
    autoReviewPlan = plan;
    autoReviewUnscheduled = unscheduled;
    renderAutoReviewPreviewList();
  }

  function openAutoReviewModal() {
    ensureMasteryState();
    const modal = document.getElementById('modal-auto-review');
    if (!modal) return;
    recalcAndRenderAutoReview();
    modal.classList.remove('hidden');
  }

  function applyAutoReviewToCalendar() {
    const selected = autoReviewPlan.filter(s => s.selected);
    if (!selected.length) return;

    for (let i = 0; i < selected.length; i++) {
      const s = selected[i];
      if (!s.date) {
        showToast(`Thiếu ngày ở mục "${s.title}".`);
        return;
      }
      if (!Number.isFinite(s.startMin) || !Number.isFinite(s.endMin) || s.endMin <= s.startMin) {
        showToast(`Khung giờ không hợp lệ ở mục "${s.title}".`);
        return;
      }
    }

    let earliestDate = null;
    let pushedExamRef = false;
    selected.forEach(s => {
      if (!earliestDate || s.date < earliestDate) earliestDate = s.date;
      const safeLink = s.link ? normalizeUrl(s.link) : '';
      const lessonLinks = safeLink
        ? [{ id: uid(), title: s.isExam ? `Mở đề: ${s.itemName}` : `Bài giảng: ${s.itemName}`, url: safeLink }]
        : [];
      const noteParts = [];
      if (s.topicName) noteParts.push(`Chuyên đề: ${s.topicName}`);
      if (s.errCount > 0) noteParts.push(`Từng sai trong ${s.errCount} đề thi`);
      if (s.note) noteParts.push(s.note);

      const newTask = {
        id: uid(),
        title: (s.title || `[Ôn tập] ${s.itemName}`).trim(),
        date: s.date,
        startMin: s.startMin,
        endMin: s.endMin,
        subject: s.subjectId,
        status: 'todo',
        notes: noteParts.join('\n'),
        lessonLinks,
        attachments: []
      };
      if (s.masteryExamRef && s.masteryExamRef.nodeId) {
        newTask.masteryExamRef = { ...s.masteryExamRef };
        pushedExamRef = true;
      }
      state.tasks.push(newTask);
    });

    saveState();
    if (pushedExamRef && window.StudyOSHsgSetsSync?.recordScheduleChange) {
      window.StudyOSHsgSetsSync.recordScheduleChange();
    }
    window.dispatchEvent(new CustomEvent('studyos:reminders-updated', { detail: { source: 'auto-review' } }));
    document.getElementById('modal-auto-review')?.classList.add('hidden');
    window.switchTab('calendar');
    if (earliestDate && typeof window.jumpCalendarToDate === 'function') {
      window.jumpCalendarToDate(earliestDate);
    } else if (typeof renderCalendar === 'function') {
      renderCalendar();
    }
    showToast(`Đã đẩy ${selected.length} buổi ôn dạng yếu vào Lịch tuần!`);
  }

  // ================= MODAL RẢI LỊCH BỘ ĐỀ TỰ ĐỘNG =================
  let schedSetContext = null; // { subjectId, setNodeId, setNode, examItems: [...] }
  let schedSetPickedIds = new Set();
  let schedSetPlan = [];
  let schedSetUnscheduled = [];

  function getScheduleSetConfigFromUI() {
    const pickMode = document.getElementById('sched-set-pick-mode')?.value || 'todo';
    const nextN = Math.max(1, Math.min(100, parseInt(document.getElementById('sched-set-nextn')?.value, 10) || 5));
    const rangeFrom = Math.max(1, parseInt(document.getElementById('sched-set-range-from')?.value, 10) || 1);
    const rangeTo = Math.max(rangeFrom, parseInt(document.getElementById('sched-set-range-to')?.value, 10) || 5);
    const startDate = document.getElementById('sched-set-start-date')?.value || formatDateISO(new Date());
    const duration = Math.max(30, Math.min(360, parseInt(document.getElementById('sched-set-duration')?.value, 10) || 120));
    const maxPerDay = Math.max(1, Math.min(2, parseInt(document.getElementById('sched-set-max-per-day')?.value, 10) || 1));
    const reminderMode = document.getElementById('sched-set-reminder')?.value || 'inherit';

    const allowedDays = new Set();
    document.querySelectorAll('#sched-set-dow-pills input[type="checkbox"]:checked').forEach(cb => {
      allowedDays.add(Number(cb.value));
    });

    return {
      pickMode,
      nextN,
      rangeFrom,
      rangeTo,
      startDate,
      duration,
      maxPerDay,
      reminderMode,
      allowedDays,
      winEvening: document.getElementById('sched-set-win-evening')?.checked !== false,
      winWeekend: document.getElementById('sched-set-win-weekend')?.checked !== false,
      winMorning: Boolean(document.getElementById('sched-set-win-morning')?.checked),
      winAfternoon: Boolean(document.getElementById('sched-set-win-afternoon')?.checked),
      bufferMin: 15
    };
  }

  function applyScheduleSetPickFilter() {
    if (!schedSetContext) return;
    const cfg = getScheduleSetConfigFromUI();
    document.getElementById('sched-set-nextn-wrap')?.classList.toggle('hidden', cfg.pickMode !== 'next_n');
    document.getElementById('sched-set-range-wrap')?.classList.toggle('hidden', cfg.pickMode !== 'range');

    const items = schedSetContext.examItems;
    const nextPicked = new Set();
    if (cfg.pickMode === 'todo') {
      items.forEach(it => { if (!it.isDone) nextPicked.add(it.node.id); });
    } else if (cfg.pickMode === 'next_n') {
      let count = 0;
      items.forEach(it => {
        if (!it.isDone && count < cfg.nextN) {
          nextPicked.add(it.node.id);
          count++;
        }
      });
    } else if (cfg.pickMode === 'range') {
      items.forEach(it => {
        if (it.order >= cfg.rangeFrom && it.order <= cfg.rangeTo) {
          nextPicked.add(it.node.id);
        }
      });
    }
    schedSetPickedIds = nextPicked;
    renderScheduleSetQuickList();
    recalcScheduleExamSetPlan();
  }

  function renderScheduleSetQuickList() {
    const wrap = document.getElementById('sched-set-quick-list');
    if (!wrap || !schedSetContext) return;
    const items = schedSetContext.examItems;
    if (!items.length) {
      wrap.innerHTML = `<div class="empty-state" style="padding:12px;">Bộ đề chưa có đề thi nào.</div>`;
      return;
    }
    wrap.innerHTML = `
      <div class="sched-set-quick-head">
        <span>Chọn nhanh đề (${schedSetPickedIds.size}/${items.length}):</span>
        <div class="sched-set-quick-btns">
          <button type="button" class="btn-ghost btn-sm" id="btn-sched-pick-all">Chọn tất cả</button>
          <button type="button" class="btn-ghost btn-sm" id="btn-sched-pick-none">Bỏ chọn</button>
        </div>
      </div>
      <div class="sched-set-chips-grid">
        ${items.map(it => {
          const checked = schedSetPickedIds.has(it.node.id);
          return `
            <label class="sched-set-chip ${checked ? 'is-checked' : ''} ${it.isDone ? 'is-done' : ''}" title="${escapeHtml(it.node.name)}">
              <input type="checkbox" data-sched-pick-id="${it.node.id}" ${checked ? 'checked' : ''} />
              <span>${escapeHtml(it.shortLabel)}${it.isDone ? ' ✓' : ''}</span>
            </label>
          `;
        }).join('')}
      </div>
    `;
  }

  function findFreeSlotsForExamSet(selectedItems, cfg) {
    const plan = [];
    if (!selectedItems.length || !cfg.allowedDays.size) {
      return { plan, unscheduled: selectedItems };
    }

    const now = new Date();
    const todayISO = formatDateISO(now);
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const minTodayStart = Math.ceil((nowMin + 15) / 15) * 15;
    const startObj = parseDateISO(cfg.startDate >= todayISO ? cfg.startDate : todayISO) || new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const duration = cfg.duration;
    const bufferMin = cfg.bufferMin;

    let idx = 0;
    for (let d = 0; d < 90 && idx < selectedItems.length; d++) {
      const dateObj = addDays(startObj, d);
      const isoDate = formatDateISO(dateObj);
      const dow = dateObj.getDay();
      if (!cfg.allowedDays.has(dow)) continue;

      const windows = [];
      if (cfg.winMorning) windows.push([300, 390]); // 05:00 - 06:30
      if (cfg.winWeekend && (dow === 0 || dow === 6)) {
        windows.push([480, 690]);  // 08:00 - 11:30
        windows.push([840, 1050]); // 14:00 - 17:30
      } else if (cfg.winAfternoon) {
        windows.push([840, 1050]); // 14:00 - 17:30
      }
      if (cfg.winEvening) windows.push([1140, 1380]); // 19:00 - 23:00
      if (!windows.length) continue;

      const rawBusy = getSafeBusyIntervalsForDate(isoDate);
      const dayBusy = rawBusy.map(b => ({ startMin: b.startMin, endMin: b.endMin }));
      let assignedToday = 0;

      for (let w = 0; w < windows.length && assignedToday < cfg.maxPerDay && idx < selectedItems.length; w++) {
        const [wStart, wEnd] = windows[w];
        const effStart = isoDate === todayISO ? Math.max(wStart, minTodayStart) : wStart;
        if (wEnd - effStart < duration) continue;

        const bufferedBusy = mergeIntervals(
          dayBusy.map(b => ({
            start: Math.max(0, b.startMin - bufferMin),
            end: Math.min(1440, b.endMin + bufferMin)
          }))
        );

        let cursor = effStart;
        for (let bi = 0; bi <= bufferedBusy.length && assignedToday < cfg.maxPerDay && idx < selectedItems.length; bi++) {
          const bStart = bi < bufferedBusy.length ? bufferedBusy[bi].start : wEnd;
          const bEnd = bi < bufferedBusy.length ? bufferedBusy[bi].end : wEnd;
          if (bEnd <= cursor) continue;
          const gapEnd = Math.min(bStart, wEnd);

          while (gapEnd - cursor >= duration && assignedToday < cfg.maxPerDay && idx < selectedItems.length) {
            const item = selectedItems[idx];
            const slotStart = cursor;
            const slotEnd = cursor + duration;
            plan.push({
              selected: true,
              date: isoDate,
              startMin: slotStart,
              endMin: slotEnd,
              title: `Làm đề: ${schedSetContext.setNode.name} — ${item.node.name}`,
              itemName: item.node.name,
              subjectId: item.examSubject || 'hsg',
              note: item.node.note || '',
              link: item.link,
              masteryExamRef: item.masteryExamRef
            });
            dayBusy.push({ startMin: slotStart, endMin: slotEnd });
            cursor = slotEnd + bufferMin;
            assignedToday++;
            idx++;
          }
          if (bEnd > cursor) cursor = bEnd;
          if (cursor >= wEnd) break;
        }
      }
    }

    return { plan, unscheduled: selectedItems.slice(idx) };
  }

  function checkScheduleSetRowConflicts(rowIdx) {
    const slot = schedSetPlan[rowIdx];
    if (!slot || !slot.date || !Number.isFinite(slot.startMin) || !Number.isFinite(slot.endMin)) return [];
    const conflicts = [];
    const busy = getSafeBusyIntervalsForDate(slot.date);
    busy.forEach(b => {
      if (slot.startMin < b.endMin && slot.endMin > b.startMin) {
        conflicts.push(b);
      }
    });
    schedSetPlan.forEach((other, oIdx) => {
      if (oIdx === rowIdx || !other.selected || other.date !== slot.date) return;
      if (slot.startMin < other.endMin && slot.endMin > other.startMin) {
        conflicts.push({ label: other.itemName, startMin: other.startMin, endMin: other.endMin });
      }
    });
    return conflicts;
  }

  function updateScheduleSetApplyButton() {
    const btn = document.getElementById('btn-sched-set-apply');
    if (!btn) return;
    const cnt = schedSetPlan.filter(s => s.selected).length;
    btn.textContent = `✓ Đẩy ${cnt} đề vào Lịch tuần`;
    btn.disabled = cnt === 0;
  }

  function renderScheduleSetPreviewList() {
    const sumEl = document.getElementById('sched-set-summary');
    const listEl = document.getElementById('sched-set-preview-list');
    const overflowEl = document.getElementById('sched-set-overflow-note');
    if (!sumEl || !listEl || !overflowEl) return;

    const pickedCount = schedSetPickedIds.size;
    if (pickedCount === 0) {
      sumEl.innerHTML = `Hãy tick chọn ít nhất 1 đề ở danh sách phía trên để rải lịch.`;
      listEl.innerHTML = `<div class="empty-state" style="padding:18px 12px;">Chưa có đề nào được chọn.</div>`;
      overflowEl.classList.add('hidden');
      updateScheduleSetApplyButton();
      return;
    }

    sumEl.innerHTML = `Đã chọn <strong>${pickedCount}</strong> đề · Xếp được <strong>${schedSetPlan.length}</strong> khe giờ trống an toàn (tránh TKB 12A2, lịch cố định, TENS &amp; việc đã có).`;

    if (!schedSetPlan.length) {
      listEl.innerHTML = `<div class="empty-state" style="padding:18px 12px;">Chưa tìm thấy khe giờ trống phù hợp với các thứ &amp; khung giờ đã chọn.</div>`;
    } else {
      listEl.innerHTML = schedSetPlan.map((slot, idx) => {
        const conflicts = checkScheduleSetRowConflicts(idx);
        const conflictHtml = conflicts.length
          ? `<span class="auto-rev-conflict-badge" title="${escapeHtml(conflicts.map(c => `${c.label} (${minToTimeStr(c.startMin)}–${minToTimeStr(c.endMin)})`).join(', '))}">⚠ Trùng: ${escapeHtml(conflicts[0].label)}</span>`
          : '';
        const dowLabel = (() => {
          const d = parseDateISO(slot.date);
          return d && !isNaN(d.getTime()) ? DAY_NAMES_FULL[d.getDay()] : '';
        })();
        return `
          <div class="auto-review-row ${slot.selected ? '' : 'is-unchecked'} ${conflicts.length ? 'has-conflict' : ''}" data-ss-idx="${idx}">
            <div class="auto-review-row-top">
              <input type="checkbox" class="sched-set-check" data-ss-idx="${idx}" ${slot.selected ? 'checked' : ''} />
              <input type="text" class="sched-set-title auto-rev-title" data-ss-idx="${idx}" value="${escapeHtml(slot.title)}" />
            </div>
            <div class="auto-review-row-meta">
              ${slot.link ? `<span class="auto-rev-link-badge">📄 Có link đề HSG</span>` : ''}
              ${conflictHtml}
            </div>
            <div class="auto-review-row-controls">
              <div class="auto-rev-date-wrap">
                <span class="auto-rev-dow">${escapeHtml(dowLabel)}</span>
                <input type="date" class="sched-set-date auto-rev-date" data-ss-idx="${idx}" value="${escapeHtml(slot.date)}" />
              </div>
              <div class="auto-rev-time-pair">
                <input type="text" class="sched-set-start auto-rev-start" data-ss-idx="${idx}" value="${minToTimeStr(slot.startMin)}" placeholder="19:00" />
                <span>–</span>
                <input type="text" class="sched-set-end auto-rev-end" data-ss-idx="${idx}" value="${minToTimeStr(slot.endMin)}" placeholder="21:00" />
              </div>
            </div>
          </div>
        `;
      }).join('');
    }

    if (schedSetUnscheduled.length > 0) {
      overflowEl.textContent = `Còn ${schedSetUnscheduled.length} đề chưa đủ khe trống trong 90 ngày tới — hãy bật thêm thứ trong tuần hoặc khung giờ.`;
      overflowEl.classList.remove('hidden');
    } else {
      overflowEl.classList.add('hidden');
    }
    updateScheduleSetApplyButton();
  }

  function recalcScheduleExamSetPlan() {
    if (!schedSetContext) return;
    const cfg = getScheduleSetConfigFromUI();
    const selectedItems = schedSetContext.examItems.filter(it => schedSetPickedIds.has(it.node.id));
    const { plan, unscheduled } = findFreeSlotsForExamSet(selectedItems, cfg);
    schedSetPlan = plan;
    schedSetUnscheduled = unscheduled;
    renderScheduleSetPreviewList();
  }

  function openScheduleExamSetModal(subjectId, setNodeId) {
    const M = window.StudyOSMastery;
    const found = M && typeof M.findNode === 'function' ? M.findNode(setNodeId, subjectId) : null;
    if (!found || !found.node) return;
    const setNode = found.node;
    const modal = document.getElementById('modal-schedule-exam-set');
    if (!modal) return;

    const examItems = [];
    M.walkNode(setNode, 1, null, (n) => {
      if (!n || n.nodeKind !== 'exam') return;
      const linked = M.getLinkedExam(n);
      const isDone = Boolean((linked && !linked.pending && linked.totalScore !== null) || n.status === 'done');
      const hsgRef = n.hsgSyncRef;
      let link = n.link || '';
      if (!link && hsgRef?.setId && hsgRef?.examId && window.StudyOSHsgSetsSync?.buildExamDeepLink) {
        link = window.StudyOSHsgSetsSync.buildExamDeepLink(hsgRef.setId, hsgRef.examId, { tab: 'exam' });
      }
      const order = examItems.length + 1;
      examItems.push({
        node: n,
        order,
        shortLabel: extractShortExamLabel(n.name, order - 1),
        isDone,
        examSubject: setNode.examSubject || found.subject?.id || 'hsg',
        link,
        masteryExamRef: {
          subjectId: found.subject.id,
          nodeId: n.id,
          setNodeId: setNode.id,
          hsgSetId: hsgRef?.setId || '',
          hsgExamId: hsgRef?.examId || '',
          mode: 'exam'
        }
      });
    }, []);

    schedSetContext = { subjectId: found.subject.id, setNodeId: setNode.id, setNode, examItems };

    const titleEl = document.getElementById('sched-set-modal-title');
    if (titleEl) titleEl.textContent = `📅 Rải lịch bộ đề: ${setNode.name}`;
    const startInp = document.getElementById('sched-set-start-date');
    if (startInp) startInp.value = formatDateISO(new Date());
    const durInp = document.getElementById('sched-set-duration');
    if (durInp) durInp.value = String(Number(setNode.examDuration) || 120);
    const modeSel = document.getElementById('sched-set-pick-mode');
    if (modeSel) modeSel.value = 'todo';

    applyScheduleSetPickFilter();
    modal.classList.remove('hidden');
  }

  function applyScheduleSetToCalendar() {
    const selected = schedSetPlan.filter(s => s.selected);
    if (!selected.length) return;
    for (let i = 0; i < selected.length; i++) {
      const s = selected[i];
      if (!s.date || !Number.isFinite(s.startMin) || !Number.isFinite(s.endMin) || s.endMin <= s.startMin) {
        showToast(`Ngày hoặc khung giờ không hợp lệ ở "${s.title}".`);
        return;
      }
    }

    const cfg = getScheduleSetConfigFromUI();
    let reminderObj = null;
    if (cfg.reminderMode === 'off') reminderObj = { mode: 'off' };
    else if (cfg.reminderMode === '30') reminderObj = { mode: 'custom', minutesBefore: 30 };
    else if (cfg.reminderMode === '60') reminderObj = { mode: 'custom', minutesBefore: 60 };

    let earliestDate = null;
    selected.forEach(s => {
      if (!earliestDate || s.date < earliestDate) earliestDate = s.date;
      const safeLink = s.link ? normalizeUrl(s.link) : '';
      const newTask = {
        id: uid(),
        title: (s.title || `Làm đề: ${s.itemName}`).trim(),
        date: s.date,
        startMin: s.startMin,
        endMin: s.endMin,
        subject: s.subjectId,
        status: 'todo',
        notes: s.note || '',
        lessonLinks: safeLink ? [{ id: uid(), title: 'Mở đề trên Kho HSG', url: safeLink }] : [],
        attachments: [],
        masteryExamRef: s.masteryExamRef ? { ...s.masteryExamRef } : null
      };
      if (reminderObj) newTask.reminder = { ...reminderObj };
      state.tasks.push(newTask);
    });

    saveState();
    if (window.StudyOSHsgSetsSync?.recordScheduleChange) {
      window.StudyOSHsgSetsSync.recordScheduleChange();
    }
    window.dispatchEvent(new CustomEvent('studyos:reminders-updated', { detail: { source: 'schedule-exam-set' } }));
    document.getElementById('modal-schedule-exam-set')?.classList.add('hidden');
    window.switchTab('calendar');
    if (earliestDate && typeof window.jumpCalendarToDate === 'function') {
      window.jumpCalendarToDate(earliestDate);
    } else if (typeof renderCalendar === 'function') {
      renderCalendar();
    }
    showToast(`Đã rải ${selected.length} đề vào Lịch tuần!`);
  }

  function handleExamSavedForMastery(exam, detail) {
    ensureMasteryState();
    syncPendingPillBadge();
    if (isViewMasteryActive()) {
      renderActiveMasterySubView();
    }

    const M = window.StudyOSMastery;
    const isExamGradedNow = Boolean(
      exam && !exam.pending && exam.totalScore !== null && exam.totalScore !== undefined && Number.isFinite(Number(exam.totalScore))
    );
    const wasNewlyGraded = Boolean(
      isExamGradedNow &&
      (detail?.prevPending || detail?.prevTotalScore === null || detail?.prevTotalScore === undefined)
    );
    let setAnc = null;
    let setSubject = null;
    if (exam?.masteryRef?.nodeId && M && typeof M.findNode === 'function') {
      const hit = M.findNode(exam.masteryRef.nodeId, exam.masteryRef.subjectId);
      setAnc = hit?.path?.slice().reverse().find(n => n.nodeKind === 'exam_set') || null;
      setSubject = hit?.subject || null;
    }
    let celebratedGoal = false;
    if (isExamGradedNow && M && typeof M.computeGoalPacing === 'function') {
      const prevExams = (state.exams || []).map(ex => {
        if (!ex || ex.id !== exam.id) return ex;
        if (detail?.prevTotalScore === undefined && detail?.prevPending === undefined) {
          return null;
        }
        return {
          ...ex,
          pending: Boolean(detail.prevPending),
          totalScore: detail.prevTotalScore
        };
      }).filter(Boolean);

      if (setAnc && setAnc.goal?.targetScore > 0) {
        const prevSetPacing = M.computeGoalPacing({ subjectObj: setSubject, nodeObj: setAnc, exams: prevExams });
        const afterSetPacing = M.computeGoalPacing({ subjectObj: setSubject, nodeObj: setAnc });
        if (!prevSetPacing.scoreReached && afterSetPacing.scoreReached) {
          celebratedGoal = true;
          window.StudyOSMotion?.celebrate?.({ title: 'Đạt mục tiêu Bộ đề!' });
          showToast(
            `🎯 Chúc mừng! Bạn đã chạm mục tiêu ${formatGoalNumber(afterSetPacing.goal.targetScore)}/${formatGoalNumber(afterSetPacing.maxScore)} của "${setAnc.name}" (TB: ${formatGoalNumber(afterSetPacing.currentAvg)})!`,
            { type: 'success', durationMs: 4800 }
          );
        }
      }

      const targetSubObj = setSubject || state.mastery.find(s => s.id === exam.subject || mapMasterySubToExamSubKey(s) === exam.subject);
      if (targetSubObj && targetSubObj.goal?.targetScore > 0) {
        const prevSubPacing = M.computeGoalPacing({ subjectObj: targetSubObj, exams: prevExams });
        const afterSubPacing = M.computeGoalPacing({ subjectObj: targetSubObj });
        if (!prevSubPacing.scoreReached && afterSubPacing.scoreReached) {
          if (!celebratedGoal) {
            celebratedGoal = true;
            window.StudyOSMotion?.celebrate?.({ title: 'Đạt mục tiêu Môn!' });
          }
          showToast(
            `🎯 Chúc mừng! Bạn đã chạm mục tiêu ${formatGoalNumber(afterSubPacing.goal.targetScore)}/${formatGoalNumber(afterSubPacing.maxScore)} môn ${targetSubObj.name} (TB: ${formatGoalNumber(afterSubPacing.currentAvg)})!`,
            { type: 'success', durationMs: 4800 }
          );
        }
      }
    }

    if (wasNewlyGraded && setAnc && typeof M.getNodeMetrics === 'function') {
      const sm = M.getNodeMetrics(setAnc, 1);
      if (sm && sm.examCount > 0 && sm.examDoneCount === sm.examCount) {
        if (!detail?.isNewRecord && !celebratedGoal) {
          window.StudyOSMotion?.celebrate?.({ title: 'Hoàn thành 100% Bộ đề!' });
        }
        showToast(`🎉 Hoàn thành 100% Bộ đề "${setAnc.name}"!`, { type: 'success', durationMs: 4200 });
      }
    }

    if (!exam || exam.pending || !examHasLostPoints(exam)) return;

    const sub = state.mastery.find(s => s.id === exam.subject);
    if (!sub || !Array.isArray(sub.topics)) return;

    const ctx = buildExamMatchContext(exam);
    const candidates = [];
    const seenIds = new Set();
    const leaves = M && typeof M.getAllLeaves === 'function' ? M.getAllLeaves(sub) : [];

    leaves.forEach(({ node, pathNames }) => {
      if (node.nodeKind === 'exam' || node.nodeKind === 'exam_set') return;
      if (Number(node.level) !== 1 && isNameMatchedInExam(node.name, ctx) && !seenIds.has(node.id)) {
        seenIds.add(node.id);
        const displayName = pathNames.length > 1
          ? `${pathNames.slice(-2).join(' › ')}`
          : node.name;
        candidates.push({ node, name: displayName });
      }
    });

    if (!candidates.length) return;

    const previewNames = candidates.slice(0, 4).map(c => `"${c.name}"`).join(', ');
    const moreText = candidates.length > 4 ? ` và ${candidates.length - 4} mục khác` : '';

    setTimeout(async () => {
      const ok = await askConfirm({
        title: 'Đánh dấu dạng bài còn yếu?',
        message: `Đề "${exam.name || 'vừa lưu'}" có nhắc tới ${previewNames}${moreText}. Chuyển các mục này sang trạng thái "Còn yếu" để ưu tiên ôn tập?`,
        confirmText: 'Đánh dấu Còn yếu'
      });
      if (!ok) return;
      candidates.forEach(c => {
        if (M && typeof M.setNodeLevel === 'function') {
          M.setNodeLevel(sub.id, c.node.id, 1, { source: 'exam-weak-mark', skipSave: true, silent: true });
        } else {
          c.node.level = 1;
        }
      });
      saveState();
      if (M && typeof M.ensureState === 'function') {
        window.dispatchEvent(new CustomEvent('studyos:mastery-changed', {
          detail: { source: 'exam-weak-mark', subjectId: sub.id, action: 'bulk-weak' }
        }));
      }
      if (isViewMasteryActive()) renderActiveMasterySubView();
      showToast(`Đã chuyển ${candidates.length} mục sang trạng thái "Còn yếu".`);
    }, 150);
  }

  // ================= 4. NỘP BÀI 1 CHẠM TỪ TAB THI THỬ =================
  function parseClockToSec(text = '') {
    const parts = text.trim().split(':').map(Number);
    if (parts.some(Number.isNaN)) return null;
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    return null;
  }

  function detectActiveExamSubject() {
    const activePreset = document.querySelector('#pomo-exam-tabs .pomo-mode-btn.active');
    const key = activePreset?.dataset?.examPreset;
    if (key && SUBJECTS[key]) return key;
    return 'toan';
  }

  function openExamSubmitBridge() {
    const activeRef = typeof window.getActiveExamMasteryRef === 'function' ? window.getActiveExamMasteryRef() : null;
    const snap = typeof window.getExamTimerSnapshot === 'function' ? window.getExamTimerSnapshot() : null;
    const sub = activeRef?.examSubject || detectActiveExamSubject();
    const defaultMins = SUBJECTS[sub]?.defaultTime || 50;

    let elapsedMin = defaultMins;
    if (snap && snap.totalSeconds > 0) {
      const elapsedSec = Math.max(0, snap.totalSeconds - snap.remainingSeconds);
      elapsedMin = elapsedSec > 10
        ? Math.max(1, Math.round(elapsedSec / 60))
        : Math.max(1, Math.round(snap.totalSeconds / 60));
    } else {
      const customMins = parseInt(document.getElementById('pomo-exam-custom-mins')?.value, 10) || defaultMins;
      const isCustom = document.querySelector('#pomo-exam-tabs .pomo-mode-btn.active')?.dataset?.examPreset === 'custom';
      const baseMins = isCustom ? customMins : defaultMins;
      const baseTotal = Math.max(baseMins * 60, lastExamMaxSec || baseMins * 60);
      const clockEl = document.getElementById('pomo-clock-display');
      const remSec = parseClockToSec(clockEl?.textContent || '');
      elapsedMin = baseMins;
      if (remSec !== null && remSec < baseTotal) {
        elapsedMin = Math.max(1, Math.round((baseTotal - remSec) / 60));
      }
    }

    const nameInp = document.getElementById('pomo-exam-name');
    const examName = (nameInp?.value || '').trim() || activeRef?.displayName || '';

    document.getElementById('bridge-exam-subject').value = sub;
    document.getElementById('bridge-exam-duration').value = elapsedMin;
    document.getElementById('bridge-exam-name').value = examName;

    const refBadge = document.getElementById('bridge-mastery-ref-badge');
    if (refBadge) {
      if (activeRef && activeRef.nodeId) {
        const found = window.StudyOSMastery?.findNode?.(activeRef.nodeId, activeRef.subjectId);
        const nodeName = found?.node?.name || activeRef.displayName || 'Đề thi';
        refBadge.textContent = `📘 Lưu thẳng về: ${activeRef.setName ? activeRef.setName + ' › ' : ''}${nodeName}`;
        refBadge.classList.remove('hidden');
      } else {
        refBadge.textContent = '';
        refBadge.classList.add('hidden');
      }
    }

    document.getElementById('modal-exam-submit-bridge').classList.remove('hidden');
  }

  function initExamSubmitBridge() {
    const metaBar = document.getElementById('pomo-exam-meta-bar');
    const submitBtn = document.getElementById('btn-pomo-exam-submit');
    if (submitBtn && !submitBtn.dataset.bridgeBound) {
      submitBtn.dataset.bridgeBound = '1';
      submitBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopImmediatePropagation();
        openExamSubmitBridge();
      }, true);
    }

    if (metaBar) {
      const trackClock = () => {
        if (!metaBar.classList.contains('hidden')) {
          const sec = parseClockToSec(document.getElementById('pomo-clock-display')?.textContent || '');
          if (sec && sec > lastExamMaxSec) lastExamMaxSec = sec;
        } else {
          lastExamMaxSec = 0;
        }
      };
      document.getElementById('view-pomodoro')?.addEventListener('click', () => setTimeout(trackClock, 50));
      trackClock();
    }
  }

  // ================= 5. HOOK SWITCHTAB & EVENTS =================
  function bindEvents() {
    window.renderTodayDashboard = renderTodayDashboard;
    const origSwitchTab = window.switchTab;
    window.switchTab = function (tabName) {
      if (tabName === 'exams' || tabName === 'mistakes') {
        window.openMasteryHistoryView();
        return;
      }
      if (tabName === 'mastery') {
        lastSummaryAnimatedSubId = null;
        lastSummaryAnimatedPct = null;
      }
      if (typeof origSwitchTab === 'function') origSwitchTab(tabName);
      closeHeatmapPopover();
      if (tabName === 'today') renderTodayDashboard();
      if (tabName === 'mastery') renderActiveMasterySubView();
      syncBulkActionBar();
      const fab = document.getElementById('mobile-menu-fab');
      if (fab) fab.classList.toggle('hidden', tabName === 'pomodoro');
    };

    document.querySelectorAll('.nav-menu .nav-item[data-tab="today"], .nav-menu .nav-item[data-tab="mastery"]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.body.classList.remove('mobile-menu-open');
        window.switchTab(btn.dataset.tab);
      });
    });

    document.getElementById('btn-today-goto-cal')?.addEventListener('click', () => window.switchTab('calendar'));
    document.getElementById('btn-today-goto-pomo')?.addEventListener('click', () => window.switchTab('pomodoro'));
    document.getElementById('btn-today-add-task')?.addEventListener('click', () => {
      if (typeof openTaskModal === 'function') openTaskModal(null, formatDateISO(new Date()));
    });

    let suppressTodayRenderOnSave = false;
    const todayBody = document.getElementById('today-dashboard-body');
    todayBody?.addEventListener('click', (e) => {
      const GL = window.StudyOSGoalsLink;

      const addGoalBtn = e.target.closest('[data-today-goal-add]');
      if (addGoalBtn && GL) {
        const iso = addGoalBtn.dataset.todayGoalAdd;
        const res = GL.addGoalSlot(iso);
        if (!res.ok) {
          showToast(`Mỗi ngày tối đa ${GL.MAX_DAILY_GOALS} mục tiêu.`, { type: 'info' });
          return;
        }
        renderTodayDashboard();
        if (typeof renderCalendar === 'function') renderCalendar();
        todayBody.querySelector(`[data-today-goal-input="${iso}|${res.index}"]`)?.focus();
        return;
      }

      const linkGoalBtn = e.target.closest('[data-today-goal-link]');
      if (linkGoalBtn && GL) {
        const [iso, idxStr] = linkGoalBtn.dataset.todayGoalLink.split('|');
        GL.openLinkPicker(iso, Number(idxStr), {
          onChanged: () => {
            renderTodayDashboard();
            if (typeof renderCalendar === 'function') renderCalendar();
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
        renderTodayDashboard();
        if (typeof renderCalendar === 'function') renderCalendar();
        showToast('Đã gỡ liên kết khỏi mục tiêu.', { type: 'info' });
        return;
      }

      const fbBtn = e.target.closest('[data-goal-fb]');
      if (fbBtn && GL) {
        const [iso, idxStr, fbKey] = fbBtn.dataset.goalFb.split('|');
        GL.applyQuickFeedbackAction(iso, Number(idxStr), fbKey);
        renderTodayDashboard();
        if (typeof renderCalendar === 'function') renderCalendar();
        return;
      }

      const clearGoalBtn = e.target.closest('[data-today-goal-clear]');
      if (clearGoalBtn) {
        const [iso, idxStr] = clearGoalBtn.dataset.todayGoalClear.split('|');
        const idx = Number(idxStr);
        const goals = getGoalsForDate(iso);
        const curItem = goals[idx];
        const hasAnything = Boolean(curItem && (curItem.text || curItem.done || curItem.link || goals.length > (GL?.DEFAULT_DAILY_GOALS || 3)));
        if (!hasAnything) return;

        if (GL && typeof GL.removeOrClearGoal === 'function') {
          const res = GL.removeOrClearGoal(iso, idx);
          if (!res.ok) return;
          renderTodayDashboard();
          if (typeof renderCalendar === 'function') renderCalendar();
          const deletedLabel = res.prevGoal.text || res.prevGoal.link?.titleSnapshot || `Mục tiêu ${idx + 1}`;
          showToast(`Đã xóa mục tiêu "${deletedLabel}".`, {
            type: 'warn',
            durationMs: 5000,
            undoLabel: 'Hoàn tác',
            onUndo: () => {
              GL.restoreGoalSnapshot(iso, res.prevIndex, res.prevGoal, res.wasRemoved);
              renderTodayDashboard();
              if (typeof renderCalendar === 'function') renderCalendar();
            }
          });
          return;
        }

        const prev = curItem ? { text: curItem.text || '', done: Boolean(curItem.done), link: curItem.link ? { ...curItem.link } : null } : { text: '', done: false, link: null };
        goals[idx] = { text: '', done: false, link: null };
        saveState();
        renderTodayDashboard();
        if (typeof renderCalendar === 'function') renderCalendar();
        showToast(`Đã xóa mục tiêu "${prev.text || `Mục tiêu ${idx + 1}`}".`, {
          type: 'warn',
          durationMs: 5000,
          undoLabel: 'Hoàn tác',
          onUndo: () => {
            const curGoals = getGoalsForDate(iso);
            curGoals[idx] = { ...prev };
            saveState();
            renderTodayDashboard();
            if (typeof renderCalendar === 'function') renderCalendar();
          }
        });
        return;
      }

      const tkbToggleBtn = e.target.closest('[data-today-toggle-tkb]');
      if (tkbToggleBtn) {
        const kind = tkbToggleBtn.dataset.todayToggleTkb;
        if (!state.settings) state.settings = {};
        const key = kind === 'school' ? 'todayShowSchoolTkb' : 'todayShowFixedTkb';
        const cur = state.settings[key] !== false;
        state.settings[key] = !cur;
        saveState();
        renderTodayDashboard();
        return;
      }

      if (e.target.closest('[data-today-show-all-tkb]')) {
        if (!state.settings) state.settings = {};
        state.settings.todayShowSchoolTkb = true;
        state.settings.todayShowFixedTkb = true;
        saveState();
        renderTodayDashboard();
        return;
      }

      const gBtn = e.target.closest('[data-today-goal-toggle]');
      if (gBtn) {
        const [iso, idx] = gBtn.dataset.todayGoalToggle.split('|');
        if (GL && typeof GL.toggleGoalDone === 'function') {
          GL.toggleGoalDone(iso, Number(idx));
        } else {
          const goals = getGoalsForDate(iso);
          goals[Number(idx)].done = !goals[Number(idx)].done;
          saveState();
        }
        renderTodayDashboard();
        if (typeof renderCalendar === 'function') renderCalendar();
        return;
      }

      const cyc = e.target.closest('[data-today-cycle]');
      if (cyc) {
        e.stopPropagation();
        const t = state.tasks.find(x => x.id === cyc.dataset.todayCycle);
        if (t) {
          const nextIdx = (STATUS_ORDER.indexOf(t.status) + 1) % STATUS_ORDER.length;
          t.status = STATUS_ORDER[nextIdx];
          saveState();
          renderTodayDashboard();
          if (typeof renderCalendar === 'function') renderCalendar();
          window.dispatchEvent(new CustomEvent('studyos:reminders-updated', { detail: { source: 'today' } }));
        }
        return;
      }

      if (e.target.closest('[data-today-stop]')) {
        return;
      }

      const todayTimerBtn = e.target.closest('[data-today-exam-timer]');
      if (todayTimerBtn) {
        e.stopPropagation();
        const tid = todayTimerBtn.dataset.todayExamTimer;
        const task = (state.tasks || []).find(x => x.id === tid);
        if (task?.masteryExamRef?.nodeId && typeof window.startExamTimerForMasteryNode === 'function') {
          window.startExamTimerForMasteryNode(task.masteryExamRef.subjectId, task.masteryExamRef.nodeId);
        }
        return;
      }

      const nextHsgBtn = e.target.closest('#btn-today-hsg-next-exam');
      if (nextHsgBtn) {
        const subId = nextHsgBtn.dataset.subId || 'hsg';
        const nodeId = nextHsgBtn.dataset.nodeId;
        const setId = nextHsgBtn.dataset.setId;
        if (setId && nodeId) selectedGridExamBySet.set(setId, nodeId);
        if (nodeId && typeof window.jumpToMasteryNode === 'function') {
          window.jumpToMasteryNode(subId, nodeId);
        } else {
          activeMasterySubId = subId;
          activeMasterySubView = 'tree';
          window.switchTab('mastery');
        }
        return;
      }

      const taskEl = e.target.closest('[data-today-task]');
      if (taskEl && typeof openTaskViewModal === 'function') {
        openTaskViewModal(taskEl.dataset.todayTask);
        return;
      }

      const schEl = e.target.closest('[data-today-school]');
      if (schEl && typeof openSchoolSlotModal === 'function') {
        const [iso, dow, pid] = schEl.dataset.todaySchool.split('|');
        openSchoolSlotModal(iso, dow, pid);
        return;
      }

      if (e.target.closest('[data-today-fixed]') && typeof openTkbModal === 'function') {
        openTkbModal();
      }
    });

    todayBody?.addEventListener('change', (e) => {
      const inp = e.target.closest('[data-today-goal-input]');
      if (!inp) return;
      const [iso, idx] = inp.dataset.todayGoalInput.split('|');
      const goals = getGoalsForDate(iso);
      const i = Number(idx);
      const trimmed = inp.value.trim();
      goals[i].text = trimmed;
      const clearBtn = inp.closest('.goal-item')?.querySelector('.goal-clear-btn');
      const minGoals = window.StudyOSGoalsLink?.DEFAULT_DAILY_GOALS || 3;
      if (clearBtn) {
        clearBtn.classList.toggle('is-empty', !trimmed && !goals[i].done && !goals[i].link && goals.length <= minGoals);
      }
      suppressTodayRenderOnSave = true;
      try {
        saveState();
      } finally {
        suppressTodayRenderOnSave = false;
      }
      if (typeof renderCalendar === 'function' && document.getElementById('view-calendar')?.classList.contains('active')) {
        renderCalendar({ preservePeek: true });
      }
    });

    todayBody?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.matches('[data-today-goal-input]')) {
        e.preventDefault();
        e.target.blur();
      }
    });

    const origSave = window.saveState;
    if (typeof origSave === 'function') {
      window.saveState = function () {
        origSave();
        if (!suppressTodayRenderOnSave && document.getElementById('view-today')?.classList.contains('active')) {
          renderTodayDashboard();
        }
      };
    }

    // Unified Subview Switcher & + Thêm đề thi
    document.getElementById('mastery-subview-switch')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-ms-subview]');
      if (!btn) return;
      activeMasterySubView = btn.dataset.msSubview === 'history' ? 'history' : 'tree';
      renderActiveMasterySubView();
    });

    document.getElementById('btn-mastery-add-exam')?.addEventListener('click', () => {
      if (typeof openExamModal !== 'function') return;
      let defaultSub = 'hsg';
      if (activeMasterySubView === 'history' && typeof SUBJECTS !== 'undefined' && SUBJECTS[mhSubjectFilter] && mhSubjectFilter !== 'other') {
        defaultSub = mhSubjectFilter;
      } else {
        const curSub = state.mastery?.find(s => s.id === activeMasterySubId);
        defaultSub = mapMasterySubToExamSubKey(curSub) || 'hsg';
      }
      const preset = { subject: defaultSub };
      if (activeMasterySubView === 'history' && mhCategoryFilter && mhCategoryFilter !== 'all') {
        preset.categoryId = mhCategoryFilter;
      }
      openExamModal(null, preset);
    });

    // Standalone Exams Block (Đề lẻ / Ngoài sách trong góc nhìn Cây)
    document.getElementById('mastery-standalone-exams-block')?.addEventListener('click', async (e) => {
      const toggleBlock = e.target.closest('[data-ms-sa-toggle-block]');
      if (toggleBlock) {
        expandedStandaloneBlock = !expandedStandaloneBlock;
        renderMastery();
        return;
      }
      const addBtn = e.target.closest('[data-ms-sa-add]');
      if (addBtn) {
        e.stopPropagation();
        if (typeof openExamModal === 'function') {
          openExamModal(null, { subject: addBtn.dataset.msSaAdd || 'hsg' });
        }
        return;
      }
      const histBtn = e.target.closest('[data-ms-sa-history]');
      if (histBtn) {
        e.stopPropagation();
        window.openMasteryHistoryView({ subject: histBtn.dataset.msSaHistory || 'all' });
        return;
      }
      const addCatBtn = e.target.closest('[data-ms-sa-add-cat]');
      if (addCatBtn) {
        e.stopPropagation();
        const [subKey, catId] = (addCatBtn.dataset.msSaAddCat || '').split('|');
        if (typeof openExamModal === 'function') {
          openExamModal(null, {
            subject: subKey || 'hsg',
            categoryId: (catId && catId !== 'uncat') ? catId : ''
          });
        }
        return;
      }
      const analyticsBtn = e.target.closest('[data-ms-sa-analytics]');
      if (analyticsBtn) {
        e.stopPropagation();
        const [subKey, catId] = (analyticsBtn.dataset.msSaAnalytics || '').split('|');
        if (typeof window.openAnalyticsForCategory === 'function') {
          window.openAnalyticsForCategory(subKey, catId);
        } else {
          window.switchTab('analytics');
        }
        return;
      }
      const catHead = e.target.closest('[data-ms-sa-cat]');
      if (catHead) {
        const cid = catHead.dataset.msSaCat;
        if (expandedStandaloneCatIds.has(cid)) expandedStandaloneCatIds.delete(cid);
        else expandedStandaloneCatIds.add(cid);
        renderMastery();
        return;
      }
      const retakeBtn = e.target.closest('[data-ms-sa-retake]');
      if (retakeBtn) {
        e.stopPropagation();
        const ex = (state.exams || []).find(x => x.id === retakeBtn.dataset.msSaRetake);
        if (!ex) return;
        if (typeof window.startStandaloneExamTimer === 'function') {
          window.startStandaloneExamTimer({ subject: ex.subject, name: ex.name, duration: ex.duration });
        } else {
          window.switchTab('pomodoro');
        }
        return;
      }
      const editBtn = e.target.closest('[data-ms-sa-edit]');
      if (editBtn) {
        e.stopPropagation();
        const ex = (state.exams || []).find(x => x.id === editBtn.dataset.msSaEdit);
        if (ex && typeof openExamModal === 'function') {
          openExamModal(ex, { autoGrade: Boolean(ex.pending) });
        }
        return;
      }
      const delBtn = e.target.closest('[data-ms-sa-del]');
      if (delBtn) {
        e.stopPropagation();
        const ex = (state.exams || []).find(x => x.id === delBtn.dataset.msSaDel);
        if (!ex) return;
        const deletedExam = { ...ex };
        const ok = await askConfirm({
          title: 'Xóa kết quả đề thi?',
          message: `Bạn có chắc chắn muốn xóa đề "${ex.name || ''}" không?`,
          confirmText: 'Xóa đề',
          danger: true
        });
        if (!ok) return;
        state.exams = state.exams.filter(x => x.id !== ex.id);
        saveState();
        if (typeof renderAnalytics === 'function') renderAnalytics();
        window.dispatchEvent(new CustomEvent('studyos:exam-deleted', { detail: { exam: deletedExam } }));
        renderActiveMasterySubView();
        showToast('Đã xóa đề thi.');
        return;
      }
      if (e.target.closest('button, a, select, input')) return;
      const detailRow = e.target.closest('[data-ms-sa-detail]');
      if (detailRow && typeof window.openExamDetailModal === 'function') {
        window.openExamDetailModal(detailRow.dataset.msSaDetail);
      }
    });

    // Exam History Subview events (#mastery-history-pane)
    document.getElementById('mh-subject-filters')?.addEventListener('click', (e) => {
      const pill = e.target.closest('[data-mh-sub]');
      if (!pill) return;
      mhSubjectFilter = pill.dataset.mhSub || 'all';
      mhCategoryFilter = 'all';
      renderExamHistoryView();
    });

    document.getElementById('mh-category-filter')?.addEventListener('change', (e) => {
      mhCategoryFilter = e.target.value || 'all';
      renderExamHistoryView();
    });

    document.getElementById('btn-mh-manage-cats')?.addEventListener('click', () => {
      if (typeof window.openManageExamCatsModal === 'function') {
        window.openManageExamCatsModal();
      }
    });

    document.getElementById('mh-reason-filter')?.addEventListener('change', (e) => {
      mhReasonFilter = e.target.value || 'all';
      renderExamHistoryView();
    });

    document.getElementById('mh-level-filter')?.addEventListener('change', (e) => {
      mhLevelFilter = e.target.value || 'all';
      renderExamHistoryView();
    });

    const mhSearchInp = document.getElementById('mh-search-input');
    if (mhSearchInp) {
      const applyMhSearch = () => {
        mhSearchQuery = mhSearchInp.value || '';
        renderExamHistoryView();
      };
      if (typeof window.bindImeSafeInput === 'function') {
        window.bindImeSafeInput(mhSearchInp, applyMhSearch, 180);
      } else {
        mhSearchInp.addEventListener('input', (e) => {
          if (!e.isComposing) applyMhSearch();
        });
        mhSearchInp.addEventListener('compositionend', applyMhSearch);
      }
    }

    document.getElementById('btn-mh-search-clear')?.addEventListener('click', () => {
      mhSearchQuery = '';
      const inp = document.getElementById('mh-search-input');
      if (inp) {
        inp.value = '';
        inp.focus();
      }
      renderExamHistoryView();
    });

    document.getElementById('mh-group-mode-switch')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mh-mode]');
      if (!btn) return;
      mhGroupMode = btn.dataset.mhMode === 'grouped' ? 'grouped' : 'latest';
      renderExamHistoryView();
    });

    const resetHistoryFilters = () => {
      mhSubjectFilter = 'all';
      mhCategoryFilter = 'all';
      mhReasonFilter = 'all';
      mhLevelFilter = 'all';
      mhSearchQuery = '';
      const inp = document.getElementById('mh-search-input');
      if (inp) inp.value = '';
      renderExamHistoryView();
    };

    document.getElementById('mh-results-meta')?.addEventListener('click', (e) => {
      if (e.target.closest('#btn-mh-reset-filters')) resetHistoryFilters();
    });

    const mhListEl = document.getElementById('mh-exams-list');
    mhListEl?.addEventListener('change', (e) => {
      const sel = e.target.closest('[data-mh-quick-cat]');
      if (!sel) return;
      const ex = (state.exams || []).find(x => x.id === sel.dataset.mhQuickCat);
      if (!ex) return;
      ex.categoryId = sel.value;
      saveState();
      if (typeof renderAnalytics === 'function') renderAnalytics();
      renderExamHistoryView();
      const catName = (typeof getExamCategoryObj === 'function' ? getExamCategoryObj(ex.categoryId).name : '') || 'Loại đề đã chọn';
      showToast(`Đã chuyển loại đề sang: ${catName}`);
    });

    mhListEl?.addEventListener('click', async (e) => {
      if (e.target.closest('#btn-mh-empty-reset')) {
        resetHistoryFilters();
        return;
      }

      const jumpBtn = e.target.closest('[data-mh-jump-mastery]');
      if (jumpBtn) {
        e.stopPropagation();
        const [subId, nodeId] = (jumpBtn.dataset.mhJumpMastery || '').split('|');
        if (typeof window.jumpToMasteryNode === 'function') {
          window.jumpToMasteryNode(subId, nodeId);
        }
        return;
      }

      const groupAddSetBtn = e.target.closest('[data-mh-group-add-set]');
      if (groupAddSetBtn) {
        e.stopPropagation();
        const [setSubId, setNid] = (groupAddSetBtn.dataset.mhGroupAddSet || '').split('|');
        openQuickAddExamForSet(setSubId, setNid);
        return;
      }

      const groupAddCatBtn = e.target.closest('[data-mh-group-add-cat]');
      if (groupAddCatBtn) {
        e.stopPropagation();
        const [subKey, catId] = (groupAddCatBtn.dataset.mhGroupAddCat || '').split('|');
        if (typeof openExamModal === 'function') {
          openExamModal(null, {
            subject: subKey || 'hsg',
            categoryId: (catId && catId !== 'uncat') ? catId : ''
          });
        }
        return;
      }

      const groupAnalyticsBtn = e.target.closest('[data-mh-group-analytics]');
      if (groupAnalyticsBtn) {
        e.stopPropagation();
        const [subKey, catId] = (groupAnalyticsBtn.dataset.mhGroupAnalytics || '').split('|');
        if (typeof window.openAnalyticsForCategory === 'function') {
          window.openAnalyticsForCategory(subKey, catId);
        } else {
          window.switchTab('analytics');
        }
        return;
      }

      const groupToggle = e.target.closest('[data-mh-group-toggle]');
      if (groupToggle) {
        const gKey = groupToggle.dataset.mhGroupToggle;
        if (expandedHistoryGroupIds.has(gKey)) expandedHistoryGroupIds.delete(gKey);
        else expandedHistoryGroupIds.add(gKey);
        renderExamHistoryView();
        return;
      }

      const editBtn = e.target.closest('[data-mh-edit]');
      if (editBtn) {
        e.stopPropagation();
        const ex = (state.exams || []).find(x => x.id === editBtn.dataset.mhEdit);
        if (ex && typeof openExamModal === 'function') {
          openExamModal(ex, {
            autoGrade: Boolean(ex.pending),
            masteryRef: ex.masteryRef || undefined
          });
        }
        return;
      }

      const retakeBtn = e.target.closest('[data-mh-retake]');
      if (retakeBtn) {
        e.stopPropagation();
        const ex = (state.exams || []).find(x => x.id === retakeBtn.dataset.mhRetake);
        if (!ex) return;
        if (ex.masteryRef?.nodeId && typeof window.startExamTimerForMasteryNode === 'function') {
          window.startExamTimerForMasteryNode(ex.masteryRef.subjectId, ex.masteryRef.nodeId);
        } else if (typeof window.startStandaloneExamTimer === 'function') {
          window.startStandaloneExamTimer({ subject: ex.subject, name: ex.name, duration: ex.duration });
        } else {
          window.switchTab('pomodoro');
        }
        return;
      }

      const delBtn = e.target.closest('[data-mh-del]');
      if (delBtn) {
        e.stopPropagation();
        const ex = (state.exams || []).find(x => x.id === delBtn.dataset.mhDel);
        if (!ex) return;
        const deletedExam = { ...ex };
        const ok = await askConfirm({
          title: 'Xóa kết quả đề thi?',
          message: `Bạn có chắc chắn muốn xóa đề "${ex.name || ''}" không?`,
          confirmText: 'Xóa đề',
          danger: true
        });
        if (!ok) return;
        state.exams = state.exams.filter(x => x.id !== ex.id);
        saveState();
        if (typeof renderAnalytics === 'function') renderAnalytics();
        window.dispatchEvent(new CustomEvent('studyos:exam-deleted', { detail: { exam: deletedExam } }));
        renderActiveMasterySubView();
        showToast('Đã xóa đề thi.');
        return;
      }

      const detailBtn = e.target.closest('[data-mh-open-detail-btn]');
      if (detailBtn) {
        e.stopPropagation();
        if (typeof window.openExamDetailModal === 'function') {
          window.openExamDetailModal(detailBtn.dataset.mhOpenDetailBtn);
        }
        return;
      }

      if (e.target.closest('select, button, a, input')) return;
      const card = e.target.closest('[data-mh-open-detail]');
      if (card && typeof window.openExamDetailModal === 'function') {
        window.openExamDetailModal(card.dataset.mhOpenDetail);
      }
    });

    // Topic Mastery events
    document.getElementById('mastery-subject-tabs')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-msub]');
      if (!btn) return;
      if (activeMasterySubId !== btn.dataset.msub) {
        selectedBulkIds.clear();
      }
      activeMasterySubId = btn.dataset.msub;
      renderMastery();
    });

    document.getElementById('ms-layout-switch')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-ms-layout]');
      if (!btn) return;
      const nextMode = btn.dataset.msLayout === 'heatmap' ? 'heatmap' : 'tree';
      if (nextMode === treeLayoutMode) return;
      saveTreeLayoutMode(nextMode);
      renderMastery();
      if (window.StudyOSMotion && typeof window.StudyOSMotion.refreshAllSlidingPills === 'function') {
        requestAnimationFrame(() => window.StudyOSMotion.refreshAllSlidingPills(false));
      }
    });

    document.getElementById('btn-mastery-bulk-toggle')?.addEventListener('click', () => {
      bulkMode = !bulkMode;
      if (!bulkMode) {
        selectedBulkIds.clear();
      }
      renderMastery();
    });

    const heatmapListEl = document.getElementById('mastery-heatmap-list');
    heatmapListEl?.addEventListener('click', (e) => {
      const curSub = state.mastery?.find(s => s.id === activeMasterySubId);
      const M = window.StudyOSMastery;
      if (!curSub || !M) return;

      const goalEditBtn = e.target.closest('[data-mn-edit-goal]');
      if (goalEditBtn) {
        e.stopPropagation();
        openGoalEditorModal({ scope: 'exam_set', subId: curSub.id, nodeId: goalEditBtn.dataset.mnEditGoal });
        return;
      }

      const jumpBtn = e.target.closest('[data-hm-jump-tree]');
      if (jumpBtn) {
        e.stopPropagation();
        window.jumpToMasteryNode?.(curSub.id, jumpBtn.dataset.hmJumpTree, { expandSelf: true });
        return;
      }

      const selGroupBtn = e.target.closest('[data-hm-select-group]');
      if (selGroupBtn) {
        e.stopPropagation();
        const gid = selGroupBtn.dataset.hmSelectGroup;
        const grp = lastHeatmapGroups.find(g => g.id === gid);
        if (!grp || !grp.cells.length) return;
        const ids = grp.cells.map(c => c.id);
        const allSel = ids.every(id => selectedBulkIds.has(id));
        if (allSel) {
          ids.forEach(id => selectedBulkIds.delete(id));
        } else {
          ids.forEach(id => selectedBulkIds.add(id));
        }
        patchBulkSelectionInDom(ids);
        return;
      }

      const menuBtn = e.target.closest('[data-hm-menu]');
      if (menuBtn) {
        e.stopPropagation();
        openHeatmapPopover(menuBtn, curSub.id, menuBtn.dataset.hmMenu);
        return;
      }

      const cellEl = e.target.closest('[data-hm-cell]');
      if (!cellEl) return;
      const cellId = cellEl.dataset.hmCell;
      if (!cellId) return;

      if (bulkMode) {
        if (selectedBulkIds.has(cellId)) selectedBulkIds.delete(cellId);
        else selectedBulkIds.add(cellId);
        patchBulkSelectionInDom([cellId]);
        return;
      }

      if (cellEl.dataset.hmKind === 'exam') {
        openExamDetailForMasteryNode(curSub.id, cellId);
        return;
      }

      const found = M.findNode(cellId, curSub.id);
      if (!found || !found.node) return;
      const subIdSnap = curSub.id;
      const nodeNameSnap = found.node.name || 'Mục chuyên đề';
      const prevLevel = Number(found.node.level || 0);
      const prevStatus = found.node.status || 'todo';
      const nextLvl = (prevLevel + 1) % 4;

      M.setNodeLevel(subIdSnap, cellId, nextLvl, { source: 'mastery-ui' });
      justPickedLevelNodeId = cellId;
      renderMastery();

      const newCellEl = heatmapListEl.querySelector(`.hm-cell[data-hm-cell="${CSS.escape ? CSS.escape(cellId) : cellId}"]`);
      if (nextLvl === 3 && prevLevel < 3) {
        window.StudyOSMotion?.celebrate?.({ originEl: newCellEl || cellEl, title: 'Vững!' });
      }
      const nextLbl = (MASTERY_LEVELS[nextLvl] && MASTERY_LEVELS[nextLvl].label) || String(nextLvl);
      showToast(`"${nodeNameSnap}" → ${nextLbl}`, {
        type: nextLvl === 3 ? 'success' : 'info',
        durationMs: 5000,
        undoLabel: 'Hoàn tác',
        onUndo: () => {
          const r = M.setNodeLevel(subIdSnap, cellId, prevLevel, { source: 'mastery-undo', skipSave: Boolean(prevStatus) });
          if (r && r.ok && prevStatus) {
            M.updateNode(subIdSnap, cellId, { status: prevStatus }, { source: 'mastery-undo' });
          }
          if (isViewMasteryActive()) renderMastery();
        }
      });
    });

    heatmapListEl?.addEventListener('contextmenu', (e) => {
      const cellEl = e.target.closest('[data-hm-cell]');
      if (!cellEl || bulkMode) return;
      e.preventDefault();
      const curSub = state.mastery?.find(s => s.id === activeMasterySubId);
      if (!curSub) return;
      openHeatmapPopover(cellEl, curSub.id, cellEl.dataset.hmCell, { x: e.clientX, y: e.clientY });
    });

    heatmapListEl?.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const cellEl = e.target.closest('[data-hm-cell]');
      if (!cellEl || e.target.closest('[data-hm-menu]')) return;
      e.preventDefault();
      cellEl.click();
    });

    document.getElementById('ms-bulk-bar')?.addEventListener('click', (e) => {
      if (e.target.closest('#btn-bulk-clear')) {
        const prevIds = Array.from(selectedBulkIds);
        selectedBulkIds.clear();
        patchBulkSelectionInDom(prevIds);
        return;
      }
      const lvlBtn = e.target.closest('[data-bulk-level]');
      if (lvlBtn) {
        applyBulkLevel(Number(lvlBtn.dataset.bulkLevel));
        return;
      }
      if (e.target.closest('#btn-bulk-due')) {
        openBulkDueModal();
        return;
      }
      if (e.target.closest('#btn-bulk-move')) {
        openBulkMoveModal();
      }
    });

    const closeBulkDueModal = () => document.getElementById('modal-bulk-due')?.classList.add('hidden');
    document.getElementById('modal-bulk-due')?.addEventListener('click', (e) => {
      if (e.target.id === 'modal-bulk-due' || e.target.closest('[data-close-modal="modal-bulk-due"]')) {
        closeBulkDueModal();
      }
    });
    document.getElementById('form-bulk-due')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = document.getElementById('bulk-due-input')?.value || '';
      applyBulkDue(val);
    });
    document.getElementById('btn-bulk-due-clear')?.addEventListener('click', () => {
      applyBulkDue('');
    });

    const closeBulkMoveModal = () => document.getElementById('modal-bulk-move')?.classList.add('hidden');
    document.getElementById('modal-bulk-move')?.addEventListener('click', (e) => {
      if (e.target.id === 'modal-bulk-move' || e.target.closest('[data-close-modal="modal-bulk-move"]')) {
        closeBulkMoveModal();
      }
    });
    document.getElementById('form-bulk-move')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const targetId = document.getElementById('bulk-move-target')?.value || '';
      applyBulkMove(targetId);
    });

    document.getElementById('mastery-kind-filters')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mkind]');
      if (!btn) return;
      activeMasteryKindFilter = btn.dataset.mkind || 'all';
      document.querySelectorAll('#mastery-kind-filters .filter-pill').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      renderMastery();
    });

    document.getElementById('mastery-level-filters')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mlvl]');
      if (!btn) return;
      activeMasteryLevelFilter = btn.dataset.mlvl;
      document.querySelectorAll('#mastery-level-filters .filter-pill').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      renderMastery();
    });

    // Modal Tạo nhanh Bộ N đề (#modal-mastery-batch-exams)
    document.getElementById('btn-mastery-batch-exams')?.addEventListener('click', () => {
      openBatchExamsModal({ subId: activeMasterySubId });
    });

    const closeBatchModal = () => document.getElementById('modal-mastery-batch-exams')?.classList.add('hidden');
    document.getElementById('btn-close-batch-exams')?.addEventListener('click', closeBatchModal);
    document.getElementById('btn-cancel-batch-exams')?.addEventListener('click', closeBatchModal);
    document.getElementById('modal-mastery-batch-exams')?.addEventListener('click', (e) => {
      if (e.target.id === 'modal-mastery-batch-exams') closeBatchModal();
    });

    document.getElementById('batch-ex-subject')?.addEventListener('change', (e) => {
      populateBatchParentOptions(e.target.value, '');
      syncBatchParentFields();
    });
    document.getElementById('batch-ex-parent')?.addEventListener('change', syncBatchParentFields);
    document.getElementById('batch-ex-duration')?.addEventListener('input', (e) => {
      e.target.dataset.userEdited = '1';
    });
    ['batch-ex-prefix', 'batch-ex-start', 'batch-ex-count', 'batch-ex-pad'].forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      if (id === 'batch-ex-prefix' && typeof window.bindImeSafeInput === 'function') {
        window.bindImeSafeInput(el, updateBatchExamsPreview, 120);
      } else {
        el.addEventListener('input', (e) => {
          if (!e.isComposing) updateBatchExamsPreview();
        });
      }
      el.addEventListener('change', updateBatchExamsPreview);
    });

    document.getElementById('form-mastery-batch-exams')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const M = window.StudyOSMastery;
      if (!M || typeof M.generateBatchExams !== 'function') return;
      ensureMasteryState();

      const subId = document.getElementById('batch-ex-subject')?.value || activeMasterySubId;
      const parentId = document.getElementById('batch-ex-parent')?.value || '';
      const setName = (document.getElementById('batch-ex-set-name')?.value || '').trim();
      const prefix = (document.getElementById('batch-ex-prefix')?.value || 'Đề số').trim() || 'Đề số';
      const startNum = Math.max(0, parseInt(document.getElementById('batch-ex-start')?.value, 10) || 1);
      const count = Math.max(1, Math.min(200, parseInt(document.getElementById('batch-ex-count')?.value, 10) || 40));
      const padDigits = Math.max(1, Math.min(4, parseInt(document.getElementById('batch-ex-pad')?.value, 10) || 2));
      const duration = Math.max(1, parseInt(document.getElementById('batch-ex-duration')?.value, 10) || 50);
      const catVal = document.getElementById('batch-ex-category')?.value || '__auto__';
      const syncHsg = subId === 'hsg' && !parentId && Boolean(document.getElementById('batch-ex-sync-hsg')?.checked);
      const presetKey = subId === 'hsg' ? (document.getElementById('batch-ex-scoring-preset')?.value || 'hsg_tphcm_6') : '';

      if (!parentId && !setName) {
        showToast('Vui lòng nhập Tên Bộ đề / Sách luyện đề.');
        document.getElementById('batch-ex-set-name')?.focus();
        return;
      }

      const res = M.generateBatchExams(subId, parentId || null, {
        setName,
        prefix,
        startNum,
        count,
        padDigits,
        duration,
        categoryId: catVal === '__auto__' ? '' : catVal,
        autoCreateCategory: catVal === '__auto__'
      }, { source: 'mastery-ui' });

      if (!res.ok) {
        showToast(res.reason === 'MAX_DEPTH' ? 'Đã đạt giới hạn 4 cấp, không thể tạo thêm bên trong!' : 'Không thể tạo bộ đề.');
        return;
      }

      if (res.setNode && subId === 'hsg') {
        const syncApi = window.StudyOSHsgSetsSync;
        const rawPreset = syncApi?.SCORING_PRESETS?.[presetKey];
        const tpl = syncApi?.normalizeScoringTemplate ? syncApi.normalizeScoringTemplate(rawPreset) : null;
        const setPatch = {};
        if (tpl && !res.setNode.scoringTemplate) {
          setPatch.scoringTemplate = tpl;
          setPatch.examMaxScore = tpl.maxScore;
        }
        if (syncHsg) {
          setPatch.syncToHsg = true;
        }
        if (Object.keys(setPatch).length) {
          M.updateNode(subId, res.setNode.id, setPatch, { source: 'mastery-ui' });
          if (syncHsg) {
            syncApi?.recordStudyOSNodeChange?.(res.setNode);
          }
        }
      }

      activeMasterySubId = subId;
      if (res.setNode?.id) expandedNodeIds.add(res.setNode.id);
      if (parentId) {
        const pathInfo = M.getNodePath(parentId, subId);
        pathInfo?.ancestors?.forEach(a => expandedNodeIds.add(a.id));
      }
      closeBatchModal();
      renderMastery();
      showToast(`✓ Đã tạo ${res.createdCount} đề trong "${res.setNode?.name || setName}"${res.skippedCount ? ` (bỏ qua ${res.skippedCount} đề trùng)` : ''}${syncHsg ? ' & đồng bộ sang Kho HSG' : ''}!`);
    });

    // Tìm kiếm IME-safe + Mở rộng / Thu gọn hết
    const searchInp = document.getElementById('input-mastery-search');
    if (searchInp) {
      const applySearch = () => {
        masterySearchQuery = searchInp.value || '';
        renderMastery();
      };
      if (typeof window.bindImeSafeInput === 'function') {
        window.bindImeSafeInput(searchInp, applySearch, 180);
      } else {
        searchInp.addEventListener('input', (e) => {
          if (!e.isComposing) applySearch();
        });
        searchInp.addEventListener('compositionend', applySearch);
      }
    }

    document.getElementById('btn-mastery-search-clear')?.addEventListener('click', () => {
      masterySearchQuery = '';
      const inp = document.getElementById('input-mastery-search');
      if (inp) {
        inp.value = '';
        inp.focus();
      }
      renderMastery();
    });

    document.getElementById('btn-mastery-toggle-all')?.addEventListener('click', (e) => {
      ensureMasteryState();
      const curSub = state.mastery.find(s => s.id === activeMasterySubId);
      if (!curSub) return;
      const mode = e.currentTarget.dataset.mode || 'expand';
      const M = window.StudyOSMastery;
      if (M && typeof M.walkSubject === 'function') {
        M.walkSubject(curSub, (node, depth) => {
          if (depth >= getMaxDepth()) return;
          if (mode === 'collapse') {
            expandedNodeIds.delete(node.id);
            openAddChildIds.delete(node.id);
          } else if (Array.isArray(node.subtopics) && node.subtopics.length > 0) {
            expandedNodeIds.add(node.id);
          }
        });
      } else if (mode === 'collapse') {
        expandedNodeIds.clear();
        openAddChildIds.clear();
      }
      renderMastery();
    });

    // Modal Thêm / Sửa Môn học
    document.getElementById('btn-mastery-add-sub')?.addEventListener('click', () => {
      openSubjectModal(null);
    });

    const closeSubjectModal = () => document.getElementById('modal-mastery-subject')?.classList.add('hidden');
    document.getElementById('btn-close-mastery-subject')?.addEventListener('click', closeSubjectModal);
    document.getElementById('btn-cancel-mastery-subject')?.addEventListener('click', closeSubjectModal);
    document.getElementById('modal-mastery-subject')?.addEventListener('click', (e) => {
      if (e.target.id === 'modal-mastery-subject') closeSubjectModal();
    });

    document.getElementById('mastery-sub-color-picker')?.addEventListener('click', (e) => {
      const opt = e.target.closest('[data-sub-color]');
      if (!opt) return;
      syncSubjectColorPicker(opt.dataset.subColor);
    });

    document.getElementById('form-mastery-subject')?.addEventListener('submit', (e) => {
      e.preventDefault();
      ensureMasteryState();
      const name = (document.getElementById('mastery-sub-name')?.value || '').trim();
      const color = document.getElementById('mastery-sub-color')?.value || SUBJECT_COLORS[0];
      if (!name) return;

      if (editingSubjectId) {
        const sub = state.mastery.find(s => s.id === editingSubjectId);
        if (sub) {
          sub.name = name;
          sub.color = color;
          saveState();
          renderMastery();
          showToast(`Đã cập nhật môn "${sub.name}".`);
        }
      } else {
        const newSub = {
          id: 'sub_' + uid(),
          name,
          color,
          topics: []
        };
        state.mastery.push(newSub);
        activeMasterySubId = newSub.id;
        saveState();
        renderMastery();
        showToast(`Đã thêm môn "${newSub.name}".`);
      }
      closeSubjectModal();
    });

    document.getElementById('mastery-summary-card')?.addEventListener('click', async (e) => {
      const curSub = state.mastery.find(s => s.id === activeMasterySubId);
      if (!curSub) return;

      if (e.target.closest('#btn-mastery-sub-goal')) {
        openGoalEditorModal({ scope: 'subject', subId: curSub.id });
        return;
      }

      if (e.target.closest('#btn-mastery-edit-sub')) {
        openSubjectModal(curSub);
        return;
      }

      if (e.target.closest('#btn-mastery-del-sub')) {
        const ok = await askConfirm({
          title: `Xóa môn "${curSub.name}"?`,
          message: 'Toàn bộ danh sách chuyên đề trong môn này sẽ bị xóa khỏi Bản đồ làm chủ.',
          confirmText: 'Xóa môn',
          danger: true
        });
        if (!ok) return;
        state.mastery = state.mastery.filter(s => s.id !== activeMasterySubId);
        activeMasterySubId = state.mastery[0]?.id || 'toan';
        saveState();
        renderMastery();
        showToast('Đã xóa môn học.');
      }
    });

    const closeGoalEditorModal = () => {
      document.getElementById('modal-goal-editor')?.classList.add('hidden');
      editingGoalCtx = null;
    };
    document.getElementById('modal-goal-editor')?.addEventListener('click', (e) => {
      if (e.target.id === 'modal-goal-editor' || e.target.closest('[data-close-modal="modal-goal-editor"]')) {
        closeGoalEditorModal();
      }
    });
    document.getElementById('btn-goal-preset-hsg')?.addEventListener('click', () => {
      const M = window.StudyOSMastery;
      const d = M && typeof M.getSuggestedDeadlineForSubject === 'function'
        ? M.getSuggestedDeadlineForSubject('hsg')
        : '2027-01-26';
      const inp = document.getElementById('goal-editor-deadline');
      if (inp) inp.value = d || '2027-01-26';
    });
    document.getElementById('btn-goal-preset-thpt')?.addEventListener('click', (e) => {
      const M = window.StudyOSMastery;
      const d = e.currentTarget.dataset.presetDate
        || (M && typeof M.getSuggestedDeadlineForSubject === 'function' ? M.getSuggestedDeadlineForSubject('toan') : '')
        || state.settings?.thptDate
        || '2027-06-11';
      const inp = document.getElementById('goal-editor-deadline');
      if (inp) inp.value = d;
    });
    document.getElementById('btn-goal-editor-delete')?.addEventListener('click', () => {
      if (!editingGoalCtx || !window.StudyOSMastery) return;
      const M = window.StudyOSMastery;
      if (editingGoalCtx.scope === 'exam_set' && editingGoalCtx.nodeId) {
        M.setNodeGoal(editingGoalCtx.subId, editingGoalCtx.nodeId, null, { source: 'mastery-ui' });
      } else {
        M.setSubjectGoal(editingGoalCtx.subId, null, { source: 'mastery-ui' });
      }
      closeGoalEditorModal();
      renderMastery();
      showToast('Đã xóa mục tiêu.');
    });
    document.getElementById('form-goal-editor')?.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!editingGoalCtx || !window.StudyOSMastery) return;
      const M = window.StudyOSMastery;
      const rawScore = (document.getElementById('goal-editor-score')?.value || '').trim();
      const rawDeadline = (document.getElementById('goal-editor-deadline')?.value || '').trim();
      const rawNote = (document.getElementById('goal-editor-note')?.value || '').trim();

      let targetScore = null;
      if (rawScore !== '') {
        const num = Number(rawScore);
        if (!Number.isFinite(num) || num <= 0) {
          showToast('Điểm mục tiêu phải lớn hơn 0.', { type: 'warn' });
          return;
        }
        if (editingGoalCtx.maxScore > 0 && num > editingGoalCtx.maxScore) {
          showToast(`Điểm mục tiêu không được vượt quá thang ${formatGoalNumber(editingGoalCtx.maxScore)}đ!`, { type: 'warn' });
          return;
        }
        targetScore = num;
      }

      const goalPatch = (targetScore !== null || rawDeadline || rawNote)
        ? { targetScore, targetDeadline: rawDeadline, targetNote: rawNote }
        : null;

      if (editingGoalCtx.scope === 'exam_set' && editingGoalCtx.nodeId) {
        M.setNodeGoal(editingGoalCtx.subId, editingGoalCtx.nodeId, goalPatch, { source: 'mastery-ui' });
      } else {
        M.setSubjectGoal(editingGoalCtx.subId, goalPatch, { source: 'mastery-ui' });
      }
      closeGoalEditorModal();
      renderMastery();
      showToast(goalPatch ? '✓ Đã lưu mục tiêu!' : 'Đã xóa mục tiêu trống.', { type: goalPatch ? 'success' : 'info' });
    });

    document.getElementById('form-mastery-add-topic')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const nameInp = document.getElementById('input-mastery-topic-name');
      const noteInp = document.getElementById('input-mastery-topic-note');
      const name = nameInp.value.trim();
      if (!name) return;
      ensureMasteryState();
      const curSub = state.mastery.find(s => s.id === activeMasterySubId);
      if (!curSub) return;
      const M = window.StudyOSMastery;
      if (M && typeof M.addNode === 'function') {
        M.addNode(curSub.id, null, { name, note: noteInp.value.trim() }, { source: 'mastery-ui' });
      } else {
        curSub.topics.push({
          id: 'tp_' + uid(),
          name,
          level: 0,
          status: 'todo',
          priority: 'none',
          dueDate: '',
          note: noteInp.value.trim(),
          link: '',
          directSeconds: 0,
          subtopics: []
        });
        saveState();
      }
      nameInp.value = '';
      noteInp.value = '';
      renderMastery();
      showToast('Đã thêm mục mới!');
    });

    const topicListEl = document.getElementById('mastery-topic-list');

    topicListEl?.addEventListener('submit', (e) => {
      const addForm = e.target.closest('[data-mn-add-form]');
      if (!addForm) return;
      e.preventDefault();
      ensureMasteryState();
      const curSub = state.mastery.find(s => s.id === activeMasterySubId);
      if (!curSub) return;
      const parentId = addForm.dataset.mnAddForm;
      const nameInp = addForm.querySelector('.mn-add-name');
      const noteInp = addForm.querySelector('.mn-add-note');
      const name = (nameInp?.value || '').trim();
      if (!name) return;
      const M = window.StudyOSMastery;
      if (M && typeof M.addNode === 'function') {
        const parentFound = M.findNode(parentId, curSub.id);
        const childKind = parentFound?.node?.nodeKind === 'exam_set' ? 'exam' : 'topic';
        const res = M.addNode(curSub.id, parentId, {
          name,
          nodeKind: childKind,
          note: (noteInp?.value || '').trim()
        }, { source: 'mastery-ui' });
        if (!res.ok) {
          showToast(res.reason === 'MAX_DEPTH' ? 'Đã đạt giới hạn tối đa 4 cấp!' : 'Không thể thêm mục con.');
          return;
        }
        expandedNodeIds.add(parentId);
        renderMastery();
        showToast(childKind === 'exam' ? 'Đã thêm đề thi mới!' : `Đã thêm ${getDepthLabel(res.depth - 1).toLowerCase()}!`);
      }
    });

    const openGradeModalForExamNode = (subId, nodeId) => {
      const M = window.StudyOSMastery;
      if (!M || typeof M.resolveExamContext !== 'function') return;
      let eCtx = M.resolveExamContext(subId, nodeId);
      if (!eCtx) return;

      if (eCtx.setNode && eCtx.setNode.nodeKind === 'exam_set' && !eCtx.setNode.examCategoryId) {
        M.ensureExamCategoryForNode(subId, eCtx.setNode.id, { skipSave: true });
        eCtx = M.resolveExamContext(subId, nodeId);
      }

      const masteryRef = {
        subjectId: subId,
        nodeId,
        setNodeId: eCtx.setNode?.id || ''
      };

      if (typeof openExamModal === 'function') {
        if (eCtx.linkedExam) {
          openExamModal(eCtx.linkedExam, {
            autoGrade: Boolean(eCtx.linkedExam.pending),
            masteryRef
          });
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
    };

    window.openGradeModalForMasteryExamNode = openGradeModalForExamNode;
    window.openMasteryNodeEditModal = openNodeEditModal;

    const openExamDetailForMasteryNode = (subId, nodeId) => {
      const M = window.StudyOSMastery;
      if (!M || typeof M.resolveExamContext !== 'function') return;
      const eCtx = M.resolveExamContext(subId, nodeId);
      if (!eCtx) return;
      if (typeof window.openExamDetailModal !== 'function') {
        openGradeModalForExamNode(subId, nodeId);
        return;
      }
      const masteryRef = {
        subjectId: eCtx.subject?.id || subId,
        nodeId,
        setNodeId: eCtx.setNode?.id || ''
      };
      if (eCtx.linkedExam) {
        window.openExamDetailModal(eCtx.linkedExam, {
          masteryRef,
          node: eCtx.node,
          examContext: eCtx
        });
      } else {
        window.openExamDetailModal(null, {
          unattemptedNode: eCtx.node,
          subjectId: eCtx.subject?.id || subId,
          masteryRef,
          examContext: eCtx
        });
      }
    };
    window.openExamDetailForMasteryNode = openExamDetailForMasteryNode;

    const deleteMasteryNodeWithConfirm = async (subId, nid) => {
      const M = window.StudyOSMastery;
      if (!M) return false;
      const found = M.findNode(nid, subId);
      if (!found) return false;
      const m = M.getNodeMetrics(found.node, found.depth);
      const isHsgSynced = Boolean(found.node.hsgSyncRef?.setId);
      const hasLinkedExamData = found.node.nodeKind === 'exam'
        ? Boolean(M.getLinkedExam(found.node))
        : (m.examDoneCount + m.examPendingCount > 0);
      const safeExamNote = isHsgSynced
        ? ' Mục này được đồng bộ từ Kho Bộ Đề Riêng HSG. Xóa ở đây chỉ ẩn khỏi StudyOS (không xóa file PDF/dữ liệu bên trang HSG và vẫn giữ lại lịch sử điểm đã chấm).'
        : (hasLinkedExamData
          ? ' Điểm đã lưu bên Bảng luyện đề vẫn được giữ lại an toàn.'
          : '');
      const ok = await askConfirm({
        title: isHsgSynced
          ? `Ẩn ${found.node.nodeKind === 'exam_set' ? 'bộ đề HSG' : 'đề HSG'} khỏi StudyOS?`
          : `Xóa ${found.node.nodeKind === 'exam_set' ? 'bộ đề' : (found.node.nodeKind === 'exam' ? 'đề thi' : getDepthLabel(found.depth - 1).toLowerCase())}?`,
        message: (m.hasChildren
          ? `"${found.node.name || ''}" đang có ${m.leafCount} mục con bên trong.${isHsgSynced ? '' : ' Bạn có chắc muốn xóa toàn bộ nhánh này không?'}`
          : `Bạn có chắc muốn ${isHsgSynced ? 'ẩn' : 'xóa'} "${found.node.name || ''}" không?`) + safeExamNote,
        confirmText: isHsgSynced ? 'Ẩn khỏi StudyOS' : 'Xóa',
        danger: true
      });
      if (!ok) return false;
      const subtreeIds = M.collectSubtreeIds(found.node);
      M.deleteNode(found.subject.id, nid, { source: 'mastery-ui' });
      subtreeIds.forEach(id => {
        expandedNodeIds.delete(id);
        openAddChildIds.delete(id);
        selectedGridExamBySet.delete(id);
      });
      renderMastery();
      return true;
    };
    window.deleteMasteryNodeWithConfirm = deleteMasteryNodeWithConfirm;

    let suppressNextDragClick = false;

    function initMasteryDragDrop(listEl) {
      if (!listEl || listEl.dataset.dragInit === '1') return;
      listEl.dataset.dragInit = '1';

      let drag = null;
      let autoScrollRaf = null;

      const escapeCssId = (id) => (typeof CSS !== 'undefined' && typeof CSS.escape === 'function')
        ? CSS.escape(id)
        : String(id).replace(/"/g, '\\"');

      function clearDropIndicators() {
        listEl.querySelectorAll('.is-drop-before, .is-drop-after, .is-drop-inside, .is-drop-invalid').forEach(el => {
          el.classList.remove('is-drop-before', 'is-drop-after', 'is-drop-inside', 'is-drop-invalid');
        });
        listEl.querySelectorAll('.mastery-drop-inside-badge').forEach(el => el.remove());
      }

      function resetHoverExpand() {
        if (drag && drag.hoverExpandTimer) {
          clearTimeout(drag.hoverExpandTimer);
          drag.hoverExpandTimer = null;
        }
        if (drag) drag.hoverExpandId = null;
      }

      function scheduleHoverExpand(targetNodeId) {
        if (!drag || drag.hoverExpandId === targetNodeId) return;
        resetHoverExpand();
        drag.hoverExpandId = targetNodeId;
        drag.hoverExpandTimer = setTimeout(() => {
          if (!drag || !drag.isDragging || drag.hoverExpandId !== targetNodeId) return;
          drag.hoverExpandTimer = null;
          expandedNodeIds.add(targetNodeId);
          renderMastery();
          const srcEl = listEl.querySelector(`[data-node-id="${escapeCssId(drag.nodeId)}"]`);
          if (srcEl) srcEl.classList.add('is-drag-source');
          evaluateDropTarget(drag.lastClientX, drag.lastClientY);
        }, 650);
      }

      function getKindIcon(node) {
        if (!node) return '📚';
        if (node.nodeKind === 'exam') return '📝';
        if (node.nodeKind === 'exam_set') return '🗂';
        return '📚';
      }

      function createGhostEl(node, subtreeCount) {
        const ghost = document.createElement('div');
        ghost.className = 'mastery-drag-ghost';
        const extraCnt = Math.max(0, subtreeCount - 1);
        ghost.innerHTML = `
          <span class="mastery-drag-ghost-ico">${getKindIcon(node)}</span>
          <span class="mastery-drag-ghost-name">${escapeHtml(node.name || 'Mục')}</span>
          ${extraCnt > 0 ? `<span class="mastery-drag-ghost-count">+${extraCnt} mục</span>` : ''}
        `;
        document.body.appendChild(ghost);
        return ghost;
      }

      function positionGhost(clientX, clientY) {
        if (!drag || !drag.ghostEl) return;
        const g = drag.ghostEl;
        const w = g.offsetWidth || 220;
        const h = g.offsetHeight || 38;
        const x = Math.max(8, Math.min(window.innerWidth - w - 8, clientX + 12));
        const y = Math.max(8, Math.min(window.innerHeight - h - 8, clientY + 12));
        g.style.left = x + 'px';
        g.style.top = y + 'px';
      }

      function findRowElementAtPoint(clientX, clientY) {
        if (typeof document.elementsFromPoint === 'function') {
          const els = document.elementsFromPoint(clientX, clientY);
          for (let i = 0; i < els.length; i++) {
            const el = els[i];
            if (!el || el.closest('.mastery-drag-ghost') || el.closest('.mastery-drop-inside-badge')) continue;
            const row = el.closest('.mastery-topic-row, .mastery-sub-row');
            if (row && listEl.contains(row)) return row;
          }
        }
        const listRect = listEl.getBoundingClientRect();
        if (clientX < listRect.left || clientX > listRect.right || clientY < listRect.top - 12 || clientY > listRect.bottom + 12) {
          return null;
        }
        const rows = listEl.querySelectorAll('.mastery-topic-row, .mastery-sub-row');
        let bestRow = null;
        let bestDist = 13;
        for (let i = 0; i < rows.length; i++) {
          const r = rows[i];
          const wrap = r.closest('[data-node-id]');
          const nid = wrap?.dataset?.nodeId;
          if (!nid || drag.subtreeIds.has(nid)) continue;
          const rect = r.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) continue;
          if (clientX < rect.left - 8 || clientX > rect.right + 8) continue;
          const dist = clientY < rect.top ? (rect.top - clientY) : (clientY > rect.bottom ? (clientY - rect.bottom) : 0);
          if (dist < bestDist) {
            bestDist = dist;
            bestRow = r;
          }
        }
        return bestRow;
      }

      function evaluateDropTarget(clientX, clientY) {
        clearDropIndicators();
        if (!drag || !drag.isDragging) return;
        const M = window.StudyOSMastery;
        if (!M) return;
        const maxDepth = getMaxDepth();

        const rowEl = findRowElementAtPoint(clientX, clientY);
        if (!rowEl) {
          drag.dropPlan = null;
          resetHoverExpand();
          return;
        }

        const nodeWrap = rowEl.closest('[data-node-id]');
        const targetNodeId = nodeWrap?.dataset?.nodeId;
        if (!targetNodeId || drag.subtreeIds.has(targetNodeId)) {
          drag.dropPlan = null;
          resetHoverExpand();
          return;
        }

        const targetFound = M.findNode(targetNodeId, drag.subId);
        if (!targetFound || !targetFound.node) {
          drag.dropPlan = null;
          resetHoverExpand();
          return;
        }

        const rect = rowEl.getBoundingClientRect();
        const ratio = (clientY - rect.top) / Math.max(1, rect.height);
        let mode = ratio < 0.28 ? 'before' : (ratio > 0.72 ? 'after' : 'inside');
        if (mode === 'inside' && targetFound.node.nodeKind === 'exam') {
          mode = ratio < 0.5 ? 'before' : 'after';
        }

        let parentId = null;
        let index = 0;
        let targetDepth = 1;
        if (mode === 'before') {
          parentId = targetFound.parent ? targetFound.parent.id : null;
          index = targetFound.index;
          targetDepth = targetFound.depth;
        } else if (mode === 'after') {
          parentId = targetFound.parent ? targetFound.parent.id : null;
          index = targetFound.index + 1;
          targetDepth = targetFound.depth;
        } else {
          parentId = targetFound.node.id;
          index = Array.isArray(targetFound.node.subtopics) ? targetFound.node.subtopics.length : 0;
          targetDepth = targetFound.depth + 1;
        }

        const validDepth = (targetDepth + drag.subtreeHeight - 1) <= maxDepth;
        if (!validDepth) {
          rowEl.classList.add('is-drop-invalid');
          const badge = document.createElement('span');
          badge.className = 'mastery-drop-inside-badge is-invalid';
          badge.textContent = '⚠ Vượt quá 4 cấp';
          rowEl.appendChild(badge);
          drag.dropPlan = {
            valid: false,
            invalidReason: 'DEPTH_EXCEEDED',
            targetName: targetFound.node.name || ''
          };
          resetHoverExpand();
          return;
        }

        if (mode === 'before') {
          rowEl.classList.add('is-drop-before');
          resetHoverExpand();
        } else if (mode === 'after') {
          rowEl.classList.add('is-drop-after');
          resetHoverExpand();
        } else {
          rowEl.classList.add('is-drop-inside');
          const badge = document.createElement('span');
          badge.className = 'mastery-drop-inside-badge';
          const shortName = String(targetFound.node.name || '').trim();
          const displayShort = shortName.length > 26 ? shortName.slice(0, 25) + '…' : shortName;
          badge.textContent = `↳ Thả vào trong "${displayShort}"`;
          rowEl.appendChild(badge);

          const canExpand =
            targetFound.depth < maxDepth &&
            Array.isArray(targetFound.node.subtopics) &&
            targetFound.node.subtopics.length > 0 &&
            !expandedNodeIds.has(targetFound.node.id);
          if (canExpand) {
            scheduleHoverExpand(targetFound.node.id);
          } else {
            resetHoverExpand();
          }
        }

        const parentName = parentId ? (M.findNode(parentId, drag.subId)?.node?.name || '') : '';
        drag.dropPlan = {
          valid: true,
          mode,
          parentId,
          index,
          targetNodeId: targetFound.node.id,
          targetName: targetFound.node.name || '',
          parentName
        };
      }

      function getActiveScrollTarget() {
        const scrollWrap = listEl.closest('.mastery-scroll-wrap');
        if (scrollWrap && scrollWrap.scrollHeight > scrollWrap.clientHeight + 2) {
          return { type: 'el', el: scrollWrap, rect: scrollWrap.getBoundingClientRect() };
        }
        const viewEl = document.getElementById('view-mastery');
        if (viewEl && viewEl.scrollHeight > viewEl.clientHeight + 2) {
          return { type: 'el', el: viewEl, rect: viewEl.getBoundingClientRect() };
        }
        if (document.documentElement.scrollHeight > window.innerHeight + 2) {
          return { type: 'win', rect: { top: 0, bottom: window.innerHeight } };
        }
        return null;
      }

      function startAutoScroll() {
        if (autoScrollRaf) return;
        const step = () => {
          if (!drag || !drag.isDragging) {
            autoScrollRaf = null;
            return;
          }
          const sc = getActiveScrollTarget();
          if (sc) {
            const edge = 56;
            let delta = 0;
            if (drag.lastClientY < sc.rect.top + edge) {
              const r = Math.min(1, (sc.rect.top + edge - drag.lastClientY) / edge);
              delta = -Math.ceil(4 + r * 10);
            } else if (drag.lastClientY > sc.rect.bottom - edge) {
              const r = Math.min(1, (drag.lastClientY - (sc.rect.bottom - edge)) / edge);
              delta = Math.ceil(4 + r * 10);
            }
            if (delta !== 0) {
              if (sc.type === 'el') {
                const prev = sc.el.scrollTop;
                sc.el.scrollTop += delta;
                if (sc.el.scrollTop !== prev) evaluateDropTarget(drag.lastClientX, drag.lastClientY);
              } else {
                const prev = window.scrollY;
                window.scrollBy(0, delta);
                if (window.scrollY !== prev) evaluateDropTarget(drag.lastClientX, drag.lastClientY);
              }
            }
          }
          autoScrollRaf = requestAnimationFrame(step);
        };
        autoScrollRaf = requestAnimationFrame(step);
      }

      function cleanupDrag() {
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerCancel);
        if (autoScrollRaf) {
          cancelAnimationFrame(autoScrollRaf);
          autoScrollRaf = null;
        }
        resetHoverExpand();
        clearDropIndicators();
        document.body.classList.remove('mastery-is-dragging');
        listEl.querySelectorAll('.is-drag-source').forEach(el => el.classList.remove('is-drag-source'));
        if (drag && drag.ghostEl) {
          drag.ghostEl.remove();
          drag.ghostEl = null;
        }
        if (drag) {
          try {
            if (listEl.hasPointerCapture && listEl.hasPointerCapture(drag.pointerId)) {
              listEl.releasePointerCapture(drag.pointerId);
            }
          } catch {}
        }
        drag = null;
      }

      function onPointerMove(e) {
        if (!drag || e.pointerId !== drag.pointerId) return;
        drag.lastClientX = e.clientX;
        drag.lastClientY = e.clientY;

        if (!drag.isDragging) {
          const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
          if (dist < 6) return;
          drag.isDragging = true;
          try {
            if (listEl.setPointerCapture) listEl.setPointerCapture(drag.pointerId);
          } catch {}
          document.body.classList.add('mastery-is-dragging');
          const srcEl = listEl.querySelector(`[data-node-id="${escapeCssId(drag.nodeId)}"]`);
          if (srcEl) srcEl.classList.add('is-drag-source');
          drag.ghostEl = createGhostEl(drag.node, drag.subtreeIds.size);
          startAutoScroll();
        }

        if (e.cancelable) e.preventDefault();
        positionGhost(e.clientX, e.clientY);
        evaluateDropTarget(e.clientX, e.clientY);
      }

      function finishDrag(e, canceled) {
        if (!drag || e.pointerId !== drag.pointerId) return;
        const wasDragging = drag.isDragging;
        const plan = drag.dropPlan;
        const subId = drag.subId;
        const nodeId = drag.nodeId;
        const nodeName = drag.nodeName;
        cleanupDrag();

        if (!wasDragging) return;
        suppressNextDragClick = true;
        setTimeout(() => { suppressNextDragClick = false; }, 0);
        if (canceled) return;

        const M = window.StudyOSMastery;
        if (!M || typeof M.moveNodeToPosition !== 'function') return;

        if (plan && plan.valid) {
          const res = M.moveNodeToPosition(subId, nodeId, plan.parentId, plan.index, { source: 'mastery-drag' });
          if (res.ok && !res.unchanged) {
            if (plan.parentId) expandedNodeIds.add(plan.parentId);
            renderMastery();
            if (res.action === 'reparent') {
              showToast(plan.parentId
                ? `Đã chuyển "${nodeName}" vào "${plan.parentName}"`
                : `Đã đưa "${nodeName}" lên cấp cao nhất`);
            }
          } else if (!res.ok) {
            if (res.reason === 'DEPTH_EXCEEDED') showToast('Không thể thả vào đây vì sẽ vượt quá 4 cấp!');
            else if (res.reason === 'CONTAINS_SELF') showToast('Không thể thả vào chính nó hoặc mục con của nó!');
            else if (res.reason === 'INVALID_TARGET_KIND') showToast('Không thể thả vào bên trong một đề thi!');
          }
        } else if (plan && !plan.valid && plan.invalidReason === 'DEPTH_EXCEEDED') {
          showToast('Không thể thả vào đây vì sẽ vượt quá 4 cấp!');
        }
      }

      function onPointerUp(e) {
        finishDrag(e, false);
      }

      function onPointerCancel(e) {
        finishDrag(e, true);
      }

      listEl.addEventListener('pointerdown', (e) => {
        suppressNextDragClick = false;
        const handle = e.target.closest('[data-mn-drag-handle]');
        if (!handle) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;

        const nid = handle.dataset.mnDragHandle;
        const curSub = state.mastery?.find(s => s.id === activeMasterySubId);
        const M = window.StudyOSMastery;
        if (!nid || !curSub || !M) return;

        const found = M.findNode(nid, curSub.id);
        if (!found || !found.node) return;

        if (e.pointerType === 'mouse') e.preventDefault();

        drag = {
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          lastClientX: e.clientX,
          lastClientY: e.clientY,
          isDragging: false,
          subId: found.subject.id,
          nodeId: found.node.id,
          nodeName: found.node.name || 'Mục',
          node: found.node,
          subtreeIds: M.collectSubtreeIds(found.node),
          subtreeHeight: M.getSubtreeHeight(found.node),
          ghostEl: null,
          dropPlan: null,
          hoverExpandId: null,
          hoverExpandTimer: null
        };

        window.addEventListener('pointermove', onPointerMove, { passive: false });
        window.addEventListener('pointerup', onPointerUp);
        window.addEventListener('pointercancel', onPointerCancel);
      });

      listEl.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
        const handle = e.target.closest('[data-mn-drag-handle]');
        if (!handle) return;
        const nid = handle.dataset.mnDragHandle;
        const curSub = state.mastery?.find(s => s.id === activeMasterySubId);
        const M = window.StudyOSMastery;
        if (!nid || !curSub || !M) return;

        e.preventDefault();
        const dir = e.key === 'ArrowUp' ? -1 : 1;
        const res = M.moveNodeOrder(curSub.id, nid, dir, { source: 'mastery-ui' });
        if (res.ok) {
          renderMastery();
          listEl.querySelector(`[data-mn-drag-handle="${escapeCssId(nid)}"]`)?.focus();
        }
      });
    }

    initMasteryDragDrop(topicListEl);

    topicListEl?.addEventListener('click', async (e) => {
      if (suppressNextDragClick) {
        suppressNextDragClick = false;
        return;
      }
      if (e.target.closest('[data-mn-drag-handle]')) return;

      const errBadge = e.target.closest('.mastery-err-badge');
      if (errBadge && errBadge.dataset.errTip) {
        e.stopPropagation();
        showToast(errBadge.dataset.errTip.replace(/\n/g, ' '));
        return;
      }
      if (e.target.closest('[data-stop-prop="1"]')) return;

      const curSub = state.mastery.find(s => s.id === activeMasterySubId);
      if (!curSub) return;
      const M = window.StudyOSMastery;

      const bulkChk = e.target.closest('[data-mn-bulk-check]');
      if (bulkChk) {
        e.stopPropagation();
        const nid = bulkChk.dataset.mnBulkCheck;
        if (nid) {
          if (selectedBulkIds.has(nid)) selectedBulkIds.delete(nid);
          else selectedBulkIds.add(nid);
          patchBulkSelectionInDom([nid]);
        }
        return;
      }

      const bulkGrpBtn = e.target.closest('[data-mn-bulk-group]');
      if (bulkGrpBtn && M) {
        e.stopPropagation();
        const gid = bulkGrpBtn.dataset.mnBulkGroup;
        const found = M.findNode(gid, curSub.id);
        if (found && found.node) {
          const leafIds = collectGroupLeafIds(found.node);
          if (leafIds.length > 0) {
            const allSel = leafIds.every(id => selectedBulkIds.has(id));
            if (allSel) {
              leafIds.forEach(id => selectedBulkIds.delete(id));
            } else {
              leafIds.forEach(id => selectedBulkIds.add(id));
            }
            patchBulkSelectionInDom(leafIds);
          }
        }
        return;
      }

      // Chuyển đổi 1 chạm thành Bộ đề
      const convertBtn = e.target.closest('[data-mn-convert-set]');
      if (convertBtn && M && typeof M.convertSubtreeToExamSet === 'function') {
        e.stopPropagation();
        const nid = convertBtn.dataset.mnConvertSet;
        const res = M.convertSubtreeToExamSet(curSub.id, nid, { source: 'mastery-ui' });
        if (res.ok) {
          expandedNodeIds.add(nid);
          renderMastery();
          showToast(`✓ Đã chuyển "${res.targetSetName}" thành Bộ đề (${res.examCandidates} đề) và tạo Loại đề riêng!`);
        }
        return;
      }

      // Chuyển chế độ Danh sách <-> Lưới nhanh
      const viewBtn = e.target.closest('[data-mn-set-view]');
      if (viewBtn && M) {
        e.stopPropagation();
        const [setId, mode] = viewBtn.dataset.mnSetView.split('|');
        M.updateNode(curSub.id, setId, { viewMode: mode }, { source: 'mastery-ui' });
        renderMastery();
        return;
      }

      // Thêm 1 đề thi nhanh trực tiếp vào Bộ đề
      const quickAddExamBtn = e.target.closest('[data-mn-quick-add-exam]');
      if (quickAddExamBtn) {
        e.stopPropagation();
        openQuickAddExamForSet(curSub.id, quickAddExamBtn.dataset.mnQuickAddExam);
        return;
      }

      // Sinh thêm đề vào Bộ đề
      const addBatchBtn = e.target.closest('[data-mn-add-batch]');
      if (addBatchBtn) {
        e.stopPropagation();
        openBatchExamsModal({ subId: curSub.id, parentId: addBatchBtn.dataset.mnAddBatch });
        return;
      }

      // Mở Biểu đồ phong độ riêng của Bộ đề
      const analyticsBtn = e.target.closest('[data-mn-open-analytics]');
      if (analyticsBtn && M) {
        e.stopPropagation();
        const nid = analyticsBtn.dataset.mnOpenAnalytics;
        const found = M.findNode(nid, curSub.id);
        if (!found) return;
        const eCtx = M.resolveExamContext(curSub.id, nid);
        let catId = found.node.examCategoryId || eCtx?.categoryId || '';
        if (!catId && found.node.nodeKind === 'exam_set') {
          const created = M.ensureExamCategoryForNode(curSub.id, nid);
          catId = created?.id || '';
        }
        const examSub = eCtx?.examSubject || curSub.id;
        if (typeof window.openAnalyticsForCategory === 'function') {
          window.openAnalyticsForCategory(examSub, catId);
        } else if (typeof window.switchTab === 'function') {
          window.switchTab('analytics');
        }
        return;
      }

      // Chọn ô số trong Lưới nhanh (cập nhật tại chỗ, không giật cuộn)
      const gridPickBtn = e.target.closest('[data-mn-grid-pick]');
      if (gridPickBtn && M) {
        e.stopPropagation();
        const [setId, examId] = gridPickBtn.dataset.mnGridPick.split('|');
        selectedGridExamBySet.set(setId, examId);
        const setFound = M.findNode(setId, curSub.id);
        const examFound = M.findNode(examId, curSub.id);
        const esc = (id) => (typeof CSS !== 'undefined' && typeof CSS.escape === 'function')
          ? CSS.escape(id)
          : String(id).replace(/"/g, '\\"');
        const setWrap = topicListEl.querySelector(`[data-node-id="${esc(setId)}"]`);
        if (setWrap && setFound && examFound) {
          setWrap.querySelectorAll(`[data-mn-grid-pick^="${esc(setId)}|"]`).forEach(cell => {
            cell.classList.toggle('is-selected', cell === gridPickBtn);
          });
          const slotEl = setWrap.querySelector(`[data-grid-selected-slot="${esc(setId)}"]`);
          if (slotEl) {
            slotEl.innerHTML = renderGridSelectedCardHtml(curSub, setFound.node, examFound.node);
          }
        } else {
          renderMastery();
        }
        return;
      }

      // Nhập / Sửa điểm đề thi
      const gradeBtn = e.target.closest('[data-mn-exam-grade]');
      if (gradeBtn) {
        e.stopPropagation();
        openGradeModalForExamNode(curSub.id, gradeBtn.dataset.mnExamGrade);
        return;
      }

      // Xếp lịch 1 đề lên Lịch tuần
      const schedBtn = e.target.closest('[data-mn-exam-schedule]');
      if (schedBtn) {
        e.stopPropagation();
        if (typeof window.scheduleMasteryExamOnCalendar === 'function') {
          window.scheduleMasteryExamOnCalendar(curSub.id, schedBtn.dataset.mnExamSchedule);
        }
        return;
      }

      // Rải lịch bộ đề tự động
      const schedSetBtn = e.target.closest('[data-mn-schedule-set]');
      if (schedSetBtn) {
        e.stopPropagation();
        openScheduleExamSetModal(curSub.id, schedSetBtn.dataset.mnScheduleSet);
        return;
      }

      // Bấm giờ Thi thật 1 chạm
      const timerBtn = e.target.closest('[data-mn-exam-timer]');
      if (timerBtn) {
        e.stopPropagation();
        const nid = timerBtn.dataset.mnExamTimer;
        if (typeof window.startExamTimerForMasteryNode === 'function') {
          window.startExamTimerForMasteryNode(curSub.id, nid);
        } else {
          showToast('Trình bấm giờ Thi thật chưa sẵn sàng, hãy thử lại.');
        }
        return;
      }

      // Focus 1 chạm
      const focusBtn = e.target.closest('[data-mn-focus]');
      if (focusBtn) {
        e.stopPropagation();
        const nodeId = focusBtn.dataset.mnFocus;
        if (typeof window.startFocusForMasteryNode === 'function') {
          window.startFocusForMasteryNode(curSub.id, nodeId);
        } else {
          window.switchTab('pomodoro');
        }
        return;
      }

      // Đổi trạng thái Pomodoro (status dot)
      const statusBtn = e.target.closest('[data-mn-status]');
      if (statusBtn && M) {
        e.stopPropagation();
        const nodeId = statusBtn.dataset.mnStatus;
        const found = M.findNode(nodeId, curSub.id);
        if (found) {
          const metrics = M.getNodeMetrics(found.node, found.depth);
          const nextSt = getNextQuickStatus(metrics.derivedStatus);
          M.setNodeStatus(curSub.id, nodeId, nextSt, { source: 'mastery-ui' });
          renderMastery();
        }
        return;
      }

      // Đổi mức độ làm chủ trên mục lá (kèm Toast Undo 5s & Confetti khi lên Vững)
      const cycBtn = e.target.closest('[data-mn-cycle]');
      if (cycBtn && M) {
        e.stopPropagation();
        const nodeId = cycBtn.dataset.mnCycle;
        const found = M.findNode(nodeId, curSub.id);
        if (found) {
          const subIdSnap = curSub.id;
          const nodeNameSnap = found.node.name || 'Mục chuyên đề';
          const prevLevel = Number(found.node.level || 0);
          const prevStatus = found.node.status || 'todo';
          const nextLvl = (prevLevel + 1) % 4;
          M.setNodeLevel(subIdSnap, nodeId, nextLvl, { source: 'mastery-ui' });
          justPickedLevelNodeId = nodeId;
          renderMastery();
          const newPillEl = topicListEl.querySelector(`[data-mn-cycle="${nodeId}"]`);
          if (nextLvl === 3 && prevLevel < 3) {
            window.StudyOSMotion?.celebrate?.({ originEl: newPillEl || cycBtn, title: 'Vững!' });
          }
          const nextLbl = (MASTERY_LEVELS[nextLvl] && MASTERY_LEVELS[nextLvl].label) || String(nextLvl);
          showToast(`"${nodeNameSnap}" → ${nextLbl}`, {
            type: nextLvl === 3 ? 'success' : 'info',
            durationMs: 5000,
            undoLabel: 'Hoàn tác',
            onUndo: () => {
              const r = M.setNodeLevel(subIdSnap, nodeId, prevLevel, { source: 'mastery-undo', skipSave: Boolean(prevStatus) });
              if (r && r.ok && prevStatus) {
                M.updateNode(subIdSnap, nodeId, { status: prevStatus }, { source: 'mastery-undo' });
              }
              if (isViewMasteryActive()) renderMastery();
            }
          });
        }
        return;
      }

      // Pill mức độ tự tính (nhánh cha)
      const derivedPill = e.target.closest('[data-mn-derived-pill]');
      if (derivedPill) {
        e.stopPropagation();
        const nid = derivedPill.dataset.mnDerivedPill;
        if (expandedNodeIds.has(nid)) expandedNodeIds.delete(nid);
        else {
          expandedNodeIds.add(nid);
          justExpandedNodeIds.add(nid);
        }
        renderMastery();
        showToast('Mức độ đang tự tính từ các mục con bên trong.');
        return;
      }

      // Đặt / sửa mục tiêu Bộ đề
      const editGoalBtn = e.target.closest('[data-mn-edit-goal]');
      if (editGoalBtn) {
        e.stopPropagation();
        openGoalEditorModal({ scope: 'exam_set', subId: curSub.id, nodeId: editGoalBtn.dataset.mnEditGoal });
        return;
      }

      // Chỉnh sửa mục (mọi cấp 1..4)
      const editBtn = e.target.closest('[data-mn-edit]');
      if (editBtn) {
        e.stopPropagation();
        openNodeEditModal(curSub.id, editBtn.dataset.mnEdit);
        return;
      }

      // Xóa mục (mọi cấp 1..4)
      const delBtn = e.target.closest('[data-mn-del]');
      if (delBtn && M) {
        e.stopPropagation();
        await deleteMasteryNodeWithConfirm(curSub.id, delBtn.dataset.mnDel);
        return;
      }

      // Mở Popup Chi tiết Đề thi & Lỗi sai
      const detailBtn = e.target.closest('[data-mn-exam-detail]');
      if (detailBtn) {
        e.stopPropagation();
        openExamDetailForMasteryNode(curSub.id, detailBtn.dataset.mnExamDetail);
        return;
      }

      // Mở/đóng form thêm mục con gọn trong nhánh
      const toggleAddBtn = e.target.closest('[data-mn-toggle-add]');
      if (toggleAddBtn) {
        e.stopPropagation();
        const nid = toggleAddBtn.dataset.mnToggleAdd;
        if (openAddChildIds.has(nid)) {
          openAddChildIds.delete(nid);
        } else {
          if (!expandedNodeIds.has(nid)) justExpandedNodeIds.add(nid);
          expandedNodeIds.add(nid);
          openAddChildIds.add(nid);
        }
        renderMastery();
        if (openAddChildIds.has(nid)) {
          setTimeout(() => {
            topicListEl.querySelector(`[data-mn-add-form="${nid}"] .mn-add-name`)?.focus();
          }, 20);
        }
        return;
      }

      // Mở modal 📥 Nhập mục lục (2 Tab) trực tiếp vào nhánh hiện tại
      const openImportBtn = e.target.closest('[data-mn-open-import]');
      if (openImportBtn) {
        e.stopPropagation();
        const tid = openImportBtn.dataset.mnOpenImport;
        const openFn = window.StudyOSAuto?.openImportOutlineModal || window.StudyOSAuto?.openAiSyllabusModal;
        if (typeof openFn === 'function') {
          openFn({
            subjectId: curSub.id,
            targetParentId: tid,
            targetTopicId: tid,
            initialTab: 'paste',
            onImported: (info) => {
              if (info?.subjectId) activeMasterySubId = info.subjectId;
              ensureMasteryState();
              expandTouchedBranchIds(info?.touchedIds || info?.touchedTopicIds, info?.subjectId || curSub.id, tid);
              renderMastery();
            }
          });
        } else {
          showToast('Trình nhập mục lục chưa sẵn sàng, hãy tải lại trang.');
        }
        return;
      }

      // Thu/mở nhánh
      const toggleBtn = e.target.closest('[data-mn-toggle]');
      if (toggleBtn) {
        const nid = toggleBtn.dataset.mnToggle;
        if (expandedNodeIds.has(nid)) expandedNodeIds.delete(nid);
        else {
          expandedNodeIds.add(nid);
          justExpandedNodeIds.add(nid);
        }
        renderMastery();
      }
    });

    // Modal Sửa Mục Tổng Quát (#modal-mastery-node-edit)
    const closeNodeEditModal = () => document.getElementById('modal-mastery-node-edit')?.classList.add('hidden');
    document.getElementById('btn-close-mn-edit')?.addEventListener('click', closeNodeEditModal);
    document.getElementById('btn-cancel-mn-edit')?.addEventListener('click', closeNodeEditModal);
    document.getElementById('modal-mastery-node-edit')?.addEventListener('click', (e) => {
      if (e.target.id === 'modal-mastery-node-edit') closeNodeEditModal();
    });

    document.getElementById('edit-mn-kind')?.addEventListener('change', updateNodeEditKindUI);

    document.getElementById('btn-mn-open-exam-modal')?.addEventListener('click', () => {
      if (!editingNodeRef) return;
      const { subId, nodeId } = editingNodeRef;
      closeNodeEditModal();
      openGradeModalForExamNode(subId, nodeId);
    });

    document.getElementById('btn-mn-apply-cat-to-exams')?.addEventListener('click', () => {
      if (!editingNodeRef || !window.StudyOSMastery) return;
      const M = window.StudyOSMastery;
      const found = M.findNode(editingNodeRef.nodeId, editingNodeRef.subId);
      if (!found) return;
      let catId = document.getElementById('edit-mn-exam-cat')?.value || '';
      if (!catId || catId === '__auto__') {
        const created = M.ensureExamCategoryForNode(found.subject.id, found.node.id, { skipSave: true });
        catId = created?.id || '';
        populateNodeEditCategorySelect(catId);
      } else {
        M.updateNode(found.subject.id, found.node.id, { nodeKind: 'exam_set', examCategoryId: catId }, { source: 'mastery-ui', skipSave: true });
      }
      if (!catId) return;

      const subtreeIds = M.collectSubtreeIds(found.node);
      const linkedExamIds = new Set();
      M.walkNode(found.node, found.depth, found.parent, (n) => {
        if (n.examId) linkedExamIds.add(n.examId);
      }, []);

      let updatedCount = 0;
      (state.exams || []).forEach(ex => {
        if (!ex) return;
        const matchById = linkedExamIds.has(ex.id);
        const matchByRef = ex.masteryRef && (subtreeIds.has(ex.masteryRef.nodeId) || ex.masteryRef.setNodeId === found.node.id);
        if (matchById || matchByRef) {
          ex.categoryId = catId;
          updatedCount++;
        }
      });

      saveState();
      if (typeof renderExamsTable === 'function') renderExamsTable();
      if (typeof renderMistakes === 'function') renderMistakes();
      if (typeof renderAnalytics === 'function') renderAnalytics();
      renderMastery();
      const catName = getExamCategoryObjSafe(catId)?.name || 'Loại đề đã chọn';
      showToast(`Đã áp dụng "${catName}" cho ${updatedCount} đề đã làm bên trong.`);
    });

    document.getElementById('edit-mn-subject')?.addEventListener('change', (e) => {
      if (!editingNodeRef) return;
      const newSubId = e.target.value;
      const M = window.StudyOSMastery;
      const found = M ? M.findNode(editingNodeRef.nodeId, editingNodeRef.subId) : null;
      const keepParent = found && found.subject.id === newSubId && found.parent ? found.parent.id : '';
      populateNodeParentOptions(newSubId, editingNodeRef.nodeId, keepParent);
    });

    document.getElementById('edit-mn-res-picker')?.addEventListener('change', (e) => {
      const url = e.target.value;
      if (!url) return;
      const linkInp = document.getElementById('edit-mn-link');
      if (linkInp) linkInp.value = url;
      e.target.value = '';
    });

    document.getElementById('btn-mn-apply-bulk-level')?.addEventListener('click', () => {
      if (!editingNodeRef || !window.StudyOSMastery) return;
      const M = window.StudyOSMastery;
      const newLvl = Number(document.getElementById('edit-mn-bulk-level')?.value) || 0;
      const res = M.setSubtreeLevel(editingNodeRef.subId, editingNodeRef.nodeId, newLvl, { source: 'mastery-ui' });
      if (!res.ok) return;
      const found = M.findNode(editingNodeRef.nodeId, editingNodeRef.subId);
      if (found) refreshNodeEditBranchSummary(found.node, found.depth);
      renderMastery();
      const dLvl = MASTERY_LEVELS[newLvl] || MASTERY_LEVELS[0];
      showToast(`Đã đặt toàn bộ mục con sang "${dLvl.label}".`);
    });

    document.getElementById('btn-mn-apply-bulk-status')?.addEventListener('click', () => {
      if (!editingNodeRef || !window.StudyOSMastery) return;
      const M = window.StudyOSMastery;
      const newSt = document.getElementById('edit-mn-bulk-status')?.value || 'todo';
      const res = M.setNodeStatus(editingNodeRef.subId, editingNodeRef.nodeId, newSt, { source: 'mastery-ui' });
      if (!res.ok) return;
      const found = M.findNode(editingNodeRef.nodeId, editingNodeRef.subId);
      if (found) refreshNodeEditBranchSummary(found.node, found.depth);
      renderMastery();
      const stLbl = (typeof STATUS_LABELS !== 'undefined' && STATUS_LABELS[newSt]) || newSt;
      showToast(`Đã đặt trạng thái toàn bộ mục con sang "${stLbl}".`);
    });

    document.getElementById('edit-mn-scoring-preset')?.addEventListener('change', (e) => {
      const val = e.target.value;
      const presetsObj = window.StudyOSHsgSetsSync?.SCORING_PRESETS;
      const preset = presetsObj?.[val];
      const maxInp = document.getElementById('edit-mn-scoring-maxes');
      if (preset && maxInp) {
        maxInp.value = preset.questions.map(q => q.max).join(', ');
        updateEditScoringHint();
      }
    });

    document.getElementById('edit-mn-scoring-maxes')?.addEventListener('input', () => {
      const presetSel = document.getElementById('edit-mn-scoring-preset');
      if (presetSel) presetSel.value = 'custom';
      updateEditScoringHint();
    });

    document.getElementById('form-mastery-node-edit')?.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!editingNodeRef || !window.StudyOSMastery) {
        closeNodeEditModal();
        return;
      }
      const M = window.StudyOSMastery;
      const found = M.findNode(editingNodeRef.nodeId, editingNodeRef.subId);
      if (!found) {
        closeNodeEditModal();
        return;
      }

      const name = (document.getElementById('edit-mn-name')?.value || '').trim();
      if (!name) return;
      const rawLink = (document.getElementById('edit-mn-link')?.value || '').trim();
      const newKind = document.getElementById('edit-mn-kind')?.value || 'topic';
      const patch = {
        name,
        nodeKind: newKind,
        priority: document.getElementById('edit-mn-priority')?.value || 'none',
        dueDate: document.getElementById('edit-mn-due')?.value || '',
        note: (document.getElementById('edit-mn-note')?.value || '').trim(),
        link: rawLink ? normalizeUrl(rawLink) : ''
      };

      let autoCreateCatForSet = false;
      if (newKind === 'exam_set') {
        const catChoice = document.getElementById('edit-mn-exam-cat')?.value || '';
        const setDur = Math.max(0, parseInt(document.getElementById('edit-mn-set-dur')?.value, 10) || 0);
        patch.examDuration = setDur;
        if (catChoice === '__auto__' || (!catChoice && editingNodeRef.origKind !== 'exam_set')) {
          autoCreateCatForSet = true;
        } else {
          patch.examCategoryId = catChoice;
        }
        const presetKey = document.getElementById('edit-mn-scoring-preset')?.value || 'custom';
        const maxesStr = document.getElementById('edit-mn-scoring-maxes')?.value || '';
        const syncApi = window.StudyOSHsgSetsSync;
        if (presetKey !== 'custom' && syncApi?.SCORING_PRESETS?.[presetKey]) {
          const tpl = syncApi.normalizeScoringTemplate(syncApi.SCORING_PRESETS[presetKey]);
          patch.scoringTemplate = tpl;
          patch.examMaxScore = tpl.maxScore;
        } else {
          const parsedTpl = parseScoringMaxesInput(maxesStr, found.node.scoringTemplate);
          if (parsedTpl) {
            patch.scoringTemplate = parsedTpl;
            patch.examMaxScore = parsedTpl.maxScore;
          }
        }
        const gScoreStr = (document.getElementById('edit-mn-goal-score')?.value || '').trim();
        const gDeadlineStr = (document.getElementById('edit-mn-goal-deadline')?.value || '').trim();
        const gPrevNote = found.node.goal?.targetNote || '';
        const gMaxScale = patch.examMaxScore || Number(found.node.scoringTemplate?.maxScore) || Number(found.node.examMaxScore) || 20;
        if (gScoreStr !== '') {
          const gScoreNum = Number(gScoreStr);
          if (!Number.isFinite(gScoreNum) || gScoreNum <= 0 || gScoreNum > gMaxScale) {
            showToast(`Điểm mục tiêu Bộ đề phải trong khoảng (0, ${formatGoalNumber(gMaxScale)}đ].`, { type: 'warn' });
            return;
          }
          patch.goal = { targetScore: gScoreNum, targetDeadline: gDeadlineStr, targetNote: gPrevNote };
        } else if (gDeadlineStr || gPrevNote) {
          patch.goal = { targetScore: null, targetDeadline: gDeadlineStr, targetNote: gPrevNote };
        } else {
          patch.goal = null;
        }
      } else if (newKind === 'exam') {
        const exDur = Math.max(0, parseInt(document.getElementById('edit-mn-exam-dur')?.value, 10) || 0);
        patch.examDuration = exDur;
      }

      const hasChildren = Array.isArray(found.node.subtopics) && found.node.subtopics.length > 0;
      if (!hasChildren) {
        const newLevel = Number(document.getElementById('edit-mn-level')?.value) || 0;
        const newStatus = document.getElementById('edit-mn-status')?.value || 'todo';
        if (newLevel !== editingNodeRef.origLevel) {
          patch.level = newLevel;
        }
        if (newStatus !== editingNodeRef.origStatus) {
          patch.status = newStatus;
        }
      }

      M.updateNode(found.subject.id, found.node.id, patch, { source: 'mastery-ui', skipSave: autoCreateCatForSet });
      if (!hasChildren && patch.level === 3 && editingNodeRef.origLevel < 3) {
        window.StudyOSMotion?.celebrate?.({ title: 'Vững!' });
      }
      if (autoCreateCatForSet) {
        M.ensureExamCategoryForNode(found.subject.id, found.node.id);
      }
      window.StudyOSHsgSetsSync?.recordStudyOSNodeChange?.(found.node);

      const targetSubId = document.getElementById('edit-mn-subject')?.value || found.subject.id;
      const targetParentId = document.getElementById('edit-mn-parent')?.value || '';
      const curParentId = found.parent ? found.parent.id : '';
      let movedMsg = '';

      if (targetSubId !== found.subject.id || targetParentId !== curParentId) {
        const repRes = M.reparentNode(found.subject.id, found.node.id, targetSubId, targetParentId || null, { source: 'mastery-ui' });
        if (!repRes.ok) {
          const reasonMsg = repRes.reason === 'DEPTH_EXCEEDED'
            ? 'Không thể di chuyển vì sẽ vượt quá 4 cấp!'
            : (repRes.reason === 'CONTAINS_SELF' ? 'Không thể chuyển vào chính nó hoặc mục con của nó!' : 'Không thể di chuyển mục này.');
          showToast(reasonMsg);
          renderMastery();
          return;
        }
        activeMasterySubId = targetSubId;
        if (targetParentId) {
          const newPath = M.getNodePath(found.node.id, targetSubId);
          if (newPath && Array.isArray(newPath.ancestors)) {
            newPath.ancestors.forEach(a => expandedNodeIds.add(a.id));
          }
        }
        movedMsg = ' và di chuyển nhánh';
      }

      renderMastery();
      showToast(`Đã cập nhật mục${movedMsg}.`);
      closeNodeEditModal();
    });

    // Quick-pick chuyên đề & dạng toán nhỏ trong Modal Đề thi
    const origOpenExamModal = window.openExamModal;
    if (typeof origOpenExamModal === 'function') {
      window.openExamModal = function (exam, preset) {
        const res = origOpenExamModal.apply(this, arguments);
        renderExamTopicSuggestions();
        return res;
      };
    }

    document.getElementById('exam-subject')?.addEventListener('change', renderExamTopicSuggestions);
    const examTopicsInp = document.getElementById('exam-topics');
    if (examTopicsInp) {
      if (typeof window.bindImeSafeInput === 'function') {
        window.bindImeSafeInput(examTopicsInp, renderExamTopicSuggestions, 180);
      } else {
        examTopicsInp.addEventListener('input', (e) => {
          if (!e.isComposing) renderExamTopicSuggestions();
        });
        examTopicsInp.addEventListener('compositionend', renderExamTopicSuggestions);
      }
    }
    document.getElementById('exam-mastery-chips')?.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-pick-topic]');
      if (!chip) return;
      const inp = document.getElementById('exam-topics');
      if (!inp) return;
      const val = chip.dataset.pickTopic;
      const normVal = normalizeTopicToken(val);
      const parts = inp.value.split(',').map(s => s.trim()).filter(Boolean);
      const exists = parts.some(p => normalizeTopicToken(p) === normVal);
      if (!exists) {
        parts.push(val);
        inp.value = parts.join(', ');
        renderExamTopicSuggestions();
      }
    });

    // Modal Hợp nhất Nhập mục lục (Dán nhanh 2 tab & AI tách mục lục)
    document.getElementById('btn-mastery-ai-syllabus')?.addEventListener('click', () => {
      ensureMasteryState();
      const openFn = window.StudyOSAuto?.openImportOutlineModal || window.StudyOSAuto?.openAiSyllabusModal;
      if (typeof openFn === 'function') {
        openFn({
          subjectId: activeMasterySubId,
          targetParentId: '',
          targetTopicId: '',
          initialTab: 'paste',
          onImported: (info) => {
            const nextSubId = info?.subjectId || activeMasterySubId;
            if (info?.subjectId) activeMasterySubId = info.subjectId;
            ensureMasteryState();
            expandTouchedBranchIds(info?.touchedIds || info?.touchedTopicIds, nextSubId, info?.targetParentId || '');
            renderMastery();
          }
        });
      } else {
        showToast('Trình nhập mục lục chưa sẵn sàng, hãy tải lại trang.');
      }
    });

    // Modal Xếp lịch ôn dạng yếu tự động (Phase 4)
    document.getElementById('btn-mastery-auto-schedule')?.addEventListener('click', openAutoReviewModal);

    const closeAutoReview = () => document.getElementById('modal-auto-review')?.classList.add('hidden');
    document.getElementById('btn-close-auto-review')?.addEventListener('click', closeAutoReview);
    document.getElementById('btn-cancel-auto-review')?.addEventListener('click', closeAutoReview);
    document.getElementById('modal-auto-review')?.addEventListener('click', (e) => {
      if (e.target.id === 'modal-auto-review') closeAutoReview();
    });

    document.getElementById('btn-auto-rev-recalc')?.addEventListener('click', recalcAndRenderAutoReview);
    ['auto-rev-days', 'auto-rev-duration', 'auto-rev-max-day', 'auto-rev-scope',
      'auto-rev-slot-evening', 'auto-rev-slot-weekend', 'auto-rev-slot-morning'
    ].forEach(id => {
      document.getElementById(id)?.addEventListener('change', recalcAndRenderAutoReview);
    });

    document.getElementById('btn-auto-rev-toggle-all')?.addEventListener('click', () => {
      const allSelected = autoReviewPlan.length > 0 && autoReviewPlan.every(s => s.selected);
      autoReviewPlan.forEach(s => { s.selected = !allSelected; });
      renderAutoReviewPreviewList();
    });

    document.getElementById('btn-auto-rev-apply')?.addEventListener('click', applyAutoReviewToCalendar);

    const autoRevList = document.getElementById('auto-review-preview-list');
    if (autoRevList) {
      autoRevList.addEventListener('change', (e) => {
        const idx = parseInt(e.target.dataset.arIdx, 10);
        if (isNaN(idx) || !autoReviewPlan[idx]) return;
        const slot = autoReviewPlan[idx];

        if (e.target.classList.contains('auto-rev-check')) {
          slot.selected = e.target.checked;
          e.target.closest('.auto-review-row')?.classList.toggle('is-unchecked', !slot.selected);
          updateAutoReviewApplyButton();
        } else if (e.target.classList.contains('auto-rev-date')) {
          slot.date = e.target.value;
          renderAutoReviewPreviewList();
        } else if (e.target.classList.contains('auto-rev-start')) {
          const parsed = typeof parseFlexibleTime === 'function' ? parseFlexibleTime(e.target.value) : null;
          if (parsed !== null) {
            const dur = Math.max(30, (Number.isFinite(slot.endMin) && Number.isFinite(slot.startMin) && slot.endMin > slot.startMin)
              ? (slot.endMin - slot.startMin)
              : (Number(document.getElementById('auto-rev-duration')?.value) || 60));
            slot.startMin = parsed;
            slot.endMin = Math.min(1440, parsed + dur);
          } else {
            slot.startMin = NaN;
          }
          renderAutoReviewPreviewList();
        } else if (e.target.classList.contains('auto-rev-end')) {
          const parsed = typeof parseFlexibleTime === 'function' ? parseFlexibleTime(e.target.value) : null;
          slot.endMin = parsed !== null ? parsed : NaN;
          renderAutoReviewPreviewList();
        }
      });

      autoRevList.addEventListener('input', (e) => {
        if (e.target.classList.contains('auto-rev-title')) {
          const idx = parseInt(e.target.dataset.arIdx, 10);
          if (!isNaN(idx) && autoReviewPlan[idx]) {
            autoReviewPlan[idx].title = e.target.value;
          }
        }
      });
    }

    // Bridge Modal actions (Nộp bài -> Chuyên đề & Luyện đề)
    const closeBridge = () => document.getElementById('modal-exam-submit-bridge')?.classList.add('hidden');
    document.getElementById('btn-close-exam-bridge')?.addEventListener('click', closeBridge);
    document.getElementById('btn-bridge-cancel')?.addEventListener('click', closeBridge);

    const launchExamFromBridge = (asPending) => {
      const subject = document.getElementById('bridge-exam-subject').value;
      const duration = Math.max(1, parseInt(document.getElementById('bridge-exam-duration').value, 10) || SUBJECTS[subject].defaultTime);
      const activeRef = typeof window.getActiveExamMasteryRef === 'function' ? window.getActiveExamMasteryRef() : null;
      const name = document.getElementById('bridge-exam-name').value.trim()
        || activeRef?.displayName
        || `Đề thi thử ${SUBJECTS[subject].name} (${formatDateVN(formatDateISO(new Date()))})`;

      if (typeof window.completeExamTimerOnSubmit === 'function') {
        window.completeExamTimerOnSubmit();
      }

      closeBridge();
      if (activeRef && activeRef.nodeId) {
        if (typeof window.jumpToMasteryNode === 'function') {
          window.jumpToMasteryNode(activeRef.subjectId, activeRef.nodeId);
        } else {
          activeMasterySubView = 'tree';
          window.switchTab('mastery');
        }
      } else {
        window.openMasteryHistoryView({ subject: subject || 'all' });
      }

      if (typeof openExamModal === 'function') {
        if (activeRef && activeRef.nodeId) {
          const M = window.StudyOSMastery;
          let ctx = M && typeof M.resolveExamContext === 'function'
            ? M.resolveExamContext(activeRef.subjectId, activeRef.nodeId)
            : null;
          let categoryId = activeRef.categoryId || ctx?.categoryId || '';
          if (M && typeof M.ensureExamCategoryForNode === 'function' && (!categoryId || (ctx?.setNode && ctx.setNode.nodeKind === 'exam_set' && !ctx.setNode.examCategoryId))) {
            const cat = M.ensureExamCategoryForNode(activeRef.subjectId, ctx?.setNode?.id || activeRef.nodeId, { skipSave: true });
            if (cat?.id) categoryId = cat.id;
            ctx = M.resolveExamContext(activeRef.subjectId, activeRef.nodeId);
          }
          const masteryRef = {
            subjectId: activeRef.subjectId,
            nodeId: activeRef.nodeId,
            setNodeId: activeRef.setNodeId || ctx?.setNode?.id || ''
          };
          const hsgSyncRef = activeRef.hsgSyncRef || ctx?.node?.hsgSyncRef || null;
          const scoringTemplate = activeRef.scoringTemplate || ctx?.setNode?.scoringTemplate || null;

          if (ctx?.linkedExam) {
            openExamModal(ctx.linkedExam, {
              autoGrade: !asPending,
              duration,
              pending: asPending,
              masteryRef,
              hsgSyncRef,
              scoringTemplate
            });
            const durEl = document.getElementById('exam-duration');
            if (durEl && duration > 0) durEl.value = String(duration);
            const nameEl = document.getElementById('exam-name');
            if (nameEl && name) nameEl.value = name;
            const subEl = document.getElementById('exam-subject');
            if (subEl && subject && subEl.value !== subject) {
              subEl.value = subject;
              subEl.dispatchEvent(new Event('change'));
            }
            if (categoryId) {
              const catSel = document.getElementById('exam-category');
              if (catSel && (state.examCategories || []).some(c => c.id === categoryId)) {
                catSel.value = categoryId;
              }
            }
          } else {
            openExamModal(null, {
              subject,
              name,
              duration,
              categoryId,
              pending: asPending,
              masteryRef,
              hsgSyncRef,
              scoringTemplate
            });
          }
        } else {
          openExamModal(null, { subject, name, duration, pending: asPending });
        }

        renderExamTopicSuggestions();
        const cb = document.getElementById('exam-is-pending');
        if (cb) {
          cb.checked = Boolean(asPending);
          if (typeof syncExamPendingUI === 'function') syncExamPendingUI();
        }
      }
    };

    document.getElementById('btn-bridge-grade-now')?.addEventListener('click', () => launchExamFromBridge(false));
    document.getElementById('btn-bridge-pending')?.addEventListener('click', () => launchExamFromBridge(true));

    // Schedule Exam Set Modal events
    const schedSetModal = document.getElementById('modal-schedule-exam-set');
    const closeSchedSet = () => schedSetModal?.classList.add('hidden');
    document.getElementById('btn-close-schedule-set')?.addEventListener('click', closeSchedSet);
    document.getElementById('btn-cancel-schedule-set')?.addEventListener('click', closeSchedSet);
    document.getElementById('btn-sched-set-apply')?.addEventListener('click', applyScheduleSetToCalendar);

    ['sched-set-pick-mode', 'sched-set-nextn', 'sched-set-range-from', 'sched-set-range-to'].forEach(id => {
      document.getElementById(id)?.addEventListener('change', applyScheduleSetPickFilter);
    });
    [
      'sched-set-start-date', 'sched-set-duration', 'sched-set-max-per-day',
      'sched-set-win-evening', 'sched-set-win-weekend', 'sched-set-win-morning', 'sched-set-win-afternoon'
    ].forEach(id => {
      document.getElementById(id)?.addEventListener('change', recalcScheduleExamSetPlan);
    });
    document.getElementById('sched-set-dow-pills')?.addEventListener('change', recalcScheduleExamSetPlan);

    document.getElementById('sched-set-quick-list')?.addEventListener('click', (e) => {
      if (e.target.closest('#btn-sched-pick-all') && schedSetContext) {
        schedSetPickedIds = new Set(schedSetContext.examItems.map(it => it.node.id));
        renderScheduleSetQuickList();
        recalcScheduleExamSetPlan();
      } else if (e.target.closest('#btn-sched-pick-none')) {
        schedSetPickedIds = new Set();
        renderScheduleSetQuickList();
        recalcScheduleExamSetPlan();
      }
    });
    document.getElementById('sched-set-quick-list')?.addEventListener('change', (e) => {
      const cb = e.target.closest('[data-sched-pick-id]');
      if (!cb) return;
      const nid = cb.dataset.schedPickId;
      if (cb.checked) schedSetPickedIds.add(nid);
      else schedSetPickedIds.delete(nid);
      renderScheduleSetQuickList();
      recalcScheduleExamSetPlan();
    });

    const schedPreviewList = document.getElementById('sched-set-preview-list');
    if (schedPreviewList) {
      schedPreviewList.addEventListener('change', (e) => {
        const idx = Number(e.target.dataset.ssIdx);
        if (!Number.isInteger(idx) || !schedSetPlan[idx]) return;
        const slot = schedSetPlan[idx];
        if (e.target.classList.contains('sched-set-check')) {
          slot.selected = e.target.checked;
          renderScheduleSetPreviewList();
        } else if (e.target.classList.contains('sched-set-date')) {
          slot.date = e.target.value;
          renderScheduleSetPreviewList();
        } else if (e.target.classList.contains('sched-set-start')) {
          const m = typeof parseFlexibleTime === 'function' ? parseFlexibleTime(e.target.value) : null;
          if (m === null) showToast('Giờ bắt đầu không hợp lệ (HH:MM).');
          else slot.startMin = m;
          renderScheduleSetPreviewList();
        } else if (e.target.classList.contains('sched-set-end')) {
          const m = typeof parseFlexibleTime === 'function' ? parseFlexibleTime(e.target.value) : null;
          if (m === null) showToast('Giờ kết thúc không hợp lệ (HH:MM).');
          else slot.endMin = m;
          renderScheduleSetPreviewList();
        }
      });
      schedPreviewList.addEventListener('input', (e) => {
        if (!e.target.classList.contains('sched-set-title')) return;
        const idx = Number(e.target.dataset.ssIdx);
        if (Number.isInteger(idx) && schedSetPlan[idx]) {
          schedSetPlan[idx].title = e.target.value;
        }
      });
    }

    document.getElementById('mastery-hsg-sync-panel')?.addEventListener('click', async (e) => {
      if (e.target.closest('#btn-sync-hsg-topics')) {
        syncHsgTopicsToMastery();
        return;
      }
      if (e.target.closest('#btn-restore-hsg-dismissed')) {
        const cnt = Array.isArray(state?.settings?.hsgDismissedSyncKeys) ? state.settings.hsgDismissedSyncKeys.length : 0;
        const ok = await askConfirm({
          title: 'Khôi phục bộ đề HSG đã ẩn?',
          message: `Hệ thống sẽ khôi phục ${cnt} mục từ Kho Bộ Đề Riêng HSG trở lại Cây Chuyên đề.`,
          confirmText: 'Khôi phục tất cả'
        });
        if (!ok) return;
        const syncApi = window.StudyOSHsgSetsSync;
        if (syncApi && typeof syncApi.restoreDismissedSyncKey === 'function') {
          syncApi.restoreDismissedSyncKey();
          renderMastery();
          showToast('✓ Đã khôi phục các bộ đề HSG đã ẩn!');
        }
      }
    });

    window.addEventListener('studyos:exam-saved', (e) => {
      handleExamSavedForMastery(e.detail?.exam, e.detail);
    });

    window.addEventListener('studyos:exam-deleted', () => {
      syncPendingPillBadge();
      if (isViewMasteryActive()) renderActiveMasterySubView();
      if (document.getElementById('view-today')?.classList.contains('active')) renderTodayDashboard();
    });

    window.addEventListener('studyos:synced', () => {
      ensureMasteryState();
      syncPendingPillBadge();
      syncHistoryFilterControls();
      if (document.getElementById('view-today')?.classList.contains('active')) renderTodayDashboard();
      if (isViewMasteryActive()) renderActiveMasterySubView();
    });

    window.addEventListener('studyos:error-reasons-changed', (e) => {
      if (e.detail?.renamed && e.detail.renamed.from === mhReasonFilter) {
        mhReasonFilter = e.detail.renamed.to;
      }
      syncHistoryFilterControls();
      if (isViewMasteryActive()) {
        renderActiveMasterySubView();
      }
    });

    window.addEventListener('studyos:exam-extracts-changed', () => {
      if (isViewMasteryActive()) renderActiveMasterySubView();
    });

    window.addEventListener('studyos:hsg-synced', () => {
      if (document.getElementById('view-today')?.classList.contains('active')) renderTodayDashboard();
      if (isViewMasteryActive()) renderActiveMasterySubView();
    });

    window.addEventListener('studyos:reminders-updated', () => {
      if (document.getElementById('view-today')?.classList.contains('active')) renderTodayDashboard();
    });

    window.addEventListener('studyos:mastery-changed', (e) => {
      const src = e.detail?.source;
      if (src === 'mastery-render' || src === 'mastery-ui' || src === 'mastery-drag') return;
      syncPendingPillBadge();
      if (isViewMasteryActive()) {
        renderActiveMasterySubView();
      }
      if (e.detail?.kind !== 'seconds' && document.getElementById('view-today')?.classList.contains('active')) {
        renderTodayDashboard();
      }
    });
  }

  function initMasteryAndToday() {
    ensureMasteryState();
    injectViewsAndNav();
    initExamSubmitBridge();
    bindEvents();
    syncPendingPillBadge();

    if (window.innerWidth <= 960 && document.getElementById('view-today')) {
      window.switchTab('today');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(initMasteryAndToday, 0));
  } else {
    initMasteryAndToday();
  }
})();