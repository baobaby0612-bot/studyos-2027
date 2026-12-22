/* ============================================================================
   StudyOS 2027 — Motion Platform, Toast 2.0 (with Undo), Sliding Pills & Confetti
   Tách biệt 100% khỏi state / JSON / Firestore — Lưu cục bộ: studyos_motion_mode_v1
   ============================================================================ */
(function (root) {
  'use strict';

  const MOTION_MODE_KEY = 'studyos_motion_mode_v1';
  const VALID_MODES = ['auto', 'full', 'light', 'off'];
  const EFFECTIVE_LABELS = {
    full: 'Đầy đủ',
    light: 'Nhẹ',
    off: 'Tắt'
  };
  const MODE_OPTIONS = [
    { key: 'auto', label: 'Tự động', title: 'Tự động: Đầy đủ trên PC, Nhẹ trên Mobile (≤ 960px)' },
    { key: 'full', label: 'Đầy đủ', title: 'Bật đầy đủ hiệu ứng & hover glow' },
    { key: 'light', label: 'Nhẹ', title: 'Hiệu ứng gọn nhẹ, tối ưu pin & GPU' },
    { key: 'off', label: 'Tắt', title: 'Tắt toàn bộ hiệu ứng chuyển động' }
  ];

  const TOAST_MAX_ITEMS = 3;
  const TOAST_ICONS = {
    info: 'i',
    success: '✓',
    warn: '!',
    error: '✕'
  };
  const CONFETTI_COLORS = ['#9f85f7', '#8ab4f8', '#fdd663', '#81c995', '#f28b82'];

  let resizeTimer = null;
  let lastCelebratedAt = 0;
  let confettiRafId = null;
  let pillObservers = [];
  let knownPillScanTimer = null;

  function safeEscapeHtml(str) {
    if (typeof root.escapeHtml === 'function') return root.escapeHtml(str);
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getMode() {
    try {
      const raw = root.localStorage?.getItem(MOTION_MODE_KEY);
      return VALID_MODES.includes(raw) ? raw : 'auto';
    } catch {
      return 'auto';
    }
  }

  function prefersReducedMotion() {
    try {
      return Boolean(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch {
      return false;
    }
  }

  function resolveEffectiveMode(rawMode) {
    const mode = VALID_MODES.includes(rawMode) ? rawMode : getMode();
    if (mode === 'full' || mode === 'light' || mode === 'off') return mode;
    if (prefersReducedMotion()) return 'off';
    if (typeof root.innerWidth === 'number' && root.innerWidth <= 960) return 'light';
    return 'full';
  }

  function syncSwitcherUI() {
    const rawMode = getMode();
    const effMode = resolveEffectiveMode(rawMode);
    const box = document.getElementById('motion-mode-box');
    if (!box) return;
    box.querySelectorAll('.motion-mode-btn').forEach(btn => {
      const active = btn.dataset.motionChoice === rawMode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    const effEl = box.querySelector('#motion-mode-effective');
    if (effEl) {
      effEl.textContent = EFFECTIVE_LABELS[effMode] || effMode;
    }
  }

  function applyMotionDataset() {
    if (!document.body) return 'full';
    const eff = resolveEffectiveMode(getMode());
    document.body.dataset.motion = eff;
    syncSwitcherUI();
    return eff;
  }

  function setMode(mode) {
    const next = VALID_MODES.includes(mode) ? mode : 'auto';
    try {
      root.localStorage?.setItem(MOTION_MODE_KEY, next);
    } catch {
      // Ignore storage quota / private mode errors
    }
    const eff = applyMotionDataset();
    refreshAllSlidingPills(true);
    return eff;
  }

  function injectMotionSwitcher() {
    const footer = document.querySelector('.sidebar-footer');
    if (!footer || document.getElementById('motion-mode-box')) return;

    const box = document.createElement('div');
    box.id = 'motion-mode-box';
    box.className = 'motion-mode-box';
    box.innerHTML = `
      <div class="motion-mode-head">
        <span class="footer-label" style="margin:0;">Hiệu ứng</span>
        <span class="motion-mode-effective" id="motion-mode-effective">Đầy đủ</span>
      </div>
      <div class="motion-mode-pills" role="group" aria-label="Mức hiệu ứng giao diện">
        ${MODE_OPTIONS.map(opt => `
          <button type="button" class="motion-mode-btn" data-motion-choice="${opt.key}" title="${safeEscapeHtml(opt.title)}" aria-pressed="false">${safeEscapeHtml(opt.label)}</button>
        `).join('')}
      </div>
    `;

    const demoBtn = document.getElementById('btn-load-demo');
    if (demoBtn && demoBtn.parentElement === footer) {
      footer.insertBefore(box, demoBtn.nextSibling);
    } else {
      footer.appendChild(box);
    }

    box.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-motion-choice]');
      if (!btn) return;
      const chosen = btn.dataset.motionChoice;
      const eff = setMode(chosen);
      const effText = EFFECTIVE_LABELS[eff] || eff;
      const label = MODE_OPTIONS.find(x => x.key === chosen)?.label || chosen;
      toast(
        chosen === 'auto'
          ? `Hiệu ứng: Tự động (${effText})`
          : `Đã chuyển mức hiệu ứng: ${label}`,
        { type: 'info', durationMs: 1800 }
      );
    });

    syncSwitcherUI();
  }

  // ===================== TOAST 2.0 =====================
  function ensureToastStack() {
    let stack = document.getElementById('toast-stack');
    if (!stack && document.body) {
      stack = document.createElement('div');
      stack.id = 'toast-stack';
      stack.className = 'toast-stack';
      stack.setAttribute('aria-live', 'polite');
      stack.setAttribute('aria-atomic', 'false');
      document.body.appendChild(stack);
    }
    return stack;
  }

  function dismissToastItem(itemEl) {
    if (!itemEl || itemEl._dismissed) return;
    itemEl._dismissed = true;
    clearTimeout(itemEl._hideTimer);
    const isOff = resolveEffectiveMode() === 'off';
    if (isOff) {
      itemEl.remove();
      return;
    }
    itemEl.classList.add('is-leaving');
    setTimeout(() => itemEl.remove(), 170);
  }

  function toast(msg, opts) {
    const text = String(msg ?? '').trim();
    if (!text) return null;

    const stack = ensureToastStack();
    if (!stack) return null;

    const options = (opts && typeof opts === 'object') ? opts : {};
    const type = ['info', 'success', 'warn', 'error'].includes(options.type) ? options.type : 'info';
    const hasUndo = typeof options.onUndo === 'function';
    const durationMs = Math.max(800, Number(options.durationMs) || (hasUndo ? 5000 : 2800));
    const undoLabel = String(options.undoLabel || 'Hoàn tác').trim() || 'Hoàn tác';

    // Giới hạn tối đa 3 toast cùng lúc (đóng toast cũ nhất nếu vượt ngưỡng)
    const activeItems = Array.from(stack.children).filter(el => !el._dismissed);
    while (activeItems.length >= TOAST_MAX_ITEMS) {
      const oldest = activeItems.shift();
      if (oldest) {
        clearTimeout(oldest._hideTimer);
        oldest._dismissed = true;
        oldest.remove();
      }
    }

    const item = document.createElement('div');
    item.className = `toast-item is-${type}`;
    item.setAttribute('role', type === 'error' ? 'alert' : 'status');

    const iconChar = TOAST_ICONS[type] || 'i';
    item.innerHTML = `
      <span class="toast-icon" aria-hidden="true">${safeEscapeHtml(iconChar)}</span>
      <span class="toast-msg">${safeEscapeHtml(text)}</span>
      ${hasUndo ? `<button type="button" class="toast-undo-btn">↺ ${safeEscapeHtml(undoLabel)}</button>` : ''}
      <button type="button" class="toast-close-btn" title="Đóng thông báo" aria-label="Đóng">✕</button>
      <div class="toast-progress" style="animation-duration:${durationMs}ms;"></div>
    `;

    let remaining = durationMs;
    let startedAt = Date.now();
    let paused = false;
    let undone = false;

    const startTimer = (ms) => {
      clearTimeout(item._hideTimer);
      startedAt = Date.now();
      item._hideTimer = setTimeout(() => dismissToastItem(item), Math.max(0, ms));
    };

    item.addEventListener('mouseenter', () => {
      if (paused || item._dismissed) return;
      paused = true;
      remaining = Math.max(200, remaining - (Date.now() - startedAt));
      clearTimeout(item._hideTimer);
    });

    item.addEventListener('mouseleave', () => {
      if (!paused || item._dismissed) return;
      paused = false;
      startTimer(remaining);
    });

    const undoBtn = item.querySelector('.toast-undo-btn');
    if (undoBtn) {
      undoBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (undone || item._dismissed) return;
        undone = true;
        undoBtn.disabled = true;
        try {
          options.onUndo();
        } catch (err) {
          console.error('[StudyOSMotion] onUndo failed:', err);
        }
        dismissToastItem(item);
      });
    }

    const closeBtn = item.querySelector('.toast-close-btn');
    if (closeBtn) {
      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        dismissToastItem(item);
      });
    }

    stack.appendChild(item);
    startTimer(durationMs);
    return item;
  }

  // ===================== SLIDING PILLS =====================
  function resolveEl(containerOrSelector) {
    if (!containerOrSelector) return null;
    if (typeof containerOrSelector === 'string') {
      return document.querySelector(containerOrSelector);
    }
    return containerOrSelector.nodeType === 1 ? containerOrSelector : null;
  }

  function initSlidingPills(containerOrSelector, btnSelector) {
    const container = resolveEl(containerOrSelector);
    if (!container) return null;
    const selector = btnSelector || 'button';

    if (container._studyosSlidingPillUpdate) {
      container._studyosSlidingPillUpdate(false);
      return container._studyosSlidingPillUpdate;
    }

    container.classList.add('has-sliding-pill');
    if (container.classList.contains('cal-view-switch') || container.classList.contains('pomo-appmode-switch')) {
      container.classList.add('is-solid-pill');
    }

    let thumb = container.querySelector(':scope > .sliding-pill-thumb');
    if (!thumb) {
      thumb = document.createElement('span');
      thumb.className = 'sliding-pill-thumb';
      thumb.setAttribute('aria-hidden', 'true');
      container.insertBefore(thumb, container.firstChild);
    }

    let wasHidden = true;
    let rafPending = false;

    const update = (instant = false) => {
      if (!container.isConnected) return;
      const buttons = Array.from(container.querySelectorAll(selector));
      const activeBtn = buttons.find(b => b.classList.contains('active'));

      if (!activeBtn || container.offsetWidth === 0 || activeBtn.offsetWidth === 0) {
        container.classList.remove('is-pill-ready');
        thumb.style.opacity = '0';
        wasHidden = true;
        return;
      }

      const x = activeBtn.offsetLeft;
      const y = activeBtn.offsetTop;
      const w = activeBtn.offsetWidth;
      const h = activeBtn.offsetHeight;
      const snap = Boolean(instant || wasHidden || resolveEffectiveMode() === 'off');

      if (snap) thumb.classList.add('no-anim');

      thumb.style.width = `${w}px`;
      thumb.style.height = `${h}px`;
      thumb.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      try {
        thumb.style.borderRadius = root.getComputedStyle(activeBtn).borderRadius || '8px';
      } catch {
        thumb.style.borderRadius = '8px';
      }
      thumb.classList.toggle('is-exam-active', activeBtn.classList.contains('exam-active'));
      thumb.style.opacity = '1';
      container.classList.add('is-pill-ready');

      if (snap) {
        void thumb.offsetWidth;
        thumb.classList.remove('no-anim');
      }
      wasHidden = false;
    };

    const scheduleUpdate = (instant = false) => {
      if (rafPending) return;
      rafPending = true;
      requestAnimationFrame(() => {
        rafPending = false;
        update(instant);
      });
    };

    container._studyosSlidingPillUpdate = scheduleUpdate;

    if (typeof MutationObserver === 'function') {
      const mo = new MutationObserver(() => scheduleUpdate(false));
      mo.observe(container, {
        attributes: true,
        attributeFilter: ['class'],
        childList: true,
        subtree: true
      });
      pillObservers.push({ container, update: scheduleUpdate, mo });
    }

    if (typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(() => scheduleUpdate(true));
      ro.observe(container);
    }

    update(true);
    return scheduleUpdate;
  }

  function refreshAllSlidingPills(instant = false) {
    pillObservers.forEach(entry => {
      if (entry.container && entry.container.isConnected) {
        entry.update(instant);
      }
    });
  }

  function registerKnownSlidingPills() {
    initSlidingPills('#cal-view-switch', '[data-cal-view-btn]');
    initSlidingPills('#mastery-subview-switch', '.ms-subview-btn');
    initSlidingPills('#mh-group-mode-switch', '.mastery-view-btn');
    initSlidingPills('.pomo-appmode-switch', '.pomo-appmode-btn');
    initSlidingPills('#journal-subview-switch', '.journal-subview-btn');
    initSlidingPills('.pomo-music-tabs', '.pomo-music-tab-btn');
  }

  function scheduleKnownPillScan() {
    clearTimeout(knownPillScanTimer);
    knownPillScanTimer = setTimeout(() => {
      registerKnownSlidingPills();
    }, 30);
  }

  // ===================== SMOOTH EXIT ANIMATIONS & MICRO-STAGGER =====================
  function cancelAnimateClose(el, className = 'is-closing') {
    if (!el) return;
    if (el._studyosCloseTimer) {
      clearTimeout(el._studyosCloseTimer);
      el._studyosCloseTimer = null;
    }
    el._studyosClosing = false;
    el.classList?.remove(className);
  }

  function animateClose(el, opts) {
    const options = (opts && typeof opts === 'object') ? opts : {};
    const durationMs = Math.max(80, Number(options.durationMs) || 160);
    const className = String(options.className || 'is-closing');
    const onDone = typeof options.onDone === 'function' ? options.onDone : null;

    if (!el || !el.isConnected) {
      if (onDone) onDone();
      return;
    }

    if (resolveEffectiveMode() === 'off' || prefersReducedMotion()) {
      cancelAnimateClose(el, className);
      if (onDone) onDone();
      return;
    }

    if (el._studyosClosing) return;
    el._studyosClosing = true;
    el.classList.add(className);

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      el._studyosClosing = false;
      el._studyosCloseTimer = null;
      el.classList.remove(className);
      if (onDone) onDone();
    };

    el._studyosCloseTimer = setTimeout(finish, durationMs);
  }

  function animateRemove(el, opts) {
    const options = (opts && typeof opts === 'object') ? opts : {};
    if (!el) {
      if (typeof options.onDone === 'function') options.onDone();
      return;
    }
    animateClose(el, {
      durationMs: options.durationMs ?? 160,
      className: options.className || 'is-closing',
      onDone: () => {
        if (el.isConnected) el.remove();
        if (typeof options.onDone === 'function') options.onDone();
      }
    });
  }

  function markJustOpened(container, itemSelector) {
    const rootEl = resolveEl(container);
    if (!rootEl || resolveEffectiveMode() === 'off' || prefersReducedMotion()) return;
    const items = itemSelector
      ? Array.from(rootEl.querySelectorAll(itemSelector))
      : Array.from(rootEl.children);
    const capped = items.slice(0, 8);
    capped.forEach((item, idx) => {
      if (!item || item.nodeType !== 1) return;
      item.style.setProperty('--stagger-i', String(idx));
      item.classList.remove('is-stagger-in');
      void item.offsetWidth;
      item.classList.add('is-stagger-in');
      clearTimeout(item._staggerTimer);
      item._staggerTimer = setTimeout(() => {
        item.classList.remove('is-stagger-in');
        item.style.removeProperty('--stagger-i');
      }, 360 + idx * 25);
    });
  }

  // ===================== COUNT-UP KPI =====================
  function animateCountUp(el, targetVal, opts) {
    if (!el) return;
    const options = (opts && typeof opts === 'object') ? opts : {};
    const target = Number(targetVal);
    if (!Number.isFinite(target)) return;

    const decimals = Math.max(0, Number(options.decimals) || 0);
    const prefix = String(options.prefix || '');
    const suffix = String(options.suffix || '');
    const durationMs = Math.max(120, Number(options.durationMs) || 360);
    const formatNum = (val) => `${prefix}${decimals > 0 ? val.toFixed(decimals) : Math.round(val)}${suffix}`;

    const isVisible = Boolean(el.isConnected && el.offsetParent !== null);
    if (!isVisible) {
      el.textContent = formatNum(target);
      delete el.dataset.countupVal;
      return;
    }

    const eff = resolveEffectiveMode();
    if (eff === 'off' || prefersReducedMotion()) {
      el.textContent = formatNum(target);
      el.dataset.countupVal = String(target);
      return;
    }

    const prevSaved = el.dataset.countupVal !== undefined ? Number(el.dataset.countupVal) : NaN;
    if (Number.isFinite(prevSaved) && Math.abs(prevSaved - target) < 1e-6 && options.from === undefined) {
      el.textContent = formatNum(target);
      return;
    }

    const startVal = Number.isFinite(Number(options.from))
      ? Number(options.from)
      : (Number.isFinite(prevSaved) ? prevSaved : 0);

    if (Math.abs(startVal - target) < 1e-6) {
      el.textContent = formatNum(target);
      el.dataset.countupVal = String(target);
      return;
    }

    if (el._countupRaf) {
      cancelAnimationFrame(el._countupRaf);
    }

    el.dataset.countupVal = String(target);
    const startTs = performance.now();

    const step = (now) => {
      const progress = Math.min(1, (now - startTs) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3); // easeOutCubic
      const cur = startVal + (target - startVal) * eased;
      el.textContent = formatNum(cur);
      if (progress < 1) {
        el._countupRaf = requestAnimationFrame(step);
      } else {
        el.textContent = formatNum(target);
        el._countupRaf = null;
      }
    };
    el._countupRaf = requestAnimationFrame(step);
  }

  // ===================== CONFETTI PASTEL =====================
  function celebrate(opts) {
    const options = (opts && typeof opts === 'object') ? opts : {};
    const now = Date.now();
    if (now - lastCelebratedAt < 350) return false;
    lastCelebratedAt = now;

    const eff = resolveEffectiveMode();
    const originEl = options.originEl && options.originEl.getBoundingClientRect ? options.originEl : null;

    if (eff === 'off' || prefersReducedMotion()) {
      if (originEl && originEl.classList) {
        originEl.classList.remove('is-just-picked');
        void originEl.offsetWidth;
        originEl.classList.add('is-just-picked');
      }
      return false;
    }

    if (!document.body || typeof HTMLCanvasElement === 'undefined') return false;

    const existing = document.querySelector('.pomo-confetti-canvas');
    if (existing) existing.remove();
    if (confettiRafId) {
      cancelAnimationFrame(confettiRafId);
      confettiRafId = null;
    }

    const canvas = document.createElement('canvas');
    canvas.className = 'pomo-confetti-canvas';
    const dpr = Math.min(2, root.devicePixelRatio || 1);
    const vw = root.innerWidth || 1280;
    const vh = root.innerHeight || 800;
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    document.body.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      canvas.remove();
      return false;
    }
    ctx.scale(dpr, dpr);

    let ox = vw * 0.5;
    let oy = vh * 0.36;
    if (originEl) {
      const rect = originEl.getBoundingClientRect();
      if (rect.width > 0 || rect.height > 0) {
        ox = rect.left + rect.width * 0.5;
        oy = rect.top + rect.height * 0.5;
      }
    }

    const baseCount = eff === 'light' ? 24 : 55;
    const intensity = Math.max(0.5, Math.min(1.5, Number(options.intensity) || 1));
    const count = Math.round(baseCount * intensity);

    const particles = Array.from({ length: count }, (_, idx) => {
      const angle = (-Math.PI / 2) + (Math.random() - 0.5) * Math.PI * 1.15;
      const speed = (eff === 'light' ? 4.2 : 5.4) + Math.random() * 5.2;
      return {
        x: ox + (Math.random() - 0.5) * 24,
        y: oy + (Math.random() - 0.5) * 14,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.2,
        w: 5 + Math.random() * 5,
        h: 3 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.24,
        color: CONFETTI_COLORS[idx % CONFETTI_COLORS.length],
        alpha: 1,
        gravity: 0.22 + Math.random() * 0.08
      };
    });

    const maxDurationMs = eff === 'light' ? 1250 : 1650;
    const startTs = performance.now();

    const frame = (ts) => {
      const elapsed = ts - startTs;
      ctx.clearRect(0, 0, vw, vh);
      let alive = 0;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.vy += p.gravity;
        p.vx *= 0.99;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vRot;
        if (elapsed > maxDurationMs * 0.55) {
          p.alpha = Math.max(0, 1 - (elapsed - maxDurationMs * 0.55) / (maxDurationMs * 0.45));
        }
        if (p.alpha <= 0.02 || p.y > vh + 30) continue;
        alive++;
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h);
        ctx.restore();
      }

      if (alive > 0 && elapsed < maxDurationMs + 150) {
        confettiRafId = requestAnimationFrame(frame);
      } else {
        canvas.remove();
        confettiRafId = null;
      }
    };

    confettiRafId = requestAnimationFrame(frame);
    return true;
  }

  // ===================== BOOTSTRAP =====================
  function init() {
    applyMotionDataset();
    injectMotionSwitcher();
    ensureToastStack();
    registerKnownSlidingPills();

    root.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        applyMotionDataset();
        refreshAllSlidingPills(true);
      }, 150);
    });

    if (root.matchMedia) {
      const mq = root.matchMedia('(prefers-reduced-motion: reduce)');
      const onMqChange = () => {
        applyMotionDataset();
        refreshAllSlidingPills(true);
      };
      if (typeof mq.addEventListener === 'function') mq.addEventListener('change', onMqChange);
      else if (typeof mq.addListener === 'function') mq.addListener(onMqChange);
    }

    // Theo dõi DOM động (mastery.js, pomodoro.js inject switchers)
    if (typeof MutationObserver === 'function' && document.body) {
      const rootMo = new MutationObserver((mutations) => {
        for (let i = 0; i < mutations.length; i++) {
          if (mutations[i].addedNodes && mutations[i].addedNodes.length) {
            scheduleKnownPillScan();
            break;
          }
        }
      });
      rootMo.observe(document.body, { childList: true, subtree: true });
    }
  }

  root.StudyOSMotion = {
    MOTION_MODE_KEY,
    getMode,
    setMode,
    resolveEffectiveMode,
    applyMotionDataset,
    toast,
    initSlidingPills,
    refreshAllSlidingPills,
    animateClose,
    cancelAnimateClose,
    animateRemove,
    markJustOpened,
    animateCountUp,
    celebrate
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
