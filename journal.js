/* ============================================================================
   StudyOS 2027 — Daily Journal UI (Thẻ trên Tab Hôm nay & Tab 📔 Nhật ký)
   Exposes: window.StudyOSJournalUI, window.openJournalForDate
   Dữ liệu: journal-store.js (window.StudyOSJournal)
   ============================================================================ */
(function () {
  'use strict';

  const DAY_NAMES_VN = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
  const MONTH_NAMES_VN = [
    'Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4', 'Tháng 5', 'Tháng 6',
    'Tháng 7', 'Tháng 8', 'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12'
  ];

  const DEFAULT_MOODS = [
    { val: 1, icon: '😫', label: 'Rất mệt', color: '#f28b82' },
    { val: 2, icon: '😕', label: 'Hơi đuối', color: '#ffab91' },
    { val: 3, icon: '😐', label: 'Bình thường', color: '#fdd663' },
    { val: 4, icon: '🙂', label: 'Ổn / Tốt', color: '#81c995' },
    { val: 5, icon: '🔥', label: 'Bùng nổ', color: '#9f85f7' }
  ];

  function getJ() {
    return window.StudyOSJournal || null;
  }

  function getMoods() {
    const J = getJ();
    return (J && Array.isArray(J.MOOD_LEVELS) && J.MOOD_LEVELS.length) ? J.MOOD_LEVELS : DEFAULT_MOODS;
  }

  function getMoodObj(val) {
    const num = Number(val) || 0;
    return getMoods().find(m => m.val === num) || null;
  }

  function esc(str) {
    if (typeof escapeHtml === 'function') return escapeHtml(String(str == null ? '' : str));
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function pad(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  function getTodayISO() {
    if (typeof formatDateISO === 'function') return formatDateISO(new Date());
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function parseIsoLocal(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '').trim());
    if (!m) return null;
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    const dt = new Date(y, mo - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
    return dt;
  }

  function isValidIso(iso) {
    return parseIsoLocal(iso) !== null;
  }

  function formatIsoLocal(dt) {
    return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
  }

  function addDaysISO(iso, delta) {
    const dt = parseIsoLocal(iso);
    if (!dt) return getTodayISO();
    dt.setDate(dt.getDate() + Math.trunc(Number(delta) || 0));
    return formatIsoLocal(dt);
  }

  function formatVN(iso) {
    if (typeof formatDateVN === 'function') return formatDateVN(iso);
    const dt = parseIsoLocal(iso);
    if (!dt) return String(iso || '');
    return `${pad(dt.getDate())}/${pad(dt.getMonth() + 1)}/${dt.getFullYear()}`;
  }

  function formatFullVN(iso) {
    const dt = parseIsoLocal(iso);
    if (!dt) return String(iso || '');
    return `${DAY_NAMES_VN[dt.getDay()]}, ${formatVN(iso)}`;
  }

  function formatClockHM(ts) {
    const d = ts ? new Date(Number(ts)) : new Date();
    if (Number.isNaN(d.getTime())) return '';
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function toast(msg, opts) {
    if (typeof showToast === 'function') return showToast(msg, opts);
    if (window.StudyOSMotion && typeof window.StudyOSMotion.toast === 'function') {
      return window.StudyOSMotion.toast(msg, opts);
    }
    return null;
  }

  // ================= UI STATE =================
  const initNow = new Date();
  let selectedISO = getTodayISO();
  let calYear = initNow.getFullYear();
  let calMonth = initNow.getMonth(); // 0..11
  let subView = 'calendar'; // 'calendar' | 'timeline'
  let filterMood = 0; // 0 | 1..5
  let searchQuery = '';
  let todayExpanded = false;

  let todayAutosaveTimer = null;
  let todaySaveIso = '';
  let editorAutosaveTimer = null;
  let editorDirtyIso = '';
  let isInternalSave = false;
  let initialized = false;
  let todayEventsBound = false;

  // ================= NAV & VIEW INJECTION =================
  function injectJournalNavAndView() {
    const nav = document.querySelector('.nav-menu');
    const main = document.querySelector('.main-content');
    if (!nav || !main) return false;

    if (!nav.querySelector('[data-tab="journal"]')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'nav-item';
      btn.dataset.tab = 'journal';
      btn.innerHTML = '<span class="nav-icon">📔</span><span>Nhật ký</span>';

      const financeBtn = nav.querySelector('[data-tab="finance"]');
      const analyticsBtn = nav.querySelector('[data-tab="analytics"]');
      if (financeBtn && financeBtn.parentNode === nav) {
        financeBtn.insertAdjacentElement('beforebegin', btn);
      } else if (analyticsBtn && analyticsBtn.parentNode === nav) {
        analyticsBtn.insertAdjacentElement('afterend', btn);
      } else {
        nav.appendChild(btn);
      }

      btn.addEventListener('click', () => {
        document.body.classList.remove('mobile-menu-open');
        if (typeof window.switchTab === 'function') {
          window.switchTab('journal');
        }
      });
    }

    if (!document.getElementById('view-journal')) {
      const sec = document.createElement('section');
      sec.className = 'view';
      sec.id = 'view-journal';
      sec.innerHTML = `
        <header class="view-header jrn-view-header">
          <div class="header-left">
            <h1>📔 Nhật ký cuối ngày</h1>
            <div class="jrn-kpi-pills" id="jrn-kpi-pills"></div>
          </div>
          <div class="header-right jrn-header-actions">
            <button type="button" class="btn-ghost btn-sm" id="btn-jrn-reminder-settings" title="Chỉnh giờ nhắc viết nhật ký cuối ngày">
              ⏰ Giờ nhắc (<span id="jrn-header-rem-time">22:00</span>)
            </button>
            <button type="button" class="btn-ghost btn-sm" id="btn-jrn-today">Hôm nay</button>
          </div>
        </header>

        <div class="jrn-subview-bar">
          <div class="jrn-subview-switch" id="journal-subview-switch" role="tablist" aria-label="Chế độ xem Nhật ký">
            <button type="button" class="jrn-subview-btn active" data-jrn-subview="calendar" role="tab" aria-selected="true">📅 Lịch &amp; Viết</button>
            <button type="button" class="jrn-subview-btn" data-jrn-subview="timeline" role="tab" aria-selected="false">📜 Dòng thời gian</button>
          </div>
        </div>

        <div id="jrn-pane-calendar" class="jrn-pane">
          <div class="jrn-grid">
            <div class="jrn-panel jrn-cal-panel">
              <div class="jrn-cal-head">
                <button type="button" class="btn-icon" id="btn-jrn-prev-month" title="Tháng trước">‹</button>
                <div class="jrn-cal-month-title" id="jrn-cal-month-label"></div>
                <button type="button" class="btn-icon" id="btn-jrn-next-month" title="Tháng sau">›</button>
              </div>
              <div class="jrn-cal-weekdays">
                <span>T2</span><span>T3</span><span>T4</span><span>T5</span><span>T6</span><span>T7</span><span>CN</span>
              </div>
              <div class="jrn-cal-days" id="jrn-cal-days"></div>
              <div class="jrn-cal-legend" id="jrn-cal-legend"></div>
              <div class="jrn-cal-carry-box" id="jrn-cal-carry-box"></div>
            </div>

            <div class="jrn-panel jrn-editor-panel" id="jrn-editor-panel">
              <div class="jrn-ed-head">
                <div class="jrn-ed-date-wrap">
                  <h2 class="jrn-ed-date-title" id="jrn-ed-date-title"></h2>
                  <div class="jrn-ed-badges">
                    <span class="today-j-status-pill" id="jrn-ed-written-pill">Chưa viết</span>
                    <span class="jrn-save-state" id="jrn-ed-save-pill"></span>
                  </div>
                </div>
                <div class="jrn-ed-actions">
                  <button type="button" class="btn-ghost btn-sm btn-danger-outline hidden" id="btn-jrn-delete-entry" title="Xóa trang nhật ký ngày này">🗑 Xóa trang</button>
                </div>
              </div>

              <div class="jrn-summary-card" id="jrn-ed-summary"></div>

              <div class="jrn-mood-block">
                <div class="jrn-block-label">Cảm xúc &amp; năng lượng cuối ngày</div>
                <div class="jrn-mood-strip jrn-ed-moods" id="jrn-ed-moods"></div>
              </div>

              <div class="jrn-fields" id="jrn-ed-fields">
                <div class="jrn-field-group">
                  <label for="jrn-ed-good">✨ Hôm nay làm tốt gì?</label>
                  <textarea id="jrn-ed-good" class="jrn-textarea" rows="3" placeholder="VD: Giải trọn vẹn câu BĐT, giữ nhịp Focus 90p buổi tối..."></textarea>
                </div>
                <div class="jrn-field-group">
                  <label for="jrn-ed-improve">🔍 Còn vướng gì / cần rút kinh nghiệm?</label>
                  <textarea id="jrn-ed-improve" class="jrn-textarea" rows="3" placeholder="VD: Hay nhầm dấu khi đạo hàm, mất tập trung lúc 21h..."></textarea>
                </div>
                <div class="jrn-field-group">
                  <label for="jrn-ed-free">📝 Ghi chú tự do &amp; nhắn nhủ ngày mai</label>
                  <textarea id="jrn-ed-free" class="jrn-textarea" rows="3" placeholder="Lời nhắc nhẹ cho bản thân ngày mai hoặc ý tưởng mới..."></textarea>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div id="jrn-pane-timeline" class="jrn-pane hidden">
          <div class="jrn-tl-toolbar">
            <div class="jrn-tl-search-wrap">
              <span class="jrn-tl-search-ico">🔍</span>
              <input type="text" id="jrn-tl-search" class="jrn-tl-search-input" placeholder="Tìm nội dung nhật ký, đề thi, ngày..." />
            </div>
            <div class="jrn-tl-mood-filters" id="jrn-tl-mood-filters"></div>
          </div>
          <div class="jrn-tl-list" id="jrn-tl-list"></div>
        </div>
      `;
      main.appendChild(sec);
    }

    if (typeof window.hardenVietnameseTextInputs === 'function') {
      window.hardenVietnameseTextInputs(document.getElementById('view-journal'));
    }
    if (window.StudyOSMotion && typeof window.StudyOSMotion.initSlidingPills === 'function') {
      window.StudyOSMotion.initSlidingPills('#journal-subview-switch', '.jrn-subview-btn');
    }
    return true;
  }

  // ================= CARRY OVER GOALS + UNDO 5S =================
  function getGoalsList(iso) {
    if (typeof state === 'undefined' || !state || !state.goals) return [];
    const list = Array.isArray(state.goals[iso]) ? state.goals[iso] : [];
    return list;
  }

  function getUnfinishedGoals(iso) {
    return getGoalsList(iso).filter(g => g && !g.done && ((g.text && String(g.text).trim()) || g.link));
  }

  function handleCarryOverClick(fromISO) {
    const J = getJ();
    if (!J || !isValidIso(fromISO)) return;

    if (todayAutosaveTimer && todaySaveIso === fromISO) {
      flushTodayDraft(fromISO);
    }
    if (editorAutosaveTimer && editorDirtyIso === fromISO) {
      flushEditorDraft(fromISO);
    }

    const nextISO = addDaysISO(fromISO, 1);
    const res = J.carryOverUnfinishedGoals(fromISO, nextISO);
    if (!res || !res.ok) {
      toast(res?.error || 'Không thể chuyển mục tiêu sang ngày mai.', { type: 'error' });
      return;
    }

    if (res.movedCount === 0) {
      if (res.skippedFullCount > 0) {
        toast(`Ngày mai (${formatVN(nextISO)}) đã đủ tối đa 8 mục tiêu, không thể chuyển thêm.`, { type: 'warn' });
      } else if (res.skippedDuplicateCount > 0) {
        toast(`Các mục tiêu chưa xong đã có sẵn trong ngày mai (${formatVN(nextISO)}).`, { type: 'info' });
      } else {
        toast('Không có mục tiêu chưa xong nào để chuyển.', { type: 'info' });
      }
      return;
    }

    const extraParts = [];
    if (res.skippedDuplicateCount > 0) extraParts.push(`bỏ qua ${res.skippedDuplicateCount} mục trùng`);
    if (res.skippedFullCount > 0) extraParts.push(`${res.skippedFullCount} mục do đủ 8`);
    const msg = `Đã chuyển ${res.movedCount} mục tiêu sang ngày mai (${formatVN(nextISO)})${extraParts.length ? ' · ' + extraParts.join(', ') : ''}.`;

    toast(msg, {
      type: 'success',
      durationMs: 5000,
      undoLabel: 'Hoàn tác',
      onUndo: () => {
        if (typeof state !== 'undefined' && state) {
          if (!state.goals || typeof state.goals !== 'object') state.goals = {};
          state.goals[nextISO] = JSON.parse(JSON.stringify(res.prevTargetGoals || []));
          if (typeof saveState === 'function') saveState();
          window.StudyOSGoalsLink?.refreshAllGoalViews?.();
          if (typeof renderTodayDashboard === 'function' && document.getElementById('view-today')?.classList.contains('active')) {
            renderTodayDashboard();
          }
          if (typeof renderCalendar === 'function' && document.getElementById('view-calendar')?.classList.contains('active')) {
            renderCalendar({ preservePeek: true });
          }
          if (isJournalViewActive()) {
            renderCalendarPanel();
            renderEditorPanel();
          }
        }
      }
    });

    if (typeof renderTodayDashboard === 'function' && document.getElementById('view-today')?.classList.contains('active')) {
      renderTodayDashboard();
    }
    if (typeof renderCalendar === 'function' && document.getElementById('view-calendar')?.classList.contains('active')) {
      renderCalendar({ preservePeek: true });
    }
    if (isJournalViewActive()) {
      renderCalendarPanel();
      renderEditorPanel();
    }
  }

  // ================= TODAY DASHBOARD QUICK CARD =================
  function buildTodayStatusPillMeta(iso) {
    const J = getJ();
    if (!J) return { cls: '', text: 'Nhật ký hôm nay' };
    const written = J.isWritten(iso);
    const cfg = J.getSettings();
    const remTime = cfg.reminderTime || '22:00';
    if (written && cfg.reminderEnabled && cfg.skipIfWritten) {
      return { cls: 'is-written', text: `✓ Đã viết · Tự bỏ qua nhắc ${remTime}` };
    }
    if (written) {
      return { cls: 'is-written', text: '✓ Đã viết hôm nay' };
    }
    if (cfg.reminderEnabled) {
      return { cls: 'is-pending', text: `⏰ Nhắc ${remTime}` };
    }
    return { cls: '', text: 'Chưa viết' };
  }

  function renderTodayJournalCard(todayISO) {
    const J = getJ();
    if (!J) return '';
    const iso = isValidIso(todayISO) ? todayISO : getTodayISO();
    const entry = J.getEntry(iso);
    const curMood = entry ? Number(entry.mood) || 0 : 0;
    const summary = J.computeDaySummary(iso);
    const pill = buildTodayStatusPillMeta(iso);
    const moods = getMoods();

    const moodBtnsHtml = moods.map(m => {
      const active = m.val === curMood;
      return `
        <button type="button"
                class="jrn-mood-btn${active ? ' active' : ''}"
                style="--mood-color:${esc(m.color)};"
                data-today-j-mood="${m.val}"
                data-today-j-iso="${esc(iso)}"
                aria-pressed="${active ? 'true' : 'false'}"
                title="${esc(m.label)}">
          <span class="jrn-mood-ico">${esc(m.icon)}</span>
          <span class="jrn-mood-label">${esc(m.label)}</span>
        </button>`;
    }).join('');

    const summaryLineHtml = `
      <div class="today-j-summary-line">
        <span class="today-j-chip">🎯 ${summary.goalsDone}/${summary.goalsTotal} mục tiêu</span>
        <span class="today-j-chip">⏱ ${summary.focusMinutes}p Focus</span>
        <span class="today-j-chip">📝 ${summary.examsCount} đề</span>
        <span class="today-j-chip">📅 ${summary.tasksDone}/${summary.tasksTotal} việc</span>
      </div>
    `;

    const savedClock = entry && J.isWritten(iso) && entry.updatedAt
      ? `✓ Đã lưu ${formatClockHM(entry.updatedAt)}`
      : 'Tự động lưu sau 0.45s';

    const editorHtml = todayExpanded ? `
      <div class="today-j-editor" id="today-j-editor">
        <div class="today-j-fields">
          <div class="today-j-field">
            <label for="today-j-good">✨ Hôm nay làm tốt gì?</label>
            <textarea id="today-j-good" class="jrn-textarea" rows="2"
                      data-today-j-field="goodThings" data-today-j-iso="${esc(iso)}"
                      placeholder="Điểm sáng hôm nay...">${esc(entry?.goodThings || '')}</textarea>
          </div>
          <div class="today-j-field">
            <label for="today-j-improve">🔍 Cần rút kinh nghiệm?</label>
            <textarea id="today-j-improve" class="jrn-textarea" rows="2"
                      data-today-j-field="improvements" data-today-j-iso="${esc(iso)}"
                      placeholder="Chỗ còn vướng / cần sửa...">${esc(entry?.improvements || '')}</textarea>
          </div>
          <div class="today-j-field">
            <label for="today-j-free">📝 Ghi chú tự do</label>
            <textarea id="today-j-free" class="jrn-textarea" rows="2"
                      data-today-j-field="freeNote" data-today-j-iso="${esc(iso)}"
                      placeholder="Nhắn nhủ ngày mai...">${esc(entry?.freeNote || '')}</textarea>
          </div>
        </div>
      </div>
    ` : '';

    const carryBtnHtml = summary.unfinishedGoalsCount > 0 ? `
      <button type="button" class="jrn-carry-btn" data-today-j-carry="${esc(iso)}">
        → Chuyển ${summary.unfinishedGoalsCount} mục tiêu chưa xong sang ngày mai
      </button>
    ` : '';

    return `
      <div class="today-card today-journal-card" id="today-journal-card" data-today-j-card="${esc(iso)}">
        <div class="today-j-head">
          <div class="today-j-title-group">
            <div class="today-card-title">📔 Nhật ký hôm nay</div>
            <span class="today-j-status-pill ${pill.cls}" id="today-journal-status-pill">${esc(pill.text)}</span>
          </div>
          <div class="today-j-head-actions">
            <button type="button" class="btn-ghost btn-sm" data-today-j-toggle-expand="1">
              ${todayExpanded ? 'Thu gọn ▲' : '✍ Viết nhanh'}
            </button>
            <button type="button" class="btn-ghost btn-sm" data-today-j-open-tab="${esc(iso)}">Mở tab Nhật ký →</button>
          </div>
        </div>

        <div class="today-j-mid-row">
          <div class="jrn-mood-strip today-j-mood-strip" role="group" aria-label="Cảm xúc hôm nay">
            ${moodBtnsHtml}
          </div>
          ${summaryLineHtml}
        </div>

        ${editorHtml}

        ${(todayExpanded || summary.unfinishedGoalsCount > 0) ? `
          <div class="today-j-footer">
            ${todayExpanded ? `<span class="jrn-save-state ${entry && J.isWritten(iso) ? 'is-saved' : ''}" id="today-journal-save-state">${esc(savedClock)}</span>` : '<span></span>'}
            ${carryBtnHtml}
          </div>
        ` : ''}
      </div>
    `;
  }

  function readTodayTextareaValues(cardEl) {
    if (!cardEl) return null;
    const goodEl = cardEl.querySelector('[data-today-j-field="goodThings"]');
    const impEl = cardEl.querySelector('[data-today-j-field="improvements"]');
    const freeEl = cardEl.querySelector('[data-today-j-field="freeNote"]');
    if (!goodEl && !impEl && !freeEl) return null;
    return {
      goodThings: goodEl ? goodEl.value : '',
      improvements: impEl ? impEl.value : '',
      freeNote: freeEl ? freeEl.value : ''
    };
  }

  function updateTodayStatusPillsOnly(iso, saveRes) {
    const pillEl = document.getElementById('today-journal-status-pill');
    if (pillEl) {
      const meta = buildTodayStatusPillMeta(iso);
      pillEl.className = `today-j-status-pill ${meta.cls}`;
      pillEl.textContent = meta.text;
    }
    const saveEl = document.getElementById('today-journal-save-state');
    if (saveEl) {
      const clock = formatClockHM(saveRes?.entry?.updatedAt || Date.now());
      if (saveRes?.isWritten) {
        saveEl.className = 'jrn-save-state is-saved';
        saveEl.textContent = `✓ Đã lưu ${clock}`;
      } else {
        saveEl.className = 'jrn-save-state';
        saveEl.textContent = 'Chưa có nội dung';
      }
    }
  }

  function flushTodayDraft(isoOverride) {
    if (todayAutosaveTimer) {
      clearTimeout(todayAutosaveTimer);
      todayAutosaveTimer = null;
    }
    const J = getJ();
    if (!J) return null;
    const card = document.getElementById('today-journal-card');
    if (!card) return null;
    const iso = isoOverride || card.dataset.todayJCard || getTodayISO();
    const vals = readTodayTextareaValues(card);
    if (!vals) return null;

    const existing = J.getEntry(iso);
    const hasText = Boolean(vals.goodThings.trim() || vals.improvements.trim() || vals.freeNote.trim());
    if (!existing && !hasText) {
      updateTodayStatusPillsOnly(iso, { isWritten: false });
      return null;
    }

    isInternalSave = true;
    let res = null;
    try {
      res = J.saveEntry(iso, vals);
    } finally {
      isInternalSave = false;
    }
    if (res && res.ok) {
      updateTodayStatusPillsOnly(iso, res);
    }
    return res;
  }

  function scheduleTodayAutosave(iso) {
    todaySaveIso = iso;
    if (todayAutosaveTimer) clearTimeout(todayAutosaveTimer);
    const saveEl = document.getElementById('today-journal-save-state');
    if (saveEl) {
      saveEl.className = 'jrn-save-state is-saving';
      saveEl.textContent = 'Đang viết...';
    }
    todayAutosaveTimer = setTimeout(() => {
      todayAutosaveTimer = null;
      flushTodayDraft(iso);
    }, 450);
  }

  function refreshTodayCardInPlace() {
    const card = document.getElementById('today-journal-card');
    if (!card) return;
    const activeEl = document.activeElement;
    if (activeEl && card.contains(activeEl) && activeEl.matches('[data-today-j-field]')) {
      return;
    }
    const iso = card.dataset.todayJCard || getTodayISO();
    const html = renderTodayJournalCard(iso);
    if (!html) return;
    const tmp = document.createElement('div');
    tmp.innerHTML = html.trim();
    const nextCard = tmp.firstElementChild;
    if (nextCard) {
      card.replaceWith(nextCard);
      if (typeof window.hardenVietnameseTextInputs === 'function') {
        window.hardenVietnameseTextInputs(nextCard);
      }
    }
  }

  function bindTodayDelegatedEvents() {
    if (todayEventsBound) return;
    const host = document.querySelector('.main-content') || document.body;
    if (!host) return;
    todayEventsBound = true;

    host.addEventListener('click', (e) => {
      const card = e.target.closest('#today-journal-card');
      if (!card) return;
      const iso = card.dataset.todayJCard || getTodayISO();

      const moodBtn = e.target.closest('[data-today-j-mood]');
      if (moodBtn) {
        const J = getJ();
        if (!J) return;
        const val = Number(moodBtn.dataset.todayJMood) || 0;
        const existing = J.getEntry(iso);
        const curMood = existing ? Number(existing.mood) || 0 : 0;
        const nextMood = (curMood === val && todayExpanded) ? 0 : val;
        const draftVals = readTodayTextareaValues(card);
        todayExpanded = true;
        const patch = draftVals ? { ...draftVals, mood: nextMood } : { mood: nextMood };
        isInternalSave = true;
        try {
          J.saveEntry(iso, patch);
        } finally {
          isInternalSave = false;
        }
        refreshTodayCardInPlace();
        return;
      }

      if (e.target.closest('[data-today-j-toggle-expand]')) {
        if (todayExpanded) {
          flushTodayDraft(iso);
        }
        todayExpanded = !todayExpanded;
        refreshTodayCardInPlace();
        if (todayExpanded) {
          document.getElementById('today-j-good')?.focus();
        }
        return;
      }

      const openBtn = e.target.closest('[data-today-j-open-tab]');
      if (openBtn) {
        if (todayExpanded) flushTodayDraft(iso);
        openJournalForDate(openBtn.dataset.todayJOpenTab || iso);
        return;
      }

      const carryBtn = e.target.closest('[data-today-j-carry]');
      if (carryBtn) {
        handleCarryOverClick(carryBtn.dataset.todayJCarry || iso);
      }
    });

    host.addEventListener('compositionstart', (e) => {
      if (e.target && e.target.matches('[data-today-j-field]')) {
        e.target._jComposing = true;
        if (todayAutosaveTimer) {
          clearTimeout(todayAutosaveTimer);
          todayAutosaveTimer = null;
        }
      }
    });

    host.addEventListener('compositionend', (e) => {
      if (e.target && e.target.matches('[data-today-j-field]')) {
        e.target._jComposing = false;
        const iso = e.target.dataset.todayJIso || getTodayISO();
        setTimeout(() => scheduleTodayAutosave(iso), 0);
      }
    });

    host.addEventListener('input', (e) => {
      if (!e.target || !e.target.matches('[data-today-j-field]')) return;
      if (e.isComposing || e.target._jComposing) return;
      const iso = e.target.dataset.todayJIso || getTodayISO();
      scheduleTodayAutosave(iso);
    });

    host.addEventListener('focusout', (e) => {
      if (!e.target || !e.target.matches('[data-today-j-field]')) return;
      e.target._jComposing = false;
      const iso = e.target.dataset.todayJIso || getTodayISO();
      flushTodayDraft(iso);
    });
  }

  // ================= #view-journal RENDERING =================
  function isJournalViewActive() {
    return Boolean(document.getElementById('view-journal')?.classList.contains('active'));
  }

  function renderHeaderKpis() {
    const J = getJ();
    const kpiWrap = document.getElementById('jrn-kpi-pills');
    const remTimeEl = document.getElementById('jrn-header-rem-time');
    if (!J) return;

    const cfg = J.getSettings();
    if (remTimeEl) {
      remTimeEl.textContent = cfg.reminderEnabled ? (cfg.reminderTime || '22:00') : 'Tắt';
    }
    if (!kpiWrap) return;

    const stats = J.getStats(getTodayISO());
    kpiWrap.innerHTML = `
      <span class="jrn-kpi-pill is-streak" title="Chuỗi ngày viết liên tiếp hiện tại">🔥 Streak ${stats.currentStreak} ngày</span>
      <span class="jrn-kpi-pill is-best" title="Chuỗi ngày viết dài nhất">🏆 Kỷ lục ${stats.bestStreak}</span>
      <span class="jrn-kpi-pill is-total" title="Tổng số trang nhật ký đã viết">📄 ${stats.totalWritten} trang</span>
    `;
  }

  function renderCalendarPanel() {
    const J = getJ();
    if (!J) return;
    const monthLabelEl = document.getElementById('jrn-cal-month-label');
    const daysEl = document.getElementById('jrn-cal-days');
    const legendEl = document.getElementById('jrn-cal-legend');
    const carryBoxEl = document.getElementById('jrn-cal-carry-box');
    if (!daysEl) return;

    if (monthLabelEl) {
      monthLabelEl.textContent = `${MONTH_NAMES_VN[calMonth]} / ${calYear}`;
    }

    const firstDay = new Date(calYear, calMonth, 1);
    const firstDowMon0 = (firstDay.getDay() + 6) % 7; // 0=Mon..6=Sun
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const totalCells = Math.ceil((firstDowMon0 + daysInMonth) / 7) * 7;
    const today = getTodayISO();

    const startGridDate = new Date(calYear, calMonth, 1 - firstDowMon0);
    let cellsHtml = '';
    for (let i = 0; i < totalCells; i++) {
      const cellDate = new Date(startGridDate.getFullYear(), startGridDate.getMonth(), startGridDate.getDate() + i);
      const iso = formatIsoLocal(cellDate);
      const inMonth = cellDate.getMonth() === calMonth;
      const entry = J.getEntry(iso);
      const written = J.isWritten(iso);
      const moodObj = entry ? getMoodObj(entry.mood) : null;
      const moodColor = moodObj ? moodObj.color : (written ? '#9f85f7' : '');

      const cls = ['jrn-cal-cell'];
      if (!inMonth) cls.push('is-outside');
      if (iso === today) cls.push('is-today');
      if (written) cls.push('is-written');
      if (iso === selectedISO) cls.push('is-selected');

      const indicatorHtml = moodObj
        ? `<span class="jrn-cal-mood-mini" aria-hidden="true">${esc(moodObj.icon)}</span>`
        : (written ? `<span class="jrn-cal-dot"></span>` : '');

      cellsHtml += `
        <button type="button"
                class="${cls.join(' ')}"
                data-jrn-cal-date="${esc(iso)}"
                ${moodColor ? `style="--cell-mood:${esc(moodColor)};"` : ''}
                title="${esc(formatFullVN(iso))}${moodObj ? ' · ' + esc(moodObj.label) : (written ? ' · Đã viết' : '')}">
          <span class="jrn-cal-day-num">${cellDate.getDate()}</span>
          ${indicatorHtml}
        </button>`;
    }
    daysEl.innerHTML = cellsHtml;

    if (legendEl) {
      legendEl.innerHTML = getMoods().map(m => `
        <span class="jrn-legend-item">
          <span class="jrn-legend-dot" style="background:${esc(m.color)};"></span>
          <span>${esc(m.icon)} ${esc(m.label)}</span>
        </span>
      `).join('');
    }

    if (carryBoxEl) {
      const unfinished = getUnfinishedGoals(selectedISO);
      if (unfinished.length > 0) {
        carryBoxEl.innerHTML = `
          <div class="jrn-cal-carry-head">🎯 Còn ${unfinished.length} mục tiêu chưa xong (${formatVN(selectedISO)})</div>
          <ul class="jrn-cal-carry-list">
            ${unfinished.slice(0, 4).map(g => `<li>${esc(g.text || g.link?.titleSnapshot || 'Mục tiêu')}</li>`).join('')}
            ${unfinished.length > 4 ? `<li>… và ${unfinished.length - 4} mục khác</li>` : ''}
          </ul>
          <button type="button" class="jrn-carry-btn" data-jrn-carry="${esc(selectedISO)}">
            → Chuyển ${unfinished.length} mục tiêu chưa xong sang ngày mai
          </button>
        `;
      } else {
        carryBoxEl.innerHTML = `
          <div class="jrn-cal-carry-head">🎯 Mục tiêu ngày ${formatVN(selectedISO)}</div>
          <div style="font-size:12px;color:var(--text-dim);">Không có mục tiêu chưa hoàn thành cần chuyển sang ngày mai.</div>
        `;
      }
    }
  }

  function renderEditorStatusAndMeta() {
    const J = getJ();
    if (!J) return;
    const entry = J.getEntry(selectedISO);
    const written = J.isWritten(selectedISO);
    const cfg = J.getSettings();

    const dateTitleEl = document.getElementById('jrn-ed-date-title');
    const writtenPill = document.getElementById('jrn-ed-written-pill');
    const savePill = document.getElementById('jrn-ed-save-pill');
    const delBtn = document.getElementById('btn-jrn-delete-entry');

    if (dateTitleEl) {
      const today = getTodayISO();
      const suffix = selectedISO === today ? ' (Hôm nay)' : (selectedISO === addDaysISO(today, -1) ? ' (Hôm qua)' : '');
      dateTitleEl.textContent = `${formatFullVN(selectedISO)}${suffix}`;
    }

    if (writtenPill) {
      if (written) {
        const isTodaySkip = selectedISO === getTodayISO() && cfg.reminderEnabled && cfg.skipIfWritten;
        writtenPill.className = 'today-j-status-pill is-written';
        writtenPill.textContent = isTodaySkip
          ? `✓ Đã viết · Tự bỏ qua nhắc ${cfg.reminderTime || '22:00'}`
          : '✓ Đã viết trang này';
      } else {
        writtenPill.className = 'today-j-status-pill';
        writtenPill.textContent = 'Chưa viết';
      }
    }

    if (savePill) {
      if (editorAutosaveTimer && editorDirtyIso === selectedISO) {
        savePill.className = 'jrn-save-state is-saving';
        savePill.textContent = 'Đang viết...';
      } else if (entry && written && entry.updatedAt) {
        savePill.className = 'jrn-save-state is-saved';
        savePill.textContent = `✓ Đã lưu ${formatClockHM(entry.updatedAt)}`;
      } else {
        savePill.className = 'jrn-save-state';
        savePill.textContent = 'Tự động lưu khi gõ';
      }
    }

    if (delBtn) {
      delBtn.classList.toggle('hidden', !entry);
    }
  }

  function renderEditorSummaryAndMoods() {
    const J = getJ();
    if (!J) return;
    const entry = J.getEntry(selectedISO);
    const summary = J.computeDaySummary(selectedISO);

    const summaryEl = document.getElementById('jrn-ed-summary');
    if (summaryEl) {
      const examsSub = summary.examsLabel ? summary.examsLabel : (summary.examsCount > 0 ? 'Đã lưu đề' : 'Chưa làm đề');
      const focusSub = summary.focusSessions > 0
        ? `${summary.focusSessions} phiên · ${summary.distractions} phân tâm`
        : 'Chưa có phiên Focus';
      const goalsSub = summary.unfinishedGoalsCount > 0
        ? `Còn ${summary.unfinishedGoalsCount} mục chưa xong`
        : (summary.goalsTotal > 0 ? 'Đã xong hết!' : 'Chưa đặt mục tiêu');
      const tasksSub = summary.tasksTotal > 0
        ? `${summary.tasksDone}/${summary.tasksTotal} việc hoàn thành`
        : 'Không có việc riêng';

      summaryEl.innerHTML = `
        <div class="jrn-summary-head">
          <span>📊 Tóm tắt tự động ngày ${esc(formatVN(selectedISO))}</span>
          ${summary.unfinishedGoalsCount > 0 ? `
            <button type="button" class="jrn-carry-btn" data-jrn-carry="${esc(selectedISO)}">
              → Chuyển ${summary.unfinishedGoalsCount} mục tiêu chưa xong sang ngày mai
            </button>
          ` : ''}
        </div>
        <div class="jrn-summary-grid">
          <div class="jrn-stat-box">
            <span class="jrn-stat-label">🎯 Mục tiêu</span>
            <strong class="jrn-stat-val">${summary.goalsDone}/${summary.goalsTotal}</strong>
            <span class="jrn-stat-sub" title="${esc(goalsSub)}">${esc(goalsSub)}</span>
          </div>
          <div class="jrn-stat-box">
            <span class="jrn-stat-label">📝 Đề thi</span>
            <strong class="jrn-stat-val">${summary.examsCount}</strong>
            <span class="jrn-stat-sub" title="${esc(examsSub)}">${esc(examsSub)}</span>
          </div>
          <div class="jrn-stat-box">
            <span class="jrn-stat-label">⏱ Focus</span>
            <strong class="jrn-stat-val">${summary.focusMinutes}p</strong>
            <span class="jrn-stat-sub" title="${esc(focusSub)}">${esc(focusSub)}</span>
          </div>
          <div class="jrn-stat-box">
            <span class="jrn-stat-label">📅 Lịch tuần</span>
            <strong class="jrn-stat-val">${summary.tasksDone}/${summary.tasksTotal}</strong>
            <span class="jrn-stat-sub" title="${esc(tasksSub)}">${esc(tasksSub)}</span>
          </div>
        </div>
      `;
    }

    const moodsEl = document.getElementById('jrn-ed-moods');
    if (moodsEl) {
      const curMood = entry ? Number(entry.mood) || 0 : 0;
      moodsEl.innerHTML = getMoods().map(m => {
        const active = m.val === curMood;
        return `
          <button type="button"
                  class="jrn-mood-btn${active ? ' active' : ''}"
                  style="--mood-color:${esc(m.color)};"
                  data-jrn-mood="${m.val}"
                  aria-pressed="${active ? 'true' : 'false'}">
            <span class="jrn-mood-ico">${esc(m.icon)}</span>
            <span class="jrn-mood-label">${esc(m.label)}</span>
          </button>`;
      }).join('');
    }
  }

  function syncEditorTextareasFromStore(forceOverwrite = false) {
    const J = getJ();
    if (!J) return;
    const entry = J.getEntry(selectedISO);
    const goodEl = document.getElementById('jrn-ed-good');
    const impEl = document.getElementById('jrn-ed-improve');
    const freeEl = document.getElementById('jrn-ed-free');
    const active = document.activeElement;

    if (goodEl && (forceOverwrite || active !== goodEl)) {
      goodEl.value = entry?.goodThings || '';
    }
    if (impEl && (forceOverwrite || active !== impEl)) {
      impEl.value = entry?.improvements || '';
    }
    if (freeEl && (forceOverwrite || active !== freeEl)) {
      freeEl.value = entry?.freeNote || '';
    }
  }

  function renderEditorPanel(forceOverwriteTextareas = false) {
    renderEditorStatusAndMeta();
    renderEditorSummaryAndMoods();
    syncEditorTextareasFromStore(forceOverwriteTextareas);
  }

  function renderTimelinePanel() {
    const J = getJ();
    if (!J) return;
    const filtersEl = document.getElementById('jrn-tl-mood-filters');
    const listEl = document.getElementById('jrn-tl-list');
    const searchEl = document.getElementById('jrn-tl-search');
    if (!listEl) return;

    if (searchEl && document.activeElement !== searchEl && searchEl.value !== searchQuery) {
      searchEl.value = searchQuery;
    }

    if (filtersEl) {
      const chips = [{ val: 0, label: 'Tất cả' }].concat(
        getMoods().map(m => ({ val: m.val, label: `${m.icon} ${m.label}` }))
      );
      filtersEl.innerHTML = chips.map(c => `
        <button type="button"
                class="jrn-tl-filter-chip${filterMood === c.val ? ' active' : ''}"
                data-jrn-tl-mood="${c.val}">${esc(c.label)}</button>
      `).join('');
    }

    const entries = J.listEntries({ query: searchQuery, mood: filterMood })
      .filter(e => e && (e.mood > 0 || (e.goodThings || '').trim() || (e.improvements || '').trim() || (e.freeNote || '').trim()));

    if (!entries.length) {
      const hasFilter = Boolean(searchQuery.trim() || filterMood > 0);
      listEl.innerHTML = `
        <div class="jrn-empty-box">
          <div>${hasFilter ? 'Không tìm thấy trang nhật ký nào khớp bộ lọc.' : 'Chưa có trang nhật ký nào. Hãy viết trang đầu tiên ngay hôm nay!'}</div>
          ${hasFilter
            ? `<button type="button" class="btn-ghost btn-sm" id="btn-jrn-clear-tl-filter">Xóa bộ lọc</button>`
            : `<button type="button" class="btn-primary btn-sm" id="btn-jrn-write-today">✍ Viết nhật ký hôm nay</button>`}
        </div>
      `;
      return;
    }

    const today = getTodayISO();
    const yesterday = addDaysISO(today, -1);

    listEl.innerHTML = entries.map(e => {
      const moodObj = getMoodObj(e.mood);
      const moodColor = moodObj ? moodObj.color : '#9f85f7';
      const rel = e.isoDate === today ? ' · Hôm nay' : (e.isoDate === yesterday ? ' · Hôm qua' : '');
      const s = e.summarySnapshot || J.computeDaySummary(e.isoDate);

      const snippets = [];
      if (e.goodThings && e.goodThings.trim()) {
        snippets.push(`<div class="jrn-tl-snippet"><strong>✨ Làm tốt:</strong> ${esc(e.goodThings.trim().slice(0, 220))}</div>`);
      }
      if (e.improvements && e.improvements.trim()) {
        snippets.push(`<div class="jrn-tl-snippet"><strong>🔍 Rút KN:</strong> ${esc(e.improvements.trim().slice(0, 220))}</div>`);
      }
      if (e.freeNote && e.freeNote.trim()) {
        snippets.push(`<div class="jrn-tl-snippet"><strong>📝 Ghi chú:</strong> ${esc(e.freeNote.trim().slice(0, 220))}</div>`);
      }

      return `
        <article class="jrn-tl-card" data-jrn-open-iso="${esc(e.isoDate)}" style="--tl-mood:${esc(moodColor)};">
          <div class="jrn-tl-card-head">
            <div class="jrn-tl-card-date">${esc(formatFullVN(e.isoDate))}${esc(rel)}</div>
            ${moodObj ? `<span class="jrn-tl-mood-badge">${esc(moodObj.icon)} ${esc(moodObj.label)}</span>` : ''}
          </div>
          <div class="jrn-tl-metrics">
            <span class="today-j-chip">🎯 ${s.goalsDone}/${s.goalsTotal} mục tiêu</span>
            <span class="today-j-chip">⏱ ${s.focusMinutes}p Focus</span>
            <span class="today-j-chip">📝 ${s.examsCount} đề</span>
            <span class="today-j-chip">📅 ${s.tasksDone}/${s.tasksTotal} việc</span>
          </div>
          ${snippets.length ? `<div class="jrn-tl-snippets">${snippets.join('')}</div>` : ''}
        </article>
      `;
    }).join('');
  }

  function syncSubviewUI() {
    const sw = document.getElementById('journal-subview-switch');
    if (sw) {
      sw.querySelectorAll('.jrn-subview-btn').forEach(btn => {
        const active = btn.dataset.jrnSubview === subView;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
      });
    }
    document.getElementById('jrn-pane-calendar')?.classList.toggle('hidden', subView !== 'calendar');
    document.getElementById('jrn-pane-timeline')?.classList.toggle('hidden', subView !== 'timeline');
    if (window.StudyOSMotion && typeof window.StudyOSMotion.refreshAllSlidingPills === 'function') {
      requestAnimationFrame(() => window.StudyOSMotion.refreshAllSlidingPills(false));
    }
  }

  function renderJournalView(forceOverwriteTextareas = false) {
    if (!document.getElementById('view-journal')) return;
    renderHeaderKpis();
    syncSubviewUI();
    if (subView === 'calendar') {
      renderCalendarPanel();
      renderEditorPanel(forceOverwriteTextareas);
    } else {
      renderTimelinePanel();
    }
  }

  // ================= EDITOR AUTOSAVE =================
  function readEditorTextareaValues() {
    return {
      goodThings: document.getElementById('jrn-ed-good')?.value || '',
      improvements: document.getElementById('jrn-ed-improve')?.value || '',
      freeNote: document.getElementById('jrn-ed-free')?.value || ''
    };
  }

  function flushEditorDraft(targetIsoOverride) {
    if (editorAutosaveTimer) {
      clearTimeout(editorAutosaveTimer);
      editorAutosaveTimer = null;
    }
    const J = getJ();
    if (!J) return null;
    const iso = targetIsoOverride || editorDirtyIso || selectedISO;
    editorDirtyIso = '';
    if (!isValidIso(iso)) return null;

    const vals = readEditorTextareaValues();
    const existing = J.getEntry(iso);
    const hasText = Boolean(vals.goodThings.trim() || vals.improvements.trim() || vals.freeNote.trim());
    if (!existing && !hasText) {
      renderEditorStatusAndMeta();
      return null;
    }

    isInternalSave = true;
    let res = null;
    try {
      res = J.saveEntry(iso, vals);
    } finally {
      isInternalSave = false;
    }
    if (res && res.ok) {
      renderHeaderKpis();
      renderCalendarPanel();
      renderEditorStatusAndMeta();
      if (iso === getTodayISO() && document.getElementById('today-journal-card')) {
        refreshTodayCardInPlace();
      }
    }
    return res;
  }

  function scheduleEditorAutosave() {
    editorDirtyIso = selectedISO;
    if (editorAutosaveTimer) clearTimeout(editorAutosaveTimer);
    const savePill = document.getElementById('jrn-ed-save-pill');
    if (savePill) {
      savePill.className = 'jrn-save-state is-saving';
      savePill.textContent = 'Đang viết...';
    }
    const targetIso = selectedISO;
    editorAutosaveTimer = setTimeout(() => {
      editorAutosaveTimer = null;
      flushEditorDraft(targetIso);
    }, 450);
  }

  function selectDateInEditor(iso) {
    if (!isValidIso(iso)) return;
    if (editorAutosaveTimer || editorDirtyIso) {
      flushEditorDraft(editorDirtyIso || selectedISO);
    }
    selectedISO = iso;
    const dt = parseIsoLocal(iso);
    if (dt) {
      calYear = dt.getFullYear();
      calMonth = dt.getMonth();
    }
    renderJournalView(true);
  }

  // ================= VIEW EVENTS =================
  function bindJournalEvents() {
    const view = document.getElementById('view-journal');
    if (!view || view.dataset.bound === '1') return;
    view.dataset.bound = '1';

    document.getElementById('btn-jrn-reminder-settings')?.addEventListener('click', () => {
      if (window.StudyOSReminders && typeof window.StudyOSReminders.openReminderSettingsModal === 'function') {
        window.StudyOSReminders.openReminderSettingsModal();
      } else {
        toast('Hệ thống nhắc lịch chưa sẵn sàng.', { type: 'warn' });
      }
    });

    document.getElementById('btn-jrn-today')?.addEventListener('click', () => {
      subView = 'calendar';
      selectDateInEditor(getTodayISO());
    });

    document.getElementById('journal-subview-switch')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-jrn-subview]');
      if (!btn) return;
      if (editorAutosaveTimer || editorDirtyIso) {
        flushEditorDraft(editorDirtyIso || selectedISO);
      }
      subView = btn.dataset.jrnSubview === 'timeline' ? 'timeline' : 'calendar';
      renderJournalView(false);
    });

    document.getElementById('btn-jrn-prev-month')?.addEventListener('click', () => {
      calMonth--;
      if (calMonth < 0) {
        calMonth = 11;
        calYear--;
      }
      renderCalendarPanel();
    });

    document.getElementById('btn-jrn-next-month')?.addEventListener('click', () => {
      calMonth++;
      if (calMonth > 11) {
        calMonth = 0;
        calYear++;
      }
      renderCalendarPanel();
    });

    view.addEventListener('click', async (e) => {
      const calCell = e.target.closest('[data-jrn-cal-date]');
      if (calCell) {
        selectDateInEditor(calCell.dataset.jrnCalDate);
        return;
      }

      const carryBtn = e.target.closest('[data-jrn-carry]');
      if (carryBtn) {
        handleCarryOverClick(carryBtn.dataset.jrnCarry || selectedISO);
        return;
      }

      const moodBtn = e.target.closest('[data-jrn-mood]');
      if (moodBtn) {
        const J = getJ();
        if (!J) return;
        const val = Number(moodBtn.dataset.jrnMood) || 0;
        const existing = J.getEntry(selectedISO);
        const curMood = existing ? Number(existing.mood) || 0 : 0;
        const nextMood = curMood === val ? 0 : val;
        const vals = readEditorTextareaValues();
        isInternalSave = true;
        try {
          J.saveEntry(selectedISO, { ...vals, mood: nextMood });
        } finally {
          isInternalSave = false;
        }
        renderHeaderKpis();
        renderCalendarPanel();
        renderEditorStatusAndMeta();
        renderEditorSummaryAndMoods();
        return;
      }

      const tlMoodBtn = e.target.closest('[data-jrn-tl-mood]');
      if (tlMoodBtn) {
        filterMood = Number(tlMoodBtn.dataset.jrnTlMood) || 0;
        renderTimelinePanel();
        return;
      }

      const tlCard = e.target.closest('[data-jrn-open-iso]');
      if (tlCard) {
        openJournalForDate(tlCard.dataset.jrnOpenIso);
        return;
      }

      if (e.target.closest('#btn-jrn-clear-tl-filter')) {
        filterMood = 0;
        searchQuery = '';
        const sInp = document.getElementById('jrn-tl-search');
        if (sInp) sInp.value = '';
        renderTimelinePanel();
        return;
      }

      if (e.target.closest('#btn-jrn-write-today')) {
        openJournalForDate(getTodayISO());
        return;
      }
    });

    document.getElementById('btn-jrn-delete-entry')?.addEventListener('click', async () => {
      const J = getJ();
      if (!J) return;
      const existing = J.getEntry(selectedISO);
      if (!existing) return;

      let ok = true;
      if (typeof askConfirm === 'function') {
        ok = await askConfirm({
          title: `Xóa trang nhật ký ${formatVN(selectedISO)}?`,
          message: 'Nội dung cảm xúc và ghi chú của ngày này sẽ bị xóa (có thể đồng bộ xóa sang các thiết bị khác).',
          confirmText: 'Xóa trang',
          danger: true
        });
      }
      if (!ok) return;

      if (editorAutosaveTimer) {
        clearTimeout(editorAutosaveTimer);
        editorAutosaveTimer = null;
      }
      editorDirtyIso = '';
      isInternalSave = true;
      try {
        J.deleteEntry(selectedISO);
      } finally {
        isInternalSave = false;
      }
      renderJournalView(true);
      if (selectedISO === getTodayISO()) {
        refreshTodayCardInPlace();
      }
      toast(`Đã xóa trang nhật ký ${formatVN(selectedISO)}.`, { type: 'info' });
    });

    // Bind 3 reflection textareas with Vietnamese IME protection
    ['jrn-ed-good', 'jrn-ed-improve', 'jrn-ed-free'].forEach((id) => {
      const ta = document.getElementById(id);
      if (!ta) return;
      if (typeof window.bindImeSafeInput === 'function') {
        window.bindImeSafeInput(ta, () => scheduleEditorAutosave(), 0);
      } else {
        ta.addEventListener('input', (e) => {
          if (!e.isComposing) scheduleEditorAutosave();
        });
      }
      ta.addEventListener('blur', () => {
        if (editorAutosaveTimer || editorDirtyIso === selectedISO) {
          flushEditorDraft(selectedISO);
        }
      });
    });

    // Bind timeline search with Vietnamese IME protection
    const searchEl = document.getElementById('jrn-tl-search');
    if (searchEl) {
      const onSearch = () => {
        searchQuery = searchEl.value || '';
        renderTimelinePanel();
      };
      if (typeof window.bindImeSafeInput === 'function') {
        window.bindImeSafeInput(searchEl, onSearch, 180);
      } else {
        searchEl.addEventListener('input', (e) => {
          if (!e.isComposing) onSearch();
        });
      }
    }
  }

  // ================= PUBLIC NAVIGATION & SYNC =================
  function openJournalForDate(isoDate) {
    const target = isValidIso(isoDate) ? String(isoDate).trim() : getTodayISO();
    if (editorAutosaveTimer || editorDirtyIso) {
      flushEditorDraft(editorDirtyIso || selectedISO);
    }
    selectedISO = target;
    const dt = parseIsoLocal(target);
    if (dt) {
      calYear = dt.getFullYear();
      calMonth = dt.getMonth();
    }
    subView = 'calendar';

    if (!document.getElementById('view-journal')) {
      init();
    }

    if (typeof window.switchTab === 'function') {
      window.switchTab('journal');
    } else {
      document.querySelectorAll('.nav-item').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === 'journal');
      });
      document.querySelectorAll('.view').forEach(v => {
        v.classList.toggle('active', v.id === 'view-journal');
      });
      renderJournalView(true);
    }
  }

  function bindGlobalListeners() {
    window.addEventListener('studyos:journal-changed', () => {
      if (isInternalSave) return;
      if (isJournalViewActive()) {
        renderJournalView(false);
      }
      if (document.getElementById('view-today')?.classList.contains('active')) {
        refreshTodayCardInPlace();
      }
    });

    window.addEventListener('studyos:reminders-updated', () => {
      renderHeaderKpis();
      if (isJournalViewActive()) {
        renderEditorStatusAndMeta();
      }
      if (document.getElementById('view-today')?.classList.contains('active')) {
        refreshTodayCardInPlace();
      }
    });

    window.addEventListener('studyos:synced', () => {
      if (isJournalViewActive()) {
        renderJournalView(false);
      }
    });

    window.addEventListener('studyos:exam-saved', () => {
      if (isJournalViewActive()) {
        renderJournalView(false);
      }
    });

    window.addEventListener('studyos:exam-deleted', () => {
      if (isJournalViewActive()) {
        renderJournalView(false);
      }
    });
  }

  function init() {
    if (initialized) return;
    if (!injectJournalNavAndView()) return;
    initialized = true;
    bindJournalEvents();
    bindTodayDelegatedEvents();
    bindGlobalListeners();
    renderJournalView(true);
  }

  // Expose immediately so mastery.js / resources.js / reminders.js can call anytime
  window.StudyOSJournalUI = {
    init,
    render: () => {
      if (!initialized) init();
      renderJournalView(true);
    },
    renderTodayJournalCard,
    openJournalForDate,
    handleCarryOverClick,
    refreshTodayCardInPlace
  };
  window.openJournalForDate = openJournalForDate;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
