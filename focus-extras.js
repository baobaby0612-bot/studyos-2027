/* ============================================================================
   StudyOS 2027 — Focus Studio Sensory Extras (Phase 5)
   - Bộ trộn Âm thanh môi trường Offline (Web Audio API 5 kênh, lazy init)
   - Cửa sổ nổi Picture-in-Picture Hybrid (Document PiP + #studyos-mini-timer-bar)
   - Phím tắt an toàn (Space/R/Z/F/M/?) & Fullscreen
   - 3 Kiểu đồng hồ (Ring / Flip / Minimal), Breathing Glow, Urgent <5p
   - 4 Nền động siêu nhẹ (Default / Aurora / Stars / Rain) tự dừng rAF khi rời Focus
   ============================================================================ */
(function (root) {
  'use strict';

  const AMBIENT_CHANNELS = [
    { key: 'rain',  icon: '🌧', name: 'Mưa nhẹ',       desc: 'Tiếng mưa ấm dịu tai' },
    { key: 'brown', icon: '🌊', name: 'Brown Noise',   desc: 'Sóng trầm sâu, che tạp âm' },
    { key: 'white', icon: '📻', name: 'White Noise',   desc: 'Nền trắng mềm thư giãn' },
    { key: 'wind',  icon: '🍃', name: 'Gió đêm',       desc: 'Làn gió nhẹ lên xuống' },
    { key: 'tick',  icon: '⏱', name: 'Tích tắc thi',  desc: 'Nhịp đồng hồ phòng thi' }
  ];

  const DEFAULT_CHANNELS = { rain: 0, brown: 0, white: 0, wind: 0, tick: 0 };

  function esc(str) {
    if (typeof root.escapeHtml === 'function') return root.escapeHtml(str);
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeSave() {
    try {
      if (typeof root.saveState === 'function') root.saveState();
    } catch { /* ignore */ }
  }

  function safeToast(msg, opts) {
    try {
      if (typeof root.showToast === 'function') root.showToast(msg, opts);
    } catch { /* ignore */ }
  }

  function getPomoSettings() {
    const st = (typeof state !== 'undefined' && state) ? state : (root.state || (root.state = {}));
    if (!st.pomodoro || typeof st.pomodoro !== 'object') st.pomodoro = {};
    if (!st.pomodoro.settings || typeof st.pomodoro.settings !== 'object') st.pomodoro.settings = {};
    const s = st.pomodoro.settings;
    if (!['ring', 'flip', 'minimal'].includes(s.clockStyle)) s.clockStyle = 'ring';
    if (!['default', 'aurora', 'stars', 'rain'].includes(s.ambientTheme)) s.ambientTheme = 'default';
    const rawInt = Number(s.ambientIntensity);
    s.ambientIntensity = Number.isFinite(rawInt) ? Math.max(40, Math.min(140, Math.round(rawInt))) : 100;
    if (!s.ambientSound || typeof s.ambientSound !== 'object') {
      s.ambientSound = { autoStopOnEnd: true, channels: { ...DEFAULT_CHANNELS } };
    }
    if (s.ambientSound.autoStopOnEnd === undefined) s.ambientSound.autoStopOnEnd = true;
    const ch = (s.ambientSound.channels && typeof s.ambientSound.channels === 'object')
      ? s.ambientSound.channels
      : {};
    s.ambientSound.channels = {
      rain:  clampVol(ch.rain),
      brown: clampVol(ch.brown),
      white: clampVol(ch.white),
      wind:  clampVol(ch.wind),
      tick:  clampVol(ch.tick)
    };
    return s;
  }

  function clampVol(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return 0;
    return Math.max(0, Math.min(100, Math.round(n)));
  }

  function getBridge() {
    return root.StudyOSFocusBridge || null;
  }

  function isPomodoroActive() {
    if (typeof document === 'undefined') return false;
    return Boolean(document.getElementById('view-pomodoro')?.classList.contains('active'));
  }

  function getMotionEffectiveMode() {
    if (root.StudyOSMotion && typeof root.StudyOSMotion.resolveEffectiveMode === 'function') {
      return root.StudyOSMotion.resolveEffectiveMode();
    }
    return (typeof document !== 'undefined' && document.body?.dataset?.motion) || 'full';
  }

  // ================= 1. OFFLINE AMBIENT MIXER (WEB AUDIO API) =================
  const AmbientMixer = (() => {
    let audioCtx = null;
    let masterGain = null;
    let ambientArmed = false; // Tuyệt đối không tự phát khi mới tải trang
    let ambientMuted = false;
    let fadeTimer = null;
    let tickInterval = null;
    let tickBuffer = null;
    const nodes = {}; // { rain, brown, white, wind, tick }
    const buffers = {}; // cached 3s AudioBuffers
    let mountedContainer = null;

    function getChannelsState() {
      return getPomoSettings().ambientSound.channels;
    }

    function hasAnySavedVolume() {
      const ch = getChannelsState();
      return AMBIENT_CHANNELS.some(c => clampVol(ch[c.key]) > 0);
    }

    function isAnyAmbientPlaying() {
      if (!ambientArmed || ambientMuted) return false;
      const ch = getChannelsState();
      return AMBIENT_CHANNELS.some(c => clampVol(ch[c.key]) > 0);
    }

    function volToGain(vol, scale = 0.42) {
      const v = clampVol(vol) / 100;
      if (v <= 0) return 0;
      return Math.pow(v, 1.75) * scale;
    }

    function createNoiseBuffer(ctx, kind) {
      if (buffers[kind] && buffers[kind].sampleRate === ctx.sampleRate) return buffers[kind];
      const length = ctx.sampleRate * 3;
      const buf = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buf.getChannelData(0);

      if (kind === 'pink') {
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
          b6 = white * 0.115926;
          data[i] = Math.max(-1, Math.min(1, pink));
        }
      } else if (kind === 'brown') {
        let lastOut = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          lastOut = (lastOut + 0.02 * white) / 1.02;
          data[i] = Math.max(-1, Math.min(1, lastOut * 2.5));
        }
      } else {
        for (let i = 0; i < length; i++) {
          data[i] = (Math.random() * 2 - 1) * 0.28;
        }
      }

      buffers[kind] = buf;
      return buf;
    }

    function ensureTickBuffer(ctx) {
      if (tickBuffer && tickBuffer.sampleRate === ctx.sampleRate) return tickBuffer;
      const len = Math.max(64, Math.floor(ctx.sampleRate * 0.005)); // 5ms xung ngắn
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const env = Math.exp(-i / (len * 0.35));
        data[i] = (Math.random() * 2 - 1) * env;
      }
      tickBuffer = buf;
      return buf;
    }

    function ensureAudioContext() {
      if (audioCtx) {
        if (audioCtx.state === 'suspended') {
          audioCtx.resume().catch(() => {});
        }
        return audioCtx;
      }
      const AudioCtx = root.AudioContext || root.webkitAudioContext;
      if (!AudioCtx) return null;
      audioCtx = new AudioCtx();
      masterGain = audioCtx.createGain();
      masterGain.gain.setValueAtTime(ambientMuted ? 0 : 1, audioCtx.currentTime);
      masterGain.connect(audioCtx.destination);
      return audioCtx;
    }

    function ensureChannelGraph(key) {
      const ctx = ensureAudioContext();
      if (!ctx) return null;
      if (nodes[key]) return nodes[key];

      const chGain = ctx.createGain();
      chGain.gain.setValueAtTime(0, ctx.currentTime);
      chGain.connect(masterGain);

      if (key === 'rain') {
        const src = ctx.createBufferSource();
        src.buffer = createNoiseBuffer(ctx, 'pink');
        src.loop = true;

        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1100;
        bp.Q.value = 0.45;

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 400;

        const bpGain = ctx.createGain();
        bpGain.gain.value = 0.65;
        const lpGain = ctx.createGain();
        lpGain.gain.value = 0.85;

        src.connect(bp);
        bp.connect(bpGain);
        bpGain.connect(chGain);

        src.connect(lp);
        lp.connect(lpGain);
        lpGain.connect(chGain);

        src.start();
        nodes[key] = { gain: chGain, src, scale: 0.55 };
      } else if (key === 'brown') {
        const src = ctx.createBufferSource();
        src.buffer = createNoiseBuffer(ctx, 'brown');
        src.loop = true;

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 280;

        src.connect(lp);
        lp.connect(chGain);
        src.start();
        nodes[key] = { gain: chGain, src, scale: 0.62 };
      } else if (key === 'white') {
        const src = ctx.createBufferSource();
        src.buffer = createNoiseBuffer(ctx, 'white');
        src.loop = true;

        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1200;
        bp.Q.value = 0.55;

        src.connect(bp);
        bp.connect(chGain);
        src.start();
        nodes[key] = { gain: chGain, src, scale: 0.40 };
      } else if (key === 'wind') {
        const src = ctx.createBufferSource();
        src.buffer = createNoiseBuffer(ctx, 'pink');
        src.loop = true;

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 340;
        lp.Q.value = 1.2;

        const lfo = ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.value = 0.08;

        const lfoDepth = ctx.createGain();
        lfoDepth.gain.value = 200;
        lfo.connect(lfoDepth);
        lfoDepth.connect(lp.frequency);

        src.connect(lp);
        lp.connect(chGain);
        src.start();
        lfo.start();
        nodes[key] = { gain: chGain, src, lfo, scale: 0.58 };
      } else if (key === 'tick') {
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1800;
        bp.Q.value = 1.6;
        bp.connect(chGain);
        nodes[key] = { gain: chGain, bp, scale: 0.45 };
      }

      return nodes[key];
    }

    function syncTickTimer() {
      const ch = getChannelsState();
      const vol = clampVol(ch.tick);
      const shouldRun = ambientArmed && !ambientMuted && vol > 0;
      if (!shouldRun) {
        if (tickInterval) {
          clearInterval(tickInterval);
          tickInterval = null;
        }
        return;
      }
      if (tickInterval) return;
      const fireTick = () => {
        if (!ambientArmed || ambientMuted) return;
        const curVol = clampVol(getChannelsState().tick);
        if (curVol <= 0) return;
        const ctx = ensureAudioContext();
        const n = ensureChannelGraph('tick');
        if (!ctx || !n || !n.bp) return;
        try {
          const burst = ctx.createBufferSource();
          burst.buffer = ensureTickBuffer(ctx);
          burst.connect(n.bp);
          burst.start();
        } catch { /* ignore */ }
      };
      fireTick();
      tickInterval = setInterval(fireTick, 1000);
    }

    function applyAllGains(rampSec = 0.05) {
      if (!audioCtx || !masterGain) return;
      const now = audioCtx.currentTime;
      const ch = getChannelsState();
      const masterVal = (ambientArmed && !ambientMuted) ? 1 : 0;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setTargetAtTime(masterVal, now, Math.max(0.015, rampSec / 3));

      AMBIENT_CHANNELS.forEach(meta => {
        const vol = clampVol(ch[meta.key]);
        if (ambientArmed && vol > 0) {
          const n = ensureChannelGraph(meta.key);
          if (n && n.gain) {
            n.gain.gain.cancelScheduledValues(now);
            n.gain.gain.setTargetAtTime(volToGain(vol, n.scale), now, 0.04);
          }
        } else if (nodes[meta.key]?.gain) {
          nodes[meta.key].gain.gain.cancelScheduledValues(now);
          nodes[meta.key].gain.gain.setTargetAtTime(0, now, 0.04);
        }
      });
      syncTickTimer();
    }

    function syncMusicIndicator() {
      const btn = typeof document !== 'undefined' ? document.getElementById('btn-pomo-music') : null;
      if (!btn) return;
      const ytPlaying = Boolean(root.StudyMusic?.isPlaying?.() && !root.StudyMusic?.isMuted?.());
      const ambPlaying = isAnyAmbientPlaying();
      const anyPlaying = ytPlaying || ambPlaying;
      btn.classList.toggle('has-active-audio', anyPlaying);
      let dot = btn.querySelector('.pomo-music-dot');
      if (!dot) {
        dot = document.createElement('span');
        dot.className = 'pomo-music-dot';
        dot.setAttribute('aria-hidden', 'true');
        btn.appendChild(dot);
      }
      dot.classList.toggle('is-on', anyPlaying);
      dot.classList.toggle('is-ambient', ambPlaying && !ytPlaying);
    }

    function setChannelVolume(key, val, opts = {}) {
      if (!AMBIENT_CHANNELS.some(c => c.key === key)) return;
      clearTimeout(fadeTimer);
      const vol = clampVol(val);
      const settings = getPomoSettings();
      settings.ambientSound.channels[key] = vol;

      if (vol > 0) {
        ambientArmed = true;
        ambientMuted = false;
        ensureAudioContext();
        ensureChannelGraph(key);
      } else if (!AMBIENT_CHANNELS.some(c => clampVol(settings.ambientSound.channels[c.key]) > 0)) {
        ambientArmed = false;
      }

      if (audioCtx) {
        applyAllGains(0.06);
      }
      if (!opts.skipSave) safeSave();
      syncMusicIndicator();
      updateAmbientControlsDom();
    }

    function resumeSavedMix() {
      if (!hasAnySavedVolume()) return false;
      clearTimeout(fadeTimer);
      ambientArmed = true;
      ambientMuted = false;
      ensureAudioContext();
      applyAllGains(0.08);
      syncMusicIndicator();
      updateAmbientControlsDom();
      return true;
    }

    function stopAll(fadeMs = 600) {
      clearTimeout(fadeTimer);
      if (tickInterval) {
        clearInterval(tickInterval);
        tickInterval = null;
      }
      ambientArmed = false;
      if (audioCtx && masterGain) {
        const now = audioCtx.currentTime;
        const durSec = Math.max(0.05, (Number(fadeMs) || 600) / 1000);
        try {
          masterGain.gain.cancelScheduledValues(now);
          masterGain.gain.setValueAtTime(masterGain.gain.value, now);
          masterGain.gain.linearRampToValueAtTime(0, now + durSec);
        } catch { /* ignore */ }
        fadeTimer = setTimeout(() => {
          if (!ambientArmed && audioCtx) {
            AMBIENT_CHANNELS.forEach(c => {
              if (nodes[c.key]?.gain) {
                try { nodes[c.key].gain.gain.setValueAtTime(0, audioCtx.currentTime); } catch {}
              }
            });
          }
        }, Math.max(80, Number(fadeMs) || 600) + 40);
      }
      syncMusicIndicator();
      updateAmbientControlsDom();
    }

    function clearAllVolumes() {
      const settings = getPomoSettings();
      AMBIENT_CHANNELS.forEach(c => { settings.ambientSound.channels[c.key] = 0; });
      safeSave();
      stopAll(300);
    }

    function toggleMuteAll() {
      if (!ambientArmed && !hasAnySavedVolume()) return false;
      if (!ambientArmed && hasAnySavedVolume()) {
        ambientMuted = false;
        resumeSavedMix();
        return false;
      }
      ambientMuted = !ambientMuted;
      if (audioCtx) applyAllGains(0.08);
      syncMusicIndicator();
      updateAmbientControlsDom();
      return ambientMuted;
    }

    function updateAmbientControlsDom() {
      if (!mountedContainer || !mountedContainer.isConnected) return;
      const s = getPomoSettings().ambientSound;
      AMBIENT_CHANNELS.forEach(c => {
        const v = clampVol(s.channels[c.key]);
        const row = mountedContainer.querySelector(`[data-amb-row="${c.key}"]`);
        if (row) {
          row.classList.toggle('is-active', ambientArmed && !ambientMuted && v > 0);
          row.classList.toggle('is-saved-paused', !ambientArmed && v > 0);
        }
        const rng = mountedContainer.querySelector(`[data-amb-slider="${c.key}"]`);
        if (rng && Number(rng.value) !== v) rng.value = String(v);
        const valEl = mountedContainer.querySelector(`[data-amb-val="${c.key}"]`);
        if (valEl) valEl.textContent = `${v}%`;
      });

      const autoCb = mountedContainer.querySelector('#amb-autostop-cb');
      if (autoCb) autoCb.checked = Boolean(s.autoStopOnEnd);

      const resumeBar = mountedContainer.querySelector('#amb-resume-bar');
      if (resumeBar) {
        resumeBar.classList.toggle('hidden', ambientArmed || !hasAnySavedVolume());
      }

      const stopBtn = mountedContainer.querySelector('#amb-btn-stop-all');
      if (stopBtn) {
        stopBtn.disabled = !ambientArmed && !hasAnySavedVolume();
      }
    }

    function renderAmbientTabHtml(containerEl) {
      if (!containerEl) return;
      mountedContainer = containerEl;
      const s = getPomoSettings().ambientSound;
      const pausedSaved = !ambientArmed && hasAnySavedVolume();

      containerEl.innerHTML = `
        <div class="pomo-ambient-wrap">
          <div class="pomo-ambient-resume-bar ${pausedSaved ? '' : 'hidden'}" id="amb-resume-bar">
            <span>Mix trước đang tạm dừng</span>
            <div class="pomo-ambient-resume-btns">
              <button type="button" class="btn-primary btn-sm" id="amb-btn-resume">▶ Phát lại</button>
              <button type="button" class="btn-ghost btn-sm" id="amb-btn-zero">Đặt 0%</button>
            </div>
          </div>

          <div class="pomo-ambient-controls">
            ${AMBIENT_CHANNELS.map(c => {
              const v = clampVol(s.channels[c.key]);
              const isAct = ambientArmed && !ambientMuted && v > 0;
              return `
                <div class="pomo-ambient-row ${isAct ? 'is-active' : ''} ${(!ambientArmed && v > 0) ? 'is-saved-paused' : ''}" data-amb-row="${esc(c.key)}">
                  <button type="button" class="pomo-ambient-ico-btn" data-amb-toggle="${esc(c.key)}" title="Bật/tắt nhanh ${esc(c.name)}">
                    <span>${c.icon}</span>
                  </button>
                  <div class="pomo-ambient-meta">
                    <div class="pomo-ambient-name-row">
                      <span class="pomo-ambient-name">${esc(c.name)}</span>
                      <span class="pomo-ambient-val" data-amb-val="${esc(c.key)}">${v}%</span>
                    </div>
                    <input type="range" class="pomo-ambient-slider" data-amb-slider="${esc(c.key)}" min="0" max="100" step="1" value="${v}" aria-label="${esc(c.name)}" />
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          <div class="pomo-ambient-footer">
            <label class="pomo-ambient-autostop">
              <input type="checkbox" id="amb-autostop-cb" ${s.autoStopOnEnd ? 'checked' : ''} />
              <span>Tự tắt khi hết phiên</span>
            </label>
            <button type="button" class="btn-ghost btn-sm" id="amb-btn-stop-all" ${(!ambientArmed && !hasAnySavedVolume()) ? 'disabled' : ''}>⏹ Tắt hết</button>
          </div>
        </div>
      `;

      containerEl.querySelectorAll('[data-amb-slider]').forEach(inp => {
        inp.addEventListener('input', (e) => {
          setChannelVolume(inp.dataset.ambSlider, e.target.value, { skipSave: true });
        });
        inp.addEventListener('change', (e) => {
          setChannelVolume(inp.dataset.ambSlider, e.target.value, { skipSave: false });
        });
      });

      containerEl.querySelectorAll('[data-amb-toggle]').forEach(btn => {
        btn.addEventListener('click', () => {
          const key = btn.dataset.ambToggle;
          const cur = clampVol(getChannelsState()[key]);
          if (!ambientArmed && cur > 0) {
            resumeSavedMix();
          } else {
            setChannelVolume(key, cur > 0 ? 0 : 35);
          }
        });
      });

      containerEl.querySelector('#amb-btn-resume')?.addEventListener('click', () => {
        resumeSavedMix();
      });
      containerEl.querySelector('#amb-btn-zero')?.addEventListener('click', () => {
        clearAllVolumes();
      });
      containerEl.querySelector('#amb-btn-stop-all')?.addEventListener('click', () => {
        stopAll(450);
      });
      containerEl.querySelector('#amb-autostop-cb')?.addEventListener('change', (e) => {
        getPomoSettings().ambientSound.autoStopOnEnd = Boolean(e.target.checked);
        safeSave();
      });
    }

    return {
      CHANNELS: AMBIENT_CHANNELS,
      setChannelVolume,
      toggleMuteAll,
      stopAll,
      clearAllVolumes,
      resumeSavedMix,
      isPlaying: isAnyAmbientPlaying,
      isMuted: () => ambientMuted,
      syncMusicIndicator,
      renderAmbientTabHtml
    };
  })();

  // ================= 2. PICTURE-IN-PICTURE HYBRID (DOC PIP + MINI-TIMER BAR) =================
  const PiPController = (() => {
    let pipWindow = null;
    let miniBarEl = null;
    let manualMiniPinned = false;
    let miniDismissed = false;
    let lastPos = null; // { left, top } on PC drag

    function supportsDocumentPiP() {
      return typeof window !== 'undefined'
        && 'documentPictureInPicture' in window
        && typeof window.documentPictureInPicture?.requestWindow === 'function';
    }

    function isDocPiPOpen() {
      return Boolean(pipWindow && !pipWindow.closed);
    }

    function syncPipButtonState() {
      const btn = typeof document !== 'undefined' ? document.getElementById('btn-pomo-pip') : null;
      if (!btn) return;
      const active = isDocPiPOpen() || manualMiniPinned;
      btn.classList.toggle('active', active);
    }

    function updateDocPiPContent(snap) {
      if (!isDocPiPOpen() || !snap) return;
      const doc = pipWindow.document;
      const rootEl = doc.getElementById('pip-root');
      const clockEl = doc.getElementById('pip-clock');
      const labelEl = doc.getElementById('pip-label');
      const barEl = doc.getElementById('pip-bar-fill');
      const toggleBtn = doc.getElementById('pip-btn-toggle');
      const plus5Btn = doc.getElementById('pip-btn-plus5');

      if (rootEl) {
        rootEl.dataset.mode = snap.mode || 'focus';
        rootEl.dataset.examPhase = snap.examPhase || 'idle';
        rootEl.classList.toggle('is-urgent', Boolean(snap.examUrgent));
        rootEl.classList.toggle('is-running', Boolean(snap.running));
      }
      if (clockEl) clockEl.textContent = snap.clockText || '00:00';
      if (labelEl) labelEl.textContent = snap.label || 'Focus session';
      if (toggleBtn) {
        toggleBtn.textContent = snap.running ? '⏸ Tạm dừng' : '▶ Tiếp tục';
      }
      if (plus5Btn) {
        const allowPlus5 = (snap.appMode === 'exam' && snap.examPhase === 'active') || (snap.appMode !== 'exam' && snap.mode === 'focus');
        plus5Btn.style.display = allowPlus5 ? '' : 'none';
      }
      if (barEl) {
        let pct = 0;
        if (snap.mode === 'flow') {
          pct = Math.round((((snap.flowElapsedSec || 0) % 900) / 900) * 100);
        } else if (snap.totalSec > 0) {
          pct = Math.max(0, Math.min(100, Math.round((snap.remainingSec / snap.totalSec) * 100)));
        }
        barEl.style.width = `${pct}%`;
      }
    }

    async function openDocumentPiP() {
      if (!supportsDocumentPiP()) return false;
      if (isDocPiPOpen()) {
        try { pipWindow.close(); } catch {}
        pipWindow = null;
        syncPipButtonState();
        updateMiniBar();
        return true;
      }

      const bridge = getBridge();
      const snap = bridge ? bridge.getSnapshot() : {
        appMode: 'normal', mode: 'focus', running: false,
        remainingSec: 3600, totalSec: 3600, clockText: '60:00', label: 'Focus session', examUrgent: false
      };

      try {
        pipWindow = await window.documentPictureInPicture.requestWindow({
          width: 320,
          height: 176
        });
      } catch {
        pipWindow = null;
        return false;
      }

      const doc = pipWindow.document;
      doc.title = 'StudyOS Focus PiP';
      doc.body.style.margin = '0';
      doc.body.style.background = '#111216';
      doc.body.style.color = '#f3f4f8';
      doc.body.style.fontFamily = "'Inter', 'Be Vietnam Pro', system-ui, sans-serif";
      doc.body.innerHTML = `
        <style>
          * { box-sizing: border-box; }
          html, body { width: 100%; height: 100%; margin: 0; overflow: hidden; background: #111216; }
          .pip-wrap {
            width: 100%; height: 100%; padding: 12px 14px;
            display: flex; flex-direction: column; justify-content: space-between; gap: 8px;
            background: radial-gradient(circle at 80% 10%, rgba(159, 133, 247, 0.16), transparent 60%), #111216;
            border: 1px solid rgba(255, 255, 255, 0.08);
          }
          .pip-wrap[data-mode="break"] {
            background: radial-gradient(circle at 80% 10%, rgba(129, 201, 149, 0.16), transparent 60%), #111216;
          }
          .pip-wrap[data-mode="flow"] {
            background: radial-gradient(circle at 80% 10%, rgba(138, 180, 248, 0.16), transparent 60%), #111216;
          }
          .pip-wrap.is-urgent {
            background: radial-gradient(circle at 80% 10%, rgba(242, 139, 130, 0.22), transparent 60%), #151014;
          }
          .pip-top { display: flex; align-items: center; gap: 7px; min-width: 0; }
          .pip-dot { width: 8px; height: 8px; border-radius: 50%; background: #9f85f7; flex-shrink: 0; }
          .pip-wrap[data-mode="break"] .pip-dot { background: #81c995; }
          .pip-wrap[data-mode="flow"] .pip-dot { background: #8ab4f8; }
          .pip-wrap[data-mode="exam"] .pip-dot,
          .pip-wrap.is-urgent .pip-dot { background: #f28b82; }
          .pip-label {
            font-size: 12px; font-weight: 600; color: #cbd5e1;
            overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; min-width: 0;
          }
          .pip-clock {
            font-family: 'JetBrains Mono', ui-monospace, monospace;
            font-size: 38px; font-weight: 700; line-height: 1; letter-spacing: -0.02em;
            color: #f8fafc; text-align: center;
          }
          .pip-wrap.is-urgent .pip-clock { color: #fca5a5; }
          .pip-bar { width: 100%; height: 4px; border-radius: 99px; background: rgba(255,255,255,0.1); overflow: hidden; }
          .pip-bar-fill { height: 100%; width: 0%; background: #9f85f7; border-radius: 99px; transition: width 0.25s linear; }
          .pip-wrap[data-mode="break"] .pip-bar-fill { background: #81c995; }
          .pip-wrap[data-mode="flow"] .pip-bar-fill { background: #8ab4f8; }
          .pip-wrap[data-mode="exam"] .pip-bar-fill,
          .pip-wrap.is-urgent .pip-bar-fill { background: #f28b82; }
          .pip-actions { display: flex; align-items: center; gap: 6px; }
          .pip-btn {
            border: 1px solid rgba(255,255,255,0.14); background: rgba(255,255,255,0.06);
            color: #e5e7eb; border-radius: 8px; padding: 6px 10px;
            font-family: inherit; font-size: 11.5px; font-weight: 600; cursor: pointer;
          }
          .pip-btn:hover { background: rgba(255,255,255,0.12); }
          .pip-btn.primary { flex: 1; background: #9f85f7; border-color: #9f85f7; color: #111216; font-weight: 700; }
          .pip-btn.primary:hover { background: #b198fa; }
        </style>
        <div class="pip-wrap" id="pip-root">
          <div class="pip-top">
            <span class="pip-dot"></span>
            <span class="pip-label" id="pip-label"></span>
          </div>
          <div class="pip-clock" id="pip-clock">00:00</div>
          <div class="pip-bar"><div class="pip-bar-fill" id="pip-bar-fill"></div></div>
          <div class="pip-actions">
            <button type="button" class="pip-btn primary" id="pip-btn-toggle">▶ Bắt đầu</button>
            <button type="button" class="pip-btn" id="pip-btn-plus5">+5p</button>
            <button type="button" class="pip-btn" id="pip-btn-focus" title="Mở lại StudyOS">↗ App</button>
          </div>
        </div>
      `;

      doc.getElementById('pip-btn-toggle')?.addEventListener('click', () => {
        const curSnap = getBridge()?.getSnapshot?.();
        if (curSnap?.running) {
          try { root.focus?.(); } catch {}
        }
        getBridge()?.toggleTimer?.();
      });
      doc.getElementById('pip-btn-plus5')?.addEventListener('click', () => {
        getBridge()?.addFiveMinutes?.();
      });
      doc.getElementById('pip-btn-focus')?.addEventListener('click', () => {
        try { root.focus?.(); } catch {}
        if (typeof root.switchTab === 'function') root.switchTab('pomodoro');
      });

      pipWindow.addEventListener('pagehide', () => {
        pipWindow = null;
        syncPipButtonState();
        updateMiniBar();
      });

      updateDocPiPContent(snap);
      syncPipButtonState();
      updateMiniBar();
      return true;
    }

    function ensureMiniTimerBar() {
      if (typeof document === 'undefined' || !document.body) return null;
      if (miniBarEl && miniBarEl.isConnected) return miniBarEl;

      miniBarEl = document.createElement('div');
      miniBarEl.id = 'studyos-mini-timer-bar';
      miniBarEl.className = 'studyos-mini-timer-bar hidden';
      miniBarEl.setAttribute('role', 'region');
      miniBarEl.setAttribute('aria-label', 'Đồng hồ Focus thu gọn');
      miniBarEl.innerHTML = `
        <div class="mini-timer-drag" id="mini-timer-drag" title="Kéo để di chuyển trên máy tính">
          <span class="mini-timer-dot" id="mini-timer-dot"></span>
          <span class="mini-timer-clock" id="mini-timer-clock">00:00</span>
          <span class="mini-timer-label" id="mini-timer-label">Focus session</span>
        </div>
        <div class="mini-timer-actions">
          <button type="button" class="mini-timer-btn primary" id="mini-btn-toggle" title="Phát / Tạm dừng">▶</button>
          <button type="button" class="mini-timer-btn" id="mini-btn-plus5" title="Thêm 5 phút">+5p</button>
          <button type="button" class="mini-timer-btn accent" id="mini-btn-focus" title="Về màn hình Focus">↗ Focus</button>
          <button type="button" class="mini-timer-btn close" id="mini-btn-hide" title="Ẩn thanh mini tới hết phiên">✕</button>
        </div>
      `;
      document.body.appendChild(miniBarEl);

      miniBarEl.querySelector('#mini-btn-toggle')?.addEventListener('click', (e) => {
        e.stopPropagation();
        getBridge()?.toggleTimer?.();
      });
      miniBarEl.querySelector('#mini-btn-plus5')?.addEventListener('click', (e) => {
        e.stopPropagation();
        getBridge()?.addFiveMinutes?.();
      });
      miniBarEl.querySelector('#mini-btn-focus')?.addEventListener('click', (e) => {
        e.stopPropagation();
        if (typeof root.switchTab === 'function') root.switchTab('pomodoro');
      });
      miniBarEl.querySelector('#mini-btn-hide')?.addEventListener('click', (e) => {
        e.stopPropagation();
        miniDismissed = true;
        manualMiniPinned = false;
        syncPipButtonState();
        updateMiniBar();
      });

      // Lightweight drag on Desktop (> 960px)
      const dragHandle = miniBarEl.querySelector('#mini-timer-drag');
      if (dragHandle) {
        let dragging = false;
        let startX = 0, startY = 0, origLeft = 0, origTop = 0;

        dragHandle.addEventListener('pointerdown', (e) => {
          if (root.innerWidth <= 960 || e.button !== 0) return;
          dragging = true;
          const rect = miniBarEl.getBoundingClientRect();
          startX = e.clientX;
          startY = e.clientY;
          origLeft = rect.left;
          origTop = rect.top;
          miniBarEl.classList.add('is-dragging');
          dragHandle.setPointerCapture?.(e.pointerId);
        });

        dragHandle.addEventListener('pointermove', (e) => {
          if (!dragging) return;
          const dx = e.clientX - startX;
          const dy = e.clientY - startY;
          const maxLeft = Math.max(8, root.innerWidth - miniBarEl.offsetWidth - 8);
          const maxTop = Math.max(8, root.innerHeight - miniBarEl.offsetHeight - 8);
          const nextLeft = Math.max(8, Math.min(maxLeft, origLeft + dx));
          const nextTop = Math.max(8, Math.min(maxTop, origTop + dy));
          lastPos = { left: nextLeft, top: nextTop };
          miniBarEl.style.left = `${nextLeft}px`;
          miniBarEl.style.top = `${nextTop}px`;
          miniBarEl.style.right = 'auto';
          miniBarEl.style.bottom = 'auto';
          miniBarEl.style.transform = 'none';
        });

        const endDrag = () => {
          if (!dragging) return;
          dragging = false;
          miniBarEl.classList.remove('is-dragging');
        };
        dragHandle.addEventListener('pointerup', endDrag);
        dragHandle.addEventListener('pointercancel', endDrag);
      }

      return miniBarEl;
    }

    function updateMiniBar(snapOverride) {
      const bar = ensureMiniTimerBar();
      if (!bar) return;
      const snap = snapOverride || getBridge()?.getSnapshot?.();
      if (!snap) {
        bar.classList.add('hidden');
        return;
      }

      const inPomo = isPomodoroActive();
      const docOpen = isDocPiPOpen();
      const shouldShow = !docOpen && (
        (manualMiniPinned && !miniDismissed)
        || (snap.running && !inPomo && !miniDismissed)
      );

      bar.classList.toggle('hidden', !shouldShow);
      if (!shouldShow) return;

      if (root.innerWidth <= 960) {
        bar.style.left = '';
        bar.style.top = '';
        bar.style.right = '';
        bar.style.bottom = '';
        bar.style.transform = '';
      } else if (lastPos) {
        const maxLeft = Math.max(8, root.innerWidth - bar.offsetWidth - 8);
        const maxTop = Math.max(8, root.innerHeight - bar.offsetHeight - 8);
        bar.style.left = `${Math.min(maxLeft, lastPos.left)}px`;
        bar.style.top = `${Math.min(maxTop, lastPos.top)}px`;
        bar.style.right = 'auto';
        bar.style.bottom = 'auto';
        bar.style.transform = 'none';
      }

      bar.dataset.mode = snap.mode || 'focus';
      bar.dataset.examPhase = snap.examPhase || 'idle';
      bar.classList.toggle('is-urgent', Boolean(snap.examUrgent));
      bar.classList.toggle('is-running', Boolean(snap.running));

      const clockEl = bar.querySelector('#mini-timer-clock');
      const labelEl = bar.querySelector('#mini-timer-label');
      const toggleBtn = bar.querySelector('#mini-btn-toggle');
      const plus5Btn = bar.querySelector('#mini-btn-plus5');
      const focusBtn = bar.querySelector('#mini-btn-focus');

      if (clockEl) clockEl.textContent = snap.clockText || '00:00';
      if (labelEl) {
        labelEl.textContent = snap.label || 'Focus session';
        labelEl.title = snap.label || 'Focus session';
      }
      if (toggleBtn) {
        toggleBtn.textContent = snap.running ? '⏸' : '▶';
        toggleBtn.title = snap.running ? 'Tạm dừng' : 'Bắt đầu / Tiếp tục';
      }
      if (plus5Btn) {
        const allowPlus5 = (snap.appMode === 'exam' && snap.examPhase === 'active') || (snap.appMode !== 'exam' && snap.mode === 'focus');
        plus5Btn.classList.toggle('hidden', !allowPlus5);
      }
      if (focusBtn) {
        focusBtn.classList.toggle('hidden', inPomo);
      }
    }

    async function handlePiPButtonClick() {
      miniDismissed = false;
      const isMobile = typeof root.innerWidth === 'number' && root.innerWidth <= 960;
      if (!isMobile && supportsDocumentPiP()) {
        const opened = await openDocumentPiP();
        if (opened) return;
      }
      manualMiniPinned = !manualMiniPinned;
      syncPipButtonState();
      updateMiniBar();
      if (manualMiniPinned) {
        safeToast('Đã bật Mini-Timer nổi (giữ hiển thị khi chuyển tab).', { type: 'info', durationMs: 2200 });
      }
    }

    function onSessionEnded() {
      miniDismissed = false;
      manualMiniPinned = false;
      syncPipButtonState();
      updateMiniBar();
    }

    function onTick(snap) {
      updateDocPiPContent(snap);
      updateMiniBar(snap);
      syncPipButtonState();
    }

    return {
      supportsDocumentPiP,
      isDocPiPOpen,
      openDocumentPiP,
      handlePiPButtonClick,
      updateMiniBar,
      onSessionEnded,
      onTick
    };
  })();

  // ================= 3. CLOCK RENDERER (RING / FLIP / MINIMAL + URGENT) =================
  const ClockRenderer = (() => {
    let lastFlipParts = [];
    let lastClockStyle = '';

    function splitClockParts(clockText) {
      return String(clockText || '00:00').split(':');
    }

    function clearFlipTimers(container) {
      if (!container) return;
      container.querySelectorAll('.pomo-flip-card').forEach(card => {
        if (typeof card._flipCleanup === 'function') {
          card._flipCleanup();
        } else if (card._flipEndTimer) {
          clearTimeout(card._flipEndTimer);
          card._flipEndTimer = null;
        }
      });
    }

    function buildFlipCardHtml(seg, idx) {
      const safe = esc(seg);
      return `
        <div class="pomo-flip-card" data-flip-idx="${idx}" data-val="${safe}">
          <div class="pomo-flip-half pomo-flip-top" aria-hidden="true"><span class="pomo-flip-val">${safe}</span></div>
          <div class="pomo-flip-half pomo-flip-bottom" aria-hidden="true"><span class="pomo-flip-val">${safe}</span></div>
          <div class="pomo-flip-leaf pomo-flip-leaf-top" aria-hidden="true"><span class="pomo-flip-val">${safe}</span></div>
          <div class="pomo-flip-leaf pomo-flip-leaf-bottom" aria-hidden="true"><span class="pomo-flip-val">${safe}</span></div>
          <span class="pomo-flip-sr">${safe}</span>
        </div>
      `;
    }

    function setFlipCardImmediate(card, val) {
      if (!card) return;
      if (typeof card._flipCleanup === 'function') {
        card._flipCleanup();
      } else if (card._flipEndTimer) {
        clearTimeout(card._flipEndTimer);
        card._flipEndTimer = null;
      }
      card.classList.remove('is-flipping');
      card.dataset.val = val;
      card.querySelectorAll('.pomo-flip-val').forEach(el => { el.textContent = val; });
      const srEl = card.querySelector('.pomo-flip-sr');
      if (srEl) srEl.textContent = val;
    }

    function render(snapOverride) {
      if (typeof document === 'undefined') return;
      const ringBox = document.querySelector('#view-pomodoro .pomo-ring-box');
      if (!ringBox) return;

      const s = getPomoSettings();
      const style = s.clockStyle || 'ring';
      const snap = snapOverride || getBridge()?.getSnapshot?.() || {
        appMode: 'normal', mode: 'focus', examPhase: 'idle', running: false,
        remainingSec: 3600, flowElapsedSec: 0, totalSec: 3600,
        clockText: '60:00', examUrgent: false
      };

      const isUrgent = Boolean(snap.appMode === 'exam' && snap.examPhase === 'active' && snap.running && snap.remainingSec > 0 && snap.remainingSec <= 300);
      ringBox.dataset.clockStyle = style;
      ringBox.dataset.pomoMode = snap.mode || 'focus';
      ringBox.dataset.examPhase = snap.examPhase || 'idle';
      ringBox.classList.toggle('is-running', Boolean(snap.running));
      ringBox.classList.toggle('is-exam-urgent', isUrgent);

      const ringProg = document.getElementById('pomo-ring-progress');
      if (ringProg) {
        ringProg.classList.toggle('is-running', Boolean(snap.running));
        ringProg.classList.toggle('is-exam-urgent', isUrgent);
      }

      const ringInner = ringBox.querySelector('.pomo-ring-inner');
      if (!ringInner) return;

      let altHost = document.getElementById('pomo-clock-alt');
      if (!altHost) {
        altHost = document.createElement('div');
        altHost.id = 'pomo-clock-alt';
        altHost.className = 'pomo-clock-alt';
        const clockDisplay = document.getElementById('pomo-clock-display');
        if (clockDisplay && clockDisplay.parentNode === ringInner) {
          ringInner.insertBefore(altHost, clockDisplay);
        } else {
          ringInner.prepend(altHost);
        }
      }

      if (style === 'ring') {
        if (lastClockStyle !== 'ring') {
          clearFlipTimers(altHost);
          altHost.innerHTML = '';
          altHost.classList.add('hidden');
          lastFlipParts = [];
        }
        lastClockStyle = 'ring';
        return;
      }

      altHost.classList.remove('hidden');

      if (style === 'flip') {
        const parts = splitClockParts(snap.clockText);
        const isLong = parts.length >= 3;
        const needRebuild = lastClockStyle !== 'flip'
          || !altHost.querySelector('.pomo-flip-wrap')
          || !altHost.querySelector('.pomo-flip-leaf-top')
          || lastFlipParts.length !== parts.length;

        if (needRebuild) {
          clearFlipTimers(altHost);
          altHost.innerHTML = `
            <div class="pomo-flip-wrap ${isLong ? 'is-long' : ''}">
              ${parts.map((seg, idx) => `
                ${idx > 0 ? '<span class="pomo-flip-sep">:</span>' : ''}
                ${buildFlipCardHtml(seg, idx)}
              `).join('')}
            </div>
          `;
          lastFlipParts = [...parts];
        } else {
          const cards = altHost.querySelectorAll('.pomo-flip-card');
          const motionOff = getMotionEffectiveMode() === 'off';
          parts.forEach((seg, idx) => {
            const card = cards[idx];
            if (!card) return;
            const prevSeg = lastFlipParts[idx] ?? card.dataset.val ?? seg;
            if (prevSeg !== seg) {
              if (motionOff) {
                setFlipCardImmediate(card, seg);
              } else {
                if (typeof card._flipCleanup === 'function') {
                  card._flipCleanup();
                } else if (card._flipEndTimer) {
                  clearTimeout(card._flipEndTimer);
                  card._flipEndTimer = null;
                }
                card.classList.remove('is-flipping');

                const topVal = card.querySelector('.pomo-flip-top .pomo-flip-val');
                const bottomVal = card.querySelector('.pomo-flip-bottom .pomo-flip-val');
                const leafTopVal = card.querySelector('.pomo-flip-leaf-top .pomo-flip-val');
                const leafBottomEl = card.querySelector('.pomo-flip-leaf-bottom');
                const leafBottomVal = leafBottomEl ? leafBottomEl.querySelector('.pomo-flip-val') : null;
                const srEl = card.querySelector('.pomo-flip-sr');

                if (topVal) topVal.textContent = seg;
                if (bottomVal) bottomVal.textContent = prevSeg;
                if (leafTopVal) leafTopVal.textContent = prevSeg;
                if (leafBottomVal) leafBottomVal.textContent = seg;
                if (srEl) srEl.textContent = seg;
                card.dataset.val = seg;

                void card.offsetWidth;
                card.classList.add('is-flipping');

                let done = false;
                const onAnimEnd = (e) => {
                  if (!e || e.animationName === 'pomoFlipBottomDown') {
                    finishFlip();
                  }
                };
                const cleanup = () => {
                  if (card._flipEndTimer) {
                    clearTimeout(card._flipEndTimer);
                    card._flipEndTimer = null;
                  }
                  if (leafBottomEl) {
                    leafBottomEl.removeEventListener('animationend', onAnimEnd);
                  }
                  card._flipCleanup = null;
                };
                const finishFlip = () => {
                  if (done) return;
                  done = true;
                  cleanup();
                  if (!card.isConnected) return;
                  if (bottomVal) bottomVal.textContent = seg;
                  if (leafTopVal) leafTopVal.textContent = seg;
                  card.classList.remove('is-flipping');
                };

                card._flipCleanup = cleanup;
                if (leafBottomEl) {
                  leafBottomEl.addEventListener('animationend', onAnimEnd);
                }
                card._flipEndTimer = setTimeout(finishFlip, 750);
              }
            }
          });
          lastFlipParts = [...parts];
        }
      } else if (style === 'minimal') {
        clearFlipTimers(altHost);
        let pct = 0;
        if (snap.mode === 'flow') {
          pct = Math.round((((snap.flowElapsedSec || 0) % 900) / 900) * 100);
        } else if (snap.totalSec > 0) {
          pct = Math.max(0, Math.min(100, Math.round((snap.remainingSec / snap.totalSec) * 100)));
        }
        const isLong = String(snap.clockText || '').length > 5;
        let minWrap = altHost.querySelector('.pomo-minimal-clock');
        if (lastClockStyle !== 'minimal' || !minWrap) {
          altHost.innerHTML = `
            <div class="pomo-minimal-clock">
              <div class="pomo-minimal-digits ${isLong ? 'is-long' : ''}">${esc(snap.clockText)}</div>
              <div class="pomo-minimal-bar-track">
                <div class="pomo-minimal-bar-fill" style="width:${pct}%;"></div>
              </div>
            </div>
          `;
        } else {
          const dig = minWrap.querySelector('.pomo-minimal-digits');
          const fill = minWrap.querySelector('.pomo-minimal-bar-fill');
          if (dig) {
            dig.textContent = snap.clockText;
            dig.classList.toggle('is-long', isLong);
          }
          if (fill) fill.style.width = `${pct}%`;
        }
      }

      lastClockStyle = style;
    }

    return { render };
  })();

  // ================= 4. AMBIENT ANIMATED BACKGROUNDS (AUTO-PAUSE rAF) =================
  const AmbientCanvasBg = (() => {
    let rafId = null;
    let activeKind = ''; // 'stars' | 'rain' | ''
    let canvasEl = null;
    let ctx = null;
    let particles = [];
    let lastTime = 0;

    function stopLoop() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastTime = 0;
    }

    function hasCustomWallpaper(bgLayer) {
      return Boolean(bgLayer && bgLayer.querySelector('img, video'));
    }

    function getIntensityFactor() {
      const raw = Number(getPomoSettings().ambientIntensity);
      const pct = Number.isFinite(raw) ? Math.max(40, Math.min(140, raw)) : 100;
      return pct / 100;
    }

    function seedParticles(kind, w, h) {
      const eff = getMotionEffectiveMode();
      const isLight = eff === 'light' || root.innerWidth <= 960;
      if (kind === 'stars') {
        const count = isLight ? 38 : 72;
        particles = Array.from({ length: count }, (_, idx) => {
          const isHero = idx % 5 === 0;
          return {
            x: Math.random() * w,
            y: Math.random() * h,
            r: isHero ? (Math.random() * 1.1 + 1.55) : (Math.random() * 1.1 + 0.55),
            hasHalo: isHero,
            tint: isHero ? (idx % 2 === 0 ? '200, 192, 255' : '180, 215, 255') : '226, 232, 255',
            alpha: isHero ? (Math.random() * 0.35 + 0.55) : (Math.random() * 0.45 + 0.3),
            phase: Math.random() * Math.PI * 2,
            speed: Math.random() * 1.0 + 0.45,
            driftX: (Math.random() - 0.5) * 4.2,
            driftY: (Math.random() - 0.5) * 3.0
          };
        });
      } else if (kind === 'rain') {
        const count = isLight ? 32 : 62;
        particles = Array.from({ length: count }, (_, idx) => {
          const isNear = idx % 4 === 0;
          return {
            x: Math.random() * (w + 100) - 50,
            y: Math.random() * h,
            len: isNear ? (Math.random() * 22 + 24) : (Math.random() * 14 + 12),
            speedY: isNear ? (Math.random() * 240 + 360) : (Math.random() * 180 + 210),
            speedX: isNear ? -68 : -44,
            width: isNear ? 1.55 : 1.05,
            alpha: isNear ? (Math.random() * 0.18 + 0.28) : (Math.random() * 0.14 + 0.14)
          };
        });
      } else {
        particles = [];
      }
    }

    function resizeCanvas() {
      if (!canvasEl || !ctx) return;
      const dpr = Math.min(1.5, root.devicePixelRatio || 1);
      const w = canvasEl.clientWidth || root.innerWidth || 1280;
      const h = canvasEl.clientHeight || root.innerHeight || 800;
      canvasEl.width = Math.max(1, Math.round(w * dpr));
      canvasEl.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedParticles(activeKind, w, h);
    }

    function stepFrame(ts) {
      rafId = null;
      if (!canRunCanvas()) return;
      if (!canvasEl || !ctx || !canvasEl.isConnected) return;

      const dt = lastTime ? Math.min(0.05, (ts - lastTime) / 1000) : 0.016;
      lastTime = ts;

      const w = canvasEl.clientWidth || root.innerWidth || 1280;
      const h = canvasEl.clientHeight || root.innerHeight || 800;
      const intensity = getIntensityFactor();
      ctx.clearRect(0, 0, w, h);

      if (activeKind === 'stars') {
        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          p.phase += dt * p.speed;
          p.x += p.driftX * dt;
          p.y += p.driftY * dt;
          if (p.x < 0) p.x += w;
          if (p.x > w) p.x -= w;
          if (p.y < 0) p.y += h;
          if (p.y > h) p.y -= h;
          const tw = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(p.phase));
          const a = Math.min(0.95, p.alpha * tw * intensity);
          if (p.hasHalo) {
            ctx.fillStyle = `rgba(${p.tint}, ${(a * 0.22).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r * 3.1, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = `rgba(${p.tint}, ${a.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (activeKind === 'rain') {
        ctx.lineCap = 'round';
        for (let i = 0; i < particles.length; i++) {
          const r = particles[i];
          r.x += r.speedX * dt;
          r.y += r.speedY * dt;
          if (r.y > h + 32) {
            r.y = -32;
            r.x = Math.random() * (w + 120) - 20;
          }
          if (r.x < -50) r.x += w + 100;
          const a = Math.min(0.75, r.alpha * intensity);
          ctx.lineWidth = r.width || 1.1;
          ctx.strokeStyle = `rgba(176, 206, 255, ${a.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(r.x, r.y);
          ctx.lineTo(r.x - (r.len * 0.18), r.y + r.len);
          ctx.stroke();
        }
      }

      rafId = requestAnimationFrame(stepFrame);
    }

    function canRunCanvas() {
      if (typeof document === 'undefined') return false;
      if (document.hidden) return false;
      if (!isPomodoroActive()) return false;
      if (getMotionEffectiveMode() === 'off') return false;
      if (activeKind !== 'stars' && activeKind !== 'rain') return false;
      const bgLayer = document.getElementById('pomo-bg-layer');
      if (!bgLayer || hasCustomWallpaper(bgLayer)) return false;
      return true;
    }

    function applyTheme() {
      if (typeof document === 'undefined') return;
      const bgLayer = document.getElementById('pomo-bg-layer');
      if (!bgLayer) {
        stopLoop();
        return;
      }

      if (hasCustomWallpaper(bgLayer)) {
        bgLayer.querySelectorAll('.pomo-ambient-aurora, .pomo-ambient-canvas').forEach(el => el.remove());
        activeKind = '';
        canvasEl = null;
        ctx = null;
        stopLoop();
        return;
      }

      const theme = getPomoSettings().ambientTheme || 'default';
      if (theme === 'aurora') {
        activeKind = '';
        stopLoop();
        bgLayer.querySelectorAll('.pomo-ambient-canvas').forEach(el => el.remove());
        canvasEl = null;
        ctx = null;
        let aur = bgLayer.querySelector('.pomo-ambient-aurora');
        if (!aur) {
          aur = document.createElement('div');
          aur.className = 'pomo-ambient-aurora';
          bgLayer.appendChild(aur);
        }
        aur.style.setProperty('--pomo-aurora-intensity', String(getIntensityFactor()));
        return;
      }

      if (theme === 'stars' || theme === 'rain') {
        bgLayer.querySelectorAll('.pomo-ambient-aurora').forEach(el => el.remove());
        const changedKind = activeKind !== theme || !canvasEl || !canvasEl.isConnected;
        activeKind = theme;
        if (changedKind) {
          bgLayer.querySelectorAll('.pomo-ambient-canvas').forEach(el => el.remove());
          canvasEl = document.createElement('canvas');
          canvasEl.className = 'pomo-ambient-canvas';
          canvasEl.setAttribute('aria-hidden', 'true');
          bgLayer.appendChild(canvasEl);
          ctx = canvasEl.getContext('2d');
          resizeCanvas();
        }
        if (canRunCanvas()) {
          if (rafId === null) {
            lastTime = 0;
            rafId = requestAnimationFrame(stepFrame);
          }
        } else {
          stopLoop();
        }
        return;
      }

      // 'default'
      activeKind = '';
      stopLoop();
      bgLayer.querySelectorAll('.pomo-ambient-aurora, .pomo-ambient-canvas').forEach(el => el.remove());
      canvasEl = null;
      ctx = null;
    }

    return {
      applyTheme,
      stopLoop,
      resizeCanvas,
      isRunning: () => rafId !== null
    };
  })();

  // ================= 5. HOTKEYS, SHORTCUTS POPUP & FULLSCREEN =================
  function closeShortcutsCard() {
    document.querySelectorAll('.pomo-shortcuts-card').forEach(el => el.remove());
  }

  function toggleShortcutsPopup(forceState) {
    const existing = document.querySelector('.pomo-shortcuts-card');
    const shouldOpen = typeof forceState === 'boolean' ? forceState : !existing;
    if (!shouldOpen) {
      closeShortcutsCard();
      return false;
    }
    if (existing) return true;

    const view = document.getElementById('view-pomodoro');
    if (!view) return false;

    const card = document.createElement('div');
    card.className = 'pomo-shortcuts-card';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', 'Phím tắt Focus Studio');
    card.innerHTML = `
      <div class="pomo-shortcuts-head">
        <span>Phím tắt Focus Studio</span>
        <button type="button" class="btn-icon" id="btn-close-shortcuts" style="width:24px;height:24px;font-size:12px;">✕</button>
      </div>
      <div class="pomo-shortcuts-list">
        <div class="pomo-shortcut-row"><kbd>Space</kbd><span>Bắt đầu / Tạm dừng đồng hồ</span></div>
        <div class="pomo-shortcut-row"><kbd>R</kbd><span>Đặt lại / Dừng phiên hiện tại</span></div>
        <div class="pomo-shortcut-row"><kbd>Z</kbd><span>Bật / Tắt Zen Mode</span></div>
        <div class="pomo-shortcut-row"><kbd>F</kbd><span>Toàn màn hình (Fullscreen)</span></div>
        <div class="pomo-shortcut-row"><kbd>M</kbd><span>Tắt / Bật tiếng Nhạc & Âm nền</span></div>
        <div class="pomo-shortcut-row"><kbd>?</kbd><span>Mở / Đóng bảng phím tắt này</span></div>
      </div>
    `;
    card.addEventListener('click', (e) => e.stopPropagation());
    view.appendChild(card);
    card.querySelector('#btn-close-shortcuts')?.addEventListener('click', closeShortcutsCard);
    return true;
  }

  async function toggleFullscreen() {
    const view = document.getElementById('view-pomodoro');
    if (!view) return false;
    try {
      const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
      if (fsEl) {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        return false;
      }
      if (view.requestFullscreen) {
        await view.requestFullscreen();
        return true;
      }
      if (view.webkitRequestFullscreen) {
        view.webkitRequestFullscreen();
        return true;
      }
      safeToast('Trình duyệt không hỗ trợ Fullscreen tự động.', { type: 'info', durationMs: 2200 });
      return false;
    } catch {
      safeToast('Không thể bật Fullscreen trên thiết bị này.', { type: 'info', durationMs: 2200 });
      return false;
    }
  }

  function syncFullscreenButton() {
    const btn = document.getElementById('btn-pomo-fullscreen');
    if (!btn) return;
    const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    btn.classList.toggle('active', isFs);
  }

  function toggleAllAudioMute() {
    const ytMuted = root.StudyMusic?.toggleMute?.();
    const ambMuted = AmbientMixer.toggleMuteAll();
    const anyMuted = Boolean(ytMuted || ambMuted);
    safeToast(anyMuted ? 'Đã tắt tiếng âm thanh Focus' : 'Đã bật tiếng âm thanh Focus', { type: 'info', durationMs: 1800 });
    return anyMuted;
  }

  function hasBlockingOverlayOpen() {
    if (root.StudyOSModalStack?.getTopModal?.()) return true;
    const confirmModal = document.getElementById('modal-confirm');
    if (confirmModal && !confirmModal.classList.contains('hidden')) return true;
    if (document.querySelector('.pomo-dynamic-overlay')) return true;
    return false;
  }

  function isEditableTarget(el) {
    if (!el || el.nodeType !== 1) return false;
    const tag = (el.tagName || '').toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (el.isContentEditable) return true;
    if (el.closest?.('[contenteditable="true"]')) return true;
    return false;
  }

  function setupHotkeys() {
    if (typeof document === 'undefined' || root.__studyosFocusHotkeysBound) return;
    root.__studyosFocusHotkeysBound = true;

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (document.querySelector('.pomo-shortcuts-card')) {
          closeShortcutsCard();
          return;
        }
        if (!document.querySelector('.modal-backdrop:not(.hidden)')) {
          const drawerBackdrop = document.querySelector('.pomo-drawer-backdrop');
          if (drawerBackdrop) {
            drawerBackdrop.click();
            return;
          }
        }
      }

      if (!isPomodoroActive()) return;
      if (e.isComposing) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (hasBlockingOverlayOpen()) return;
      if (isEditableTarget(e.target)) return;

      const bridge = getBridge();
      if (!bridge) return;

      const code = e.code;
      const key = e.key;

      if (code === 'Space' || key === ' ') {
        const tag = (e.target?.tagName || '').toUpperCase();
        if ((tag === 'BUTTON' || tag === 'A') && e.target.id !== 'btn-pomo-toggle') return;
        const snap = bridge.getSnapshot?.();
        if (snap && snap.appMode === 'exam' && snap.examPhase === 'staging') return;
        e.preventDefault();
        bridge.toggleTimer();
        return;
      }
      if (code === 'KeyR') {
        e.preventDefault();
        bridge.resetTimer();
        return;
      }
      if (code === 'KeyZ') {
        e.preventDefault();
        bridge.toggleZen();
        return;
      }
      if (code === 'KeyF') {
        e.preventDefault();
        toggleFullscreen();
        return;
      }
      if (code === 'KeyM') {
        e.preventDefault();
        toggleAllAudioMute();
        return;
      }
      if (key === '?' || (code === 'Slash' && e.shiftKey)) {
        e.preventDefault();
        toggleShortcutsPopup();
      }
    });

    document.addEventListener('click', (e) => {
      const card = document.querySelector('.pomo-shortcuts-card');
      if (!card) return;
      if (card.contains(e.target) || e.target.closest?.('#btn-pomo-shortcuts')) return;
      closeShortcutsCard();
    });

    document.addEventListener('fullscreenchange', syncFullscreenButton);
    document.addEventListener('webkitfullscreenchange', syncFullscreenButton);
  }

  // ================= 6. LIFECYCLE & OBSERVERS =================
  function applyClockAndTheme() {
    ClockRenderer.render();
    AmbientCanvasBg.applyTheme();
    PiPController.updateMiniBar();
    AmbientMixer.syncMusicIndicator();
  }

  function initObservers() {
    if (typeof document === 'undefined' || root.__studyosFocusExtrasInit) return;
    root.__studyosFocusExtrasInit = true;

    setupHotkeys();

    const view = document.getElementById('view-pomodoro');
    if (view && typeof MutationObserver === 'function') {
      const viewObs = new MutationObserver(() => {
        if (!isPomodoroActive()) closeShortcutsCard();
        AmbientCanvasBg.applyTheme();
        PiPController.updateMiniBar();
      });
      viewObs.observe(view, { attributes: true, attributeFilter: ['class'] });
    }

    if (document.body && typeof MutationObserver === 'function') {
      const bodyObs = new MutationObserver(() => {
        AmbientCanvasBg.applyTheme();
      });
      bodyObs.observe(document.body, { attributes: true, attributeFilter: ['data-motion'] });
    }

    document.addEventListener('visibilitychange', () => {
      AmbientCanvasBg.applyTheme();
    });

    root.addEventListener('resize', () => {
      AmbientCanvasBg.resizeCanvas();
      PiPController.updateMiniBar();
    });

    root.addEventListener('studyos:focus-tick', (e) => {
      const snap = e.detail || getBridge()?.getSnapshot?.();
      ClockRenderer.render(snap);
      PiPController.onTick(snap);
    });

    root.addEventListener('studyos:focus-session-end', (e) => {
      if (e?.detail?.resumedBg) return;
      const s = getPomoSettings();
      if (s.ambientSound?.autoStopOnEnd && AmbientMixer.isPlaying()) {
        AmbientMixer.stopAll(600);
      }
      PiPController.onSessionEnded();
    });

    root.addEventListener('studyos:focus-wallpaper-changed', () => {
      AmbientCanvasBg.applyTheme();
    });

    root.addEventListener('studyos:focus-aesthetics-changed', () => {
      applyClockAndTheme();
    });

    root.addEventListener('studyos:synced', () => {
      getPomoSettings();
      applyClockAndTheme();
    });

    applyClockAndTheme();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initObservers);
    } else {
      setTimeout(initObservers, 0);
    }
  }

  if (root) {
    root.StudyOSFocusExtras = {
      AMBIENT_CHANNELS,
      setChannelVolume: AmbientMixer.setChannelVolume,
      toggleMuteAll: AmbientMixer.toggleMuteAll,
      stopAll: AmbientMixer.stopAll,
      resumeSavedMix: AmbientMixer.resumeSavedMix,
      isAmbientPlaying: AmbientMixer.isPlaying,
      isAmbientMuted: AmbientMixer.isMuted,
      syncMusicIndicator: AmbientMixer.syncMusicIndicator,
      renderAmbientTabHtml: AmbientMixer.renderAmbientTabHtml,
      openDocumentPiP: PiPController.openDocumentPiP,
      handlePiPButtonClick: PiPController.handlePiPButtonClick,
      updateMiniBar: PiPController.updateMiniBar,
      isDocPiPOpen: PiPController.isDocPiPOpen,
      toggleFullscreen,
      toggleShortcutsPopup,
      toggleAllAudioMute,
      applyClockAndTheme,
      isCanvasRunning: AmbientCanvasBg.isRunning
    };
  }
})(typeof window !== 'undefined' ? window : globalThis);
