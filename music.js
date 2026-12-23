/* ============================================================
   music.js — Nhạc nền YouTube cho Pomodoro (không cần API key)
   - Dán link video hoặc playlist (playlist phải Công khai / Không công khai)
   - Trình phát YouTube IFrame ẩn, chỉ phát âm thanh
   - Hiển thị tên bài chạy ở đáy khi giao diện Pomodoro đang ẩn (zen mode)
   Dữ liệu lưu tại state.pomodoro.music (đồng bộ qua saveState/Firebase)
   ============================================================ */
(function () {
  'use strict';

  let player = null;
  let playerReady = null;       // Promise
  let panelEl = null;
  let anchorBtn = null;
  let msg = { text: '', ok: false };
  let isPlaying = false;
  let nowTitle = '';
  let playerLoadedLibId = null;
  let activePlaylistIndex = 0;
  let activeVideoId = '';
  let hasPlayedCurrent = false;
  let activeTab = 'youtube'; // 'youtube' | 'ambient'
  let needsModeResync = false;
  let modeResyncTimer = null;
  let lastLibRenderSig = '';
  let lastConfirmSig = '';
  let panelSkeletonReady = false;

  // ---------- state ----------
  function music() {
    if (typeof state === 'undefined' || !state) return null;
    if (!state.pomodoro) state.pomodoro = {};
    const p = state.pomodoro;
    if (!p.music) p.music = { library: [], currentLibId: null, currentIndex: 0, currentVid: '', currentTime: 0, currentDuration: 0, nowTitle: '', volume: 60, shuffle: false, loop: 'all' };
    const m = p.music;
    if (!Array.isArray(m.library)) m.library = [];
    if (typeof m.currentIndex !== 'number') m.currentIndex = 0;
    if (typeof m.currentVid !== 'string') m.currentVid = '';
    if (typeof m.currentTime !== 'number') m.currentTime = 0;
    if (typeof m.currentDuration !== 'number') m.currentDuration = 0;
    if (typeof m.nowTitle !== 'string') m.nowTitle = '';
    if (typeof m.volume !== 'number') m.volume = 60;
    if (!m.loop) m.loop = 'all';
    if (!nowTitle && m.nowTitle) nowTitle = m.nowTitle;
    return m;
  }
  function persist() { try { saveState(); } catch (e) { /* ignore */ } }
  function persistLocalOnly() {
    try {
      if (typeof STORAGE_KEY !== 'undefined' && typeof state !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      }
    } catch (e) { /* ignore */ }
  }
  function savePlaybackProgress(syncCloud) {
    const m = music();
    const it = currentItem();
    if (!m || !it || !player || !playerLoadedLibId || !hasPlayedCurrent) return;
    try {
      const cur = Math.floor(player.getCurrentTime ? (player.getCurrentTime() || 0) : 0);
      const dur = Math.floor(player.getDuration ? (player.getDuration() || 0) : 0);
      if (dur > 0) {
        m.currentTime = Math.min(cur, dur);
        m.currentDuration = dur;
      }
      const vid = currentVideoId();
      if (vid) m.currentVid = vid;
      if (it.type === 'playlist' && player.getPlaylistIndex) {
        const idx = player.getPlaylistIndex();
        if (idx >= 0) m.currentIndex = idx;
      }
      if (nowTitle) m.nowTitle = nowTitle;
      if (syncCloud) persist();
      else persistLocalOnly();
    } catch (e) { /* ignore */ }
  }
  function currentItem() {
    const m = music();
    return m ? m.library.find(x => x.id === m.currentLibId) || null : null;
  }
  const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => 'mu_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  // ---------- parse link ----------
  function parseLink(raw) {
    const text = (raw || '').trim();
    if (!text) return null;
    if (/^[\w-]{11}$/.test(text)) return { type: 'video', ytId: text };
    let url;
    try { url = new URL(/^https?:\/\//i.test(text) ? text : 'https://' + text); } catch (e) { return null; }
    const host = url.hostname.replace(/^www\.|^m\.|^music\./, '');
    if (!['youtube.com', 'youtu.be', 'youtube-nocookie.com'].includes(host)) return null;
    const list = url.searchParams.get('list');
    let vid = url.searchParams.get('v');
    if (host === 'youtu.be') vid = url.pathname.slice(1).split('/')[0];
    else if (!vid) {
      const m = url.pathname.match(/\/(?:shorts|embed|live)\/([\w-]{11})/);
      if (m) vid = m[1];
    }
    if (list && !/^RD/i.test(list)) return { type: 'playlist', ytId: list };
    if (vid && /^[\w-]{11}$/.test(vid)) return { type: 'video', ytId: vid };
    if (list) return { type: 'mix' };
    return null;
  }

  async function fetchTitle(parsed) {
    const target = parsed.type === 'playlist'
      ? `https://www.youtube.com/playlist?list=${parsed.ytId}`
      : `https://www.youtube.com/watch?v=${parsed.ytId}`;
    const res = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(target));
    if (!res.ok) throw new Error('http' + res.status);
    const j = await res.json();
    return j.title || '';
  }

  // Âm lượng: đường cong bình phương cho cảm giác cân bằng với tai người
  function applyVolume() {
    try {
      const m = music();
      if (player && player.setVolume) player.setVolume(m.muted ? 0 : Math.round(100 * Math.pow(m.volume / 100, 2)));
    } catch (e) { /* ignore */ }
    if (window.StudyOSFocusExtras?.syncMusicIndicator) window.StudyOSFocusExtras.syncMusicIndicator();
  }

  // ---------- timeline ----------
  let seeking = false;
  const fmtTime = (t) => {
    t = Math.max(0, Math.floor(t || 0));
    const h = Math.floor(t / 3600), mi = Math.floor((t % 3600) / 60), se = t % 60;
    return (h ? h + ':' + String(mi).padStart(2, '0') : mi) + ':' + String(se).padStart(2, '0');
  };
  function updateTimeline() {
    if (!panelEl || seeking) return;
    const range = panelEl.querySelector('#music-seek');
    if (!range) return;
    const m = music();
    let cur = 0, dur = 0;
    if (player && player.getDuration && playerLoadedLibId) {
      try { cur = player.getCurrentTime() || 0; dur = player.getDuration() || 0; } catch (e) { /* ignore */ }
    }
    if (dur <= 0 && m && currentItem() && m.currentDuration > 0) {
      cur = m.currentTime || 0;
      dur = m.currentDuration || 0;
    } else if (!hasPlayedCurrent && m && m.currentTime > 0 && cur === 0) {
      cur = m.currentTime;
    }
    range.disabled = !(dur > 0);
    range.max = dur > 0 ? Math.floor(dur) : 0;
    range.value = Math.floor(cur);
    panelEl.querySelector('#music-cur').textContent = fmtTime(cur);
    panelEl.querySelector('#music-dur').textContent = dur > 0 ? fmtTime(dur) : '--:--';
  }
  setInterval(() => { if (panelEl && isPlaying) updateTimeline(); }, 500);
  setInterval(() => { if (isPlaying) savePlaybackProgress(false); }, 3000);

  // ---------- YouTube player ----------
  let apiPromise = null;
  function loadApi() {
    if (window.YT && window.YT.Player) return Promise.resolve();
    if (apiPromise) return apiPromise;
    apiPromise = new Promise((resolve, reject) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { if (prev) prev(); resolve(); };
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.onerror = () => reject(new Error('api'));
      document.head.appendChild(s);
    });
    apiPromise.catch(() => { apiPromise = null; });
    return apiPromise;
  }

  function syncPlayerModes() {
    const m = music();
    const it = currentItem();
    if (!m || !it || it.type !== 'playlist' || !player) {
      return false;
    }
    try {
      if (typeof player.setShuffle === 'function') player.setShuffle(Boolean(m.shuffle));
      if (typeof player.setLoop === 'function') player.setLoop(m.loop === 'all');
      needsModeResync = false;
      return true;
    } catch (e) {
      needsModeResync = true;
      return false;
    }
  }

  function scheduleModeResync(delayMs) {
    clearTimeout(modeResyncTimer);
    modeResyncTimer = setTimeout(() => {
      modeResyncTimer = null;
      syncPlayerModes();
    }, delayMs || 150);
  }

  function cueSavedTrack() {
    const m = music();
    const it = currentItem();
    if (!m || !it || !player || playerLoadedLibId) return;
    playerLoadedLibId = it.id;
    hasPlayedCurrent = false;
    const startSec = Math.max(0, Math.floor(m.currentTime || 0));
    try {
      if (it.type === 'playlist') {
        let idx = m.currentIndex || 0;
        if (m.currentVid && Array.isArray(it.items)) {
          const found = it.items.findIndex(t => t.vid === m.currentVid);
          if (found >= 0) idx = found;
        }
        activePlaylistIndex = idx;
        needsModeResync = true;
        player.cuePlaylist({ list: it.ytId, listType: 'playlist', index: idx, startSeconds: startSec });
        syncPlayerModes();
        scheduleModeResync(150);
      } else {
        player.cueVideoById({ videoId: it.ytId, startSeconds: startSec });
      }
      applyVolume();
    } catch (e) {
      needsModeResync = true;
    }
  }

  function ensurePlayer() {
    if (playerReady) return playerReady;
    playerReady = loadApi().then(() => new Promise((resolve) => {
      let host = document.getElementById('yt-player-host');
      if (!host) {
        host = document.createElement('div');
        host.id = 'yt-player-host';
        host.innerHTML = '<div id="yt-player"></div>';
        document.body.appendChild(host);
      }
      player = new YT.Player('yt-player', {
        height: '1', width: '1',
        playerVars: { playsinline: 1, controls: 0, disablekb: 1, rel: 0 },
        events: {
          onReady: () => { applyVolume(); cueSavedTrack(); syncPlayerModes(); resolve(player); },
          onStateChange: onPlayerState,
          onError: onPlayerError
        }
      });
    }));
    playerReady.catch(() => { playerReady = null; });
    return playerReady;
  }

  function onPlayerState(e) {
    const S = YT.PlayerState;
    const m = music();
    const it = currentItem();
    isPlaying = e.data === S.PLAYING || e.data === S.BUFFERING;
    if (e.data === S.CUED) {
      if (it && it.type === 'playlist') {
        syncPlayerModes();
        scheduleModeResync(150);
      }
    } else if (e.data === S.PLAYING) {
      const wasFirstPlay = !hasPlayedCurrent;
      hasPlayedCurrent = true;
      try {
        const data = player.getVideoData ? player.getVideoData() : null;
        if (data && data.title) {
          nowTitle = data.title;
          if (m) m.nowTitle = data.title;
        }
        if (data && data.video_id) {
          if (activeVideoId && activeVideoId !== data.video_id && m) {
            m.currentTime = 0;
          }
          activeVideoId = data.video_id;
          if (m) m.currentVid = data.video_id;
        }
        if (it && it.type === 'playlist' && player.getPlaylistIndex) {
          const pIdx = player.getPlaylistIndex();
          if (pIdx >= 0) {
            activePlaylistIndex = pIdx;
            if (m) m.currentIndex = pIdx;
          }
        }
      } catch (err) { /* ignore */ }
      if (it && it.type === 'playlist' && (wasFirstPlay || needsModeResync)) {
        syncPlayerModes();
        scheduleModeResync(150);
      }
      fillTracksFromPlayer();
      savePlaybackProgress(false);
    } else if (e.data === S.PAUSED) {
      savePlaybackProgress(true);
    } else if (e.data === S.ENDED) {
      onEnded();
    }
    refreshNowPlaying();
    renderPanel();
    if (window.StudyOSFocusExtras?.syncMusicIndicator) window.StudyOSFocusExtras.syncMusicIndicator();
  }

  function onPlayerError() {
    // Video không phát được (bị chặn nhúng / đã xóa) -> bỏ qua
    const it = currentItem();
    if (!it) return;
    if (it.type === 'playlist') { try { player.nextVideo(); } catch (e) { /* ignore */ } }
    else step(1, true);
  }

  function onEnded() {
    const it = currentItem();
    const m = music();
    if (!it || !m || !player) return;
    if (m.loop === 'one') {
      if (it.type === 'playlist') {
        try {
          if (typeof player.setLoop === 'function') player.setLoop(false);
          const curVid = currentVideoId();
          const shifted = Boolean(activeVideoId && curVid && curVid !== activeVideoId);
          if (shifted && activePlaylistIndex >= 0 && typeof player.playVideoAt === 'function') {
            player.playVideoAt(activePlaylistIndex);
          } else if (typeof player.seekTo === 'function' && typeof player.playVideo === 'function') {
            player.seekTo(0, true);
            player.playVideo();
          } else if (activePlaylistIndex >= 0 && typeof player.playVideoAt === 'function') {
            player.playVideoAt(activePlaylistIndex);
          }
        } catch (e) {
          try {
            if (activePlaylistIndex >= 0 && typeof player.playVideoAt === 'function') {
              player.playVideoAt(activePlaylistIndex);
            }
          } catch (e2) { /* ignore */ }
        }
      } else {
        try {
          player.seekTo(0, true);
          player.playVideo();
        } catch (e) { /* ignore */ }
      }
      return;
    }
    if (it.type === 'playlist') return; // playlist tự chuyển bài khi loop === 'all' hoặc 'off'
    step(1, true);
  }

  // ---------- danh sách bài trong playlist ----------
  // Dùng chính player chính để lấy danh sách bài (không tạo player phụ nên tải nhanh hơn)
  const loadingTitles = new Set();
  const expanded = new Set();
  let renderTimer = null;
  const renderSoon = () => { clearTimeout(renderTimer); renderTimer = setTimeout(renderPanel, 500); };

  function fillTracksFromPlayer() {
    const it = currentItem();
    if (!it || it.type !== 'playlist' || !player || !player.getPlaylist) return;
    let ids = [];
    try { ids = player.getPlaylist() || []; } catch (e) { return; }
    if (!ids.length) return;
    if (it.items && it.items.length === ids.length) { fetchTrackTitles(it); return; }
    const old = new Map((it.items || []).map(x => [x.vid, x.title]));
    it.items = ids.map(v => ({ vid: v, title: old.get(v) || '' }));
    persist();
    fetchTrackTitles(it);
    renderSoon();
  }
  function ensureTracks(it) {
    if (it.type !== 'playlist') return;
    if (it.items && it.items.length) fetchTrackTitles(it);
    else if (it.id === music().currentLibId) fillTracksFromPlayer();
  }
  async function fetchTrackTitles(it) {
    const todo = (it.items || []).filter(x => !x.title && !loadingTitles.has(x.vid));
    if (!todo.length) return;
    todo.forEach(x => loadingTitles.add(x.vid));
    let idx = 0;
    const worker = async () => {
      while (idx < todo.length) {
        const x = todo[idx++];
        try { x.title = await fetchTitle({ type: 'video', ytId: x.vid }); }
        catch (e) { x.title = 'Video không khả dụng'; }
        loadingTitles.delete(x.vid);
        renderSoon();
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    persist();
  }
  function currentVideoId() {
    try { return player && player.getVideoData ? player.getVideoData().video_id : ''; } catch (e) { return ''; }
  }

  // ---------- phát ----------
  async function playItem(id, index, startSeconds) {
    const m = music();
    const it = m.library.find(x => x.id === id);
    if (!it) return;
    const startSec = Math.max(0, Math.floor(startSeconds || 0));
    const idx = index || 0;
    m.currentLibId = id;
    m.currentIndex = idx;
    m.currentTime = startSec;
    if (startSec === 0) {
      m.currentDuration = 0;
      m.currentVid = '';
      activeVideoId = '';
    }
    activePlaylistIndex = idx;
    hasPlayedCurrent = false;
    nowTitle = (startSec > 0 && m.nowTitle) ? m.nowTitle : (it.title || '');
    m.nowTitle = nowTitle;
    persist();
    setMsg('Đang tải...', true);
    renderPanel();
    try {
      await ensurePlayer();
    } catch (e) {
      setMsg('Không tải được trình phát YouTube. Kiểm tra kết nối mạng hoặc trình chặn quảng cáo.', false);
      return;
    }
    playerLoadedLibId = id;
    if (it.type === 'playlist') {
      needsModeResync = true;
      player.loadPlaylist({ list: it.ytId, listType: 'playlist', index: idx, startSeconds: startSec });
      syncPlayerModes();
      scheduleModeResync(150);
    } else {
      player.loadVideoById({ videoId: it.ytId, startSeconds: startSec });
    }
    applyVolume();
    setMsg('', true);
  }

  function step(dir, auto) {
    const m = music();
    const it = currentItem();
    if (!m.library.length) return;
    if (it && it.type === 'playlist' && player && typeof player.nextVideo === 'function') {
      m.currentTime = 0;
      hasPlayedCurrent = false;
      dir > 0 ? player.nextVideo() : player.previousVideo();
      return;
    }
    let idx = m.library.findIndex(x => x.id === m.currentLibId);
    if (m.shuffle && m.library.length > 1) {
      let n; do { n = Math.floor(Math.random() * m.library.length); } while (n === idx);
      idx = n;
    } else {
      idx += dir;
      if (idx >= m.library.length || idx < 0) {
        if (auto && m.loop === 'off') { isPlaying = false; try { player.stopVideo(); } catch (e) { /* ignore */ } refreshNowPlaying(); renderPanel(); return; }
        idx = (idx + m.library.length) % m.library.length;
      }
    }
    playItem(m.library[idx].id, 0, 0);
  }

  function togglePlay() {
    const m = music();
    if (!m.library.length) { setMsg('Hãy dán một link YouTube để thêm nhạc trước.', false); renderPanel(); return; }
    const cur = currentItem();
    if (!cur) { playItem(m.library[0].id, 0, 0); return; }
    if (!player || playerLoadedLibId !== cur.id) {
      let resumeIdx = m.currentIndex || 0;
      if (cur.type === 'playlist' && m.currentVid && Array.isArray(cur.items)) {
        const found = cur.items.findIndex(t => t.vid === m.currentVid);
        if (found >= 0) resumeIdx = found;
      }
      playItem(cur.id, resumeIdx, m.currentTime || 0);
      return;
    }
    if (isPlaying) player.pauseVideo(); else player.playVideo();
  }

  // ---------- thêm / xóa ----------
  async function addLink(raw) {
    const m = music();
    const parsed = parseLink(raw);
    if (!parsed) { setMsg('Link không hợp lệ. Hãy dán link video hoặc playlist YouTube.', false); renderPanel(); return; }
    if (parsed.type === 'mix') { setMsg('Đây là danh sách "Mix" tự động của YouTube nên không phát được. Hãy dùng playlist của bạn.', false); renderPanel(); return; }
    if (m.library.some(x => x.ytId === parsed.ytId)) { setMsg('Mục này đã có trong danh sách.', false); renderPanel(); return; }
    setMsg('Đang kiểm tra link...', true);
    renderPanel();
    let title = '';
    try {
      title = await fetchTitle(parsed);
    } catch (e) {
      if (e && /^http/.test(e.message)) {
        setMsg(parsed.type === 'playlist'
          ? 'Không đọc được playlist. Hãy đặt playlist ở chế độ "Công khai" hoặc "Không công khai" rồi thử lại.'
          : 'Không đọc được video này (có thể bị riêng tư, đã xóa hoặc cấm nhúng).', false);
        renderPanel();
        return;
      }
      // lỗi mạng/CORS: vẫn cho thêm, tên sẽ cập nhật khi phát
    }
    const item = { id: uid(), type: parsed.type, ytId: parsed.ytId, title: title || (parsed.type === 'playlist' ? 'Playlist YouTube' : 'Video YouTube') };
    m.library.push(item);
    persist();
    setMsg('Đã thêm: ' + item.title, true);
    renderPanel();
    if (item.type === 'playlist') ensureTracks(item);
    if (!isPlaying) playItem(item.id);
  }

  let pendingDelete = null;
  function confirmHtml() {
    const x = music().library.find(i => i.id === pendingDelete);
    if (!x) { pendingDelete = null; return ''; }
    const extra = x.type === 'playlist' && x.items && x.items.length ? ` (${x.items.length} bài)` : '';
    return `<div class="music-confirm" data-cf-bg><div class="music-confirm-box">
      <div class="music-confirm-t">Xóa ${x.type === 'playlist' ? 'playlist' : 'video'} này?</div>
      <div class="music-confirm-n">${esc(x.title)}${extra}</div>
      <div class="music-confirm-b"><button id="music-cf-cancel">Hủy</button><button id="music-cf-ok" class="danger">Xóa</button></div>
    </div></div>`;
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && pendingDelete) { pendingDelete = null; renderPanel(); }
  });

  function removeItem(id) {
    const m = music();
    const wasCurrent = m.currentLibId === id;
    m.library = m.library.filter(x => x.id !== id);
    if (wasCurrent) {
      m.currentLibId = null;
      m.currentIndex = 0;
      m.currentVid = '';
      m.currentTime = 0;
      m.currentDuration = 0;
      m.nowTitle = '';
      playerLoadedLibId = null;
      hasPlayedCurrent = false;
      activeVideoId = '';
      nowTitle = '';
      isPlaying = false;
      try { player && player.stopVideo(); } catch (e) { /* ignore */ }
    }
    persist();
    refreshNowPlaying();
    renderPanel();
  }

  // ---------- giao diện ----------
  function setMsg(text, ok) { msg = { text, ok }; }

  const IC = {
    shuffle: '<svg viewBox="0 0 24 24"><path d="M16 3h5v5"/><path d="M4 20 21 3"/><path d="M21 16v5h-5"/><path d="M15 15l6 6"/><path d="M4 4l5 5"/></svg>',
    prev: '<svg viewBox="0 0 24 24"><polygon points="19 20 9 12 19 4 19 20" fill="currentColor"/><line x1="5" y1="19" x2="5" y2="5"/></svg>',
    next: '<svg viewBox="0 0 24 24"><polygon points="5 4 15 12 5 20 5 4" fill="currentColor"/><line x1="19" y1="5" x2="19" y2="19"/></svg>',
    play: '<svg viewBox="0 0 24 24"><polygon points="6 4 20 12 6 20 6 4" fill="currentColor"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor"/><rect x="14" y="4" width="4" height="16" rx="1" fill="currentColor"/></svg>',
    loop: '<svg viewBox="0 0 24 24"><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>',
    loopOne: '<svg viewBox="0 0 24 24"><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/><path d="M11 10h1v4"/></svg>',
    vol: '<svg viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/></svg>',
    mute: '<svg viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>',
    chevron: '<svg viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9"/></svg>'
  };

  function trackListHtml(x, curVid) {
    if (!expanded.has(x.id)) return '';
    if (!x.items || !x.items.length) return '<div class="music-tracks"><div class="music-empty">Phát playlist này để hiện danh sách bài.</div></div>';
    const rows = x.items.map((t, i) => `
      <div class="music-track ${t.vid === curVid && x.id === music().currentLibId ? 'active' : ''}" data-track="${x.id}" data-idx="${i}">
        <span class="n">${i + 1}</span>
        <span class="t">${esc(t.title || 'Đang tải tên...')}</span>
      </div>`).join('');
    return `<div class="music-tracks" data-tracks="${x.id}">${rows}</div>`;
  }

  function switchMusicTab(nextTab) {
    activeTab = nextTab === 'ambient' ? 'ambient' : 'youtube';
    if (!panelEl) return;
    panelEl.querySelectorAll('.pomo-music-tab-btn').forEach(btn => {
      const isAct = btn.dataset.musicTab === activeTab;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
    });
    const ytPane = panelEl.querySelector('#music-tab-youtube');
    const ambPane = panelEl.querySelector('#music-tab-ambient');
    if (ytPane) ytPane.classList.toggle('hidden', activeTab !== 'youtube');
    if (ambPane) {
      ambPane.classList.toggle('hidden', activeTab !== 'ambient');
      if (activeTab === 'ambient' && !ambPane.children.length && window.StudyOSFocusExtras?.renderAmbientTabHtml) {
        window.StudyOSFocusExtras.renderAmbientTabHtml(ambPane);
      }
    }
    if (window.StudyOSMotion?.refreshAllSlidingPills) {
      requestAnimationFrame(() => window.StudyOSMotion.refreshAllSlidingPills(false));
    }
    positionPanel();
  }

  function computeLibRenderSig(m, curVid) {
    const itemsSig = m.library.map(x => {
      const isExp = expanded.has(x.id) ? 1 : 0;
      const trackSig = isExp && x.items
        ? x.items.map(t => `${t.vid}:${t.title || ''}`).join(',')
        : (x.items ? x.items.length : 0);
      return `${x.id}|${x.type}|${x.title}|${x.id === m.currentLibId ? 1 : 0}|${isExp}|${trackSig}`;
    }).join(';;');
    return `${curVid || ''}||${m.currentLibId || ''}||${itemsSig}`;
  }

  function ensurePanelSkeleton(ytPane) {
    if (panelSkeletonReady && ytPane.querySelector('.music-bar')) return;
    ytPane.innerHTML = `
      <div class="music-add">
        <input id="music-url" type="text" placeholder="Dán link video / playlist YouTube..." value="" />
        <button id="music-add-btn" type="button">Thêm</button>
      </div>
      <div class="music-msg"></div>
      <div class="music-now"><span class="music-now-title">Chưa chọn bài nào</span><small class="music-now-sub"></small></div>
      <div class="music-bar">
        <button id="music-shuffle" type="button" title="Ngẫu nhiên: Tắt" aria-label="Ngẫu nhiên: Tắt" aria-pressed="false">${IC.shuffle}</button>
        <button id="music-prev" type="button" title="Bài trước" aria-label="Bài trước">${IC.prev}</button>
        <button id="music-play" type="button" class="main" title="Phát / Tạm dừng" aria-label="Phát">${IC.play}</button>
        <button id="music-next" type="button" title="Bài sau" aria-label="Bài sau">${IC.next}</button>
        <button id="music-loop" type="button" title="Lặp tất cả" aria-label="Lặp tất cả" data-loop-mode="all">${IC.loop}</button>
      </div>
      <div class="music-seek"><span id="music-cur">0:00</span><input id="music-seek" type="range" min="0" max="0" value="0" step="1" disabled /><span id="music-dur">--:--</span></div>
      <div class="music-vol"><button id="music-mute" type="button" title="Tắt / bật tiếng" aria-label="Tắt tiếng">${IC.vol}</button><input id="music-volume" type="range" min="0" max="100" value="60" /><span id="music-vol-label">60%</span></div>
      <div class="music-lib"></div>
    `;

    const input = ytPane.querySelector('#music-url');
    const doAdd = () => { const v = input.value; input.value = ''; addLink(v); };
    ytPane.querySelector('#music-add-btn').onclick = doAdd;
    input.onkeydown = (e) => { if (e.key === 'Enter') doAdd(); e.stopPropagation(); };

    ytPane.querySelector('#music-play').onclick = togglePlay;
    ytPane.querySelector('#music-next').onclick = () => step(1, false);
    ytPane.querySelector('#music-prev').onclick = () => step(-1, false);

    ytPane.querySelector('#music-shuffle').onclick = () => {
      const m = music();
      if (!m) return;
      m.shuffle = !m.shuffle;
      needsModeResync = true;
      updateControlsInPlace(ytPane);
      persist();
      syncPlayerModes();
    };

    ytPane.querySelector('#music-loop').onclick = () => {
      const m = music();
      if (!m) return;
      m.loop = m.loop === 'all' ? 'one' : m.loop === 'one' ? 'off' : 'all';
      needsModeResync = true;
      updateControlsInPlace(ytPane);
      persist();
      syncPlayerModes();
    };

    const seek = ytPane.querySelector('#music-seek');
    seek.oninput = () => {
      seeking = true;
      const curEl = ytPane.querySelector('#music-cur');
      if (curEl) curEl.textContent = fmtTime(Number(seek.value));
    };
    seek.onchange = () => {
      const m = music();
      const targetSec = Number(seek.value);
      try { if (player && player.seekTo) player.seekTo(targetSec, true); } catch (e) { /* ignore */ }
      if (m) m.currentTime = Math.max(0, Math.floor(targetSec || 0));
      persist();
      seeking = false;
    };

    ytPane.querySelector('#music-mute').onclick = () => {
      const m = music();
      if (!m) return;
      m.muted = !m.muted;
      applyVolume();
      updateControlsInPlace(ytPane);
      persist();
    };

    ytPane.querySelector('#music-volume').oninput = (e) => {
      const m = music();
      if (!m) return;
      m.volume = Number(e.target.value);
      if (m.muted) {
        m.muted = false;
      }
      applyVolume();
      updateControlsInPlace(ytPane);
      persist();
    };

    panelSkeletonReady = true;
    lastLibRenderSig = '';
    lastConfirmSig = '';
  }

  function updateControlsInPlace(ytPane) {
    if (!ytPane) return;
    const m = music();
    if (!m) return;
    const it = currentItem();
    const curVid = currentVideoId() || m.currentVid || '';

    const msgEl = ytPane.querySelector('.music-msg');
    if (msgEl) {
      msgEl.className = 'music-msg' + (msg.ok ? ' ok' : '');
      if (msgEl.textContent !== msg.text) msgEl.textContent = msg.text;
    }

    let pos = '';
    if (it && it.type === 'playlist' && it.items && it.items.length) {
      const i = it.items.findIndex(t => t.vid === curVid);
      if (i >= 0) pos = ` · ${i + 1}/${it.items.length}`;
    }
    const nowTitleEl = ytPane.querySelector('.music-now-title');
    const nowSubEl = ytPane.querySelector('.music-now-sub');
    const desiredTitle = it ? (nowTitle || it.title) : 'Chưa chọn bài nào';
    const desiredSub = it ? ((isPlaying ? 'Đang phát' : 'Tạm dừng') + pos) : '';
    if (nowTitleEl && nowTitleEl.textContent !== desiredTitle) nowTitleEl.textContent = desiredTitle;
    if (nowSubEl && nowSubEl.textContent !== desiredSub) nowSubEl.textContent = desiredSub;

    const playBtn = ytPane.querySelector('#music-play');
    if (playBtn) {
      const playKey = isPlaying ? 'pause' : 'play';
      if (playBtn.dataset.icon !== playKey) {
        playBtn.innerHTML = isPlaying ? IC.pause : IC.play;
        playBtn.dataset.icon = playKey;
      }
      const playLbl = isPlaying ? 'Tạm dừng' : 'Phát';
      playBtn.setAttribute('aria-label', playLbl);
      playBtn.title = 'Phát / Tạm dừng';
    }

    const shuffleBtn = ytPane.querySelector('#music-shuffle');
    if (shuffleBtn) {
      const shufOn = Boolean(m.shuffle);
      const shufLabel = shufOn ? 'Ngẫu nhiên: Bật' : 'Ngẫu nhiên: Tắt';
      shuffleBtn.classList.toggle('on', shufOn);
      shuffleBtn.title = shufLabel;
      shuffleBtn.setAttribute('aria-label', shufLabel);
      shuffleBtn.setAttribute('aria-pressed', shufOn ? 'true' : 'false');
    }

    const loopBtn = ytPane.querySelector('#music-loop');
    if (loopBtn) {
      const loopMode = m.loop === 'one' ? 'one' : m.loop === 'off' ? 'off' : 'all';
      const loopLabel = loopMode === 'all' ? 'Lặp tất cả' : loopMode === 'one' ? 'Lặp 1 bài' : 'Tắt lặp';
      const loopIconKey = loopMode === 'one' ? 'loopOne' : 'loop';
      loopBtn.classList.toggle('on', loopMode !== 'off');
      if (loopBtn.dataset.icon !== loopIconKey) {
        loopBtn.innerHTML = loopMode === 'one' ? IC.loopOne : IC.loop;
        loopBtn.dataset.icon = loopIconKey;
      }
      loopBtn.dataset.loopMode = loopMode;
      loopBtn.title = loopLabel;
      loopBtn.setAttribute('aria-label', loopLabel);
      loopBtn.setAttribute('aria-pressed', loopMode !== 'off' ? 'true' : 'false');
    }

    const muteBtn = ytPane.querySelector('#music-mute');
    if (muteBtn) {
      const muted = Boolean(m.muted);
      const muteKey = muted ? 'mute' : 'vol';
      muteBtn.classList.toggle('muted', muted);
      if (muteBtn.dataset.icon !== muteKey) {
        muteBtn.innerHTML = muted ? IC.mute : IC.vol;
        muteBtn.dataset.icon = muteKey;
      }
      muteBtn.setAttribute('aria-label', muted ? 'Bật tiếng' : 'Tắt tiếng');
    }

    const volInput = ytPane.querySelector('#music-volume');
    if (volInput && document.activeElement !== volInput && String(volInput.value) !== String(m.volume)) {
      volInput.value = String(m.volume);
    }
    const volLabel = ytPane.querySelector('#music-vol-label');
    const volText = m.volume + '%';
    if (volLabel && volLabel.textContent !== volText) volLabel.textContent = volText;
  }

  function bindLibraryItems(libEl) {
    if (!libEl) return;
    libEl.querySelectorAll('[data-play]').forEach(el => {
      el.onclick = (e) => {
        if (e.target.closest('[data-del]') || e.target.closest('[data-expand]')) return;
        playItem(el.dataset.play, 0, 0);
      };
    });
    libEl.querySelectorAll('[data-del]').forEach(el => {
      el.onclick = (e) => { e.stopPropagation(); pendingDelete = el.dataset.del; renderPanel(); };
    });
    libEl.querySelectorAll('[data-expand]').forEach(el => {
      el.onclick = (e) => {
        e.stopPropagation();
        const m = music();
        const id = el.dataset.expand;
        if (expanded.has(id)) expanded.delete(id);
        else {
          expanded.add(id);
          const it = m && m.library.find(x => x.id === id);
          if (it) ensureTracks(it);
        }
        renderPanel();
      };
    });
    libEl.querySelectorAll('[data-track]').forEach(el => {
      el.onclick = () => {
        const m = music();
        if (!m) return;
        const id = el.dataset.track;
        const idx = Number(el.dataset.idx);
        const it = m.library.find(x => x.id === id);
        if (!it) return;
        if (m.currentLibId === id && player && player.playVideoAt && it.items) {
          // đang ở đúng playlist: phát bài này (index theo thứ tự hiện tại của player)
          const ids = (player.getPlaylist && player.getPlaylist()) || [];
          const pi = ids.indexOf(it.items[idx].vid);
          if (pi >= 0) {
            m.currentTime = 0;
            activePlaylistIndex = pi;
            hasPlayedCurrent = false;
            player.playVideoAt(pi);
            return;
          }
        }
        playItem(id, idx, 0);
      };
    });
  }

  function updateConfirmHost() {
    if (!panelEl) return;
    const confirmHost = panelEl.querySelector('#music-confirm-host');
    if (!confirmHost) return;
    const sig = pendingDelete || '';
    if (sig === lastConfirmSig) return;
    lastConfirmSig = sig;
    confirmHost.innerHTML = pendingDelete ? confirmHtml() : '';
    const okBtn = confirmHost.querySelector('#music-cf-ok');
    if (okBtn) {
      confirmHost.querySelector('#music-cf-cancel').onclick = () => { pendingDelete = null; renderPanel(); };
      confirmHost.querySelector('[data-cf-bg]').onclick = (e) => { if (e.target.hasAttribute('data-cf-bg')) { pendingDelete = null; renderPanel(); } };
      okBtn.onclick = () => { const id = pendingDelete; pendingDelete = null; removeItem(id); };
    }
  }

  function renderPanel() {
    if (!panelEl) return;
    const ytPane = panelEl.querySelector('#music-tab-youtube');
    if (!ytPane) return;
    const m = music();
    if (!m) return;
    const curVid = currentVideoId() || m.currentVid || '';

    ensurePanelSkeleton(ytPane);
    updateControlsInPlace(ytPane);
    updateConfirmHost();

    const libEl = ytPane.querySelector('.music-lib');
    if (libEl) {
      const libSig = computeLibRenderSig(m, curVid);
      if (libSig !== lastLibRenderSig) {
        const libScroll = libEl.scrollTop || 0;
        lastLibRenderSig = libSig;
        libEl.innerHTML = m.library.length
          ? m.library.map(x => `
              <div class="music-group">
                <div class="music-item ${x.id === m.currentLibId ? 'active' : ''}" data-play="${x.id}">
                  <span class="t" title="${esc(x.title)}">${esc(x.title)}</span>
                  <span class="k">${x.type === 'playlist' ? (x.items && x.items.length ? x.items.length + ' bài' : 'Playlist') : 'Video'}</span>
                  ${x.type === 'playlist' ? `<button type="button" class="x chev ${expanded.has(x.id) ? 'open' : ''}" data-expand="${x.id}" title="Xem danh sách bài">${IC.chevron}</button>` : ''}
                  <button type="button" class="x" data-del="${x.id}" title="Xóa">✕</button>
                </div>
                ${x.type === 'playlist' ? trackListHtml(x, curVid) : ''}
              </div>`).join('')
          : '<div class="music-empty">Chưa có nhạc. Dán link YouTube ở trên để thêm.</div>';
        libEl.scrollTop = libScroll;
        bindLibraryItems(libEl);
      }
    }

    updateTimeline();
  }

  function positionPanel() {
    if (!panelEl || !anchorBtn) return;
    const r = anchorBtn.getBoundingClientRect();
    const w = panelEl.offsetWidth || 400;
    let left = Math.min(Math.max(8, r.left), window.innerWidth - w - 8);
    panelEl.style.left = left + 'px';
    panelEl.style.bottom = Math.max(8, window.innerHeight - r.top + 10) + 'px';
  }

  function onDocClick(e) {
    if (!panelEl) return;
    // phần tử vừa bị render lại (đã gỡ khỏi DOM) thì không tính là click ra ngoài
    if (!e.target.isConnected) return;
    if (panelEl.contains(e.target) || (anchorBtn && anchorBtn.contains(e.target))) return;
    closePanel();
  }

  function openPanel(btn) {
    anchorBtn = btn;
    if (!panelEl) {
      panelSkeletonReady = false;
      lastLibRenderSig = '';
      lastConfirmSig = '';
      panelEl = document.createElement('div');
      panelEl.className = 'music-panel pomo-music-popover';
      panelEl.innerHTML = `
        <h3><span>Nhạc & Âm thanh</span><button type="button" class="btn-icon" data-close title="Đóng" aria-label="Đóng">✕</button></h3>
        <div class="pomo-music-tabs" id="pomo-music-tabs" role="tablist">
          <button type="button" class="pomo-music-tab-btn ${activeTab === 'youtube' ? 'active' : ''}" data-music-tab="youtube" role="tab" aria-selected="${activeTab === 'youtube'}">▶ YouTube</button>
          <button type="button" class="pomo-music-tab-btn ${activeTab === 'ambient' ? 'active' : ''}" data-music-tab="ambient" role="tab" aria-selected="${activeTab === 'ambient'}">🌧 Âm thanh nền</button>
        </div>
        <div class="pomo-music-tab-pane ${activeTab === 'youtube' ? '' : 'hidden'}" id="music-tab-youtube"></div>
        <div class="pomo-music-tab-pane ${activeTab === 'ambient' ? '' : 'hidden'}" id="music-tab-ambient"></div>
        <div id="music-confirm-host"></div>
      `;
      panelEl.addEventListener('click', (e) => e.stopPropagation());
      panelEl.querySelector('[data-close]').onclick = closePanel;
      panelEl.querySelectorAll('[data-music-tab]').forEach(tabBtn => {
        tabBtn.onclick = () => switchMusicTab(tabBtn.dataset.musicTab);
      });
      document.body.appendChild(panelEl);
      if (window.StudyOSMotion?.initSlidingPills) {
        window.StudyOSMotion.initSlidingPills(panelEl.querySelector('#pomo-music-tabs'), '.pomo-music-tab-btn');
      }
      const ambPane = panelEl.querySelector('#music-tab-ambient');
      if (ambPane && window.StudyOSFocusExtras?.renderAmbientTabHtml) {
        window.StudyOSFocusExtras.renderAmbientTabHtml(ambPane);
      }
      setTimeout(() => document.addEventListener('click', onDocClick), 0);
      window.addEventListener('resize', positionPanel);
    }
    music().library.forEach(x => { if (x.type === 'playlist' && x.items && x.items.some(t => !t.title)) fetchTrackTitles(x); });
    renderPanel();
    positionPanel();
    if (window.StudyOSMotion?.refreshAllSlidingPills) {
      requestAnimationFrame(() => window.StudyOSMotion.refreshAllSlidingPills(true));
    }
  }

  function closePanel() {
    if (!panelEl) return;
    const closingEl = panelEl;
    panelEl = null;
    panelSkeletonReady = false;
    lastLibRenderSig = '';
    lastConfirmSig = '';
    document.removeEventListener('click', onDocClick);
    window.removeEventListener('resize', positionPanel);
    if (window.StudyOSMotion?.animateRemove) {
      window.StudyOSMotion.animateRemove(closingEl, { durationMs: 150 });
    } else {
      closingEl.remove();
    }
  }

  function toggle(btn) { panelEl ? closePanel() : openPanel(btn); }

  function toggleMute() {
    const m = music();
    if (!m) return false;
    m.muted = !m.muted;
    applyVolume();
    persist();
    renderPanel();
    return Boolean(m.muted);
  }

  // ---------- dòng chữ chạy ở đáy ----------
  function refreshNowPlaying() {
    const box = document.getElementById('pomo-now-playing');
    const txt = document.getElementById('pomo-now-text');
    if (!box || !txt) return;
    const it = currentItem();
    const title = nowTitle || (it && it.title) || '';
    const shown = title ? '♪  ' + title + '      ♪  ' + title : '';
    if (txt.dataset.shown !== shown) { txt.textContent = shown; txt.dataset.shown = shown; }
    box.classList.toggle('playing', isPlaying && !!title);
  }

  setInterval(refreshNowPlaying, 1000);
  window.addEventListener('pomo:zen', refreshNowPlaying);
  window.addEventListener('pagehide', () => savePlaybackProgress(true));
  window.addEventListener('beforeunload', () => savePlaybackProgress(false));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') savePlaybackProgress(true);
  });

  // Tải sẵn YouTube player lúc rảnh để bấm phát là có tiếng nhanh
  const preload = () => { if (music() && music().library.length) ensurePlayer().catch(() => {}); };
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1500));
  window.addEventListener('load', () => idle(() => setTimeout(preload, 1000)));

  window.StudyMusic = {
    toggle,
    closePanel,
    switchTab: switchMusicTab,
    isPlaying: () => isPlaying,
    isAudioPlaying: () => isPlaying || Boolean(window.StudyOSFocusExtras?.isAmbientPlaying?.()),
    isMuted: () => Boolean(music()?.muted),
    toggleMute,
    nowTitle: () => nowTitle
  };
})();
