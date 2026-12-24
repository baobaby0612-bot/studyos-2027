/* ============================================================================
   StudyOS 2027 — Dynamic Resource Hub Manager & Bookmarklet 1-Click Clip (A2)
============================================================================ */
(function () {
  const RES_COLORS = [
    '#f28b82', // HSG / Đỏ pastel
    '#8ab4f8', // Toán / Xanh dương
    '#81c995', // Hóa / Xanh lá
    '#fdd663', // Lý / Vàng
    '#9f85f7', // Tím StudyOS
    '#4dd0e1', // Xanh ngọc
    '#f48fb1', // Hồng pastel
    '#ffab91'  // Cam pastel
  ];

  const QUICK_SUBLINK_LABELS = [
    'Web khóa học',
    'Excel bài giảng',
    'Thời khóa biểu',
    'Group Facebook',
    'Google Drive'
  ];

  function getDefaultResources() {
    return [
      {
        id: 'res_hsg_bank',
        name: 'Ngân hàng đề HSG Toán',
        color: '#f28b82',
        type: 'link',
        url: 'https://baobaby0612-bot.github.io/hsg_toan_tphcm/',
        links: []
      },
      {
        id: 'res_toan_te',
        name: 'Toán TE',
        color: '#8ab4f8',
        type: 'group',
        url: '',
        links: [
          {
            id: 'rl_te_web',
            title: 'Web khóa học',
            url: 'https://tenschool.vn/khoa-hoc/2k9-xuat-phat-som-toan-12-khoa-t-nen-tang-thay-do-van-duc-1763948725760#019f453bd02d7ed8832017d263193b1d'
          },
          {
            id: 'rl_te_tkb',
            title: 'Thời khóa biểu',
            url: 'https://docs.google.com/spreadsheets/d/1yATg703dh44yEdDzwPLXQdjq9Ms_nVvHUKr9Ck5HyZM/edit?gid=2044446692#gid=2044446692'
          },
          {
            id: 'rl_te_fb',
            title: 'Group Facebook',
            url: 'https://www.facebook.com/groups/2k9nentang'
          }
        ]
      },
      {
        id: 'res_toan_ns',
        name: 'Toán NS (Web)',
        color: '#8ab4f8',
        type: 'link',
        url: 'https://tenschool.vn/khoa-hoc/2k9-xuat-phat-som-toan-12-khoa-ns-thuc-chien-luyen-de-tong-on-trong-diem-thay-do-van-duc-1773368678540#01a1806f9d327084a32f2770cfb87d9c',
        links: []
      },
      {
        id: 'res_hoa_t',
        name: 'Hóa T',
        color: '#81c995',
        type: 'group',
        url: '',
        links: [
          {
            id: 'rl_ht_web',
            title: 'Web khóa học',
            url: 'https://tenschool.vn/khoa-hoc/2k9-xuat-phat-som-hoa-12-khoa-t-nen-tang-thay-pham-van-trong-1763948804992#019f453bd06c7f37812a2f420cbbfe93'
          },
          {
            id: 'rl_ht_xls',
            title: 'Excel bài giảng',
            url: 'https://docs.google.com/spreadsheets/d/1GQR1BFUPQpdZvMfwrh3sRWW69XplZuIpfrU0ZpFPW4E/htmlview?ouid=100902022268335599832&usp=sheets_home&ths=true&pru=AAABoM6BUz8*E93BHbUz-dNiPa6KpTTshw'
          },
          {
            id: 'rl_ht_fb',
            title: 'Group Facebook',
            url: 'https://www.facebook.com/groups/24553101114302935'
          }
        ]
      },
      {
        id: 'res_hoa_en',
        name: 'Hóa EN',
        color: '#81c995',
        type: 'group',
        url: '',
        links: [
          {
            id: 'rl_hen_web',
            title: 'Web khóa học',
            url: 'https://tenschool.vn/khoa-hoc/2k9-hoa-12-khoa-en-thuc-chien-luyen-de-tong-on-trong-diem-thay-pham-van-trong-1793071079672#01a10cb70e7f7c0b89569bc23364e84e'
          },
          {
            id: 'rl_hen_xls',
            title: 'Excel bài giảng',
            url: 'https://docs.google.com/spreadsheets/d/15le12uGpocI2Hnqmg56wI5omZlRuD1fzRflsw-s7qnI/edit?gid=0#gid=0'
          },
          {
            id: 'rl_hen_fb',
            title: 'Group Facebook',
            url: 'https://www.facebook.com/groups/1873302866891976'
          }
        ]
      },
      {
        id: 'res_ly_map',
        name: 'Lý (Mapstudy)',
        color: '#fdd663',
        type: 'group',
        url: '',
        links: [
          {
            id: 'rl_ly_web',
            title: 'Web khóa học',
            url: 'https://mapstudy.edu.vn/ca-nhan/khoa-hoc'
          },
          {
            id: 'rl_ly_fb',
            title: 'Group Facebook',
            url: 'https://www.facebook.com/groups/1254602582386835'
          }
        ]
      }
    ];
  }

  let activeManageTab = 'list';
  let draftSublinks = [];
  let selectedColor = RES_COLORS[1];
  let selectedType = 'link';
  let quickClipState = {
    title: '',
    url: '',
    note: '',
    subject: 'toan',
    links: [],
    action: 'task',
    resColor: RES_COLORS[4]
  };

  function safeId(prefix) {
    if (typeof uid === 'function') return prefix + '_' + uid();
    return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
  }

  function ensureResourcesState() {
    if (typeof state === 'undefined' || !state) return;
    if (!Array.isArray(state.resources)) {
      state.resources = getDefaultResources();
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {}
    }
  }

  // ================= 1. RENDER SIDEBAR RESOURCE HUB =================
  function renderResourceHub() {
    ensureResourcesState();
    const container = document.getElementById('resource-hub-list');
    if (!container) return;

    const openIds = new Set();
    container.querySelectorAll('details.res-group[open]').forEach(el => {
      if (el.dataset.resId) openIds.add(el.dataset.resId);
    });

    const list = Array.isArray(state.resources) ? state.resources : [];
    if (!list.length) {
      container.innerHTML = `
        <div class="res-empty-hint">
          Chưa có tài nguyên nào.
          <button type="button" class="res-empty-btn" id="btn-res-empty-add">+ Thêm ngay</button>
        </div>`;
      const addBtn = document.getElementById('btn-res-empty-add');
      if (addBtn) addBtn.addEventListener('click', () => openResourceModal('list'));
      return;
    }

    container.innerHTML = list.map(item => {
      const color = escapeHtml(item.color || '#9f85f7');
      const name = escapeHtml(item.name || 'Tài nguyên');
      if (item.type === 'group') {
        const isOpen = openIds.has(item.id) ? ' open' : '';
        const links = Array.isArray(item.links) ? item.links : [];
        const linksHtml = links.length
          ? links.map(l => {
              const safeUrl = escapeHtml(normalizeUrl(l.url || ''));
              const title = escapeHtml(l.title || l.url || 'Liên kết');
              if (!safeUrl) return '';
              return `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer">${title} ↗</a>`;
            }).join('')
          : `<div class="res-sublink-empty">Chưa có link con</div>`;

        return `
          <details class="res-group" data-res-id="${escapeHtml(item.id)}"${isOpen}>
            <summary class="res-summary" style="--res-color:${color}">
              <span class="res-name">${name}</span>
              <span class="res-chevron">▾</span>
            </summary>
            <div class="res-sublinks">${linksHtml}</div>
          </details>`;
      }

      const safeUrl = escapeHtml(normalizeUrl(item.url || ''));
      return `
        <a class="res-direct-link" style="--res-color:${color}" href="${safeUrl || '#'}" target="_blank" rel="noopener noreferrer">
          <span class="res-name">${name}</span>
          <span class="res-arrow">↗</span>
        </a>`;
    }).join('');
  }

  // Helper dùng chung cho các Phase sau
  function getResourceLinksFlat() {
    ensureResourcesState();
    const out = [];
    (state.resources || []).forEach(item => {
      const color = item.color || '#9f85f7';
      if (item.type === 'group') {
        (item.links || []).forEach(l => {
          const url = normalizeUrl(l.url || '');
          if (url) {
            out.push({
              groupName: item.name || '',
              title: l.title || url,
              url,
              color
            });
          }
        });
      } else {
        const url = normalizeUrl(item.url || '');
        if (url) {
          out.push({
            groupName: '',
            title: item.name || url,
            url,
            color
          });
        }
      }
    });
    return out;
  }

  // ================= 2. BOOKMARKLET BUILDER (A2) =================
  function buildBookmarkletCode() {
    const baseUrl = window.location.origin + window.location.pathname;
    const fn = `(function(){try{var base=${JSON.stringify(baseUrl)};var s=(window.getSelection?window.getSelection().toString():'').trim();var t=(s&&s.length<90?s:(document.title||'')).replace(/\\s+/g,' ').trim().slice(0,120);var u=location.href;var n=(s&&s.length>=90?s.slice(0,320):'');var seen={};seen[u]=1;var ls=[];var rx=/(drive\\.google\\.com|docs\\.google\\.com|youtube\\.com|youtu\\.be|\\.pdf(\\?|$))/i;var root=document;try{var sel=window.getSelection();if(sel&&sel.rangeCount&&!sel.isCollapsed){var c=sel.getRangeAt(0).commonAncestorContainer;root=c.nodeType===1?c:c.parentElement||document;}}catch(e){}var as=root.querySelectorAll('a[href]');for(var i=0;i<as.length&&ls.length<3;i++){var h=as[i].href||'';if(!/^https?:\\/\\//i.test(h)||seen[h])continue;if(rx.test(h)){seen[h]=1;ls.push([(as[i].textContent||'Tài liệu').replace(/\\s+/g,' ').trim().slice(0,50),h]);}}var mk=function(arr){var p=new URLSearchParams();p.set('quickAdd','clip');p.set('title',t);p.set('url',u);if(n)p.set('note',n);if(arr.length)p.set('links',JSON.stringify(arr));return base+'?'+p.toString();};var dest=mk(ls);while(dest.length>1800&&ls.length){ls.pop();dest=mk(ls);}if(dest.length>1800){n=n.slice(0,120);dest=mk([]);}window.open(dest,'_blank');}catch(e){alert('Không thể gửi về StudyOS: '+e.message);}})();`;
    return 'javascript:' + encodeURIComponent(fn);
  }

  // ================= 3. MODAL QUẢN LÝ TÀI NGUYÊN & BOOKMARKLET =================
  function injectResourceModal() {
    if (document.getElementById('modal-resources')) return;

    const modal = document.createElement('div');
    modal.id = 'modal-resources';
    modal.className = 'modal-backdrop hidden';
    modal.innerHTML = `
      <div class="modal-box modal-lg res-modal-box">
        <div class="modal-header">
          <div>
            <h2>Quản lý Khóa học & Tài nguyên</h2>
            <div class="res-modal-sub">Tự do thêm, sửa, sắp xếp link học tập và cài Bookmarklet lưu nhanh 1 chạm</div>
          </div>
          <button type="button" class="btn-icon" id="btn-close-res-modal" title="Đóng">✕</button>
        </div>
        <div class="modal-body">
          <div class="res-tab-bar" role="tablist">
            <button type="button" class="res-tab-btn active" data-res-tab="list">📚 Danh sách tài nguyên</button>
            <button type="button" class="res-tab-btn" data-res-tab="bookmarklet">📌 Bookmarklet lưu nhanh (A2)</button>
          </div>

          <!-- TAB 1: DANH SÁCH & FORM -->
          <div id="res-panel-list" class="res-tab-panel">
            <div class="res-manage-section">
              <div class="res-section-head">
                <span class="res-section-title">Các mục trên thanh bên</span>
                <button type="button" class="btn-ghost btn-sm" id="btn-res-reset-default" title="Khôi phục 6 mục ban đầu">↺ Khôi phục mặc định</button>
              </div>
              <div id="res-manage-list" class="res-manage-list"></div>
            </div>

            <form id="form-res-editor" class="res-editor-box">
              <input type="hidden" id="res-edit-id" value="" />
              <div class="res-editor-head">
                <strong id="res-editor-title">+ Thêm tài nguyên mới</strong>
                <button type="button" class="btn-ghost btn-sm hidden" id="btn-res-cancel-edit">Hủy sửa</button>
              </div>

              <div class="form-row-2">
                <div class="form-group">
                  <label for="res-input-name">Tên khóa học / tài nguyên *</label>
                  <input type="text" id="res-input-name" placeholder="VD: Toán TE, Tài liệu Hóa, Drive đề thi..." required />
                </div>
                <div class="form-group">
                  <label>Màu vạch phân loại</label>
                  <div class="res-color-picker" id="res-color-picker"></div>
                </div>
              </div>

              <div class="form-group">
                <label>Kiểu hiển thị</label>
                <div class="res-type-switch" id="res-type-switch">
                  <button type="button" class="res-type-btn active" data-res-type="link">↗ Link mở thẳng</button>
                  <button type="button" class="res-type-btn" data-res-type="group">▾ Nhóm nhiều link</button>
                </div>
              </div>

              <div id="res-single-url-wrap" class="form-group">
                <label for="res-input-url">Đường dẫn (URL) *</label>
                <input type="url" id="res-input-url" placeholder="https://..." />
              </div>

              <div id="res-group-links-wrap" class="res-group-editor hidden">
                <div class="res-section-head">
                  <label style="margin:0;">Danh sách link con trong nhóm</label>
                  <button type="button" class="btn-ghost btn-sm" id="btn-res-add-sublink">+ Thêm link con</button>
                </div>
                <div class="res-quick-chips" id="res-quick-chips">
                  <span class="res-chips-label">Nhãn nhanh:</span>
                  ${QUICK_SUBLINK_LABELS.map(lbl => `<button type="button" class="res-chip-btn" data-chip-label="${escapeHtml(lbl)}">${escapeHtml(lbl)}</button>`).join('')}
                </div>
                <div id="res-sublinks-editor" class="res-sublinks-editor"></div>
              </div>

              <div class="res-editor-actions">
                <button type="submit" class="btn-primary" id="btn-res-save">Lưu tài nguyên</button>
              </div>
            </form>
          </div>

          <!-- TAB 2: BOOKMARKLET (A2) -->
          <div id="res-panel-bookmarklet" class="res-tab-panel hidden">
            <div class="bml-card">
              <div class="bml-hero">
                <div>
                  <div class="bml-title">Lưu nhanh 1 chạm từ web khóa học & Group Facebook</div>
                  <div class="bml-desc">
                    Khi đang xem bài giảng trên TenSchool, Mapstudy, YouTube hay bài đăng lịch học trên Group FB, chỉ cần bấm Bookmarklet để tự lấy tiêu đề, URL và link tài liệu (Drive/PDF/YouTube) gửi thẳng về StudyOS.
                  </div>
                </div>
              </div>

              <div class="bml-actions-row">
                <a id="bookmarklet-drag-btn" class="btn-primary bml-drag-btn" href="#" title="Kéo nút này thả lên thanh Dấu trang (Bookmarks Bar)">📌 Lưu về StudyOS</a>
                <button type="button" class="btn-ghost" id="btn-copy-bookmarklet">📋 Copy mã Bookmarklet</button>
                <button type="button" class="btn-ghost" id="btn-test-quick-clip">⚡ Thử mở Quick-Clip</button>
              </div>

              <div class="bml-steps">
                <div class="bml-step">
                  <span class="bml-step-num">1</span>
                  <div>
                    <strong>Trên máy tính (Chrome / Edge / Cốc Cốc):</strong> Bấm <code>Ctrl + Shift + B</code> để hiện thanh Dấu trang, rồi <strong>kéo thả nút tím "📌 Lưu về StudyOS"</strong> ở trên lên thanh đó.
                  </div>
                </div>
                <div class="bml-step">
                  <span class="bml-step-num">2</span>
                  <div>
                    <strong>Trên điện thoại:</strong> Bấm <em>Copy mã Bookmarklet</em> → tạo một Dấu trang bất kỳ → Sửa dấu trang đó, đặt tên <code>Lưu về StudyOS</code> và dán mã vừa copy vào ô URL.
                  </div>
                </div>
                <div class="bml-step">
                  <span class="bml-step-num">3</span>
                  <div>
                    <strong>Cách dùng:</strong> Mở trang bài học hoặc bôi đen đoạn tên bài cần lưu, sau đó nhấn dấu trang <strong>📌 Lưu về StudyOS</strong> — StudyOS sẽ tự mở sẵn hộp thoại để bạn chọn đưa vào Lịch tuần, Khóa học hoặc Dạng toán nhỏ.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    // Close handlers
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeResourceModal();
    });
    document.getElementById('btn-close-res-modal').addEventListener('click', closeResourceModal);

    // Tab switching
    modal.querySelectorAll('.res-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => switchResourceTab(btn.dataset.resTab));
    });

    // Type switching
    modal.querySelectorAll('.res-type-btn').forEach(btn => {
      btn.addEventListener('click', () => setEditorType(btn.dataset.resType));
    });

    // Quick chips
    document.getElementById('res-quick-chips').addEventListener('click', (e) => {
      const chip = e.target.closest('.res-chip-btn');
      if (!chip) return;
      const label = chip.dataset.chipLabel;
      syncSublinksFromDom();
      const emptyRow = draftSublinks.find(r => !r.title.trim());
      if (emptyRow) {
        emptyRow.title = label;
      } else {
        draftSublinks.push({ id: safeId('rl'), title: label, url: '' });
      }
      renderSublinksEditor();
    });

    // Add sublink button
    document.getElementById('btn-res-add-sublink').addEventListener('click', () => {
      syncSublinksFromDom();
      draftSublinks.push({ id: safeId('rl'), title: '', url: '' });
      renderSublinksEditor();
    });

    // Cancel edit
    document.getElementById('btn-res-cancel-edit').addEventListener('click', () => {
      resetResourceForm();
    });

    // Reset default
    document.getElementById('btn-res-reset-default').addEventListener('click', async () => {
      const ok = await askConfirm({
        title: 'Khôi phục 6 mục tài nguyên mặc định?',
        message: 'Danh sách Khóa học & Tài nguyên hiện tại sẽ được thay bằng 6 mục ban đầu của StudyOS.',
        confirmText: 'Khôi phục',
        danger: true
      });
      if (!ok) return;
      state.resources = getDefaultResources();
      saveState();
      resetResourceForm();
      renderResourceHub();
      renderManageList();
      showToast('Đã khôi phục 6 mục tài nguyên mặc định!');
    });

    // Save form
    document.getElementById('form-res-editor').addEventListener('submit', handleSaveResourceForm);

    // Bookmarklet drag hint & copy
    const dragBtn = document.getElementById('bookmarklet-drag-btn');
    dragBtn.addEventListener('click', (e) => {
      e.preventDefault();
      showToast('Hãy kéo nút này thả lên thanh Dấu trang (Bookmarks Bar) hoặc bấm Copy mã!');
    });

    document.getElementById('btn-copy-bookmarklet').addEventListener('click', async () => {
      const code = buildBookmarkletCode();
      try {
        await navigator.clipboard.writeText(code);
        showToast('Đã copy mã Bookmarklet! Hãy dán vào ô URL của dấu trang mới.');
      } catch {
        const ta = document.createElement('textarea');
        ta.value = code;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try {
          document.execCommand('copy');
          showToast('Đã copy mã Bookmarklet!');
        } catch {
          showToast('Không thể tự động copy, vui lòng kéo nút lên thanh dấu trang.');
        }
        ta.remove();
      }
    });

    document.getElementById('btn-test-quick-clip').addEventListener('click', () => {
      closeResourceModal();
      openQuickClipModal({
        title: 'Bài giảng mẫu — Ôn tập chuyên đề',
        url: window.location.origin + window.location.pathname,
        note: 'Ghi chú thử nghiệm từ Bookmarklet StudyOS',
        links: []
      });
    });

    renderColorPicker('res-color-picker', selectedColor, (c) => {
      selectedColor = c;
    });
  }

  function renderColorPicker(containerId, currentColor, onSelect) {
    const wrap = document.getElementById(containerId);
    if (!wrap) return;
    wrap.innerHTML = RES_COLORS.map(c => `
      <button type="button" class="res-color-dot${c.toLowerCase() === (currentColor || '').toLowerCase() ? ' active' : ''}"
        style="background:${c}" data-color="${c}" title="Chọn màu ${c}" aria-label="Màu ${c}"></button>
    `).join('');

    wrap.onclick = (e) => {
      const btn = e.target.closest('.res-color-dot');
      if (!btn) return;
      const picked = btn.dataset.color;
      wrap.querySelectorAll('.res-color-dot').forEach(b => b.classList.toggle('active', b === btn));
      onSelect(picked);
    };
  }

  function switchResourceTab(tab) {
    activeManageTab = tab;
    const modal = document.getElementById('modal-resources');
    if (!modal) return;
    modal.querySelectorAll('.res-tab-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.resTab === tab);
    });
    document.getElementById('res-panel-list').classList.toggle('hidden', tab !== 'list');
    document.getElementById('res-panel-bookmarklet').classList.toggle('hidden', tab !== 'bookmarklet');

    if (tab === 'bookmarklet') {
      const dragBtn = document.getElementById('bookmarklet-drag-btn');
      if (dragBtn) dragBtn.setAttribute('href', buildBookmarkletCode());
    }
  }

  function setEditorType(type) {
    selectedType = type === 'group' ? 'group' : 'link';
    const modal = document.getElementById('modal-resources');
    if (!modal) return;
    modal.querySelectorAll('.res-type-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.resType === selectedType);
    });
    document.getElementById('res-single-url-wrap').classList.toggle('hidden', selectedType !== 'link');
    document.getElementById('res-group-links-wrap').classList.toggle('hidden', selectedType !== 'group');

    if (selectedType === 'group' && !draftSublinks.length) {
      draftSublinks.push({ id: safeId('rl'), title: 'Web khóa học', url: '' });
      renderSublinksEditor();
    }
  }

  function syncSublinksFromDom() {
    const wrap = document.getElementById('res-sublinks-editor');
    if (!wrap) return;
    const rows = wrap.querySelectorAll('.res-sublink-edit-row');
    if (!rows.length) return;
    draftSublinks = Array.from(rows).map(row => ({
      id: row.dataset.sublinkId || safeId('rl'),
      title: row.querySelector('.sublink-title-input')?.value || '',
      url: row.querySelector('.sublink-url-input')?.value || ''
    }));
  }

  function renderSublinksEditor() {
    const wrap = document.getElementById('res-sublinks-editor');
    if (!wrap) return;
    if (!draftSublinks.length) {
      wrap.innerHTML = `<div class="res-sublink-empty-box">Chưa có link con nào. Nhấn "+ Thêm link con" hoặc chọn nhãn nhanh phía trên.</div>`;
      return;
    }

    wrap.innerHTML = draftSublinks.map((l, idx) => `
      <div class="res-sublink-edit-row" data-sublink-id="${escapeHtml(l.id)}">
        <input type="text" class="sublink-title-input" placeholder="Nhãn (VD: Web khóa học)" value="${escapeHtml(l.title)}" />
        <input type="url" class="sublink-url-input" placeholder="https://..." value="${escapeHtml(l.url)}" />
        <div class="res-sublink-row-btns">
          <button type="button" class="btn-icon btn-xs" data-sub-move="up" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''} title="Lên">▲</button>
          <button type="button" class="btn-icon btn-xs" data-sub-move="down" data-idx="${idx}" ${idx === draftSublinks.length - 1 ? 'disabled' : ''} title="Xuống">▼</button>
          <button type="button" class="btn-icon btn-xs btn-icon-danger" data-sub-del="${idx}" title="Xóa link con">✕</button>
        </div>
      </div>
    `).join('');

    wrap.onclick = (e) => {
      const moveBtn = e.target.closest('[data-sub-move]');
      if (moveBtn) {
        syncSublinksFromDom();
        const idx = Number(moveBtn.dataset.idx);
        const dir = moveBtn.dataset.subMove === 'up' ? -1 : 1;
        const next = idx + dir;
        if (next >= 0 && next < draftSublinks.length) {
          const tmp = draftSublinks[idx];
          draftSublinks[idx] = draftSublinks[next];
          draftSublinks[next] = tmp;
          renderSublinksEditor();
        }
        return;
      }
      const delBtn = e.target.closest('[data-sub-del]');
      if (delBtn) {
        syncSublinksFromDom();
        const idx = Number(delBtn.dataset.subDel);
        draftSublinks.splice(idx, 1);
        renderSublinksEditor();
      }
    };
  }

  function renderManageList() {
    ensureResourcesState();
    const wrap = document.getElementById('res-manage-list');
    if (!wrap) return;
    const list = state.resources || [];
    const editingId = document.getElementById('res-edit-id')?.value || '';

    if (!list.length) {
      wrap.innerHTML = `<div class="res-manage-empty">Chưa có tài nguyên nào. Hãy thêm mới ở khung bên dưới!</div>`;
      return;
    }

    wrap.innerHTML = list.map((item, idx) => {
      const badge = item.type === 'group'
        ? `${(item.links || []).length} link con`
        : 'Link đơn';
      const isEditing = editingId && editingId === item.id;
      return `
        <div class="res-manage-row${isEditing ? ' editing' : ''}" data-res-id="${escapeHtml(item.id)}">
          <span class="res-row-color" style="background:${escapeHtml(item.color || '#9f85f7')}"></span>
          <div class="res-row-info">
            <div class="res-row-name">${escapeHtml(item.name)}</div>
            <span class="res-row-badge">${badge}</span>
          </div>
          <div class="res-row-actions">
            <button type="button" class="btn-icon btn-xs" data-res-move="up" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''} title="Đưa lên">▲</button>
            <button type="button" class="btn-icon btn-xs" data-res-move="down" data-idx="${idx}" ${idx === list.length - 1 ? 'disabled' : ''} title="Đưa xuống">▼</button>
            <button type="button" class="btn-icon btn-xs" data-res-edit="${escapeHtml(item.id)}" title="Chỉnh sửa">✎</button>
            <button type="button" class="btn-icon btn-xs btn-icon-danger" data-res-del="${escapeHtml(item.id)}" title="Xóa">✕</button>
          </div>
        </div>
      `;
    }).join('');

    wrap.onclick = async (e) => {
      const moveBtn = e.target.closest('[data-res-move]');
      if (moveBtn) {
        const idx = Number(moveBtn.dataset.idx);
        const dir = moveBtn.dataset.resMove === 'up' ? -1 : 1;
        const next = idx + dir;
        if (next >= 0 && next < state.resources.length) {
          const tmp = state.resources[idx];
          state.resources[idx] = state.resources[next];
          state.resources[next] = tmp;
          saveState();
          renderResourceHub();
          renderManageList();
        }
        return;
      }

      const editBtn = e.target.closest('[data-res-edit]');
      if (editBtn) {
        const item = state.resources.find(r => r.id === editBtn.dataset.resEdit);
        if (item) loadResourceIntoForm(item);
        return;
      }

      const delBtn = e.target.closest('[data-res-del]');
      if (delBtn) {
        const id = delBtn.dataset.resDel;
        const item = state.resources.find(r => r.id === id);
        if (!item) return;
        const ok = await askConfirm({
          title: `Xóa "${item.name}"?`,
          message: item.type === 'group'
            ? `Nhóm này gồm ${(item.links || []).length} link con sẽ bị xóa khỏi thanh bên.`
            : 'Liên kết này sẽ bị xóa khỏi mục Khóa học & Tài nguyên.',
          confirmText: 'Xóa',
          danger: true
        });
        if (!ok) return;
        state.resources = state.resources.filter(r => r.id !== id);
        if (document.getElementById('res-edit-id')?.value === id) {
          resetResourceForm();
        }
        saveState();
        renderResourceHub();
        renderManageList();
        showToast(`Đã xóa "${item.name}".`);
      }
    };
  }

  function loadResourceIntoForm(item) {
    document.getElementById('res-edit-id').value = item.id;
    document.getElementById('res-editor-title').textContent = `✎ Đang sửa: ${item.name}`;
    document.getElementById('btn-res-save').textContent = 'Cập nhật tài nguyên';
    document.getElementById('btn-res-cancel-edit').classList.remove('hidden');

    document.getElementById('res-input-name').value = item.name || '';
    selectedColor = item.color || RES_COLORS[1];
    renderColorPicker('res-color-picker', selectedColor, (c) => { selectedColor = c; });

    document.getElementById('res-input-url').value = item.url || '';
    draftSublinks = Array.isArray(item.links)
      ? item.links.map(l => ({ id: l.id || safeId('rl'), title: l.title || '', url: l.url || '' }))
      : [];
    setEditorType(item.type === 'group' ? 'group' : 'link');
    renderSublinksEditor();
    renderManageList();
    document.getElementById('res-input-name').focus();
  }

  function resetResourceForm() {
    const idEl = document.getElementById('res-edit-id');
    if (idEl) idEl.value = '';
    const titleEl = document.getElementById('res-editor-title');
    if (titleEl) titleEl.textContent = '+ Thêm tài nguyên mới';
    const saveBtn = document.getElementById('btn-res-save');
    if (saveBtn) saveBtn.textContent = 'Lưu tài nguyên';
    const cancelBtn = document.getElementById('btn-res-cancel-edit');
    if (cancelBtn) cancelBtn.classList.add('hidden');

    const nameEl = document.getElementById('res-input-name');
    if (nameEl) nameEl.value = '';
    const urlEl = document.getElementById('res-input-url');
    if (urlEl) urlEl.value = '';

    selectedColor = RES_COLORS[1];
    renderColorPicker('res-color-picker', selectedColor, (c) => { selectedColor = c; });
    draftSublinks = [];
    setEditorType('link');
    renderManageList();
  }

  function handleSaveResourceForm(e) {
    e.preventDefault();
    ensureResourcesState();

    const editId = document.getElementById('res-edit-id').value.trim();
    const name = document.getElementById('res-input-name').value.trim();
    if (!name) {
      showToast('Vui lòng nhập tên khóa học / tài nguyên.');
      return;
    }

    let payload;
    if (selectedType === 'link') {
      const rawUrl = document.getElementById('res-input-url').value.trim();
      const url = normalizeUrl(rawUrl);
      if (!url) {
        showToast('Vui lòng nhập đường dẫn URL hợp lệ.');
        return;
      }
      payload = {
        id: editId || safeId('res'),
        name,
        color: selectedColor,
        type: 'link',
        url,
        links: []
      };
    } else {
      syncSublinksFromDom();
      const cleanLinks = draftSublinks
        .map(l => ({
          id: l.id || safeId('rl'),
          title: (l.title || '').trim() || 'Liên kết',
          url: normalizeUrl((l.url || '').trim())
        }))
        .filter(l => !!l.url);

      if (!cleanLinks.length) {
        showToast('Nhóm cần ít nhất 1 link con có đường dẫn hợp lệ.');
        return;
      }

      payload = {
        id: editId || safeId('res'),
        name,
        color: selectedColor,
        type: 'group',
        url: '',
        links: cleanLinks
      };
    }

    if (editId) {
      const idx = state.resources.findIndex(r => r.id === editId);
      if (idx >= 0) state.resources[idx] = payload;
      else state.resources.push(payload);
      showToast(`Đã cập nhật "${name}"!`);
    } else {
      state.resources.push(payload);
      showToast(`Đã thêm "${name}" vào thanh bên!`);
    }

    saveState();
    resetResourceForm();
    renderResourceHub();
    renderManageList();
  }

  function openResourceModal(tab = 'list') {
    injectResourceModal();
    document.body.classList.remove('mobile-menu-open');
    ensureResourcesState();
    resetResourceForm();
    renderManageList();
    switchResourceTab(tab);
    document.getElementById('modal-resources').classList.remove('hidden');
  }

  function closeResourceModal() {
    const modal = document.getElementById('modal-resources');
    if (modal) modal.classList.add('hidden');
  }

  // ================= 4. QUICK-CLIP MODAL & URL RECEIVER (A2) =================
  function guessSubject(title = '', url = '') {
    const s = `${title} ${url}`.toLowerCase();
    if (/hsg|hoc-sinh-gioi|học sinh giỏi|hsg_toan/.test(s)) return 'hsg';
    if (/hóa|hoa-12|hoa_12|trọng|pham-van-trong|ester|lipid|polymer|carbohydrate/.test(s)) return 'hoa';
    if (/lý|lí|vat-li|vat-ly|mapstudy|nhiệt học|từ trường|hạt nhân/.test(s)) return 'ly';
    if (/toán|toan-12|đức|do-van-duc|tenschool.*toan|tích phân|nguyên hàm|oxyz/.test(s)) return 'toan';
    return 'toan';
  }

  function injectQuickClipModal() {
    if (document.getElementById('modal-quick-clip')) return;

    const modal = document.createElement('div');
    modal.id = 'modal-quick-clip';
    modal.className = 'modal-backdrop hidden';
    modal.innerHTML = `
      <div class="modal-box modal-lg">
        <div class="modal-header">
          <div>
            <h2>📌 Lưu nhanh từ Bookmarklet</h2>
            <div class="res-modal-sub">Kiểm tra lại thông tin đã trích xuất và chọn nơi lưu vào StudyOS</div>
          </div>
          <button type="button" class="btn-icon" id="btn-close-clip-modal" title="Đóng">✕</button>
        </div>
        <div class="modal-body">
          <div class="form-row-2">
            <div class="form-group">
              <label for="clip-title">Tiêu đề *</label>
              <input type="text" id="clip-title" placeholder="Tên bài giảng / tài liệu..." />
            </div>
            <div class="form-group">
              <label for="clip-subject">Môn học</label>
              <select id="clip-subject">
                <option value="toan">Toán TN</option>
                <option value="hsg">HSG Toán</option>
                <option value="ly">Vật lí</option>
                <option value="hoa">Hóa học</option>
              </select>
            </div>
          </div>

          <div class="form-group">
            <label for="clip-url">Đường dẫn trang nguồn (URL)</label>
            <input type="url" id="clip-url" placeholder="https://..." />
          </div>

          <div class="form-group">
            <label for="clip-note">Ghi chú / đoạn trích</label>
            <textarea id="clip-note" rows="2" placeholder="Ghi chú thêm (nếu có)..."></textarea>
          </div>

          <div id="clip-extra-links-wrap" class="form-group hidden">
            <label>Link tài liệu trích xuất thêm</label>
            <div id="clip-extra-links-list" class="clip-extra-links-list"></div>
          </div>

          <div class="clip-dest-section">
            <label style="margin-bottom:6px;display:block;">Chọn nơi lưu</label>
            <div class="clip-dest-tabs" id="clip-dest-tabs">
              <button type="button" class="clip-dest-btn active" data-clip-action="task">📅 Đưa vào Lịch tuần</button>
              <button type="button" class="clip-dest-btn" data-clip-action="resource">📚 Khóa học & Tài nguyên</button>
              <button type="button" class="clip-dest-btn" data-clip-action="subtopic">▦ Lưu thành Dạng toán nhỏ</button>
            </div>

            <!-- Panel: Task -->
            <div id="clip-opt-task" class="clip-opt-box">
              <div class="clip-opt-hint">
                Sẽ mở ngay hộp thoại <strong>Thêm nhiệm vụ</strong> trên Lịch tuần với Tiêu đề, Môn học, Ghi chú và các Link tài liệu đã điền sẵn.
              </div>
            </div>

            <!-- Panel: Resource -->
            <div id="clip-opt-resource" class="clip-opt-box hidden">
              <div class="form-group">
                <label for="clip-res-target">Lưu vào đâu trong Khóa học & Tài nguyên?</label>
                <select id="clip-res-target"></select>
              </div>
              <div id="clip-res-color-wrap" class="form-group">
                <label>Màu vạch cho link mới</label>
                <div class="res-color-picker" id="clip-res-color-picker"></div>
              </div>
            </div>

            <!-- Panel: Subtopic -->
            <div id="clip-opt-subtopic" class="clip-opt-box hidden">
              <div id="clip-subtopic-fields" class="form-row-2">
                <div class="form-group">
                  <label for="clip-mastery-sub">Môn trong Bản đồ Chuyên đề</label>
                  <select id="clip-mastery-sub"></select>
                </div>
                <div class="form-group">
                  <label for="clip-mastery-topic">Chuyên đề</label>
                  <select id="clip-mastery-topic"></select>
                </div>
              </div>
              <div id="clip-subtopic-empty" class="clip-opt-hint hidden">
                Chưa có dữ liệu Bản đồ Chuyên đề. Hãy mở tab Chuyên đề trước khi lưu.
              </div>
            </div>
          </div>

          <div class="modal-footer">
            <div class="modal-footer-right">
              <button type="button" class="btn-ghost" id="btn-cancel-clip-modal">Đóng</button>
              <button type="button" class="btn-primary" id="btn-confirm-clip">Lưu ngay</button>
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeQuickClipModal();
    });
    document.getElementById('btn-close-clip-modal').addEventListener('click', closeQuickClipModal);
    document.getElementById('btn-cancel-clip-modal').addEventListener('click', closeQuickClipModal);

    modal.querySelectorAll('.clip-dest-btn').forEach(btn => {
      btn.addEventListener('click', () => setClipAction(btn.dataset.clipAction));
    });

    document.getElementById('clip-res-target').addEventListener('change', (e) => {
      document.getElementById('clip-res-color-wrap').classList.toggle('hidden', e.target.value !== '__new_single__');
    });

    document.getElementById('clip-mastery-sub').addEventListener('change', () => {
      populateClipMasteryTopics();
    });

    document.getElementById('btn-confirm-clip').addEventListener('click', handleConfirmQuickClip);
  }

  function setClipAction(action) {
    quickClipState.action = action;
    const modal = document.getElementById('modal-quick-clip');
    if (!modal) return;
    modal.querySelectorAll('.clip-dest-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.clipAction === action);
    });
    document.getElementById('clip-opt-task').classList.toggle('hidden', action !== 'task');
    document.getElementById('clip-opt-resource').classList.toggle('hidden', action !== 'resource');
    document.getElementById('clip-opt-subtopic').classList.toggle('hidden', action !== 'subtopic');

    const btn = document.getElementById('btn-confirm-clip');
    if (action === 'task') btn.textContent = '📅 Mở khung Lịch tuần';
    else if (action === 'resource') btn.textContent = '📚 Lưu vào Tài nguyên';
    else btn.textContent = '▦ Lưu thành Dạng toán nhỏ';
  }

  function renderClipExtraLinks() {
    const wrap = document.getElementById('clip-extra-links-wrap');
    const listEl = document.getElementById('clip-extra-links-list');
    if (!wrap || !listEl) return;

    if (!quickClipState.links.length) {
      wrap.classList.add('hidden');
      listEl.innerHTML = '';
      return;
    }

    wrap.classList.remove('hidden');
    listEl.innerHTML = quickClipState.links.map((l, idx) => `
      <div class="clip-link-chip">
        <a href="${escapeHtml(normalizeUrl(l.url))}" target="_blank" rel="noopener noreferrer">${escapeHtml(l.title || l.url)} ↗</a>
        <button type="button" class="btn-icon btn-xs" data-clip-del-link="${idx}" title="Bỏ link này">✕</button>
      </div>
    `).join('');

    listEl.onclick = (e) => {
      const btn = e.target.closest('[data-clip-del-link]');
      if (!btn) return;
      quickClipState.links.splice(Number(btn.dataset.clipDelLink), 1);
      renderClipExtraLinks();
    };
  }

  function populateClipResourceTargets() {
    ensureResourcesState();
    const sel = document.getElementById('clip-res-target');
    if (!sel) return;
    const groups = (state.resources || []).filter(r => r.type === 'group');
    sel.innerHTML = `<option value="__new_single__">+ Tạo Link đơn mới trên thanh bên</option>` +
      groups.map(g => `<option value="${escapeHtml(g.id)}">Thêm vào nhóm: ${escapeHtml(g.name)}</option>`).join('');
    document.getElementById('clip-res-color-wrap').classList.remove('hidden');
    renderColorPicker('clip-res-color-picker', quickClipState.resColor, (c) => {
      quickClipState.resColor = c;
    });
  }

  function populateClipMasterySelects(preferredSubId) {
    const subSel = document.getElementById('clip-mastery-sub');
    const fields = document.getElementById('clip-subtopic-fields');
    const empty = document.getElementById('clip-subtopic-empty');
    if (!subSel || !fields || !empty) return;

    const mastery = Array.isArray(state?.mastery) ? state.mastery : [];
    if (!mastery.length) {
      fields.classList.add('hidden');
      empty.classList.remove('hidden');
      return;
    }

    fields.classList.remove('hidden');
    empty.classList.add('hidden');

    subSel.innerHTML = mastery.map(s => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)}</option>`).join('');
    if (preferredSubId && mastery.some(s => s.id === preferredSubId)) {
      subSel.value = preferredSubId;
    }
    populateClipMasteryTopics();
  }

  function populateClipMasteryTopics() {
    const subSel = document.getElementById('clip-mastery-sub');
    const topicSel = document.getElementById('clip-mastery-topic');
    if (!subSel || !topicSel) return;
    const sub = (state?.mastery || []).find(s => s.id === subSel.value);
    const topics = sub && Array.isArray(sub.topics) ? sub.topics : [];
    topicSel.innerHTML = topics.length
      ? topics.map(t => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)}</option>`).join('')
      : `<option value="">(Môn này chưa có chuyên đề)</option>`;
  }

  function openQuickClipModal(clipData = {}) {
    injectQuickClipModal();
    document.body.classList.remove('mobile-menu-open');

    const title = (clipData.title || '').trim();
    const url = normalizeUrl(clipData.url || '');
    const note = (clipData.note || '').trim();
    const subject = clipData.subject || guessSubject(title, url);
    const links = Array.isArray(clipData.links)
      ? clipData.links.map(l => ({
          id: safeId('lnk'),
          title: (l.title || '').trim() || 'Tài liệu đính kèm',
          url: normalizeUrl(l.url || '')
        })).filter(l => !!l.url)
      : [];

    quickClipState = {
      title,
      url,
      note,
      subject,
      links,
      action: 'task',
      resColor: RES_COLORS[4]
    };

    document.getElementById('clip-title').value = title;
    document.getElementById('clip-subject').value = ['toan', 'hsg', 'ly', 'hoa'].includes(subject) ? subject : 'toan';
    document.getElementById('clip-url').value = url;
    document.getElementById('clip-note').value = note;

    renderClipExtraLinks();
    populateClipResourceTargets();
    populateClipMasterySelects(subject);
    setClipAction('task');

    document.getElementById('modal-quick-clip').classList.remove('hidden');
    document.getElementById('clip-title').focus();
  }

  function closeQuickClipModal() {
    const modal = document.getElementById('modal-quick-clip');
    if (modal) modal.classList.add('hidden');
  }

  function handleConfirmQuickClip() {
    const title = document.getElementById('clip-title').value.trim();
    const subject = document.getElementById('clip-subject').value;
    const url = normalizeUrl(document.getElementById('clip-url').value.trim());
    const note = document.getElementById('clip-note').value.trim();

    if (!title) {
      showToast('Vui lòng nhập tiêu đề trước khi lưu.');
      return;
    }

    if (quickClipState.action === 'task') {
      const lessonLinks = [];
      if (url) lessonLinks.push({ id: safeId('lnk'), title: 'Trang nguồn', url });
      quickClipState.links.forEach(l => {
        if (l.url && l.url !== url) {
          lessonLinks.push({ id: safeId('lnk'), title: l.title || 'Tài liệu', url: l.url });
        }
      });

      closeQuickClipModal();
      if (typeof openTaskModal === 'function') {
        openTaskModal(null, formatDateISO(new Date()), null, null, {
          title,
          subject,
          notes: note,
          lessonLinks
        });
      }
      return;
    }

    if (quickClipState.action === 'resource') {
      ensureResourcesState();
      const target = document.getElementById('clip-res-target').value;
      if (!url) {
        showToast('Cần có đường dẫn URL để lưu vào Khóa học & Tài nguyên.');
        return;
      }

      if (target === '__new_single__') {
        state.resources.push({
          id: safeId('res'),
          name: title,
          color: quickClipState.resColor || RES_COLORS[4],
          type: 'link',
          url,
          links: []
        });
        showToast(`Đã lưu "${title}" vào Khóa học & Tài nguyên!`);
      } else {
        const group = state.resources.find(r => r.id === target && r.type === 'group');
        if (!group) {
          showToast('Không tìm thấy nhóm khóa học đã chọn.');
          return;
        }
        group.links = Array.isArray(group.links) ? group.links : [];
        group.links.push({ id: safeId('rl'), title, url });
        showToast(`Đã thêm "${title}" vào nhóm ${group.name}!`);
      }

      saveState();
      renderResourceHub();
      closeQuickClipModal();
      return;
    }

    if (quickClipState.action === 'subtopic') {
      const subId = document.getElementById('clip-mastery-sub').value;
      const topicId = document.getElementById('clip-mastery-topic').value;
      const sub = (state?.mastery || []).find(s => s.id === subId);
      const topic = sub && Array.isArray(sub.topics) ? sub.topics.find(t => t.id === topicId) : null;

      if (!topic) {
        showToast('Vui lòng chọn một chuyên đề hợp lệ.');
        return;
      }

      if (!Array.isArray(topic.subtopics)) topic.subtopics = [];
      topic.subtopics.push({
        id: safeId('st'),
        name: title,
        level: 0,
        note,
        link: url || (quickClipState.links[0]?.url || '')
      });

      saveState();
      window.dispatchEvent(new CustomEvent('studyos:synced'));
      closeQuickClipModal();
      showToast(`Đã lưu "${title}" vào chuyên đề "${topic.name}"!`);
    }
  }

  function decodeQuickExamPayload(raw) {
    if (!raw) return null;
    try {
      let b64 = String(raw).replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4) b64 += '=';
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const jsonStr = new TextDecoder('utf-8').decode(bytes);
      return JSON.parse(jsonStr);
    } catch {
      try {
        return JSON.parse(raw);
      } catch {
        return null;
      }
    }
  }

  function findMasteryNodeByHsgSyncRef(setId, examId = '') {
    const M = window.StudyOSMastery;
    if (!M || typeof M.getSubjects !== 'function' || typeof M.walkSubject !== 'function') return null;
    const subjects = M.getSubjects();
    const hsgSub = subjects.find(s => s && s.id === 'hsg');
    const ordered = hsgSub ? [hsgSub].concat(subjects.filter(s => s && s.id !== 'hsg')) : subjects;

    let hit = null;
    for (let i = 0; i < ordered.length && !hit; i++) {
      const sub = ordered[i];
      M.walkSubject(sub, (node, depth, parent, path) => {
        if (hit || !node || !node.hsgSyncRef) return;
        if (String(node.hsgSyncRef.setId || '') !== String(setId || '')) return;
        if (examId) {
          if (String(node.hsgSyncRef.examId || '') === String(examId)) {
            hit = { subject: sub, node, parent, depth, path };
          }
        } else if (!node.hsgSyncRef.examId) {
          hit = { subject: sub, node, parent, depth, path };
        }
      });
    }
    return hit;
  }

  function resolveHsgDeepLinkTarget(targetSetId, targetExamId, targetAction) {
    if (!targetSetId) return false;
    if (window.StudyOSHsgSetsSync && typeof window.StudyOSHsgSetsSync.init === 'function') {
      window.StudyOSHsgSetsSync.init();
    }

    const found = findMasteryNodeByHsgSyncRef(targetSetId, targetExamId);
    if (!found || !found.node) return false;

    const subId = found.subject.id;
    const nodeId = found.node.id;

    if (typeof window.jumpToMasteryNode === 'function') {
      window.jumpToMasteryNode(subId, nodeId);
    } else if (typeof window.switchTab === 'function') {
      window.switchTab('mastery');
    }

    if (targetExamId && found.node.nodeKind === 'exam') {
      setTimeout(() => {
        if (targetAction === 'grade') {
          if (typeof window.openGradeModalForMasteryExamNode === 'function') {
            window.openGradeModalForMasteryExamNode(subId, nodeId);
          }
        } else if (targetAction === 'timer') {
          if (typeof window.startExamTimerForMasteryNode === 'function') {
            window.startExamTimerForMasteryNode(subId, nodeId);
          }
        } else {
          if (typeof window.openExamDetailForMasteryNode === 'function') {
            window.openExamDetailForMasteryNode(subId, nodeId);
          }
        }
      }, 90);
    }

    return true;
  }

  function handleQuickAddFromUrl() {
    let params;
    try {
      params = new URLSearchParams(window.location.search);
    } catch {
      return;
    }

    const openHsgSet = (params.get('openHsgSet') || '').trim();
    const openHsgExam = (params.get('openHsgExam') || '').trim();
    const hsgActionRaw = (params.get('action') || 'detail').trim().toLowerCase();
    const hsgAction = ['detail', 'grade', 'timer'].includes(hsgActionRaw) ? hsgActionRaw : 'detail';

    if (openHsgSet) {
      try {
        window.history.replaceState({}, '', window.location.pathname + (window.location.hash || ''));
      } catch {}

      setTimeout(() => {
        if (typeof window.switchTab === 'function') {
          window.switchTab('mastery');
        }
        const hsgPill = document.querySelector('#view-mastery [data-msub="hsg"]');
        if (hsgPill && !hsgPill.classList.contains('active')) {
          hsgPill.click();
        }

        if (resolveHsgDeepLinkTarget(openHsgSet, openHsgExam, hsgAction)) {
          window.__pendingHsgStudyOSLink = null;
          return;
        }

        const pendingLink = {
          setId: openHsgSet,
          examId: openHsgExam,
          action: hsgAction,
          createdAt: Date.now()
        };
        window.__pendingHsgStudyOSLink = pendingLink;
        if (typeof showToast === 'function') {
          showToast('Đang tải Bộ đề HSG từ dữ liệu đồng bộ...');
        }

        let settled = false;
        let timeoutId = null;
        const cleanup = () => {
          settled = true;
          if (timeoutId) clearTimeout(timeoutId);
          window.removeEventListener('studyos:mastery-changed', onSyncUpdate);
          window.removeEventListener('studyos:synced', onSyncUpdate);
          if (window.__pendingHsgStudyOSLink === pendingLink) {
            window.__pendingHsgStudyOSLink = null;
          }
        };

        const onSyncUpdate = () => {
          if (settled) return;
          if (resolveHsgDeepLinkTarget(pendingLink.setId, pendingLink.examId, pendingLink.action)) {
            cleanup();
          }
        };

        window.addEventListener('studyos:mastery-changed', onSyncUpdate);
        window.addEventListener('studyos:synced', onSyncUpdate);
        timeoutId = setTimeout(() => {
          if (!settled) {
            cleanup();
            if (typeof showToast === 'function') {
              showToast('Chưa tìm thấy đề HSG tương ứng trên máy này — hãy kiểm tra Cloud Sync.');
            }
          }
        }, 8000);
      }, 90);
      return;
    }

    const applyRouteQuery = (rawSearch, replaceUrl = false) => {
      const qStr = String(rawSearch || '').trim().replace(/^[^?]*\?/, '');
      const qParams = new URLSearchParams(qStr);
      const urlTab = (qParams.get('tab') || '').trim().toLowerCase();
      const urlView = (qParams.get('view') || '').trim().toLowerCase();
      const urlDate = (qParams.get('date') || '').trim();
      const urlAction = (qParams.get('action') || '').trim().toLowerCase();
      const urlSubject = (qParams.get('subject') || '').trim();
      const urlNode = (qParams.get('node') || '').trim();
      const validTabs = ['today', 'calendar', 'mastery', 'flashcards', 'pomodoro', 'analytics', 'journal'];
      const isValidDate = /^\d{4}-\d{2}-\d{2}$/.test(urlDate);

      if (urlTab === 'finance') {
        if (replaceUrl) {
          try {
            window.history.replaceState({}, '', window.location.pathname + (window.location.hash || ''));
          } catch {}
        }
        setTimeout(() => {
          if (typeof window.switchTab === 'function') window.switchTab('calendar');
        }, 0);
        return true;
      }

      if (!validTabs.includes(urlTab) && urlAction !== 'add-task') return false;

      if (replaceUrl) {
        try {
          window.history.replaceState({}, '', window.location.pathname + (window.location.hash || ''));
        } catch {}
      }

      setTimeout(() => {
        if (urlTab === 'flashcards') {
          const openFc = () => {
            if (typeof window.openFlashcardsForNode === 'function') {
              window.openFlashcardsForNode(urlSubject, urlNode);
              return true;
            }
            if (typeof window.switchTab === 'function') {
              window.switchTab('flashcards');
            }
            return false;
          };
          openFc();
          if (urlNode) {
            const M = window.StudyOSMastery;
            const nodeReady = () => Boolean(M && typeof M.findNode === 'function' && M.findNode(urlNode, urlSubject || undefined));
            if (!nodeReady()) {
              let settled = false;
              let timerId = null;
              const cleanup = () => {
                settled = true;
                if (timerId) clearTimeout(timerId);
                window.removeEventListener('studyos:synced', onReady);
                window.removeEventListener('studyos:mastery-changed', onReady);
              };
              const onReady = () => {
                if (settled || !nodeReady()) return;
                openFc();
                cleanup();
              };
              window.addEventListener('studyos:synced', onReady);
              window.addEventListener('studyos:mastery-changed', onReady);
              timerId = setTimeout(cleanup, 6000);
            }
          }
        } else if (urlTab === 'journal') {
          if (typeof window.openJournalForDate === 'function') {
            window.openJournalForDate(isValidDate ? urlDate : undefined);
          } else if (typeof window.switchTab === 'function') {
            window.switchTab('journal');
          }
        } else if (urlTab === 'calendar') {
          if (typeof window.switchTab === 'function') {
            window.switchTab('calendar');
          }
          if (['day', '3day', 'week'].includes(urlView) && typeof window.setCalendarViewMode === 'function') {
            window.setCalendarViewMode(urlView, { keepAnchor: isValidDate });
          }
          if (isValidDate && typeof window.jumpCalendarToDate === 'function') {
            window.jumpCalendarToDate(urlDate);
          }
        } else if (validTabs.includes(urlTab)) {
          if (typeof window.switchTab === 'function') {
            window.switchTab(urlTab);
          }
        }

        if (urlAction === 'add-task') {
          const targetDate = isValidDate
            ? urlDate
            : (typeof formatDateISO === 'function' ? formatDateISO(new Date()) : new Date().toISOString().slice(0, 10));
          setTimeout(() => {
            if (typeof window.openTaskModal === 'function') {
              window.openTaskModal(null, targetDate);
            }
          }, 120);
        }
      }, 80);
      return true;
    };

    window.__applyStudyOSRoute = (rawPath) => applyRouteQuery(rawPath, false);

    if (applyRouteQuery(window.location.search, true)) {
      return;
    }

    const mode = params.get('quickAdd');
    if (mode !== 'clip' && mode !== 'exam') return;

    if (mode === 'exam') {
      const payload = decodeQuickExamPayload(params.get('data'));
      try {
        window.history.replaceState({}, '', window.location.pathname + (window.location.hash || ''));
      } catch {}
      if (!payload || typeof payload !== 'object') {
        if (typeof showToast === 'function') showToast('Dữ liệu đề thi từ URL không hợp lệ.');
        return;
      }

      if (window.StudyOSHsgSetsSync && typeof window.StudyOSHsgSetsSync.init === 'function') {
        window.StudyOSHsgSetsSync.init();
      }

      const syncApi = window.StudyOSHsgSetsSync;
      const hsgSyncRef = (payload.hsgSyncRef && typeof payload.hsgSyncRef === 'object' && payload.hsgSyncRef.setId && payload.hsgSyncRef.examId)
        ? { setId: String(payload.hsgSyncRef.setId), examId: String(payload.hsgSyncRef.examId) }
        : null;
      const scoringTemplate = payload.scoringTemplate && syncApi?.normalizeScoringTemplate
        ? syncApi.normalizeScoringTemplate(payload.scoringTemplate)
        : (payload.scoringTemplate || null);

      let scoring = null;
      if (Array.isArray(payload.questions) && payload.questions.length) {
        if (syncApi && typeof syncApi.normalizeExamScoring === 'function') {
          scoring = syncApi.normalizeExamScoring(
            {
              mode: 'hsg',
              presetKey: payload.presetKey || scoringTemplate?.presetKey || 'custom',
              questions: payload.questions
            },
            scoringTemplate
          );
        } else {
          const defaultMaxes = [4, 4, 3, 3, 3, 3];
          scoring = {
            mode: 'hsg',
            presetKey: payload.presetKey || 'custom',
            questions: payload.questions.map((q, i) => {
              const mx = Number(q?.max) > 0 ? Number(q.max) : (defaultMaxes[i] || 3);
              let sc = q?.score === null || q?.score === undefined || q?.score === '' ? null : Number(q.score);
              if (sc !== null) {
                if (isNaN(sc) || sc < 0) sc = 0;
                if (sc > mx) sc = mx;
                sc = Math.round(sc * 100) / 100;
              }
              return {
                num: Number(q?.num) || (i + 1),
                label: String(q?.label || `Câu ${i + 1}`).trim() || `Câu ${i + 1}`,
                max: Math.round(mx * 100) / 100,
                score: sc,
                note: String(q?.note || '').trim()
              };
            })
          };
        }
      }

      const payloadMaxScore = Number(payload.maxScore) > 0
        ? Math.round(Number(payload.maxScore) * 100) / 100
        : (scoring?.maxScore || scoringTemplate?.maxScore || 20);

      setTimeout(() => {
        const M = window.StudyOSMastery;
        const matched = hsgSyncRef ? findMasteryNodeByHsgSyncRef(hsgSyncRef.setId, hsgSyncRef.examId) : null;
        const masteryRef = matched
          ? {
              subjectId: matched.subject.id,
              nodeId: matched.node.id,
              setNodeId: matched.parent?.id || ''
            }
          : null;
        const linkedExam = matched && M && typeof M.getLinkedExam === 'function'
          ? M.getLinkedExam(matched.node)
          : null;

        if (matched && typeof window.jumpToMasteryNode === 'function') {
          window.jumpToMasteryNode(matched.subject.id, matched.node.id);
        } else if (typeof window.openMasteryHistoryView === 'function') {
          window.openMasteryHistoryView({ subject: 'hsg' });
        } else if (typeof window.switchTab === 'function') {
          window.switchTab('mastery');
        }

        if (typeof openExamModal === 'function') {
          const isPending = Boolean(payload.pending);
          if (linkedExam) {
            const examDraft = {
              ...linkedExam,
              duration: Math.max(1, Number(payload.duration) || linkedExam.duration || 120),
              pending: isPending,
              estimatedScore: payload.estimatedScore ?? linkedExam.estimatedScore ?? null,
              scoring: scoring || linkedExam.scoring,
              maxScore: payloadMaxScore,
              comment: String(payload.comment || '').trim() || linkedExam.comment || '',
              hsgSyncRef: hsgSyncRef || linkedExam.hsgSyncRef,
              masteryRef: masteryRef || linkedExam.masteryRef
            };
            openExamModal(examDraft, {
              autoGrade: !isPending && Boolean(linkedExam.pending),
              masteryRef: masteryRef || linkedExam.masteryRef,
              hsgSyncRef: hsgSyncRef || linkedExam.hsgSyncRef,
              scoringTemplate
            });
          } else {
            openExamModal(null, {
              subject: 'hsg',
              categoryId: matched?.parent?.examCategoryId || '',
              name: String(payload.name || '').trim(),
              date: String(payload.date || '').trim(),
              duration: Math.max(1, Number(payload.duration) || 120),
              pending: isPending,
              estimatedScore: payload.estimatedScore ?? null,
              maxScore: payloadMaxScore,
              scoring,
              scoringTemplate,
              masteryRef,
              hsgSyncRef,
              topics: String(payload.topics || '').trim(),
              comment: String(payload.comment || '').trim()
            });
          }
        }
        if (typeof showToast === 'function') {
          showToast(
            matched
              ? 'Đã nạp kết quả & gắn đúng Bộ đề HSG — kiểm tra và bấm Lưu!'
              : 'Đã nạp kết quả từ Ngân hàng đề HSG Toán — kiểm tra và bấm Lưu!'
          );
        }
      }, 120);
      return;
    }

    const title = params.get('title') || '';
    const url = params.get('url') || '';
    const note = params.get('note') || '';
    let links = [];
    const rawLinks = params.get('links');
    if (rawLinks) {
      try {
        const parsed = JSON.parse(rawLinks);
        if (Array.isArray(parsed)) {
          links = parsed
            .map(entry => {
              if (Array.isArray(entry)) return { title: entry[0] || 'Tài liệu', url: entry[1] || '' };
              if (entry && typeof entry === 'object') return { title: entry.title || 'Tài liệu', url: entry.url || '' };
              return null;
            })
            .filter(Boolean);
        }
      } catch {}
    }

    try {
      window.history.replaceState({}, '', window.location.pathname);
    } catch {}

    setTimeout(() => {
      openQuickClipModal({ title, url, note, links });
    }, 60);
  }

  // ================= 5. EXPOSE API & INIT =================
  window.getDefaultResources = getDefaultResources;
  window.getResourceLinksFlat = getResourceLinksFlat;
  window.openQuickClipModal = openQuickClipModal;
  window.renderResourceHub = renderResourceHub;

  function initResourcesModule() {
    ensureResourcesState();
    renderResourceHub();

    const manageBtn = document.getElementById('btn-manage-resources');
    if (manageBtn && !manageBtn.dataset.bound) {
      manageBtn.dataset.bound = '1';
      manageBtn.addEventListener('click', () => openResourceModal('list'));
    }

    window.addEventListener('studyos:synced', () => {
      ensureResourcesState();
      renderResourceHub();
      const modal = document.getElementById('modal-resources');
      if (modal && !modal.classList.contains('hidden')) {
        renderManageList();
      }
    });

    handleQuickAddFromUrl();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initResourcesModule);
  } else {
    initResourcesModule();
  }
})();
