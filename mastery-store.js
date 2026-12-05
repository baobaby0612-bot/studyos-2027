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
  const DEPTH_LABELS = ['Chuyên đề / Sách', 'Chương / Phần', 'Dạng / Bài học', 'Mục nhỏ'];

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
    return target;
  }

  function ensureState() {
    const st = getGlobalState();
    if (!st) return [];
    if (!Array.isArray(st.mastery) || !st.mastery.length) {
      st.mastery = getDefaultMasteryData();
    }
    st.mastery.forEach((sub, sIdx) => {
      if (!sub || typeof sub !== 'object') return;
      if (typeof sub.id !== 'string' || !sub.id.trim()) sub.id = 'sub_' + safeUid();
      if (typeof sub.name !== 'string' || !sub.name.trim()) sub.name = 'Môn học';
      if (!sub.color) sub.color = SUBJECT_COLORS[sIdx % SUBJECT_COLORS.length];
      if (!Array.isArray(sub.topics)) sub.topics = [];
      for (let i = sub.topics.length - 1; i >= 0; i--) {
        if (!sub.topics[i] || typeof sub.topics[i] !== 'object') {
          sub.topics.splice(i, 1);
        }
      }
      for (let i = 0; i < sub.topics.length; i++) {
        normalizeNode(sub.topics[i], 1);
      }
    });
    return st.mastery;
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
        totalSeconds: 0
      };
    }

    const children = Array.isArray(node.subtopics) ? node.subtopics : [];
    const directSeconds = Math.max(0, Number(node.directSeconds) || 0);

    if (children.length === 0) {
      const lvl = clampLevel(node.level);
      const st = normalizeStatus(node.status, lvl);
      const w = MASTERY_LEVELS[lvl] ? MASTERY_LEVELS[lvl].weight : 0;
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
        totalSeconds: directSeconds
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
      totalSeconds: directSeconds + childrenSeconds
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
      totalSeconds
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

    if (typeof p.name === 'string') node.name = p.name;
    if (typeof p.note === 'string') node.note = p.note;
    if (typeof p.link === 'string') node.link = p.link;
    if (typeof p.dueDate === 'string') node.dueDate = p.dueDate;
    if (p.priority !== undefined) node.priority = normalizePriority(p.priority);
    if (p.hsgTopicId !== undefined) node.hsgTopicId = p.hsgTopicId;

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
    found.siblings.splice(found.index, 1);

    const st = getGlobalState();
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

  function reparentNode(fromSubId, nodeId, toSubId, toParentId, opts) {
    ensureState();
    const src = findNode(nodeId, fromSubId);
    if (!src) return { ok: false, reason: 'NOT_FOUND' };

    const targetSub = getSubject(toSubId || src.subject.id);
    if (!targetSub) return { ok: false, reason: 'TARGET_SUBJECT_NOT_FOUND' };

    let targetArr = targetSub.topics;
    let targetDepth = 1;

    if (toParentId) {
      const subtreeIds = collectSubtreeIds(src.node);
      if (subtreeIds.has(toParentId)) {
        return { ok: false, reason: 'CONTAINS_SELF' };
      }
      const dst = findNode(toParentId, targetSub.id);
      if (!dst || dst.subject.id !== targetSub.id) {
        return { ok: false, reason: 'TARGET_PARENT_NOT_FOUND' };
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

  function parseIndentedOutline(rawText, maxDepth = MAX_DEPTH) {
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

    return {
      nodes: roots,
      countsByLevel,
      totalCount,
      clampedCount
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
    const touchedIds = new Set();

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
        const existing = existingMap.get(norm);

        if (existing) {
          if (rawChildren.length > 0 && canRecurse) {
            if (!Array.isArray(existing.subtopics)) existing.subtopics = [];
            const prevAdded = addedNodes;
            const prevMerged = mergedBranches;
            mergeInto(existing.subtopics, rawChildren, curDepth + 1, existing.id);
            if (addedNodes > prevAdded || mergedBranches > prevMerged) {
              mergedBranches++;
              touchedIds.add(existing.id);
              if (ancestorId) touchedIds.add(ancestorId);
            } else {
              skippedDups++;
            }
          } else {
            skippedDups++;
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

    const touchedList = Array.from(touchedIds);
    if (addedNodes > 0 || mergedBranches > 0) {
      commitMutation({
        action: 'outline-import',
        subjectId: sub.id,
        parentId: parentId || null,
        addedNodes,
        mergedBranches,
        touchedIds: touchedList
      }, Object.assign({ source: 'outline-import' }, opts || {}));
    }

    return {
      ok: true,
      addedNodes,
      mergedBranches,
      skippedDups,
      clampedNodes,
      touchedIds: touchedList
    };
  }

  const api = {
    MAX_DEPTH,
    SUBJECT_COLORS,
    MASTERY_LEVELS,
    TASK_STATUSES,
    VALID_STATUS_SET,
    VALID_PRIORITY_SET,
    DEPTH_LABELS,
    getDefaultMasteryData,
    normalizeNode,
    ensureState,
    getSubjects,
    getSubject,
    findNode,
    getNodePath,
    getSubtreeHeight,
    collectSubtreeIds,
    walkNode,
    walkSubject,
    getAllLeaves,
    getNodeMetrics,
    getSubjectMetrics,
    addNode,
    updateNode,
    deleteNode,
    moveNodeOrder,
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
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
