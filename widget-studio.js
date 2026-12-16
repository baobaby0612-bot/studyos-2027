/* ============================================================================
   StudyOS 2027 — Trung tâm Widget Studio trên Web (Phase 4 + Phase 2 Week 7-col)
   Xem trước live 4 loại Widget × 3 cỡ + 2 chế độ Tuần × 3 Theme + Kết nối Android
============================================================================ */
(function () {
  'use strict';

  const APK_RELEASE_URL = 'https://github.com/baobaby0612-bot/studyos-2027/releases/download/android-latest/StudyOS-2027.apk';

  const WIDGET_TYPES = [
    { id: 'goals', icon: '🎯', label: 'Mục tiêu ngày' },
    { id: 'schedule', icon: '📅', label: 'Lịch hôm nay' },
    { id: 'week', icon: '🗓', label: 'TKB Tuần' },
    { id: 'dashboard', icon: '🧩', label: 'Tổng hợp tùy biến' }
  ];

  const WIDGET_SIZES = [
    { id: 'small', label: 'Nhỏ 2×2' },
    { id: 'medium', label: 'Vừa 4×2' },
    { id: 'large', label: 'Lớn 4×4' }
  ];

  const WEEK_LAYOUT_MODES = [
    { id: 'list_columns', label: '📋 Thẻ nối tiếp 7 cột' },
    { id: 'session_grid', label: '🕒 Lưới 3 buổi (Sáng/Chiều/Tối)' }
  ];

  const WEEK_THEMES = [
    { id: 'dark_pastel', label: 'Dark Pastel', bg: '#16171D', accent: '#9F85F7' },
    { id: 'forest_dark', label: 'Xanh rêu tối', bg: '#1C3320', accent: '#F7A9BC' },
    { id: 'material_you', label: 'Material You', bg: '#201F29', accent: '#D0BCFF' }
  ];

  const DASHBOARD_MODULE_OPTIONS = [
    { id: 'countdown', label: '⏳ Đếm ngược HSG / THPT' },
    { id: 'goals', label: '🎯 Mục tiêu ngày' },
    { id: 'schedule', label: '📅 Lịch sắp tới' },
    { id: 'journal', label: '📔 Nhật ký cuối ngày' }
  ];

  const DOW_SHORT_LABELS = ['', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

  let activeStudioTab = 'preview';
  let previewWeekOffset = 0;

  function esc(str) {
    if (typeof window.escapeHtml === 'function') return window.escapeHtml(str);
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatMinHHMM(min) {
    const m = Math.max(0, Math.round(Number(min) || 0));
    const hh = String(Math.floor(m / 60)).padStart(2, '0');
    const mm = String(m % 60).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  function daysUntil(isoTarget, isoToday) {
    const t = new Date(`${isoTarget}T00:00:00`);
    const n = new Date(`${isoToday}T00:00:00`);
    if (Number.isNaN(t.getTime()) || Number.isNaN(n.getTime())) return '--';
    const diff = Math.ceil((t.getTime() - n.getTime()) / 86400000);
    return diff >= 0 ? `${diff} ngày` : 'Đã qua';
  }

  function getDowMon1(isoDate) {
    const d = new Date(`${isoDate}T00:00:00`);
    const js = d.getDay(); // 0=CN..6=T7
    return js === 0 ? 7 : js;
  }

  function parseIsoLocal(isoDate) {
    const parts = String(isoDate || '').split('-').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return new Date();
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function toIsoLocal(dt) {
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function subjectColor(subject) {
    switch (String(subject || '').toLowerCase()) {
      case 'hsg':
        return '#f28b82';
      case 'toan':
      case 'math':
        return '#8ab4f8';
      case 'ly':
      case 'physics':
        return '#fdd663';
      case 'hoa':
      case 'chemistry':
        return '#81c995';
      default:
        return '#a5b4fc';
    }
  }

  function resolveSession(startMin) {
    const m = Number(startMin) || 0;
    if (m < 720) return 'morning';
    if (m < 1050) return 'afternoon';
    return 'evening';
  }

  function compactConsecutiveSchoolPeriods(items, schoolPeriods) {
    if (!Array.isArray(items) || !items.length) return [];
    const periods = Array.isArray(schoolPeriods) ? schoolPeriods : [];
    const indexById = new Map();
    const sessionById = new Map();
    periods.forEach((p, idx) => {
      const pid = String(p.id);
      indexById.set(pid, idx);
      sessionById.set(pid, String(p.session || '').trim().toLowerCase());
    });

    const others = items.filter((it) => it.source !== 'school');
    const schoolItems = items
      .filter((it) => it.source === 'school')
      .slice()
      .sort((a, b) => {
        const ia = indexById.has(a.periodId) ? indexById.get(a.periodId) : Number.MAX_SAFE_INTEGER;
        const ib = indexById.has(b.periodId) ? indexById.get(b.periodId) : Number.MAX_SAFE_INTEGER;
        return ia !== ib ? ia - ib : a.startMin - b.startMin;
      });

    const compacted = [];
    let i = 0;
    while (i < schoolItems.length) {
      const first = schoolItems[i];
      const run = [first];
      let j = i + 1;
      while (j < schoolItems.length) {
        const prev = run[run.length - 1];
        const curr = schoolItems[j];
        const prevIdx = indexById.get(prev.periodId);
        const currIdx = indexById.get(curr.periodId);
        const areAdjacent = (prevIdx != null && currIdx != null)
          ? currIdx === prevIdx + 1
          : (curr.startMin - prev.endMin <= 30 && curr.startMin >= prev.endMin);

        const sameResolvedSession = resolveSession(prev.startMin) === resolveSession(curr.startMin);
        const prevDecl = sessionById.get(prev.periodId) || '';
        const currDecl = sessionById.get(curr.periodId) || '';
        const sameDeclaredSession = !prevDecl || !currDecl || prevDecl === currDecl;

        const sameTitle = prev.title.trim().toLowerCase() === curr.title.trim().toLowerCase();
        const sameKindAndColor = prev.subject === curr.subject
          && String(prev.color).toLowerCase() === String(curr.color).toLowerCase();

        if (areAdjacent && sameResolvedSession && sameDeclaredSession && sameTitle && sameKindAndColor) {
          run.push(curr);
          j++;
        } else {
          break;
        }
      }

      if (run.length === 1) {
        compacted.push(first);
      } else {
        const last = run[run.length - 1];
        compacted.push({
          ...first,
          endMin: last.endMin,
          title: `${first.title.trim()} ×${run.length}`
        });
      }
      i = j;
    }

    return compacted.concat(others).sort((a, b) => {
      if (a.startMin !== b.startMin) return a.startMin - b.startMin;
      if (a.endMin !== b.endMin) return a.endMin - b.endMin;
      return String(a.title).localeCompare(String(b.title));
    });
  }

  function collectDayItems(snap, isoDate, dow, settings) {
    const items = [];

    if (settings.showSchoolTkb && Array.isArray(snap.schoolPeriods) && snap.schoolSchedule) {
      snap.schoolPeriods.forEach((p) => {
        const pid = String(p.id);
        const cell = snap.schoolSchedule[`${dow}_${pid}`];
        if (cell && cell.name) {
          const isSelfStudy = cell.kind === 'self_study';
          items.push({
            source: 'school',
            periodId: pid,
            startMin: Number(p.startMin) || 0,
            endMin: Number(p.endMin) || 0,
            title: cell.name,
            tag: p.label || `Tiết ${pid}`,
            subject: isSelfStudy ? 'self_study' : 'school',
            color: isSelfStudy ? '#78dce8' : '#7aa2f7',
            isDone: false
          });
        }
      });
    }

    if (settings.showFixedTkb && Array.isArray(snap.fixedTkb)) {
      snap.fixedTkb.forEach((f) => {
        if (Number(f.dayOfWeek) === dow) {
          items.push({
            source: 'fixed',
            startMin: Number(f.startMin) || 480,
            endMin: Number(f.endMin) || 540,
            title: f.title,
            tag: 'TKB',
            subject: f.subject || 'other',
            color: subjectColor(f.subject),
            isDone: false
          });
        }
      });
    }

    if (settings.showTasks && Array.isArray(snap.tasks)) {
      snap.tasks.forEach((t) => {
        if (t.date === isoDate) {
          const isDone = t.status === 'done';
          items.push({
            source: 'task',
            startMin: Number(t.startMin) || 480,
            endMin: Number(t.endMin) || 540,
            title: t.title,
            tag: isDone ? 'Xong' : 'Việc',
            subject: t.subject || 'other',
            color: isDone ? '#6ee7b7' : subjectColor(t.subject),
            isDone
          });
        }
      });
    }

    const finalItems = settings.compactSchoolPeriods !== false
      ? compactConsecutiveSchoolPeriods(items, snap.schoolPeriods)
      : items;

    finalItems.sort((a, b) => (a.startMin !== b.startMin ? a.startMin - b.startMin : a.endMin - b.endMin));
    return finalItems;
  }

  function collectTodayScheduleItems(snap, settings) {
    const todayISO = snap.todayISO;
    const dow = getDowMon1(todayISO);
    return collectDayItems(snap, todayISO, dow, { ...settings, compactSchoolPeriods: false });
  }

  // ================= RENDER WIDGET PREVIEW CARDS =================
  function renderGoalsPreview(snap, size) {
    const todayISO = snap.todayISO;
    const allGoals = (snap.goalsByDate && snap.goalsByDate[todayISO]) || [];
    const filled = allGoals.filter((g) => g.text);
    const doneCount = filled.filter((g) => g.done).length;
    const maxItems = size === 'small' ? 3 : size === 'medium' ? 4 : 7;
    const shown = filled.slice(0, maxItems);

    const listHtml = shown.length
      ? shown.map((g) => `
          <div class="wsp-goal-row ${g.done ? 'is-done' : ''}">
            <span class="wsp-check">${g.done ? '✓' : ''}</span>
            <span class="wsp-goal-text">${esc(g.text)}</span>
            ${g.subjectColor ? `<span class="wsp-dot" style="background:${esc(g.subjectColor)}"></span>` : ''}
          </div>
        `).join('')
      : `<div class="wsp-empty">Chưa có mục tiêu hôm nay. Hãy thêm ở Tab Hôm nay!</div>`;

    return `
      <div class="wsp-card-head">
        <span class="wsp-card-title">🎯 Mục tiêu hôm nay</span>
        <span class="wsp-badge">${doneCount}/${filled.length}</span>
      </div>
      <div class="wsp-goal-list">${listHtml}</div>
    `;
  }

  function renderSchedulePreview(snap, settings, size) {
    const items = collectTodayScheduleItems(snap, settings);
    const maxItems = size === 'small' ? 3 : size === 'medium' ? 4 : 7;
    const shown = items.slice(0, maxItems);

    const listHtml = shown.length
      ? shown.map((it) => `
          <div class="wsp-sched-row">
            <span class="wsp-time">${formatMinHHMM(it.startMin)}</span>
            <span class="wsp-bar" style="background:${esc(it.color)}"></span>
            <span class="wsp-sched-title">${esc(it.title)}</span>
            ${size !== 'small' ? `<span class="wsp-tag">${esc(it.tag)}</span>` : ''}
          </div>
        `).join('')
      : `<div class="wsp-empty">Hôm nay chưa có lịch nào theo nguồn đã chọn.</div>`;

    return `
      <div class="wsp-card-head">
        <span class="wsp-card-title">📅 Lịch trình hôm nay</span>
        <span class="wsp-badge">${items.length} mục</span>
      </div>
      <div class="wsp-sched-list">${listHtml}</div>
    `;
  }

  function renderWeekPreview(snap, settings, size) {
    const todayDate = parseIsoLocal(snap.todayISO);
    const jsDow = todayDate.getDay();
    const monDiff = jsDow === 0 ? -6 : 1 - jsDow;
    const monday = new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate() + monDiff + previewWeekOffset * 7);
    const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
    const thursday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 3);

    const isCurrentWeek = previewWeekOffset === 0 || (todayDate >= monday && todayDate <= sunday);
    const focusDate = isCurrentWeek ? todayDate : thursday;
    const monthBase = `Tháng ${focusDate.getMonth() + 1}`;
    const monthTitle = focusDate.getFullYear() !== todayDate.getFullYear()
      ? `${monthBase} · ${focusDate.getFullYear()}`
      : monthBase;
    const rangeLabel = `${pad2(monday.getDate())}/${pad2(monday.getMonth() + 1)}–${pad2(sunday.getDate())}/${pad2(sunday.getMonth() + 1)}`;

    const days = [];
    for (let offset = 0; offset < 7; offset++) {
      const dt = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + offset);
      const isoDate = toIsoLocal(dt);
      const dow = offset + 1;
      const items = collectDayItems(snap, isoDate, dow, settings);
      days.push({
        dow,
        label: DOW_SHORT_LABELS[dow],
        dayNum: dt.getDate(),
        isoDate,
        isToday: isoDate === snap.todayISO,
        items
      });
    }

    const chipsHtml = settings.showFilterChips !== false ? `
      <div class="wsp-week-chips">
        <button type="button" class="wsp-wchip ${settings.showSchoolTkb ? 'is-active' : ''}" data-ws-chip-layer="showSchoolTkb">🏫 Trường</button>
        <button type="button" class="wsp-wchip ${settings.showFixedTkb ? 'is-active' : ''}" data-ws-chip-layer="showFixedTkb">📌 TKB</button>
        <button type="button" class="wsp-wchip ${settings.showTasks ? 'is-active' : ''}" data-ws-chip-layer="showTasks">📝 Việc</button>
      </div>
    ` : '';

    const dayHeadersHtml = `
      <div class="wsp-week-day-headers">
        ${days.map((d) => `
          <div class="wsp-week-dhead ${d.isToday ? 'is-today' : ''}">
            <span class="wsp-week-dow">${d.label}</span>
            <span class="wsp-week-dnum">${d.dayNum}</span>
          </div>
        `).join('')}
      </div>
    `;

    let bodyGridHtml = '';
    if (settings.weekLayoutMode === 'session_grid') {
      const bands = [
        { key: 'morning', label: '☀ SÁNG' },
        { key: 'afternoon', label: '🌤 CHIỀU' },
        { key: 'evening', label: '🌙 TỐI' }
      ];
      const maxPerSession = size === 'small' ? 1 : size === 'medium' ? 2 : 3;
      bodyGridHtml = `
        <div class="wsp-week-sessions">
          ${bands.map((band) => `
            <div class="wsp-session-band">
              <div class="wsp-session-label">${band.label}</div>
              <div class="wsp-session-cols">
                ${days.map((d) => {
                  const list = d.items.filter((it) => resolveSession(it.startMin) === band.key);
                  const shown = list.slice(0, maxPerSession);
                  const extra = list.length - shown.length;
                  return `
                    <div class="wsp-session-cell">
                      ${shown.map((it) => `
                        <div class="wsp-week-pill2 ${it.isDone ? 'is-done' : ''}" style="background:${esc(it.color)}" title="${esc(it.title)}">
                          ${it.isDone ? '✓ ' : ''}${esc(it.title)}
                        </div>
                      `).join('')}
                      ${extra > 0 ? `<div class="wsp-week-more">+${extra}</div>` : ''}
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      `;
    } else {
      const maxPerCol = size === 'small' ? 3 : size === 'medium' ? 5 : 8;
      bodyGridHtml = `
        <div class="wsp-week-listcols">
          ${days.map((d) => {
            const shown = d.items.slice(0, maxPerCol);
            const extra = d.items.length - shown.length;
            return `
              <div class="wsp-week-lcol">
                ${shown.map((it) => `
                  <div class="wsp-week-pill2 ${it.isDone ? 'is-done' : ''}" style="background:${esc(it.color)}" title="${esc(it.title)}">
                    ${it.isDone ? '✓ ' : ''}${esc(it.title)}
                  </div>
                `).join('')}
                ${extra > 0 ? `<div class="wsp-week-more">+${extra}</div>` : ''}
              </div>
            `;
          }).join('')}
        </div>
      `;
    }

    return `
      <div class="wsp-week-header">
        <button type="button" class="wsp-week-title-btn" data-ws-week-delta="reset" title="Nhấn để về tuần này">
          <span class="wsp-week-month">${esc(monthTitle)}</span>
          <span class="wsp-week-range ${isCurrentWeek ? '' : 'is-shifted'}">${esc(rangeLabel)}</span>
        </button>
        <div class="wsp-week-nav-btns">
          <button type="button" class="wsp-wnav-btn" data-ws-week-delta="-1" title="Tuần trước">‹</button>
          <button type="button" class="wsp-wnav-btn" data-ws-week-delta="1" title="Tuần sau">›</button>
          <button type="button" class="wsp-wnav-btn" data-ws-week-refresh="1" title="Làm mới">↻</button>
          <span class="wsp-wadd-btn" title="Nút + thêm nhanh trên Android">+</span>
        </div>
      </div>
      ${chipsHtml}
      ${dayHeadersHtml}
      ${bodyGridHtml}
    `;
  }

  function renderDashboardPreview(snap, settings, size) {
    const mods = Array.isArray(settings.dashboardModules) ? settings.dashboardModules : ['countdown', 'goals', 'schedule', 'journal'];
    const todayISO = snap.todayISO;
    const sections = [];

    if (mods.includes('countdown')) {
      const hsgDays = daysUntil(snap.countdowns?.hsgDate || '2027-01-26', todayISO);
      const thptDays = daysUntil(snap.countdowns?.thptDate || '2027-06-11', todayISO);
      sections.push(`
        <div class="wsp-dash-countdown">
          <div class="wsp-cd-pill hsg"><span>HSG Toán</span><strong>${esc(hsgDays)}</strong></div>
          <div class="wsp-cd-pill thpt"><span>TN THPT</span><strong>${esc(thptDays)}</strong></div>
        </div>
      `);
    }

    if (mods.includes('goals')) {
      const allGoals = (snap.goalsByDate && snap.goalsByDate[todayISO]) || [];
      const filled = allGoals.filter((g) => g.text);
      const doneCount = filled.filter((g) => g.done).length;
      const limit = size === 'small' ? 1 : size === 'medium' ? 2 : 3;
      sections.push(`
        <div class="wsp-dash-block">
          <div class="wsp-dash-sub">🎯 Mục tiêu (${doneCount}/${filled.length})</div>
          ${filled.slice(0, limit).map((g) => `
            <div class="wsp-goal-row compact ${g.done ? 'is-done' : ''}">
              <span class="wsp-check">${g.done ? '✓' : ''}</span>
              <span class="wsp-goal-text">${esc(g.text)}</span>
            </div>
          `).join('') || `<div class="wsp-empty compact">Chưa đặt mục tiêu</div>`}
        </div>
      `);
    }

    if (mods.includes('schedule') && size !== 'small') {
      const items = collectTodayScheduleItems(snap, settings);
      const limit = size === 'large' ? 3 : 2;
      sections.push(`
        <div class="wsp-dash-block">
          <div class="wsp-dash-sub">📅 Lịch hôm nay (${items.length})</div>
          ${items.slice(0, limit).map((it) => `
            <div class="wsp-sched-row compact">
              <span class="wsp-time">${formatMinHHMM(it.startMin)}</span>
              <span class="wsp-sched-title">${esc(it.title)}</span>
            </div>
          `).join('') || `<div class="wsp-empty compact">Trống lịch hôm nay</div>`}
        </div>
      `);
    }

    if (mods.includes('journal')) {
      const written = Array.isArray(snap.journal?.writtenDates) && snap.journal.writtenDates.includes(todayISO);
      const streak = Number(snap.journal?.streak) || 0;
      const remTime = snap.journal?.reminderTime || '22:00';
      sections.push(`
        <div class="wsp-dash-journal">
          <span>📔 Nhật ký: <strong>${written ? 'Đã viết ✓' : `Nhắc ${esc(remTime)}`}</strong></span>
          <span class="wsp-streak">🔥 ${streak} ngày</span>
        </div>
      `);
    }

    return `
      <div class="wsp-card-head">
        <span class="wsp-card-title">🧩 StudyOS Tổng hợp</span>
        <span class="wsp-badge">${esc(todayISO.slice(5).split('-').reverse().join('/'))}</span>
      </div>
      <div class="wsp-dash-body">${sections.join('')}</div>
    `;
  }

  function isInNativeAndroidApp() {
    const b = window.StudyOSNativeBridge;
    if (!b || typeof b.isInNativeApp !== 'function') return false;
    try {
      return Boolean(b.isInNativeApp());
    } catch {
      return false;
    }
  }

  // ================= MODAL RENDER & BINDING =================
  function renderStudioBody() {
    const body = document.getElementById('widget-studio-body');
    if (!body || !window.StudyOSWidgetBridge) return;

    const inNativeApp = isInNativeAndroidApp();
    const settings = window.StudyOSWidgetBridge.getWidgetStudioSettings();
    const snap = window.StudyOSWidgetBridge.buildWidgetSnapshot();
    const snapBytes = window.StudyOSWidgetBridge.utf8ByteLength(JSON.stringify(snap));
    const snapKB = (snapBytes / 1024).toFixed(1);

    document.querySelectorAll('#modal-widget-studio [data-ws-tab]').forEach((btn) => {
      const isAct = btn.dataset.wsTab === activeStudioTab;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
    });

    if (activeStudioTab === 'preview') {
      let widgetInner = '';
      if (settings.previewType === 'goals') {
        widgetInner = renderGoalsPreview(snap, settings.previewSize);
      } else if (settings.previewType === 'schedule') {
        widgetInner = renderSchedulePreview(snap, settings, settings.previewSize);
      } else if (settings.previewType === 'week') {
        widgetInner = renderWeekPreview(snap, settings, settings.previewSize);
      } else {
        widgetInner = renderDashboardPreview(snap, settings, settings.previewSize);
      }

      const themeClass = settings.previewType === 'week' ? `ws-theme-${esc(settings.weekTheme || 'dark_pastel')}` : '';

      const weekControlsHtml = settings.previewType === 'week' ? `
        <div class="ws-control-group">
          <div class="ws-group-label">3. Bố cục &amp; Bảng màu Lịch tuần</div>
          <div class="ws-week-mode-col">
            ${WEEK_LAYOUT_MODES.map((m) => `
              <button type="button" class="ws-choice-btn ws-full-choice ${settings.weekLayoutMode === m.id ? 'active' : ''}" data-ws-week-layout="${m.id}">
                ${esc(m.label)}
              </button>
            `).join('')}
          </div>
          <div class="ws-theme-row">
            ${WEEK_THEMES.map((t) => `
              <button type="button" class="ws-theme-btn ${settings.weekTheme === t.id ? 'active' : ''}" data-ws-week-theme="${t.id}">
                <span class="ws-theme-swatch" style="background:${t.bg};border-color:${t.accent}">
                  <span class="ws-theme-dot" style="background:${t.accent}"></span>
                </span>
                <span>${esc(t.label)}</span>
              </button>
            `).join('')}
          </div>
          <label class="ws-check-row">
            <input type="checkbox" data-ws-toggle="compactSchoolPeriods" ${settings.compactSchoolPeriods !== false ? 'checked' : ''} />
            <span>Gom tiết trường liên tiếp (Toán ×2)</span>
          </label>
          <label class="ws-check-row">
            <input type="checkbox" data-ws-toggle="showFilterChips" ${settings.showFilterChips !== false ? 'checked' : ''} />
            <span>Hiện thanh chip lọc nhanh trên widget</span>
          </label>
        </div>
      ` : '';

      const sourceStepNum = settings.previewType === 'week' ? '4' : '3';
      const dashBlockHtml = settings.previewType !== 'week' ? `
        <div class="ws-control-group">
          <div class="ws-group-label">4. Các khối trong Widget Tổng hợp</div>
          ${DASHBOARD_MODULE_OPTIONS.map((m) => `
            <label class="ws-check-row">
              <input type="checkbox" data-ws-mod="${m.id}" ${settings.dashboardModules.includes(m.id) ? 'checked' : ''} />
              <span>${esc(m.label)}</span>
            </label>
          `).join('')}
        </div>
      ` : '';

      body.innerHTML = `
        <div class="ws-preview-layout">
          <div class="ws-controls-col">
            <div class="ws-control-group">
              <div class="ws-group-label">1. Chọn loại Widget</div>
              <div class="ws-pill-grid">
                ${WIDGET_TYPES.map((t) => `
                  <button type="button" class="ws-choice-btn ${settings.previewType === t.id ? 'active' : ''}" data-ws-type="${t.id}">
                    <span>${t.icon}</span><span>${esc(t.label)}</span>
                  </button>
                `).join('')}
              </div>
            </div>

            <div class="ws-control-group">
              <div class="ws-group-label">2. Chọn kích thước màn hình chính</div>
              <div class="ws-size-row">
                ${WIDGET_SIZES.map((s) => `
                  <button type="button" class="ws-size-btn ${settings.previewSize === s.id ? 'active' : ''}" data-ws-size="${s.id}">
                    ${esc(s.label)}
                  </button>
                `).join('')}
              </div>
            </div>

            ${weekControlsHtml}

            <div class="ws-control-group">
              <div class="ws-group-label">${sourceStepNum}. Nguồn dữ liệu Lịch &amp; TKB</div>
              <label class="ws-check-row">
                <input type="checkbox" data-ws-toggle="showSchoolTkb" ${settings.showSchoolTkb ? 'checked' : ''} />
                <span>Hiện Tiết học trường 12A2</span>
              </label>
              <label class="ws-check-row">
                <input type="checkbox" data-ws-toggle="showFixedTkb" ${settings.showFixedTkb ? 'checked' : ''} />
                <span>Hiện TKB cố định</span>
              </label>
              <label class="ws-check-row">
                <input type="checkbox" data-ws-toggle="showTasks" ${settings.showTasks ? 'checked' : ''} />
                <span>Hiện Việc trên Lịch</span>
              </label>
            </div>

            ${dashBlockHtml}

            <div class="ws-snapshot-meta">
              <span>📦 Gói dữ liệu Widget: <strong>${snapKB} KB</strong> / 100 KB</span>
            </div>
          </div>

          <div class="ws-phone-col">
            <div class="ws-phone-frame">
              <div class="ws-phone-statusbar">
                <span>22:00</span>
                <span>5G · 92%</span>
              </div>
              <div class="ws-phone-wallpaper">
                <div class="ws-widget-card ws-size-${esc(settings.previewSize)} ${themeClass}" data-ws-rendered-type="${esc(settings.previewType)}">
                  ${widgetInner}
                </div>
              </div>
            </div>
            <div class="ws-preview-caption">
              Xem trước trực tiếp bằng dữ liệu thật của bạn · Thử bấm ‹ › hoặc chip lọc ngay trên hình!
            </div>
            ${inNativeApp ? `
              <button type="button" class="btn-primary full-btn" id="btn-ws-pin-preview-widget" style="margin-top:8px;">
                📌 Ghim ngay ra màn hình chính
              </button>
            ` : ''}
          </div>
        </div>
      `;

      const pinPreviewBtn = document.getElementById('btn-ws-pin-preview-widget');
      if (pinPreviewBtn) {
        pinPreviewBtn.addEventListener('click', () => {
          window.StudyOSNativeBridge?.openPinWidget?.(settings.previewType || 'week');
        });
      }

      body.querySelectorAll('[data-ws-type]').forEach((btn) => {
        btn.addEventListener('click', () => {
          window.StudyOSWidgetBridge.saveWidgetStudioSettings({ previewType: btn.dataset.wsType });
          renderStudioBody();
        });
      });

      body.querySelectorAll('[data-ws-size]').forEach((btn) => {
        btn.addEventListener('click', () => {
          window.StudyOSWidgetBridge.saveWidgetStudioSettings({ previewSize: btn.dataset.wsSize });
          renderStudioBody();
        });
      });

      body.querySelectorAll('[data-ws-week-layout]').forEach((btn) => {
        btn.addEventListener('click', () => {
          window.StudyOSWidgetBridge.saveWidgetStudioSettings({ weekLayoutMode: btn.dataset.wsWeekLayout });
          renderStudioBody();
        });
      });

      body.querySelectorAll('[data-ws-week-theme]').forEach((btn) => {
        btn.addEventListener('click', () => {
          window.StudyOSWidgetBridge.saveWidgetStudioSettings({ weekTheme: btn.dataset.wsWeekTheme });
          renderStudioBody();
        });
      });

      body.querySelectorAll('[data-ws-week-delta]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const val = btn.dataset.wsWeekDelta;
          if (val === 'reset') previewWeekOffset = 0;
          else previewWeekOffset = Math.max(-52, Math.min(52, previewWeekOffset + Number(val || 0)));
          renderStudioBody();
        });
      });

      body.querySelectorAll('[data-ws-week-refresh]').forEach((btn) => {
        btn.addEventListener('click', () => {
          renderStudioBody();
        });
      });

      body.querySelectorAll('[data-ws-chip-layer]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const key = btn.dataset.wsChipLayer;
          const cur = window.StudyOSWidgetBridge.getWidgetStudioSettings();
          window.StudyOSWidgetBridge.saveWidgetStudioSettings({ [key]: !cur[key] });
          renderStudioBody();
        });
      });

      body.querySelectorAll('[data-ws-toggle]').forEach((chk) => {
        chk.addEventListener('change', () => {
          const key = chk.dataset.wsToggle;
          window.StudyOSWidgetBridge.saveWidgetStudioSettings({ [key]: chk.checked });
          renderStudioBody();
        });
      });

      body.querySelectorAll('[data-ws-mod]').forEach((chk) => {
        chk.addEventListener('change', () => {
          const cur = window.StudyOSWidgetBridge.getWidgetStudioSettings().dashboardModules.slice();
          const modId = chk.dataset.wsMod;
          let next = chk.checked ? [...cur, modId] : cur.filter((x) => x !== modId);
          if (!next.length) {
            chk.checked = true;
            if (typeof window.showToast === 'function') {
              window.showToast('Cần giữ ít nhất 1 khối trong Widget Tổng hợp.');
            }
            return;
          }
          const order = ['countdown', 'goals', 'schedule', 'journal'];
          next = order.filter((x) => next.includes(x));
          window.StudyOSWidgetBridge.saveWidgetStudioSettings({ dashboardModules: next });
          renderStudioBody();
        });
      });
    } else {
      const signedIn = Boolean(window.StudyOSCloudAuth && window.StudyOSCloudAuth.isSignedIn());
      const userInfo = signedIn ? window.StudyOSCloudAuth.getUserSummary() : null;
      const selectedWidgetMeta = WIDGET_TYPES.find((t) => t.id === settings.previewType) || WIDGET_TYPES[2];

      body.innerHTML = `
        <div class="ws-connect-grid">
          <div class="ws-connect-card">
            ${inNativeApp ? `
              <div class="ws-connect-title">1. Ghim Widget ra màn hình chính</div>
              <p class="ws-connect-desc">
                Bạn đang chạy trực tiếp trong App StudyOS 2027. Bấm nút bên dưới để ghim Widget <strong>${esc(selectedWidgetMeta.label)}</strong> ra màn hình chính ngay lập tức.
              </p>
              <button type="button" class="btn-primary ws-apk-btn" id="btn-ws-pin-native-widget">
                📌 Ghim ngay ra màn hình chính
              </button>
            ` : `
              <div class="ws-connect-title">1. Tải App Companion Android (.apk)</div>
              <p class="ws-connect-desc">
                Cài đặt app StudyOS 2027 nhẹ (~4 MB) để đưa 4 loại Widget ra màn hình chính và nhận nhắc Nhật ký 22:00 đúng giờ ngay cả khi tắt màn hình.
              </p>
              <a class="btn-primary ws-apk-btn" href="${APK_RELEASE_URL}" target="_blank" rel="noopener noreferrer">
                ⬇ Tải StudyOS-2027.apk (Android)
              </a>
            `}
          </div>

          <div class="ws-connect-card">
            <div class="ws-connect-title">2. Kết nối tài khoản Cloud 1 chạm</div>
            ${signedIn ? `
              <div class="ws-auth-badge ok">● Đã đăng nhập: ${esc(userInfo?.email || userInfo?.displayName || 'Google')}</div>
              <div class="ws-pair-actions">
                ${inNativeApp ? `
                  <button type="button" class="btn-primary" id="btn-ws-open-native-settings">⚙ Quản lý tài khoản trong Cài đặt</button>
                ` : `
                  <button type="button" class="btn-primary" id="btn-ws-pair-deeplink">🔗 Kết nối 1 chạm với App Android</button>
                  <button type="button" class="btn-ghost" id="btn-ws-copy-pair">📋 Sao chép mã kết nối</button>
                `}
                <button type="button" class="btn-ghost" id="btn-ws-push-now">↻ Đẩy lại dữ liệu Widget ngay</button>
              </div>
              <p class="ws-security-note">
                🔒 Phiên Google được bảo vệ an toàn trong EncryptedSharedPreferences của Android — không bao giờ lưu refreshToken vào localStorage hay file .json.
              </p>
            ` : `
              <div class="ws-auth-badge warn">● Chưa đăng nhập Google Cloud</div>
              <p class="ws-connect-desc">Hãy đăng nhập Google để đồng bộ dữ liệu StudyOS sang Widget trên điện thoại Android.</p>
              <button type="button" class="btn-primary" id="btn-ws-signin">${inNativeApp ? '🔗 Ghép nối trong Cài đặt' : 'Đăng nhập Google ngay'}</button>
            `}
          </div>

          <div class="ws-connect-card ws-guide-card">
            <div class="ws-connect-title">3. Hướng dẫn cấp quyền chuẩn giờ (Android &amp; Oppo ColorOS)</div>
            <ol class="ws-guide-list">
              <li><strong>Cài đặt APK:</strong> Mở file <code>StudyOS-2027.apk</code> vừa tải và cho phép cài đặt từ nguồn này.</li>
              <li><strong>Ghép nối:</strong> Bấm nút <em>🔗 Kết nối 1 chạm</em> trên điện thoại (hoặc <em>📋 Sao chép mã kết nối</em> rồi dán vào App Android nếu mở từ máy tính).</li>
              <li><strong>Giữ nhắc 22:00 luôn chuẩn giờ (Oppo ColorOS / Android 13+):</strong>
                Vào <em>Cài đặt → Ứng dụng → StudyOS 2027</em> → bật <strong>Thông báo</strong>, bật <strong>Tự khởi chạy (Auto-launch)</strong> và chọn <strong>Không giới hạn pin / Cho phép chạy nền</strong>.
              </li>
            </ol>
          </div>
        </div>
      `;

      const pinNativeBtn = document.getElementById('btn-ws-pin-native-widget');
      if (pinNativeBtn) {
        pinNativeBtn.addEventListener('click', () => {
          window.StudyOSNativeBridge?.openPinWidget?.(settings.previewType || 'week');
        });
      }

      const openNativeSettingsBtn = document.getElementById('btn-ws-open-native-settings');
      if (openNativeSettingsBtn) {
        openNativeSettingsBtn.addEventListener('click', () => {
          window.StudyOSNativeBridge?.openNativeTab?.('settings');
        });
      }

      const signInBtn = document.getElementById('btn-ws-signin');
      if (signInBtn) {
        signInBtn.addEventListener('click', () => {
          window.StudyOSCloudAuth?.triggerSignIn?.();
        });
      }

      const pairBtn = document.getElementById('btn-ws-pair-deeplink');
      if (pairBtn) {
        pairBtn.addEventListener('click', () => {
          pairWithAndroidApp({ copyOnly: false });
        });
      }

      const copyBtn = document.getElementById('btn-ws-copy-pair');
      if (copyBtn) {
        copyBtn.addEventListener('click', () => {
          pairWithAndroidApp({ copyOnly: true });
        });
      }

      const pushBtn = document.getElementById('btn-ws-push-now');
      if (pushBtn) {
        pushBtn.addEventListener('click', () => {
          window.StudyOSCloudAuth?.pushWidgetSnapshotNow?.(true);
        });
      }
    }
  }

  async function pairWithAndroidApp(opts = {}) {
    const copyOnly = Boolean(opts && opts.copyOnly);
    const payload = window.StudyOSCloudAuth?.getPairingPayload?.();
    if (!payload) {
      if (typeof window.showToast === 'function') {
        window.showToast('Không lấy được phiên đăng nhập Google. Hãy đăng nhập lại rồi thử lại.');
      }
      return false;
    }

    if (copyOnly) {
      try {
        await navigator.clipboard.writeText(payload);
        if (typeof window.showToast === 'function') {
          window.showToast('Đã sao chép mã kết nối! Mở App Android → Dán mã để ghép nối.');
        }
      } catch {
        window.prompt('Sao chép mã kết nối dự phòng dưới đây:', payload);
      }
      return true;
    }

    window.StudyOSCloudAuth?.pushWidgetSnapshotNow?.(false);
    const uri = window.StudyOSCloudAuth?.getPairingUri?.() || `studyos://pair?payload=${encodeURIComponent(payload)}`;
    window.location.href = uri;
    return true;
  }

  function ensureModalExists() {
    let modal = document.getElementById('modal-widget-studio');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'modal-widget-studio';
    modal.className = 'modal-backdrop hidden';
    modal.innerHTML = `
      <div class="modal-box ws-modal-box" role="dialog" aria-modal="true" aria-labelledby="ws-modal-title">
        <div class="modal-header">
          <h2 id="ws-modal-title">📱 Trung tâm Widget Android</h2>
          <button type="button" class="btn-icon" id="btn-ws-close" aria-label="Đóng">✕</button>
        </div>
        <div class="ws-tabs" role="tablist">
          <button type="button" class="ws-tab-btn active" data-ws-tab="preview" role="tab" aria-selected="true">🎨 Thiết kế & Xem trước</button>
          <button type="button" class="ws-tab-btn" data-ws-tab="connect" role="tab" aria-selected="false">📲 Cài App & Kết nối</button>
        </div>
        <div class="modal-body ws-modal-body" id="widget-studio-body"></div>
      </div>
    `;
    document.body.appendChild(modal);

    const closeModal = () => {
      if (window.StudyOSModalStack && typeof window.StudyOSModalStack.closeModal === 'function') {
        window.StudyOSModalStack.closeModal(modal);
      } else {
        modal.classList.add('hidden');
      }
    };

    document.getElementById('btn-ws-close').addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });

    modal.querySelectorAll('[data-ws-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeStudioTab = btn.dataset.wsTab;
        renderStudioBody();
      });
    });

    return modal;
  }

  function openWidgetStudio(initialTab = 'preview') {
    activeStudioTab = initialTab === 'connect' ? 'connect' : 'preview';
    const modal = ensureModalExists();
    renderStudioBody();
    if (window.StudyOSModalStack && typeof window.StudyOSModalStack.openModal === 'function') {
      window.StudyOSModalStack.openModal(modal);
    } else {
      modal.classList.remove('hidden');
    }
  }

  function injectSidebarButton() {
    const footer = document.querySelector('.sidebar-footer');
    if (!footer || document.getElementById('btn-open-widget-studio')) return;

    const inNativeApp = isInNativeAndroidApp();
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'btn-open-widget-studio';
    btn.className = 'btn-ghost btn-sm full-btn ws-sidebar-btn';
    btn.innerHTML = inNativeApp ? '📱 Widget & Cài đặt Android' : '📱 Widget Android';
    btn.addEventListener('click', () => {
      document.body.classList.remove('mobile-menu-open');
      if (inNativeApp) {
        const b = window.StudyOSNativeBridge;
        if (b && typeof b.openNativeSettings === 'function') {
          b.openNativeSettings();
        } else {
          b?.openNativeTab?.('settings');
        }
        return;
      }
      openWidgetStudio('preview');
    });

    const directLabel = footer.querySelector(':scope > .footer-label');
    if (directLabel && directLabel.parentNode === footer) {
      footer.insertBefore(btn, directLabel);
    } else {
      footer.appendChild(btn);
    }
  }

  function initWidgetStudio() {
    injectSidebarButton();
    window.addEventListener('studyos:auth-changed', () => {
      const modal = document.getElementById('modal-widget-studio');
      if (modal && !modal.classList.contains('hidden')) {
        renderStudioBody();
      }
    });
  }

  window.StudyOSWidgetStudio = {
    open: openWidgetStudio,
    render: renderStudioBody,
    pairWithAndroid: pairWithAndroidApp
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initWidgetStudio);
  } else {
    initWidgetStudio();
  }
})();
