/* ============================================================================
   StudyOS 2027 — Modal Cài đặt Trung tâm (settings-hub.js)
   Exposes: window.StudyOSSettingsHub ({ open, close, render, init })
   Gom toàn bộ tùy chỉnh rải rác vào 1 nút ⚙ Cài đặt duy nhất ở .sidebar-footer
   ============================================================================ */
(function (root) {
  'use strict';

  const MODAL_ID = 'modal-settings-hub';
  const TRIGGER_ID = 'btn-open-settings-hub';

  const TABS = [
    { id: 'schedule', icon: '📅', label: 'Lịch học & Nhắc lịch' },
    { id: 'exam-ai', icon: '🎯', label: 'Phòng thi & AI' },
    { id: 'appearance', icon: '🎨', label: 'Giao diện & Widget' },
    { id: 'backup', icon: '💾', label: 'Dữ liệu & Sao lưu' }
  ];

  const MOTION_OPTIONS = [
    { key: 'auto', label: 'Tự động', title: 'PC: Đầy đủ · Mobile: Nhẹ · Tôn trọng Giảm chuyển động' },
    { key: 'full', label: 'Đầy đủ', title: 'Bật đầy đủ hiệu ứng mượt Dark Pastel' },
    { key: 'light', label: 'Nhẹ', title: 'Tối ưu pin & hiệu năng mượt' },
    { key: 'off', label: 'Tắt', title: 'Không hiệu ứng chuyển động' }
  ];

  const EFFECTIVE_LABELS = {
    full: 'Đầy đủ',
    light: 'Nhẹ',
    off: 'Tắt'
  };

  let activeTab = 'schedule';

  function esc(str) {
    if (typeof escapeHtml === 'function') return escapeHtml(str);
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeToast(msg, opts) {
    if (typeof showToast === 'function') {
      showToast(msg, opts);
    } else if (root.StudyOSMotion && typeof root.StudyOSMotion.toast === 'function') {
      root.StudyOSMotion.toast(msg, opts);
    }
  }

  function safeSaveState() {
    if (typeof saveState === 'function') {
      saveState();
    }
  }

  function getAppState() {
    if (typeof state !== 'undefined' && state && typeof state === 'object') return state;
    return root.state && typeof root.state === 'object' ? root.state : null;
  }

  function isInNativeAndroidApp() {
    return Boolean(root.StudyOSNativeBridge);
  }

  function getKeepFocusDuringExam() {
    const st = getAppState();
    if (!st || !st.pomodoro || !st.pomodoro.settings) return true;
    return st.pomodoro.settings.keepFocusDuringExam !== false;
  }

  function setKeepFocusDuringExam(enabled) {
    const st = getAppState();
    if (!st) return;
    if (!st.pomodoro || typeof st.pomodoro !== 'object') {
      st.pomodoro = { settings: {} };
    }
    if (!st.pomodoro.settings || typeof st.pomodoro.settings !== 'object') {
      st.pomodoro.settings = {};
    }
    st.pomodoro.settings.keepFocusDuringExam = Boolean(enabled);
    safeSaveState();
    const pomoCb = document.getElementById('pomo-set-keep-focus');
    if (pomoCb) pomoCb.checked = Boolean(enabled);
    safeToast(
      enabled
        ? 'Đã bật: Giữ Focus song song khi Thi thật.'
        : 'Đã tắt: Sẽ hỏi xác nhận dừng Focus khi vào Thi thật.'
    );
  }

  function getAutoAiExtractOnExamSave() {
    const st = getAppState();
    if (!st || !st.settings) return true;
    return st.settings.autoAiExtractOnExamSave !== false;
  }

  function setAutoAiExtractOnExamSave(enabled) {
    const st = getAppState();
    if (!st) return;
    if (!st.settings || typeof st.settings !== 'object') {
      st.settings = {};
    }
    st.settings.autoAiExtractOnExamSave = Boolean(enabled);
    safeSaveState();
    safeToast(
      enabled
        ? 'Đã bật: Tự động trích câu sai/lưu ý bằng AI khi lưu đề.'
        : 'Đã tắt: Chỉ trích câu sai/lưu ý khi bấm thủ công.'
    );
  }

  function ensureModalExists() {
    let modal = document.getElementById(MODAL_ID);
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = MODAL_ID;
    modal.className = 'modal-backdrop hidden';
    modal.innerHTML = `
      <div class="modal-box sh-modal-box" role="dialog" aria-modal="true" aria-labelledby="sh-modal-title">
        <div class="sh-header">
          <div class="sh-header-main">
            <h2 id="sh-modal-title">⚙ Cài đặt StudyOS 2027</h2>
            <div class="sh-header-sub">Quản lý lịch học, nhắc lịch, phòng thi, AI, giao diện và sao lưu tại một nơi.</div>
          </div>
          <button type="button" class="btn-icon" id="btn-close-settings-hub" data-close-modal="${MODAL_ID}" title="Đóng">✕</button>
        </div>
        <div class="sh-layout">
          <nav class="sh-nav" id="sh-nav" role="tablist" aria-label="Nhóm cài đặt">
            ${TABS.map(t => `
              <button type="button" class="sh-nav-btn${t.id === activeTab ? ' active' : ''}" data-sh-tab="${t.id}" role="tab" aria-selected="${t.id === activeTab ? 'true' : 'false'}">
                <span class="sh-nav-icon">${t.icon}</span>
                <span>${esc(t.label)}</span>
              </button>
            `).join('')}
          </nav>
          <div class="sh-content" id="sh-content" role="tabpanel"></div>
        </div>
        <div class="sh-footer">
          <span class="sh-footer-hint">Nhấn Esc để đóng · Thay đổi được lưu tự động</span>
          <button type="button" class="btn-ghost btn-sm" data-close-modal="${MODAL_ID}">Đóng</button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);
    bindModalEvents(modal);
    return modal;
  }

  function renderSchedulePane() {
    const st = getAppState();
    const fixedCount = Array.isArray(st?.fixedTkb) ? st.fixedTkb.length : 0;
    const remEnabled = st?.settings?.reminders?.enabled !== false;
    const remLead = Number(st?.settings?.reminders?.defaultLeadMinutes) || 15;

    return `
      <h3 class="sh-group-title">📅 Lịch học &amp; Nhắc lịch</h3>
      <p class="sh-group-desc">Thiết lập thời khóa biểu trên trường, lịch cố định hằng tuần và thông báo nhắc lịch PWA.</p>

      <div class="sh-card">
        <div class="sh-card-info">
          <div class="sh-card-title-row">
            <span class="sh-card-title">Cài đặt TKB cố định</span>
            <span class="sh-badge">${fixedCount} khung</span>
          </div>
          <div class="sh-card-sub">Quản lý các buổi học thêm, lịch sinh hoạt lặp lại hằng tuần trên Lịch học.</div>
        </div>
        <div class="sh-card-action">
          <button type="button" class="btn-ghost btn-sm" data-sh-action="open-tkb">Mở TKB cố định</button>
        </div>
      </div>

      <div class="sh-card">
        <div class="sh-card-info">
          <div class="sh-card-title-row">
            <span class="sh-card-title">Ma trận TKB 12A2</span>
          </div>
          <div class="sh-card-sub">Chỉnh nhanh tiết học sáng/chiều từ Thứ 2 đến Thứ 6 tại trường.</div>
        </div>
        <div class="sh-card-action">
          <button type="button" class="btn-ghost btn-sm" data-sh-action="open-school-matrix">Mở TKB 12A2</button>
        </div>
      </div>

      <div class="sh-card">
        <div class="sh-card-info">
          <div class="sh-card-title-row">
            <span class="sh-card-title">Cài đặt Nhắc lịch PWA</span>
            <span class="sh-badge ${remEnabled ? 'is-ok' : 'is-warn'}">${remEnabled ? `Đang bật · trước ${remLead}p` : 'Đang tắt'}</span>
          </div>
          <div class="sh-card-sub">Chỉnh quyền thông báo, âm thanh, thời gian nhắc trước và giờ nhắc viết Nhật ký cuối ngày.</div>
        </div>
        <div class="sh-card-action">
          <button type="button" class="btn-ghost btn-sm" data-sh-action="open-reminders">Cài đặt nhắc lịch</button>
        </div>
      </div>
    `;
  }

  function renderExamAiPane() {
    const st = getAppState();
    const keepFocus = getKeepFocusDuringExam();
    const autoAiExtract = getAutoAiExtractOnExamSave();
    const geminiCfg = root.StudyOSAuto && typeof root.StudyOSAuto.getGeminiConfig === 'function'
      ? root.StudyOSAuto.getGeminiConfig()
      : { apiKey: '', model: '' };
    const hasGeminiKey = Boolean(String(geminiCfg?.apiKey || '').trim());
    const catCount = Array.isArray(st?.examCategories) ? st.examCategories.length : 0;
    const reasonCount = Array.isArray(st?.errorReasons) ? st.errorReasons.length : 0;

    return `
      <h3 class="sh-group-title">🎯 Phòng thi &amp; AI</h3>
      <p class="sh-group-desc">Tùy chỉnh hành vi Phòng Thi thật, tự động trích đề bằng AI, loại đề và nguyên nhân mất điểm.</p>

      <div class="sh-card is-toggle-row">
        <div class="sh-card-info">
          <div class="sh-card-title-row">
            <span class="sh-card-title">Giữ Focus song song khi Thi thật</span>
            <span class="sh-badge ${keepFocus ? 'is-ok' : ''}">${keepFocus ? 'Mặc định bật' : 'Đã tắt'}</span>
          </div>
          <div class="sh-card-sub">Tiếp tục đếm phiên Focus/Flow ở chế độ nền khi bước vào phòng Thi thật; tắt nếu muốn hỏi dừng phiên trước khi thi.</div>
        </div>
        <label class="sh-switch" aria-label="Giữ Focus song song khi Thi thật">
          <input type="checkbox" id="sh-toggle-keep-focus" ${keepFocus ? 'checked' : ''} />
          <span class="sh-switch-track"></span>
        </label>
      </div>

      <div class="sh-card is-toggle-row">
        <div class="sh-card-info">
          <div class="sh-card-title-row">
            <span class="sh-card-title">Tự động trích câu sai/lưu ý bằng AI khi lưu đề</span>
            <span class="sh-badge ${autoAiExtract ? 'is-ok' : ''}">${autoAiExtract ? 'Mặc định bật' : 'Thủ công'}</span>
          </div>
          <div class="sh-card-sub">Khi lưu đề có câu sai hoặc ⭐ Câu lưu ý và đã gắn tài liệu + Gemini API key, hệ thống sẽ tự động trích ngầm.</div>
        </div>
        <label class="sh-switch" aria-label="Tự động trích câu sai/lưu ý bằng AI khi lưu đề">
          <input type="checkbox" id="sh-toggle-auto-ai-extract" ${autoAiExtract ? 'checked' : ''} />
          <span class="sh-switch-track"></span>
        </label>
      </div>

      <div class="sh-card">
        <div class="sh-card-info">
          <div class="sh-card-title-row">
            <span class="sh-card-title">Cấu hình Gemini AI Key</span>
            <span class="sh-badge ${hasGeminiKey ? 'is-ok' : 'is-warn'}">${hasGeminiKey ? 'Đã cấu hình' : 'Chưa có key'}</span>
          </div>
          <div class="sh-card-sub">Chỉ lưu cục bộ trên máy này (dùng cho quét bảng điểm, ảnh lịch học và tách câu sai/lưu ý KaTeX).</div>
        </div>
        <div class="sh-card-action">
          <button type="button" class="btn-ghost btn-sm" data-sh-action="open-gemini">Cấu hình Gemini</button>
        </div>
      </div>

      <div class="sh-card">
        <div class="sh-card-info">
          <div class="sh-card-title-row">
            <span class="sh-card-title">Quản lý Loại đề</span>
            <span class="sh-badge">${catCount} loại</span>
          </div>
          <div class="sh-card-sub">Thêm, đổi tên, sắp xếp hoặc gộp các loại đề thi (VD: Đề Trường/Sở, HSG, ĐGNL...).</div>
        </div>
        <div class="sh-card-action">
          <button type="button" class="btn-ghost btn-sm" data-sh-action="open-exam-cats">Quản lý loại đề</button>
        </div>
      </div>

      <div class="sh-card">
        <div class="sh-card-info">
          <div class="sh-card-title-row">
            <span class="sh-card-title">Quản lý Nguyên nhân mất điểm</span>
            <span class="sh-badge">${reasonCount} mục</span>
          </div>
          <div class="sh-card-sub">Tùy chỉnh danh sách chip nguyên nhân sai dùng chung khi nhập điểm và phân tích phong độ mọi môn.</div>
        </div>
        <div class="sh-card-action">
          <button type="button" class="btn-ghost btn-sm" data-sh-action="open-error-reasons">Quản lý lỗi sai</button>
        </div>
      </div>
    `;
  }

  function renderAppearancePane() {
    const motion = root.StudyOSMotion;
    const rawMode = motion && typeof motion.getMode === 'function' ? motion.getMode() : 'auto';
    const effMode = motion && typeof motion.resolveEffectiveMode === 'function'
      ? motion.resolveEffectiveMode(rawMode)
      : 'full';
    const inNative = isInNativeAndroidApp();
    const nativeDesktop = inNative && (
      typeof root.StudyOSNativeBridge.isDesktopMode === 'function'
        ? Boolean(root.StudyOSNativeBridge.isDesktopMode())
        : document.body.classList.contains('android-desktop-mode')
    );

    return `
      <h3 class="sh-group-title">🎨 Giao diện &amp; Widget</h3>
      <p class="sh-group-desc">Điều chỉnh mức độ chuyển động để mượt mà trên cả máy tính và điện thoại, cùng tiện ích Android.</p>

      <div class="sh-card is-stacked">
        <div class="sh-motion-head">
          <div class="sh-card-info">
            <div class="sh-card-title-row">
              <span class="sh-card-title">Mức hiệu ứng chuyển động</span>
              <span class="sh-badge is-ok" id="sh-motion-effective">Đang dùng: ${esc(EFFECTIVE_LABELS[effMode] || effMode)}</span>
            </div>
            <div class="sh-card-sub">Tự động giảm hiệu ứng trên thiết bị di động hoặc khi bật chế độ Giảm chuyển động của hệ điều hành.</div>
          </div>
        </div>
        <div class="sh-motion-pills" role="group" aria-label="Mức hiệu ứng giao diện">
          ${MOTION_OPTIONS.map(opt => `
            <button type="button" class="sh-motion-btn${opt.key === rawMode ? ' active' : ''}" data-sh-motion="${opt.key}" title="${esc(opt.title)}" aria-pressed="${opt.key === rawMode ? 'true' : 'false'}">${esc(opt.label)}</button>
          `).join('')}
        </div>
      </div>

      <div class="sh-card">
        <div class="sh-card-info">
          <div class="sh-card-title-row">
            <span class="sh-card-title">${inNative ? 'Widget &amp; Cài đặt Android' : 'Widget Android'}</span>
          </div>
          <div class="sh-card-sub">${inNative ? 'Mở bảng cấu hình Widget màn hình chính, thông báo và đồng bộ nền trên ứng dụng Android.' : 'Xem trước giao diện Widget StudyOS trên màn hình chính và hướng dẫn ghép nối app Android.'}</div>
        </div>
        <div class="sh-card-action">
          <button type="button" class="btn-ghost btn-sm" data-sh-action="open-widget">${inNative ? 'Mở cài đặt Android' : 'Mở Widget Studio'}</button>
        </div>
      </div>

      ${inNative ? `
      <div class="sh-card is-toggle-row">
        <div class="sh-card-info">
          <div class="sh-card-title-row">
            <span class="sh-card-title">Xem kiểu máy tính (Android)</span>
          </div>
          <div class="sh-card-sub">Bật giao diện rộng kiểu desktop trên điện thoại/máy tính bảng (hỗ trợ chụm 2 ngón để zoom).</div>
        </div>
        <label class="sh-switch" aria-label="Xem kiểu máy tính trên Android">
          <input type="checkbox" id="sh-toggle-native-desktop" ${nativeDesktop ? 'checked' : ''} />
          <span class="sh-switch-track"></span>
        </label>
      </div>
      ` : ''}
    `;
  }

  function renderBackupPane() {
    return `
      <h3 class="sh-group-title">💾 Dữ liệu &amp; Sao lưu</h3>
      <p class="sh-group-desc">Xuất bản sao dự phòng ra máy hoặc khôi phục toàn bộ lịch học, mục tiêu, chuyên đề, đề thi và nhật ký.</p>

      <div class="sh-card">
        <div class="sh-card-info">
          <div class="sh-card-title">Xuất file sao lưu (.json)</div>
          <div class="sh-card-sub">Tải về bản sao đầy đủ dữ liệu học tập hiện tại trên trình duyệt.</div>
        </div>
        <div class="sh-card-action">
          <button type="button" class="btn-primary btn-sm" data-sh-action="export-json">⬇ Xuất .json</button>
        </div>
      </div>

      <div class="sh-card">
        <div class="sh-card-info">
          <div class="sh-card-title">Nhập file sao lưu (.json)</div>
          <div class="sh-card-sub">Khôi phục dữ liệu từ một file .json đã xuất trước đó (có bước hỏi xác nhận).</div>
        </div>
        <div class="sh-card-action">
          <button type="button" class="btn-ghost btn-sm" data-sh-action="import-json">⬆ Nhập .json</button>
        </div>
      </div>

      <div class="sh-card">
        <div class="sh-card-info">
          <div class="sh-card-title">Nạp dữ liệu mẫu để thử</div>
          <div class="sh-card-sub">Nạp nhanh lịch học và đề thi minh họa để trải nghiệm các tính năng của StudyOS.</div>
        </div>
        <div class="sh-card-action">
          <button type="button" class="btn-ghost btn-sm" data-sh-action="load-demo">✨ Nạp dữ liệu mẫu</button>
        </div>
      </div>

      <div class="sh-note">
        🔒 <strong>Lưu ý bảo mật:</strong> API Key Gemini, Refresh Secret TENS và file PDF/ảnh đề gốc lưu cục bộ trên máy sẽ không bao giờ bị đưa vào file <code>.json</code> hay đẩy lên đám mây.
      </div>
    `;
  }

  function render() {
    const modal = document.getElementById(MODAL_ID);
    if (!modal) return;

    modal.querySelectorAll('[data-sh-tab]').forEach(btn => {
      const isActive = btn.dataset.shTab === activeTab;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });

    const content = document.getElementById('sh-content');
    if (!content) return;
    if (activeTab === 'schedule') content.innerHTML = renderSchedulePane();
    else if (activeTab === 'exam-ai') content.innerHTML = renderExamAiPane();
    else if (activeTab === 'appearance') content.innerHTML = renderAppearancePane();
    else if (activeTab === 'backup') content.innerHTML = renderBackupPane();
  }

  function close() {
    const modal = document.getElementById(MODAL_ID);
    if (!modal || modal.classList.contains('hidden')) return;
    if (root.StudyOSModalStack && typeof root.StudyOSModalStack.hideModalSmooth === 'function') {
      root.StudyOSModalStack.hideModalSmooth(modal);
    } else {
      modal.classList.add('hidden');
    }
  }

  function open(initialTab) {
    const modal = ensureModalExists();
    if (initialTab && TABS.some(t => t.id === initialTab)) {
      activeTab = initialTab;
    }
    document.body.classList.remove('mobile-menu-open');
    render();
    modal.classList.remove('hidden');
  }

  function runAction(action) {
    if (action === 'open-tkb') {
      if (typeof root.openTkbModal === 'function') root.openTkbModal();
      return;
    }
    if (action === 'open-school-matrix') {
      if (typeof root.openSchoolMatrixModal === 'function') root.openSchoolMatrixModal();
      return;
    }
    if (action === 'open-reminders') {
      if (root.StudyOSReminders && typeof root.StudyOSReminders.openReminderSettingsModal === 'function') {
        root.StudyOSReminders.openReminderSettingsModal();
      }
      return;
    }
    if (action === 'open-gemini') {
      if (root.StudyOSAuto && typeof root.StudyOSAuto.openGeminiSettingsModal === 'function') {
        root.StudyOSAuto.openGeminiSettingsModal();
      }
      return;
    }
    if (action === 'open-exam-cats') {
      if (typeof root.openManageExamCatsModal === 'function') root.openManageExamCatsModal();
      return;
    }
    if (action === 'open-error-reasons') {
      if (typeof root.openManageErrorReasonsModal === 'function') root.openManageErrorReasonsModal();
      return;
    }
    if (action === 'open-widget') {
      if (isInNativeAndroidApp()) {
        const b = root.StudyOSNativeBridge;
        if (b && typeof b.openNativeSettings === 'function') {
          b.openNativeSettings();
        } else {
          b?.openNativeTab?.('settings');
        }
        return;
      }
      if (root.StudyOSWidgetStudio && typeof root.StudyOSWidgetStudio.open === 'function') {
        root.StudyOSWidgetStudio.open('preview');
      }
      return;
    }
    if (action === 'export-json') {
      document.getElementById('btn-export-json')?.click();
      return;
    }
    if (action === 'import-json') {
      document.getElementById('btn-import-json')?.click();
      return;
    }
    if (action === 'load-demo') {
      close();
      document.getElementById('btn-load-demo')?.click();
    }
  }

  function bindModalEvents(modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal || e.target.closest(`[data-close-modal="${MODAL_ID}"]`)) {
        close();
        return;
      }

      const tabBtn = e.target.closest('[data-sh-tab]');
      if (tabBtn) {
        activeTab = tabBtn.dataset.shTab;
        render();
        return;
      }

      const actionBtn = e.target.closest('[data-sh-action]');
      if (actionBtn) {
        runAction(actionBtn.dataset.shAction);
        return;
      }

      const motionBtn = e.target.closest('[data-sh-motion]');
      if (motionBtn && root.StudyOSMotion && typeof root.StudyOSMotion.setMode === 'function') {
        const chosen = motionBtn.dataset.shMotion;
        const eff = root.StudyOSMotion.setMode(chosen);
        const effText = EFFECTIVE_LABELS[eff] || eff;
        const opt = MOTION_OPTIONS.find(x => x.key === chosen);
        render();
        safeToast(
          chosen === 'auto'
            ? `Hiệu ứng: Tự động (${effText})`
            : `Đã chuyển mức hiệu ứng: ${opt ? opt.label : chosen}`,
          { type: 'info', durationMs: 1800 }
        );
      }
    });

    modal.addEventListener('change', (e) => {
      if (e.target.id === 'sh-toggle-keep-focus') {
        setKeepFocusDuringExam(e.target.checked);
        render();
      } else if (e.target.id === 'sh-toggle-auto-ai-extract') {
        setAutoAiExtractOnExamSave(e.target.checked);
        render();
      } else if (e.target.id === 'sh-toggle-native-desktop') {
        const b = root.StudyOSNativeBridge;
        if (b && typeof b.setDesktopMode === 'function') {
          b.setDesktopMode(Boolean(e.target.checked));
        }
      }
    });
  }

  function injectSidebarTrigger() {
    const footer = document.querySelector('.sidebar-footer');
    if (!footer || document.getElementById(TRIGGER_ID)) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = TRIGGER_ID;
    btn.className = 'sh-sidebar-trigger';
    btn.innerHTML = '<span class="sh-trigger-icon">⚙</span><span>Cài đặt</span>';
    btn.addEventListener('click', () => open());

    footer.appendChild(btn);
  }

  function init() {
    if (typeof document === 'undefined') return;
    injectSidebarTrigger();
    ensureModalExists();

    if (!root.__settingsHubBound) {
      root.__settingsHubBound = true;
      const refreshIfOpen = () => {
        const modal = document.getElementById(MODAL_ID);
        if (modal && !modal.classList.contains('hidden')) {
          render();
        }
      };
      root.addEventListener('studyos:synced', refreshIfOpen);
      root.addEventListener('studyos:reminders-updated', refreshIfOpen);
      root.addEventListener('studyos:error-reasons-changed', refreshIfOpen);
    }
  }

  root.StudyOSSettingsHub = {
    open,
    close,
    render,
    init
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
