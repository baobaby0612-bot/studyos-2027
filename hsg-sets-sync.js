/* ============================================================================
   StudyOS 2027 — Two-Way Sync Bridge with HSG Toán TP.HCM Exam Sets
   Exposes: window.StudyOSHsgSetsSync (and module.exports for Node tests)
============================================================================ */
(function (root) {
  const HSG_META_BRIDGE_KEY = 'hsg_exam_sets_meta_bridge_v1';
  const STUDYOS_BRIDGE_KEY = 'studyos_hsg_sets_bridge_v1';
  const DEFAULT_HSG_BASE_URL = 'https://baobaby0612-bot.github.io/hsg_toan_tphcm/';

  const SCORING_PRESETS = {
    hsg_tphcm_6: {
      key: 'hsg_tphcm_6',
      label: 'HSG TP.HCM 6 câu (4-4-3-3-3-3 = 20đ)',
      maxScore: 20,
      questions: [
        { num: 1, label: 'Câu 1', max: 4 },
        { num: 2, label: 'Câu 2', max: 4 },
        { num: 3, label: 'Câu 3', max: 3 },
        { num: 4, label: 'Câu 4', max: 3 },
        { num: 5, label: 'Câu 5', max: 3 },
        { num: 6, label: 'Câu 6', max: 3 }
      ]
    },
    hsg_5q_20: {
      key: 'hsg_5q_20',
      label: '5 câu tự luận đều (4-4-4-4-4 = 20đ)',
      maxScore: 20,
      questions: [
        { num: 1, label: 'Câu 1', max: 4 },
        { num: 2, label: 'Câu 2', max: 4 },
        { num: 3, label: 'Câu 3', max: 4 },
        { num: 4, label: 'Câu 4', max: 4 },
        { num: 5, label: 'Câu 5', max: 4 }
      ]
    },
    hsg_7q_20: {
      key: 'hsg_7q_20',
      label: '7 câu tự luận (20đ)',
      maxScore: 20,
      questions: [
        { num: 1, label: 'Câu 1', max: 3 },
        { num: 2, label: 'Câu 2', max: 3 },
        { num: 3, label: 'Câu 3', max: 3 },
        { num: 4, label: 'Câu 4', max: 3 },
        { num: 5, label: 'Câu 5', max: 3 },
        { num: 6, label: 'Câu 6', max: 2.5 },
        { num: 7, label: 'Câu 7', max: 2.5 }
      ]
    },
    essay_10_5q: {
      key: 'essay_10_5q',
      label: 'Thang 10 (5 câu x 2đ)',
      maxScore: 10,
      questions: [
        { num: 1, label: 'Câu 1', max: 2 },
        { num: 2, label: 'Câu 2', max: 2 },
        { num: 3, label: 'Câu 3', max: 2 },
        { num: 4, label: 'Câu 4', max: 2 },
        { num: 5, label: 'Câu 5', max: 2 }
      ]
    },
    mixed_20: {
      key: 'mixed_20',
      label: 'TN + Tự luận (20đ: TN 6 + Đ/S 4 + TL 4-3-3)',
      maxScore: 20,
      questions: [
        { num: 1, label: 'Phần I (TN)', max: 6 },
        { num: 2, label: 'Phần II (Đ/S)', max: 4 },
        { num: 3, label: 'Câu 1 (TL)', max: 4 },
        { num: 4, label: 'Câu 2 (TL)', max: 3 },
        { num: 5, label: 'Câu 3 (TL)', max: 3 }
      ]
    },
    tn_10: {
      key: 'tn_10',
      label: 'Thang 10 chuẩn 3 phần (3-4-3)',
      maxScore: 10,
      questions: [
        { num: 1, label: 'Phần I', max: 3 },
        { num: 2, label: 'Phần II', max: 4 },
        { num: 3, label: 'Phần III', max: 3 }
      ]
    }
  };

  let isApplyingHsgBridge = false;
  let lastMetaHash = '';
  let lastBridgeContentHash = '';
  let lastBridgePayloadStamp = 0;
  let initialized = false;

  function round2(n) {
    return Math.round((Number(n) || 0) * 100) / 100;
  }

  function clamp(n, min, max) {
    return Math.min(max, Math.max(min, n));
  }

  function getGlobalState() {
    if (typeof state !== 'undefined' && state) return state;
    if (root && root.state) return root.state;
    return null;
  }

  function getMasteryApi() {
    if (typeof StudyOSMastery !== 'undefined' && StudyOSMastery) return StudyOSMastery;
    if (root && root.StudyOSMastery) return root.StudyOSMastery;
    return null;
  }

  function getStorageRef() {
    if (typeof localStorage !== 'undefined') return localStorage;
    if (root && root.localStorage) return root.localStorage;
    return null;
  }

  function callSaveState() {
    if (typeof saveState === 'function') saveState();
    else if (root && typeof root.saveState === 'function') root.saveState();
  }

  function safeUid(prefix) {
    if (typeof uid === 'function') return uid(prefix);
    if (root && typeof root.uid === 'function') return root.uid(prefix);
    return (prefix ? prefix + '_' : '') + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
  }

  function normName(str) {
    return String(str || '')
      .normalize('NFC')
      .toLowerCase()
      .replace(/[—–\-:|/]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function normalizeScoringTemplate(rawTemplate) {
    const def = SCORING_PRESETS.hsg_tphcm_6;
    if (!rawTemplate || typeof rawTemplate !== 'object') {
      return {
        presetKey: def.key,
        maxScore: def.maxScore,
        questions: def.questions.map(q => ({ ...q }))
      };
    }
    const presetCandidate =
      typeof rawTemplate.presetKey === 'string' && SCORING_PRESETS[rawTemplate.presetKey]
        ? SCORING_PRESETS[rawTemplate.presetKey]
        : null;
    const rawQs = Array.isArray(rawTemplate.questions) && rawTemplate.questions.length > 0
      ? rawTemplate.questions
      : (presetCandidate ? presetCandidate.questions : def.questions);

    const questions = rawQs.map((q, idx) => {
      const qObj = q && typeof q === 'object' ? q : {};
      const maxVal = round2(clamp(Number(qObj.max) || 1, 0.25, 100));
      return {
        num: idx + 1,
        label: String(qObj.label || `Câu ${idx + 1}`).trim() || `Câu ${idx + 1}`,
        max: maxVal
      };
    });
    const sumMax = round2(questions.reduce((s, q) => s + q.max, 0));
    return {
      presetKey: typeof rawTemplate.presetKey === 'string' && rawTemplate.presetKey.trim()
        ? rawTemplate.presetKey.trim()
        : 'custom',
      maxScore: sumMax > 0 ? sumMax : def.maxScore,
      questions
    };
  }

  function normalizeExamScoring(rawScoring, fallbackTemplate = null) {
    if (!rawScoring || typeof rawScoring !== 'object') return null;
    const tpl = normalizeScoringTemplate(fallbackTemplate);
    const rawQs = Array.isArray(rawScoring.questions) ? rawScoring.questions : [];
    if (!rawQs.length) return null;

    const questions = rawQs.map((q, idx) => {
      const qObj = q && typeof q === 'object' ? q : {};
      const fbQ = tpl.questions[idx];
      const maxVal = round2(clamp(Number(qObj.max) || (fbQ ? fbQ.max : 1), 0.25, 100));
      let scoreVal = null;
      if (qObj.score !== null && qObj.score !== undefined && qObj.score !== '') {
        const parsed = Number(typeof qObj.score === 'string' ? qObj.score.trim().replace(',', '.') : qObj.score);
        if (Number.isFinite(parsed)) {
          scoreVal = round2(clamp(parsed, 0, maxVal));
        }
      }
      return {
        num: idx + 1,
        label: String(qObj.label || (fbQ ? fbQ.label : `Câu ${idx + 1}`)).trim() || `Câu ${idx + 1}`,
        max: maxVal,
        score: scoreVal,
        note: String(qObj.note || '').trim()
      };
    });

    const totals = calcScoringTotals({ questions });
    return {
      mode: typeof rawScoring.mode === 'string' && rawScoring.mode.trim() ? rawScoring.mode.trim() : 'hsg',
      presetKey: typeof rawScoring.presetKey === 'string' && rawScoring.presetKey.trim()
        ? rawScoring.presetKey.trim()
        : tpl.presetKey,
      maxScore: totals.maxScore,
      totalScore: totals.totalScore,
      questions
    };
  }

  function calcScoringTotals(scoring) {
    const qs = Array.isArray(scoring?.questions) ? scoring.questions : [];
    const maxScore = round2(qs.reduce((s, q) => s + (Number(q?.max) || 0), 0));
    const hasScore = qs.some(q => typeof q?.score === 'number' && Number.isFinite(q.score));
    const totalScore = hasScore
      ? round2(qs.reduce((s, q) => s + (typeof q?.score === 'number' && Number.isFinite(q.score) ? q.score : 0), 0))
      : null;
    return { maxScore, totalScore };
  }

  function buildExamDeepLink(setId, examId, opts = {}) {
    const baseRaw = (root && root.HSG_BANK_BASE_URL) || DEFAULT_HSG_BASE_URL;
    const base = baseRaw.endsWith('/') ? baseRaw : baseRaw + '/';
    const params = new URLSearchParams();
    params.set('workspace', 'exam-sets');
    if (setId) params.set('set', String(setId));
    if (examId) params.set('exam', String(examId));
    if (opts.tab) params.set('tab', String(opts.tab));
    if (opts.action) params.set('action', String(opts.action));
    return `${base}?${params.toString()}`;
  }

  function findNodeInMasteryBySyncRef(masteryApi, hsgSub, setId, examId) {
    const subjects = masteryApi.getSubjects();
    let hit = null;
    const searchOrder = hsgSub ? [hsgSub].concat(subjects.filter(s => s && s.id !== hsgSub.id)) : subjects;

    for (let i = 0; i < searchOrder.length && !hit; i++) {
      const sub = searchOrder[i];
      masteryApi.walkSubject(sub, (node, depth, parent, path) => {
        if (hit || !node || !node.hsgSyncRef) return;
        if (examId) {
          if (node.hsgSyncRef.setId === setId && node.hsgSyncRef.examId === examId) {
            hit = { subject: sub, node, parent, depth, path };
          }
        } else if (node.hsgSyncRef.setId === setId && !node.hsgSyncRef.examId) {
          hit = { subject: sub, node, parent, depth, path };
        }
      });
    }
    return hit;
  }

  function handleRemoteDeletedSet(st, masteryApi, setId) {
    let changed = false;
    let detachedExams = 0;
    const hsgSub = masteryApi.getSubject('hsg');
    const foundSet = findNodeInMasteryBySyncRef(masteryApi, hsgSub, setId, null);

    if (foundSet) {
      // Remove unstarted/ungraded nodes; preserve graded exams in state.exams
      const setNode = foundSet.node;
      const toRemoveIds = [];
      const walkCollect = (n) => {
        if (!n) return;
        const subs = Array.isArray(n.subtopics) ? n.subtopics : [];
        subs.forEach(walkCollect);
        if (n.nodeKind === 'exam') {
          const linked = masteryApi.getLinkedExam(n);
          const hasRecordedResult = Boolean(linked && (linked.pending || linked.totalScore !== null));
          if (!hasRecordedResult) {
            toRemoveIds.push(n.id);
          } else {
            delete n.hsgSyncRef;
            changed = true;
          }
        }
      };
      walkCollect(setNode);

      toRemoveIds.forEach(nid => {
        const res = masteryApi.deleteNode(foundSet.subject.id, nid, { fromHsgReconcile: true, skipSave: true, silent: true });
        if (res && res.ok) changed = true;
      });

      // Re-fetch setNode; if no remaining children, remove the empty setNode
      const refreshed = masteryApi.findNode(setNode.id, foundSet.subject.id);
      if (refreshed && (!refreshed.node.subtopics || refreshed.node.subtopics.length === 0)) {
        masteryApi.deleteNode(foundSet.subject.id, setNode.id, { fromHsgReconcile: true, skipSave: true, silent: true });
        changed = true;
      } else if (refreshed) {
        delete refreshed.node.hsgSyncRef;
        changed = true;
      }
    }

    if (Array.isArray(st.exams)) {
      st.exams.forEach(ex => {
        if (ex && ex.hsgSyncRef && ex.hsgSyncRef.setId === setId) {
          ex.hsgDetached = true;
          delete ex.hsgSyncRef;
          detachedExams++;
          changed = true;
        }
      });
    }

    return { changed, detachedExams };
  }

  function findLegacyInboxExamMatch(st, masteryApi, setName, examTitle) {
    if (!Array.isArray(st.exams)) return null;
    const normSet = normName(setName);
    const normEx = normName(examTitle);
    const normCombined = normName(`${setName} ${examTitle}`);

    return st.exams.find(ex => {
      if (!ex || ex.subject !== 'hsg') return false;
      if (ex.hsgSyncRef && ex.hsgSyncRef.examId) return false;
      if (ex.masteryRef && ex.masteryRef.nodeId && masteryApi.findNode(ex.masteryRef.nodeId, ex.masteryRef.subjectId)) {
        return false;
      }
      const nEx = normName(ex.name);
      if (!nEx) return false;
      if (nEx === normCombined || nEx === normEx) return true;
      if (normSet && normEx && nEx.includes(normSet) && nEx.includes(normEx)) return true;
      return false;
    }) || null;
  }

  function mapHsgStatusToStudyOSStatus(hsgEx) {
    if (hsgEx.pending) return 'in_progress';
    if (hsgEx.status === 'done') return 'done';
    if (hsgEx.status === 'review') return 'in_progress';
    return 'todo';
  }

  function mapStudyOSStatusToHsgStatus(node, exam) {
    if (exam) {
      if (exam.pending) return 'review';
      if (exam.totalScore !== null && exam.totalScore !== undefined) {
        if (node && Number(node.level) === 1) return 'review';
        return 'done';
      }
    }
    if (!node) return 'todo';
    if (node.status === 'done') return 'done';
    if (node.status === 'in_progress' || Number(node.level) === 1) return 'review';
    return 'todo';
  }

  function buildMetaSignature(metaPayload) {
    if (!metaPayload || !Array.isArray(metaPayload.sets)) return '';
    return JSON.stringify(metaPayload.sets.map(s => ({
      id: s.id,
      name: s.name,
      deleted: Boolean(s.deleted),
      updatedAt: s.updatedAt,
      scoringTemplate: s.scoringTemplate,
      exams: Array.isArray(s.exams) ? s.exams.map(e => [
        e.id, e.order, e.title, e.status, e.pending, e.score, e.maxScore, e.note, e.updatedAt,
        e.scoring ? e.scoring.questions : null
      ]) : []
    })));
  }

  function reconcileFromHsgMeta(metaPayload, opts = {}) {
    const st = getGlobalState();
    const masteryApi = getMasteryApi();
    if (!st || !masteryApi || !metaPayload || !Array.isArray(metaPayload.sets)) {
      return { changed: false, createdSets: 0, createdExams: 0, detachedExams: 0 };
    }

    const sig = buildMetaSignature(metaPayload);
    if (!opts.force && sig && sig === lastMetaHash) {
      return { changed: false, createdSets: 0, createdExams: 0, detachedExams: 0 };
    }

    masteryApi.ensureState();
    if (!st.settings || typeof st.settings !== 'object') st.settings = {};
    if (!Array.isArray(st.settings.hsgDismissedSyncKeys)) st.settings.hsgDismissedSyncKeys = [];
    if (!Array.isArray(st.exams)) st.exams = [];

    const dismissedSet = new Set(st.settings.hsgDismissedSyncKeys.map(String));
    const hsgSub = masteryApi.getSubject('hsg');
    if (!hsgSub) {
      return { changed: false, createdSets: 0, createdExams: 0, detachedExams: 0 };
    }

    let changed = false;
    let createdSets = 0;
    let createdExams = 0;
    let detachedExams = 0;

    // Cache lightweight metadata
    try {
      const prevCacheStr = JSON.stringify(st.settings.hsgExamSetsMetaCache || null);
      const nextCacheStr = JSON.stringify(metaPayload);
      if (prevCacheStr !== nextCacheStr) {
        st.settings.hsgExamSetsMetaCache = metaPayload;
      }
    } catch {}

    metaPayload.sets.forEach((hsgSet) => {
      if (!hsgSet || !hsgSet.id) return;

      if (hsgSet.deleted) {
        const delRes = handleRemoteDeletedSet(st, masteryApi, hsgSet.id);
        if (delRes.changed) changed = true;
        detachedExams += delRes.detachedExams;
        return;
      }

      if (dismissedSet.has(String(hsgSet.id))) {
        return;
      }

      const tpl = normalizeScoringTemplate(hsgSet.scoringTemplate);
      const setDuration = Math.max(1, Math.round(Number(hsgSet.defaultDuration) || 120));
      let foundSet = findNodeInMasteryBySyncRef(masteryApi, hsgSub, hsgSet.id, null);
      let setNode = foundSet ? foundSet.node : null;
      let setSubjectId = foundSet ? foundSet.subject.id : 'hsg';

      const nextSetSyncRef = {
        source: 'hsg_exam_sets',
        setId: hsgSet.id,
        mode: hsgSet.mode || 'pdf',
        pdfFileName: hsgSet.pdfMeta?.fileName || '',
        totalPdfPages: Number(hsgSet.pdfMeta?.totalPages) || 0,
        lastSyncedAt: Number(hsgSet.updatedAt) || Date.now()
      };

      if (!setNode) {
        const addRes = masteryApi.addNode('hsg', null, {
          name: String(hsgSet.name || 'Bộ đề HSG').trim(),
          note: String(hsgSet.description || '').trim(),
          nodeKind: 'exam_set',
          viewMode: 'grid',
          examDuration: setDuration,
          examSubject: 'hsg',
          hsgSyncRef: nextSetSyncRef,
          scoringTemplate: tpl
        }, { skipSave: true, silent: true });
        if (!addRes || !addRes.ok) return;
        setNode = addRes.node;
        setSubjectId = 'hsg';
        masteryApi.ensureExamCategoryForNode('hsg', setNode.id, { skipSave: true });
        createdSets++;
        changed = true;
      } else {
        // Update in-place without moving dragged position!
        const prevSyncedAt = Number(setNode.hsgSyncRef?.lastSyncedAt) || 0;
        const incomingSetUpdated = Number(hsgSet.updatedAt) || 0;
        if (incomingSetUpdated > prevSyncedAt) {
          if (hsgSet.name && setNode.name !== hsgSet.name) {
            setNode.name = String(hsgSet.name).trim();
            changed = true;
          }
          if (typeof hsgSet.description === 'string' && !setNode.note && hsgSet.description) {
            setNode.note = hsgSet.description;
            changed = true;
          }
          if (setNode.examDuration !== setDuration) {
            setNode.examDuration = setDuration;
            changed = true;
          }
        }
        if (JSON.stringify(setNode.scoringTemplate) !== JSON.stringify(tpl)) {
          setNode.scoringTemplate = tpl;
          changed = true;
        }
        if (
          !setNode.hsgSyncRef ||
          setNode.hsgSyncRef.mode !== nextSetSyncRef.mode ||
          setNode.hsgSyncRef.pdfFileName !== nextSetSyncRef.pdfFileName ||
          setNode.hsgSyncRef.totalPdfPages !== nextSetSyncRef.totalPdfPages ||
          incomingSetUpdated > prevSyncedAt
        ) {
          setNode.hsgSyncRef = nextSetSyncRef;
          changed = true;
        }
        if (!setNode.examCategoryId) {
          masteryApi.ensureExamCategoryForNode(setSubjectId, setNode.id, { skipSave: true });
          changed = true;
        }
      }

      const hsgExams = Array.isArray(hsgSet.exams) ? hsgSet.exams : [];
      const validExamIds = new Set();

      hsgExams.forEach((hsgEx) => {
        if (!hsgEx || !hsgEx.id) return;
        validExamIds.add(hsgEx.id);
        const dismissExamKey = `${hsgSet.id}::${hsgEx.id}`;
        if (dismissedSet.has(dismissExamKey)) return;

        let foundEx = findNodeInMasteryBySyncRef(masteryApi, hsgSub, hsgSet.id, hsgEx.id);
        let exNode = foundEx ? foundEx.node : null;
        let exSubjectId = foundEx ? foundEx.subject.id : setSubjectId;

        const exMaxScore = Number(hsgEx.maxScore) > 0 ? round2(Number(hsgEx.maxScore)) : tpl.maxScore;
        const exDuration = Math.max(1, Math.round(Number(hsgEx.duration) || setDuration));
        const nextExSyncRef = {
          source: 'hsg_exam_sets',
          setId: hsgSet.id,
          examId: hsgEx.id,
          mode: hsgEx.type || hsgSet.mode || 'pdf',
          examPages: hsgEx.examPages ? { start: hsgEx.examPages.start, end: hsgEx.examPages.end } : null,
          answerPages: hsgEx.answerPages ? { start: hsgEx.answerPages.start, end: hsgEx.answerPages.end } : null,
          pdfFileName: hsgSet.pdfMeta?.fileName || '',
          totalPdfPages: Number(hsgSet.pdfMeta?.totalPages) || 0,
          lastSyncedAt: Number(hsgEx.updatedAt) || Date.now()
        };

        if (!exNode) {
          const addExRes = masteryApi.addNode(setSubjectId, setNode.id, {
            name: String(hsgEx.title || `Đề số ${String(hsgEx.order || 1).padStart(2, '0')}`).trim(),
            note: String(hsgEx.note || '').trim(),
            nodeKind: 'exam',
            examDuration: exDuration,
            examSubject: 'hsg',
            examCategoryId: setNode.examCategoryId || '',
            examMaxScore: exMaxScore,
            hsgSyncRef: nextExSyncRef
          }, { skipSave: true, silent: true });
          if (!addExRes || !addExRes.ok) return;
          exNode = addExRes.node;
          exSubjectId = setSubjectId;
          createdExams++;
          changed = true;
        } else {
          const prevExSyncStamp = Number(exNode.hsgSyncRef?.lastSyncedAt) || 0;
          if ((Number(hsgEx.updatedAt) || 0) > prevExSyncStamp) {
            if (hsgEx.title && exNode.name !== hsgEx.title) {
              exNode.name = String(hsgEx.title).trim();
              changed = true;
            }
            if (typeof hsgEx.note === 'string' && hsgEx.note !== exNode.note && hsgEx.note !== '') {
              exNode.note = hsgEx.note;
              changed = true;
            }
          }
          if (exNode.examMaxScore !== exMaxScore) {
            exNode.examMaxScore = exMaxScore;
            changed = true;
          }
          if (exNode.examDuration !== exDuration) {
            exNode.examDuration = exDuration;
            changed = true;
          }
          exNode.hsgSyncRef = nextExSyncRef;
        }

        // Link existing exam by hsgSyncRef (e.g. after restore) or legacy hsg_exam_inbox deduplication
        let localExam = masteryApi.getLinkedExam(exNode);
        if (!localExam) {
          const bySyncRef = st.exams.find(
            ex => ex && ex.hsgSyncRef && ex.hsgSyncRef.setId === hsgSet.id && ex.hsgSyncRef.examId === hsgEx.id
          );
          if (bySyncRef) {
            bySyncRef.masteryRef = {
              subjectId: exSubjectId,
              nodeId: exNode.id,
              setNodeId: setNode.id
            };
            delete bySyncRef.hsgDetached;
            exNode.examId = bySyncRef.id;
            localExam = bySyncRef;
            masteryApi.syncExamToMasteryNode(localExam, { skipSave: true, silent: true });
            changed = true;
          }
        }
        if (!localExam) {
          const legacyMatch = findLegacyInboxExamMatch(st, masteryApi, hsgSet.name, hsgEx.title);
          if (legacyMatch) {
            legacyMatch.masteryRef = {
              subjectId: exSubjectId,
              nodeId: exNode.id,
              setNodeId: setNode.id
            };
            legacyMatch.hsgSyncRef = { setId: hsgSet.id, examId: hsgEx.id };
            if (!legacyMatch.categoryId && setNode.examCategoryId) {
              legacyMatch.categoryId = setNode.examCategoryId;
            }
            exNode.examId = legacyMatch.id;
            localExam = legacyMatch;
            masteryApi.syncExamToMasteryNode(localExam, { skipSave: true, silent: true });
            changed = true;
          }
        }

        const localExamUpdatedAt = Number(localExam?.updatedAt) || Number(exNode.hsgSyncRef?.lastSyncedAt) || 0;
        const incomingUpdatedAt = Number(hsgEx.updatedAt) || 0;
        const hasRemoteScore = hsgEx.score !== null && hsgEx.score !== undefined && !hsgEx.pending && Number.isFinite(Number(hsgEx.score));

        if (hasRemoteScore) {
          const remoteScore = round2(Number(hsgEx.score));
          if (!localExam) {
            const normalizedScoring = hsgEx.scoring
              ? normalizeExamScoring(hsgEx.scoring, tpl)
              : {
                  mode: 'hsg',
                  presetKey: tpl.presetKey,
                  maxScore: exMaxScore,
                  totalScore: remoteScore,
                  questions: tpl.questions.map(q => ({ ...q, score: null, note: '' }))
                };
            const newExam = {
              id: safeUid('exam'),
              subject: 'hsg',
              categoryId: setNode.examCategoryId || 'cat_hsg',
              name: `${hsgSet.name} — ${hsgEx.title}`,
              date: hsgEx.doneAt ? new Date(hsgEx.doneAt).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
              duration: exDuration,
              pending: false,
              scoring: normalizedScoring,
              totalScore: remoteScore,
              maxScore: normalizedScoring?.maxScore || exMaxScore,
              topics: '',
              mistakes: '',
              reasons: [],
              comment: String(hsgEx.note || '').trim(),
              updatedAt: incomingUpdatedAt || Date.now(),
              masteryRef: {
                subjectId: exSubjectId,
                nodeId: exNode.id,
                setNodeId: setNode.id
              },
              hsgSyncRef: { setId: hsgSet.id, examId: hsgEx.id }
            };
            st.exams.push(newExam);
            exNode.examId = newExam.id;
            localExam = newExam;
            masteryApi.syncExamToMasteryNode(localExam, { skipSave: true, silent: true });
            changed = true;
          } else if (
            incomingUpdatedAt > (Number(localExam.updatedAt) || 0) &&
            (Number(localExam.totalScore) !== remoteScore ||
              Number(localExam.maxScore) !== exMaxScore ||
              Boolean(localExam.pending) !== Boolean(hsgEx.pending))
          ) {
            localExam.totalScore = remoteScore;
            localExam.maxScore = exMaxScore;
            localExam.pending = false;
            localExam.updatedAt = incomingUpdatedAt;
            localExam.hsgSyncRef = { setId: hsgSet.id, examId: hsgEx.id };
            // Preserve detailed questions, reasons, and mistakes in StudyOS if remote only sent total score
            if (hsgEx.scoring && Array.isArray(hsgEx.scoring.questions) && hsgEx.scoring.questions.length > 0) {
              localExam.scoring = normalizeExamScoring(hsgEx.scoring, tpl);
            }
            masteryApi.syncExamToMasteryNode(localExam, { skipSave: true, silent: true });
            changed = true;
          }
          if (hsgEx.status === 'review' && exNode.level !== 1 && incomingUpdatedAt > localExamUpdatedAt) {
            exNode.level = 1;
            exNode.status = 'in_progress';
            changed = true;
          }
        } else if (hsgEx.pending) {
          if (exNode.status !== 'in_progress') {
            exNode.status = 'in_progress';
            changed = true;
          }
          if (!localExam) {
            const newPendingExam = {
              id: safeUid('exam'),
              subject: 'hsg',
              categoryId: setNode.examCategoryId || 'cat_hsg',
              name: `${hsgSet.name} — ${hsgEx.title}`,
              date: new Date().toISOString().slice(0, 10),
              duration: exDuration,
              pending: true,
              scoring: null,
              totalScore: null,
              maxScore: exMaxScore,
              topics: '',
              mistakes: '',
              reasons: [],
              comment: String(hsgEx.note || '').trim(),
              updatedAt: incomingUpdatedAt || Date.now(),
              masteryRef: {
                subjectId: exSubjectId,
                nodeId: exNode.id,
                setNodeId: setNode.id
              },
              hsgSyncRef: { setId: hsgSet.id, examId: hsgEx.id }
            };
            st.exams.push(newPendingExam);
            exNode.examId = newPendingExam.id;
            localExam = newPendingExam;
            masteryApi.syncExamToMasteryNode(localExam, { skipSave: true, silent: true });
            changed = true;
          } else if (!localExam.pending && incomingUpdatedAt > (Number(localExam.updatedAt) || 0)) {
            localExam.pending = true;
            localExam.totalScore = null;
            localExam.updatedAt = incomingUpdatedAt;
            masteryApi.syncExamToMasteryNode(localExam, { skipSave: true, silent: true });
            changed = true;
          }
        } else if (hsgEx.status === 'review') {
          if (exNode.level !== 1 || exNode.status !== 'in_progress') {
            exNode.level = 1;
            exNode.status = 'in_progress';
            changed = true;
          }
        } else if (hsgEx.status === 'done') {
          if (exNode.status !== 'done' || exNode.level === 0) {
            exNode.status = 'done';
            if (exNode.level === 0) exNode.level = 2;
            changed = true;
          }
        } else if (hsgEx.status === 'todo') {
          const hasGraded = Boolean(localExam && !localExam.pending && localExam.totalScore !== null);
          if (!hasGraded && (exNode.status !== 'todo' || exNode.level !== 0)) {
            exNode.status = 'todo';
            exNode.level = 0;
            changed = true;
          }
        }
      });

      // Handle exams removed in HSG
      const removedExamNodeIds = [];
      masteryApi.walkNode(setNode, 1, null, (n) => {
        if (n && n.nodeKind === 'exam' && n.hsgSyncRef && n.hsgSyncRef.setId === hsgSet.id && n.hsgSyncRef.examId) {
          if (!validExamIds.has(n.hsgSyncRef.examId)) {
            const linked = masteryApi.getLinkedExam(n);
            const hasResult = Boolean(linked && (linked.pending || linked.totalScore !== null));
            if (!hasResult) {
              removedExamNodeIds.push(n.id);
            } else {
              linked.hsgDetached = true;
              delete linked.hsgSyncRef;
              delete n.hsgSyncRef;
              detachedExams++;
              changed = true;
            }
          }
        }
      }, []);

      removedExamNodeIds.forEach(nid => {
        const res = masteryApi.deleteNode(setSubjectId, nid, { fromHsgReconcile: true, skipSave: true, silent: true });
        if (res && res.ok) changed = true;
      });

      st.exams.forEach(ex => {
        if (ex && ex.hsgSyncRef && ex.hsgSyncRef.setId === hsgSet.id && ex.hsgSyncRef.examId) {
          if (!validExamIds.has(ex.hsgSyncRef.examId)) {
            ex.hsgDetached = true;
            delete ex.hsgSyncRef;
            detachedExams++;
            changed = true;
          }
        }
      });
    });

    masteryApi.ensureState();
    lastMetaHash = sig;

    if (changed) {
      isApplyingHsgBridge = true;
      try {
        callSaveState();
        if (root && typeof root.dispatchEvent === 'function') {
          const Evt = typeof CustomEvent === 'function' ? CustomEvent : root.CustomEvent;
          if (typeof Evt === 'function') {
            root.dispatchEvent(new Evt('studyos:mastery-changed', { detail: { source: 'hsg-reconcile' } }));
          }
        }
      } finally {
        isApplyingHsgBridge = false;
      }
    }

    return { changed, createdSets, createdExams, detachedExams };
  }

  function buildStudyOSBridgePayload(opts = {}) {
    const st = getGlobalState();
    const masteryApi = getMasteryApi();
    if (!st || !masteryApi) {
      return { schemaVersion: 1, updatedAt: Date.now(), setPatches: {}, examPatches: {} };
    }

    masteryApi.ensureState();
    const setPatches = {};
    const examPatches = {};

    // Collect scheduled tasks by nodeId
    const nextScheduleByNode = new Map();
    if (Array.isArray(st.tasks)) {
      const todayIso = new Date().toISOString().slice(0, 10);
      st.tasks.forEach(t => {
        if (!t || t.done || t.status === 'done' || t.status === 'canceled' || !t.masteryExamRef || !t.masteryExamRef.nodeId) return;
        if (t.date && t.date < todayIso) return;
        let timeStr = t.startTime || '00:00';
        if (Number.isFinite(Number(t.startMin))) {
          const mins = Math.max(0, Math.round(Number(t.startMin)));
          const hh = String(Math.floor(mins / 60)).padStart(2, '0');
          const mm = String(mins % 60).padStart(2, '0');
          timeStr = `${hh}:${mm}`;
        }
        const dtStr = `${t.date || ''}T${timeStr}`;
        const prev = nextScheduleByNode.get(t.masteryExamRef.nodeId);
        if (!prev || dtStr < prev) {
          nextScheduleByNode.set(t.masteryExamRef.nodeId, dtStr);
        }
      });
    }

    const subjects = masteryApi.getSubjects();
    subjects.forEach(sub => {
      masteryApi.walkSubject(sub, (node) => {
        if (!node) return;
        if (node.nodeKind === 'exam_set' && (node.hsgSyncRef?.setId || (sub.id === 'hsg' && node.syncToHsg))) {
          const setId = node.hsgSyncRef?.setId || node.id;
          setPatches[setId] = {
            setId,
            name: node.name || 'Bộ đề HSG',
            description: node.note || '',
            defaultDuration: Number(node.examDuration) || 120,
            scoringTemplate: node.scoringTemplate || null,
            createdFromStudyOS: !node.hsgSyncRef?.setId,
            deletedInHsg: false,
            updatedAt: Number(node.updatedAt) || Number(node.hsgSyncRef?.lastSyncedAt) || Date.now(),
            lastOrigin: 'studyos'
          };
        }

        if (node.nodeKind === 'exam' && node.hsgSyncRef?.setId && node.hsgSyncRef?.examId) {
          const setId = node.hsgSyncRef.setId;
          const examId = node.hsgSyncRef.examId;
          const linked = masteryApi.getLinkedExam(node);
          const metrics = masteryApi.getNodeMetrics(node, 2);
          const key = `${setId}::${examId}`;
          const maxScore = Number(linked?.maxScore) || Number(node.examMaxScore) || 20;
          const score = linked && !linked.pending && linked.totalScore !== null && linked.totalScore !== undefined
            ? round2(Number(linked.totalScore))
            : null;
          const status = mapStudyOSStatusToHsgStatus(node, linked);
          const updatedAt = Math.max(
            Number(linked?.updatedAt) || 0,
            Number(node.updatedAt) || 0,
            Number(node.hsgSyncRef?.lastSyncedAt) || 0
          ) || Date.now();

          examPatches[key] = {
            setId,
            examId,
            title: node.name || 'Đề thi',
            status,
            pending: Boolean(linked?.pending),
            score,
            maxScore,
            scoring: linked?.scoring ? normalizeExamScoring(linked.scoring, node.scoringTemplate) : null,
            note: node.note || '',
            reasons: Array.isArray(linked?.reasons) ? linked.reasons : [],
            mistakes: String(linked?.mistakes || ''),
            comment: String(linked?.comment || ''),
            duration: Number(linked?.duration) || Number(node.examDuration) || 120,
            doneAt: status === 'done' ? (linked?.date ? new Date(linked.date).getTime() || updatedAt : updatedAt) : null,
            focusSeconds: Math.max(0, Math.round(Number(metrics.directSeconds) || 0)),
            nextScheduledAt: nextScheduleByNode.get(node.id) || '',
            studyosNodeId: node.id,
            studyosExamId: linked?.id || '',
            createdFromStudyOS: false,
            updatedAt,
            lastOrigin: 'studyos'
          };
        }
      });
    });

    // Compute content-only signature (excluding pure display stats focusSeconds/nextScheduledAt)
    const contentSig = JSON.stringify({
      setPatches: Object.values(setPatches).map(p => [p.setId, p.name, p.description, p.defaultDuration, p.scoringTemplate]),
      examPatches: Object.values(examPatches).map(p => [p.setId, p.examId, p.title, p.status, p.pending, p.score, p.maxScore, p.scoring, p.note, p.duration])
    });

    const now = Date.now();
    if (contentSig !== lastBridgeContentHash || !lastBridgePayloadStamp || opts.forceBump) {
      lastBridgeContentHash = contentSig;
      lastBridgePayloadStamp = now;
    }

    return {
      schemaVersion: 1,
      updatedAt: lastBridgePayloadStamp || now,
      setPatches,
      examPatches
    };
  }

  function writeLocalBridgeMirror(opts = {}) {
    if (isApplyingHsgBridge && !opts.force) return null;
    const payload = buildStudyOSBridgePayload(opts);
    const ls = getStorageRef();
    if (ls) {
      try {
        ls.setItem(STUDYOS_BRIDGE_KEY, JSON.stringify(payload));
      } catch (e) {
        console.warn('writeLocalBridgeMirror warning:', e);
      }
    }
    if (root) {
      root.__studyosHsgBridgeDirty = true;
    }
    return payload;
  }

  function recordStudyOSExamChange(exam) {
    if (!exam || isApplyingHsgBridge) return;
    if (exam.hsgSyncRef || exam.subject === 'hsg') {
      exam.updatedAt = Date.now();
      writeLocalBridgeMirror({ forceBump: true });
    }
  }

  function recordStudyOSNodeChange(node) {
    if (!node || isApplyingHsgBridge) return;
    if (node.hsgSyncRef || node.syncToHsg) {
      node.updatedAt = Date.now();
      writeLocalBridgeMirror({ forceBump: true });
    }
  }

  function recordFocusTimeChange() {
    if (isApplyingHsgBridge) return;
    writeLocalBridgeMirror();
  }

  function recordScheduleChange() {
    if (isApplyingHsgBridge) return;
    writeLocalBridgeMirror();
  }

  function restoreDismissedSyncKey(key) {
    const st = getGlobalState();
    if (!st || !st.settings || !Array.isArray(st.settings.hsgDismissedSyncKeys)) return false;
    if (key) {
      st.settings.hsgDismissedSyncKeys = st.settings.hsgDismissedSyncKeys.filter(k => k !== key);
    } else {
      st.settings.hsgDismissedSyncKeys = [];
    }
    callSaveState();
    if (st.settings.hsgExamSetsMetaCache) {
      return reconcileFromHsgMeta(st.settings.hsgExamSetsMetaCache, { force: true });
    }
    return true;
  }

  function init() {
    if (initialized) return;
    initialized = true;

    const ls = getStorageRef();
    if (ls) {
      try {
        const raw = ls.getItem(HSG_META_BRIDGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && Array.isArray(parsed.sets)) {
            reconcileFromHsgMeta(parsed, { fromLocalMirror: true });
          }
        }
      } catch (e) {
        console.warn('HSG meta mirror startup read warning:', e);
      }
    }

    if (root && typeof root.addEventListener === 'function') {
      root.addEventListener('storage', (e) => {
        if (!e || e.key !== HSG_META_BRIDGE_KEY || !e.newValue) return;
        try {
          const parsed = JSON.parse(e.newValue);
          if (parsed && Array.isArray(parsed.sets)) {
            reconcileFromHsgMeta(parsed, { fromLocalMirror: true });
          }
        } catch (err) {
          console.warn('HSG meta mirror storage event warning:', err);
        }
      });

      root.addEventListener('studyos:mastery-changed', (e) => {
        if (isApplyingHsgBridge || e?.detail?.source === 'hsg-reconcile') return;
        const st = getGlobalState();
        const masteryApi = getMasteryApi();
        if (e?.detail?.nodeId && masteryApi && st) {
          const found = masteryApi.findNode(e.detail.nodeId, e.detail.subjectId);
          if (found?.node && (found.node.hsgSyncRef || found.node.syncToHsg)) {
            found.node.updatedAt = Date.now();
          }
        }
        writeLocalBridgeMirror();
      });

      root.addEventListener('studyos:exam-saved', (e) => {
        if (isApplyingHsgBridge) return;
        if (e?.detail?.exam) {
          recordStudyOSExamChange(e.detail.exam);
        } else {
          writeLocalBridgeMirror();
        }
      });

      root.addEventListener('studyos:exam-deleted', () => {
        if (isApplyingHsgBridge) return;
        writeLocalBridgeMirror({ forceBump: true });
      });

      root.addEventListener('studyos:synced', () => {
        const st = getGlobalState();
        if (st?.settings?.hsgExamSetsMetaCache) {
          reconcileFromHsgMeta(st.settings.hsgExamSetsMetaCache, { fromSynced: true });
        }
      });
    }
  }

  const api = {
    HSG_META_BRIDGE_KEY,
    STUDYOS_BRIDGE_KEY,
    SCORING_PRESETS,
    normalizeScoringTemplate,
    normalizeExamScoring,
    calcScoringTotals,
    buildExamDeepLink,
    reconcileFromHsgMeta,
    buildStudyOSBridgePayload,
    writeLocalBridgeMirror,
    recordStudyOSExamChange,
    recordStudyOSNodeChange,
    recordFocusTimeChange,
    recordScheduleChange,
    restoreDismissedSyncKey,
    init
  };

  if (root) {
    root.StudyOSHsgSetsSync = api;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
