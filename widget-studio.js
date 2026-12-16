/* ============================================================================
   StudyOS 2027 — Trung tâm Widget Studio trên Web (Phase 4)
   Xem trước live 4 loại Widget × 3 cỡ + Tải APK + Kết nối 1 chạm Android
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

  const DASHBOARD_MODULE_OPTIONS = [
    { id: 'countdown', label: '⏳ Đếm ngược HSG / THPT' },
    { id: 'goals', label: '🎯 Mục tiêu ngày' },
    { id: 'schedule', label: '📅 Lịch sắp tới' },
    { id: 'journal', label: '📔 Nhật ký cuối ngày' }
  ];

  let activeStudioTab = 'preview';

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

  function collectTodayScheduleItems(snap, settings) {
    const todayISO = snap.todayISO;
    const dow = getDowMon1(todayISO);
    const items = [];

    if (settings.showSchoolTkb && Array.isArray(snap.schoolPeriods) && snap.schoolSchedule) {
      snap.schoolPeriods.forEach((p) => {
        const key = `${dow}_${p.id}`;
        const cell = snap.schoolSchedule[key];
        if (cell && cell.name) {
          items.push({
            startMin: p.startMin,
            endMin: p.endMin,
            title: cell.name,
            tag: `Tiết ${p.id}`,
            color: '#7aa2f7'
          });
        }
      });
    }

    if (settings.showFixedTkb && Array.isArray(snap.fixedTkb)) {
      snap.fixedTkb.forEach((f) => {
        if (Number(f.dayOfWeek) === dow) {
          items.push({
            startMin: f.startMin,
            endMin: f.endMin,
            title: f.title,
            tag: 'TKB',
            color: '#9f85f7'
          });
        }
      });
    }

    if (settings.showTasks && Array.isArray(snap.tasks)) {
      snap.tasks.forEach((t) => {
        if (t.date === todayISO) {
          items.push({
            startMin: t.startMin,
            endMin: t.endMin,
            title: t.title,
            tag: t.status === 'done' ? 'Xong' : 'Việc',
            color: t.status === 'done' ? '#6ee7b7' : '#f7b97a'
          });
        }
      });
    }

    items.sort((a, b) => a.startMin - b.startMin);
    return items;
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
    const days = [
      { dow: 1, label: 'T2' },
      { dow: 2, label: 'T3' },
      { dow: 3, label: 'T4' },
      { dow: 4, label: 'T5' },
      { dow: 5, label: 'T6' },
      { dow: 6, label: 'T7' },
      { dow: 7, label: 'CN' }
    ];
    const todayDow = getDowMon1(snap.todayISO);
    const shownDays = size === 'small' ? days.slice(0, 4) : days;
    const maxPerDay = size === 'large' ? 4 : 2;

    const colsHtml = shownDays.map((d) => {
      const entries = [];
      if (settings.showSchoolTkb && snap.schoolSchedule) {
        for (let p = 1; p <= 10; p++) {
          const cell = snap.schoolSchedule[`${d.dow}_${p}`];
          if (cell && cell.name) entries.push(cell.name);
        }
      }
      if (settings.showFixedTkb && Array.isArray(snap.fixedTkb)) {
        snap.fixedTkb.forEach((f) => {
          if (Number(f.dayOfWeek) === d.dow) entries.push(f.title);
        });
      }
      const unique = entries.slice(0, maxPerDay);
      return `
        <div class="wsp-week-col ${d.dow === todayDow ? 'is-today' : ''}">
          <div class="wsp-week-day">${d.label}</div>
          <div class="wsp-week-items">
            ${unique.length
              ? unique.map((n) => `<div class="wsp-week-pill">${esc(n)}</div>`).join('')
              : `<div class="wsp-week-empty">—</div>`}
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="wsp-card-head">
        <span class="wsp-card-title">🗓 Thời khóa biểu tuần</span>
        <span class="wsp-badge">T2–CN</span>
      </div>
      <div class="wsp-week-grid cols-${shownDays.length}">${colsHtml}</div>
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

  // ================= MODAL RENDER & BINDING =================
  function renderStudioBody() {
    const body = document.getElementById('widget-studio-body');
    if (!body || !window.StudyOSWidgetBridge) return;

    const settings = window.StudyOSWidgetBridge.getWidgetStudioSettings();
    const snap = window.StudyOSWidgetBridge.buildWidgetSnapshot();
    const snapBytes = window.StudyOSWidgetBridge.utf8ByteLength(JSON.stringify(snap));
    const snapKB = (snapBytes / 1024).toFixed(1);

    // Update tab buttons active state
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

            <div class="ws-control-group">
              <div class="ws-group-label">3. Nguồn dữ liệu Lịch & TKB</div>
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

            <div class="ws-control-group">
              <div class="ws-group-label">4. Các khối trong Widget Tổng hợp</div>
              ${DASHBOARD_MODULE_OPTIONS.map((m) => `
                <label class="ws-check-row">
                  <input type="checkbox" data-ws-mod="${m.id}" ${settings.dashboardModules.includes(m.id) ? 'checked' : ''} />
                  <span>${esc(m.label)}</span>
                </label>
              `).join('')}
            </div>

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
                <div class="ws-widget-card ws-size-${esc(settings.previewSize)}" data-ws-rendered-type="${esc(settings.previewType)}">
                  ${widgetInner}
                </div>
              </div>
            </div>
            <div class="ws-preview-caption">
              Xem trước trực tiếp bằng dữ liệu thật hôm nay của bạn · Kéo giãn tự do trên Android
            </div>
          </div>
        </div>
      `;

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
          // Giữ đúng thứ tự chuẩn
          const order = ['countdown', 'goals', 'schedule', 'journal'];
          next = order.filter((x) => next.includes(x));
          window.StudyOSWidgetBridge.saveWidgetStudioSettings({ dashboardModules: next });
          renderStudioBody();
        });
      });
    } else {
      const signedIn = Boolean(window.StudyOSCloudAuth && window.StudyOSCloudAuth.isSignedIn());
      const userInfo = signedIn ? window.StudyOSCloudAuth.getUserSummary() : null;

      body.innerHTML = `
        <div class="ws-connect-grid">
          <div class="ws-connect-card">
            <div class="ws-connect-title">1. Tải App Companion Android (.apk)</div>
            <p class="ws-connect-desc">
              Cài đặt app StudyOS 2027 nhẹ (~4 MB) để đưa 4 loại Widget ra màn hình chính và nhận nhắc Nhật ký 22:00 đúng giờ ngay cả khi tắt màn hình.
            </p>
            <a class="btn-primary ws-apk-btn" href="${APK_RELEASE_URL}" target="_blank" rel="noopener noreferrer">
              ⬇ Tải StudyOS-2027.apk (Android)
            </a>
          </div>

          <div class="ws-connect-card">
            <div class="ws-connect-title">2. Kết nối tài khoản Cloud 1 chạm</div>
            ${signedIn ? `
              <div class="ws-auth-badge ok">● Đã đăng nhập: ${esc(userInfo?.email || userInfo?.displayName || 'Google')}</div>
              <div class="ws-pair-actions">
                <button type="button" class="btn-primary" id="btn-ws-pair-deeplink">🔗 Kết nối 1 chạm với App Android</button>
                <button type="button" class="btn-ghost" id="btn-ws-copy-pair">📋 Sao chép mã kết nối</button>
                <button type="button" class="btn-ghost" id="btn-ws-push-now">↻ Đẩy lại dữ liệu Widget ngay</button>
              </div>
              <p class="ws-security-note">
                🔒 Mã kết nối chỉ được tạo tạm trong RAM đúng lúc bạn bấm nút — không bao giờ lưu vào file sao lưu .json hay localStorage.
              </p>
            ` : `
              <div class="ws-auth-badge warn">● Chưa đăng nhập Google Cloud</div>
              <p class="ws-connect-desc">Hãy đăng nhập Google để đồng bộ dữ liệu StudyOS sang Widget trên điện thoại Android.</p>
              <button type="button" class="btn-primary" id="btn-ws-signin">Đăng nhập Google ngay</button>
            `}
          </div>

          <div class="ws-connect-card ws-guide-card">
            <div class="ws-connect-title">3. Hướng dẫn cấp quyền chuẩn giờ (Android & Oppo ColorOS)</div>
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

      const signInBtn = document.getElementById('btn-ws-signin');
      if (signInBtn) {
        signInBtn.addEventListener('click', () => {
          window.StudyOSCloudAuth?.triggerSignIn?.();
        });
      }

      const pairBtn = document.getElementById('btn-ws-pair-deeplink');
      if (pairBtn) {
        pairBtn.addEventListener('click', () => {
          const payload = window.StudyOSCloudAuth?.getPairingPayload?.();
          if (!payload) {
            if (typeof window.showToast === 'function') {
              window.showToast('Không lấy được phiên đăng nhập Google. Hãy thử đăng xuất và đăng nhập lại.');
            }
            return;
          }
          window.StudyOSCloudAuth?.pushWidgetSnapshotNow?.(false);
          window.location.href = `studyos://pair?payload=${encodeURIComponent(payload)}`;
        });
      }

      const copyBtn = document.getElementById('btn-ws-copy-pair');
      if (copyBtn) {
        copyBtn.addEventListener('click', async () => {
          const payload = window.StudyOSCloudAuth?.getPairingPayload?.();
          if (!payload) {
            if (typeof window.showToast === 'function') {
              window.showToast('Không lấy được mã kết nối. Hãy đăng nhập Google trước.');
            }
            return;
          }
          try {
            await navigator.clipboard.writeText(payload);
            if (typeof window.showToast === 'function') {
              window.showToast('Đã sao chép mã kết nối! Mở App Android → Dán mã để ghép nối.');
            }
          } catch {
            window.prompt('Sao chép mã kết nối dự phòng dưới đây:', payload);
          }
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

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'btn-open-widget-studio';
    btn.className = 'btn-ghost btn-sm full-btn ws-sidebar-btn';
    btn.innerHTML = '📱 Widget Android';
    btn.addEventListener('click', () => {
      document.body.classList.remove('mobile-menu-open');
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
    render: renderStudioBody
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initWidgetStudio);
  } else {
    initWidgetStudio();
  }
})();
