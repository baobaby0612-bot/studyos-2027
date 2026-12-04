/* ============================================================================
   StudyOS 2027 — Automation Module (Phase 3: Smart Paste Schedule & Conflict Engine)
   - window.StudyOSAuto.getBusyIntervalsForDate(isoDate)
   - window.StudyOSAuto.findConflicts(isoDate, startMin, endMin)
   - window.StudyOSAuto.parseVietnameseScheduleText(rawText, options)
   - window.StudyOSAuto.openSmartScheduleModal(presetText)
============================================================================ */
(function () {
  'use strict';

  const SAMPLE_SCHEDULE_TEXT = [
    'T3 20h00: Live Toán TE - Nguyên hàm từng phần https://tenschool.vn/bai1',
    'T5 19h30-21h30: Chữa đề Hóa EN số 04 https://facebook.com/groups/123',
    'Thứ 7 (12/12):',
    '- 08h30: Tổng ôn Vật lí hạt nhân (Mapstudy)',
    'https://mapstudy.edu.vn/bai-hoc',
    '- 19h-21h: Luyện đề HSG Toán TP.HCM'
  ].join('\n');

  let parsedItems = [];

  // ================= BUSY INTERVALS & CONFLICT ENGINE =================

  function getBusyIntervalsForDate(isoDate) {
    if (!isoDate || typeof state === 'undefined') return [];
    const date = parseDateISO(isoDate);
    if (!date || isNaN(date.getTime())) return [];
    const dow = date.getDay(); // 0=CN, 1=T2 ... 6=T7
    const intervals = [];

    // 1. Tiết học trên trường (12A2, T2–T6)
    if (state.settings?.showSchoolTkb && dow >= 1 && dow <= 5 && Array.isArray(SCHOOL_PERIODS)) {
      SCHOOL_PERIODS.forEach((p) => {
        if (p.onlyMonday && dow !== 1) return;
        const cfg = state.schoolSchedule?.[`${dow}_${p.id}`];
        const dayTasks = state.schoolDayTasks?.[`${isoDate}_${p.id}`];
        const hasName = !!(cfg && typeof cfg.name === 'string' && cfg.name.trim());
        const hasDayTasks = Array.isArray(dayTasks) && dayTasks.length > 0;
        if (hasName || hasDayTasks) {
          intervals.push({
            startMin: p.startMin,
            endMin: p.endMin,
            label: hasName ? cfg.name.trim() : p.label,
            source: 'school'
          });
        }
      });
    }

    // 2. TKB cố định (học thêm, đội tuyển...)
    if (state.settings?.showFixedTkb && Array.isArray(state.fixedTkb)) {
      state.fixedTkb.forEach((f) => {
        if (Number(f.dayOfWeek) === dow) {
          const s = Number(f.startMin);
          const e = Number(f.endMin);
          if (Number.isFinite(s) && Number.isFinite(e) && e > s) {
            intervals.push({
              startMin: s,
              endMin: e,
              label: (f.title || 'TKB cố định').trim(),
              source: 'fixed'
            });
          }
        }
      });
    }

    // 3. Nhiệm vụ học tập đã xếp trên Lịch tuần (bỏ qua đã hủy)
    if (Array.isArray(state.tasks)) {
      state.tasks.forEach((t) => {
        if (t.date === isoDate && t.status !== 'canceled') {
          const s = Number(t.startMin);
          const e = Number(t.endMin);
          if (Number.isFinite(s) && Number.isFinite(e) && e > s) {
            intervals.push({
              startMin: s,
              endMin: e,
              label: (t.title || 'Nhiệm vụ').trim(),
              source: 'task'
            });
          }
        }
      });
    }

    intervals.sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);
    return intervals;
  }

  function findConflicts(isoDate, startMin, endMin) {
    if (!isoDate || !Number.isFinite(startMin) || !Number.isFinite(endMin) || endMin <= startMin) {
      return [];
    }
    const busy = getBusyIntervalsForDate(isoDate);
    return busy.filter((b) => startMin < b.endMin && endMin > b.startMin);
  }

  // ================= VIETNAMESE SCHEDULE PARSER =================

  function labelForUrl(url) {
    const lower = String(url || '').toLowerCase();
    if (lower.includes('facebook.com') || lower.includes('fb.com') || lower.includes('fb.watch')) {
      return 'Link Group FB';
    }
    if (lower.includes('tenschool')) return 'Link TenSchool';
    if (lower.includes('mapstudy')) return 'Link Mapstudy';
    if (lower.includes('drive.google') || lower.includes('docs.google')) return 'Tài liệu Drive';
    if (lower.includes('youtube.com') || lower.includes('youtu.be')) return 'Video YouTube';
    if (lower.includes('zoom.us') || lower.includes('meet.google')) return 'Phòng học online';
    return 'Link bài học';
  }

  function extractUrlsFromLine(line) {
    const urls = [];
    const cleaned = line.replace(/https?:\/\/[^\s)\]>"'»]+/gi, (raw) => {
      let url = raw.replace(/[.,;:!?]+$/, '');
      if (typeof normalizeUrl === 'function') {
        const norm = normalizeUrl(url);
        if (norm) url = norm;
      }
      if (url && !urls.some((u) => u.url === url)) {
        urls.push({
          id: uid(),
          title: labelForUrl(url),
          url
        });
      }
      return ' ';
    });
    return { cleaned, urls };
  }

  function resolveDayMonthToISO(day, month, explicitYear, refMonday) {
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    const baseRef = refMonday instanceof Date && !isNaN(refMonday.getTime())
      ? refMonday
      : getMonday(new Date());

    let year;
    if (explicitYear) {
      year = explicitYear < 100 ? 2000 + explicitYear : explicitYear;
    } else {
      year = baseRef.getFullYear();
      const candidate = new Date(year, month - 1, day);
      const diffDays = (candidate.getTime() - baseRef.getTime()) / 86400000;
      if (diffDays < -180) {
        year += 1;
      } else if (diffDays > 180) {
        year -= 1;
      }
    }

    const d = new Date(year, month - 1, day);
    if (d.getMonth() !== month - 1 || d.getDate() !== day) return null;
    return formatDateISO(d);
  }

  function parseMeridiemHour(hour, min, hint) {
    let h = Number(hour);
    const m = Number(min || 0);
    if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 24 || m < 0 || m > 59) {
      return null;
    }
    const lowerHint = String(hint || '').toLowerCase();
    if (lowerHint) {
      if ((lowerHint === 'tối' || lowerHint === 'toi' || lowerHint === 'chiều' || lowerHint === 'chieu' || lowerHint === 'pm') && h >= 1 && h <= 11) {
        h += 12;
      } else if ((lowerHint === 'trưa' || lowerHint === 'trua') && h >= 1 && h <= 3) {
        h += 12;
      } else if ((lowerHint === 'đêm' || lowerHint === 'dem') && h >= 1 && h <= 11) {
        if (h >= 7) h += 12;
      }
    }
    const total = h * 60 + m;
    if (total < 0 || total > 1440) return null;
    return total;
  }

  function guessSubjectFromLine(line, defaultSubject) {
    const s = String(line || '').toLowerCase();
    if (/(?:^|[\s(\[.,:\-–—])(hsg|đội\s*tuyển|doi\s*tuyen|tphcm|tp\.?\s*hcm)(?=$|[\s)\],.:\-–—])/i.test(s)) {
      return 'hsg';
    }
    if (/(?:^|[\s(\[.,:\-–—])(toán|toan|thầy\s*đức|thay\s*duc|te|ns|tích\s*phân|tich\s*phan|nguyên\s*hàm|nguyen\s*ham|oxyz|hàm\s*số|ham\s*so|logarit|xác\s*suất|xac\s*suat)(?=$|[\s)\],.:\-–—])/i.test(s)) {
      return 'toan';
    }
    if (/(?:^|[\s(\[.,:\-–—])(hóa|hoa|thầy\s*trọng|thay\s*trong|este|ester|polymer|polime|điện\s*phân|dien\s*phan|peptit|amin)(?=$|[\s)\],.:\-–—])/i.test(s)) {
      return 'hoa';
    }
    if (/(?:^|[\s(\[.,:\-–—])(vật\s*l[íý]|vat\s*l[iy]|l[íý]|mapstudy|nhiệt|nhiet|hạt\s*nhân|hat\s*nhan|từ\s*trường|tu\s*truong|sóng|dao\s*động)(?=$|[\s)\],.:\-–—])/i.test(s)) {
      return 'ly';
    }
    return defaultSubject || 'toan';
  }

  function cleanTitleText(text) {
    let t = String(text || '');
    // Xóa ngoặc rỗng còn sót lại sau khi bóc ngày/giờ
    t = t.replace(/\(\s*[-–—:,./]*\s*\)/g, ' ');
    t = t.replace(/\[\s*[-–—:,./]*\s*\]/g, ' ');
    // Xóa dấu gạch đầu dòng / emoji mở đầu / dấu phân cách đầu-cuối
    t = t.replace(/^[\s\-–—•*+👉📌📅📆⏰🕐🕒✅🔥✨|>]+/u, '');
    t = t.replace(/^[:;,.\-–—|]+\s*/, '');
    t = t.replace(/\s*[:;,.\-–—|]+$/, '');
    t = t.replace(/\s{2,}/g, ' ').trim();
    return t;
  }

  function parseVietnameseScheduleText(rawText, options) {
    const opts = options || {};
    const weekStartDate = opts.weekStartDate instanceof Date && !isNaN(opts.weekStartDate.getTime())
      ? getMonday(opts.weekStartDate)
      : (typeof currentWeekStart !== 'undefined' && currentWeekStart ? getMonday(currentWeekStart) : getMonday(new Date()));
    const defaultDurationMin = Number(opts.defaultDurationMin) > 0 ? Number(opts.defaultDurationMin) : 90;
    const defaultSubject = opts.defaultSubject || 'toan';

    const lines = String(rawText || '').split(/\r?\n/);
    const results = [];
    let contextDate = null;

    for (let i = 0; i < lines.length; i++) {
      const rawLine = lines[i].trim();
      if (!rawLine) continue;

      const { cleaned: lineNoUrls, urls } = extractUrlsFromLine(rawLine);

      // Dòng chỉ chứa URL (hoặc "Link: https://...") → gộp vào item ngay phía trên
      const strippedAfterUrl = lineNoUrls.replace(/^[\s\-–—•*👉🔗📌]*(?:link|url|tài\s*liệu|tai\s*lieu|video)?[\s:.\-–—]*/i, '').trim();
      if (urls.length > 0 && !strippedAfterUrl) {
        if (results.length > 0) {
          const prev = results[results.length - 1];
          urls.forEach((u) => {
            if (!prev.lessonLinks.some((x) => x.url === u.url)) {
              prev.lessonLinks.push(u);
            }
          });
        }
        continue;
      }

      let work = lineNoUrls;
      let detectedDate = null;

      // 1. Nhận diện ngày cụ thể: dd/mm/yyyy hoặc dd/mm (ưu tiên cao nhất)
      const explicitDateRe = /(?:^|[\s(\[,:\-–—•*📅📌👉])(?:ngày|ngay)?\s*(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?=$|[\s)\],.:\-–—])/i;
      const dateMatch = work.match(explicitDateRe);
      if (dateMatch) {
        const d = parseInt(dateMatch[1], 10);
        const m = parseInt(dateMatch[2], 10);
        const y = dateMatch[3] ? parseInt(dateMatch[3], 10) : null;
        const iso = resolveDayMonthToISO(d, m, y, weekStartDate);
        if (iso) {
          detectedDate = iso;
          work = work.replace(dateMatch[0], ' ');
        }
      }

      // 2. Nhận diện từ khóa ngày tương đối: hôm nay / ngày mai / ngày kia
      const relDateRe = /(?:^|[\s(\[,:\-–—•*📅📌👉])(hôm\s*nay|hom\s*nay|ngày\s*mai|ngay\s*mai|ngày\s*kia|ngay\s*kia)(?=$|[\s)\],.:\-–—])/i;
      const relMatch = work.match(relDateRe);
      if (relMatch) {
        const token = relMatch[1].toLowerCase().replace(/\s+/g, ' ');
        const today = new Date();
        let offset = 0;
        if (token.includes('mai')) offset = 1;
        else if (token.includes('kia')) offset = 2;
        if (!detectedDate) {
          detectedDate = formatDateISO(addDays(today, offset));
        }
        work = work.replace(relMatch[0], ' ');
      }

      // 3. Nhận diện Thứ 2..Thứ 7, T2..T7, Chủ nhật, CN
      const weekdayRe = /(?:^|[\s(\[,:\-–—•*📅📌👉])(?:th[ứu]\s*([2-7])|t([2-7])|(ch[ủu]\s*nh[ậa]t|cn))(?=$|[\s)\],.:\-–—])/i;
      const wdMatch = work.match(weekdayRe);
      if (wdMatch) {
        if (!detectedDate) {
          let offset = 0;
          if (wdMatch[1]) offset = parseInt(wdMatch[1], 10) - 2;
          else if (wdMatch[2]) offset = parseInt(wdMatch[2], 10) - 2;
          else if (wdMatch[3]) offset = 6; // Chủ nhật = weekStartDate (T2) + 6
          detectedDate = formatDateISO(addDays(weekStartDate, offset));
        }
        work = work.replace(wdMatch[0], ' ');
      }

      if (detectedDate) {
        contextDate = detectedDate;
      }

      // 4. Nhận diện khung giờ (ưu tiên khoảng giờ trước, sau đó mới giờ đơn lẻ)
      let startMin = null;
      let endMin = null;

      // 4a. Khoảng giờ: 19h30-21h30, 20h-21h30, 19:30 - 21:00, 7h30-9h, 19h-21h, 8 - 10h
      const rangeRe = /(?:(?:từ|tu)\s+)?\b(\d{1,2})(?:\s*([hg])\s*(\d{2})?|:(\d{2}))?\s*(sáng|sang|trưa|trua|chiều|chieu|tối|toi|đêm|dem|am|pm)?\s*(?:[-–—~]|đến|den|tới|toi)\s*(\d{1,2})(?:\s*([hg])\s*(\d{2})?|:(\d{2}))\s*(sáng|sang|trưa|trua|chiều|chieu|tối|toi|đêm|dem|am|pm)?(?=$|[\s)\],.;:\-–—])/i;
      const rangeMatch = work.match(rangeRe);
      if (rangeMatch) {
        const lh = rangeMatch[1];
        const lUnit = rangeMatch[2];
        const lMin = lUnit ? rangeMatch[3] : rangeMatch[4];
        const lHint = rangeMatch[5];
        const rh = rangeMatch[6];
        const rUnit = rangeMatch[7];
        const rMin = rUnit ? rangeMatch[8] : rangeMatch[9];
        const rHint = rangeMatch[10];

        const effectiveLHint = lHint || rHint || '';
        const s = parseMeridiemHour(lh, lMin, effectiveLHint);
        let e = parseMeridiemHour(rh, rMin, rHint || lHint || '');
        if (s !== null && e !== null) {
          if (e <= s && e < 12 * 60 && s >= 12 * 60) {
            e += 12 * 60;
          }
          if (e > s) {
            startMin = s;
            endMin = e;
            work = work.replace(rangeMatch[0], ' ');
          }
        }
      }

      // 4b. Giờ đơn lẻ (bắt buộc có đơn vị h / g hoặc :MM, không bắt nhầm số bài/đề như "số 04" hay "Câu 12")
      if (startMin === null) {
        const singleRe = /(?:(?:lúc|luc|vào|vao)\s+)?\b(?:(\d{1,2})\s*([hg])\s*(\d{2})?|(\d{1,2}):(\d{2}))\s*(sáng|sang|trưa|trua|chiều|chieu|tối|toi|đêm|dem|am|pm)?(?=$|[\s)\],.;:\-–—])/i;
        const singleMatch = work.match(singleRe);
        if (singleMatch) {
          const h = singleMatch[1] || singleMatch[4];
          const m = singleMatch[2] ? singleMatch[3] : singleMatch[5];
          const hint = singleMatch[6];
          const s = parseMeridiemHour(h, m, hint);
          if (s !== null) {
            startMin = s;
            endMin = Math.min(END_MIN, s + defaultDurationMin);
            work = work.replace(singleMatch[0], ' ');
          }
        }
      }

      // Nếu dòng không có giờ: chỉ giữ vai trò header ngày (nếu có detectedDate), bỏ qua không tạo task
      if (startMin === null) {
        continue;
      }

      // Chuẩn hóa khung giờ nằm trong [START_MIN, END_MIN]
      startMin = Math.max(START_MIN, Math.min(END_MIN - 15, startMin));
      endMin = Math.max(startMin + 15, Math.min(END_MIN, endMin));

      const itemDate = detectedDate || contextDate || formatDateISO(new Date());
      const title = cleanTitleText(work) || 'Buổi học livestream';
      const subject = guessSubjectFromLine(rawLine, defaultSubject);

      results.push({
        id: uid(),
        selected: true,
        date: itemDate,
        startMin,
        endMin,
        subject,
        title,
        lessonLinks: urls
      });
    }

    return results;
  }

  // ================= MODAL UI & INTERACTIONS =================

  function injectSmartScheduleModal() {
    if (document.getElementById('modal-smart-schedule')) return;

    const modalHtml = `
      <div class="modal-backdrop hidden" id="modal-smart-schedule">
        <div class="modal-box modal-xl">
          <div class="modal-header">
            <div>
              <h2>📋 Dán lịch học nhanh (Smart Paste)</h2>
              <div class="smart-sched-subtitle">Dán tin nhắn lịch livestream từ Group Facebook / Zalo — tự tách ngày, giờ, môn, link và kiểm tra trùng TKB.</div>
            </div>
            <button type="button" class="btn-icon" data-close-modal="modal-smart-schedule">✕</button>
          </div>
          <div class="modal-body">
            <div class="smart-sched-input-head">
              <label for="smart-schedule-input">Nội dung lịch học tiếng Việt</label>
              <div class="smart-sched-input-actions">
                <button type="button" class="btn-ghost btn-sm" id="btn-smart-sched-sample">✨ Dán ví dụ mẫu</button>
                <button type="button" class="btn-ghost btn-sm" id="btn-smart-sched-clear">Xóa</button>
              </div>
            </div>
            <textarea id="smart-schedule-input" class="smart-sched-textarea" rows="5" placeholder="VD:&#10;T3 20h00: Live Toán TE - Nguyên hàm từng phần https://tenschool.vn/bai1&#10;Thứ 7 (12/12):&#10;- 08h30: Tổng ôn Vật lí hạt nhân (Mapstudy)&#10;- 19h-21h: Luyện đề HSG Toán TP.HCM"></textarea>

            <div class="smart-sched-config">
              <div class="form-group">
                <label for="smart-sched-default-subject">Môn mặc định</label>
                <select id="smart-sched-default-subject">
                  <option value="hsg">HSG Toán</option>
                  <option value="toan" selected>Toán TN</option>
                  <option value="ly">Vật lí</option>
                  <option value="hoa">Hóa học</option>
                  <option value="other">Khác</option>
                </select>
              </div>
              <div class="form-group">
                <label for="smart-sched-default-duration">Thời lượng mặc định</label>
                <select id="smart-sched-default-duration">
                  <option value="60">60 phút (1 tiếng)</option>
                  <option value="90" selected>90 phút (1.5 tiếng)</option>
                  <option value="120">120 phút (2 tiếng)</option>
                </select>
              </div>
              <div class="form-group">
                <label for="smart-sched-week-mode">Tuần áp dụng (khi ghi T2–CN)</label>
                <select id="smart-sched-week-mode">
                  <option value="current" selected>Tuần đang xem trên Lịch</option>
                  <option value="next">Tuần sau</option>
                </select>
              </div>
            </div>

            <div id="smart-schedule-ai-slot" class="smart-sched-ai-slot"></div>

            <div class="smart-sched-preview-head">
              <div class="smart-sched-preview-title">
                <strong>Xem trước &amp; Chỉnh sửa</strong>
                <span class="smart-sched-count-pill" id="smart-sched-count-pill">0 buổi</span>
                <span class="smart-sched-conflict-summary hidden" id="smart-sched-conflict-summary"></span>
              </div>
              <button type="button" class="btn-ghost btn-sm hidden" id="btn-smart-sched-toggle-all">Bỏ chọn tất cả</button>
            </div>

            <div id="smart-schedule-preview" class="smart-sched-preview"></div>

            <div class="modal-footer smart-sched-footer">
              <div class="smart-sched-footer-hint">Tự động đối chiếu Tiết học 12A2, TKB cố định &amp; nhiệm vụ đã có.</div>
              <div class="modal-footer-right">
                <button type="button" class="btn-ghost" data-close-modal="modal-smart-schedule">Hủy</button>
                <button type="button" class="btn-primary" id="btn-smart-sched-apply" disabled>✓ Thêm 0 lịch vào Lịch tuần</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHtml);
  }

  function getSelectedWeekStart() {
    const base = typeof currentWeekStart !== 'undefined' && currentWeekStart
      ? getMonday(currentWeekStart)
      : getMonday(new Date());
    const mode = document.getElementById('smart-sched-week-mode')?.value || 'current';
    return mode === 'next' ? addDays(base, 7) : base;
  }

  function runParseAndRender() {
    const textarea = document.getElementById('smart-schedule-input');
    const defaultSubject = document.getElementById('smart-sched-default-subject')?.value || 'toan';
    const defaultDurationMin = parseInt(document.getElementById('smart-sched-default-duration')?.value || '90', 10);
    const weekStartDate = getSelectedWeekStart();

    parsedItems = parseVietnameseScheduleText(textarea?.value || '', {
      weekStartDate,
      defaultDurationMin,
      defaultSubject
    });

    renderPreviewList();
  }

  function formatConflictSummary(conflicts) {
    if (!conflicts.length) return '';
    return conflicts
      .slice(0, 2)
      .map((c) => `${c.label} (${minToTimeStr(c.startMin)}–${minToTimeStr(c.endMin)})`)
      .join(', ') + (conflicts.length > 2 ? ` +${conflicts.length - 2}` : '');
  }

  function updateSummaryAndApplyBtn() {
    const selectedCount = parsedItems.filter((it) => it.selected).length;
    const conflictCount = parsedItems.filter((it) => {
      if (!it.selected) return false;
      return findConflicts(it.date, it.startMin, it.endMin).length > 0;
    }).length;

    const countPill = document.getElementById('smart-sched-count-pill');
    if (countPill) countPill.textContent = `${parsedItems.length} buổi`;

    const conflictSum = document.getElementById('smart-sched-conflict-summary');
    if (conflictSum) {
      if (conflictCount > 0) {
        conflictSum.textContent = `⚠ ${conflictCount} buổi trùng giờ`;
        conflictSum.classList.remove('hidden');
      } else {
        conflictSum.classList.add('hidden');
      }
    }

    const toggleBtn = document.getElementById('btn-smart-sched-toggle-all');
    if (toggleBtn) {
      toggleBtn.classList.toggle('hidden', parsedItems.length === 0);
      const allSelected = parsedItems.length > 0 && selectedCount === parsedItems.length;
      toggleBtn.textContent = allSelected ? 'Bỏ chọn tất cả' : 'Chọn tất cả';
    }

    const applyBtn = document.getElementById('btn-smart-sched-apply');
    if (applyBtn) {
      applyBtn.disabled = selectedCount === 0;
      applyBtn.textContent = `✓ Thêm ${selectedCount} lịch vào Lịch tuần`;
    }
  }

  function renderPreviewList() {
    const container = document.getElementById('smart-schedule-preview');
    if (!container) return;

    if (!parsedItems.length) {
      container.innerHTML = `
        <div class="smart-sched-empty">
          Dán tin nhắn lịch livestream vào ô trên (hoặc nhấn <strong>✨ Dán ví dụ mẫu</strong>) để xem trước danh sách buổi học.
        </div>
      `;
      updateSummaryAndApplyBtn();
      return;
    }

    container.innerHTML = parsedItems.map((item, idx) => {
      const conflicts = findConflicts(item.date, item.startMin, item.endMin);
      const hasConflict = conflicts.length > 0;
      const linksCount = Array.isArray(item.lessonLinks) ? item.lessonLinks.length : 0;
      const linksTooltip = linksCount
        ? item.lessonLinks.map((l) => `${l.title}: ${l.url}`).join('\n')
        : '';

      const subjectOptions = ['hsg', 'toan', 'ly', 'hoa', 'other']
        .map((key) => {
          const label = SUBJECTS[key]?.name || key;
          return `<option value="${key}" ${item.subject === key ? 'selected' : ''}>${escapeHtml(label)}</option>`;
        })
        .join('');

      return `
        <div class="smart-sched-row ${item.selected ? '' : 'is-unchecked'} ${hasConflict ? 'has-conflict' : ''}" data-idx="${idx}">
          <div class="smart-sched-row-top">
            <label class="smart-sched-check-wrap" title="Chọn thêm buổi này">
              <input type="checkbox" class="smart-sched-check" data-idx="${idx}" ${item.selected ? 'checked' : ''} />
            </label>
            <input type="text" class="smart-sched-title-input" data-idx="${idx}" value="${escapeHtml(item.title)}" placeholder="Tên buổi học..." />
            <button type="button" class="btn-icon btn-xs btn-icon-danger smart-sched-del" data-idx="${idx}" title="Xóa dòng này">✕</button>
          </div>
          <div class="smart-sched-row-fields">
            <input type="date" class="smart-sched-date" data-idx="${idx}" value="${escapeHtml(item.date)}" />
            <div class="smart-sched-time-pair">
              <input type="text" class="smart-sched-time smart-sched-start" data-idx="${idx}" value="${escapeHtml(minToTimeStr(item.startMin))}" placeholder="20:00" maxlength="5" />
              <span class="smart-sched-time-sep">–</span>
              <input type="text" class="smart-sched-time smart-sched-end" data-idx="${idx}" value="${escapeHtml(minToTimeStr(item.endMin))}" placeholder="21:30" maxlength="5" />
            </div>
            <select class="smart-sched-subject" data-idx="${idx}">${subjectOptions}</select>
          </div>
          <div class="smart-sched-row-meta ${(linksCount > 0 || hasConflict) ? '' : 'hidden'}" data-meta-idx="${idx}">
            ${linksCount > 0 ? `<span class="smart-sched-link-pill" title="${escapeHtml(linksTooltip)}">🔗 ${linksCount} link đính kèm</span>` : ''}
            ${hasConflict ? `<span class="conflict-pill">⚠ Trùng giờ: ${escapeHtml(formatConflictSummary(conflicts))}</span>` : ''}
          </div>
        </div>
      `;
    }).join('');

    updateSummaryAndApplyBtn();
  }

  function refreshRowConflictUI(idx) {
    const item = parsedItems[idx];
    if (!item) return;
    const rowEl = document.querySelector(`.smart-sched-row[data-idx="${idx}"]`);
    if (!rowEl) return;

    const conflicts = findConflicts(item.date, item.startMin, item.endMin);
    const hasConflict = conflicts.length > 0;
    rowEl.classList.toggle('has-conflict', hasConflict);

    const metaEl = rowEl.querySelector(`[data-meta-idx="${idx}"]`);
    if (metaEl) {
      const linksCount = Array.isArray(item.lessonLinks) ? item.lessonLinks.length : 0;
      const linksTooltip = linksCount
        ? item.lessonLinks.map((l) => `${l.title}: ${l.url}`).join('\n')
        : '';
      metaEl.innerHTML = `
        ${linksCount > 0 ? `<span class="smart-sched-link-pill" title="${escapeHtml(linksTooltip)}">🔗 ${linksCount} link đính kèm</span>` : ''}
        ${hasConflict ? `<span class="conflict-pill">⚠ Trùng giờ: ${escapeHtml(formatConflictSummary(conflicts))}</span>` : ''}
      `;
      metaEl.classList.toggle('hidden', linksCount === 0 && !hasConflict);
    }

    updateSummaryAndApplyBtn();
  }

  function applyParsedScheduleToCalendar() {
    const selected = parsedItems.filter((it) => it.selected);
    if (!selected.length) {
      showToast('Chưa có buổi học nào được chọn!');
      return;
    }

    for (let i = 0; i < selected.length; i++) {
      const it = selected[i];
      if (!it.date || !/^\d{4}-\d{2}-\d{2}$/.test(it.date)) {
        showToast(`Ngày không hợp lệ ở mục "${it.title || i + 1}".`);
        return;
      }
      if (!Number.isFinite(it.startMin) || !Number.isFinite(it.endMin) || it.endMin <= it.startMin) {
        showToast(`Khung giờ không hợp lệ ở mục "${it.title || i + 1}" (04:30–24:00, giờ kết thúc > bắt đầu).`);
        return;
      }
    }

    let earliestDate = null;
    selected.forEach((it) => {
      if (!earliestDate || it.date < earliestDate) earliestDate = it.date;
      state.tasks.push({
        id: uid(),
        title: (it.title || 'Buổi học').trim(),
        date: it.date,
        startMin: it.startMin,
        endMin: it.endMin,
        subject: it.subject || 'toan',
        status: 'todo',
        notes: '',
        lessonLinks: Array.isArray(it.lessonLinks) ? it.lessonLinks.map((l) => ({
          id: l.id || uid(),
          title: l.title || 'Link bài học',
          url: l.url
        })) : [],
        attachments: []
      });
    });

    saveState();
    document.getElementById('modal-smart-schedule')?.classList.add('hidden');
    if (earliestDate && typeof jumpCalendarToDate === 'function') {
      jumpCalendarToDate(earliestDate);
    } else if (typeof renderCalendar === 'function') {
      renderCalendar();
    }
    showToast(`Đã thêm ${selected.length} lịch học vào Lịch tuần!`);
  }

  function openSmartScheduleModal(presetText) {
    injectSmartScheduleModal();
    const modal = document.getElementById('modal-smart-schedule');
    const textarea = document.getElementById('smart-schedule-input');
    if (!modal || !textarea) return;

    if (typeof presetText === 'string') {
      textarea.value = presetText;
    }
    modal.classList.remove('hidden');
    runParseAndRender();
    setTimeout(() => textarea.focus(), 40);
  }

  function bindSmartScheduleEvents() {
    const openBtn = document.getElementById('btn-open-smart-schedule');
    if (openBtn && !openBtn.dataset.boundSmart) {
      openBtn.dataset.boundSmart = '1';
      openBtn.addEventListener('click', () => openSmartScheduleModal());
    }

    const modal = document.getElementById('modal-smart-schedule');
    if (!modal || modal.dataset.boundSmart) return;
    modal.dataset.boundSmart = '1';

    // Close modal on backdrop click or close buttons
    modal.addEventListener('click', (e) => {
      if (e.target === modal || e.target.closest('[data-close-modal="modal-smart-schedule"]')) {
        modal.classList.add('hidden');
      }
    });

    const textarea = document.getElementById('smart-schedule-input');
    if (textarea) {
      textarea.addEventListener('input', (e) => {
        if (!e.isComposing) runParseAndRender();
      });
      textarea.addEventListener('compositionend', () => {
        runParseAndRender();
      });
    }

    ['smart-sched-default-subject', 'smart-sched-default-duration', 'smart-sched-week-mode'].forEach((id) => {
      document.getElementById(id)?.addEventListener('change', runParseAndRender);
    });

    document.getElementById('btn-smart-sched-sample')?.addEventListener('click', () => {
      if (textarea) {
        textarea.value = SAMPLE_SCHEDULE_TEXT;
        runParseAndRender();
      }
    });

    document.getElementById('btn-smart-sched-clear')?.addEventListener('click', () => {
      if (textarea) {
        textarea.value = '';
        runParseAndRender();
        textarea.focus();
      }
    });

    document.getElementById('btn-smart-sched-toggle-all')?.addEventListener('click', () => {
      const allSelected = parsedItems.length > 0 && parsedItems.every((it) => it.selected);
      parsedItems.forEach((it) => { it.selected = !allSelected; });
      renderPreviewList();
    });

    document.getElementById('btn-smart-sched-apply')?.addEventListener('click', applyParsedScheduleToCalendar);

    // Event delegation for preview list edits
    const preview = document.getElementById('smart-schedule-preview');
    if (preview) {
      preview.addEventListener('change', (e) => {
        const idx = parseInt(e.target.dataset.idx, 10);
        if (isNaN(idx) || !parsedItems[idx]) return;
        const item = parsedItems[idx];

        if (e.target.classList.contains('smart-sched-check')) {
          item.selected = e.target.checked;
          e.target.closest('.smart-sched-row')?.classList.toggle('is-unchecked', !item.selected);
          updateSummaryAndApplyBtn();
        } else if (e.target.classList.contains('smart-sched-date')) {
          item.date = e.target.value;
          refreshRowConflictUI(idx);
        } else if (e.target.classList.contains('smart-sched-subject')) {
          item.subject = e.target.value;
        } else if (e.target.classList.contains('smart-sched-start')) {
          const parsed = parseFlexibleTime(e.target.value);
          if (parsed !== null) {
            item.startMin = parsed;
            e.target.value = minToTimeStr(parsed);
            e.target.classList.remove('is-invalid');
          } else {
            item.startMin = NaN;
            e.target.classList.add('is-invalid');
          }
          refreshRowConflictUI(idx);
        } else if (e.target.classList.contains('smart-sched-end')) {
          const parsed = parseFlexibleTime(e.target.value);
          if (parsed !== null) {
            item.endMin = parsed;
            e.target.value = minToTimeStr(parsed);
            e.target.classList.remove('is-invalid');
          } else {
            item.endMin = NaN;
            e.target.classList.add('is-invalid');
          }
          refreshRowConflictUI(idx);
        }
      });

      preview.addEventListener('input', (e) => {
        if (e.target.classList.contains('smart-sched-title-input')) {
          const idx = parseInt(e.target.dataset.idx, 10);
          if (!isNaN(idx) && parsedItems[idx]) {
            parsedItems[idx].title = e.target.value;
          }
        }
      });

      preview.addEventListener('click', (e) => {
        const delBtn = e.target.closest('.smart-sched-del');
        if (!delBtn) return;
        const idx = parseInt(delBtn.dataset.idx, 10);
        if (!isNaN(idx) && parsedItems[idx]) {
          parsedItems.splice(idx, 1);
          renderPreviewList();
        }
      });
    }
  }

  function initAutomation() {
    injectSmartScheduleModal();
    bindSmartScheduleEvents();
  }

  window.StudyOSAuto = {
    getBusyIntervalsForDate,
    findConflicts,
    parseVietnameseScheduleText,
    openSmartScheduleModal
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAutomation);
  } else {
    initAutomation();
  }
})();
