/* ============================================================================
   StudyOS 2027 — Mastery Tree 4-Level Core Store & Two-Way Pomodoro Sync Engine
   Exposes: window.StudyOSMastery
============================================================================ */
(function (root) {
  const MAX_DEPTH = 4;
  const SUBJECT_COLORS = ['#8ab4f8', '#fdd663', '#81c995', '#f28b82', '#c58af9', '#4dd0e1', '#ffab91', '#f48fb1'];
  const MASTERY_LEVELS = [
    { val: 0, key: 'none',   label: 'Chưa ôn', weight: 0 },
    { val: 1, key: 'weak',   label: 'Còn yếu', weight: 0.2 },
    { val: 2, key: 'ok',     label: 'Tạm ổn',  weight: 0.6 },
    { val: 3, key: 'strong', label: 'Vững',    weight: 1.0 }
  ];
  const TASK_STATUSES = [
    { key: 'backlog',     label: 'Backlog' },
    { key: 'todo',        label: 'Todo' },
    { key: 'in_progress', label: 'In Progress' },
    { key: 'done',        label: 'Done' },
    { key: 'canceled',    label: 'Canceled' }
  ];
  const VALID_STATUS_SET = new Set(TASK_STATUSES.map(s => s.key));
  const VALID_PRIORITY_SET = new Set(['none', 'low', 'medium', 'high']);
  const VALID_NODE_KINDS = new Set(['topic', 'exam_set', 'exam']);
  const VALID_VIEW_MODES = new Set(['list', 'grid']);
  const VALID_EXAM_SUBJECTS = new Set(['hsg', 'toan', 'ly', 'hoa']);
  const DEFAULT_SUBJECT_TIMES = { hsg: 120, toan: 90, ly: 50, hoa: 50, other: 60 };
  const DEPTH_LABELS = ['Chuyên đề / Sách', 'Chương / Phần', 'Dạng / Bài học', 'Mục nhỏ'];

  const TOPIC_GUARD_RE = /^(?:chuyên\s*đề|vấn\s*đề|chương|bài\s*(?:giảng|học|tập)|dạng|lý\s*thuyết|phương\s*pháp|chủ\s*đề|mục\s*lục|tuần|buổi|phần\s*lý\s*thuyết|tổng\s*hợp\s*kiến\s*thức)(?=$|[\s:.,;\-–—/()0-9])/i;
  const HYBRID_BOOK_TITLE_RE = /(?:sách\s*tư\s*duy\s*giải\s*đề|tư\s*duy\s*giải\s*đề|bí\s*quyết\s*giải\s*đề|hướng\s*dẫn\s*giải\s*đề|chữa\s*đề|phương\s*pháp\s*giải\s*đề)/i;
  const PART_WITH_EXAM_NUM_RE = /^phần\b.*\bđề\s*(?:số\s*)?\d+\b/i;
  const EXAM_LEAF_RE_1 = /^(?:phần\s+[^:–—-]+[:–—-]\s*)?đề\s*(?:số|thi(?:\s*thử)?|luyện(?:\s*tập)?|minh\s*họa|tổng\s*ôn|kiểm\s*tra|ôn\s*tập|giữa\s*k[ìỳ]|cuối\s*k[ìỳ]|hsg|sở|trường|tham\s*khảo|chuẩn|phát\s*triển|thực\s*chiến|tự\s*luyện)?\s*(?:#|số\s*)?\d+\b/i;
  const EXAM_LEAF_RE_2 = /^(?:test|mock(?:\s*exam)?|exam)\s*#?\s*\d+\b/i;
  const EXAM_LEAF_RE_3 = /^đề\s+(?:thi\s*thử|minh\s*họa|giữa\s*k[ìỳ]|cuối\s*k[ìỳ]|sở|trường|tham\s*khảo)(?=$|[\s:.,;\-–—/()])/i;
  const EXAM_SET_NAME_RE = /(?:^bộ\s*\d*\s*đề|(?:^|\s)\d+\s*đề(?=$|[\s:.,;\-–—/()])|thực\s*chiến\s*luyện\s*đề|tuyển\s*tập\s*đề|kho\s*đề|ngân\s*hàng\s*đề|sách\s*luyện\s*đề|bộ\s*đề\s*(?:cuối\s*k[ìỳ]|giữa\s*k[ìỳ]|minh\s*họa|tổng\s*ôn|thi\s*thử))/i;

  const lastSyncedExamSnapshot = new Map();

  function round2(n) {
    return Math.round((Number(n) || 0) * 100) / 100;
  }

  function safeUid() {
    if (typeof uid === 'function') return uid();
    if (root && typeof root.uid === 'function') return root.uid();
    return Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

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

  function callRefreshCategorySelects() {
    if (typeof refreshCategorySelects === 'function') {
      refreshCategorySelects();
    } else if (root && typeof root.refreshCategorySelects === 'function') {
      root.refreshCategorySelects();
    }
  }

  function getSubjectDefaultDuration(subKey) {
    if (typeof SUBJECTS !== 'undefined' && SUBJECTS && SUBJECTS[subKey] && SUBJECTS[subKey].defaultTime) {
      return SUBJECTS[subKey].defaultTime;
    }
    if (root && root.SUBJECTS && root.SUBJECTS[subKey] && root.SUBJECTS[subKey].defaultTime) {
      return root.SUBJECTS[subKey].defaultTime;
    }
    return DEFAULT_SUBJECT_TIMES[subKey] || 50;
  }

  function getDefaultCategoryForExamSubject(subKey, categories) {
    const cats = Array.isArray(categories) ? categories : (getGlobalState()?.examCategories || []);
    if (typeof getDefaultCategoryIdForSubject === 'function') {
      return getDefaultCategoryIdForSubject(subKey, cats);
    }
    if (root && typeof root.getDefaultCategoryIdForSubject === 'function') {
      return root.getDefaultCategoryIdForSubject(subKey, cats);
    }
    if (subKey === 'hsg') {
      const hsgCat = cats.find(c => c && c.id === 'cat_hsg');
      if (hsgCat) return hsgCat.id;
    }
    const tsCat = cats.find(c => c && c.id === 'cat_truong_so');
    return tsCat ? tsCat.id : (cats[0]?.id || '');
  }

  function clampLevel(val) {
    const n = Number(val);
    if (!Number.isFinite(n)) return 0;
    return Math.max(0, Math.min(3, Math.round(n)));
  }

  function inferStatusFromLevel(level) {
    const lvl = clampLevel(level);
    if (lvl === 3) return 'done';
    if (lvl === 1 || lvl === 2) return 'in_progress';
    return 'todo';
  }

  function normalizeStatus(status, fallbackLevel) {
    if (typeof status === 'string' && VALID_STATUS_SET.has(status)) return status;
    return inferStatusFromLevel(fallbackLevel);
  }

  function normalizePriority(priority) {
    return typeof priority === 'string' && VALID_PRIORITY_SET.has(priority) ? priority : 'none';
  }

  function getDefaultMasteryData() {
    const mk = (names) => names.map((name, i) => ({
      id: 'tp_' + Date.now().toString(36) + '_' + i + '_' + Math.random().toString(36).slice(2, 5),
      name,
      level: 0,
      status: 'todo',
      priority: 'none',
      dueDate: '',
      note: '',
      link: '',
      directSeconds: 0,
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

  function normalizeGoal(rawGoal) {
    if (!rawGoal || typeof rawGoal !== 'object') return undefined;
    const rawScore = rawGoal.targetScore;
    const numScore = (rawScore !== null && rawScore !== undefined && rawScore !== '') ? Number(rawScore) : NaN;
    const targetScore = Number.isFinite(numScore) && numScore > 0 ? round2(numScore) : null;
    const rawDeadline = typeof rawGoal.targetDeadline === 'string' ? rawGoal.targetDeadline.trim() : '';
    const targetDeadline = /^\d{4}-\d{2}-\d{2}$/.test(rawDeadline) ? rawDeadline : '';
    const targetNote = typeof rawGoal.targetNote === 'string' ? rawGoal.targetNote.trim().slice(0, 140) : '';
    if (targetScore === null && !targetDeadline && !targetNote) {
      return undefined;
    }
    return {
      targetScore,
      targetDeadline,
      targetNote
    };
  }

  function normalizePaperBundleMeta(raw) {
    if (!raw || typeof raw !== 'object') return undefined;
    const fileName = typeof raw.fileName === 'string' ? raw.fileName.trim().slice(0, 260) : '';
    const fileSize = Math.max(0, Math.round(Number(raw.fileSize) || 0));
    const numPages = Math.max(0, Math.round(Number(raw.numPages) || 0));
    const updatedAt = Math.max(0, Math.round(Number(raw.updatedAt) || Date.now()));
    const rawRanges = Array.isArray(raw.ranges) ? raw.ranges : [];
    const ranges = [];
    for (let i = 0; i < rawRanges.length; i++) {
      const r = rawRanges[i];
      if (!r || typeof r !== 'object') continue;
      let startPage = Math.max(1, Math.round(Number(r.startPage) || 1));
      let endPage = Math.max(startPage, Math.round(Number(r.endPage) || startPage));
      if (numPages > 0) {
        startPage = Math.min(startPage, numPages);
        endPage = Math.min(Math.max(startPage, endPage), numPages);
      }
      const entry = {
        index: Math.max(1, Math.round(Number(r.index) || (i + 1))),
        label: String(r.label || `Đề số ${String(i + 1).padStart(2, '0')}`).trim().slice(0, 140),
        startPage,
        endPage
      };
      if (typeof r.linkedExamNodeId === 'string' && r.linkedExamNodeId.trim()) {
        entry.linkedExamNodeId = r.linkedExamNodeId.trim();
      }
      if (typeof r.linkedExamId === 'string' && r.linkedExamId.trim()) {
        entry.linkedExamId = r.linkedExamId.trim();
      }
      ranges.push(entry);
    }
    if (!fileName && numPages <= 0 && ranges.length === 0) return undefined;
    return {
      fileName: fileName || 'bo-de.pdf',
      fileSize,
      numPages,
      updatedAt,
      ranges
    };
  }

  function normalizeNode(node, depth = 1) {
    const target = (node && typeof node === 'object') ? node : {};
    if (typeof target.id !== 'string' || !target.id.trim()) {
      target.id = (depth === 1 ? 'tp_' : 'st_') + safeUid();
    }
    if (typeof target.name !== 'string') {
      target.name = target.name == null ? '' : String(target.name).trim();
    }
    target.level = clampLevel(target.level);
    target.status = normalizeStatus(target.status, target.level);
    target.priority = normalizePriority(target.priority);
    target.dueDate = typeof target.dueDate === 'string' ? target.dueDate : '';
    target.note = typeof target.note === 'string' ? target.note : '';
    target.link = typeof target.link === 'string' ? target.link : '';
    target.directSeconds = Math.max(0, Number(target.directSeconds) || 0);

    target.nodeKind = VALID_NODE_KINDS.has(target.nodeKind) ? target.nodeKind : 'topic';
    target.examCategoryId = typeof target.examCategoryId === 'string' ? target.examCategoryId : '';
    target.examId = typeof target.examId === 'string' ? target.examId : '';
    target.examDuration = Math.max(0, Math.round(Number(target.examDuration) || 0));
    target.examSubject = typeof target.examSubject === 'string' ? target.examSubject : '';
    target.viewMode = VALID_VIEW_MODES.has(target.viewMode) ? target.viewMode : 'list';

    if (target.hsgSyncRef && typeof target.hsgSyncRef === 'object') {
      const ref = target.hsgSyncRef;
      const cleanRef = {
        source: String(ref.source || 'hsg_exam_sets'),
        setId: String(ref.setId || ''),
        lastSyncedAt: Number(ref.lastSyncedAt) || 0
      };
      if (ref.examId) cleanRef.examId = String(ref.examId);
      if (ref.mode) cleanRef.mode = String(ref.mode);
      if (ref.examPages && typeof ref.examPages === 'object') {
        cleanRef.examPages = { start: Number(ref.examPages.start) || 1, end: Number(ref.examPages.end) || 1 };
      }
      if (ref.answerPages && typeof ref.answerPages === 'object') {
        cleanRef.answerPages = { start: Number(ref.answerPages.start) || 1, end: Number(ref.answerPages.end) || 1 };
      }
      if (ref.pdfFileName) cleanRef.pdfFileName = String(ref.pdfFileName);
      if (Number(ref.totalPdfPages) > 0) cleanRef.totalPdfPages = Number(ref.totalPdfPages);
      target.hsgSyncRef = cleanRef.setId ? cleanRef : undefined;
      if (!target.hsgSyncRef) delete target.hsgSyncRef;
    }
    if (target.scoringTemplate && typeof target.scoringTemplate === 'object' && Array.isArray(target.scoringTemplate.questions)) {
      target.scoringTemplate = {
        presetKey: String(target.scoringTemplate.presetKey || 'custom'),
        maxScore: round2(Number(target.scoringTemplate.maxScore) || 20),
        questions: target.scoringTemplate.questions.map((q, idx) => ({
          num: idx + 1,
          label: String(q?.label || `Câu ${idx + 1}`),
          max: round2(Number(q?.max) || 1)
        }))
      };
    }
    if (target.examMaxScore !== undefined && target.examMaxScore !== null) {
      const mx = Number(target.examMaxScore);
      if (Number.isFinite(mx) && mx > 0) {
        target.examMaxScore = round2(mx);
      } else {
        delete target.examMaxScore;
      }
    }
    if (target.syncToHsg !== undefined) {
      target.syncToHsg = Boolean(target.syncToHsg);
    }
    const cleanBundleMeta = normalizePaperBundleMeta(target.paperBundleMeta);
    if (cleanBundleMeta) {
      target.paperBundleMeta = cleanBundleMeta;
    } else {
      delete target.paperBundleMeta;
    }

    if (depth >= MAX_DEPTH) {
      target.subtopics = [];
    } else if (!Array.isArray(target.subtopics)) {
      target.subtopics = [];
    } else {
      for (let i = target.subtopics.length - 1; i >= 0; i--) {
        if (!target.subtopics[i] || typeof target.subtopics[i] !== 'object') {
          target.subtopics.splice(i, 1);
        }
      }
      for (let i = 0; i < target.subtopics.length; i++) {
        normalizeNode(target.subtopics[i], depth + 1);
      }
    }

    if (target.subtopics.length > 0 && target.nodeKind === 'exam') {
      const hasExamDescendant = target.subtopics.some(c => c && (c.nodeKind === 'exam' || c.nodeKind === 'exam_set'));
      target.nodeKind = hasExamDescendant ? 'exam_set' : 'topic';
    }
    if (depth >= MAX_DEPTH && target.nodeKind === 'exam_set') {
      target.nodeKind = target.examId ? 'exam' : 'topic';
    }

    if (target.nodeKind === 'exam_set') {
      const cleanGoal = normalizeGoal(target.goal);
      if (cleanGoal) target.goal = cleanGoal;
      else delete target.goal;
    } else {
      delete target.goal;
    }

    return target;
  }

  function ensureState() {
    const st = getGlobalState();
    if (!st) return [];
    if (!Array.isArray(st.mastery) || !st.mastery.length) {
      st.mastery = getDefaultMasteryData();
    }
    const examsById = new Map();
    if (Array.isArray(st.exams)) {
      st.exams.forEach(ex => {
        if (ex && ex.id) examsById.set(ex.id, ex);
      });
    }
    st.mastery.forEach((sub, sIdx) => {
      if (!sub || typeof sub !== 'object') return;
      if (typeof sub.id !== 'string' || !sub.id.trim()) sub.id = 'sub_' + safeUid();
      if (typeof sub.name !== 'string' || !sub.name.trim()) sub.name = 'Môn học';
      if (!sub.color) sub.color = SUBJECT_COLORS[sIdx % SUBJECT_COLORS.length];
      const cleanSubGoal = normalizeGoal(sub.goal);
      if (cleanSubGoal) sub.goal = cleanSubGoal;
      else delete sub.goal;
      if (!Array.isArray(sub.topics)) sub.topics = [];
      for (let i = sub.topics.length - 1; i >= 0; i--) {
        if (!sub.topics[i] || typeof sub.topics[i] !== 'object') {
          sub.topics.splice(i, 1);
        }
      }
      for (let i = 0; i < sub.topics.length; i++) {
        normalizeNode(sub.topics[i], 1);
      }
      walkSubject(sub, (n) => {
        if (n.examId && !lastSyncedExamSnapshot.has(n.id)) {
          const ex = examsById.get(n.examId);
          if (ex) {
            lastSyncedExamSnapshot.set(n.id, {
              examId: ex.id,
              pending: Boolean(ex.pending),
              totalScore: ex.totalScore
            });
          }
        }
      });
    });
    return st.mastery;
  }

  function classifyNodeKind(name, opts) {
    const o = opts || {};
    const hasChildren = Boolean(o.hasChildren);
    const childKinds = Array.isArray(o.childKinds) ? o.childKinds : [];
    const parentKind = typeof o.parentKind === 'string' ? o.parentKind : 'topic';

    const raw = String(name || '').normalize('NFC').trim();
    if (!raw) return 'topic';
    const lower = raw.toLowerCase().replace(/\s+/g, ' ');

    const isPartWithExamNumber = PART_WITH_EXAM_NUM_RE.test(lower);
    const isTopicGuarded = TOPIC_GUARD_RE.test(lower) && !isPartWithExamNumber;
    const isHybridTitle = HYBRID_BOOK_TITLE_RE.test(lower);

    if (!hasChildren) {
      if (isTopicGuarded || isHybridTitle) return 'topic';
      if (EXAM_LEAF_RE_1.test(lower) || EXAM_LEAF_RE_2.test(lower) || EXAM_LEAF_RE_3.test(lower)) {
        return 'exam';
      }
      if (parentKind === 'exam_set') {
        return 'exam';
      }
      return 'topic';
    }

    if (childKinds.length >= 2) {
      const examChildren = childKinds.filter(k => k === 'exam').length;
      if (examChildren >= 2 && (examChildren / childKinds.length) >= 0.6) {
        return 'exam_set';
      }
    }

    const topicChildren = childKinds.filter(k => k === 'topic').length;
    const examChildren = childKinds.filter(k => k === 'exam').length;
    const topicDominates = childKinds.length > 0 && topicChildren > examChildren;

    if (!isTopicGuarded && !isHybridTitle && !topicDominates && EXAM_SET_NAME_RE.test(lower)) {
      return 'exam_set';
    }

    return 'topic';
  }

  function getSubjects() {
    return ensureState();
  }

  function getSubject(subId) {
    if (!subId) return null;
    const list = ensureState();
    return list.find(s => s.id === subId) || null;
  }

  function searchNodes(nodes, nodeId, subject, parent, depth, pathPrefix) {
    if (!Array.isArray(nodes)) return null;
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      if (!node) continue;
      const curPath = pathPrefix.concat([node]);
      if (node.id === nodeId) {
        return {
          subject,
          node,
          parent,
          siblings: nodes,
          index: i,
          depth,
          path: curPath
        };
      }
      if (Array.isArray(node.subtopics) && node.subtopics.length) {
        const found = searchNodes(node.subtopics, nodeId, subject, node, depth + 1, curPath);
        if (found) return found;
      }
    }
    return null;
  }

  function findNode(nodeId, subIdHint) {
    if (!nodeId) return null;
    const subjects = ensureState();
    if (subIdHint) {
      const hinted = subjects.find(s => s.id === subIdHint);
      if (hinted) {
        const hit = searchNodes(hinted.topics, nodeId, hinted, null, 1, []);
        if (hit) return hit;
      }
    }
    for (let i = 0; i < subjects.length; i++) {
      const sub = subjects[i];
      if (subIdHint && sub.id === subIdHint) continue;
      const hit = searchNodes(sub.topics, nodeId, sub, null, 1, []);
      if (hit) return hit;
    }
    return null;
  }

  function getNodePath(nodeId, subIdHint) {
    const found = findNode(nodeId, subIdHint);
    if (!found) return null;
    return {
      subject: found.subject,
      ancestors: found.path.slice(0, -1),
      node: found.node,
      depth: found.depth,
      labels: [found.subject.name].concat(found.path.map(n => n.name))
    };
  }

  function getSubtreeHeight(node) {
    if (!node || typeof node !== 'object') return 0;
    const subs = Array.isArray(node.subtopics) ? node.subtopics : [];
    if (!subs.length) return 1;
    let maxChild = 0;
    for (let i = 0; i < subs.length; i++) {
      const h = getSubtreeHeight(subs[i]);
      if (h > maxChild) maxChild = h;
    }
    return 1 + maxChild;
  }

  function collectSubtreeIds(node, outSet) {
    const ids = outSet || new Set();
    if (!node || typeof node !== 'object') return ids;
    if (node.id) ids.add(node.id);
    if (Array.isArray(node.subtopics)) {
      node.subtopics.forEach(child => collectSubtreeIds(child, ids));
    }
    return ids;
  }

  function walkNode(node, depth, parent, visitor, pathPrefix) {
    if (!node || typeof visitor !== 'function') return;
    const curPath = (pathPrefix || []).concat([node]);
    visitor(node, depth, parent, curPath);
    if (Array.isArray(node.subtopics) && node.subtopics.length) {
      for (let i = 0; i < node.subtopics.length; i++) {
        walkNode(node.subtopics[i], depth + 1, node, visitor, curPath);
      }
    }
  }

  function walkSubject(sub, visitor) {
    if (!sub || !Array.isArray(sub.topics) || typeof visitor !== 'function') return;
    for (let i = 0; i < sub.topics.length; i++) {
      walkNode(sub.topics[i], 1, null, visitor, []);
    }
  }

  function getAllLeaves(subOrNodes) {
    const leaves = [];
    if (!subOrNodes) return leaves;

    const visit = (subject, nodes, startDepth) => {
      (nodes || []).forEach(rootNode => {
        walkNode(rootNode, startDepth, null, (node, depth, _parent, path) => {
          const subs = Array.isArray(node.subtopics) ? node.subtopics : [];
          if (subs.length === 0) {
            leaves.push({
              subject,
              node,
              depth,
              pathNames: path.map(n => n.name)
            });
          }
        }, []);
      });
    };

    if (Array.isArray(subOrNodes)) {
      visit(null, subOrNodes, 1);
    } else if (Array.isArray(subOrNodes.topics)) {
      visit(subOrNodes, subOrNodes.topics, 1);
    } else if (typeof subOrNodes === 'object') {
      visit(null, [subOrNodes], 1);
    }
    return leaves;
  }

  function getLinkedExam(node) {
    if (!node || typeof node !== 'object') return null;
    const st = getGlobalState();
    const exams = Array.isArray(st?.exams) ? st.exams : [];
    if (!exams.length) return null;
    if (node.examId) {
      const byId = exams.find(ex => ex && ex.id === node.examId);
      if (byId) return byId;
    }
    if (node.id) {
      const byRef = exams.find(ex => ex && ex.masteryRef && ex.masteryRef.nodeId === node.id);
      if (byRef) return byRef;
    }
    return null;
  }

  function getNodeMetrics(node, depth = 1) {
    if (!node || typeof node !== 'object') {
      return {
        hasChildren: false,
        depth,
        leafCount: 0,
        activeLeafCount: 0,
        doneLeafCount: 0,
        strongLeafCount: 0,
        weakLeafCount: 0,
        untouchedLeafCount: 0,
        leafWeightSum: 0,
        weight: 0,
        pct: 0,
        derivedLevel: 0,
        derivedStatus: 'todo',
        directSeconds: 0,
        childrenSeconds: 0,
        totalSeconds: 0,
        examCount: 0,
        examDoneCount: 0,
        examPendingCount: 0,
        examScoreSum: 0,
        examAvgScore: null,
        examBestScore: null,
        topicLeafCount: 0,
        isHybrid: false
      };
    }

    const children = Array.isArray(node.subtopics) ? node.subtopics : [];
    const directSeconds = Math.max(0, Number(node.directSeconds) || 0);

    if (children.length === 0) {
      const lvl = clampLevel(node.level);
      const st = normalizeStatus(node.status, lvl);
      const w = MASTERY_LEVELS[lvl] ? MASTERY_LEVELS[lvl].weight : 0;
      const isExam = node.nodeKind === 'exam';
      if (isExam) {
        const linked = getLinkedExam(node);
        const rawScore = linked ? linked.totalScore : null;
        const isGraded = Boolean(linked && !linked.pending && rawScore !== null && rawScore !== undefined && Number.isFinite(Number(rawScore)));
        const isPending = Boolean(linked && linked.pending);
        const scoreNum = isGraded ? round2(Number(rawScore)) : 0;
        return {
          hasChildren: false,
          depth,
          leafCount: 1,
          activeLeafCount: st === 'canceled' ? 0 : 1,
          doneLeafCount: st === 'done' ? 1 : 0,
          strongLeafCount: lvl === 3 ? 1 : 0,
          weakLeafCount: lvl === 1 ? 1 : 0,
          untouchedLeafCount: lvl === 0 ? 1 : 0,
          leafWeightSum: w,
          weight: w,
          pct: Math.round(w * 100),
          derivedLevel: lvl,
          derivedStatus: st,
          directSeconds,
          childrenSeconds: 0,
          totalSeconds: directSeconds,
          examCount: 1,
          examDoneCount: isGraded ? 1 : 0,
          examPendingCount: isPending ? 1 : 0,
          examScoreSum: scoreNum,
          examAvgScore: isGraded ? scoreNum : null,
          examBestScore: isGraded ? scoreNum : null,
          topicLeafCount: 0,
          isHybrid: false
        };
      }
      const isTopicLeaf = node.nodeKind !== 'exam_set';
      return {
        hasChildren: false,
        depth,
        leafCount: 1,
        activeLeafCount: st === 'canceled' ? 0 : 1,
        doneLeafCount: st === 'done' ? 1 : 0,
        strongLeafCount: lvl === 3 ? 1 : 0,
        weakLeafCount: lvl === 1 ? 1 : 0,
        untouchedLeafCount: lvl === 0 ? 1 : 0,
        leafWeightSum: w,
        weight: w,
        pct: Math.round(w * 100),
        derivedLevel: lvl,
        derivedStatus: st,
        directSeconds,
        childrenSeconds: 0,
        totalSeconds: directSeconds,
        examCount: 0,
        examDoneCount: 0,
        examPendingCount: 0,
        examScoreSum: 0,
        examAvgScore: null,
        examBestScore: null,
        topicLeafCount: isTopicLeaf ? 1 : 0,
        isHybrid: false
      };
    }

    const childMetrics = children.map(c => getNodeMetrics(c, depth + 1));
    let leafCount = 0;
    let activeLeafCount = 0;
    let doneLeafCount = 0;
    let strongLeafCount = 0;
    let weakLeafCount = 0;
    let untouchedLeafCount = 0;
    let leafWeightSum = 0;
    let childrenSeconds = 0;
    let examCount = 0;
    let examDoneCount = 0;
    let examPendingCount = 0;
    let examScoreSum = 0;
    let examBestScore = null;
    let topicLeafCount = 0;

    for (let i = 0; i < childMetrics.length; i++) {
      const cm = childMetrics[i];
      leafCount += cm.leafCount;
      activeLeafCount += cm.activeLeafCount;
      doneLeafCount += cm.doneLeafCount;
      strongLeafCount += cm.strongLeafCount;
      weakLeafCount += cm.weakLeafCount;
      untouchedLeafCount += cm.untouchedLeafCount;
      leafWeightSum += cm.leafWeightSum;
      childrenSeconds += cm.totalSeconds;
      examCount += cm.examCount;
      examDoneCount += cm.examDoneCount;
      examPendingCount += cm.examPendingCount;
      examScoreSum += cm.examScoreSum;
      topicLeafCount += cm.topicLeafCount;
      if (cm.examBestScore !== null && (examBestScore === null || cm.examBestScore > examBestScore)) {
        examBestScore = cm.examBestScore;
      }
    }

    const weight = leafCount > 0 ? leafWeightSum / leafCount : 0;
    const pct = Math.round(weight * 100);

    let derivedLevel = 2;
    if (untouchedLeafCount === leafCount) derivedLevel = 0;
    else if (weakLeafCount > 0 || pct < 45) derivedLevel = 1;
    else if (pct >= 85 && weakLeafCount === 0 && untouchedLeafCount === 0) derivedLevel = 3;

    const childStatuses = childMetrics.map(c => c.derivedStatus);
    const activeStatuses = childStatuses.filter(s => s !== 'canceled');
    let derivedStatus = 'backlog';
    if (activeStatuses.length === 0) {
      derivedStatus = 'canceled';
    } else if (activeStatuses.every(s => s === 'done')) {
      derivedStatus = 'done';
    } else if (activeStatuses.some(s => s === 'in_progress' || s === 'done')) {
      derivedStatus = 'in_progress';
    } else if (activeStatuses.some(s => s === 'todo')) {
      derivedStatus = 'todo';
    } else {
      derivedStatus = 'backlog';
    }

    const examAvgScore = examDoneCount > 0 ? round2(examScoreSum / examDoneCount) : null;
    const isHybrid = topicLeafCount > 0 && examCount > 0;

    return {
      hasChildren: true,
      depth,
      leafCount,
      activeLeafCount,
      doneLeafCount,
      strongLeafCount,
      weakLeafCount,
      untouchedLeafCount,
      leafWeightSum,
      weight,
      pct,
      derivedLevel,
      derivedStatus,
      directSeconds,
      childrenSeconds,
      totalSeconds: directSeconds + childrenSeconds,
      examCount,
      examDoneCount,
      examPendingCount,
      examScoreSum: round2(examScoreSum),
      examAvgScore,
      examBestScore,
      topicLeafCount,
      isHybrid
    };
  }

  function getSubjectMetrics(sub) {
    const topics = sub && Array.isArray(sub.topics) ? sub.topics : [];
    let strongTopicCount = 0;
    let weakTopicCount = 0;
    let leafCount = 0;
    let activeLeafCount = 0;
    let doneLeafCount = 0;
    let weakLeafCount = 0;
    let leafWeightSum = 0;
    let totalSeconds = 0;
    let examCount = 0;
    let examDoneCount = 0;
    let examPendingCount = 0;
    let topicLeafCount = 0;

    for (let i = 0; i < topics.length; i++) {
      const m = getNodeMetrics(topics[i], 1);
      if (m.derivedLevel === 3) strongTopicCount++;
      if (m.derivedLevel === 1) weakTopicCount++;
      leafCount += m.leafCount;
      activeLeafCount += m.activeLeafCount;
      doneLeafCount += m.doneLeafCount;
      weakLeafCount += m.weakLeafCount;
      leafWeightSum += m.leafWeightSum;
      totalSeconds += m.totalSeconds;
      examCount += m.examCount;
      examDoneCount += m.examDoneCount;
      examPendingCount += m.examPendingCount;
      topicLeafCount += m.topicLeafCount;
    }

    const pct = leafCount > 0 ? Math.round((leafWeightSum / leafCount) * 100) : 0;

    return {
      topicCount: topics.length,
      strongTopicCount,
      weakTopicCount,
      leafCount,
      activeLeafCount,
      doneLeafCount,
      weakLeafCount,
      pct,
      totalSeconds,
      examCount,
      examDoneCount,
      examPendingCount,
      topicLeafCount
    };
  }

  function notifyChanged(detail, opts) {
    const o = opts || {};
    if (o.silent) return;
    if (root && typeof root.dispatchEvent === 'function') {
      const payload = Object.assign({ source: o.source || 'store' }, detail || {});
      try {
        const Evt = typeof CustomEvent === 'function' ? CustomEvent : root.CustomEvent;
        if (typeof Evt === 'function') {
          root.dispatchEvent(new Evt('studyos:mastery-changed', { detail: payload }));
        }
      } catch {}
    }
  }

  function commitMutation(detail, opts) {
    const o = opts || {};
    if (!o.skipSave) {
      callSaveState();
    }
    notifyChanged(detail, o);
  }

  function applyStatusToLeaf(leaf, st) {
    leaf.status = st;
    if (st === 'done' && Number(leaf.level || 0) === 0) {
      leaf.level = 2;
    }
  }

  function applyStatusRules(node, newStatus) {
    const subs = Array.isArray(node.subtopics) ? node.subtopics : [];
    if (subs.length === 0) {
      applyStatusToLeaf(node, newStatus);
      return;
    }
    walkNode(node, 1, null, (n) => {
      const c = Array.isArray(n.subtopics) ? n.subtopics : [];
      if (c.length === 0) {
        applyStatusToLeaf(n, newStatus);
      }
    }, []);
  }

  function applyLevelToLeaf(leaf, newLevel) {
    const lvl = clampLevel(newLevel);
    leaf.level = lvl;
    if (lvl === 3) {
      leaf.status = 'done';
    } else if ((lvl === 1 || lvl === 2) && (leaf.status === 'todo' || leaf.status === 'backlog')) {
      leaf.status = 'in_progress';
    } else if (lvl === 0 && leaf.status === 'done') {
      leaf.status = 'todo';
    }
  }

  function applyLevelRules(node, newLevel) {
    const subs = Array.isArray(node.subtopics) ? node.subtopics : [];
    if (subs.length === 0) {
      applyLevelToLeaf(node, newLevel);
      return;
    }
    walkNode(node, 1, null, (n) => {
      const c = Array.isArray(n.subtopics) ? n.subtopics : [];
      if (c.length === 0) {
        applyLevelToLeaf(n, newLevel);
      }
    }, []);
  }

  function addNode(subId, parentId, data, opts) {
    ensureState();
    const sub = getSubject(subId);
    if (!sub) return { ok: false, reason: 'SUBJECT_NOT_FOUND' };

    let targetArr = sub.topics;
    let newDepth = 1;

    if (parentId) {
      const found = findNode(parentId, sub.id);
      if (!found || found.subject.id !== sub.id) {
        return { ok: false, reason: 'PARENT_NOT_FOUND' };
      }
      if (found.depth >= MAX_DEPTH) {
        return { ok: false, reason: 'MAX_DEPTH' };
      }
      if (!Array.isArray(found.node.subtopics)) found.node.subtopics = [];
      targetArr = found.node.subtopics;
      newDepth = found.depth + 1;
    }

    const node = normalizeNode(Object.assign({}, data || {}), newDepth);
    targetArr.push(node);

    commitMutation({
      action: 'add',
      subjectId: sub.id,
      nodeId: node.id,
      parentId: parentId || null
    }, opts);

    return { ok: true, node, depth: newDepth };
  }

  function updateNode(subId, nodeId, patch, opts) {
    ensureState();
    const found = findNode(nodeId, subId);
    if (!found) return { ok: false, reason: 'NOT_FOUND' };

    const p = patch || {};
    const node = found.node;
    const oldNameNorm = normOutlineName(node.name);
    const st = getGlobalState();

    if (typeof p.name === 'string') node.name = p.name;
    if (typeof p.note === 'string') node.note = p.note;
    if (typeof p.link === 'string') node.link = p.link;
    if (typeof p.dueDate === 'string') node.dueDate = p.dueDate;
    if (p.priority !== undefined) node.priority = normalizePriority(p.priority);
    if (p.hsgTopicId !== undefined) node.hsgTopicId = p.hsgTopicId;

    if (p.nodeKind !== undefined && VALID_NODE_KINDS.has(p.nodeKind)) {
      const hasChildren = Array.isArray(node.subtopics) && node.subtopics.length > 0;
      if (!(p.nodeKind === 'exam' && hasChildren) && !(p.nodeKind === 'exam_set' && found.depth >= MAX_DEPTH)) {
        node.nodeKind = p.nodeKind;
      }
    }
    if (typeof p.examCategoryId === 'string') node.examCategoryId = p.examCategoryId;
    if (p.examDuration !== undefined) node.examDuration = Math.max(0, Math.round(Number(p.examDuration) || 0));
    if (typeof p.examSubject === 'string') node.examSubject = p.examSubject;
    if (p.viewMode !== undefined && VALID_VIEW_MODES.has(p.viewMode)) node.viewMode = p.viewMode;
    if (p.hsgSyncRef !== undefined) {
      if (p.hsgSyncRef && typeof p.hsgSyncRef === 'object' && p.hsgSyncRef.setId) {
        node.hsgSyncRef = p.hsgSyncRef;
      } else if (p.hsgSyncRef === null) {
        delete node.hsgSyncRef;
      }
    }
    if (p.scoringTemplate !== undefined) {
      if (p.scoringTemplate && typeof p.scoringTemplate === 'object') {
        node.scoringTemplate = p.scoringTemplate;
      } else if (p.scoringTemplate === null) {
        delete node.scoringTemplate;
      }
    }
    if (p.examMaxScore !== undefined) {
      const mx = Number(p.examMaxScore);
      if (Number.isFinite(mx) && mx > 0) node.examMaxScore = round2(mx);
      else delete node.examMaxScore;
    }
    if (p.syncToHsg !== undefined) node.syncToHsg = Boolean(p.syncToHsg);
    if (p.goal !== undefined) {
      if (node.nodeKind === 'exam_set') {
        const cleanGoal = normalizeGoal(p.goal);
        if (cleanGoal) node.goal = cleanGoal;
        else delete node.goal;
      } else {
        delete node.goal;
      }
    } else if (node.nodeKind !== 'exam_set' && node.goal) {
      delete node.goal;
    }

    if (typeof p.name === 'string' && p.name.trim() && node.examCategoryId && Array.isArray(st?.examCategories)) {
      const linkedCat = st.examCategories.find(c => c && c.id === node.examCategoryId && c.masterySetNodeId === node.id);
      if (linkedCat && normOutlineName(linkedCat.name) === oldNameNorm) {
        linkedCat.name = p.name.trim();
        callRefreshCategorySelects();
      }
    }

    if (p.level !== undefined) {
      applyLevelRules(node, p.level);
    }
    if (p.status !== undefined && VALID_STATUS_SET.has(p.status)) {
      applyStatusRules(node, p.status);
    }

    commitMutation({
      action: 'update',
      subjectId: found.subject.id,
      nodeId: node.id
    }, opts);

    return { ok: true, node };
  }

  function deleteNode(subId, nodeId, opts) {
    ensureState();
    const found = findNode(nodeId, subId);
    if (!found) return { ok: false, reason: 'NOT_FOUND' };

    const deletedIds = collectSubtreeIds(found.node);
    const st = getGlobalState();

    // Safe delete for synced HSG exam sets / exams: dismiss keys without deleting remote HSG data
    if (st && !(opts && opts.fromHsgReconcile)) {
      const dismissKeys = [];
      walkNode(found.node, found.depth, found.parent, (n) => {
        if (n && n.hsgSyncRef && n.hsgSyncRef.setId) {
          if (n.hsgSyncRef.examId && n.nodeKind === 'exam') {
            dismissKeys.push(`${n.hsgSyncRef.setId}::${n.hsgSyncRef.examId}`);
          } else {
            dismissKeys.push(String(n.hsgSyncRef.setId));
          }
        }
      }, []);
      if (dismissKeys.length > 0) {
        if (!st.settings || typeof st.settings !== 'object') st.settings = {};
        if (!Array.isArray(st.settings.hsgDismissedSyncKeys)) st.settings.hsgDismissedSyncKeys = [];
        dismissKeys.forEach((k) => {
          if (k && !st.settings.hsgDismissedSyncKeys.includes(k)) {
            st.settings.hsgDismissedSyncKeys.push(k);
          }
        });
        if (st.settings.hsgDismissedSyncKeys.length > 200) {
          st.settings.hsgDismissedSyncKeys = st.settings.hsgDismissedSyncKeys.slice(-200);
        }
      }
    }

    if (st && Array.isArray(st.exams)) {
      st.exams.forEach(ex => {
        if (ex && ex.masteryRef && (deletedIds.has(ex.masteryRef.nodeId) || deletedIds.has(ex.masteryRef.setNodeId))) {
          delete ex.masteryRef;
        }
      });
    }
    if (st && Array.isArray(st.examCategories)) {
      st.examCategories.forEach(cat => {
        if (cat && cat.masterySetNodeId && deletedIds.has(cat.masterySetNodeId)) {
          delete cat.masterySetNodeId;
          delete cat.masterySubjectId;
        }
      });
    }
    deletedIds.forEach(id => lastSyncedExamSnapshot.delete(id));

    found.siblings.splice(found.index, 1);

    if (
      st &&
      st.pomodoro &&
      st.pomodoro.activeFocus &&
      st.pomodoro.activeFocus.source === 'mastery' &&
      deletedIds.has(st.pomodoro.activeFocus.nodeId)
    ) {
      st.pomodoro.activeFocus = null;
    }

    commitMutation({
      action: 'delete',
      subjectId: found.subject.id,
      nodeId,
      deletedIds: Array.from(deletedIds)
    }, opts);

    return { ok: true, deletedIds };
  }

  function moveNodeOrder(subId, nodeId, dir, opts) {
    ensureState();
    const found = findNode(nodeId, subId);
    if (!found) return { ok: false, reason: 'NOT_FOUND' };

    const step = Number(dir) >= 0 ? 1 : -1;
    const targetIdx = found.index + step;
    if (targetIdx < 0 || targetIdx >= found.siblings.length) {
      return { ok: false, reason: 'OUT_OF_BOUNDS' };
    }

    const tmp = found.siblings[found.index];
    found.siblings[found.index] = found.siblings[targetIdx];
    found.siblings[targetIdx] = tmp;

    commitMutation({
      action: 'reorder',
      subjectId: found.subject.id,
      nodeId
    }, opts);

    return { ok: true, index: targetIdx };
  }

  function syncMovedExamRefs(subjectId, movedNode, targetDepth, parentPath) {
    const st = getGlobalState();
    const exams = Array.isArray(st?.exams) ? st.exams : [];
    if (!exams.length || !movedNode) return;

    const examsById = new Map();
    const examsByNodeId = new Map();
    exams.forEach(ex => {
      if (!ex) return;
      if (ex.id) examsById.set(ex.id, ex);
      if (ex.masteryRef && ex.masteryRef.nodeId) {
        examsByNodeId.set(ex.masteryRef.nodeId, ex);
      }
    });

    const baseAncestors = Array.isArray(parentPath) ? parentPath : [];
    const baseParent = baseAncestors.length ? baseAncestors[baseAncestors.length - 1] : null;

    walkNode(movedNode, targetDepth, baseParent, (examNode, _d, _p, subPath) => {
      if (!examNode || examNode.nodeKind !== 'exam') return;
      const ex = (examNode.examId && examsById.get(examNode.examId)) || examsByNodeId.get(examNode.id);
      if (!ex) return;
      const ancestors = subPath.slice(0, -1);
      let resolvedSetId = '';
      for (let i = ancestors.length - 1; i >= 0; i--) {
        if (ancestors[i] && ancestors[i].nodeKind === 'exam_set') {
          resolvedSetId = ancestors[i].id;
          break;
        }
      }
      ex.masteryRef = {
        subjectId,
        nodeId: examNode.id,
        setNodeId: resolvedSetId
      };
    }, baseAncestors);
  }

  function moveNodeToPosition(subId, nodeId, targetParentId, targetIndex, opts) {
    ensureState();
    const src = findNode(nodeId, subId);
    if (!src) return { ok: false, reason: 'NOT_FOUND' };

    const normParentId = (typeof targetParentId === 'string' && targetParentId.trim()) ? targetParentId.trim() : null;
    let targetArr = src.subject.topics;
    let targetDepth = 1;
    let dst = null;

    if (normParentId) {
      const subtreeIds = collectSubtreeIds(src.node);
      if (subtreeIds.has(normParentId)) {
        return { ok: false, reason: 'CONTAINS_SELF' };
      }
      dst = findNode(normParentId, src.subject.id);
      if (!dst || dst.subject.id !== src.subject.id) {
        return { ok: false, reason: 'TARGET_PARENT_NOT_FOUND' };
      }
      if (dst.node.nodeKind === 'exam') {
        return { ok: false, reason: 'INVALID_TARGET_KIND' };
      }
      targetDepth = dst.depth + 1;
      if (!Array.isArray(dst.node.subtopics)) dst.node.subtopics = [];
      targetArr = dst.node.subtopics;
    }

    const subtreeHeight = getSubtreeHeight(src.node);
    if (targetDepth + subtreeHeight - 1 > MAX_DEPTH) {
      return { ok: false, reason: 'DEPTH_EXCEEDED' };
    }

    const sameParent = targetArr === src.siblings;
    let insertIdx = Number.isInteger(targetIndex) ? targetIndex : targetArr.length;
    insertIdx = Math.max(0, Math.min(targetArr.length, insertIdx));
    if (sameParent && src.index < insertIdx) {
      insertIdx -= 1;
    }
    if (sameParent && insertIdx === src.index) {
      return {
        ok: true,
        unchanged: true,
        action: 'reorder',
        node: src.node,
        depth: targetDepth,
        index: insertIdx
      };
    }

    const [moved] = src.siblings.splice(src.index, 1);
    targetArr.splice(insertIdx, 0, moved);

    syncMovedExamRefs(src.subject.id, moved, targetDepth, dst ? dst.path : []);

    const action = sameParent ? 'reorder' : 'reparent';
    commitMutation({
      action,
      subjectId: src.subject.id,
      nodeId: moved.id,
      parentId: normParentId
    }, opts);

    return {
      ok: true,
      action,
      node: moved,
      depth: targetDepth,
      index: insertIdx
    };
  }

  function reparentNode(fromSubId, nodeId, toSubId, toParentId, opts) {
    ensureState();
    const src = findNode(nodeId, fromSubId);
    if (!src) return { ok: false, reason: 'NOT_FOUND' };

    const targetSub = getSubject(toSubId || src.subject.id);
    if (!targetSub) return { ok: false, reason: 'TARGET_SUBJECT_NOT_FOUND' };

    let targetArr = targetSub.topics;
    let targetDepth = 1;
    let dst = null;

    if (toParentId) {
      const subtreeIds = collectSubtreeIds(src.node);
      if (subtreeIds.has(toParentId)) {
        return { ok: false, reason: 'CONTAINS_SELF' };
      }
      dst = findNode(toParentId, targetSub.id);
      if (!dst || dst.subject.id !== targetSub.id) {
        return { ok: false, reason: 'TARGET_PARENT_NOT_FOUND' };
      }
      if (dst.node.nodeKind === 'exam') {
        return { ok: false, reason: 'INVALID_TARGET_KIND' };
      }
      targetDepth = dst.depth + 1;
      if (!Array.isArray(dst.node.subtopics)) dst.node.subtopics = [];
      targetArr = dst.node.subtopics;
    }

    const subtreeHeight = getSubtreeHeight(src.node);
    if (targetDepth + subtreeHeight - 1 > MAX_DEPTH) {
      return { ok: false, reason: 'DEPTH_EXCEEDED' };
    }

    const sameParent =
      src.subject.id === targetSub.id &&
      ((src.parent && src.parent.id === toParentId) || (!src.parent && !toParentId));
    if (sameParent) {
      return { ok: true, node: src.node, depth: targetDepth, unchanged: true };
    }

    const [moved] = src.siblings.splice(src.index, 1);
    targetArr.push(moved);

    syncMovedExamRefs(targetSub.id, moved, targetDepth, dst ? dst.path : []);

    commitMutation({
      action: 'reparent',
      subjectId: targetSub.id,
      fromSubjectId: src.subject.id,
      nodeId: moved.id,
      parentId: toParentId || null
    }, opts);

    return { ok: true, node: moved, depth: targetDepth };
  }

  function setNodeStatus(subId, nodeId, newStatus, opts) {
    ensureState();
    if (!VALID_STATUS_SET.has(newStatus)) {
      return { ok: false, reason: 'INVALID_STATUS' };
    }
    const found = findNode(nodeId, subId);
    if (!found) return { ok: false, reason: 'NOT_FOUND' };

    applyStatusRules(found.node, newStatus);

    commitMutation({
      action: 'status',
      subjectId: found.subject.id,
      nodeId: found.node.id,
      status: newStatus
    }, opts);

    return { ok: true, node: found.node };
  }

  function setNodeLevel(subId, nodeId, newLevel, opts) {
    ensureState();
    const found = findNode(nodeId, subId);
    if (!found) return { ok: false, reason: 'NOT_FOUND' };

    const lvl = clampLevel(newLevel);
    applyLevelToLeaf(found.node, lvl);

    commitMutation({
      action: 'level',
      subjectId: found.subject.id,
      nodeId: found.node.id,
      level: lvl
    }, opts);

    return { ok: true, node: found.node };
  }

  function setSubtreeLevel(subId, nodeId, newLevel, opts) {
    ensureState();
    const found = findNode(nodeId, subId);
    if (!found) return { ok: false, reason: 'NOT_FOUND' };

    const lvl = clampLevel(newLevel);
    applyLevelRules(found.node, lvl);

    commitMutation({
      action: 'subtree-level',
      subjectId: found.subject.id,
      nodeId: found.node.id,
      level: lvl
    }, opts);

    return { ok: true, node: found.node };
  }

  function markNodeFocused(subId, nodeId, opts) {
    ensureState();
    const found = findNode(nodeId, subId);
    if (!found) return { ok: false, reason: 'NOT_FOUND' };

    const node = found.node;
    const isLeaf = !Array.isArray(node.subtopics) || node.subtopics.length === 0;
    if (isLeaf && (node.status === 'todo' || node.status === 'backlog')) {
      node.status = 'in_progress';
      commitMutation({
        action: 'focus',
        subjectId: found.subject.id,
        nodeId: node.id
      }, opts);
      return { ok: true, changed: true, node };
    }
    return { ok: true, changed: false, node };
  }

  function creditSeconds(subId, nodeId, secToAdd, opts) {
    ensureState();
    const sec = Number(secToAdd) || 0;
    if (sec <= 0) return { ok: false, reason: 'INVALID_SECONDS' };

    const found = findNode(nodeId, subId);
    if (!found) return { ok: false, reason: 'NOT_FOUND' };

    found.node.directSeconds = Math.max(0, Number(found.node.directSeconds) || 0) + sec;

    commitMutation({
      action: 'seconds',
      kind: 'seconds',
      subjectId: found.subject.id,
      nodeId: found.node.id,
      addedSeconds: sec
    }, opts);

    return { ok: true, directSeconds: found.node.directSeconds, node: found.node };
  }

  function formatDurationShort(totalSeconds) {
    const sec = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    if (sec <= 0) return '0p';
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    if (h > 0 && m > 0) return `${h}g${m}p`;
    if (h > 0) return `${h}g`;
    if (m > 0) return `${m}p`;
    return `${sec}s`;
  }

  function normOutlineName(raw) {
    return String(raw || '')
      .normalize('NFC')
      .toLowerCase()
      .replace(/^[\s\-–—•*+▪◦📌👉]+/u, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function parseIndentedOutline(rawText, maxDepth = MAX_DEPTH, opts = {}) {
    const o = opts || {};
    const detectExamKinds = o.detectExamKinds !== false;
    const rootParentKind = VALID_NODE_KINDS.has(o.parentKind) ? o.parentKind : 'topic';
    const limit = Math.max(1, Math.min(MAX_DEPTH, Math.floor(Number(maxDepth) || MAX_DEPTH)));
    const lines = String(rawText || '').split(/\r?\n/);
    const roots = [];
    const indentStack = [];
    const nodeStack = [];
    const countsByLevel = [0, 0, 0, 0];
    let totalCount = 0;
    let clampedCount = 0;

    for (let i = 0; i < lines.length; i++) {
      const rawLine = lines[i];
      if (!rawLine || !rawLine.trim()) continue;

      const leadingMatch = rawLine.match(/^[\t ]*/);
      const leadingStr = leadingMatch ? leadingMatch[0] : '';
      const indent = leadingStr.replace(/\t/g, '  ').length;

      const cleanedName = rawLine
        .trim()
        .replace(/^[-•*+▪◦]+\s+/, '')
        .trim();
      if (!cleanedName) continue;

      if (indentStack.length === 0) {
        indentStack.push(indent);
      } else if (indent > indentStack[indentStack.length - 1]) {
        indentStack.push(indent);
      } else {
        while (indentStack.length > 1 && indent < indentStack[indentStack.length - 1]) {
          indentStack.pop();
        }
        if (indent > indentStack[indentStack.length - 1]) {
          indentStack.push(indent);
        } else if (indent < indentStack[indentStack.length - 1]) {
          indentStack[indentStack.length - 1] = indent;
        }
      }

      const rawLevelIdx = indentStack.length - 1;
      let effectiveIdx = rawLevelIdx;
      if (rawLevelIdx >= limit) {
        effectiveIdx = limit - 1;
        clampedCount++;
      }

      const item = {
        name: cleanedName,
        note: '',
        nodeKind: 'topic',
        subtopics: []
      };

      if (effectiveIdx === 0 || !nodeStack[effectiveIdx - 1]) {
        roots.push(item);
        effectiveIdx = 0;
      } else {
        nodeStack[effectiveIdx - 1].subtopics.push(item);
      }

      nodeStack[effectiveIdx] = item;
      nodeStack.length = effectiveIdx + 1;
      countsByLevel[effectiveIdx] = (countsByLevel[effectiveIdx] || 0) + 1;
      totalCount++;
    }

    if (detectExamKinds && roots.length > 0) {
      const classifyBottomUp = (node, immediateParentKind) => {
        const subs = Array.isArray(node.subtopics) ? node.subtopics : [];
        if (subs.length === 0) {
          node.nodeKind = classifyNodeKind(node.name, {
            hasChildren: false,
            parentKind: immediateParentKind || 'topic'
          });
          return node.nodeKind;
        }
        const childKinds = subs.map(c => classifyBottomUp(c, 'topic'));
        node.nodeKind = classifyNodeKind(node.name, {
          hasChildren: true,
          childKinds,
          parentKind: immediateParentKind || 'topic'
        });
        return node.nodeKind;
      };

      const refineTopDown = (node, parentKind) => {
        const subs = Array.isArray(node.subtopics) ? node.subtopics : [];
        if (subs.length === 0) {
          if (parentKind === 'exam_set') {
            node.nodeKind = classifyNodeKind(node.name, {
              hasChildren: false,
              parentKind: 'exam_set'
            });
          }
        } else {
          for (let i = 0; i < subs.length; i++) {
            refineTopDown(subs[i], node.nodeKind);
          }
        }
      };

      for (let i = 0; i < roots.length; i++) {
        classifyBottomUp(roots[i], rootParentKind);
      }
      for (let i = 0; i < roots.length; i++) {
        refineTopDown(roots[i], rootParentKind);
      }
    }

    let examSetCount = 0;
    let examCount = 0;
    const countNodeKinds = (list) => {
      for (let i = 0; i < list.length; i++) {
        const n = list[i];
        if (n.nodeKind === 'exam_set') examSetCount++;
        else if (n.nodeKind === 'exam') examCount++;
        if (Array.isArray(n.subtopics) && n.subtopics.length) {
          countNodeKinds(n.subtopics);
        }
      }
    };
    countNodeKinds(roots);

    return {
      nodes: roots,
      countsByLevel,
      totalCount,
      clampedCount,
      examSetCount,
      examCount
    };
  }

  function mergeOutlineTree(subjectId, parentId, outlineNodes, opts) {
    ensureState();
    const sub = getSubject(subjectId);
    if (!sub) return { ok: false, reason: 'SUBJECT_NOT_FOUND' };

    let targetArr = sub.topics;
    let baseDepth = 1;

    if (parentId) {
      const found = findNode(parentId, sub.id);
      if (!found || found.subject.id !== sub.id) {
        return { ok: false, reason: 'PARENT_NOT_FOUND' };
      }
      if (found.depth >= MAX_DEPTH) {
        return { ok: false, reason: 'MAX_DEPTH' };
      }
      if (!Array.isArray(found.node.subtopics)) found.node.subtopics = [];
      targetArr = found.node.subtopics;
      baseDepth = found.depth + 1;
    }

    let addedNodes = 0;
    let mergedBranches = 0;
    let skippedDups = 0;
    let clampedNodes = 0;
    let createdExamCount = 0;
    const touchedIds = new Set();
    const createdExamSetIds = [];

    function mergeInto(destArr, srcList, curDepth, ancestorId) {
      if (!Array.isArray(srcList) || !srcList.length) return;
      const existingMap = new Map();
      for (let i = 0; i < destArr.length; i++) {
        const key = normOutlineName(destArr[i]?.name);
        if (key && !existingMap.has(key)) {
          existingMap.set(key, destArr[i]);
        }
      }

      for (let i = 0; i < srcList.length; i++) {
        const src = srcList[i];
        if (!src || typeof src !== 'object') continue;
        const cleanName = String(src.name || src.topic || src.title || '').trim();
        const norm = normOutlineName(cleanName);
        if (!cleanName || !norm) continue;

        const rawChildren = Array.isArray(src.subtopics) ? src.subtopics : [];
        const canRecurse = curDepth < MAX_DEPTH;
        const rawKind = src.nodeKind || src.kind;
        let srcKind = VALID_NODE_KINDS.has(rawKind) ? rawKind : 'topic';
        if (rawChildren.length > 0 && canRecurse && srcKind === 'exam') {
          srcKind = 'topic';
        }
        if (curDepth >= MAX_DEPTH && srcKind === 'exam_set') {
          srcKind = 'topic';
        }
        const rawDur = Number(src.examDuration ?? src.duration);
        const srcDuration = Number.isFinite(rawDur) && rawDur > 0 ? Math.round(rawDur) : 0;

        const existing = existingMap.get(norm);

        if (existing) {
          const wasEmpty = !Array.isArray(existing.subtopics) || existing.subtopics.length === 0;
          let upgradedExisting = false;
          if (existing.nodeKind === 'topic' && srcKind === 'exam_set' && canRecurse && wasEmpty) {
            existing.nodeKind = 'exam_set';
            if (srcDuration > 0 && !existing.examDuration) existing.examDuration = srcDuration;
            createdExamSetIds.push(existing.id);
            upgradedExisting = true;
          }

          if (rawChildren.length > 0 && canRecurse) {
            if (!Array.isArray(existing.subtopics)) existing.subtopics = [];
            const prevAdded = addedNodes;
            const prevMerged = mergedBranches;
            mergeInto(existing.subtopics, rawChildren, curDepth + 1, existing.id);

            if (existing.nodeKind === 'topic' && srcKind === 'exam_set') {
              const mAfter = getNodeMetrics(existing, curDepth);
              if (mAfter.examCount >= 2 && mAfter.topicLeafCount === 0) {
                existing.nodeKind = 'exam_set';
                if (srcDuration > 0 && !existing.examDuration) existing.examDuration = srcDuration;
                createdExamSetIds.push(existing.id);
                upgradedExisting = true;
              }
            } else if (existing.nodeKind === 'exam_set' && !existing.examCategoryId) {
              createdExamSetIds.push(existing.id);
            }

            if (addedNodes > prevAdded || mergedBranches > prevMerged || upgradedExisting) {
              mergedBranches++;
              touchedIds.add(existing.id);
              if (ancestorId) touchedIds.add(ancestorId);
            } else {
              skippedDups++;
            }
          } else {
            if (upgradedExisting) {
              mergedBranches++;
              touchedIds.add(existing.id);
              if (ancestorId) touchedIds.add(ancestorId);
            } else {
              skippedDups++;
            }
            if (rawChildren.length > 0 && !canRecurse) {
              clampedNodes += rawChildren.length;
              mergeInto(destArr, rawChildren, curDepth, ancestorId);
            }
          }
        } else {
          const newNode = normalizeNode({
            name: cleanName,
            note: typeof src.note === 'string' ? src.note.trim() : '',
            link: typeof src.link === 'string' ? src.link.trim() : '',
            nodeKind: srcKind,
            examDuration: srcDuration,
            level: 0,
            status: 'todo',
            priority: 'none',
            dueDate: '',
            directSeconds: 0,
            subtopics: []
          }, curDepth);
          destArr.push(newNode);
          existingMap.set(norm, newNode);
          addedNodes++;
          if (newNode.nodeKind === 'exam_set') {
            createdExamSetIds.push(newNode.id);
          } else if (newNode.nodeKind === 'exam') {
            createdExamCount++;
          }
          touchedIds.add(newNode.id);
          if (ancestorId) touchedIds.add(ancestorId);

          if (rawChildren.length > 0) {
            if (canRecurse) {
              mergeInto(newNode.subtopics, rawChildren, curDepth + 1, newNode.id);
            } else {
              clampedNodes += rawChildren.length;
              mergeInto(destArr, rawChildren, curDepth, ancestorId);
            }
          }
        }
      }
    }

    mergeInto(targetArr, Array.isArray(outlineNodes) ? outlineNodes : [], baseDepth, parentId || null);

    const uniqueExamSetIds = Array.from(new Set(createdExamSetIds));
    if (opts?.autoCreateCategories !== false && uniqueExamSetIds.length > 0) {
      for (let i = 0; i < uniqueExamSetIds.length; i++) {
        ensureExamCategoryForNode(sub.id, uniqueExamSetIds[i], { skipSave: true });
      }
      callRefreshCategorySelects();
    }

    const touchedList = Array.from(touchedIds);
    if (addedNodes > 0 || mergedBranches > 0) {
      commitMutation({
        action: 'outline-import',
        subjectId: sub.id,
        parentId: parentId || null,
        addedNodes,
        mergedBranches,
        touchedIds: touchedList,
        createdExamSetIds: uniqueExamSetIds
      }, Object.assign({ source: 'outline-import' }, opts || {}));
    }

    return {
      ok: true,
      addedNodes,
      mergedBranches,
      skippedDups,
      clampedNodes,
      touchedIds: touchedList,
      createdExamSetIds: uniqueExamSetIds,
      createdExamCount
    };
  }

  function suggestLevelFromScore(totalScore, maxScore, subject) {
    if (totalScore === null || totalScore === undefined || totalScore === '') return 0;
    const score = Number(totalScore);
    if (!Number.isFinite(score)) return 0;
    const mScore = Number(maxScore);

    if (subject === 'hsg' || (Number.isFinite(mScore) && mScore > 0 && mScore !== 10)) {
      const baseMax = Number.isFinite(mScore) && mScore > 0 ? mScore : 20;
      const ratio = score / baseMax;
      if (ratio < 0.65) return 1;   // < 13/20 hoặc < 6.5/10
      if (ratio < 0.825) return 2;  // < 16.5/20 hoặc < 8.25/10
      return 3;                     // >= 16.5/20 hoặc >= 8.25/10
    }

    let s10 = score;
    if (Number.isFinite(mScore) && mScore > 0 && mScore !== 10) {
      s10 = (score / mScore) * 10;
    }
    if (s10 < 7.0) return 1;
    if (s10 < 8.5) return 2;
    return 3;
  }

  function resolveExamSubject(subId, node, ancestors) {
    if (node && VALID_EXAM_SUBJECTS.has(node.examSubject)) {
      return node.examSubject;
    }
    if (Array.isArray(ancestors)) {
      for (let i = ancestors.length - 1; i >= 0; i--) {
        if (ancestors[i] && VALID_EXAM_SUBJECTS.has(ancestors[i].examSubject)) {
          return ancestors[i].examSubject;
        }
      }
    }
    if (VALID_EXAM_SUBJECTS.has(subId)) return subId;
    return 'toan';
  }

  function resolveExamContext(subId, nodeId) {
    ensureState();
    const found = findNode(nodeId, subId);
    if (!found) return null;

    const node = found.node;
    const ancestors = found.path.slice(0, -1);
    const examSubject = resolveExamSubject(found.subject.id, node, ancestors);

    let setNode = null;
    for (let i = ancestors.length - 1; i >= 0; i--) {
      if (ancestors[i] && ancestors[i].nodeKind === 'exam_set') {
        setNode = ancestors[i];
        break;
      }
    }
    if (!setNode && ancestors.length > 0) {
      setNode = ancestors[0];
    }

    let duration = Number(node.examDuration) || 0;
    if (duration <= 0) {
      for (let i = ancestors.length - 1; i >= 0; i--) {
        const d = Number(ancestors[i]?.examDuration) || 0;
        if (d > 0) {
          duration = d;
          break;
        }
      }
    }
    if (duration <= 0) {
      duration = getSubjectDefaultDuration(examSubject);
    }

    const st = getGlobalState();
    const cats = Array.isArray(st?.examCategories) ? st.examCategories : [];
    const hasCat = (id) => Boolean(id && cats.some(c => c && c.id === id));

    let categoryId = '';
    if (hasCat(node.examCategoryId)) {
      categoryId = node.examCategoryId;
    } else if (setNode && hasCat(setNode.examCategoryId)) {
      categoryId = setNode.examCategoryId;
    } else {
      for (let i = ancestors.length - 1; i >= 0; i--) {
        if (hasCat(ancestors[i]?.examCategoryId)) {
          categoryId = ancestors[i].examCategoryId;
          break;
        }
      }
    }
    if (!categoryId) {
      categoryId = getDefaultCategoryForExamSubject(examSubject, cats);
    }

    let displayName = node.name || '';
    if (setNode && setNode.name) {
      const normSet = normOutlineName(setNode.name);
      const normNode = normOutlineName(displayName);
      if (normSet && !normNode.includes(normSet)) {
        displayName = `${setNode.name} — ${displayName}`;
      }
    }

    const scoringTemplate = node.scoringTemplate || setNode?.scoringTemplate || null;
    const maxScore = Number(node.examMaxScore) > 0
      ? round2(Number(node.examMaxScore))
      : (Number(scoringTemplate?.maxScore) > 0
        ? round2(Number(scoringTemplate.maxScore))
        : (examSubject === 'hsg' ? 20 : 10));

    return {
      subjectId: found.subject.id,
      subject: found.subject,
      node,
      setNode: setNode || null,
      ancestors,
      depth: found.depth,
      examSubject,
      duration,
      categoryId,
      displayName,
      scoringTemplate,
      maxScore,
      linkedExam: getLinkedExam(node)
    };
  }

  function ensureExamCategoryForNode(subId, nodeId, opts) {
    ensureState();
    const st = getGlobalState();
    if (!st) return null;
    if (!Array.isArray(st.examCategories)) st.examCategories = [];

    const found = findNode(nodeId, subId);
    if (!found) return null;

    const node = found.node;
    const cats = st.examCategories;

    if (node.examCategoryId) {
      const existingById = cats.find(c => c && c.id === node.examCategoryId);
      if (existingById) return existingById;
    }

    const targetNorm = normOutlineName(node.name);
    let matched = cats.find(c => c && c.masterySetNodeId === node.id) || null;
    if (!matched && targetNorm) {
      matched = cats.find(c => c && normOutlineName(c.name) === targetNorm) || null;
    }

    if (!matched) {
      const palette = (typeof CAT_COLORS !== 'undefined' && Array.isArray(CAT_COLORS) && CAT_COLORS.length)
        ? CAT_COLORS
        : SUBJECT_COLORS;
      const color = palette[cats.length % palette.length];
      matched = {
        id: 'cat_' + safeUid(),
        name: String(node.name || 'Bộ đề').trim() || 'Bộ đề',
        color,
        masterySetNodeId: node.id,
        masterySubjectId: found.subject.id
      };
      cats.push(matched);
    } else if (!matched.masterySetNodeId && node.nodeKind === 'exam_set') {
      matched.masterySetNodeId = node.id;
      matched.masterySubjectId = found.subject.id;
    }

    node.examCategoryId = matched.id;

    if (!opts?.skipSave) {
      callSaveState();
    }
    callRefreshCategorySelects();
    return matched;
  }

  function syncExamToMasteryNode(exam, opts) {
    ensureState();
    if (!exam || typeof exam !== 'object') return { ok: false, reason: 'INVALID_EXAM' };

    let found = null;
    const ref = exam.masteryRef;
    if (ref && ref.nodeId) {
      found = findNode(ref.nodeId, ref.subjectId);
    }
    if (!found && exam.id) {
      const subjects = getSubjects();
      for (let i = 0; i < subjects.length && !found; i++) {
        walkSubject(subjects[i], (n, depth, parent, path) => {
          if (!found && n.examId === exam.id) {
            found = {
              subject: subjects[i],
              node: n,
              parent,
              depth,
              path
            };
          }
        });
      }
    }
    if (!found) return { ok: false, reason: 'NOT_FOUND' };

    const node = found.node;
    const prevExamId = node.examId || '';
    const prevStatus = node.status;

    node.examId = exam.id;
    if (node.nodeKind !== 'exam' && (!Array.isArray(node.subtopics) || node.subtopics.length === 0)) {
      node.nodeKind = 'exam';
    }

    if (exam.pending) {
      node.status = 'in_progress';
    } else if (exam.totalScore !== null && exam.totalScore !== undefined && Number.isFinite(Number(exam.totalScore))) {
      node.status = 'done';
      const suggested = suggestLevelFromScore(exam.totalScore, exam.maxScore, exam.subject);

      const hasPrevMeta = Boolean(
        opts && (
          Object.prototype.hasOwnProperty.call(opts, 'prevTotalScore') ||
          Object.prototype.hasOwnProperty.call(opts, 'prevPending')
        )
      );
      const snap = lastSyncedExamSnapshot.get(node.id);

      let shouldUpdateLevel = false;
      if (!prevExamId || prevStatus !== 'done' || node.level === 0) {
        shouldUpdateLevel = true;
      } else if (hasPrevMeta) {
        if (opts.prevPending || Number(opts.prevTotalScore) !== Number(exam.totalScore)) {
          shouldUpdateLevel = true;
        }
      } else if (snap) {
        if (snap.pending || snap.examId !== exam.id || Number(snap.totalScore) !== Number(exam.totalScore)) {
          shouldUpdateLevel = true;
        }
      } else {
        shouldUpdateLevel = true;
      }

      if (shouldUpdateLevel) {
        node.level = suggested;
      }
    }

    lastSyncedExamSnapshot.set(node.id, {
      examId: exam.id,
      pending: Boolean(exam.pending),
      totalScore: exam.totalScore
    });

    commitMutation({
      action: 'exam-sync',
      subjectId: found.subject.id,
      nodeId: node.id,
      examId: exam.id
    }, opts);

    return { ok: true, node, subjectId: found.subject.id };
  }

  function unlinkDeletedExam(exam, opts) {
    ensureState();
    if (!exam || typeof exam !== 'object') return { ok: false, reason: 'INVALID_EXAM' };

    let found = null;
    const ref = exam.masteryRef;
    if (ref && ref.nodeId) {
      found = findNode(ref.nodeId, ref.subjectId);
    }
    if (!found && exam.id) {
      const subjects = getSubjects();
      for (let i = 0; i < subjects.length && !found; i++) {
        walkSubject(subjects[i], (n, depth, parent, path) => {
          if (!found && n.examId === exam.id) {
            found = {
              subject: subjects[i],
              node: n,
              parent,
              depth,
              path
            };
          }
        });
      }
    }
    if (!found) return { ok: false, reason: 'NOT_FOUND' };

    const node = found.node;
    node.examId = '';
    node.status = 'todo';
    node.level = 0;
    lastSyncedExamSnapshot.delete(node.id);

    commitMutation({
      action: 'exam-unlink',
      subjectId: found.subject.id,
      nodeId: node.id
    }, opts);

    return { ok: true, node, subjectId: found.subject.id };
  }

  function setNodeKind(subId, nodeId, newKind, opts) {
    ensureState();
    if (!VALID_NODE_KINDS.has(newKind)) {
      return { ok: false, reason: 'INVALID_KIND' };
    }
    const found = findNode(nodeId, subId);
    if (!found) return { ok: false, reason: 'NOT_FOUND' };

    const node = found.node;
    const subs = Array.isArray(node.subtopics) ? node.subtopics : [];
    if (newKind === 'exam' && subs.length > 0) {
      return { ok: false, reason: 'HAS_CHILDREN' };
    }
    if (newKind === 'exam_set' && found.depth >= MAX_DEPTH) {
      return { ok: false, reason: 'MAX_DEPTH' };
    }

    node.nodeKind = newKind;
    if (newKind === 'exam_set' && opts?.autoCreateCategory !== false) {
      ensureExamCategoryForNode(found.subject.id, node.id, { skipSave: true });
    }

    commitMutation({
      action: 'kind',
      subjectId: found.subject.id,
      nodeId: node.id,
      nodeKind: newKind
    }, opts);

    return { ok: true, node };
  }

  function convertSubtreeToExamSet(subId, nodeId, opts) {
    ensureState();
    const found = findNode(nodeId, subId);
    if (!found) return { ok: false, reason: 'NOT_FOUND' };
    if (found.depth >= MAX_DEPTH) return { ok: false, reason: 'MAX_DEPTH' };

    const o = opts || {};
    const node = found.node;
    const subs = Array.isArray(node.subtopics) ? node.subtopics : [];
    const candidateLeaves = [];
    let examCandidates = 0;
    let topicKept = 0;
    const branchUpdates = [];

    const isLeafCandidate = (leaf) => {
      const raw = String(leaf?.name || '').normalize('NFC').trim();
      const lower = raw.toLowerCase().replace(/\s+/g, ' ');
      const isPartWithNum = PART_WITH_EXAM_NUM_RE.test(lower);
      const isGuarded = (TOPIC_GUARD_RE.test(lower) && !isPartWithNum) || HYBRID_BOOK_TITLE_RE.test(lower);
      if (o.forceAllLeaves) {
        return !isGuarded;
      }
      if (leaf.nodeKind === 'exam') return true;
      return classifyNodeKind(leaf.name, { hasChildren: false, parentKind: 'topic' }) === 'exam';
    };

    const inspectBranch = (branchNode, isRootTarget) => {
      const children = Array.isArray(branchNode.subtopics) ? branchNode.subtopics : [];
      if (children.length === 0) {
        if (!isRootTarget) {
          if (isLeafCandidate(branchNode)) {
            examCandidates++;
            candidateLeaves.push(branchNode);
            return { leafTotal: 1, leafExams: 1 };
          }
          topicKept++;
          return { leafTotal: 1, leafExams: 0 };
        }
        return { leafTotal: 0, leafExams: 0 };
      }

      let branchLeafTotal = 0;
      let branchLeafExams = 0;
      for (let i = 0; i < children.length; i++) {
        const res = inspectBranch(children[i], false);
        branchLeafTotal += res.leafTotal;
        branchLeafExams += res.leafExams;
      }

      if (!isRootTarget) {
        const ratio = branchLeafTotal > 0 ? branchLeafExams / branchLeafTotal : 0;
        const shouldBeSet = branchLeafExams >= 2 && ratio >= 0.6;
        branchUpdates.push({ node: branchNode, kind: shouldBeSet ? 'exam_set' : 'topic' });
      }
      return { leafTotal: branchLeafTotal, leafExams: branchLeafExams };
    };

    inspectBranch(node, true);

    const st = getGlobalState();
    const cats = Array.isArray(st?.examCategories) ? st.examCategories : [];
    const targetNorm = normOutlineName(node.name);
    const hasExistingCat = Boolean(
      (node.examCategoryId && cats.some(c => c && c.id === node.examCategoryId)) ||
      cats.some(c => c && (c.masterySetNodeId === node.id || (targetNorm && normOutlineName(c.name) === targetNorm)))
    );
    const willCreateCategory = !hasExistingCat;

    if (o.dryRun) {
      return {
        ok: true,
        dryRun: true,
        targetSetName: node.name,
        totalChildren: subs.length,
        examCandidates,
        topicKept,
        willCreateCategory
      };
    }

    node.nodeKind = 'exam_set';
    candidateLeaves.forEach(leaf => {
      leaf.nodeKind = 'exam';
    });
    branchUpdates.forEach(({ node: br, kind }) => {
      br.nodeKind = kind;
    });

    const cat = ensureExamCategoryForNode(found.subject.id, node.id, { skipSave: true });

    commitMutation({
      action: 'convert-exam-set',
      subjectId: found.subject.id,
      nodeId: node.id,
      examCandidates,
      topicKept
    }, o);

    return {
      ok: true,
      dryRun: false,
      targetSetName: node.name,
      totalChildren: subs.length,
      examCandidates,
      topicKept,
      willCreateCategory,
      categoryId: cat?.id || node.examCategoryId || '',
      setNode: node
    };
  }

  function generateBatchExams(subId, parentId, config, opts) {
    ensureState();
    const sub = getSubject(subId);
    if (!sub) return { ok: false, reason: 'SUBJECT_NOT_FOUND' };

    const cfg = config || {};
    const count = Math.floor(Number(cfg.count));
    if (!Number.isFinite(count) || count < 1 || count > 200) {
      return { ok: false, reason: 'INVALID_COUNT' };
    }

    const prefix = typeof cfg.prefix === 'string' && cfg.prefix.trim() ? cfg.prefix.trim() : 'Đề số';
    const startNum = (cfg.startNum !== undefined && cfg.startNum !== null && Number.isFinite(Number(cfg.startNum)))
      ? Math.max(0, Math.floor(Number(cfg.startNum)))
      : 1;
    const padDigits = (cfg.padDigits !== undefined && cfg.padDigits !== null && Number.isFinite(Number(cfg.padDigits)))
      ? Math.max(1, Math.min(4, Math.floor(Number(cfg.padDigits))))
      : 2;
    const duration = Math.max(0, Math.round(Number(cfg.duration) || 0));
    const examSubject = VALID_EXAM_SUBJECTS.has(cfg.examSubject) ? cfg.examSubject : '';
    const autoCreateCategory = cfg.autoCreateCategory !== false;
    const requestedCatId = typeof cfg.categoryId === 'string' ? cfg.categoryId : '';

    let setNode = null;
    let childDepth = 2;

    if (!parentId) {
      const setName = (typeof cfg.setName === 'string' && cfg.setName.trim())
        ? cfg.setName.trim()
        : `${prefix} (${count} đề)`;
      setNode = normalizeNode({
        name: setName,
        nodeKind: 'exam_set',
        examDuration: duration,
        examSubject,
        examCategoryId: requestedCatId,
        viewMode: VALID_VIEW_MODES.has(cfg.viewMode) ? cfg.viewMode : 'list',
        subtopics: []
      }, 1);
      sub.topics.push(setNode);
      childDepth = 2;
    } else {
      const found = findNode(parentId, sub.id);
      if (!found || found.subject.id !== sub.id) {
        return { ok: false, reason: 'PARENT_NOT_FOUND' };
      }
      if (found.depth >= MAX_DEPTH) {
        return { ok: false, reason: 'MAX_DEPTH' };
      }
      setNode = found.node;
      setNode.nodeKind = 'exam_set';
      if (duration > 0 && !setNode.examDuration) setNode.examDuration = duration;
      if (examSubject && !setNode.examSubject) setNode.examSubject = examSubject;
      if (requestedCatId) setNode.examCategoryId = requestedCatId;
      if (!Array.isArray(setNode.subtopics)) setNode.subtopics = [];
      childDepth = found.depth + 1;
    }

    const st = getGlobalState();
    const cats = Array.isArray(st?.examCategories) ? st.examCategories : [];
    if (requestedCatId && cats.some(c => c && c.id === requestedCatId)) {
      setNode.examCategoryId = requestedCatId;
    } else if (autoCreateCategory) {
      ensureExamCategoryForNode(sub.id, setNode.id, { skipSave: true });
    }

    const existingNames = new Set(
      setNode.subtopics.map(c => normOutlineName(c?.name)).filter(Boolean)
    );
    let createdCount = 0;
    let skippedCount = 0;

    for (let i = 0; i < count; i++) {
      const num = startNum + i;
      const numStr = padDigits > 1 ? String(num).padStart(padDigits, '0') : String(num);
      const name = `${prefix} ${numStr}`;
      const norm = normOutlineName(name);
      if (existingNames.has(norm)) {
        skippedCount++;
        continue;
      }
      existingNames.add(norm);
      const child = normalizeNode({
        name,
        nodeKind: 'exam',
        examDuration: duration,
        examSubject,
        level: 0,
        status: 'todo',
        subtopics: []
      }, childDepth);
      setNode.subtopics.push(child);
      createdCount++;
    }

    commitMutation({
      action: 'batch-exams',
      subjectId: sub.id,
      nodeId: setNode.id,
      createdCount,
      skippedCount
    }, opts);

    return {
      ok: true,
      setNode,
      createdCount,
      skippedCount,
      categoryId: setNode.examCategoryId || ''
    };
  }

  function clearCategoryReferences(catId, opts) {
    ensureState();
    if (!catId) return { ok: false, clearedCount: 0 };
    const subjects = getSubjects();
    let clearedCount = 0;
    subjects.forEach(sub => {
      walkSubject(sub, (node) => {
        if (node.examCategoryId === catId) {
          node.examCategoryId = '';
          clearedCount++;
        }
      });
    });

    if (clearedCount > 0) {
      commitMutation({
        action: 'clear-category',
        categoryId: catId,
        clearedCount
      }, opts);
    }
    return { ok: true, clearedCount };
  }

  function suggestNextExamNameInSet(subId, setNodeId) {
    ensureState();
    const found = findNode(setNodeId, subId);
    if (!found || !found.node) return 'Đề số 01';

    const setNode = found.node;
    const examNodes = [];
    const directChildren = Array.isArray(setNode.subtopics) ? setNode.subtopics : [];
    directChildren.forEach(c => {
      if (c && c.nodeKind === 'exam') examNodes.push(c);
    });
    if (examNodes.length === 0) {
      walkNode(setNode, found.depth, found.parent, (n) => {
        if (n && n !== setNode && n.nodeKind === 'exam') examNodes.push(n);
      }, []);
    }

    if (examNodes.length === 0) return 'Đề số 01';

    const existingNames = new Set(
      examNodes.map(n => normOutlineName(n.name)).filter(Boolean)
    );

    let bestMatch = null;
    for (let i = 0; i < examNodes.length; i++) {
      const rawName = String(examNodes[i].name || '').trim();
      const m = rawName.match(/^(.*?)(\d+)$/);
      if (!m) continue;
      const prefix = m[1];
      const numStr = m[2];
      const num = parseInt(numStr, 10);
      if (!Number.isFinite(num)) continue;
      const padLen = numStr.length;
      if (
        !bestMatch ||
        num > bestMatch.num ||
        (num === bestMatch.num && padLen > bestMatch.padLen)
      ) {
        bestMatch = {
          prefix: prefix || 'Đề số ',
          num,
          padLen
        };
      }
    }

    if (bestMatch && bestMatch.padLen === 1) {
      for (let i = 0; i < examNodes.length; i++) {
        const m = String(examNodes[i].name || '').trim().match(/^(.*?)(\d+)$/);
        if (m && m[2].length > 1 && m[2].startsWith('0')) {
          bestMatch.padLen = Math.max(bestMatch.padLen, m[2].length);
        }
      }
    }

    const prefix = bestMatch ? bestMatch.prefix : 'Đề số ';
    const padLen = bestMatch ? bestMatch.padLen : 2;
    let nextNum = bestMatch ? (bestMatch.num + 1) : 1;

    let candidate = `${prefix}${padLen > 1 ? String(nextNum).padStart(padLen, '0') : String(nextNum)}`;
    let guard = 0;
    while (existingNames.has(normOutlineName(candidate)) && guard < 500) {
      nextNum++;
      candidate = `${prefix}${padLen > 1 ? String(nextNum).padStart(padLen, '0') : String(nextNum)}`;
      guard++;
    }
    return candidate;
  }

  function stripDiacritics(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D');
  }

  function cloneTopicsSnapshot(topics) {
    try {
      return JSON.parse(JSON.stringify(Array.isArray(topics) ? topics : []));
    } catch {
      return [];
    }
  }

  function hasLockedExamScore(node) {
    if (!node || node.nodeKind !== 'exam') return false;
    const linked = getLinkedExam(node);
    return Boolean(
      linked &&
      !linked.pending &&
      linked.totalScore !== null &&
      linked.totalScore !== undefined &&
      Number.isFinite(Number(linked.totalScore))
    );
  }

  function getHeatmapGroups(subOrId, filters = {}) {
    ensureState();
    const sub = typeof subOrId === 'string' ? getSubject(subOrId) : subOrId;
    if (!sub || !Array.isArray(sub.topics)) return [];

    const f = (filters && typeof filters === 'object') ? filters : {};
    const kind = (f.kind === 'topic' || f.kind === 'exam') ? f.kind : 'all';
    const levelRaw = f.level;
    const hasLevelFilter = levelRaw !== undefined && levelRaw !== null && levelRaw !== '' && levelRaw !== 'all';
    const levelVal = hasLevelFilter ? clampLevel(levelRaw) : -1;
    const normQuery = String(f.query || '').normalize('NFC').trim().toLowerCase();
    const foldQuery = normQuery ? stripDiacritics(normQuery).toLowerCase() : '';
    const hasQuery = Boolean(normQuery);
    const hasFilter = (kind !== 'all') || hasLevelFilter || hasQuery;

    const st = getGlobalState();
    const catsById = new Map();
    if (Array.isArray(st?.examCategories)) {
      st.examCategories.forEach(c => {
        if (c && c.id) catsById.set(c.id, c);
      });
    }

    const groups = [];
    for (let i = 0; i < sub.topics.length; i++) {
      const topNode = sub.topics[i];
      if (!topNode || typeof topNode !== 'object') continue;

      const metrics = getNodeMetrics(topNode, 1);
      const topChildren = Array.isArray(topNode.subtopics) ? topNode.subtopics : [];
      const allLeaves = [];

      if (topChildren.length === 0) {
        if (topNode.nodeKind !== 'exam_set') {
          allLeaves.push({
            node: topNode,
            depth: 1,
            parent: null,
            path: [topNode]
          });
        }
      } else {
        walkNode(topNode, 1, null, (node, depth, parent, path) => {
          const subs = Array.isArray(node.subtopics) ? node.subtopics : [];
          if (subs.length === 0) {
            allLeaves.push({ node, depth, parent, path });
          }
        }, []);
      }

      const cells = [];
      for (let j = 0; j < allLeaves.length; j++) {
        const entry = allLeaves[j];
        const leaf = entry.node;
        const leafKind = leaf.nodeKind || 'topic';
        const leafLevel = clampLevel(leaf.level);

        if (kind === 'topic') {
          if (leafKind === 'exam' || leafKind === 'exam_set') continue;
        } else if (kind === 'exam') {
          if (leafKind !== 'exam' && leafKind !== 'exam_set') continue;
        }

        if (hasLevelFilter && leafLevel !== levelVal) continue;

        const ancestorsBetween = entry.path.slice(1, -1);
        const pathText = ancestorsBetween.map(n => n?.name || '').filter(Boolean).join(' › ');
        const fullPathText = entry.path.map(n => n?.name || '').filter(Boolean).join(' › ');

        if (hasQuery) {
          const catParts = [];
          entry.path.forEach(p => {
            if (p?.examCategoryId && catsById.has(p.examCategoryId)) {
              catParts.push(catsById.get(p.examCategoryId).name || '');
            }
          });
          const rawCorpus = [
            leaf.name || '',
            leaf.note || '',
            pathText,
            topNode.name || '',
            ...catParts
          ].join(' ').normalize('NFC').toLowerCase();
          const matchedQ = rawCorpus.includes(normQuery) || (foldQuery && stripDiacritics(rawCorpus).includes(foldQuery));
          if (!matchedQ) continue;
        }

        const isExam = leafKind === 'exam';
        const linkedExam = isExam ? getLinkedExam(leaf) : null;
        cells.push({
          id: leaf.id,
          node: leaf,
          name: leaf.name || '',
          nodeKind: leafKind,
          level: leafLevel,
          status: normalizeStatus(leaf.status, leafLevel),
          priority: normalizePriority(leaf.priority),
          dueDate: leaf.dueDate || '',
          note: leaf.note || '',
          link: leaf.link || '',
          depth: entry.depth,
          parentId: entry.parent ? entry.parent.id : null,
          pathText,
          fullPathText,
          directSeconds: Math.max(0, Number(leaf.directSeconds) || 0),
          totalSeconds: Math.max(0, Number(leaf.directSeconds) || 0),
          examId: leaf.examId || '',
          linkedExam,
          hsgSyncRef: leaf.hsgSyncRef || null
        });
      }

      if (cells.length > 0 || (!hasFilter && allLeaves.length === 0)) {
        groups.push({
          id: topNode.id,
          topNode,
          name: topNode.name || '',
          nodeKind: topNode.nodeKind || 'topic',
          metrics,
          pct: metrics.pct,
          strongCount: metrics.strongLeafCount,
          totalLeafCount: allLeaves.length,
          cells
        });
      }
    }

    return groups;
  }

  function bulkUpdateNodes(subId, nodeIds, patch = {}, opts = {}) {
    ensureState();
    const sub = getSubject(subId);
    if (!sub) {
      return { ok: false, reason: 'SUBJECT_NOT_FOUND', updatedCount: 0, skippedCount: 0, previousSnapshot: null };
    }

    const previousSnapshot = cloneTopicsSnapshot(sub.topics);
    const rawIds = Array.isArray(nodeIds) ? nodeIds : (nodeIds instanceof Set ? Array.from(nodeIds) : []);
    const idSet = new Set(rawIds.map(id => String(id || '').trim()).filter(Boolean));
    if (idSet.size === 0) {
      return { ok: true, updatedCount: 0, skippedCount: 0, previousSnapshot };
    }

    const p = (patch && typeof patch === 'object') ? patch : {};
    let updatedCount = 0;
    let skippedCount = 0;
    const updatedIds = [];

    walkSubject(sub, (node) => {
      if (!idSet.has(node.id)) return;
      const subs = Array.isArray(node.subtopics) ? node.subtopics : [];
      let nodeTouched = false;
      let nodeSkipped = false;

      if (p.dueDate !== undefined) {
        node.dueDate = typeof p.dueDate === 'string' ? p.dueDate.trim() : '';
        nodeTouched = true;
      }
      if (p.priority !== undefined) {
        node.priority = normalizePriority(p.priority);
        nodeTouched = true;
      }

      if (p.level !== undefined) {
        const lvl = clampLevel(p.level);
        if (subs.length === 0) {
          if (hasLockedExamScore(node)) {
            nodeSkipped = true;
          } else {
            node.level = lvl;
            node.status = inferStatusFromLevel(lvl);
            nodeTouched = true;
          }
        } else {
          let leafUpdated = 0;
          let leafSkipped = 0;
          walkNode(node, 1, null, (desc) => {
            const dc = Array.isArray(desc.subtopics) ? desc.subtopics : [];
            if (dc.length > 0) return;
            if (hasLockedExamScore(desc)) {
              leafSkipped++;
              return;
            }
            desc.level = lvl;
            desc.status = inferStatusFromLevel(lvl);
            leafUpdated++;
          }, []);
          if (leafUpdated > 0) nodeTouched = true;
          else if (leafSkipped > 0) nodeSkipped = true;
        }
      }

      if (p.status !== undefined && VALID_STATUS_SET.has(p.status)) {
        if (subs.length === 0) {
          if (hasLockedExamScore(node) && p.level === undefined) {
            nodeSkipped = true;
          } else {
            applyStatusToLeaf(node, p.status);
            nodeTouched = true;
          }
        } else {
          let leafUpdated = 0;
          walkNode(node, 1, null, (desc) => {
            const dc = Array.isArray(desc.subtopics) ? desc.subtopics : [];
            if (dc.length > 0) return;
            if (hasLockedExamScore(desc)) return;
            applyStatusToLeaf(desc, p.status);
            leafUpdated++;
          }, []);
          if (leafUpdated > 0) nodeTouched = true;
          else nodeSkipped = true;
        }
      }

      if (nodeTouched) {
        updatedCount++;
        updatedIds.push(node.id);
      } else if (nodeSkipped) {
        skippedCount++;
      }
    });

    if (updatedCount > 0) {
      commitMutation({
        action: 'bulk-update',
        subjectId: sub.id,
        count: updatedCount,
        nodeIds: updatedIds
      }, opts);
    }

    return {
      ok: true,
      updatedCount,
      skippedCount,
      previousSnapshot
    };
  }

  function bulkMoveNodes(subId, nodeIds, targetParentId, opts = {}) {
    ensureState();
    const sub = getSubject(subId);
    if (!sub) {
      return { ok: false, reason: 'SUBJECT_NOT_FOUND', movedCount: 0, skippedCount: 0, previousSnapshot: null };
    }

    const previousSnapshot = cloneTopicsSnapshot(sub.topics);
    const rawIds = Array.isArray(nodeIds) ? nodeIds : (nodeIds instanceof Set ? Array.from(nodeIds) : []);
    const uniqueIds = [];
    const seen = new Set();
    for (let i = 0; i < rawIds.length; i++) {
      const id = String(rawIds[i] || '').trim();
      if (id && !seen.has(id)) {
        seen.add(id);
        uniqueIds.push(id);
      }
    }

    const foundMap = new Map();
    const descendantIds = new Set();
    uniqueIds.forEach(id => {
      const f = findNode(id, sub.id);
      if (f && f.subject.id === sub.id) {
        foundMap.set(id, f);
        collectSubtreeIds(f.node).forEach(sid => {
          if (sid !== id) descendantIds.add(sid);
        });
      }
    });

    const topIdSet = new Set(uniqueIds.filter(id => foundMap.has(id) && !descendantIds.has(id)));
    const orderedTopIds = [];
    walkSubject(sub, (n) => {
      if (topIdSet.has(n.id)) orderedTopIds.push(n.id);
    });

    if (orderedTopIds.length === 0) {
      return { ok: true, movedCount: 0, skippedCount: 0, previousSnapshot };
    }

    const normParentId = (typeof targetParentId === 'string' && targetParentId.trim()) ? targetParentId.trim() : null;
    let targetArr = sub.topics;
    let targetChildDepth = 1;
    let dst = null;

    if (normParentId) {
      for (let i = 0; i < orderedTopIds.length; i++) {
        const f = foundMap.get(orderedTopIds[i]);
        if (f && collectSubtreeIds(f.node).has(normParentId)) {
          return {
            ok: false,
            reason: 'CONTAINS_SELF',
            movedCount: 0,
            skippedCount: orderedTopIds.length,
            previousSnapshot
          };
        }
      }

      dst = findNode(normParentId, sub.id);
      if (!dst || dst.subject.id !== sub.id) {
        return {
          ok: false,
          reason: 'TARGET_PARENT_NOT_FOUND',
          movedCount: 0,
          skippedCount: orderedTopIds.length,
          previousSnapshot
        };
      }
      if (dst.node.nodeKind === 'exam') {
        return {
          ok: false,
          reason: 'INVALID_TARGET_KIND',
          movedCount: 0,
          skippedCount: orderedTopIds.length,
          previousSnapshot
        };
      }
      if (dst.depth >= MAX_DEPTH) {
        return {
          ok: false,
          reason: 'DEPTH_EXCEEDED',
          movedCount: 0,
          skippedCount: orderedTopIds.length,
          previousSnapshot
        };
      }

      targetChildDepth = dst.depth + 1;
      if (!Array.isArray(dst.node.subtopics)) dst.node.subtopics = [];
      targetArr = dst.node.subtopics;
    }

    let movedCount = 0;
    let skippedCount = 0;
    const movedIds = [];

    for (let i = 0; i < orderedTopIds.length; i++) {
      const nid = orderedTopIds[i];
      const src = findNode(nid, sub.id);
      if (!src || src.subject.id !== sub.id) {
        skippedCount++;
        continue;
      }
      const curParentId = src.parent ? src.parent.id : null;
      if (curParentId === normParentId) {
        continue;
      }
      const subtreeHeight = getSubtreeHeight(src.node);
      if (targetChildDepth + subtreeHeight - 1 > MAX_DEPTH) {
        skippedCount++;
        continue;
      }
      const [moved] = src.siblings.splice(src.index, 1);
      targetArr.push(moved);
      syncMovedExamRefs(sub.id, moved, targetChildDepth, dst ? dst.path : []);
      movedCount++;
      movedIds.push(moved.id);
    }

    if (movedCount > 0) {
      commitMutation({
        action: 'bulk-move',
        subjectId: sub.id,
        targetParentId: normParentId,
        movedCount,
        skippedCount,
        nodeIds: movedIds
      }, opts);
    }

    return {
      ok: true,
      movedCount,
      skippedCount,
      previousSnapshot
    };
  }

  function restoreSubjectSnapshot(subId, topicsSnapshot, opts = {}) {
    ensureState();
    const sub = getSubject(subId);
    if (!sub) return { ok: false, reason: 'SUBJECT_NOT_FOUND' };

    sub.topics = cloneTopicsSnapshot(topicsSnapshot);
    ensureState();
    for (let i = 0; i < sub.topics.length; i++) {
      syncMovedExamRefs(sub.id, sub.topics[i], 1, []);
    }

    commitMutation({
      action: 'undo-restore',
      subjectId: sub.id
    }, opts);

    return { ok: true };
  }

  function getSuggestedDeadlineForSubject(subId) {
    if (subId === 'hsg') return '2027-01-26';
    if (subId === 'toan' || subId === 'ly' || subId === 'hoa') {
      const raw = getGlobalState()?.settings?.thptDate;
      return typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim()) ? raw.trim() : '2027-06-11';
    }
    return '';
  }

  function setSubjectGoal(subId, goalPatch, opts = {}) {
    ensureState();
    const sub = getSubject(subId);
    if (!sub) return { ok: false, reason: 'SUBJECT_NOT_FOUND' };
    const clean = normalizeGoal(goalPatch);
    if (clean) sub.goal = clean;
    else delete sub.goal;

    commitMutation({
      action: 'goal-update',
      subjectId: sub.id
    }, opts);

    return { ok: true, goal: sub.goal || null, subject: sub };
  }

  function setNodeGoal(subId, nodeId, goalPatch, opts = {}) {
    ensureState();
    const found = findNode(nodeId, subId);
    if (!found) return { ok: false, reason: 'NOT_FOUND' };
    if (found.node.nodeKind !== 'exam_set') {
      return { ok: false, reason: 'INVALID_NODE_KIND' };
    }
    const clean = normalizeGoal(goalPatch);
    if (clean) found.node.goal = clean;
    else delete found.node.goal;

    commitMutation({
      action: 'goal-update',
      subjectId: found.subject.id,
      nodeId: found.node.id
    }, opts);

    return { ok: true, goal: found.node.goal || null, node: found.node };
  }

  function setNodePaperBundleMeta(subId, nodeId, meta, opts = {}) {
    ensureState();
    const found = findNode(nodeId, subId);
    if (!found) return { ok: false, reason: 'NOT_FOUND' };
    if (found.node.nodeKind === 'exam') {
      return { ok: false, reason: 'INVALID_NODE_KIND' };
    }
    const clean = normalizePaperBundleMeta(meta);
    if (clean) found.node.paperBundleMeta = clean;
    else delete found.node.paperBundleMeta;

    commitMutation({
      action: 'bundle-meta',
      subjectId: found.subject.id,
      nodeId: found.node.id
    }, opts);

    return { ok: true, paperBundleMeta: found.node.paperBundleMeta || null, node: found.node };
  }

  function clearNodePaperBundleMeta(subId, nodeId, opts = {}) {
    ensureState();
    const found = findNode(nodeId, subId);
    if (!found) return { ok: false, reason: 'NOT_FOUND' };
    delete found.node.paperBundleMeta;

    commitMutation({
      action: 'bundle-meta-clear',
      subjectId: found.subject.id,
      nodeId: found.node.id
    }, opts);

    return { ok: true, node: found.node };
  }

  function findBundleMetaForExam(examOrRef) {
    if (!examOrRef || typeof examOrRef !== 'object') return null;
    ensureState();
    const examId = typeof examOrRef.id === 'string' && examOrRef.id.trim()
      ? examOrRef.id.trim()
      : (typeof examOrRef.examId === 'string' && examOrRef.examId.trim() ? examOrRef.examId.trim() : '');
    const ref = examOrRef.masteryRef && typeof examOrRef.masteryRef === 'object'
      ? examOrRef.masteryRef
      : examOrRef;
    const examNodeId = typeof ref.nodeId === 'string' && ref.nodeId.trim()
      ? ref.nodeId.trim()
      : (typeof ref.examNodeId === 'string' && ref.examNodeId.trim() ? ref.examNodeId.trim() : '');
    const subjectId = typeof ref.subjectId === 'string' && ref.subjectId.trim() ? ref.subjectId.trim() : '';
    const setNodeId = typeof ref.setNodeId === 'string' && ref.setNodeId.trim() ? ref.setNodeId.trim() : '';

    const matchRange = (bundleNode) => {
      const meta = bundleNode && bundleNode.paperBundleMeta;
      if (!meta || !Array.isArray(meta.ranges) || !meta.ranges.length) return null;
      // Match strictly by examId first, then by linkedExamNodeId
      if (examId) {
        const idxByExam = meta.ranges.findIndex(r => r && r.linkedExamId === examId);
        if (idxByExam >= 0) return { range: meta.ranges[idxByExam], rangeIndex: idxByExam };
      }
      if (examNodeId) {
        const idxByNode = meta.ranges.findIndex(r => r && r.linkedExamNodeId === examNodeId);
        if (idxByNode >= 0) return { range: meta.ranges[idxByNode], rangeIndex: idxByNode };
      }
      return null;
    };

    // 1. Fast path: check ancestor chain of examNodeId (and explicit setNodeId)
    if (examNodeId) {
      const hit = findNode(examNodeId, subjectId || undefined);
      if (hit && Array.isArray(hit.path)) {
        for (let i = hit.path.length - 2; i >= 0; i--) {
          const anc = hit.path[i];
          const matched = matchRange(anc);
          if (matched) {
            return {
              subjectId: hit.subject.id,
              subject: hit.subject,
              bundleNode: anc,
              bundleMeta: anc.paperBundleMeta,
              range: matched.range,
              rangeIndex: matched.rangeIndex
            };
          }
        }
      }
    }
    if (setNodeId) {
      const setHit = findNode(setNodeId, subjectId || undefined);
      if (setHit && setHit.node) {
        const matched = matchRange(setHit.node);
        if (matched) {
          return {
            subjectId: setHit.subject.id,
            subject: setHit.subject,
            bundleNode: setHit.node,
            bundleMeta: setHit.node.paperBundleMeta,
            range: matched.range,
            rangeIndex: matched.rangeIndex
          };
        }
      }
    }

    // 2. Fallback scan across all subjects
    const subjects = getSubjects();
    for (let s = 0; s < subjects.length; s++) {
      const sub = subjects[s];
      let foundResult = null;
      walkSubject(sub, (node) => {
        if (foundResult || !node || node.nodeKind === 'exam') return;
        const matched = matchRange(node);
        if (matched) {
          foundResult = {
            subjectId: sub.id,
            subject: sub,
            bundleNode: node,
            bundleMeta: node.paperBundleMeta,
            range: matched.range,
            rangeIndex: matched.rangeIndex
          };
        }
      });
      if (foundResult) return foundResult;
    }
    return null;
  }

  function getSubjectDefaultMaxScore(subId) {
    if (subId === 'hsg') return 20;
    if (typeof SUBJECTS !== 'undefined' && SUBJECTS?.[subId]?.maxScore) {
      return round2(Number(SUBJECTS[subId].maxScore));
    }
    if (root?.SUBJECTS?.[subId]?.maxScore) {
      return round2(Number(root.SUBJECTS[subId].maxScore));
    }
    return 10;
  }

  function mapSubjectIdToExamKey(subObj) {
    if (!subObj) return '';
    if (VALID_EXAM_SUBJECTS.has(subObj.id)) return subObj.id;
    const low = stripDiacritics(String(subObj.name || '')).toLowerCase().trim();
    if (low.includes('hsg')) return 'hsg';
    if (low.includes('toan')) return 'toan';
    if (low.includes('ly') || low.includes('li')) return 'ly';
    if (low.includes('hoa')) return 'hoa';
    return '';
  }

  function parseLocalMidnight(dateInput) {
    if (dateInput instanceof Date && !isNaN(dateInput.getTime())) {
      return new Date(dateInput.getFullYear(), dateInput.getMonth(), dateInput.getDate());
    }
    if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim())) {
      const [y, m, d] = dateInput.trim().split('-').map(Number);
      const parsed = new Date(y, m - 1, d);
      if (!isNaN(parsed.getTime())) return parsed;
    }
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  function computeGoalPacing(params = {}) {
    const p = params && typeof params === 'object' ? params : {};
    const subjectObj = p.subjectObj || null;
    const nodeObj = p.nodeObj || null;
    const st = getGlobalState();
    const examList = Array.isArray(p.exams) ? p.exams : (Array.isArray(st?.exams) ? st.exams : []);

    const examsById = new Map();
    const examsByNodeId = new Map();
    for (let i = 0; i < examList.length; i++) {
      const ex = examList[i];
      if (!ex || typeof ex !== 'object') continue;
      if (ex.id) examsById.set(ex.id, ex);
      if (ex.masteryRef && ex.masteryRef.nodeId) {
        examsByNodeId.set(ex.masteryRef.nodeId, ex);
      }
    }

    const lookupLinkedExam = (exNode) => {
      if (!exNode) return null;
      if (exNode.examId && examsById.has(exNode.examId)) return examsById.get(exNode.examId);
      if (exNode.id && examsByNodeId.has(exNode.id)) return examsByNodeId.get(exNode.id);
      return null;
    };

    const isExamGraded = (ex) => Boolean(
      ex && !ex.pending && ex.totalScore !== null && ex.totalScore !== undefined && Number.isFinite(Number(ex.totalScore))
    );

    let maxScore = 10;
    let totalExams = 0;
    let doneExams = 0;
    let pendingExams = 0;
    let gradedCount = 0;
    let scoreSum = 0;
    let bestScoreRaw = null;
    let goal = null;

    if (nodeObj) {
      const resolvedSub = resolveExamSubject(subjectObj?.id || '', nodeObj, []);
      const examEntries = [];
      const seenNodeIds = new Set();
      walkNode(nodeObj, 1, null, (n) => {
        if (!n || n.nodeKind !== 'exam' || seenNodeIds.has(n.id)) return;
        seenNodeIds.add(n.id);
        examEntries.push({ node: n, linked: lookupLinkedExam(n) });
      }, []);

      if (Number(nodeObj.scoringTemplate?.maxScore) > 0) {
        maxScore = round2(Number(nodeObj.scoringTemplate.maxScore));
      } else if (Number(nodeObj.examMaxScore) > 0) {
        maxScore = round2(Number(nodeObj.examMaxScore));
      } else {
        const observedMaxes = new Set();
        examEntries.forEach(({ node: n, linked }) => {
          const mx = Number(linked?.maxScore) || Number(n.examMaxScore) || 0;
          if (mx > 0) observedMaxes.add(round2(mx));
        });
        if (observedMaxes.size === 1) {
          maxScore = Array.from(observedMaxes)[0];
        } else {
          maxScore = getSubjectDefaultMaxScore(resolvedSub);
        }
      }

      examEntries.forEach(({ node: n, linked }) => {
        totalExams++;
        if (isExamGraded(linked)) {
          doneExams++;
          gradedCount++;
          const exMax = Number(linked.maxScore) > 0 ? Number(linked.maxScore) : maxScore;
          const normScore = exMax === maxScore
            ? Number(linked.totalScore)
            : (Number(linked.totalScore) / exMax) * maxScore;
          scoreSum += normScore;
          if (bestScoreRaw === null || normScore > bestScoreRaw) {
            bestScoreRaw = normScore;
          }
        } else {
          if (linked && linked.pending) pendingExams++;
          if (n.status === 'done') doneExams++;
        }
      });

      goal = normalizeGoal(nodeObj.goal) || null;
    } else if (subjectObj) {
      const subId = subjectObj.id || '';
      const mappedExamKey = mapSubjectIdToExamKey(subjectObj);
      maxScore = getSubjectDefaultMaxScore(mappedExamKey || subId);

      const seenExamIds = new Set();
      const treeExamNodeIds = new Set();

      walkSubject(subjectObj, (n) => {
        if (!n) return;
        if (n.nodeKind === 'exam') {
          treeExamNodeIds.add(n.id);
          totalExams++;
          const linked = lookupLinkedExam(n);
          if (linked && linked.id) seenExamIds.add(linked.id);
          if (n.examId) seenExamIds.add(n.examId);
          if (isExamGraded(linked)) {
            doneExams++;
            gradedCount++;
            const exMax = Number(linked.maxScore) > 0 ? Number(linked.maxScore) : maxScore;
            const normScore = exMax === maxScore
              ? Number(linked.totalScore)
              : (Number(linked.totalScore) / exMax) * maxScore;
            scoreSum += normScore;
            if (bestScoreRaw === null || normScore > bestScoreRaw) {
              bestScoreRaw = normScore;
            }
          } else {
            if (linked && linked.pending) pendingExams++;
            if (n.status === 'done') doneExams++;
          }
        }
      });

      const allSubjects = Array.isArray(st?.mastery) ? st.mastery : [];
      const anyTreeNodeIds = new Set();
      allSubjects.forEach(s => {
        walkSubject(s, (n) => { if (n && n.id) anyTreeNodeIds.add(n.id); });
      });

      if (mappedExamKey) {
        for (let i = 0; i < examList.length; i++) {
          const ex = examList[i];
          if (!ex || ex.subject !== mappedExamKey) continue;
          if (ex.id && seenExamIds.has(ex.id)) continue;
          if (ex.masteryRef?.nodeId && (treeExamNodeIds.has(ex.masteryRef.nodeId) || anyTreeNodeIds.has(ex.masteryRef.nodeId))) {
            continue;
          }
          if (ex.id) seenExamIds.add(ex.id);
          totalExams++;
          if (isExamGraded(ex)) {
            doneExams++;
            gradedCount++;
            const exMax = Number(ex.maxScore) > 0 ? Number(ex.maxScore) : maxScore;
            const normScore = exMax === maxScore
              ? Number(ex.totalScore)
              : (Number(ex.totalScore) / exMax) * maxScore;
            scoreSum += normScore;
            if (bestScoreRaw === null || normScore > bestScoreRaw) {
              bestScoreRaw = normScore;
            }
          } else if (ex.pending) {
            pendingExams++;
          }
        }
      }

      goal = normalizeGoal(subjectObj.goal) || null;
    }

    const remainingExams = Math.max(0, totalExams - doneExams);
    const currentAvg = gradedCount > 0 ? round2(scoreSum / gradedCount) : null;
    const bestScore = gradedCount > 0 && bestScoreRaw !== null ? round2(bestScoreRaw) : null;

    const todayMidnight = parseLocalMidnight(p.nowDate);
    let daysLeft = null;
    let weeksLeft = 0;
    let neededPerWeek = 0;
    if (goal && goal.targetDeadline) {
      const [y, m, d] = goal.targetDeadline.split('-').map(Number);
      const deadlineMidnight = new Date(y, m - 1, d);
      if (!isNaN(deadlineMidnight.getTime())) {
        daysLeft = Math.round((deadlineMidnight - todayMidnight) / 86400000);
        if (daysLeft >= 0) {
          weeksLeft = Math.max(0.25, daysLeft / 7);
          if (remainingExams > 0) {
            neededPerWeek = Math.round((remainingExams / weeksLeft) * 10) / 10;
          }
        }
      }
    }

    const scoreReached = Boolean(
      goal && goal.targetScore !== null && goal.targetScore !== undefined && currentAvg !== null && currentAvg >= goal.targetScore
    );

    let paceStatus = 'on_track';
    if ((remainingExams === 0 && doneExams > 0 && (!goal || goal.targetScore == null || scoreReached)) || (scoreReached && remainingExams === 0)) {
      paceStatus = 'achieved';
    } else if (!goal || !goal.targetDeadline) {
      paceStatus = 'no_deadline';
    } else if (daysLeft !== null && daysLeft < 0 && (remainingExams > 0 || !scoreReached)) {
      paceStatus = 'behind';
    } else if (neededPerWeek > 6) {
      paceStatus = 'behind';
    } else if (neededPerWeek > 3) {
      paceStatus = 'tight';
    } else {
      paceStatus = 'on_track';
    }

    let progressPct = 0;
    if (goal && goal.targetScore > 0) {
      progressPct = currentAvg !== null ? Math.min(100, Math.max(0, Math.round((currentAvg / goal.targetScore) * 100))) : 0;
    } else if (totalExams > 0) {
      progressPct = Math.round((doneExams / totalExams) * 100);
    }

    return {
      hasGoal: Boolean(goal),
      goal,
      scope: nodeObj ? 'exam_set' : 'subject',
      maxScore,
      currentAvg,
      bestScore,
      totalExams,
      doneExams,
      pendingExams,
      remainingExams,
      scoreReached,
      progressPct,
      daysLeft,
      neededPerWeek,
      paceStatus
    };
  }

  const api = {
    MAX_DEPTH,
    SUBJECT_COLORS,
    MASTERY_LEVELS,
    TASK_STATUSES,
    VALID_STATUS_SET,
    VALID_PRIORITY_SET,
    VALID_NODE_KINDS,
    VALID_VIEW_MODES,
    DEPTH_LABELS,
    getDefaultMasteryData,
    normalizeGoal,
    normalizePaperBundleMeta,
    normalizeNode,
    ensureState,
    classifyNodeKind,
    getSubjects,
    getSubject,
    findNode,
    getNodePath,
    getSubtreeHeight,
    collectSubtreeIds,
    walkNode,
    walkSubject,
    getAllLeaves,
    getHeatmapGroups,
    getLinkedExam,
    getNodeMetrics,
    getSubjectMetrics,
    getSuggestedDeadlineForSubject,
    setSubjectGoal,
    setNodeGoal,
    setNodePaperBundleMeta,
    clearNodePaperBundleMeta,
    findBundleMetaForExam,
    computeGoalPacing,
    suggestLevelFromScore,
    suggestNextExamNameInSet,
    resolveExamSubject,
    resolveExamContext,
    ensureExamCategoryForNode,
    syncExamToMasteryNode,
    unlinkDeletedExam,
    setNodeKind,
    convertSubtreeToExamSet,
    generateBatchExams,
    clearCategoryReferences,
    addNode,
    updateNode,
    deleteNode,
    bulkUpdateNodes,
    bulkMoveNodes,
    restoreSubjectSnapshot,
    moveNodeOrder,
    moveNodeToPosition,
    reparentNode,
    setNodeStatus,
    setNodeLevel,
    setSubtreeLevel,
    markNodeFocused,
    creditSeconds,
    formatDurationShort,
    normOutlineName,
    parseIndentedOutline,
    mergeOutlineTree
  };

  if (root) {
    root.StudyOSMastery = api;
    if (typeof root.addEventListener === 'function') {
      root.addEventListener('studyos:synced', () => {
        ensureState();
      });

      root.addEventListener('studyos:exam-saved', (e) => {
        const exam = e && e.detail ? e.detail.exam : null;
        if (!exam) return;
        const hasRef = Boolean(exam.masteryRef && exam.masteryRef.nodeId);
        let hasLinkedNode = false;
        if (!hasRef) {
          const subjects = getSubjects();
          for (let i = 0; i < subjects.length && !hasLinkedNode; i++) {
            walkSubject(subjects[i], (n) => {
              if (n.examId === exam.id) hasLinkedNode = true;
            });
          }
        }
        if (hasRef || hasLinkedNode) {
          syncExamToMasteryNode(exam, {
            source: 'exam-sync',
            prevTotalScore: e.detail?.prevTotalScore,
            prevPending: e.detail?.prevPending
          });
        }
      });

      root.addEventListener('studyos:exam-deleted', (e) => {
        const exam = e && e.detail ? e.detail.exam : null;
        if (!exam) return;
        unlinkDeletedExam(exam, { source: 'exam-sync' });
      });
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
