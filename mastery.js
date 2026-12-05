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

  let activeMasterySubId = 'toan';
  let activeMasteryLevelFilter = 'all';
  let editingTopicRef = null;
  let editingSubjectId = null;
  let editingSubtopicRef = null;
  const expandedTopicIds = new Set();
  const openBulkPasteIds = new Set();
  let lastExamMaxSec = 0;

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
    const topicStats = new Map();
    const subtopicStats = new Map();
    if (typeof state === 'undefined' || !state || !Array.isArray(state.exams) || !Array.isArray(state.mastery)) {
      return { topicStats, subtopicStats };
    }

    const examsBySub = new Map();
    state.exams.forEach(ex => {
      if (!examHasLostPoints(ex)) return;
      const list = examsBySub.get(ex.subject) || [];
      list.push({ exam: ex, ctx: buildExamMatchContext(ex) });
      examsBySub.set(ex.subject, list);
    });

    state.mastery.forEach(sub => {
      const subExams = examsBySub.get(sub.id);
      if (!subExams || !subExams.length) return;

      (sub.topics || []).forEach(tp => {
        const topicExamMap = new Map();
        subExams.forEach(({ exam, ctx }) => {
          if (isNameMatchedInExam(tp.name, ctx)) {
            topicExamMap.set(exam.id, { id: exam.id, name: exam.name || 'Đề thi', date: exam.date || '' });
          }
        });

        (tp.subtopics || []).forEach(st => {
          const stExams = [];
          subExams.forEach(({ exam, ctx }) => {
            if (isNameMatchedInExam(st.name, ctx)) {
              const info = { id: exam.id, name: exam.name || 'Đề thi', date: exam.date || '' };
              stExams.push(info);
              topicExamMap.set(exam.id, info);
            }
          });
          if (stExams.length) {
            stExams.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
            subtopicStats.set(st.id, { count: stExams.length, exams: stExams });
          }
        });

        if (topicExamMap.size > 0) {
          const list = Array.from(topicExamMap.values()).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
          topicStats.set(tp.id, { count: list.length, exams: list });
        }
      });
    });

    return { topicStats, subtopicStats };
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

  function collectWeakReviewQueue(scope) {
    ensureMasteryState();
    const { topicStats, subtopicStats } = computeMasteryMistakeStats();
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
      (sub.topics || []).forEach(tp => {
        const subs = Array.isArray(tp.subtopics) ? tp.subtopics : [];
        if (subs.length > 0) {
          subs.forEach(st => {
            if (Number(st.level) === 1) {
              const normName = normalizeTopicToken(st.name);
              const recentlyScheduled = normName.length >= 3 && upcomingTitles.some(tt => tt.includes(normName));
              const stat = subtopicStats.get(st.id);
              queue.push({
                id: st.id,
                type: 'subtopic',
                subjectId: taskSubjectId,
                masterySubId: sub.id,
                subjectName: sub.name,
                subjectColor: sub.color,
                topicName: tp.name,
                name: st.name,
                note: st.note || '',
                link: st.link || '',
                errCount: stat ? stat.count : 0,
                recentlyScheduled
              });
            }
          });
        } else if (Number(tp.level) === 1) {
          const normName = normalizeTopicToken(tp.name);
          const recentlyScheduled = normName.length >= 3 && upcomingTitles.some(tt => tt.includes(normName));
          const stat = topicStats.get(tp.id);
          queue.push({
            id: tp.id,
            type: 'topic',
            subjectId: taskSubjectId,
            masterySubId: sub.id,
            subjectName: sub.name,
            subjectColor: sub.color,
            topicName: '',
            name: tp.name,
            note: tp.note || '',
            link: '',
            errCount: stat ? stat.count : 0,
            recentlyScheduled
          });
        }
      });
    });

    queue.sort((a, b) => {
      if (b.errCount !== a.errCount) return b.errCount - a.errCount;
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
              date: isoDate,
              startMin: slotStart,
              endMin: slotEnd,
              title: `[Ôn tập] ${item.name}`,
              itemName: item.name,
              subjectId: item.subjectId,
              subjectName: item.subjectName,
              subjectColor: item.subjectColor,
              topicName: item.topicName,
              note: item.note,
              link: item.link,
              errCount: item.errCount,
              recentlyScheduled: item.recentlyScheduled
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
      btnMastery.innerHTML = `<span class="nav-icon">▦</span><span>Chuyên đề</span>`;
      const analyticsBtn = nav.querySelector('[data-tab="analytics"]');
      if (analyticsBtn) nav.insertBefore(btnMastery, analyticsBtn);
      else nav.appendChild(btnMastery);
    }

    if (!document.getElementById('view-today')) {
      const secToday = document.createElement('section');
      secToday.className = 'view';
      secToday.id = 'view-today';
      secToday.innerHTML = `
        <header class="view-header">
          <div class="header-left">
            <h1 id="today-heading-date">Hôm nay</h1>
          </div>
          <div class="header-right">
            <button type="button" class="btn-ghost btn-sm" id="btn-today-goto-cal">◫ Lịch tuần</button>
            <button type="button" class="btn-ghost btn-sm" id="btn-today-goto-pomo">◎ Focus</button>
            <button type="button" class="btn-primary btn-sm" id="btn-today-add-task">+ Thêm việc</button>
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
            <h1>Bản đồ làm chủ chuyên đề</h1>
          </div>
          <div class="header-right">
            <button type="button" class="btn-ghost btn-sm" id="btn-mastery-ai-syllabus">✨ AI Tách mục lục</button>
            <button type="button" class="btn-ghost btn-sm accent-outline" id="btn-mastery-auto-schedule">⚡ Xếp lịch ôn dạng yếu</button>
            <button type="button" class="btn-ghost btn-sm" id="btn-mastery-add-sub">+ Thêm môn</button>
          </div>
        </header>
        <div class="mastery-scroll-wrap">
          <div class="filter-bar" id="mastery-subject-tabs"></div>
          <div class="mastery-summary-card" id="mastery-summary-card"></div>
          <div id="mastery-hsg-sync-panel"></div>
          <form class="mastery-add-form" id="form-mastery-add-topic">
            <input type="text" id="input-mastery-topic-name" placeholder="Nhập tên chuyên đề mới cần ôn..." required />
            <input type="text" id="input-mastery-topic-note" placeholder="Ghi chú ngắn (tùy chọn)..." />
            <button type="submit" class="btn-primary btn-sm">+ Thêm chuyên đề</button>
          </form>
          <div class="filter-bar compact" id="mastery-level-filters">
            <button type="button" class="filter-pill active" data-mlvl="all">Tất cả</button>
            <button type="button" class="filter-pill" data-mlvl="0">Chưa ôn</button>
            <button type="button" class="filter-pill" data-mlvl="1">Còn yếu</button>
            <button type="button" class="filter-pill" data-mlvl="2">Tạm ổn</button>
            <button type="button" class="filter-pill" data-mlvl="3">Vững</button>
          </div>
          <div class="mastery-topic-list" id="mastery-topic-list"></div>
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

    if (!document.getElementById('modal-mastery-edit')) {
      const wrap = document.createElement('div');
      wrap.innerHTML = `
        <div class="modal-backdrop hidden" id="modal-mastery-edit">
          <div class="modal-box">
            <div class="modal-header">
              <h2>Chỉnh sửa chuyên đề</h2>
              <button type="button" class="btn-icon" id="btn-close-mastery-edit">✕</button>
            </div>
            <form class="modal-body" id="form-mastery-edit">
              <div class="form-group">
                <label>Tên chuyên đề *</label>
                <input type="text" id="edit-mastery-name" required />
              </div>
              <div class="form-group">
                <label>Thuộc môn học</label>
                <select id="edit-mastery-move-sub"></select>
              </div>
              <div class="form-group" id="edit-mastery-level-group">
                <label>Mức độ làm chủ</label>
                <select id="edit-mastery-level">
                  <option value="0">Chưa ôn</option>
                  <option value="1">Còn yếu</option>
                  <option value="2">Tạm ổn</option>
                  <option value="3">Vững</option>
                </select>
              </div>
              <div class="mastery-auto-level-box hidden" id="edit-mastery-auto-box">
                <div class="mastery-auto-level-text" id="edit-mastery-auto-text"></div>
                <div class="mastery-auto-level-controls">
                  <select id="edit-mastery-bulk-level">
                    <option value="0">Chưa ôn</option>
                    <option value="1">Còn yếu</option>
                    <option value="2">Tạm ổn</option>
                    <option value="3">Vững</option>
                  </select>
                  <button type="button" class="btn-ghost btn-sm" id="btn-mastery-apply-all-subs">Đặt tất cả dạng con về mức này</button>
                </div>
              </div>
              <div class="form-group">
                <label>Ghi chú ôn tập (lỗi hay gặp, dạng bài cần chú ý)</label>
                <textarea id="edit-mastery-note" rows="3" placeholder="VD: Hay nhầm điều kiện cực trị, cần ôn lại bảng thế điện cực..."></textarea>
              </div>
              <div class="modal-footer">
                <button type="button" class="btn-ghost" id="btn-cancel-mastery-edit">Hủy</button>
                <button type="submit" class="btn-primary">Lưu thay đổi</button>
              </div>
            </form>
          </div>
        </div>`;
      document.body.appendChild(wrap.firstElementChild);
    }

    if (!document.getElementById('modal-mastery-subtopic-edit')) {
      const wrap = document.createElement('div');
      wrap.innerHTML = `
        <div class="modal-backdrop hidden" id="modal-mastery-subtopic-edit">
          <div class="modal-box">
            <div class="modal-header">
              <h2>Chỉnh sửa dạng toán nhỏ</h2>
              <button type="button" class="btn-icon" id="btn-close-subtopic-edit">✕</button>
            </div>
            <form class="modal-body" id="form-mastery-subtopic-edit">
              <div class="form-group">
                <label>Tên dạng toán nhỏ *</label>
                <input type="text" id="edit-subtopic-name" required />
              </div>
              <div class="form-group">
                <label>Mức độ làm chủ</label>
                <select id="edit-subtopic-level">
                  <option value="0">Chưa ôn</option>
                  <option value="1">Còn yếu</option>
                  <option value="2">Tạm ổn</option>
                  <option value="3">Vững</option>
                </select>
              </div>
              <div class="form-group">
                <label>Ghi chú công thức / bẫy hay gặp</label>
                <textarea id="edit-subtopic-note" rows="3" placeholder="VD: Chú ý dấu = tại hữu hạn điểm, kiểm tra TXĐ..."></textarea>
              </div>
              <div class="form-group">
                <label>Link bài giảng / tài liệu (tùy chọn)</label>
                <input type="text" id="edit-subtopic-link" placeholder="https://..." />
                <div class="subtopic-res-picker-wrap hidden" id="edit-subtopic-res-wrap">
                  <select id="edit-subtopic-res-picker"></select>
                </div>
              </div>
              <div class="modal-footer">
                <button type="button" class="btn-ghost" id="btn-cancel-subtopic-edit">Hủy</button>
                <button type="submit" class="btn-primary">Lưu dạng toán</button>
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

    const topicsInp = document.getElementById('exam-topics');
    if (topicsInp && !document.getElementById('exam-mastery-chips')) {
      const chipWrap = document.createElement('div');
      chipWrap.id = 'exam-mastery-chips';
      chipWrap.className = 'exam-mastery-chips';
      topicsInp.insertAdjacentElement('afterend', chipWrap);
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

    const pendingExams = (state.exams || []).filter(e => Boolean(e.pending));
    const goals = getGoalsForDate(todayISO);

    const timeline = [];

    if (state.settings.showSchoolTkb && dow >= 1 && dow <= 5) {
      SCHOOL_PERIODS.forEach(p => {
        if (p.onlyMonday && dow !== 1) return;
        const cfg = state.schoolSchedule?.[`${dow}_${p.id}`];
        const slotTasks = state.schoolDayTasks?.[`${todayISO}_${p.id}`] || [];
        const hasSubject = cfg && cfg.name && cfg.name.trim();
        if (!hasSubject && !slotTasks.length) return;
        const st = hasSubject ? getSchoolSubjectStyle(cfg.name) : { accent: '#9aa0a6' };
        timeline.push({
          kind: 'school',
          startMin: p.startMin,
          endMin: p.endMin,
          title: hasSubject ? cfg.name : p.label,
          subLabel: p.label,
          accent: st.accent,
          slotTasks,
          meta: `${todayISO}|${dow}|${p.id}`
        });
      });
    }

    if (state.settings.showFixedTkb) {
      (state.fixedTkb || []).filter(f => Number(f.dayOfWeek) === dow).forEach(f => {
        const sub = SUBJECTS[f.subject] || SUBJECTS.other;
        timeline.push({
          kind: 'fixed',
          startMin: f.startMin,
          endMin: f.endMin,
          title: f.title,
          subLabel: 'Lịch cố định',
          accent: sub.color
        });
      });
    }

    (state.tasks || []).filter(t => t.date === todayISO).forEach(t => {
      const sub = SUBJECTS[t.subject] || SUBJECTS.other;
      timeline.push({
        kind: 'task',
        startMin: t.startMin,
        endMin: t.endMin,
        title: t.title,
        subLabel: sub.name,
        accent: sub.color,
        task: t
      });
    });

    timeline.sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);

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
        return `
          <div class="today-tl-item ${isNow ? 'is-now' : ''} ${isPast ? 'is-past' : ''}"
               style="--tl-accent:${item.accent};" data-today-school="${item.meta}">
            <div class="today-tl-time">${minToTimeStr(item.startMin)}<small>${minToTimeStr(item.endMin)}</small></div>
            <div class="today-tl-body">
              <div class="today-tl-top">
                <strong class="today-tl-title">${escapeHtml(item.title)}</strong>
                <div class="today-tl-badges">${stateBadge}${taskTag}</div>
              </div>
              <div class="today-tl-sub">${escapeHtml(item.subLabel)} · TKB trường</div>
            </div>
          </div>`;
      }

      if (item.kind === 'fixed') {
        return `
          <div class="today-tl-item ${isNow ? 'is-now' : ''} ${isPast ? 'is-past' : ''}"
               style="--tl-accent:${item.accent};" data-today-fixed="true">
            <div class="today-tl-time">${minToTimeStr(item.startMin)}<small>${minToTimeStr(item.endMin)}</small></div>
            <div class="today-tl-body">
              <div class="today-tl-top">
                <strong class="today-tl-title">[TKB] ${escapeHtml(item.title)}</strong>
                <div class="today-tl-badges">${stateBadge}</div>
              </div>
              <div class="today-tl-sub">${escapeHtml(item.subLabel)}</div>
            </div>
          </div>`;
      }

      const t = item.task;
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
              <div class="today-tl-badges">${stateBadge}</div>
            </div>
            <div class="today-tl-sub">${escapeHtml(item.subLabel)} · ${STATUS_LABELS[t.status] || t.status}</div>
          </div>
        </div>`;
    }).join('') : `<div class="empty-state" style="padding:22px 12px;">Hôm nay chưa có lịch nào. Bấm <strong>+ Thêm việc</strong> để lên kế hoạch!</div>`;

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

      ${pendingExams.length ? `
        <div class="today-pending-alert" id="btn-today-open-pending">
          <span>⏳ Bạn đang có <strong>${pendingExams.length} đề Chờ chấm điểm</strong></span>
          <span class="today-alert-link">Nhập điểm →</span>
        </div>
      ` : ''}

      ${renderTodayHsgCard()}

      <div class="today-card">
        <div class="today-card-title">Mục tiêu hôm nay (tối đa 3)</div>
        <div class="today-goals-list">
          ${goals.map((g, idx) => `
            <div class="goal-item today-goal-row">
              <button type="button" class="goal-check ${g.done ? 'done' : ''}" data-today-goal-toggle="${todayISO}|${idx}">
                ${g.done ? '✓' : ''}
              </button>
              <input type="text" class="goal-input ${g.done ? 'done' : ''}"
                     data-today-goal-input="${todayISO}|${idx}"
                     value="${escapeHtml(g.text)}"
                     placeholder="Mục tiêu quan trọng ${idx + 1}..." />
            </div>
          `).join('')}
        </div>
      </div>

      <div class="today-card">
        <div class="today-card-title">Lịch trình hôm nay (${timeline.length} khung giờ)</div>
        <div class="today-tl-list">${timelineHtml}</div>
      </div>
    `;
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

  function openTopicEditModal(subId, topicId) {
    ensureMasteryState();
    const sub = state.mastery.find(s => s.id === subId);
    const tp = sub?.topics.find(x => x.id === topicId);
    if (!sub || !tp) return;
    editingTopicRef = { subId: sub.id, topicId: tp.id };

    document.getElementById('edit-mastery-name').value = tp.name || '';
    document.getElementById('edit-mastery-note').value = tp.note || '';

    const moveSel = document.getElementById('edit-mastery-move-sub');
    if (moveSel) {
      moveSel.innerHTML = state.mastery.map(s => `
        <option value="${escapeHtml(s.id)}" ${s.id === sub.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>
      `).join('');
    }

    const metrics = getTopicMetrics(tp);
    const lvlGroup = document.getElementById('edit-mastery-level-group');
    const autoBox = document.getElementById('edit-mastery-auto-box');
    if (metrics.hasSubs) {
      lvlGroup?.classList.add('hidden');
      autoBox?.classList.remove('hidden');
      const dLvl = MASTERY_LEVELS[metrics.derivedLevel] || MASTERY_LEVELS[0];
      const autoText = document.getElementById('edit-mastery-auto-text');
      if (autoText) {
        autoText.innerHTML = `Mức độ hiện đang tự tính theo <strong>${metrics.totalSubs} dạng toán nhỏ</strong> (${dLvl.label} · <strong>${metrics.pct}%</strong>).`;
      }
      const bulkSel = document.getElementById('edit-mastery-bulk-level');
      if (bulkSel) bulkSel.value = String(metrics.derivedLevel);
    } else {
      lvlGroup?.classList.remove('hidden');
      autoBox?.classList.add('hidden');
      document.getElementById('edit-mastery-level').value = String(tp.level || 0);
    }

    document.getElementById('modal-mastery-edit')?.classList.remove('hidden');
  }

  function openSubtopicEditModal(subId, topicId, subtopicId) {
    ensureMasteryState();
    const sub = state.mastery.find(s => s.id === subId);
    const tp = sub?.topics.find(x => x.id === topicId);
    const st = tp?.subtopics?.find(x => x.id === subtopicId);
    if (!sub || !tp || !st) return;

    editingSubtopicRef = { subId: sub.id, topicId: tp.id, subtopicId: st.id };
    document.getElementById('edit-subtopic-name').value = st.name || '';
    document.getElementById('edit-subtopic-level').value = String(st.level || 0);
    document.getElementById('edit-subtopic-note').value = st.note || '';
    document.getElementById('edit-subtopic-link').value = st.link || '';

    const resWrap = document.getElementById('edit-subtopic-res-wrap');
    const resPicker = document.getElementById('edit-subtopic-res-picker');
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

    document.getElementById('modal-mastery-subtopic-edit')?.classList.remove('hidden');
  }

  const HSG_BANK_URL = 'https://baobaby0612-bot.github.io/hsg_toan_tphcm/';

  function getHsgTopicSummary() {
    const remote = window.hsgRemoteProgress?.topicSummary;
    if (remote && Array.isArray(remote.topics)) return remote;
    const cached = typeof state !== 'undefined' && state?.settings?.hsgTopicSummaryCache;
    if (cached && Array.isArray(cached.topics)) return cached;
    return null;
  }

  function renderTodayHsgCard() {
    const hsg = getHsgTopicSummary();
    if (!hsg || !hsg.totalProblems) return '';
    const done = Number(hsg.totalDone) || 0;
    const review = Number(hsg.totalReview) || 0;
    const total = Number(hsg.totalProblems) || 0;
    const pct = total ? Math.round((done / total) * 100) : 0;
    return `
      <div class="today-hsg-card">
        <div class="today-hsg-head">
          <span class="today-hsg-title">📐 Ngân hàng đề HSG Toán TP.HCM</span>
          <a class="today-hsg-link" href="${HSG_BANK_URL}" target="_blank" rel="noopener noreferrer">Mở Ngân hàng đề ↗</a>
        </div>
        <div class="today-hsg-stats">
          <span>Đã thành thạo: <strong>${done}/${total}</strong> bài${review > 0 ? ` · <strong style="color:#fdd663;">${review}</strong> cần xem lại` : ''}</span>
          <span class="today-hsg-pct">${pct}%</span>
        </div>
        <div class="mastery-progress-track">
          <div class="mastery-progress-fill" style="width:${pct}%;background:var(--sub-hsg, #f28b82);"></div>
        </div>
      </div>
    `;
  }

  function renderMasteryHsgPanel(curSub) {
    const panelWrap = document.getElementById('mastery-hsg-sync-panel');
    if (!panelWrap) return;
    const hsg = getHsgTopicSummary();
    if (!curSub || curSub.id !== 'hsg' || !hsg || !Array.isArray(hsg.topics) || !hsg.topics.length) {
      panelWrap.innerHTML = '';
      return;
    }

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

    panelWrap.innerHTML = `
      <div class="mastery-hsg-panel">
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

  function renderMastery() {
    ensureMasteryState();
    const tabsWrap = document.getElementById('mastery-subject-tabs');
    const summaryWrap = document.getElementById('mastery-summary-card');
    const listWrap = document.getElementById('mastery-topic-list');
    if (!tabsWrap || !summaryWrap || !listWrap) return;

    tabsWrap.innerHTML = state.mastery.map(sub => `
      <button type="button" class="filter-pill ${sub.id === activeMasterySubId ? 'active' : ''}" data-msub="${sub.id}">
        <span class="cat-dot" style="background:${sub.color};display:inline-block;margin-right:6px;"></span>${escapeHtml(sub.name)}
      </button>
    `).join('');

    const curSub = state.mastery.find(s => s.id === activeMasterySubId) || state.mastery[0];
    const topics = curSub.topics || [];
    const total = topics.length;

    let strongCnt = 0;
    let weakCnt = 0;
    let totalSubtopics = 0;
    let weakSubtopics = 0;
    let weightSum = 0;

    topics.forEach(t => {
      const m = getTopicMetrics(t);
      weightSum += m.weight;
      if (m.derivedLevel === 3) strongCnt++;
      if (m.derivedLevel === 1) weakCnt++;
      if (m.hasSubs) {
        totalSubtopics += m.totalSubs;
        weakSubtopics += m.weakSubCount;
      }
    });

    const pct = total ? Math.round((weightSum / total) * 100) : 0;
    const subStatsHtml = totalSubtopics > 0
      ? ` · <span>${totalSubtopics} dạng nhỏ${weakSubtopics > 0 ? ` (<strong style="color:#f28b82;">${weakSubtopics} yếu</strong>)` : ''}</span>`
      : '';

    summaryWrap.innerHTML = `
      <div class="mastery-sum-top">
        <div style="min-width:0;">
          <strong style="font-size:15px;">${escapeHtml(curSub.name)}</strong>
          <div style="font-size:12px;color:var(--text-muted);margin-top:2px;">
            Vững: <strong>${strongCnt}/${total}</strong> · Còn yếu: <strong style="color:#f28b82;">${weakCnt}</strong>${subStatsHtml}
          </div>
        </div>
        <div class="mastery-sum-actions">
          <span class="mastery-pct-badge" style="color:${curSub.color};">${pct}%</span>
          <button type="button" class="btn-ghost btn-sm" id="btn-mastery-edit-sub" title="Đổi tên hoặc màu môn này">✎ Sửa môn</button>
          ${state.mastery.length > 1 ? `<button type="button" class="btn-icon" id="btn-mastery-del-sub" title="Xóa môn này">✕</button>` : ''}
        </div>
      </div>
      <div class="mastery-progress-track">
        <div class="mastery-progress-fill" style="width:${pct}%;background:${curSub.color};"></div>
      </div>
    `;

    renderMasteryHsgPanel(curSub);

    const isFiltered = activeMasteryLevelFilter !== 'all';
    const filterVal = Number(activeMasteryLevelFilter);

    const filtered = !isFiltered
      ? topics
      : topics.filter(t => {
          const m = getTopicMetrics(t);
          if (m.derivedLevel === filterVal) return true;
          if (m.hasSubs) {
            return (t.subtopics || []).some(st => Number(st.level || 0) === filterVal);
          }
          return false;
        });

    if (!filtered.length) {
      listWrap.innerHTML = `<div class="empty-state" style="padding:26px 12px;">Không có chuyên đề nào ở trạng thái này.</div>`;
      return;
    }

    const { topicStats, subtopicStats } = computeMasteryMistakeStats();

    listWrap.innerHTML = filtered.map(t => {
      const realIdx = topics.findIndex(x => x.id === t.id);
      const subs = Array.isArray(t.subtopics) ? t.subtopics : [];
      const m = getTopicMetrics(t);
      const lvl = MASTERY_LEVELS[m.derivedLevel] || MASTERY_LEVELS[0];
      const hasMatchingSub = isFiltered && m.hasSubs && subs.some(st => Number(st.level || 0) === filterVal);
      const isExpanded = expandedTopicIds.has(t.id) || hasMatchingSub;
      const isBulkOpen = openBulkPasteIds.has(t.id);
      const tErr = topicStats.get(t.id);
      const tErrHtml = tErr && tErr.count > 0
        ? `<span class="mastery-err-badge" data-err-tip="${escapeHtml(buildMistakeTooltip(tErr))}" title="${escapeHtml(buildMistakeTooltip(tErr))}" data-stop-prop="1">⚠ Sai ${tErr.count} đề</span>`
        : '';

      const subMetaHtml = m.hasSubs ? `
        <div class="mastery-topic-submeta">
          <div class="mastery-mini-progress">
            <div class="mastery-mini-fill lvl-${lvl.key}" style="width:${m.pct}%;"></div>
          </div>
          <span class="mastery-mini-text">${m.strongSubCount}/${m.totalSubs} dạng vững · ${m.pct}%</span>
        </div>
      ` : '';

      const pillHtml = m.hasSubs
        ? `<button type="button" class="mastery-lvl-pill lvl-${lvl.key} is-derived" data-m-derived-pill="${t.id}" title="Mức độ tự tính từ các dạng toán nhỏ bên trong">
             ${lvl.label} · ${m.pct}%
           </button>`
        : `<button type="button" class="mastery-lvl-pill lvl-${lvl.key}" data-m-cycle="${t.id}" title="Chạm để đổi mức độ làm chủ">
             ${lvl.label}
           </button>`;

      let panelHtml = '';
      if (isExpanded) {
        const subRowsHtml = subs.length ? subs.map((st, sIdx) => {
          const sLvl = MASTERY_LEVELS[Number(st.level) || 0] || MASTERY_LEVELS[0];
          const isSubMatch = isFiltered && Number(st.level || 0) === filterVal;
          const safeLink = st.link ? normalizeUrl(st.link) : '';
          const stErr = subtopicStats.get(st.id);
          const stErrHtml = stErr && stErr.count > 0
            ? `<span class="mastery-err-badge" data-err-tip="${escapeHtml(buildMistakeTooltip(stErr))}" title="${escapeHtml(buildMistakeTooltip(stErr))}" data-stop-prop="1">⚠ Sai ${stErr.count} đề</span>`
            : '';
          return `
            <div class="mastery-sub-row lvl-${sLvl.key} ${isSubMatch ? 'is-filter-match' : ''}">
              <div class="mastery-order-btns">
                <button type="button" class="m-ord-btn" data-ms-move="${t.id}|${st.id}|-1" ${sIdx === 0 ? 'disabled' : ''} title="Lên">▲</button>
                <button type="button" class="m-ord-btn" data-ms-move="${t.id}|${st.id}|1" ${sIdx === subs.length - 1 ? 'disabled' : ''} title="Xuống">▼</button>
              </div>
              <div class="mastery-sub-info" data-ms-edit="${t.id}|${st.id}">
                <div class="mastery-sub-name-row">
                  <span class="mastery-sub-name">${escapeHtml(st.name)}</span>
                  ${stErrHtml}
                  ${safeLink ? `<a class="mastery-sub-link" href="${escapeHtml(safeLink)}" target="_blank" rel="noopener noreferrer" title="Mở bài giảng / tài liệu" data-stop-prop="1">↗</a>` : ''}
                </div>
                ${st.note ? `<div class="mastery-sub-note">${escapeHtml(st.note)}</div>` : ''}
              </div>
              <div class="mastery-sub-actions">
                <button type="button" class="mastery-lvl-pill mastery-lvl-pill-sm lvl-${sLvl.key}" data-ms-cycle="${t.id}|${st.id}" title="Chạm để đổi mức độ">
                  ${sLvl.label}
                </button>
                <button type="button" class="btn-icon" data-ms-edit="${t.id}|${st.id}" title="Sửa dạng toán">✎</button>
                <button type="button" class="btn-icon" data-ms-del="${t.id}|${st.id}" title="Xóa dạng toán">✕</button>
              </div>
            </div>
          `;
        }).join('') : `<div class="mastery-sub-empty">Chưa có dạng toán nhỏ nào. Thêm nhanh từng dạng hoặc dán nhiều dòng bên dưới.</div>`;

        const bulkBoxHtml = isBulkOpen ? `
          <div class="mastery-bulk-box">
            <div class="mastery-bulk-hint">Dán mỗi dòng 1 dạng toán (copy từ mục lục khóa học / PDF). Tự bỏ dấu <code>-</code>, <code>•</code>, <code>*</code> ở đầu dòng.</div>
            <textarea class="ms-bulk-textarea" data-ms-bulk-text="${t.id}" rows="4" placeholder="- Dạng 1: Tính đơn điệu (hàm thường, hàm hợp)&#10;- Dạng 2: Cực trị hàm số&#10;- Dạng 3: Giá trị lớn nhất, nhỏ nhất"></textarea>
            <div class="mastery-bulk-actions">
              <button type="button" class="btn-ghost btn-sm" data-ms-toggle-bulk="${t.id}">Đóng</button>
              <button type="button" class="btn-primary btn-sm" data-ms-bulk-import="${t.id}">✓ Nhập tất cả</button>
            </div>
          </div>
        ` : '';

        panelHtml = `
          <div class="mastery-subtopics-panel">
            <div class="mastery-sub-list">${subRowsHtml}</div>
            <form class="mastery-sub-add-form" data-ms-add-form="${t.id}">
              <input type="text" class="ms-add-name" placeholder="Tên dạng toán nhỏ mới..." required />
              <input type="text" class="ms-add-note" placeholder="Ghi chú ngắn (tùy chọn)..." />
              <div class="mastery-sub-add-btns">
                <button type="submit" class="btn-primary btn-sm">+ Thêm dạng</button>
                <button type="button" class="btn-ghost btn-sm ${isBulkOpen ? 'active-toggle' : ''}" data-ms-toggle-bulk="${t.id}">📋 Dán nhiều dạng</button>
                <button type="button" class="btn-ghost btn-sm" data-ms-ai-syllabus="${t.id}" title="Dùng AI tách các dạng toán nhỏ từ ảnh chụp hoặc văn bản">✨ Tách từ ảnh/text</button>
              </div>
            </form>
            ${bulkBoxHtml}
          </div>
        `;
      }

      return `
        <div class="mastery-topic-card lvl-${lvl.key} ${isExpanded ? 'is-expanded' : ''}">
          <div class="mastery-topic-row">
            <div class="mastery-order-btns">
              <button type="button" class="m-ord-btn" data-m-move="${t.id}|-1" ${realIdx === 0 ? 'disabled' : ''} title="Lên">▲</button>
              <button type="button" class="m-ord-btn" data-m-move="${t.id}|1" ${realIdx === total - 1 ? 'disabled' : ''} title="Xuống">▼</button>
            </div>
            <button type="button" class="mastery-expand-btn ${isExpanded ? 'is-open' : ''}" data-m-toggle="${t.id}" title="${isExpanded ? 'Thu gọn dạng toán nhỏ' : 'Mở rộng dạng toán nhỏ'}">
              <span>${isExpanded ? '▾' : '▸'}</span>${m.hasSubs ? `<span class="m-sub-cnt">${m.totalSubs}</span>` : ''}
            </button>
            <div class="mastery-topic-info" data-m-toggle="${t.id}" title="Chạm để mở/thu gọn các dạng toán nhỏ">
              <div class="mastery-topic-name-row">
                <span class="mastery-topic-name">${escapeHtml(t.name)}</span>
                ${tErrHtml}
              </div>
              ${subMetaHtml}
              ${t.note ? `<div class="mastery-topic-note">${escapeHtml(t.note)}</div>` : ''}
            </div>
            <div class="mastery-topic-actions">
              ${pillHtml}
              <button type="button" class="btn-icon" data-m-edit="${t.id}" title="Sửa chuyên đề">✎</button>
              <button type="button" class="btn-icon" data-m-del="${t.id}" title="Xóa chuyên đề">✕</button>
            </div>
          </div>
          ${panelHtml}
        </div>
      `;
    }).join('');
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

    const topicChipsHtml = subObj.topics.map(t => {
      const picked = pickedSet.has(normalizeTopicToken(t.name));
      return `<button type="button" class="exam-topic-chip ${picked ? 'is-picked' : ''}" data-pick-topic="${escapeHtml(t.name)}">${picked ? '✓' : '+'} ${escapeHtml(t.name)}</button>`;
    }).join('');

    const topicsWithSubs = subObj.topics.filter(t => Array.isArray(t.subtopics) && t.subtopics.length > 0);
    let subchipsHtml = '';
    if (topicsWithSubs.length > 0) {
      const groupsHtml = topicsWithSubs.map(t => `
        <span class="exam-chip-group">
          <span class="exam-chip-group-title">${escapeHtml(t.name)}:</span>
          ${t.subtopics.map(st => {
            const picked = pickedSet.has(normalizeTopicToken(st.name));
            return `<button type="button" class="exam-topic-chip subchip ${picked ? 'is-picked' : ''}" data-pick-topic="${escapeHtml(st.name)}">${picked ? '✓' : '+'} ${escapeHtml(st.name)}</button>`;
          }).join('')}
        </span>
      `).join('');
      subchipsHtml = `
        <div class="exam-subchips-wrap">
          <span class="exam-chips-label">Dạng toán nhỏ:</span>
          ${groupsHtml}
        </div>
      `;
    }

    wrap.innerHTML = `
      <div class="exam-chips-row">
        <span class="exam-chips-label">Gợi ý chuyên đề:</span>
        ${topicChipsHtml}
      </div>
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
    selected.forEach(s => {
      if (!earliestDate || s.date < earliestDate) earliestDate = s.date;
      const safeLink = s.link ? normalizeUrl(s.link) : '';
      const lessonLinks = safeLink
        ? [{ id: uid(), title: `Bài giảng: ${s.itemName}`, url: safeLink }]
        : [];
      const noteParts = [];
      if (s.topicName) noteParts.push(`Chuyên đề: ${s.topicName}`);
      if (s.errCount > 0) noteParts.push(`Từng sai trong ${s.errCount} đề thi`);
      if (s.note) noteParts.push(s.note);

      state.tasks.push({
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
      });
    });

    saveState();
    document.getElementById('modal-auto-review')?.classList.add('hidden');
    window.switchTab('calendar');
    if (earliestDate && typeof window.jumpCalendarToDate === 'function') {
      window.jumpCalendarToDate(earliestDate);
    } else if (typeof renderCalendar === 'function') {
      renderCalendar();
    }
    showToast(`Đã đẩy ${selected.length} buổi ôn dạng yếu vào Lịch tuần!`);
  }

  function handleExamSavedForMastery(exam) {
    ensureMasteryState();
    if (document.getElementById('view-mastery')?.classList.contains('active')) {
      renderMastery();
    }
    if (!exam || exam.pending || !examHasLostPoints(exam)) return;

    const sub = state.mastery.find(s => s.id === exam.subject);
    if (!sub || !Array.isArray(sub.topics)) return;

    const ctx = buildExamMatchContext(exam);
    const candidates = [];
    const seenIds = new Set();

    sub.topics.forEach(tp => {
      const subs = Array.isArray(tp.subtopics) ? tp.subtopics : [];
      if (subs.length > 0) {
        subs.forEach(st => {
          if (Number(st.level) !== 1 && isNameMatchedInExam(st.name, ctx) && !seenIds.has(st.id)) {
            seenIds.add(st.id);
            candidates.push({ ref: st, name: st.name });
          }
        });
      } else if (Number(tp.level) !== 1 && isNameMatchedInExam(tp.name, ctx) && !seenIds.has(tp.id)) {
        seenIds.add(tp.id);
        candidates.push({ ref: tp, name: tp.name });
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
      candidates.forEach(c => { c.ref.level = 1; });
      saveState();
      renderMastery();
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
    const sub = detectActiveExamSubject();
    const defaultMins = SUBJECTS[sub]?.defaultTime || 50;
    const customMins = parseInt(document.getElementById('pomo-exam-custom-mins')?.value, 10) || defaultMins;
    const isCustom = document.querySelector('#pomo-exam-tabs .pomo-mode-btn.active')?.dataset?.examPreset === 'custom';
    const baseMins = isCustom ? customMins : defaultMins;
    const baseTotal = Math.max(baseMins * 60, lastExamMaxSec || baseMins * 60);

    const clockEl = document.getElementById('pomo-clock-display');
    const remSec = parseClockToSec(clockEl?.textContent || '');

    let elapsedMin = baseMins;
    if (remSec !== null && remSec < baseTotal) {
      elapsedMin = Math.max(1, Math.round((baseTotal - remSec) / 60));
    }

    const nameInp = document.getElementById('pomo-exam-name');
    const examName = (nameInp?.value || '').trim();

    document.getElementById('bridge-exam-subject').value = sub;
    document.getElementById('bridge-exam-duration').value = elapsedMin;
    document.getElementById('bridge-exam-name').value = examName;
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
    const origSwitchTab = window.switchTab;
    window.switchTab = function (tabName) {
      if (typeof origSwitchTab === 'function') origSwitchTab(tabName);
      if (tabName === 'today') renderTodayDashboard();
      if (tabName === 'mastery') renderMastery();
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

    const todayBody = document.getElementById('today-dashboard-body');
    todayBody?.addEventListener('click', (e) => {
      if (e.target.closest('#btn-today-open-pending')) {
        window.switchTab('exams');
        document.getElementById('filter-pill-pending')?.click();
        return;
      }

      const gBtn = e.target.closest('[data-today-goal-toggle]');
      if (gBtn) {
        const [iso, idx] = gBtn.dataset.todayGoalToggle.split('|');
        const goals = getGoalsForDate(iso);
        goals[Number(idx)].done = !goals[Number(idx)].done;
        saveState();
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
      goals[Number(idx)].text = inp.value.trim();
      saveState();
      if (typeof renderCalendar === 'function') renderCalendar();
    });

    const origSave = window.saveState;
    if (typeof origSave === 'function') {
      window.saveState = function () {
        origSave();
        if (document.getElementById('view-today')?.classList.contains('active')) {
          renderTodayDashboard();
        }
      };
    }

    // Topic Mastery events
    document.getElementById('mastery-subject-tabs')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-msub]');
      if (!btn) return;
      activeMasterySubId = btn.dataset.msub;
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

    document.getElementById('form-mastery-add-topic')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const nameInp = document.getElementById('input-mastery-topic-name');
      const noteInp = document.getElementById('input-mastery-topic-note');
      const name = nameInp.value.trim();
      if (!name) return;
      ensureMasteryState();
      const curSub = state.mastery.find(s => s.id === activeMasterySubId);
      if (!curSub) return;
      curSub.topics.push({
        id: 'tp_' + uid(),
        name,
        level: 0,
        note: noteInp.value.trim(),
        subtopics: []
      });
      nameInp.value = '';
      noteInp.value = '';
      saveState();
      renderMastery();
      showToast('Đã thêm chuyên đề mới!');
    });

    const topicListEl = document.getElementById('mastery-topic-list');

    topicListEl?.addEventListener('submit', (e) => {
      const addForm = e.target.closest('[data-ms-add-form]');
      if (!addForm) return;
      e.preventDefault();
      ensureMasteryState();
      const curSub = state.mastery.find(s => s.id === activeMasterySubId);
      const tid = addForm.dataset.msAddForm;
      const tp = curSub?.topics.find(x => x.id === tid);
      if (!tp) return;
      const nameInp = addForm.querySelector('.ms-add-name');
      const noteInp = addForm.querySelector('.ms-add-note');
      const name = (nameInp?.value || '').trim();
      if (!name) return;
      if (!Array.isArray(tp.subtopics)) tp.subtopics = [];
      tp.subtopics.push({
        id: 'st_' + uid(),
        name,
        level: 0,
        note: (noteInp?.value || '').trim(),
        link: ''
      });
      expandedTopicIds.add(tp.id);
      saveState();
      renderMastery();
      showToast('Đã thêm dạng toán nhỏ!');
    });

    topicListEl?.addEventListener('click', async (e) => {
      const errBadge = e.target.closest('.mastery-err-badge');
      if (errBadge && errBadge.dataset.errTip) {
        e.stopPropagation();
        showToast(errBadge.dataset.errTip.replace(/\n/g, ' '));
        return;
      }
      if (e.target.closest('[data-stop-prop="1"]')) return;

      const curSub = state.mastery.find(s => s.id === activeMasterySubId);
      if (!curSub) return;

      // Subtopic actions (kiểm tra trước vì nằm trong topic card)
      const msCyc = e.target.closest('[data-ms-cycle]');
      if (msCyc) {
        const [tid, stid] = msCyc.dataset.msCycle.split('|');
        const tp = curSub.topics.find(x => x.id === tid);
        const st = tp?.subtopics?.find(x => x.id === stid);
        if (st) {
          st.level = (Number(st.level || 0) + 1) % 4;
          saveState();
          renderMastery();
        }
        return;
      }

      const msMove = e.target.closest('[data-ms-move]');
      if (msMove) {
        const [tid, stid, dirStr] = msMove.dataset.msMove.split('|');
        const dir = Number(dirStr);
        const tp = curSub.topics.find(x => x.id === tid);
        if (tp && Array.isArray(tp.subtopics)) {
          const idx = tp.subtopics.findIndex(x => x.id === stid);
          const target = idx + dir;
          if (idx >= 0 && target >= 0 && target < tp.subtopics.length) {
            const [moved] = tp.subtopics.splice(idx, 1);
            tp.subtopics.splice(target, 0, moved);
            saveState();
            renderMastery();
          }
        }
        return;
      }

      const msDel = e.target.closest('[data-ms-del]');
      if (msDel) {
        const [tid, stid] = msDel.dataset.msDel.split('|');
        const tp = curSub.topics.find(x => x.id === tid);
        const st = tp?.subtopics?.find(x => x.id === stid);
        const ok = await askConfirm({
          title: 'Xóa dạng toán nhỏ?',
          message: `Bạn có chắc muốn xóa dạng "${st?.name || ''}" không?`,
          confirmText: 'Xóa',
          danger: true
        });
        if (!ok || !tp) return;
        tp.subtopics = (tp.subtopics || []).filter(x => x.id !== stid);
        saveState();
        renderMastery();
        return;
      }

      const msEdit = e.target.closest('[data-ms-edit]');
      if (msEdit) {
        const [tid, stid] = msEdit.dataset.msEdit.split('|');
        openSubtopicEditModal(curSub.id, tid, stid);
        return;
      }

      const bulkToggle = e.target.closest('[data-ms-toggle-bulk]');
      if (bulkToggle) {
        const tid = bulkToggle.dataset.msToggleBulk;
        if (openBulkPasteIds.has(tid)) {
          openBulkPasteIds.delete(tid);
        } else {
          expandedTopicIds.add(tid);
          openBulkPasteIds.add(tid);
        }
        renderMastery();
        if (openBulkPasteIds.has(tid)) {
          setTimeout(() => {
            document.querySelector(`[data-ms-bulk-text="${tid}"]`)?.focus();
          }, 20);
        }
        return;
      }

      const aiSubBtn = e.target.closest('[data-ms-ai-syllabus]');
      if (aiSubBtn) {
        const tid = aiSubBtn.dataset.msAiSyllabus;
        if (window.StudyOSAuto && typeof window.StudyOSAuto.openAiSyllabusModal === 'function') {
          window.StudyOSAuto.openAiSyllabusModal({
            subjectId: curSub.id,
            targetTopicId: tid,
            onImported: (info) => {
              if (info?.subjectId) activeMasterySubId = info.subjectId;
              (info?.touchedTopicIds || [tid]).forEach(id => expandedTopicIds.add(id));
              ensureMasteryState();
              renderMastery();
            }
          });
        } else {
          showToast('Trợ lý AI chưa sẵn sàng, hãy tải lại trang.');
        }
        return;
      }

      const bulkImport = e.target.closest('[data-ms-bulk-import]');
      if (bulkImport) {
        const tid = bulkImport.dataset.msBulkImport;
        const tp = curSub.topics.find(x => x.id === tid);
        const ta = topicListEl.querySelector(`[data-ms-bulk-text="${tid}"]`);
        if (!tp || !ta) return;
        if (!Array.isArray(tp.subtopics)) tp.subtopics = [];

        const existingKeys = new Set(tp.subtopics.map(s => (s.name || '').trim().toLowerCase()));
        const rawLines = (ta.value || '').split(/\r?\n/);
        let added = 0;
        let skipped = 0;

        rawLines.forEach(line => {
          const cleaned = line.trim().replace(/^[-•*+]\s+/, '').trim();
          if (!cleaned) return;
          const key = cleaned.toLowerCase();
          if (existingKeys.has(key)) {
            skipped++;
            return;
          }
          existingKeys.add(key);
          tp.subtopics.push({
            id: 'st_' + uid(),
            name: cleaned,
            level: 0,
            note: '',
            link: ''
          });
          added++;
        });

        if (added > 0) {
          expandedTopicIds.add(tid);
          openBulkPasteIds.delete(tid);
          saveState();
          renderMastery();
          showToast(skipped > 0
            ? `Đã thêm ${added} dạng (bỏ qua ${skipped} dòng trùng).`
            : `Đã thêm ${added} dạng toán nhỏ!`);
        } else if (skipped > 0) {
          showToast(`Tất cả ${skipped} dòng đều đã tồn tại.`);
        } else {
          showToast('Chưa có dòng hợp lệ để nhập.');
        }
        return;
      }

      // Topic-level actions
      const derivedPill = e.target.closest('[data-m-derived-pill]');
      if (derivedPill) {
        const tid = derivedPill.dataset.mDerivedPill;
        if (expandedTopicIds.has(tid)) expandedTopicIds.delete(tid);
        else expandedTopicIds.add(tid);
        renderMastery();
        showToast('Mức độ đang tự tính từ các dạng toán nhỏ bên trong.');
        return;
      }

      const cycBtn = e.target.closest('[data-m-cycle]');
      if (cycBtn) {
        const tp = curSub.topics.find(x => x.id === cycBtn.dataset.mCycle);
        if (tp) {
          tp.level = (Number(tp.level || 0) + 1) % 4;
          saveState();
          renderMastery();
        }
        return;
      }

      const moveBtn = e.target.closest('[data-m-move]');
      if (moveBtn) {
        const [tid, dirStr] = moveBtn.dataset.mMove.split('|');
        const dir = Number(dirStr);
        const idx = curSub.topics.findIndex(x => x.id === tid);
        const target = idx + dir;
        if (idx >= 0 && target >= 0 && target < curSub.topics.length) {
          const [moved] = curSub.topics.splice(idx, 1);
          curSub.topics.splice(target, 0, moved);
          saveState();
          renderMastery();
        }
        return;
      }

      const delBtn = e.target.closest('[data-m-del]');
      if (delBtn) {
        const tp = curSub.topics.find(x => x.id === delBtn.dataset.mDel);
        const subCount = Array.isArray(tp?.subtopics) ? tp.subtopics.length : 0;
        const ok = await askConfirm({
          title: 'Xóa chuyên đề?',
          message: subCount > 0
            ? `Chuyên đề "${tp?.name || ''}" đang có ${subCount} dạng toán nhỏ bên trong. Bạn có chắc muốn xóa toàn bộ không?`
            : `Bạn có chắc muốn xóa chuyên đề "${tp?.name || ''}" không?`,
          confirmText: 'Xóa',
          danger: true
        });
        if (!ok) return;
        curSub.topics = curSub.topics.filter(x => x.id !== delBtn.dataset.mDel);
        expandedTopicIds.delete(delBtn.dataset.mDel);
        openBulkPasteIds.delete(delBtn.dataset.mDel);
        saveState();
        renderMastery();
        return;
      }

      const editBtn = e.target.closest('[data-m-edit]');
      if (editBtn) {
        openTopicEditModal(curSub.id, editBtn.dataset.mEdit);
        return;
      }

      const toggleBtn = e.target.closest('[data-m-toggle]');
      if (toggleBtn) {
        const tid = toggleBtn.dataset.mToggle;
        if (expandedTopicIds.has(tid)) expandedTopicIds.delete(tid);
        else expandedTopicIds.add(tid);
        renderMastery();
      }
    });

    // Modal Sửa Chuyên đề
    const closeEditModal = () => document.getElementById('modal-mastery-edit')?.classList.add('hidden');
    document.getElementById('btn-close-mastery-edit')?.addEventListener('click', closeEditModal);
    document.getElementById('btn-cancel-mastery-edit')?.addEventListener('click', closeEditModal);
    document.getElementById('modal-mastery-edit')?.addEventListener('click', (e) => {
      if (e.target.id === 'modal-mastery-edit') closeEditModal();
    });

    document.getElementById('btn-mastery-apply-all-subs')?.addEventListener('click', () => {
      if (!editingTopicRef) return;
      const sub = state.mastery.find(s => s.id === editingTopicRef.subId);
      const tp = sub?.topics.find(x => x.id === editingTopicRef.topicId);
      if (!tp || !Array.isArray(tp.subtopics) || !tp.subtopics.length) return;
      const newLvl = Number(document.getElementById('edit-mastery-bulk-level')?.value) || 0;
      tp.subtopics.forEach(st => { st.level = newLvl; });
      saveState();
      renderMastery();
      const m = getTopicMetrics(tp);
      const dLvl = MASTERY_LEVELS[m.derivedLevel] || MASTERY_LEVELS[0];
      const autoText = document.getElementById('edit-mastery-auto-text');
      if (autoText) {
        autoText.innerHTML = `Mức độ hiện đang tự tính theo <strong>${m.totalSubs} dạng toán nhỏ</strong> (${dLvl.label} · <strong>${m.pct}%</strong>).`;
      }
      showToast(`Đã đặt toàn bộ ${tp.subtopics.length} dạng con sang "${dLvl.label}".`);
    });

    document.getElementById('form-mastery-edit')?.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!editingTopicRef) return;
      const oldSub = state.mastery.find(s => s.id === editingTopicRef.subId);
      const idx = oldSub ? oldSub.topics.findIndex(x => x.id === editingTopicRef.topicId) : -1;
      if (!oldSub || idx < 0) {
        closeEditModal();
        return;
      }
      const tp = oldSub.topics[idx];
      tp.name = document.getElementById('edit-mastery-name').value.trim();
      tp.note = document.getElementById('edit-mastery-note').value.trim();
      if (!Array.isArray(tp.subtopics) || !tp.subtopics.length) {
        tp.level = Number(document.getElementById('edit-mastery-level').value) || 0;
      }

      const targetSubId = document.getElementById('edit-mastery-move-sub')?.value || oldSub.id;
      let movedMsg = '';
      if (targetSubId !== oldSub.id) {
        const targetSub = state.mastery.find(s => s.id === targetSubId);
        if (targetSub) {
          oldSub.topics.splice(idx, 1);
          targetSub.topics.push(tp);
          activeMasterySubId = targetSub.id;
          movedMsg = ` và chuyển sang "${targetSub.name}"`;
        }
      }

      saveState();
      renderMastery();
      showToast(`Đã cập nhật chuyên đề${movedMsg}.`);
      closeEditModal();
    });

    // Modal Sửa Dạng toán nhỏ
    const closeSubtopicModal = () => document.getElementById('modal-mastery-subtopic-edit')?.classList.add('hidden');
    document.getElementById('btn-close-subtopic-edit')?.addEventListener('click', closeSubtopicModal);
    document.getElementById('btn-cancel-subtopic-edit')?.addEventListener('click', closeSubtopicModal);
    document.getElementById('modal-mastery-subtopic-edit')?.addEventListener('click', (e) => {
      if (e.target.id === 'modal-mastery-subtopic-edit') closeSubtopicModal();
    });

    document.getElementById('edit-subtopic-res-picker')?.addEventListener('change', (e) => {
      const url = e.target.value;
      if (!url) return;
      const linkInp = document.getElementById('edit-subtopic-link');
      if (linkInp) linkInp.value = url;
      e.target.value = '';
    });

    document.getElementById('form-mastery-subtopic-edit')?.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!editingSubtopicRef) return;
      const sub = state.mastery.find(s => s.id === editingSubtopicRef.subId);
      const tp = sub?.topics.find(x => x.id === editingSubtopicRef.topicId);
      const st = tp?.subtopics?.find(x => x.id === editingSubtopicRef.subtopicId);
      if (st) {
        st.name = document.getElementById('edit-subtopic-name').value.trim();
        st.level = Number(document.getElementById('edit-subtopic-level').value) || 0;
        st.note = document.getElementById('edit-subtopic-note').value.trim();
        const rawLink = (document.getElementById('edit-subtopic-link').value || '').trim();
        st.link = rawLink ? normalizeUrl(rawLink) : '';
        saveState();
        renderMastery();
        showToast('Đã cập nhật dạng toán nhỏ.');
      }
      closeSubtopicModal();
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
    document.getElementById('btn-open-exam-modal')?.addEventListener('click', () => setTimeout(renderExamTopicSuggestions, 30));
    document.getElementById('exam-topics')?.addEventListener('input', (e) => {
      if (!e.isComposing) renderExamTopicSuggestions();
    });
    document.getElementById('exam-topics')?.addEventListener('compositionend', renderExamTopicSuggestions);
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

    // Modal AI Tách mục lục Chuyên đề & Dạng toán (Phase 6 - C2)
    document.getElementById('btn-mastery-ai-syllabus')?.addEventListener('click', () => {
      ensureMasteryState();
      if (window.StudyOSAuto && typeof window.StudyOSAuto.openAiSyllabusModal === 'function') {
        window.StudyOSAuto.openAiSyllabusModal({
          subjectId: activeMasterySubId,
          targetTopicId: '',
          onImported: (info) => {
            if (info?.subjectId) activeMasterySubId = info.subjectId;
            (info?.touchedTopicIds || []).forEach(id => expandedTopicIds.add(id));
            ensureMasteryState();
            renderMastery();
          }
        });
      } else {
        showToast('Trợ lý AI chưa sẵn sàng, hãy tải lại trang.');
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

    // Bridge Modal actions (Nộp bài -> Bảng luyện đề)
    const closeBridge = () => document.getElementById('modal-exam-submit-bridge')?.classList.add('hidden');
    document.getElementById('btn-close-exam-bridge')?.addEventListener('click', closeBridge);
    document.getElementById('btn-bridge-cancel')?.addEventListener('click', closeBridge);

    const launchExamFromBridge = (asPending) => {
      const subject = document.getElementById('bridge-exam-subject').value;
      const duration = Math.max(1, parseInt(document.getElementById('bridge-exam-duration').value, 10) || SUBJECTS[subject].defaultTime);
      const name = document.getElementById('bridge-exam-name').value.trim() || `Đề thi thử ${SUBJECTS[subject].name} (${formatDateVN(formatDateISO(new Date()))})`;
      closeBridge();
      window.switchTab('exams');
      if (typeof openExamModal === 'function') {
        openExamModal(null, { subject, name, duration });
        renderExamTopicSuggestions();
        if (asPending) {
          const cb = document.getElementById('exam-is-pending');
          if (cb) {
            cb.checked = true;
            if (typeof syncExamPendingUI === 'function') syncExamPendingUI();
          }
        }
      }
    };

    document.getElementById('btn-bridge-grade-now')?.addEventListener('click', () => launchExamFromBridge(false));
    document.getElementById('btn-bridge-pending')?.addEventListener('click', () => launchExamFromBridge(true));

    document.getElementById('mastery-hsg-sync-panel')?.addEventListener('click', (e) => {
      if (e.target.closest('#btn-sync-hsg-topics')) {
        syncHsgTopicsToMastery();
      }
    });

    window.addEventListener('studyos:exam-saved', (e) => {
      handleExamSavedForMastery(e.detail?.exam);
    });

    window.addEventListener('studyos:synced', () => {
      ensureMasteryState();
      if (document.getElementById('view-today')?.classList.contains('active')) renderTodayDashboard();
      if (document.getElementById('view-mastery')?.classList.contains('active')) renderMastery();
    });

    window.addEventListener('studyos:hsg-synced', () => {
      if (document.getElementById('view-today')?.classList.contains('active')) renderTodayDashboard();
      if (document.getElementById('view-mastery')?.classList.contains('active')) renderMastery();
    });
  }

  function initMasteryAndToday() {
    ensureMasteryState();
    injectViewsAndNav();
    initExamSubmitBridge();
    bindEvents();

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