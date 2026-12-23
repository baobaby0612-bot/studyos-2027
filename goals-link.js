/* ============================================================================
   StudyOS 2027 — Smart Daily Goals (3..8) & Mastery/Exam Two-Way Link Engine
   Exposes: window.StudyOSGoalsLink (+ module.exports for Node tests)
   ============================================================================ */
(function (root) {
  const DEFAULT_DAILY_GOALS = 3;
  const MAX_DAILY_GOALS = 8;
  const MAX_LINKS_PER_GOAL = 10;
  const MAX_LINKS_PER_TASK = 12;
  const VALID_LINK_TYPES = new Set(['mastery_node', 'exam']);
  const VALID_NODE_KINDS = new Set(['topic', 'exam_set', 'exam']);

  const dismissedFeedbackKeys = new Set();
  let isSyncingGoals = false;

  const pickerExpandedKeys = new Set();

  const pickerState = {
    mode: 'goal',
    isoDate: '',
    goalIdx: -1,
    subjectId: 'all',
    kind: 'all',
    statusFilter: 'all',
    query: '',
    selectedMap: new Map(),
    lastAnchorIdx: -1,
    dragActive: false,
    dragTargetState: true,
    dragPointerId: null,
    suppressNextClick: false,
    maxSelect: MAX_LINKS_PER_GOAL,
    onChanged: null,
    onConfirm: null,
    hasInitExpanded: false,
    _lastTreeGroups: [],
    _lastCandidates: [],
    _lastExpandableKeys: []
  };

  function getGlobalState() {
    if (typeof state !== 'undefined' && state) return state;
    if (root && root.state) return root.state;
    return null;
  }

  function callSaveState() {
    if (typeof saveState === 'function') {
      saveState();
    } else if (root && typeof root.saveState === 'function') {
      root.saveState();
    }
  }

  function safeEscapeHtml(str) {
    if (typeof escapeHtml === 'function') return escapeHtml(str);
    if (root && typeof root.escapeHtml === 'function') return root.escapeHtml(str);
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeToast(msg, opts) {
    if (typeof showToast === 'function') return showToast(msg, opts);
    if (root && typeof root.showToast === 'function') return root.showToast(msg, opts);
    return null;
  }

  function round2(n) {
    return Math.round((Number(n) || 0) * 100) / 100;
  }

  function genGoalId() {
    return 'g_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
  }

  function safeUid(prefix = 'id') {
    if (typeof uid === 'function') return uid();
    if (root && typeof root.uid === 'function') return root.uid();
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function normSearch(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/gi, 'd')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  }

  function getSubjectMeta(subId) {
    const id = String(subId || '').trim();
    const M = root?.StudyOSMastery;
    if (M && typeof M.getSubject === 'function') {
      const mSub = M.getSubject(id);
      if (mSub) {
        return {
          id: mSub.id,
          name: mSub.name || id,
          color: mSub.color || '#9f85f7'
        };
      }
    }
    const subs = (typeof SUBJECTS !== 'undefined' && SUBJECTS) ? SUBJECTS : root?.SUBJECTS;
    if (subs && subs[id]) {
      return {
        id,
        name: subs[id].name || id,
        color: subs[id].color || '#9f85f7'
      };
    }
    const fallbackColors = {
      hsg: '#f28b82',
      toan: '#8ab4f8',
      ly: '#fdd663',
      hoa: '#81c995',
      other: '#b0bec5'
    };
    const fallbackNames = {
      hsg: 'HSG Toán',
      toan: 'Toán TN',
      ly: 'Vật lí',
      hoa: 'Hóa học',
      other: 'Khác'
    };
    return {
      id: id || 'other',
      name: fallbackNames[id] || id || 'Chuyên đề',
      color: fallbackColors[id] || '#9f85f7'
    };
  }

  function getAllSubjectTabs() {
    const M = root?.StudyOSMastery;
    const list = [];
    const seen = new Set();
    if (M && typeof M.getSubjects === 'function') {
      (M.getSubjects() || []).forEach(s => {
        if (!s || !s.id || seen.has(s.id)) return;
        seen.add(s.id);
        list.push({ id: s.id, name: s.name || s.id, color: s.color || '#9f85f7' });
      });
    }
    ['hsg', 'toan', 'ly', 'hoa'].forEach(id => {
      if (!seen.has(id)) {
        seen.add(id);
        list.push(getSubjectMeta(id));
      }
    });
    return list;
  }

  // ================= DATA NORMALIZATION & CRUD =================
  function normalizeLink(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const nodeId = typeof raw.nodeId === 'string' ? raw.nodeId.trim() : '';
    const examId = typeof raw.examId === 'string' ? raw.examId.trim() : '';
    if (!nodeId && !examId) return null;

    let type = typeof raw.type === 'string' ? raw.type.trim() : '';
    if (!VALID_LINK_TYPES.has(type)) {
      type = nodeId ? 'mastery_node' : 'exam';
    }
    if (type === 'mastery_node' && !nodeId && examId) type = 'exam';
    if (type === 'exam' && !examId && nodeId) type = 'mastery_node';

    const subjectId = typeof raw.subjectId === 'string' ? raw.subjectId.trim() : '';
    let nodeKind = typeof raw.nodeKind === 'string' ? raw.nodeKind.trim() : '';
    if (!VALID_NODE_KINDS.has(nodeKind)) {
      nodeKind = type === 'exam' ? 'exam' : 'topic';
    }
    const titleSnapshot = typeof raw.titleSnapshot === 'string'
      ? raw.titleSnapshot.trim().slice(0, 180)
      : '';
    const subjectColor = typeof raw.subjectColor === 'string' ? raw.subjectColor.trim() : '';

    return {
      type,
      subjectId,
      nodeId,
      examId,
      nodeKind,
      titleSnapshot,
      subjectColor
    };
  }

  function getLinkKey(link) {
    if (!link || typeof link !== 'object') return '';
    return `${link.type || ''}|${link.nodeId || ''}|${link.examId || ''}`;
  }

  function normalizeLinkList(rawList, maxLen = MAX_LINKS_PER_GOAL) {
    const arr = Array.isArray(rawList) ? rawList : (rawList ? [rawList] : []);
    const cap = Math.max(1, Number(maxLen) || MAX_LINKS_PER_GOAL);
    const out = [];
    const seen = new Set();
    for (let i = 0; i < arr.length; i++) {
      const clean = normalizeLink(arr[i]);
      if (!clean) continue;
      const key = getLinkKey(clean);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(clean);
      if (out.length >= cap) break;
    }
    return out;
  }

  function getGoalLinks(goal) {
    if (!goal || typeof goal !== 'object') return [];
    if (Array.isArray(goal.links)) {
      return normalizeLinkList(goal.links, MAX_LINKS_PER_GOAL);
    }
    if (goal.link) {
      return normalizeLinkList([goal.link], MAX_LINKS_PER_GOAL);
    }
    return [];
  }

  function formatLinksSummaryText(links, prefix = 'Ôn') {
    const list = Array.isArray(links) ? links : [];
    if (!list.length) return '';
    const titles = list.map(l => (l?.titleSnapshot || '').trim()).filter(Boolean);
    if (!titles.length) return '';
    if (titles.length === 1) return titles[0];
    if (titles.length === 2) return `${prefix} ${titles[0]}, ${titles[1]}`;
    return `${prefix} ${titles.length} mục: ${titles[0]}, ${titles[1]} (+${titles.length - 2})`;
  }

  function normalizeGoalItem(raw) {
    if (!raw || typeof raw !== 'object') {
      return { id: genGoalId(), text: '', done: false, link: null, links: [] };
    }
    const id = (typeof raw.id === 'string' && raw.id.trim()) ? raw.id.trim() : genGoalId();
    const text = typeof raw.text === 'string'
      ? raw.text
      : (raw.text == null ? '' : String(raw.text));
    const done = Boolean(raw.done);
    const links = Array.isArray(raw.links)
      ? normalizeLinkList(raw.links, MAX_LINKS_PER_GOAL)
      : (raw.link ? normalizeLinkList([raw.link], MAX_LINKS_PER_GOAL) : []);
    const link = links[0] || null;
    return { id, text, done, link, links };
  }

  function normalizeGoalsForDate(isoDate, rawList) {
    const st = getGlobalState();
    const useState = rawList === undefined;
    const source = useState ? (st?.goals?.[isoDate]) : rawList;
    const arr = Array.isArray(source) ? source : [];
    const out = arr.slice(0, MAX_DAILY_GOALS).map(normalizeGoalItem);

    while (out.length < DEFAULT_DAILY_GOALS) {
      out.push({ id: genGoalId(), text: '', done: false, link: null, links: [] });
    }

    if (useState && st) {
      if (!st.goals || typeof st.goals !== 'object') st.goals = {};
      st.goals[isoDate] = out;
    }
    return out;
  }

  function addGoalSlot(isoDate, opts) {
    const goals = normalizeGoalsForDate(isoDate);
    if (goals.length >= MAX_DAILY_GOALS) {
      return { ok: false, reason: 'MAX_DAILY_GOALS', index: -1, goals };
    }
    goals.push({ id: genGoalId(), text: '', done: false, link: null, links: [] });
    if (!opts?.skipSave) callSaveState();
    return { ok: true, index: goals.length - 1, goals };
  }

  function cloneGoal(g) {
    if (!g || typeof g !== 'object') return { id: genGoalId(), text: '', done: false, link: null, links: [] };
    const links = getGoalLinks(g).map(l => ({ ...l }));
    return {
      id: g.id || genGoalId(),
      text: g.text || '',
      done: Boolean(g.done),
      link: links[0] ? { ...links[0] } : null,
      links
    };
  }

  function removeOrClearGoal(isoDate, idx, opts) {
    const goals = normalizeGoalsForDate(isoDate);
    const i = Number(idx);
    if (!Number.isInteger(i) || i < 0 || i >= goals.length) {
      return { ok: false, reason: 'INVALID_INDEX', goals };
    }
    const prevGoal = cloneGoal(goals[i]);
    let wasRemoved = false;

    if (goals.length > DEFAULT_DAILY_GOALS) {
      goals.splice(i, 1);
      wasRemoved = true;
    } else {
      goals[i] = { id: genGoalId(), text: '', done: false, link: null, links: [] };
      wasRemoved = false;
    }

    if (prevGoal.id) dismissedFeedbackKeys.delete(`${isoDate}|${prevGoal.id}`);
    if (!opts?.skipSave) callSaveState();

    return {
      ok: true,
      prevGoal,
      prevIndex: i,
      wasRemoved,
      goals
    };
  }

  function restoreGoalSnapshot(isoDate, idx, snapshot, wasRemoved, opts) {
    const goals = normalizeGoalsForDate(isoDate);
    const restored = normalizeGoalItem(snapshot || {});
    const i = Math.max(0, Number(idx) || 0);

    if (wasRemoved) {
      if (goals.length < MAX_DAILY_GOALS) {
        goals.splice(Math.min(i, goals.length), 0, restored);
      } else {
        goals[Math.min(i, goals.length - 1)] = restored;
      }
    } else {
      goals[Math.min(i, goals.length - 1)] = restored;
    }

    if (!opts?.skipSave) callSaveState();
    return { ok: true, goals };
  }

  function setGoalLinks(isoDate, idx, linksArray, opts) {
    const goals = normalizeGoalsForDate(isoDate);
    const i = Number(idx);
    if (!Number.isInteger(i) || i < 0 || i >= goals.length) {
      return { ok: false, reason: 'INVALID_INDEX' };
    }
    const cleanLinks = normalizeLinkList(linksArray, MAX_LINKS_PER_GOAL);
    goals[i].links = cleanLinks;
    goals[i].link = cleanLinks[0] || null;
    if (cleanLinks.length > 0 && !(goals[i].text || '').trim()) {
      goals[i].text = formatLinksSummaryText(cleanLinks);
    }
    if (goals[i].id) dismissedFeedbackKeys.delete(`${isoDate}|${goals[i].id}`);
    if (!opts?.skipSave) callSaveState();
    return { ok: true, goal: goals[i], links: cleanLinks };
  }

  function setGoalLink(isoDate, idx, linkObj, opts) {
    return setGoalLinks(isoDate, idx, linkObj ? [linkObj] : [], opts);
  }

  function addGoalLinks(isoDate, idx, linksArray, opts) {
    const goals = normalizeGoalsForDate(isoDate);
    const i = Number(idx);
    if (!Number.isInteger(i) || i < 0 || i >= goals.length) {
      return { ok: false, reason: 'INVALID_INDEX' };
    }
    const existing = getGoalLinks(goals[i]);
    const incoming = Array.isArray(linksArray) ? linksArray : (linksArray ? [linksArray] : []);
    return setGoalLinks(isoDate, i, [...existing, ...incoming], opts);
  }

  function removeGoalLinkAt(isoDate, idx, linkKeyOrIdx, opts) {
    const goals = normalizeGoalsForDate(isoDate);
    const i = Number(idx);
    if (!Number.isInteger(i) || i < 0 || i >= goals.length) {
      return { ok: false, reason: 'INVALID_INDEX' };
    }
    const cur = getGoalLinks(goals[i]);
    let next;
    if (typeof linkKeyOrIdx === 'number' || (typeof linkKeyOrIdx === 'string' && /^\d+$/.test(linkKeyOrIdx))) {
      const rmIdx = Number(linkKeyOrIdx);
      next = cur.filter((_, k) => k !== rmIdx);
    } else if (typeof linkKeyOrIdx === 'string' && linkKeyOrIdx) {
      next = cur.filter(l => getLinkKey(l) !== linkKeyOrIdx);
    } else {
      next = [];
    }
    return setGoalLinks(isoDate, i, next, opts);
  }

  function applyPickedLinksToGoals(isoDate, idx, pickedItems, strategy = 'merge', opts = {}) {
    const goals = normalizeGoalsForDate(isoDate);
    const i = Number(idx);
    if (!Number.isInteger(i) || i < 0 || i >= goals.length) {
      return { ok: false, reason: 'INVALID_INDEX', appliedCount: 0, skippedByCapCount: 0, createdSlots: 0, goals };
    }
    const rawPicked = (Array.isArray(pickedItems) ? pickedItems : []).map(p => (p && p.link ? p.link : p));
    const uniqueIncoming = normalizeLinkList(rawPicked, 50);

    if (strategy === 'split') {
      if (!uniqueIncoming.length) {
        return { ok: true, strategy: 'split', appliedCount: 0, skippedByCapCount: 0, createdSlots: 0, goals };
      }
      let appliedCount = 0;
      let createdSlots = 0;
      let skippedByCapCount = 0;

      // First item goes into current slot i
      const first = uniqueIncoming[0];
      goals[i].links = [first];
      goals[i].link = first;
      if (!(goals[i].text || '').trim() && first.titleSnapshot) {
        goals[i].text = first.titleSnapshot;
      }
      if (goals[i].id) dismissedFeedbackKeys.delete(`${isoDate}|${goals[i].id}`);
      appliedCount++;

      for (let k = 1; k < uniqueIncoming.length; k++) {
        const item = uniqueIncoming[k];
        // Find an empty slot first
        const emptyIdx = goals.findIndex((g, gIdx) =>
          gIdx !== i && !(g.text || '').trim() && getGoalLinks(g).length === 0 && !g.done
        );
        if (emptyIdx !== -1) {
          goals[emptyIdx].links = [item];
          goals[emptyIdx].link = item;
          goals[emptyIdx].text = item.titleSnapshot || '';
          if (goals[emptyIdx].id) dismissedFeedbackKeys.delete(`${isoDate}|${goals[emptyIdx].id}`);
          appliedCount++;
        } else if (goals.length < MAX_DAILY_GOALS) {
          goals.push({
            id: genGoalId(),
            text: item.titleSnapshot || '',
            done: false,
            link: item,
            links: [item]
          });
          createdSlots++;
          appliedCount++;
        } else {
          skippedByCapCount++;
        }
      }

      if (!opts?.skipSave) callSaveState();
      return { ok: true, strategy: 'split', appliedCount, skippedByCapCount, createdSlots, goals };
    }

    // Default: 'merge'
    const base = opts?.replace ? [] : getGoalLinks(goals[i]);
    const combinedUnique = normalizeLinkList([...base, ...uniqueIncoming], 50);
    const capped = combinedUnique.slice(0, MAX_LINKS_PER_GOAL);
    const skippedByCapCount = Math.max(0, combinedUnique.length - capped.length);

    goals[i].links = capped;
    goals[i].link = capped[0] || null;
    if (capped.length > 0 && !(goals[i].text || '').trim()) {
      goals[i].text = formatLinksSummaryText(capped);
    }
    if (goals[i].id) dismissedFeedbackKeys.delete(`${isoDate}|${goals[i].id}`);
    if (!opts?.skipSave) callSaveState();

    return {
      ok: true,
      strategy: 'merge',
      appliedCount: capped.length,
      skippedByCapCount,
      createdSlots: 0,
      goals
    };
  }

  function toggleGoalDone(isoDate, idx, opts) {
    const goals = normalizeGoalsForDate(isoDate);
    const i = Number(idx);
    if (!Number.isInteger(i) || i < 0 || i >= goals.length) {
      return { ok: false, reason: 'INVALID_INDEX' };
    }
    const goal = goals[i];
    goal.done = !goal.done;
    if (goal.id) {
      if (goal.done) dismissedFeedbackKeys.delete(`${isoDate}|${goal.id}`);
      else dismissedFeedbackKeys.delete(`${isoDate}|${goal.id}`);
    }
    if (!opts?.skipSave) callSaveState();
    return {
      ok: true,
      done: goal.done,
      goal,
      feedback: goal.done ? getSmartFeedbackPrompt(isoDate, i) : null
    };
  }

  // ================= LINK STATE RESOLUTION & CANDIDATE QUERY =================
  function resolveStandaloneExamState(ex, fallbackLink) {
    if (!ex) return null;
    const meta = getSubjectMeta(ex.subject || fallbackLink?.subjectId);
    const isGraded = !ex.pending && ex.totalScore !== null && ex.totalScore !== undefined;
    const maxScore = Number(ex.maxScore) > 0 ? Number(ex.maxScore) : (meta.id === 'hsg' ? 20 : 10);
    const statusLabel = isGraded
      ? `${round2(ex.totalScore)}/${maxScore}đ`
      : (ex.pending ? 'Chờ chấm' : 'Chưa chấm');
    const badgeTone = isGraded ? 'success' : (ex.pending ? 'warn' : 'neutral');

    return {
      exists: true,
      title: ex.name || fallbackLink?.titleSnapshot || 'Đề thi',
      subjectId: meta.id,
      subjectName: meta.name,
      subjectColor: meta.color,
      nodeKind: 'exam',
      statusLabel,
      badgeTone,
      isCompleted: isGraded,
      canFocus: true,
      canExamTimer: true,
      canGrade: true,
      examId: ex.id,
      nodeId: ex.masteryRef?.nodeId || fallbackLink?.nodeId || ''
    };
  }

  function resolveGoalLinkState(rawLink) {
    const link = normalizeLink(rawLink);
    if (!link) return null;

    const st = getGlobalState();
    const M = root?.StudyOSMastery;
    const exams = Array.isArray(st?.exams) ? st.exams : [];

    if (link.type === 'mastery_node' && link.nodeId) {
      const found = M && typeof M.findNode === 'function'
        ? M.findNode(link.nodeId, link.subjectId || undefined)
        : null;

      if (found && found.node) {
        const node = found.node;
        const meta = getSubjectMeta(found.subject?.id || link.subjectId);
        const nodeKind = VALID_NODE_KINDS.has(node.nodeKind) ? node.nodeKind : 'topic';
        const metrics = typeof M.getNodeMetrics === 'function'
          ? M.getNodeMetrics(node, found.depth)
          : { leafCount: 1, derivedLevel: Number(node.level || 0), derivedStatus: node.status || 'todo', pct: 0 };

        if (nodeKind === 'exam') {
          let linkedExam = typeof M.getLinkedExam === 'function' ? M.getLinkedExam(node) : null;
          if (!linkedExam && link.examId) {
            linkedExam = exams.find(e => e && e.id === link.examId) || null;
          }
          if (linkedExam) {
            const isGraded = !linkedExam.pending && linkedExam.totalScore !== null && linkedExam.totalScore !== undefined;
            const maxScore = Number(linkedExam.maxScore) > 0
              ? Number(linkedExam.maxScore)
              : (Number(node.examMaxScore) > 0 ? Number(node.examMaxScore) : (meta.id === 'hsg' ? 20 : 10));
            return {
              exists: true,
              title: node.name || linkedExam.name || link.titleSnapshot || 'Đề thi',
              subjectId: meta.id,
              subjectName: meta.name,
              subjectColor: meta.color,
              nodeKind: 'exam',
              statusLabel: isGraded
                ? `${round2(linkedExam.totalScore)}/${maxScore}đ`
                : (linkedExam.pending ? 'Chờ chấm' : 'Chưa chấm'),
              badgeTone: isGraded ? 'success' : (linkedExam.pending ? 'warn' : 'neutral'),
              isCompleted: isGraded,
              canFocus: true,
              canExamTimer: true,
              canGrade: true,
              examId: linkedExam.id,
              nodeId: node.id
            };
          }

          const isDone = Number(node.level || 0) === 3 || node.status === 'done';
          return {
            exists: true,
            title: node.name || link.titleSnapshot || 'Đề thi',
            subjectId: meta.id,
            subjectName: meta.name,
            subjectColor: meta.color,
            nodeKind: 'exam',
            statusLabel: isDone ? 'Đã xong' : (node.status === 'in_progress' ? 'Đang làm' : 'Chưa làm'),
            badgeTone: isDone ? 'success' : (node.status === 'in_progress' ? 'warn' : 'neutral'),
            isCompleted: isDone,
            canFocus: true,
            canExamTimer: true,
            canGrade: true,
            examId: node.examId || link.examId || '',
            nodeId: node.id
          };
        }

        if (nodeKind === 'exam_set') {
          const totalEx = metrics.examCount || metrics.leafCount || 0;
          const doneEx = metrics.examDoneCount || 0;
          const pendingEx = metrics.examPendingCount || 0;
          const avgStr = (metrics.examAvgScore !== null && metrics.examAvgScore !== undefined)
            ? ` · TB ${metrics.examAvgScore}`
            : '';
          const isSetDone = Boolean(
            metrics.derivedLevel === 3 ||
            metrics.derivedStatus === 'done' ||
            (totalEx > 0 && doneEx === totalEx && pendingEx === 0)
          );
          return {
            exists: true,
            title: node.name || link.titleSnapshot || 'Bộ đề',
            subjectId: meta.id,
            subjectName: meta.name,
            subjectColor: meta.color,
            nodeKind: 'exam_set',
            statusLabel: totalEx > 0 ? `${doneEx}/${totalEx} đề${avgStr}` : (isSetDone ? 'Vững' : 'Bộ đề'),
            badgeTone: isSetDone ? 'success' : (doneEx > 0 ? 'info' : 'neutral'),
            isCompleted: isSetDone,
            canFocus: true,
            canExamTimer: false,
            canGrade: false,
            examId: '',
            nodeId: node.id
          };
        }

        // topic
        const hasSubs = Array.isArray(node.subtopics) && node.subtopics.length > 0;
        const effLevel = hasSubs ? Number(metrics.derivedLevel || 0) : Number(node.level || 0);
        const effStatus = hasSubs ? (metrics.derivedStatus || 'todo') : (node.status || 'todo');
        const isTopicDone = effLevel === 3 || effStatus === 'done';
        const lvlLabels = ['Chưa ôn', 'Còn yếu', 'Tạm ổn', 'Vững'];
        let statusLabel = lvlLabels[effLevel] || 'Chưa ôn';
        if (effLevel === 3) {
          statusLabel = 'Vững';
        } else if (effStatus === 'done') {
          statusLabel = `${lvlLabels[effLevel] || 'Đã ôn'} · Done`;
        } else if (hasSubs && metrics.pct > 0) {
          statusLabel = `${lvlLabels[effLevel]} · ${metrics.pct}%`;
        }
        return {
          exists: true,
          title: node.name || link.titleSnapshot || 'Chuyên đề',
          subjectId: meta.id,
          subjectName: meta.name,
          subjectColor: meta.color,
          nodeKind: 'topic',
          statusLabel,
          badgeTone: isTopicDone ? 'success' : (effLevel === 2 ? 'info' : (effLevel === 1 ? 'warn' : 'neutral')),
          isCompleted: isTopicDone,
          canFocus: true,
          canExamTimer: false,
          canGrade: false,
          examId: '',
          nodeId: node.id
        };
      }

      // Fallback if node was deleted but examId still exists
      if (link.examId) {
        const ex = exams.find(e => e && e.id === link.examId);
        if (ex) return resolveStandaloneExamState(ex, link);
      }

      const meta = getSubjectMeta(link.subjectId);
      return {
        exists: false,
        title: link.titleSnapshot || 'Mục đã xóa/gỡ',
        subjectId: meta.id,
        subjectName: meta.name,
        subjectColor: link.subjectColor || meta.color,
        nodeKind: link.nodeKind || 'topic',
        statusLabel: 'Đã xóa/gỡ',
        badgeTone: 'muted',
        isCompleted: false,
        canFocus: false,
        canExamTimer: false,
        canGrade: false,
        examId: link.examId || '',
        nodeId: link.nodeId || ''
      };
    }

    // Standalone exam link
    const ex = exams.find(e => e && e.id === link.examId);
    if (ex) return resolveStandaloneExamState(ex, link);

    const meta = getSubjectMeta(link.subjectId);
    return {
      exists: false,
      title: link.titleSnapshot || 'Đề đã xóa/gỡ',
      subjectId: meta.id,
      subjectName: meta.name,
      subjectColor: link.subjectColor || meta.color,
      nodeKind: 'exam',
      statusLabel: 'Đã xóa/gỡ',
      badgeTone: 'muted',
      isCompleted: false,
      canFocus: false,
      canExamTimer: false,
      canGrade: false,
      examId: link.examId || '',
      nodeId: link.nodeId || ''
    };
  }

  function matchesCandidateQuery(title, trailStr, subjectName, queryRaw) {
    const q = String(queryRaw || '').normalize('NFC').trim();
    if (!q) return true;
    const qLower = q.toLowerCase();
    const qNoAcc = normSearch(q);
    const hayNfc = `${title} ${trailStr} ${subjectName}`.normalize('NFC').toLowerCase();
    const hasDiacritics = qLower !== qNoAcc;
    if (hasDiacritics) {
      return hayNfc.includes(qLower);
    }
    return hayNfc.includes(qLower) || normSearch(hayNfc).includes(qNoAcc);
  }

  function collectLinkCandidates(opts = {}) {
    const st = getGlobalState();
    const M = root?.StudyOSMastery;
    const subjectFilter = opts.subjectId && opts.subjectId !== 'all' ? opts.subjectId : 'all';
    const kindFilter = opts.kind && opts.kind !== 'all' ? opts.kind : 'all';
    const query = String(opts.query || '').trim();

    const results = [];
    const linkedExamIds = new Set();
    const existingNodeIds = new Set();

    const subjects = (M && typeof M.getSubjects === 'function')
      ? M.getSubjects()
      : (Array.isArray(st?.mastery) ? st.mastery : []);

    subjects.forEach(sub => {
      if (!sub || !sub.id) return;
      const meta = getSubjectMeta(sub.id);
      const walk = (nodes, trail, depth) => {
        if (!Array.isArray(nodes)) return;
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          if (!n || !n.id) continue;
          existingNodeIds.add(n.id);
          const linkedEx = (M && typeof M.getLinkedExam === 'function') ? M.getLinkedExam(n) : null;
          if (n.examId) linkedExamIds.add(n.examId);
          if (linkedEx && linkedEx.id) linkedExamIds.add(linkedEx.id);

          const nodeKind = VALID_NODE_KINDS.has(n.nodeKind) ? n.nodeKind : 'topic';
          const matchesSubject = subjectFilter === 'all' || sub.id === subjectFilter;
          const matchesKind = kindFilter === 'all' || nodeKind === kindFilter;

          if (matchesSubject && matchesKind) {
            const trailStr = trail.join(' › ');
            if (matchesCandidateQuery(n.name || '', trailStr, meta.name, query)) {
              const linkObj = {
                type: 'mastery_node',
                subjectId: sub.id,
                nodeId: n.id,
                examId: linkedEx?.id || n.examId || '',
                nodeKind,
                titleSnapshot: n.name || '',
                subjectColor: meta.color
              };
              const resolved = resolveGoalLinkState(linkObj);
              results.push({
                key: `m_${n.id}`,
                link: linkObj,
                title: n.name || 'Không tên',
                subjectId: sub.id,
                subjectName: meta.name,
                subjectColor: meta.color,
                nodeKind,
                depth,
                parentTrail: [...trail],
                isStandalone: false,
                resolved
              });
            }
          }

          if (Array.isArray(n.subtopics) && n.subtopics.length > 0 && depth < 4) {
            walk(n.subtopics, [...trail, n.name || ''], depth + 1);
          }
        }
      };
      walk(sub.topics, [], 1);
    });

    // Add standalone exams from state.exams that are not already represented by an existing mastery node
    if (kindFilter === 'all' || kindFilter === 'exam') {
      const exams = Array.isArray(st?.exams) ? st.exams : [];
      const cats = Array.isArray(st?.examCategories) ? st.examCategories : [];
      const standalone = [];

      exams.forEach(ex => {
        if (!ex || !ex.id) return;
        if (linkedExamIds.has(ex.id)) return;
        if (ex.masteryRef?.nodeId && existingNodeIds.has(ex.masteryRef.nodeId)) return;
        if (subjectFilter !== 'all' && ex.subject !== subjectFilter) return;

        const meta = getSubjectMeta(ex.subject);
        const cat = cats.find(c => c && c.id === ex.categoryId);
        const trail = [cat ? cat.name : 'Đề lẻ ngoài sách'];
        if (!matchesCandidateQuery(ex.name || '', trail[0], meta.name, query)) return;

        const linkObj = {
          type: 'exam',
          subjectId: meta.id,
          nodeId: '',
          examId: ex.id,
          nodeKind: 'exam',
          titleSnapshot: ex.name || '',
          subjectColor: meta.color
        };
        standalone.push({
          key: `e_${ex.id}`,
          link: linkObj,
          title: ex.name || 'Đề thi',
          subjectId: meta.id,
          subjectName: meta.name,
          subjectColor: meta.color,
          nodeKind: 'exam',
          depth: 1,
          parentTrail: trail,
          isStandalone: true,
          sortTime: Number(ex.updatedAt || ex.createdAt || 0),
          resolved: resolveGoalLinkState(linkObj)
        });
      });

      standalone.sort((a, b) => b.sortTime - a.sortTime);
      results.push(...standalone);
    }

    return results;
  }

  // ================= 4-LEVEL TREE PICKER DATA HELPERS =================
  function isItemPendingOrWeak(resolved, rawNode) {
    if (!resolved || !resolved.exists) return false;
    if (resolved.nodeKind === 'exam' || resolved.nodeKind === 'exam_set') {
      return !resolved.isCompleted;
    }
    // topic: include unfinished or level 1 ("Còn yếu") even if marked done
    const hasSubs = Array.isArray(rawNode?.subtopics) && rawNode.subtopics.length > 0;
    if (hasSubs) {
      return !resolved.isCompleted || resolved.badgeTone === 'warn';
    }
    return Number(rawNode?.level || 0) <= 1 || !resolved.isCompleted;
  }

  function buildPickerTreeBySubject(opts = {}) {
    const st = getGlobalState();
    const M = root?.StudyOSMastery;
    const subjectFilter = opts.subjectId && opts.subjectId !== 'all' ? opts.subjectId : 'all';

    const linkedExamIds = new Set();
    const existingNodeIds = new Set();
    const subjects = (M && typeof M.getSubjects === 'function')
      ? M.getSubjects()
      : (Array.isArray(st?.mastery) ? st.mastery : []);

    // Pre-scan all mastery nodes to accurately exclude linked exams from standalone list
    const prescan = (nodes, depth) => {
      if (!Array.isArray(nodes)) return;
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (!n || !n.id) continue;
        existingNodeIds.add(n.id);
        const linkedEx = (M && typeof M.getLinkedExam === 'function') ? M.getLinkedExam(n) : null;
        if (n.examId) linkedExamIds.add(n.examId);
        if (linkedEx && linkedEx.id) linkedExamIds.add(linkedEx.id);
        if (Array.isArray(n.subtopics) && n.subtopics.length > 0 && depth < 3) {
          prescan(n.subtopics, depth + 1);
        }
      }
    };
    subjects.forEach(sub => {
      if (sub && sub.id) prescan(sub.topics, 0);
    });

    const subjectGroupMap = new Map();
    const subjectGroups = [];
    const ensureGroup = (subId) => {
      const id = String(subId || 'other').trim() || 'other';
      if (subjectGroupMap.has(id)) return subjectGroupMap.get(id);
      const meta = getSubjectMeta(id);
      const grp = {
        key: `sub:${meta.id}`,
        subjectId: meta.id,
        subjectName: meta.name,
        subjectColor: meta.color,
        nodes: [],
        standaloneGroup: null,
        totalNodes: 0
      };
      subjectGroupMap.set(id, grp);
      subjectGroups.push(grp);
      return grp;
    };

    subjects.forEach(sub => {
      if (!sub || !sub.id) return;
      if (subjectFilter !== 'all' && sub.id !== subjectFilter) return;
      const meta = getSubjectMeta(sub.id);
      const grp = ensureGroup(sub.id);

      const buildNodes = (rawNodes, trail, depth) => {
        if (!Array.isArray(rawNodes)) return [];
        const out = [];
        for (let i = 0; i < rawNodes.length; i++) {
          const n = rawNodes[i];
          if (!n || !n.id) continue;
          const linkedEx = (M && typeof M.getLinkedExam === 'function') ? M.getLinkedExam(n) : null;
          const nodeKind = VALID_NODE_KINDS.has(n.nodeKind) ? n.nodeKind : 'topic';
          const linkObj = {
            type: 'mastery_node',
            subjectId: sub.id,
            nodeId: n.id,
            examId: linkedEx?.id || n.examId || '',
            nodeKind,
            titleSnapshot: n.name || '',
            subjectColor: meta.color
          };
          const resolved = resolveGoalLinkState(linkObj);
          const children = (Array.isArray(n.subtopics) && n.subtopics.length > 0 && depth < 3)
            ? buildNodes(n.subtopics, [...trail, n.name || ''], depth + 1)
            : [];
          const descendantCount = children.reduce((acc, ch) => acc + 1 + ch.descendantCount, 0);
          const directChildCount = children.length;

          out.push({
            key: `m_${n.id}`,
            expandKey: `node:${sub.id}:${n.id}`,
            link: linkObj,
            title: n.name || 'Không tên',
            subjectId: sub.id,
            subjectName: meta.name,
            subjectColor: meta.color,
            nodeKind,
            depth,
            parentTrail: [...trail],
            isStandalone: false,
            resolved,
            isPendingOrWeak: isItemPendingOrWeak(resolved, n),
            children,
            directChildCount,
            descendantCount
          });
        }
        return out;
      };

      grp.nodes = buildNodes(sub.topics, [], 0);
      grp.totalNodes = grp.nodes.reduce((acc, n) => acc + 1 + n.descendantCount, 0);
    });

    // Gather standalone exams from state.exams not attached to any mastery node
    const exams = Array.isArray(st?.exams) ? st.exams : [];
    const cats = Array.isArray(st?.examCategories) ? st.examCategories : [];
    const standaloneBySub = new Map();

    exams.forEach(ex => {
      if (!ex || !ex.id) return;
      if (linkedExamIds.has(ex.id)) return;
      if (ex.masteryRef?.nodeId && existingNodeIds.has(ex.masteryRef.nodeId)) return;
      const meta = getSubjectMeta(ex.subject);
      if (subjectFilter !== 'all' && meta.id !== subjectFilter) return;

      const cat = cats.find(c => c && c.id === ex.categoryId);
      const trail = [cat ? cat.name : 'Đề lẻ chưa gắn bộ đề'];
      const linkObj = {
        type: 'exam',
        subjectId: meta.id,
        nodeId: '',
        examId: ex.id,
        nodeKind: 'exam',
        titleSnapshot: ex.name || '',
        subjectColor: meta.color
      };
      const resolved = resolveGoalLinkState(linkObj);
      const item = {
        key: `e_${ex.id}`,
        expandKey: '',
        link: linkObj,
        title: ex.name || 'Đề thi',
        subjectId: meta.id,
        subjectName: meta.name,
        subjectColor: meta.color,
        nodeKind: 'exam',
        depth: 1,
        parentTrail: trail,
        isStandalone: true,
        sortTime: Number(ex.updatedAt || ex.createdAt || 0),
        resolved,
        isPendingOrWeak: isItemPendingOrWeak(resolved, null),
        children: [],
        directChildCount: 0,
        descendantCount: 0
      };
      if (!standaloneBySub.has(meta.id)) standaloneBySub.set(meta.id, []);
      standaloneBySub.get(meta.id).push(item);
    });

    standaloneBySub.forEach((items, subId) => {
      items.sort((a, b) => b.sortTime - a.sortTime);
      const grp = ensureGroup(subId);
      grp.standaloneGroup = {
        key: `standalone:${grp.subjectId}`,
        subjectId: grp.subjectId,
        subjectName: grp.subjectName,
        subjectColor: grp.subjectColor,
        title: 'Đề lẻ chưa gắn bộ đề',
        children: items
      };
      grp.totalNodes += items.length;
    });

    return subjectGroups.filter(g => g.totalNodes > 0 || subjectFilter !== 'all');
  }

  function expandAncestorsForLinks(treeGroups, links, targetExpandedSet) {
    if (!targetExpandedSet || !(targetExpandedSet instanceof Set)) return;
    const keySet = new Set();
    (Array.isArray(links) ? links : []).forEach(lnk => {
      const k = getLinkKey(lnk);
      if (k) keySet.add(k);
    });
    if (!keySet.size) return;

    const visitNodes = (nodes) => {
      let found = false;
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const selfHit = keySet.has(getLinkKey(n.link));
        const childHit = n.children.length > 0 ? visitNodes(n.children) : false;
        if (childHit && n.expandKey) {
          targetExpandedSet.add(n.expandKey);
        }
        if (selfHit || childHit) found = true;
      }
      return found;
    };

    (Array.isArray(treeGroups) ? treeGroups : []).forEach(grp => {
      let grpHit = visitNodes(grp.nodes || []);
      if (grp.standaloneGroup && Array.isArray(grp.standaloneGroup.children)) {
        const stHit = grp.standaloneGroup.children.some(c => keySet.has(getLinkKey(c.link)));
        if (stHit) {
          targetExpandedSet.add(grp.standaloneGroup.key);
          grpHit = true;
        }
      }
      if (grpHit) {
        targetExpandedSet.add(grp.key);
      }
    });
  }

  function flattenVisibleTreeNodes(treeGroups, expandedKeys, opts = {}) {
    const queryRaw = String(opts.query || '').trim();
    const hasQuery = queryRaw.length > 0;
    const statusFilter = opts.statusFilter === 'pending_weak' ? 'pending_weak' : 'all';
    const isAllSubjects = !opts.subjectId || opts.subjectId === 'all';
    const expSet = expandedKeys instanceof Set ? expandedKeys : new Set();

    const rows = [];
    const candidates = [];
    const expandableKeys = [];
    let matchCount = 0;

    const annotateNode = (node) => {
      const trailStr = (node.parentTrail || []).join(' › ');
      const matchesQ = !hasQuery || matchesCandidateQuery(node.title, trailStr, node.subjectName, queryRaw);
      const matchesS = statusFilter === 'all' || Boolean(node.isPendingOrWeak);
      const selfMatch = matchesQ && matchesS;

      const filteredChildren = [];
      let childMatch = false;
      if (Array.isArray(node.children) && node.children.length > 0) {
        for (let i = 0; i < node.children.length; i++) {
          const res = annotateNode(node.children[i]);
          if (res.keep) {
            filteredChildren.push(res);
            childMatch = true;
          }
        }
      }

      return {
        node,
        selfMatch,
        hasMatchInSubtree: childMatch,
        keep: selfMatch || childMatch,
        filteredChildren
      };
    };

    const pushAnnotatedNode = (ann, isStandaloneChild) => {
      const { node, selfMatch, hasMatchInSubtree, filteredChildren } = ann;
      const hasChildren = filteredChildren.length > 0;
      const forceExpand = hasQuery && hasMatchInSubtree;
      const isExpanded = hasChildren && (forceExpand || expSet.has(node.expandKey));
      if (hasChildren && node.expandKey) expandableKeys.push(node.expandKey);
      if (selfMatch) matchCount++;

      const pickIdx = candidates.length;
      candidates.push(node);

      rows.push({
        rowType: 'node',
        pickIdx,
        node,
        depth: isStandaloneChild ? 1 : node.depth,
        hasChildren,
        isExpanded,
        selfMatch: hasQuery && selfMatch,
        isAncestorOnly: (hasQuery || statusFilter !== 'all') && !selfMatch && hasMatchInSubtree,
        visibleChildCount: filteredChildren.length,
        isStandaloneChild: Boolean(isStandaloneChild)
      });

      if (hasChildren && isExpanded) {
        for (let i = 0; i < filteredChildren.length; i++) {
          pushAnnotatedNode(filteredChildren[i], false);
        }
      }
    };

    (Array.isArray(treeGroups) ? treeGroups : []).forEach(grp => {
      const annTopics = [];
      for (let i = 0; i < (grp.nodes || []).length; i++) {
        const res = annotateNode(grp.nodes[i]);
        if (res.keep) annTopics.push(res);
      }

      const annStandalone = [];
      if (grp.standaloneGroup && Array.isArray(grp.standaloneGroup.children)) {
        for (let i = 0; i < grp.standaloneGroup.children.length; i++) {
          const res = annotateNode(grp.standaloneGroup.children[i]);
          if (res.keep) annStandalone.push(res);
        }
      }

      const grpVisibleCount = annTopics.length + annStandalone.length;
      if (grpVisibleCount === 0) return;

      const countSubtreeSelf = (list) => list.reduce(
        (acc, a) => acc + (a.selfMatch ? 1 : 0) + countSubtreeSelf(a.filteredChildren),
        0
      );
      const grpTotalMatching = countSubtreeSelf(annTopics) + countSubtreeSelf(annStandalone);

      if (isAllSubjects) {
        const forceGrpExpand = hasQuery && grpTotalMatching > 0;
        const grpExpanded = forceGrpExpand || expSet.has(grp.key);
        expandableKeys.push(grp.key);
        rows.push({
          rowType: 'group',
          expandKey: grp.key,
          subjectId: grp.subjectId,
          subjectName: grp.subjectName,
          subjectColor: grp.subjectColor,
          count: grpTotalMatching,
          isExpanded: grpExpanded
        });
        if (!grpExpanded) return;
      }

      for (let i = 0; i < annTopics.length; i++) {
        pushAnnotatedNode(annTopics[i], false);
      }

      if (annStandalone.length > 0 && grp.standaloneGroup) {
        const stKey = grp.standaloneGroup.key;
        const forceStExpand = hasQuery && annStandalone.length > 0;
        const stExpanded = forceStExpand || expSet.has(stKey);
        expandableKeys.push(stKey);
        rows.push({
          rowType: 'standalone_group',
          expandKey: stKey,
          subjectId: grp.subjectId,
          subjectName: grp.subjectName,
          subjectColor: grp.subjectColor,
          title: grp.standaloneGroup.title,
          count: annStandalone.length,
          isExpanded: stExpanded
        });
        if (stExpanded) {
          for (let i = 0; i < annStandalone.length; i++) {
            pushAnnotatedNode(annStandalone[i], true);
          }
        }
      }
    });

    return { rows, candidates, expandableKeys, matchCount };
  }

  // ================= TWO-WAY SMART SYNC =================
  function goalMatchesSyncTarget(link, resolved, opts) {
    if (!opts) return true;
    const { subjectId, nodeId, examId } = opts;
    if (!subjectId && !nodeId && !examId) return true;

    if (examId) {
      if (link.examId === examId || resolved?.examId === examId) return true;
      if (nodeId && link.nodeId === nodeId) return true;
    }
    if (nodeId) {
      if (link.nodeId === nodeId) return true;
      // Allow parent topic / exam_set goals in same subject to auto-complete on rollup
      if (link.type === 'mastery_node' && (!subjectId || link.subjectId === subjectId)) {
        return true;
      }
      return false;
    }
    if (subjectId && link.subjectId === subjectId) return true;
    return true;
  }

  function syncGoalsFromProgress(opts = {}) {
    const st = getGlobalState();
    if (!st || !st.goals || typeof st.goals !== 'object') {
      return { updatedDates: [], count: 0, updatedItems: [] };
    }
    if (isSyncingGoals) {
      return { updatedDates: [], count: 0, updatedItems: [] };
    }

    const updatedDatesSet = new Set();
    const updatedItems = [];

    isSyncingGoals = true;
    try {
      const dateKeys = Object.keys(st.goals);
      for (let d = 0; d < dateKeys.length; d++) {
        const iso = dateKeys[d];
        const rawArr = st.goals[iso];
        if (!Array.isArray(rawArr) || rawArr.length === 0) continue;

        let hasAnyLink = false;
        for (let j = 0; j < rawArr.length; j++) {
          if (rawArr[j] && (rawArr[j].link || (Array.isArray(rawArr[j].links) && rawArr[j].links.length > 0))) {
            hasAnyLink = true;
            break;
          }
        }
        if (!hasAnyLink) continue;

        const goals = normalizeGoalsForDate(iso);
        for (let idx = 0; idx < goals.length; idx++) {
          const g = goals[idx];
          const links = getGoalLinks(g);
          if (!g || g.done || !links.length) continue;

          const resolvedList = links.map(l => ({ link: l, resolved: resolveGoalLinkState(l) }));
          const allDone = resolvedList.every(x => x.resolved && x.resolved.exists && x.resolved.isCompleted);
          if (!allDone) continue;
          const anyMatches = resolvedList.some(x => goalMatchesSyncTarget(x.link, x.resolved, opts));
          if (!anyMatches) continue;

          g.done = true;
          if (g.id) dismissedFeedbackKeys.delete(`${iso}|${g.id}`);
          updatedDatesSet.add(iso);
          updatedItems.push({
            isoDate: iso,
            index: idx,
            goalId: g.id,
            title: g.text || resolvedList[0].resolved.title
          });
        }
      }

      if (updatedItems.length > 0 && !opts.skipSave) {
        callSaveState();
      }
    } finally {
      isSyncingGoals = false;
    }

    return {
      updatedDates: Array.from(updatedDatesSet),
      count: updatedItems.length,
      updatedItems
    };
  }

  function getSmartFeedbackPrompt(isoDate, idx) {
    const st = getGlobalState();
    const rawList = st?.goals?.[isoDate];
    if (!Array.isArray(rawList)) return null;
    const i = Number(idx);
    if (!Number.isInteger(i) || i < 0 || i >= rawList.length) return null;

    const rawGoal = rawList[i];
    const links = getGoalLinks(rawGoal);
    if (!rawGoal || !rawGoal.done || !links.length) return null;

    const goalId = rawGoal.id || `idx_${i}`;
    if (dismissedFeedbackKeys.has(`${isoDate}|${goalId}`)) return null;

    let resolved = null;
    let targetLinkIdx = 0;
    for (let k = 0; k < links.length; k++) {
      const r = resolveGoalLinkState(links[k]);
      if (r && r.exists && !r.isCompleted) {
        resolved = r;
        targetLinkIdx = k;
        break;
      }
    }
    if (!resolved) return null;

    if (resolved.nodeKind === 'exam') {
      return {
        kind: 'exam',
        isoDate,
        idx: i,
        linkIdx: targetLinkIdx,
        goalId,
        title: resolved.title,
        subjectId: resolved.subjectId,
        nodeId: resolved.nodeId,
        examId: resolved.examId,
        actions: [
          { key: 'grade_now', label: '📝 Chấm điểm ngay' },
          { key: 'mark_pending', label: '⏳ Chờ chấm' }
        ]
      };
    }

    if (resolved.nodeKind === 'topic') {
      return {
        kind: 'topic',
        isoDate,
        idx: i,
        linkIdx: targetLinkIdx,
        goalId,
        title: resolved.title,
        subjectId: resolved.subjectId,
        nodeId: resolved.nodeId,
        examId: '',
        actions: [
          { key: 'level_1', label: 'Còn yếu', level: 1 },
          { key: 'level_2', label: 'Tạm ổn', level: 2 },
          { key: 'level_3', label: '★ Vững', level: 3 }
        ]
      };
    }

    return null;
  }

  function markLinkedExamAsPending(resolved, opts = {}) {
    const st = getGlobalState();
    if (!st) return { ok: false };
    if (!Array.isArray(st.exams)) st.exams = [];

    const M = root?.StudyOSMastery;
    let targetExam = resolved.examId
      ? st.exams.find(e => e && e.id === resolved.examId)
      : null;

    if (!targetExam && resolved.nodeId && M && typeof M.findNode === 'function') {
      const hit = M.findNode(resolved.nodeId, resolved.subjectId || undefined);
      if (hit && typeof M.getLinkedExam === 'function') {
        targetExam = M.getLinkedExam(hit.node);
      }
    }

    if (targetExam) {
      targetExam.pending = true;
      targetExam.totalScore = null;
      targetExam.updatedAt = Date.now();
      if (!opts.skipSave) callSaveState();
      if (typeof root.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
        root.dispatchEvent(new CustomEvent('studyos:exam-saved', {
          detail: { exam: targetExam, prevPending: false, source: 'goals-feedback' }
        }));
      }
      return { ok: true, exam: targetExam };
    }

    if (resolved.nodeId && M && typeof M.resolveExamContext === 'function') {
      const ctx = M.resolveExamContext(resolved.subjectId, resolved.nodeId);
      if (ctx) {
        if (ctx.setNode && ctx.setNode.nodeKind === 'exam_set' && !ctx.setNode.examCategoryId && typeof M.ensureExamCategoryForNode === 'function') {
          M.ensureExamCategoryForNode(ctx.subject.id, ctx.setNode.id, { skipSave: true });
        }
        const refreshedCtx = M.resolveExamContext(resolved.subjectId, resolved.nodeId) || ctx;
        const todayStr = (typeof formatDateISO === 'function')
          ? formatDateISO(new Date())
          : new Date().toISOString().slice(0, 10);

        const newExam = {
          id: safeUid('ex'),
          subject: refreshedCtx.examSubject,
          categoryId: refreshedCtx.categoryId,
          name: refreshedCtx.displayName || resolved.title || 'Đề thi',
          date: todayStr,
          duration: refreshedCtx.duration || 50,
          pending: true,
          estimatedScore: null,
          totalScore: null,
          maxScore: refreshedCtx.maxScore || (refreshedCtx.examSubject === 'hsg' ? 20 : 10),
          scoring: null,
          topics: '',
          reasons: [],
          mistakes: '',
          comment: '',
          masteryRef: {
            subjectId: refreshedCtx.subject.id,
            nodeId: refreshedCtx.node.id,
            setNodeId: refreshedCtx.setNode ? refreshedCtx.setNode.id : ''
          },
          createdAt: Date.now(),
          updatedAt: Date.now()
        };
        if (refreshedCtx.node.hsgSyncRef) {
          newExam.hsgSyncRef = { ...refreshedCtx.node.hsgSyncRef };
        }
        st.exams.push(newExam);
        if (!opts.skipSave) callSaveState();
        if (typeof root.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
          root.dispatchEvent(new CustomEvent('studyos:exam-saved', {
            detail: { exam: newExam, source: 'goals-feedback' }
          }));
        }
        return { ok: true, exam: newExam };
      }
    }

    return { ok: false };
  }

  function applyQuickFeedbackAction(isoDate, idx, action, opts = {}) {
    const goals = normalizeGoalsForDate(isoDate);
    const i = Number(idx);
    if (!Number.isInteger(i) || i < 0 || i >= goals.length) return { ok: false };
    const goal = goals[i];
    const links = getGoalLinks(goal);
    if (!goal || !links.length) return { ok: false };

    const goalKey = `${isoDate}|${goal.id || `idx_${i}`}`;
    if (action === 'dismiss') {
      dismissedFeedbackKeys.add(goalKey);
      return { ok: true, dismissed: true };
    }

    let targetLinkIdx = 0;
    let resolved = null;
    for (let k = 0; k < links.length; k++) {
      const r = resolveGoalLinkState(links[k]);
      if (r && r.exists && !r.isCompleted) {
        resolved = r;
        targetLinkIdx = k;
        break;
      }
    }
    if (!resolved) resolved = resolveGoalLinkState(links[0]);
    if (!resolved || !resolved.exists) return { ok: false };

    if (action === 'grade_now') {
      dismissedFeedbackKeys.add(goalKey);
      triggerGoalLinkAction(isoDate, i, 'grade', targetLinkIdx);
      return { ok: true, action: 'grade_now' };
    }

    if (action === 'mark_pending') {
      dismissedFeedbackKeys.add(goalKey);
      const res = markLinkedExamAsPending(resolved, opts);
      if (res.ok) safeToast(`Đã chuyển "${resolved.title}" sang Chờ chấm.`, { type: 'info' });
      return res;
    }

    if (action === 'level_1' || action === 'level_2' || action === 'level_3') {
      const lvl = Number(action.split('_')[1]);
      const M = root?.StudyOSMastery;
      if (!M || !resolved.nodeId) return { ok: false };
      const found = M.findNode(resolved.nodeId, resolved.subjectId || undefined);
      if (!found) return { ok: false };

      const hasSubs = Array.isArray(found.node.subtopics) && found.node.subtopics.length > 0;
      let res;
      if (hasSubs && typeof M.setSubtreeLevel === 'function') {
        res = M.setSubtreeLevel(found.subject.id, found.node.id, lvl, {
          source: 'goals-feedback',
          skipSave: Boolean(opts.skipSave)
        });
      } else if (typeof M.setNodeLevel === 'function') {
        res = M.setNodeLevel(found.subject.id, found.node.id, lvl, {
          source: 'goals-feedback',
          skipSave: Boolean(opts.skipSave)
        });
      }

      if (res && res.ok) {
        if (lvl < 3) dismissedFeedbackKeys.add(goalKey);
        const lbls = { 1: 'Còn yếu', 2: 'Tạm ổn', 3: 'Vững' };
        safeToast(`Đã cập nhật "${resolved.title}" → ${lbls[lvl]}.`, {
          type: lvl === 3 ? 'success' : 'info'
        });
        return { ok: true, action, level: lvl };
      }
    }

    return { ok: false };
  }

  // ================= 1-TAP QUICK ACTIONS =================
  function triggerLinkItemAction(linkObj, actionType) {
    const resolved = resolveGoalLinkState(linkObj);
    if (!resolved || !resolved.exists) {
      safeToast('Đối tượng liên kết đã bị xóa hoặc gỡ.', { type: 'warn' });
      return false;
    }

    const st = getGlobalState();
    const exams = Array.isArray(st?.exams) ? st.exams : [];

    if (actionType === 'focus') {
      if (resolved.nodeId && typeof root?.startFocusForMasteryNode === 'function') {
        root.startFocusForMasteryNode(resolved.subjectId, resolved.nodeId);
        return true;
      }
      if (resolved.examId && typeof root?.startFocusForStandaloneExam === 'function') {
        const ex = exams.find(e => e && e.id === resolved.examId);
        root.startFocusForStandaloneExam({
          examId: resolved.examId,
          name: ex?.name || resolved.title,
          subject: ex?.subject || resolved.subjectId
        });
        return true;
      }
      if (typeof root?.switchTab === 'function') {
        root.switchTab('pomodoro');
        return true;
      }
      return false;
    }

    if (actionType === 'timer') {
      if (resolved.nodeId && typeof root?.startExamTimerForMasteryNode === 'function') {
        root.startExamTimerForMasteryNode(resolved.subjectId, resolved.nodeId);
        return true;
      }
      if (resolved.examId && typeof root?.startStandaloneExamTimer === 'function') {
        const ex = exams.find(e => e && e.id === resolved.examId);
        root.startStandaloneExamTimer({
          subject: ex?.subject || resolved.subjectId,
          name: ex?.name || resolved.title,
          duration: ex?.duration
        });
        return true;
      }
      return false;
    }

    if (actionType === 'grade') {
      if (resolved.nodeId && typeof root?.openGradeModalForMasteryExamNode === 'function') {
        root.openGradeModalForMasteryExamNode(resolved.subjectId, resolved.nodeId);
        return true;
      }
      if (resolved.examId && typeof root?.openExamModal === 'function') {
        const ex = exams.find(e => e && e.id === resolved.examId);
        if (ex) {
          root.openExamModal(ex, { autoGrade: Boolean(ex.pending) });
          return true;
        }
      }
      if (typeof root?.openExamModal === 'function') {
        root.openExamModal(null, { subject: resolved.subjectId, name: resolved.title });
        return true;
      }
      return false;
    }

    if (actionType === 'open') {
      if (resolved.nodeKind === 'exam' && resolved.examId && typeof root?.openExamDetailModal === 'function') {
        root.openExamDetailModal(resolved.examId);
        return true;
      }
      if (resolved.nodeId && typeof root?.jumpToMasteryNode === 'function') {
        root.jumpToMasteryNode(resolved.subjectId, resolved.nodeId, { expandSelf: true });
        return true;
      }
      if (resolved.examId && typeof root?.openExamDetailModal === 'function') {
        root.openExamDetailModal(resolved.examId);
        return true;
      }
      if (typeof root?.openMasteryHistoryView === 'function') {
        root.openMasteryHistoryView();
        return true;
      }
      return false;
    }

    return false;
  }

  function triggerGoalLinkAction(isoDate, idx, actionType, linkIdx = 0) {
    const goals = normalizeGoalsForDate(isoDate);
    const goal = goals[Number(idx)];
    const links = getGoalLinks(goal);
    if (!goal || !links.length) return false;
    const targetLink = links[Number(linkIdx) || 0] || links[0];
    return triggerLinkItemAction(targetLink, actionType);
  }

  // ================= HTML RENDER HELPERS (TODAY & CALENDAR) =================
  function getKindIcon(nodeKind) {
    if (nodeKind === 'exam') return '📝';
    if (nodeKind === 'exam_set') return '🗂';
    return '📚';
  }

  function renderGoalLinkChipHtml(isoDate, idx, linkOrLinks, opts = {}) {
    const list = Array.isArray(linkOrLinks)
      ? normalizeLinkList(linkOrLinks, MAX_LINKS_PER_GOAL)
      : (linkOrLinks ? normalizeLinkList([linkOrLinks], MAX_LINKS_PER_GOAL) : []);
    if (!list.length) return '';

    const scope = opts.scope === 'calendar' ? 'calendar' : 'today';

    if (scope === 'calendar') {
      const visible = list.slice(0, 2);
      const overflow = list.length - visible.length;
      const rows = visible.map((lnk, lIdx) => {
        const resolved = resolveGoalLinkState(lnk);
        if (!resolved) return '';
        const subColor = safeEscapeHtml(resolved.subjectColor || '#9f85f7');
        const title = safeEscapeHtml(resolved.title || '');
        const status = safeEscapeHtml(resolved.statusLabel || '');
        const icon = getKindIcon(resolved.nodeKind);
        const quickAct = resolved.canGrade && !resolved.isCompleted
          ? 'grade'
          : (resolved.exists ? 'open' : '');
        const quickTitle = quickAct === 'grade' ? 'Chấm điểm đề này' : 'Mở đối tượng liên kết';
        return `
          <div class="cal-goal-link-mini ${resolved.exists ? '' : 'is-missing'}"
               style="--gl-accent:${subColor};"
               title="${safeEscapeHtml(`${resolved.subjectName}: ${resolved.title} (${resolved.statusLabel})`)}">
            <span class="cal-goal-link-dot"></span>
            <button type="button" class="cal-goal-link-name"
                    ${quickAct ? `data-goal-act="${isoDate}|${idx}|${quickAct}|${lIdx}"` : `data-goal-link-pick="${isoDate}|${idx}"`}
                    title="${quickTitle}">
              <span class="cal-goal-link-text">${icon} ${title}</span>
            </button>
            <span class="goal-link-status is-${resolved.badgeTone}">${status}</span>
            <button type="button" class="goal-act-unlink is-mini" data-goal-unlink="${isoDate}|${idx}|${lIdx}" title="Gỡ liên kết">×</button>
          </div>`;
      }).join('');
      const moreHtml = overflow > 0
        ? `<button type="button" class="cal-goal-link-more" data-goal-link-pick="${isoDate}|${idx}" title="Xem thêm ${overflow} mục liên kết">+${overflow} mục nữa</button>`
        : '';
      return rows + moreHtml;
    }

    return list.map((lnk, lIdx) => {
      const resolved = resolveGoalLinkState(lnk);
      if (!resolved) return '';
      const subColor = safeEscapeHtml(resolved.subjectColor || '#9f85f7');
      const title = safeEscapeHtml(resolved.title || '');
      const status = safeEscapeHtml(resolved.statusLabel || '');
      const icon = getKindIcon(resolved.nodeKind);
      return `
        <div class="goal-link-row ${resolved.exists ? '' : 'is-missing'}" style="--gl-accent:${subColor};">
          <div class="goal-link-pill" title="${safeEscapeHtml(`${resolved.subjectName}: ${resolved.title}`)}">
            <span class="goal-link-dot"></span>
            <span class="goal-link-sub">${safeEscapeHtml(resolved.subjectName)}</span>
            <span class="goal-link-sep">·</span>
            <span class="goal-link-title">${icon} ${title}</span>
          </div>
          <span class="goal-link-status is-${resolved.badgeTone}">${status}</span>
          <div class="goal-link-actions">
            ${resolved.canFocus ? `<button type="button" class="goal-act-btn is-focus" data-goal-act="${isoDate}|${idx}|focus|${lIdx}" title="Bắt đầu Focus vào mục này">▶ Focus</button>` : ''}
            ${resolved.canExamTimer ? `<button type="button" class="goal-act-btn is-timer" data-goal-act="${isoDate}|${idx}|timer|${lIdx}" title="Bấm giờ Thi thật">⏱ Thi</button>` : ''}
            ${resolved.canGrade ? `<button type="button" class="goal-act-btn is-grade" data-goal-act="${isoDate}|${idx}|grade|${lIdx}" title="Chấm / Sửa điểm đề">📝 Chấm</button>` : ''}
            ${resolved.exists ? `<button type="button" class="goal-act-btn is-open" data-goal-act="${isoDate}|${idx}|open|${lIdx}" title="Mở vị trí trong Chuyên đề / Chi tiết đề">↗ Mở</button>` : ''}
            <button type="button" class="goal-act-unlink" data-goal-unlink="${isoDate}|${idx}|${lIdx}" title="Gỡ liên kết" aria-label="Gỡ liên kết">×</button>
          </div>
        </div>`;
    }).join('');
  }

  function renderStaticLinkChipsHtml(links, opts = {}) {
    const list = normalizeLinkList(links, MAX_LINKS_PER_TASK);
    if (!list.length) return '';
    const removable = Boolean(opts.removable);
    const interactive = Boolean(opts.interactive);
    const showActions = Boolean(opts.showActions);

    return list.map((lnk, idx) => {
      const resolved = resolveGoalLinkState(lnk) || {
        exists: false,
        title: lnk.titleSnapshot || 'Mục liên kết',
        subjectName: getSubjectMeta(lnk.subjectId).name,
        subjectColor: lnk.subjectColor || getSubjectMeta(lnk.subjectId).color,
        nodeKind: lnk.nodeKind || 'topic',
        statusLabel: '',
        badgeTone: 'neutral',
        canFocus: false,
        canExamTimer: false
      };
      const subColor = safeEscapeHtml(resolved.subjectColor || '#9f85f7');
      const icon = getKindIcon(resolved.nodeKind);
      const title = safeEscapeHtml(resolved.title || '');
      const subName = safeEscapeHtml(resolved.subjectName || '');

      if (interactive) {
        return `
          <div class="gl-static-chip is-interactive ${resolved.exists ? '' : 'is-missing'}"
               style="--gl-accent:${subColor};"
               title="${safeEscapeHtml(`${resolved.subjectName}: ${resolved.title}${resolved.statusLabel ? ` (${resolved.statusLabel})` : ''}`)}">
            <button type="button" class="gl-static-chip-main" data-task-link-open="${idx}">
              <span class="goal-link-dot"></span>
              <span class="gl-static-chip-sub">${subName}</span>
              <span class="gl-static-chip-title">${icon} ${title}</span>
              ${resolved.statusLabel ? `<span class="goal-link-status is-${resolved.badgeTone}">${safeEscapeHtml(resolved.statusLabel)}</span>` : ''}
            </button>
            ${showActions && resolved.exists ? `
              <div class="gl-static-chip-acts">
                ${resolved.canFocus ? `<button type="button" class="gl-static-act-btn" data-task-link-act="${idx}|focus" title="Focus mục này">▶</button>` : ''}
                ${resolved.canExamTimer ? `<button type="button" class="gl-static-act-btn" data-task-link-act="${idx}|timer" title="Thi thật đề này">⏱</button>` : ''}
              </div>
            ` : ''}
          </div>`;
      }

      return `
        <span class="gl-static-chip ${resolved.exists ? '' : 'is-missing'}"
              style="--gl-accent:${subColor};"
              title="${safeEscapeHtml(`${resolved.subjectName}: ${resolved.title}`)}">
          <span class="goal-link-dot"></span>
          <span class="gl-static-chip-sub">${subName}</span>
          <span class="gl-static-chip-title">${icon} ${title}</span>
          ${removable ? `<button type="button" class="gl-static-chip-rm" data-remove-task-link="${idx}" title="Gỡ mục này" aria-label="Gỡ mục này">×</button>` : ''}
        </span>`;
    }).join('');
  }

  function renderGoalFeedbackHtml(isoDate, idx, opts = {}) {
    const prompt = getSmartFeedbackPrompt(isoDate, idx);
    if (!prompt) return '';
    const isCal = opts.scope === 'calendar';
    const headline = prompt.kind === 'exam'
      ? `Xong mục tiêu! Cập nhật "${safeEscapeHtml(prompt.title)}"?`
      : `Xong mục tiêu! Đánh giá "${safeEscapeHtml(prompt.title)}"?`;

    return `
      <div class="goal-feedback-bar ${isCal ? 'is-cal' : ''}">
        <span class="goal-fb-text">${headline}</span>
        <div class="goal-fb-actions">
          ${prompt.actions.map(a => `
            <button type="button" class="goal-fb-btn ${a.key === 'level_3' || a.key === 'grade_now' ? 'is-primary' : ''}"
                    data-goal-fb="${isoDate}|${idx}|${a.key}">${safeEscapeHtml(a.label)}</button>
          `).join('')}
          <button type="button" class="goal-fb-dismiss" data-goal-fb="${isoDate}|${idx}|dismiss">Bỏ qua</button>
        </div>
      </div>`;
  }

  // ================= MODAL #modal-goal-link-picker (SHARED MULTI-SELECT + DRAG) =================
  function setPickerCandidateSelected(candidate, shouldSelect) {
    if (!candidate || !candidate.link) return false;
    const key = getLinkKey(candidate.link);
    if (!key) return false;
    if (shouldSelect) {
      if (!pickerState.selectedMap.has(key)) {
        const cap = pickerState.maxSelect || (pickerState.mode === 'task' ? MAX_LINKS_PER_TASK : MAX_LINKS_PER_GOAL);
        if (pickerState.selectedMap.size >= cap) {
          return false;
        }
        pickerState.selectedMap.set(key, candidate.link);
      }
      return true;
    } else {
      pickerState.selectedMap.delete(key);
      return true;
    }
  }

  function updatePickerRowSelectionDom(rowEl, isSelected) {
    if (!rowEl) return;
    rowEl.classList.toggle('is-selected', isSelected);
    rowEl.setAttribute('aria-selected', isSelected ? 'true' : 'false');
    const chk = rowEl.querySelector('.glp-drag-check');
    if (chk) {
      chk.classList.toggle('checked', isSelected);
      chk.textContent = isSelected ? '✓' : '';
      chk.setAttribute('aria-checked', isSelected ? 'true' : 'false');
    }
  }

  function renderPickerSelectionFooter() {
    const countEl = document.getElementById('glp-sel-count');
    const clearSelBtn = document.getElementById('btn-glp-clear-sel');
    const actionsWrap = document.getElementById('glp-footer-actions');
    const count = pickerState.selectedMap.size;

    if (countEl) {
      countEl.textContent = count > 0 ? `Đã chọn ${count} mục` : 'Chưa chọn mục nào';
      countEl.classList.toggle('has-sel', count > 0);
    }
    if (clearSelBtn) {
      clearSelBtn.classList.toggle('hidden', count === 0);
    }
    if (!actionsWrap) return;

    if (pickerState.mode === 'task') {
      actionsWrap.innerHTML = `
        <button type="button" class="btn-ghost btn-sm" data-close-modal="modal-goal-link-picker">Hủy</button>
        <button type="button" class="btn-primary btn-sm" id="btn-glp-confirm-task">
          ${count > 0 ? `Gắn ${count} mục vào nhiệm vụ` : 'Lưu (không gắn mục nào)'}
        </button>`;
      return;
    }

    // mode === 'goal'
    const goals = normalizeGoalsForDate(pickerState.isoDate);
    const curGoal = goals[pickerState.goalIdx] || null;
    const hadLinks = getGoalLinks(curGoal).length > 0;

    if (count === 0) {
      actionsWrap.innerHTML = `
        ${hadLinks ? `<button type="button" class="btn-danger-ghost btn-sm" id="btn-glp-unlink">✕ Gỡ liên kết hiện tại</button>` : ''}
        <button type="button" class="btn-ghost btn-sm" data-close-modal="modal-goal-link-picker">Đóng</button>`;
      return;
    }

    if (count === 1) {
      actionsWrap.innerHTML = `
        <button type="button" class="btn-ghost btn-sm" data-close-modal="modal-goal-link-picker">Đóng</button>
        <button type="button" class="btn-primary btn-sm" id="btn-glp-confirm-merge">Gắn vào mục tiêu</button>`;
      return;
    }

    // count >= 2: show both Merge and Split options
    const emptySlots = goals.filter((g, gIdx) =>
      gIdx !== pickerState.goalIdx && !(g.text || '').trim() && getGoalLinks(g).length === 0 && !g.done
    ).length;
    const canAddSlots = Math.max(0, MAX_DAILY_GOALS - goals.length);
    const maxSplitFit = 1 + emptySlots + canAddSlots;
    const splitWarn = count > maxSplitFit ? ` (tối đa ${maxSplitFit}/${count})` : '';

    actionsWrap.innerHTML = `
      <button type="button" class="btn-ghost btn-sm" id="btn-glp-confirm-merge" title="Gộp tất cả ${count} mục vào chung 1 dòng mục tiêu này">
        Gộp vào 1 mục tiêu
      </button>
      <button type="button" class="btn-primary btn-sm" id="btn-glp-confirm-split" title="Tách mỗi mục thành 1 dòng mục tiêu riêng (tối đa ${MAX_DAILY_GOALS} dòng/ngày)">
        Tách thành ${Math.min(count, maxSplitFit)} dòng${splitWarn}
      </button>`;
  }

  function finishPickerDrag() {
    if (!pickerState.dragActive) return;
    pickerState.dragActive = false;
    pickerState.dragPointerId = null;
    const listEl = document.getElementById('glp-candidates-list');
    if (listEl) listEl.classList.remove('is-dragging');
    setTimeout(() => { pickerState.suppressNextClick = false; }, 60);
  }

  function injectPickerModal() {
    if (typeof document === 'undefined' || !document.body) return null;
    let modal = document.getElementById('modal-goal-link-picker');
    if (modal) return modal;

    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <div class="modal-backdrop hidden" id="modal-goal-link-picker">
        <div class="modal-box modal-lg glp-modal-box">
          <div class="modal-header">
            <div>
              <h2 id="glp-modal-title">Gắn Chuyên đề / Đề thi</h2>
              <div class="glp-subtitle" id="glp-subtitle">Kéo trên cột ô vuông để chọn nhanh nhiều mục hoặc Shift+Click</div>
            </div>
            <button type="button" class="btn-icon" id="btn-close-goal-link-picker" data-close-modal="modal-goal-link-picker" title="Đóng">✕</button>
          </div>
          <div class="modal-body glp-modal-body">
            <div class="glp-search-row">
              <input type="text" id="glp-search-input" class="glp-search-input"
                     autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"
                     placeholder="Tìm chuyên đề, dạng bài, bộ đề hoặc đề thi..." />
              <button type="button" class="btn-ghost btn-sm hidden" id="glp-clear-search">Xóa</button>
            </div>
            <div class="glp-filters-bar">
              <div class="glp-chip-group glp-subject-tabs" id="glp-subject-filters"></div>
              <div class="glp-utility-row">
                <div class="glp-chip-group glp-status-tabs" id="glp-status-filters">
                  <button type="button" class="glp-chip glp-chip-sm active" data-glp-status="all">Tất cả</button>
                  <button type="button" class="glp-chip glp-chip-sm" data-glp-status="pending_weak">Chưa làm &amp; Yếu</button>
                </div>
                <div class="glp-tree-btns">
                  <button type="button" class="glp-bulk-btn" id="btn-glp-expand-all" title="Mở rộng toàn bộ nhánh đang lọc">Mở hết</button>
                  <button type="button" class="glp-bulk-btn" id="btn-glp-collapse-all" title="Thu gọn các nhánh con">Thu gọn</button>
                </div>
              </div>
            </div>
            <div class="glp-bulk-bar">
              <span class="glp-drag-hint">💡 Bấm ▸/▾ bung nhánh · Kéo dọc ⋮⋮ chọn liên tiếp · Shift+Click</span>
              <div class="glp-bulk-btns">
                <button type="button" class="glp-bulk-btn" id="btn-glp-select-all">Chọn tất cả đang hiện</button>
                <button type="button" class="glp-bulk-btn hidden" id="btn-glp-clear-sel">Bỏ chọn</button>
              </div>
            </div>
            <div class="glp-list glp-tree-list" id="glp-candidates-list"></div>
            <div class="glp-footer-row" id="glp-selection-footer">
              <span class="glp-sel-count" id="glp-sel-count">Chưa chọn mục nào</span>
              <div class="glp-footer-actions" id="glp-footer-actions"></div>
            </div>
          </div>
        </div>
      </div>`;

    modal = wrap.firstElementChild;
    document.body.appendChild(modal);

    if (typeof root.hardenVietnameseTextInputs === 'function') {
      root.hardenVietnameseTextInputs(modal);
    }

    const searchInp = document.getElementById('glp-search-input');
    const clearBtn = document.getElementById('glp-clear-search');
    const applySearch = () => {
      pickerState.query = searchInp ? (searchInp.value || '') : '';
      if (clearBtn) clearBtn.classList.toggle('hidden', !pickerState.query.trim());
      renderPickerList();
    };
    if (searchInp) {
      if (typeof root.bindImeSafeInput === 'function') {
        root.bindImeSafeInput(searchInp, applySearch, 120);
      } else {
        searchInp.addEventListener('input', (e) => {
          if (!e.isComposing) applySearch();
        });
        searchInp.addEventListener('compositionend', applySearch);
      }
    }
    clearBtn?.addEventListener('click', () => {
      if (searchInp) searchInp.value = '';
      pickerState.query = '';
      clearBtn.classList.add('hidden');
      renderPickerList();
      searchInp?.focus();
    });

    // Pointer Drag / Sweep-Select on .glp-drag-col (PC & Mobile)
    const listEl = document.getElementById('glp-candidates-list');
    listEl?.addEventListener('mousedown', (e) => {
      if (e.shiftKey && e.target.closest('[data-glp-pick-idx]')) {
        e.preventDefault();
      }
    });
    listEl?.addEventListener('pointerdown', (e) => {
      if (e.target.closest('[data-glp-toggle-key]')) return;
      if (e.shiftKey) return;
      const dragCol = e.target.closest('.glp-drag-col');
      if (!dragCol) return;
      const row = dragCol.closest('[data-glp-pick-idx]');
      if (!row) return;
      const idx = Number(row.dataset.glpPickIdx);
      const candidates = pickerState._lastCandidates || [];
      const cand = candidates[idx];
      if (!cand) return;

      e.preventDefault();
      const key = getLinkKey(cand.link);
      const wasSelected = pickerState.selectedMap.has(key);
      pickerState.dragActive = true;
      pickerState.dragTargetState = !wasSelected;
      pickerState.dragPointerId = e.pointerId;
      pickerState.suppressNextClick = true;
      pickerState.lastAnchorIdx = idx;

      const ok = setPickerCandidateSelected(cand, pickerState.dragTargetState);
      if (!ok && pickerState.dragTargetState) {
        safeToast(`Chỉ chọn tối đa ${pickerState.maxSelect} mục cùng lúc.`, { type: 'info' });
      }
      updatePickerRowSelectionDom(row, pickerState.selectedMap.has(key));
      renderPickerSelectionFooter();
      listEl.classList.add('is-dragging');
    });

    const handlePointerMove = (e) => {
      if (!pickerState.dragActive) return;
      if (pickerState.dragPointerId !== null && e.pointerId !== pickerState.dragPointerId) return;
      const hitEl = document.elementFromPoint(e.clientX, e.clientY);
      const row = hitEl ? hitEl.closest('#glp-candidates-list [data-glp-pick-idx]') : null;
      if (!row) return;
      const idx = Number(row.dataset.glpPickIdx);
      const candidates = pickerState._lastCandidates || [];
      const cand = candidates[idx];
      if (!cand) return;

      const key = getLinkKey(cand.link);
      const isNowSelected = pickerState.selectedMap.has(key);
      if (isNowSelected !== pickerState.dragTargetState) {
        setPickerCandidateSelected(cand, pickerState.dragTargetState);
        updatePickerRowSelectionDom(row, pickerState.selectedMap.has(key));
        renderPickerSelectionFooter();
      }
      pickerState.lastAnchorIdx = idx;
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('pointermove', handlePointerMove, { passive: true });
      window.addEventListener('pointerup', finishPickerDrag);
      window.addEventListener('pointercancel', finishPickerDrag);
    }

    modal.addEventListener('click', (e) => {
      if (e.target === modal || e.target.closest('[data-close-modal="modal-goal-link-picker"]')) {
        closeLinkPicker();
        return;
      }

      const subBtn = e.target.closest('[data-glp-sub]');
      if (subBtn) {
        pickerState.subjectId = subBtn.dataset.glpSub || 'all';
        pickerState.lastAnchorIdx = -1;
        renderPickerFilters();
        renderPickerList({ resetScroll: true });
        return;
      }

      const statusBtn = e.target.closest('[data-glp-status]');
      if (statusBtn) {
        pickerState.statusFilter = statusBtn.dataset.glpStatus === 'pending_weak' ? 'pending_weak' : 'all';
        pickerState.lastAnchorIdx = -1;
        renderPickerFilters();
        renderPickerList({ resetScroll: true });
        return;
      }

      if (e.target.closest('#btn-glp-expand-all')) {
        const groups = pickerState._lastTreeGroups || [];
        const addAllNodeKeys = (nodes) => {
          (nodes || []).forEach(n => {
            if (n.children && n.children.length > 0 && n.expandKey) {
              pickerExpandedKeys.add(n.expandKey);
              addAllNodeKeys(n.children);
            }
          });
        };
        groups.forEach(grp => {
          if (pickerState.subjectId !== 'all' && grp.subjectId !== pickerState.subjectId) return;
          pickerExpandedKeys.add(grp.key);
          addAllNodeKeys(grp.nodes);
          if (grp.standaloneGroup) pickerExpandedKeys.add(grp.standaloneGroup.key);
        });
        renderPickerList();
        return;
      }

      if (e.target.closest('#btn-glp-collapse-all')) {
        const groups = pickerState._lastTreeGroups || [];
        const delAllNodeKeys = (nodes) => {
          (nodes || []).forEach(n => {
            if (n.expandKey) pickerExpandedKeys.delete(n.expandKey);
            if (n.children && n.children.length > 0) delAllNodeKeys(n.children);
          });
        };
        groups.forEach(grp => {
          if (pickerState.subjectId !== 'all' && grp.subjectId !== pickerState.subjectId) return;
          delAllNodeKeys(grp.nodes);
          if (grp.standaloneGroup) pickerExpandedKeys.delete(grp.standaloneGroup.key);
        });
        pickerState.lastAnchorIdx = -1;
        renderPickerList();
        return;
      }

      // Toggle expand/collapse on tree arrow or group header — NEVER checks checkbox!
      const toggleBtn = e.target.closest('[data-glp-toggle-key]');
      if (toggleBtn) {
        e.stopPropagation();
        const tKey = toggleBtn.dataset.glpToggleKey;
        if (tKey) {
          if (pickerExpandedKeys.has(tKey)) {
            pickerExpandedKeys.delete(tKey);
          } else {
            pickerExpandedKeys.add(tKey);
          }
          pickerState.lastAnchorIdx = -1;
          renderPickerList();
        }
        return;
      }

      if (e.target.closest('#btn-glp-select-all')) {
        const candidates = pickerState._lastCandidates || [];
        let hitCap = false;
        candidates.forEach((cand) => {
          if (!setPickerCandidateSelected(cand, true)) hitCap = true;
        });
        renderPickerList();
        if (hitCap) {
          safeToast(`Đã chọn tối đa ${pickerState.maxSelect} mục.`, { type: 'info' });
        }
        return;
      }

      if (e.target.closest('#btn-glp-clear-sel')) {
        pickerState.selectedMap.clear();
        pickerState.lastAnchorIdx = -1;
        renderPickerList();
        return;
      }

      // Click on candidate row (toggle or Shift+Click range)
      const pickRow = e.target.closest('[data-glp-pick-idx]');
      if (pickRow) {
        if (!e.shiftKey && pickerState.suppressNextClick && e.target.closest('.glp-drag-col')) {
          return;
        }
        const idx = Number(pickRow.dataset.glpPickIdx);
        const candidates = pickerState._lastCandidates || [];
        const picked = candidates[idx];
        if (!picked) return;

        if (e.shiftKey && pickerState.lastAnchorIdx >= 0 && pickerState.lastAnchorIdx < candidates.length) {
          const from = Math.min(pickerState.lastAnchorIdx, idx);
          const to = Math.max(pickerState.lastAnchorIdx, idx);
          const key = getLinkKey(picked.link);
          const targetState = !pickerState.selectedMap.has(key);
          let hitCap = false;
          for (let k = from; k <= to; k++) {
            const c = candidates[k];
            if (!setPickerCandidateSelected(c, targetState)) hitCap = true;
          }
          pickerState.lastAnchorIdx = idx;
          renderPickerList();
          if (hitCap && targetState) {
            safeToast(`Đã chọn tối đa ${pickerState.maxSelect} mục.`, { type: 'info' });
          }
          return;
        }

        const key = getLinkKey(picked.link);
        const nextSel = !pickerState.selectedMap.has(key);
        const ok = setPickerCandidateSelected(picked, nextSel);
        if (!ok && nextSel) {
          safeToast(`Chỉ chọn tối đa ${pickerState.maxSelect} mục cùng lúc.`, { type: 'info' });
          return;
        }
        pickerState.lastAnchorIdx = idx;
        updatePickerRowSelectionDom(pickRow, pickerState.selectedMap.has(key));
        renderPickerSelectionFooter();
        return;
      }

      if (e.target.closest('#btn-glp-confirm-task')) {
        const pickedLinks = Array.from(pickerState.selectedMap.values());
        const cb = pickerState.onConfirm;
        closeLinkPicker();
        if (typeof cb === 'function') cb(pickedLinks);
        return;
      }

      if (e.target.closest('#btn-glp-confirm-merge')) {
        const pickedLinks = Array.from(pickerState.selectedMap.values());
        const res = applyPickedLinksToGoals(pickerState.isoDate, pickerState.goalIdx, pickedLinks, 'merge', { replace: true });
        const cb = pickerState.onChanged;
        closeLinkPicker();
        refreshAllGoalViews();
        if (typeof cb === 'function') cb(res);
        if (res.ok) {
          safeToast(
            pickedLinks.length === 1
              ? `Đã gắn "${pickedLinks[0].titleSnapshot || 'mục'}" vào mục tiêu!`
              : `Đã gộp ${res.appliedCount} mục vào 1 mục tiêu!`,
            { type: 'success' }
          );
        }
        return;
      }

      if (e.target.closest('#btn-glp-confirm-split')) {
        const pickedLinks = Array.from(pickerState.selectedMap.values());
        const res = applyPickedLinksToGoals(pickerState.isoDate, pickerState.goalIdx, pickedLinks, 'split');
        const cb = pickerState.onChanged;
        closeLinkPicker();
        refreshAllGoalViews();
        if (typeof cb === 'function') cb(res);
        if (res.ok) {
          const skipMsg = res.skippedByCapCount > 0
            ? ` (bỏ qua ${res.skippedByCapCount} mục do chạm trần ${MAX_DAILY_GOALS} dòng/ngày)`
            : '';
          safeToast(`Đã tách thành ${res.appliedCount} dòng mục tiêu!${skipMsg}`, {
            type: res.skippedByCapCount > 0 ? 'warn' : 'success'
          });
        }
        return;
      }

      if (e.target.closest('#btn-glp-unlink')) {
        setGoalLinks(pickerState.isoDate, pickerState.goalIdx, []);
        const cb = pickerState.onChanged;
        closeLinkPicker();
        refreshAllGoalViews();
        if (typeof cb === 'function') cb();
        safeToast('Đã gỡ liên kết khỏi mục tiêu.', { type: 'info' });
      }
    });

    return modal;
  }

  function renderPickerFilters() {
    const subWrap = document.getElementById('glp-subject-filters');
    if (subWrap) {
      const subs = getAllSubjectTabs();
      subWrap.innerHTML = [
        `<button type="button" class="glp-chip ${pickerState.subjectId === 'all' ? 'active' : ''}" data-glp-sub="all">Tất cả môn</button>`,
        ...subs.map(s => `
          <button type="button" class="glp-chip ${pickerState.subjectId === s.id ? 'active' : ''}"
                  data-glp-sub="${safeEscapeHtml(s.id)}"
                  style="--glp-sub-color:${safeEscapeHtml(s.color)};">
            <span class="glp-sub-dot"></span>${safeEscapeHtml(s.name)}
          </button>
        `)
      ].join('');
    }
    document.querySelectorAll('#glp-status-filters [data-glp-status]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.glpStatus === pickerState.statusFilter);
    });
  }

  function renderTreeGuidesHtml(depth) {
    const d = Math.max(0, Math.min(3, Number(depth) || 0));
    if (d === 0) return '';
    let html = '<span class="glp-tree-guides" aria-hidden="true">';
    for (let lvl = 1; lvl <= d; lvl++) {
      html += `<span class="glp-guide-seg seg-lvl-${lvl}"></span>`;
    }
    html += '</span>';
    return html;
  }

  function renderPickerList(opts = {}) {
    const listEl = document.getElementById('glp-candidates-list');
    if (!listEl) return;

    const prevScroll = opts.resetScroll ? 0 : listEl.scrollTop;
    const treeGroups = buildPickerTreeBySubject({
      subjectId: pickerState.subjectId
    });
    pickerState._lastTreeGroups = treeGroups;

    const flattened = flattenVisibleTreeNodes(treeGroups, pickerExpandedKeys, {
      query: pickerState.query,
      statusFilter: pickerState.statusFilter,
      subjectId: pickerState.subjectId
    });
    pickerState._lastCandidates = flattened.candidates;
    pickerState._lastExpandableKeys = flattened.expandableKeys;

    if (!flattened.rows.length) {
      const msg = pickerState.query.trim()
        ? `Không tìm thấy mục nào khớp "${safeEscapeHtml(pickerState.query.trim())}".`
        : (pickerState.statusFilter === 'pending_weak'
          ? 'Tuyệt vời! Không có mục nào chưa làm hoặc còn yếu trong bộ lọc này.'
          : 'Không tìm thấy Chuyên đề, Bộ đề hay Đề thi nào.');
      listEl.innerHTML = `<div class="glp-empty">${msg}</div>`;
      renderPickerSelectionFooter();
      return;
    }

    const html = flattened.rows.map(row => {
      if (row.rowType === 'group') {
        const arrow = row.isExpanded ? '▾' : '▸';
        return `
          <button type="button" class="glp-tree-group-head ${row.isExpanded ? 'is-expanded' : ''}"
                  data-glp-toggle-key="${safeEscapeHtml(row.expandKey)}"
                  style="--glp-sub-color:${safeEscapeHtml(row.subjectColor)};"
                  aria-expanded="${row.isExpanded ? 'true' : 'false'}">
            <span class="glp-tree-toggle-icon" aria-hidden="true">${arrow}</span>
            <span class="glp-sub-dot"></span>
            <span class="glp-group-title">${safeEscapeHtml(row.subjectName)}</span>
            <span class="glp-child-count">${row.count}</span>
          </button>`;
      }

      if (row.rowType === 'standalone_group') {
        const arrow = row.isExpanded ? '▾' : '▸';
        return `
          <button type="button" class="glp-tree-standalone-head ${row.isExpanded ? 'is-expanded' : ''}"
                  data-glp-toggle-key="${safeEscapeHtml(row.expandKey)}"
                  style="--glp-sub-color:${safeEscapeHtml(row.subjectColor)};"
                  aria-expanded="${row.isExpanded ? 'true' : 'false'}">
            <span class="glp-tree-toggle-icon" aria-hidden="true">${arrow}</span>
            <span class="glp-group-title">📝 ${safeEscapeHtml(row.title)}</span>
            <span class="glp-child-count">${row.count}</span>
          </button>`;
      }

      const c = row.node;
      const key = getLinkKey(c.link);
      const isSelected = pickerState.selectedMap.has(key);
      const d = Math.max(0, Math.min(3, Number(row.depth) || 0));
      const guidesHtml = renderTreeGuidesHtml(d);
      const toggleHtml = row.hasChildren
        ? `<button type="button" class="glp-tree-toggle ${row.isExpanded ? 'is-expanded' : ''}"
                   data-glp-toggle-key="${safeEscapeHtml(c.expandKey)}"
                   title="${row.isExpanded ? 'Thu gọn nhánh con' : 'Bung nhánh con'}"
                   aria-label="${row.isExpanded ? 'Thu gọn nhánh con' : 'Bung nhánh con'}"
                   aria-expanded="${row.isExpanded ? 'true' : 'false'}">${row.isExpanded ? '▾' : '▸'}</button>`
        : `<span class="glp-tree-toggle-spacer" aria-hidden="true"></span>`;

      const childCountHtml = row.hasChildren
        ? `<span class="glp-child-count" title="${row.visibleChildCount} mục con">${row.visibleChildCount}</span>`
        : '';
      const statusHtml = c.resolved && c.resolved.statusLabel
        ? `<span class="goal-link-status glp-tree-badge is-${c.resolved.badgeTone}">${safeEscapeHtml(c.resolved.statusLabel)}</span>`
        : '';

      const rowClasses = [
        'glp-tree-row',
        `depth-${d}`,
        `kind-${c.nodeKind}`,
        isSelected ? 'is-selected' : '',
        row.selfMatch ? 'is-search-match' : '',
        row.isAncestorOnly ? 'is-ancestor-only' : ''
      ].filter(Boolean).join(' ');

      return `
        <div class="${rowClasses}"
             data-glp-pick-idx="${row.pickIdx}"
             data-glp-depth="${d}"
             role="option" aria-selected="${isSelected ? 'true' : 'false'}"
             style="--glp-depth:${d}; --glp-sub-color:${safeEscapeHtml(c.subjectColor)};">
          <div class="glp-drag-col" title="Nhấn hoặc kéo dọc để chọn liên tiếp">
            <span class="glp-drag-grip" aria-hidden="true">⋮⋮</span>
            <span class="glp-drag-check ${isSelected ? 'checked' : ''}" role="checkbox" aria-checked="${isSelected ? 'true' : 'false'}">${isSelected ? '✓' : ''}</span>
          </div>
          ${guidesHtml}
          ${toggleHtml}
          <div class="glp-tree-main">
            <span class="glp-tree-icon" aria-hidden="true">${getKindIcon(c.nodeKind)}</span>
            <span class="glp-tree-title" title="${safeEscapeHtml(c.parentTrail.length ? c.parentTrail.join(' › ') + ' › ' + c.title : c.title)}">${safeEscapeHtml(c.title)}</span>
            ${childCountHtml}
          </div>
          <div class="glp-tree-right">
            ${statusHtml}
          </div>
        </div>`;
    }).join('');

    listEl.innerHTML = html;
    if (prevScroll > 0) listEl.scrollTop = prevScroll;

    renderPickerSelectionFooter();
  }

  function openMultiLinkPicker(opts = {}) {
    const modal = injectPickerModal();
    if (!modal) return;

    const mode = opts.mode === 'task' ? 'task' : 'goal';
    pickerState.mode = mode;
    pickerState.isoDate = opts.isoDate || '';
    pickerState.goalIdx = Number.isInteger(Number(opts.goalIdx)) ? Number(opts.goalIdx) : -1;
    pickerState.subjectId = (opts.defaultSubjectId && opts.defaultSubjectId !== 'other') ? opts.defaultSubjectId : 'all';
    pickerState.kind = opts.defaultKind || 'all';
    pickerState.statusFilter = 'all';
    pickerState.query = '';
    pickerState.lastAnchorIdx = -1;
    pickerState.dragActive = false;
    pickerState.maxSelect = Number(opts.maxSelect) || (mode === 'task' ? MAX_LINKS_PER_TASK : MAX_LINKS_PER_GOAL);
    pickerState.onChanged = typeof opts.onChanged === 'function' ? opts.onChanged : null;
    pickerState.onConfirm = typeof opts.onConfirm === 'function' ? opts.onConfirm : null;

    pickerState.selectedMap = new Map();
    const initial = normalizeLinkList(opts.initialLinks || [], pickerState.maxSelect);
    initial.forEach(lnk => {
      const k = getLinkKey(lnk);
      if (k) pickerState.selectedMap.set(k, lnk);
    });

    // Smart initial expansion:
    // On first open in session, expand only subject headers so big branches (e.g. 18-exam sets) start collapsed.
    // Always auto-expand ancestors of any pre-selected links so current links are immediately visible.
    const allGroups = buildPickerTreeBySubject({ subjectId: 'all' });
    if (!pickerState.hasInitExpanded) {
      allGroups.forEach(grp => pickerExpandedKeys.add(grp.key));
      pickerState.hasInitExpanded = true;
    }
    if (initial.length > 0) {
      expandAncestorsForLinks(allGroups, initial, pickerExpandedKeys);
    }

    const titleEl = document.getElementById('glp-modal-title');
    if (titleEl) {
      titleEl.textContent = opts.title || (mode === 'task'
        ? 'Chọn Chuyên đề / Đề cho Nhiệm vụ'
        : 'Gắn Chuyên đề / Đề thi vào Mục tiêu');
    }
    const subEl = document.getElementById('glp-subtitle');
    if (subEl) {
      subEl.textContent = opts.subtitle || (mode === 'task'
        ? `Duyệt cây chuyên đề & chọn nhiều mục (tối đa ${pickerState.maxSelect} mục)`
        : 'Bung nhánh ▸/▾ để chọn đề cụ thể · kéo ⋮⋮ để chọn nhiều mục');
    }

    const searchInp = document.getElementById('glp-search-input');
    const clearBtn = document.getElementById('glp-clear-search');
    if (searchInp) searchInp.value = '';
    if (clearBtn) clearBtn.classList.add('hidden');

    renderPickerFilters();
    renderPickerList({ resetScroll: true });

    modal.classList.remove('hidden');
    if (root.StudyOSModalStack && typeof root.StudyOSModalStack.bringToFront === 'function') {
      root.StudyOSModalStack.bringToFront(modal);
    }
    setTimeout(() => searchInp?.focus(), 40);
  }

  function openLinkPicker(isoDate, idx, opts = {}) {
    const goals = normalizeGoalsForDate(isoDate);
    const i = Number(idx);
    if (!Number.isInteger(i) || i < 0 || i >= goals.length) return;
    const curGoal = goals[i];
    const label = (curGoal?.text || '').trim() || `Mục tiêu ${i + 1}`;
    openMultiLinkPicker({
      mode: 'goal',
      isoDate,
      goalIdx: i,
      initialLinks: getGoalLinks(curGoal),
      defaultSubjectId: opts.defaultSubjectId || 'all',
      title: 'Gắn Chuyên đề / Đề thi vào Mục tiêu',
      subtitle: `Gắn cho "${label}" (${isoDate}) — có thể kéo chọn nhiều mục`,
      onChanged: opts.onChanged
    });
  }

  function closeLinkPicker() {
    finishPickerDrag();
    const modal = document.getElementById('modal-goal-link-picker');
    if (modal) {
      if (window.StudyOSModalStack && window.StudyOSModalStack.hideModalSmooth) window.StudyOSModalStack.hideModalSmooth(modal);
      else modal.classList.add('hidden');
    }
    pickerState._lastCandidates = [];
    pickerState._lastTreeGroups = [];
    pickerState._lastExpandableKeys = [];
  }

  // ================= COMPACT CALENDAR PILL & DAY GOALS POPUP =================
  const dayGoalsModalState = {
    isoDate: '',
    suppressRerender: false
  };

  function formatDayModalHeading(isoDate) {
    if (!isoDate) return 'Mục tiêu ngày';
    const parts = String(isoDate).split('-').map(Number);
    if (parts.length === 3 && !parts.some(Number.isNaN)) {
      const d = new Date(parts[0], parts[1] - 1, parts[2]);
      const dayNames = (typeof DAY_NAMES_FULL !== 'undefined' && Array.isArray(DAY_NAMES_FULL))
        ? DAY_NAMES_FULL
        : ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
      const dd = String(parts[2]).padStart(2, '0');
      const mm = String(parts[1]).padStart(2, '0');
      return `${dayNames[d.getDay()]}, ${dd}/${mm}/${parts[0]}`;
    }
    return isoDate;
  }

  function getDateGoalsSummary(isoDate) {
    const st = getGlobalState();
    const rawList = Array.isArray(st?.goals?.[isoDate]) ? st.goals[isoDate] : [];
    const activeGoals = [];
    const colorSet = [];
    const previewLines = [];
    let doneCount = 0;

    for (let i = 0; i < rawList.length; i++) {
      const g = rawList[i];
      if (!g || typeof g !== 'object') continue;
      const text = typeof g.text === 'string' ? g.text.trim() : '';
      const link = normalizeLink(g.link);
      const done = Boolean(g.done);
      if (!text && !link && !done) continue;

      activeGoals.push({ text, link, done });
      if (done) doneCount++;

      const resolved = link ? resolveGoalLinkState(link) : null;
      const label = text || resolved?.title || link?.titleSnapshot || `Mục tiêu ${i + 1}`;
      previewLines.push(`${done ? '✓' : '○'} ${label}`);

      const col = resolved?.subjectColor || link?.subjectColor || '';
      if (col && !colorSet.includes(col) && colorSet.length < 3) {
        colorSet.push(col);
      }
    }

    const activeCount = activeGoals.length;
    const pendingCount = Math.max(0, activeCount - doneCount);
    const allDone = activeCount > 0 && pendingCount === 0;

    return {
      activeCount,
      doneCount,
      pendingCount,
      allDone,
      linkedColors: colorSet,
      tooltip: previewLines.length
        ? previewLines.join('\n')
        : 'Nhấn để thêm mục tiêu cho ngày này'
    };
  }

  function renderCalendarGoalCellHtml(isoDate) {
    const sum = getDateGoalsSummary(isoDate);
    let toneClass = 'is-empty';
    let iconChar = '＋';
    let labelText = 'Mục tiêu';

    if (sum.activeCount > 0) {
      if (sum.allDone) {
        toneClass = 'is-all-done';
        iconChar = '✓';
        labelText = `Xong ${sum.doneCount}/${sum.activeCount}`;
      } else {
        toneClass = 'is-active';
        iconChar = '◔';
        labelText = sum.doneCount > 0
          ? `${sum.doneCount}/${sum.activeCount} mục tiêu`
          : `${sum.pendingCount} mục tiêu`;
      }
    }

    const dotsHtml = sum.linkedColors.length
      ? `<span class="cal-goal-pill-dots" aria-hidden="true">${sum.linkedColors.map(c => `<span class="cal-goal-pill-dot" style="background:${safeEscapeHtml(c)};"></span>`).join('')}</span>`
      : '';

    return `
      <div class="cal-goal-cell is-compact" data-goal-col="${safeEscapeHtml(isoDate)}">
        <button type="button" class="cal-goal-pill ${toneClass}"
                data-goal-open-day="${safeEscapeHtml(isoDate)}"
                title="${safeEscapeHtml(sum.tooltip)}">
          <span class="cal-goal-pill-icon" aria-hidden="true">${iconChar}</span>
          <span class="cal-goal-pill-text">${safeEscapeHtml(labelText)}</span>
          ${dotsHtml}
        </button>
      </div>`;
  }

  function injectDayGoalsModal() {
    if (typeof document === 'undefined' || !document.body) return null;
    let modal = document.getElementById('modal-day-goals');
    if (modal) return modal;

    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <div class="modal-backdrop hidden" id="modal-day-goals">
        <div class="modal-box dg-modal-box">
          <div class="modal-header dg-modal-header">
            <div class="dg-header-title-wrap">
              <h2 id="dg-modal-title">Mục tiêu ngày</h2>
              <div class="dg-modal-sub" id="dg-modal-sub">Nhấn để theo dõi và gắn Chuyên đề / Đề thi</div>
            </div>
            <div class="dg-header-actions">
              <button type="button" class="btn-ghost today-goal-add-btn" id="btn-dg-add-goal">+ Thêm mục tiêu</button>
              <span class="today-goals-max-badge hidden" id="dg-max-badge">Đã đủ 8/8</span>
              <button type="button" class="btn-icon" id="btn-close-day-goals" data-close-modal="modal-day-goals" title="Đóng">✕</button>
            </div>
          </div>
          <div class="modal-body dg-modal-body" id="dg-modal-body"></div>
          <div class="dg-modal-footer">
            <span class="dg-footer-hint">Tự động đồng bộ với Tab Hôm nay</span>
            <div class="dg-footer-actions">
              <button type="button" class="btn-ghost btn-sm hidden" id="btn-dg-goto-today">Mở Hôm nay ↗</button>
              <button type="button" class="btn-ghost btn-sm" data-close-modal="modal-day-goals">Đóng</button>
            </div>
          </div>
        </div>
      </div>`;

    modal = wrap.firstElementChild;
    document.body.appendChild(modal);

    if (typeof root.hardenVietnameseTextInputs === 'function') {
      root.hardenVietnameseTextInputs(modal);
    }

    document.getElementById('btn-dg-add-goal')?.addEventListener('click', () => {
      const iso = dayGoalsModalState.isoDate;
      if (!iso) return;
      const res = addGoalSlot(iso);
      if (!res.ok) {
        safeToast(`Mỗi ngày tối đa ${MAX_DAILY_GOALS} mục tiêu.`, { type: 'info' });
        return;
      }
      renderDayGoalsModal();
      refreshAllGoalViews({ skipDayModal: true });
      const newInp = modal.querySelector(`[data-dg-goal-input="${iso}|${res.index}"]`);
      newInp?.focus();
    });

    document.getElementById('btn-dg-goto-today')?.addEventListener('click', () => {
      closeDayGoalsModal();
      if (typeof root.switchTab === 'function') {
        root.switchTab('today');
      }
    });

    const bodyEl = document.getElementById('dg-modal-body');
    bodyEl?.addEventListener('click', (e) => {
      const toggleBtn = e.target.closest('[data-dg-goal-toggle]');
      if (toggleBtn) {
        const [iso, idxStr] = toggleBtn.dataset.dgGoalToggle.split('|');
        toggleGoalDone(iso, Number(idxStr));
        renderDayGoalsModal();
        refreshAllGoalViews({ skipDayModal: true });
        return;
      }

      const linkBtn = e.target.closest('[data-dg-goal-link]');
      if (linkBtn) {
        const [iso, idxStr] = linkBtn.dataset.dgGoalLink.split('|');
        openLinkPicker(iso, Number(idxStr), {
          onChanged: () => {
            renderDayGoalsModal();
            refreshAllGoalViews({ skipDayModal: true });
          }
        });
        return;
      }

      const actBtn = e.target.closest('[data-goal-act]');
      if (actBtn) {
        const [iso, idxStr, act, linkIdxStr] = actBtn.dataset.goalAct.split('|');
        if (act === 'focus' || act === 'timer' || act === 'open') {
          closeDayGoalsModal();
        }
        triggerGoalLinkAction(iso, Number(idxStr), act, linkIdxStr !== undefined ? Number(linkIdxStr) : 0);
        return;
      }

      const unlinkBtn = e.target.closest('[data-goal-unlink]');
      if (unlinkBtn) {
        const [iso, idxStr, linkIdxStr] = unlinkBtn.dataset.goalUnlink.split('|');
        if (linkIdxStr !== undefined) {
          removeGoalLinkAt(iso, Number(idxStr), Number(linkIdxStr));
        } else {
          setGoalLinks(iso, Number(idxStr), []);
        }
        renderDayGoalsModal();
        refreshAllGoalViews({ skipDayModal: true });
        safeToast('Đã gỡ liên kết khỏi mục tiêu.', { type: 'info' });
        return;
      }

      const fbBtn = e.target.closest('[data-goal-fb]');
      if (fbBtn) {
        const [iso, idxStr, fbKey] = fbBtn.dataset.goalFb.split('|');
        applyQuickFeedbackAction(iso, Number(idxStr), fbKey);
        renderDayGoalsModal();
        refreshAllGoalViews({ skipDayModal: true });
        return;
      }

      const clearBtn = e.target.closest('[data-dg-goal-clear]');
      if (clearBtn) {
        const [iso, idxStr] = clearBtn.dataset.dgGoalClear.split('|');
        const idx = Number(idxStr);
        const goals = normalizeGoalsForDate(iso);
        const curItem = goals[idx];
        const hasAnything = Boolean(curItem && (curItem.text || curItem.done || getGoalLinks(curItem).length > 0 || goals.length > DEFAULT_DAILY_GOALS));
        if (!hasAnything) return;

        const res = removeOrClearGoal(iso, idx);
        if (!res.ok) return;
        renderDayGoalsModal();
        refreshAllGoalViews({ skipDayModal: true });

        const deletedLabel = res.prevGoal.text || res.prevGoal.link?.titleSnapshot || `Mục tiêu ${idx + 1}`;
        safeToast(`Đã xóa mục tiêu "${deletedLabel}".`, {
          type: 'warn',
          durationMs: 5000,
          undoLabel: 'Hoàn tác',
          onUndo: () => {
            restoreGoalSnapshot(iso, res.prevIndex, res.prevGoal, res.wasRemoved);
            renderDayGoalsModal();
            refreshAllGoalViews({ skipDayModal: true });
          }
        });
      }
    });

    bodyEl?.addEventListener('change', (e) => {
      const inp = e.target.closest('[data-dg-goal-input]');
      if (!inp) return;
      const [iso, idxStr] = inp.dataset.dgGoalInput.split('|');
      const i = Number(idxStr);
      const goals = normalizeGoalsForDate(iso);
      const trimmed = inp.value.trim();
      goals[i].text = trimmed;
      const clearBtn = inp.closest('.goal-item')?.querySelector('.goal-clear-btn');
      if (clearBtn) {
        clearBtn.classList.toggle('is-empty', !trimmed && !goals[i].done && getGoalLinks(goals[i]).length === 0 && goals.length <= DEFAULT_DAILY_GOALS);
      }
      dayGoalsModalState.suppressRerender = true;
      try {
        callSaveState();
      } finally {
        dayGoalsModalState.suppressRerender = false;
      }
      refreshAllGoalViews({ skipDayModal: true });
    });

    bodyEl?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.matches('[data-dg-goal-input]')) {
        e.preventDefault();
        e.target.blur();
      }
    });

    modal.addEventListener('click', (e) => {
      if (e.target === modal || e.target.closest('[data-close-modal="modal-day-goals"]')) {
        closeDayGoalsModal();
      }
    });

    return modal;
  }

  function renderDayGoalsModal() {
    const modal = document.getElementById('modal-day-goals');
    const bodyEl = document.getElementById('dg-modal-body');
    const iso = dayGoalsModalState.isoDate;
    if (!modal || !bodyEl || !iso || modal.classList.contains('hidden')) return;

    const goals = normalizeGoalsForDate(iso);
    const sum = getDateGoalsSummary(iso);

    const titleEl = document.getElementById('dg-modal-title');
    if (titleEl) titleEl.textContent = formatDayModalHeading(iso);

    const subEl = document.getElementById('dg-modal-sub');
    if (subEl) {
      subEl.textContent = sum.activeCount > 0
        ? `${sum.doneCount}/${sum.activeCount} mục tiêu đã xong · ${goals.length}/${MAX_DAILY_GOALS} ô`
        : `Chưa có mục tiêu nào · Tối đa ${MAX_DAILY_GOALS} mục tiêu`;
    }

    const addBtn = document.getElementById('btn-dg-add-goal');
    const maxBadge = document.getElementById('dg-max-badge');
    if (addBtn) addBtn.classList.toggle('hidden', goals.length >= MAX_DAILY_GOALS);
    if (maxBadge) maxBadge.classList.toggle('hidden', goals.length < MAX_DAILY_GOALS);

    const todayBtn = document.getElementById('btn-dg-goto-today');
    if (todayBtn) {
      const todayISO = (typeof formatDateISO === 'function')
        ? formatDateISO(new Date())
        : new Date().toISOString().slice(0, 10);
      todayBtn.classList.toggle('hidden', iso !== todayISO);
    }

    bodyEl.innerHTML = `
      <div class="today-goals-list dg-goals-list">
        ${goals.map((g, idx) => {
          const gLinks = getGoalLinks(g);
          const hasLinks = gLinks.length > 0;
          const hasContent = Boolean(g.text || g.done || hasLinks || goals.length > DEFAULT_DAILY_GOALS);
          const chipHtml = hasLinks ? renderGoalLinkChipHtml(iso, idx, gLinks, { scope: 'today' }) : '';
          const fbHtml = renderGoalFeedbackHtml(iso, idx, { scope: 'today' });
          return `
            <div class="goal-item-wrap">
              <div class="goal-item today-goal-row">
                <button type="button" class="goal-check ${g.done ? 'done' : ''}" data-dg-goal-toggle="${safeEscapeHtml(iso)}|${idx}">
                  ${g.done ? '✓' : ''}
                </button>
                <input type="text" class="goal-input ${g.done ? 'done' : ''}"
                       data-dg-goal-input="${safeEscapeHtml(iso)}|${idx}"
                       value="${safeEscapeHtml(g.text)}"
                       placeholder="Mục tiêu quan trọng ${idx + 1}..." />
                <button type="button" class="goal-link-btn ${hasLinks ? 'has-link' : ''}"
                        data-dg-goal-link="${safeEscapeHtml(iso)}|${idx}"
                        title="${hasLinks ? `Đang gắn ${gLinks.length} mục — nhấn để thêm/đổi` : 'Gắn Chuyên đề / Đề thi (có thể chọn nhiều)'}"
                        aria-label="Gắn liên kết">🔗</button>
                <button type="button" class="goal-clear-btn ${hasContent ? '' : 'is-empty'}"
                        data-dg-goal-clear="${safeEscapeHtml(iso)}|${idx}"
                        title="${goals.length > DEFAULT_DAILY_GOALS ? 'Xóa mục tiêu này' : 'Xóa nhanh mục tiêu này'}" aria-label="Xóa mục tiêu">✕</button>
              </div>
              ${chipHtml}
              ${fbHtml}
            </div>`;
        }).join('')}
      </div>`;

    if (typeof root.hardenVietnameseTextInputs === 'function') {
      root.hardenVietnameseTextInputs(bodyEl);
    }
  }

  function openDayGoalsModal(isoDate) {
    if (!isoDate) return;
    const modal = injectDayGoalsModal();
    if (!modal) return;
    dayGoalsModalState.isoDate = isoDate;
    modal.classList.remove('hidden');
    renderDayGoalsModal();
    if (root.StudyOSModalStack && typeof root.StudyOSModalStack.bringToFront === 'function') {
      root.StudyOSModalStack.bringToFront(modal);
    }
    const goals = normalizeGoalsForDate(isoDate);
    const firstEmptyIdx = goals.findIndex(g => !(g.text || '').trim() && getGoalLinks(g).length === 0);
    const focusIdx = firstEmptyIdx !== -1 ? firstEmptyIdx : 0;
    setTimeout(() => {
      modal.querySelector(`[data-dg-goal-input="${isoDate}|${focusIdx}"]`)?.focus();
    }, 40);
  }

  function closeDayGoalsModal() {
    const modal = document.getElementById('modal-day-goals');
    if (modal) modal.classList.add('hidden');
  }

  // ================= VIEW SYNC & GLOBAL LISTENERS =================
  function refreshAllGoalViews(opts = {}) {
    if (typeof document === 'undefined') return;
    if (typeof root?.renderCalendar === 'function') {
      const calActive = document.getElementById('view-calendar')?.classList.contains('active');
      if (calActive) root.renderCalendar({ preservePeek: true });
    }
    if (typeof root?.renderTodayDashboard === 'function') {
      const todayActive = document.getElementById('view-today')?.classList.contains('active');
      if (todayActive) root.renderTodayDashboard();
    }
    if (!opts?.skipDayModal && !dayGoalsModalState.suppressRerender) {
      const dgModal = document.getElementById('modal-day-goals');
      if (dgModal && !dgModal.classList.contains('hidden')) {
        renderDayGoalsModal();
      }
    }
  }

  if (root && typeof root.addEventListener === 'function') {
    root.addEventListener('studyos:exam-saved', (e) => {
      const ex = e?.detail?.exam;
      const res = syncGoalsFromProgress({
        source: 'exam-saved',
        subjectId: ex?.subject,
        nodeId: ex?.masteryRef?.nodeId,
        examId: ex?.id
      });
      if (res.count > 0) {
        safeToast(`✓ Tự động hoàn thành ${res.count} mục tiêu ngày liên kết!`, { type: 'success' });
      }
      refreshAllGoalViews();
    });

    root.addEventListener('studyos:mastery-changed', (e) => {
      if (e?.detail?.kind === 'seconds') return;
      const res = syncGoalsFromProgress({
        source: 'mastery-changed',
        subjectId: e?.detail?.subjectId,
        nodeId: e?.detail?.nodeId
      });
      if (res.count > 0) {
        safeToast(`✓ Tự động hoàn thành ${res.count} mục tiêu ngày liên kết!`, { type: 'success' });
      }
      refreshAllGoalViews();
    });

    root.addEventListener('studyos:synced', () => {
      refreshAllGoalViews();
    });
  }

  const api = {
    DEFAULT_DAILY_GOALS,
    MAX_DAILY_GOALS,
    MAX_LINKS_PER_GOAL,
    MAX_LINKS_PER_TASK,
    genGoalId,
    getLinkKey,
    normalizeLink,
    normalizeLinkList,
    getGoalLinks,
    formatLinksSummaryText,
    normalizeGoalItem,
    normalizeGoalsForDate,
    addGoalSlot,
    removeOrClearGoal,
    restoreGoalSnapshot,
    setGoalLink,
    setGoalLinks,
    addGoalLinks,
    removeGoalLinkAt,
    applyPickedLinksToGoals,
    toggleGoalDone,
    collectLinkCandidates,
    buildPickerTreeBySubject,
    flattenVisibleTreeNodes,
    isItemPendingOrWeak,
    expandAncestorsForLinks,
    resolveGoalLinkState,
    syncGoalsFromProgress,
    getSmartFeedbackPrompt,
    applyQuickFeedbackAction,
    triggerLinkItemAction,
    triggerGoalLinkAction,
    renderGoalLinkChipHtml,
    renderStaticLinkChipsHtml,
    renderGoalFeedbackHtml,
    getDateGoalsSummary,
    renderCalendarGoalCellHtml,
    openDayGoalsModal,
    closeDayGoalsModal,
    renderDayGoalsModal,
    injectPickerModal,
    openMultiLinkPicker,
    openLinkPicker,
    closeLinkPicker,
    refreshAllGoalViews
  };

  if (root) {
    root.StudyOSGoalsLink = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
