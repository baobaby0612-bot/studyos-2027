/* ============================================================================
   StudyOS 2027 — Automation & Gemini AI Module (Phase 3 + Phase 6 + Multi-Source TKB)
   - Phase 3 (A3): getBusyIntervalsForDate, findConflicts, parseVietnameseScheduleText, openSmartScheduleModal
   - Multi-Source TKB Upgrade: FB text/links unwrap, Web HTML paste link recovery, Image OCR,
     Channel quick-filter chips, saved "Khóa mình học" rules, & duplicate task detection.
   - Phase 6 (C1 + C2 + A3 AI): Gemini Client (local key only), #modal-gemini-settings,
     #exam-ai-scan-bar (OCR score sheet), #modal-ai-syllabus (Syllabus tree extractor)
============================================================================ */
(function () {
  'use strict';

  const SAMPLE_SCHEDULE_TEXT = [
    '(Tuần 30/11-6/12) Khóa T & E.N Hóa 12',
    '1/ 21h00 Thứ 2 (LIVE KHÓA E.N) Chữa đề Tinh Hoa số 02 https://tenschool.vn/bai1',
    '2/ 17H45 Thứ 3 (VIDEO WEB) Đề HSG môn Hóa tỉnh Phú Thọ',
    'Thứ 7 (05/12):',
    '- 19h00: Live chữa bài tập Từ Thông (Nhóm I1) https://mapstudy.edu.vn/bai-hoc',
    '- 21h30: (nghỉ - thầy ốm)'
  ].join('\n');

  let parsedItems = [];
  let smartScheduleImage = null;
  let lastParseSource = 'text'; // 'text' | 'ai'
  let detectedWeekLabel = '';
  let showRulesPanel = false;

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

  // ================= URL UNWRAPPING & RICH HTML CLIPBOARD =================

  function unwrapTrackingUrl(rawUrl) {
    let cur = String(rawUrl || '').trim().replace(/[.,;:!?]+$/, '');
    if (!cur) return '';
    if (typeof normalizeUrl === 'function') {
      cur = normalizeUrl(cur);
    }

    for (let hop = 0; hop < 2; hop++) {
      let parsed;
      try {
        parsed = new URL(cur);
      } catch (_) {
        break;
      }
      const host = parsed.hostname.toLowerCase();
      if ((host === 'l.facebook.com' || host === 'lm.facebook.com' || host === 'l.instagram.com') && parsed.searchParams.has('u')) {
        const inner = parsed.searchParams.get('u');
        if (inner && /^https?:\/\//i.test(inner)) {
          cur = inner;
          continue;
        }
      }
      break;
    }

    try {
      const cleanObj = new URL(cur);
      const dropKeys = ['fbclid', 'h', '__tn__', 'mibextid'];
      Array.from(cleanObj.searchParams.keys()).forEach((k) => {
        const lk = k.toLowerCase();
        if (dropKeys.includes(lk) || lk.startsWith('utm_') || /^c\[\d+\]$/.test(lk)) {
          cleanObj.searchParams.delete(k);
        }
      });
      cur = cleanObj.toString();
    } catch (_) {
      // keep cur as-is
    }

    return typeof normalizeUrl === 'function' ? normalizeUrl(cur) : cur;
  }

  function labelForUrl(url, preferredLabel) {
    const cleanPref = String(preferredLabel || '')
      .normalize('NFC')
      .replace(/\s*[→➜➔➝▶>]+\s*$/g, '')
      .replace(/[:;,.\-–—]+$/, '')
      .trim();
    if (cleanPref && !/^https?:\/\//i.test(cleanPref) && !/^(?:link|url)$/i.test(cleanPref)) {
      return cleanPref;
    }
    const lower = String(url || '').toLowerCase();
    if (lower.includes('facebook.com') || lower.includes('fb.com') || lower.includes('fb.watch')) {
      return 'Link Group FB';
    }
    if (lower.includes('tenschool')) return 'Link TenSchool';
    if (lower.includes('mapstudy')) return 'Link Mapstudy';
    if (lower.includes('drive.google') || lower.includes('docs.google')) return cleanPref || 'Tài liệu Drive';
    if (lower.includes('youtube.com') || lower.includes('youtu.be')) return 'Video YouTube';
    if (lower.includes('zoom.us') || lower.includes('meet.google')) return 'Phòng học online';
    return cleanPref || 'Link bài học';
  }

  function extractUrlsFromLine(line, preferredLabel) {
    const urls = [];
    const addUniqueUrl = (rawHref, explicitLabel) => {
      const clean = unwrapTrackingUrl(rawHref);
      if (!clean) return;
      if (!urls.some((u) => u.url === clean)) {
        urls.push({
          id: uid(),
          title: labelForUrl(clean, explicitLabel || preferredLabel),
          url: clean
        });
      }
    };

    // 1. Bóc Markdown links [text](url) trước (FB & Web copy)
    let cleaned = String(line || '').replace(/\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/gi, (_, rawText, rawHref) => {
      const txt = String(rawText || '').trim();
      const looksLikeUrl = /^https?:\/\//i.test(txt) || /^(?:drive|docs)\.google\.com/i.test(txt);
      addUniqueUrl(rawHref, looksLikeUrl ? '' : txt);
      return ' ';
    });

    // 2. Bóc URL trần còn lại (bỏ qua URL cắt cụt "..." nếu đã lấy được URL đầy đủ)
    const hadFullUrls = urls.length > 0;
    cleaned = cleaned.replace(/https?:\/\/[^\s)\]>"'»]+/gi, (raw) => {
      if ((hadFullUrls || raw.includes('/.../')) && raw.includes('...')) {
        return ' ';
      }
      addUniqueUrl(raw, '');
      return ' ';
    });

    return { cleaned, urls };
  }

  function convertClipboardHtmlToRichText(html) {
    const rawHtml = String(html || '').trim();
    if (!rawHtml || typeof DOMParser === 'undefined') {
      return { text: '', recoveredLinksCount: 0 };
    }
    let doc;
    try {
      doc = new DOMParser().parseFromString(rawHtml, 'text/html');
    } catch (_) {
      return { text: '', recoveredLinksCount: 0 };
    }
    const root = doc && doc.body;
    if (!root) return { text: '', recoveredLinksCount: 0 };

    root.querySelectorAll('script, style, noscript, svg, template').forEach((el) => el.remove());

    let recoveredLinksCount = 0;
    const BLOCK_TAGS = new Set([
      'DIV', 'P', 'LI', 'TR', 'SECTION', 'ARTICLE', 'HEADER', 'FOOTER',
      'BLOCKQUOTE', 'PRE', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'TABLE', 'THEAD', 'TBODY'
    ]);

    function isNoiseFacebookLink(url) {
      return /^https?:\/\/(?:www\.|m\.)?facebook\.com\/(?:hashtag\/|photo|watch\/\?|login|reg|policies)/i.test(url);
    }

    function walk(node) {
      if (!node) return '';
      if (node.nodeType === 3) {
        return String(node.nodeValue || '').replace(/[\r\n\t]+/g, ' ');
      }
      if (node.nodeType !== 1) return '';

      const tag = (node.tagName || '').toUpperCase();
      if (tag === 'BR') return '\n';
      if (tag === 'HR') return '\n---\n';

      if (tag === 'A') {
        const rawHref = (node.getAttribute('href') || '').trim();
        const unwrapped = /^https?:\/\//i.test(rawHref) ? unwrapTrackingUrl(rawHref) : '';
        const hasBlockChild = Array.from(node.children || []).some((ch) => BLOCK_TAGS.has((ch.tagName || '').toUpperCase()));
        let innerText = '';
        node.childNodes.forEach((ch) => { innerText += walk(ch); });
        const cleanInner = innerText.replace(/\s+/g, ' ').trim();

        if (unwrapped && !isNoiseFacebookLink(unwrapped)) {
          recoveredLinksCount += 1;
          if (hasBlockChild || cleanInner.length > 140) {
            return `\n${innerText}\n${unwrapped}\n`;
          }
          const looksLikeUrl = /^https?:\/\//i.test(cleanInner) || /^(?:drive|docs)\.google\.com/i.test(cleanInner);
          if (!cleanInner || looksLikeUrl) {
            return ` ${unwrapped} `;
          }
          const label = cleanInner.replace(/\s*[→➜➔➝▶>]+\s*$/g, '').replace(/[\[\]]/g, '').trim();
          return label ? ` [${label}](${unwrapped}) ` : ` ${unwrapped} `;
        }
        return innerText;
      }

      let content = '';
      node.childNodes.forEach((ch) => { content += walk(ch); });

      if (tag === 'TD' || tag === 'TH') {
        return content.trim() ? `${content.trim()} | ` : '';
      }
      if (BLOCK_TAGS.has(tag)) {
        const trimmed = content.replace(/[ \t]+/g, ' ').trim();
        return trimmed ? `\n${trimmed}\n` : '\n';
      }
      return content;
    }

    let out = walk(root);
    out = out
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n[ \t]+/g, '\n')
      .replace(/\s+\|\s*\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    return { text: out, recoveredLinksCount };
  }

  // ================= SAVED COURSE RULES & DUPLICATE DETECTION =================

  function normalizeChannelTag(raw) {
    const s = String(raw || '')
      .normalize('NFC')
      .replace(/^[\s(\[\-–—:,]+|[\s)\]\-–—:,]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!s) return '';

    if (/anh\s*huy/i.test(s)) return 'Anh Huy hỗ trợ';
    if (/live\s*(?:kh[óo]a\s*)?e\.?\s*n/i.test(s)) return 'LIVE KHÓA E.N';
    if (/b[ổo]\s*tr[ợo]\s*tsa|\btsa\b/i.test(s)) return 'TSA';
    if (/video\s*web/i.test(s)) return 'Video web';
    if (/live\s*web/i.test(s)) return 'Live web';
    if (/live\s*page/i.test(s)) return 'Live page';
    if (/fanpage/i.test(s)) return 'Fanpage';
    if (/youtube/i.test(s)) return 'Youtube';
    if (/live\s*zoom|\bzoom\b/i.test(s)) return 'Live Zoom';
    const nhomMatch = s.match(/nh[óo]m\s*(i\d+|m)\b/i);
    if (nhomMatch) return 'Nhóm ' + nhomMatch[1].toUpperCase();

    return s.length > 36 ? s.slice(0, 36).trim() : s;
  }

  function getSmartScheduleRules() {
    const raw = (typeof state !== 'undefined' && state?.settings?.smartScheduleRules) || {};
    const normList = (arr) => {
      if (!Array.isArray(arr)) return [];
      const seen = new Set();
      const out = [];
      arr.forEach((v) => {
        const clean = String(v || '').normalize('NFC').trim();
        const key = clean.toLowerCase();
        if (clean && !seen.has(key)) {
          seen.add(key);
          out.push(clean);
        }
      });
      return out;
    };
    return {
      autoSkipChannels: normList(raw.autoSkipChannels),
      autoSkipKeywords: normList(raw.autoSkipKeywords)
    };
  }

  function saveSmartScheduleRules(rules) {
    if (typeof state === 'undefined') return;
    if (!state.settings || typeof state.settings !== 'object') {
      state.settings = {};
    }
    const normList = (arr) => {
      const seen = new Set();
      const out = [];
      (Array.isArray(arr) ? arr : []).forEach((v) => {
        const clean = String(v || '').normalize('NFC').trim();
        const key = clean.toLowerCase();
        if (clean && !seen.has(key)) {
          seen.add(key);
          out.push(clean);
        }
      });
      return out;
    };
    state.settings.smartScheduleRules = {
      autoSkipChannels: normList(rules?.autoSkipChannels),
      autoSkipKeywords: normList(rules?.autoSkipKeywords)
    };
    if (typeof saveState === 'function') saveState();
  }

  function matchesAutoSkipRule(item, rules) {
    const r = rules || getSmartScheduleRules();
    const ch = String(item?.channel || '').normalize('NFC').trim().toLowerCase();
    if (ch && r.autoSkipChannels.length) {
      const matchedCh = r.autoSkipChannels.find((c) => c.toLowerCase() === ch);
      if (matchedCh) return matchedCh;
    }
    if (r.autoSkipKeywords.length) {
      const timeStr = Number.isFinite(item?.startMin) ? minToTimeStr(item.startMin) : '';
      const haystack = `${item?.channel || ''} ${item?.title || ''} ${timeStr}`.normalize('NFC').toLowerCase();
      const matchedKw = r.autoSkipKeywords.find((kw) => haystack.includes(kw.toLowerCase()));
      if (matchedKw) return matchedKw;
    }
    return '';
  }

  function normalizeTitleForDup(title) {
    return String(title || '')
      .normalize('NFC')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .replace(/\b(?:live|chữa|buổi|khóa|video|bài|đề)\b/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function titleTokenSimilarity(normA, normB) {
    if (!normA || !normB) return 0;
    const setA = new Set(normA.split(' ').filter((w) => w.length >= 2));
    const setB = new Set(normB.split(' ').filter((w) => w.length >= 2));
    if (!setA.size || !setB.size) return normA === normB ? 1 : 0;
    let inter = 0;
    setA.forEach((w) => { if (setB.has(w)) inter++; });
    const union = setA.size + setB.size - inter;
    return union > 0 ? inter / union : 0;
  }

  function findDuplicateCalendarTask(item) {
    if (!item || !item.date || typeof state === 'undefined' || !Array.isArray(state.tasks)) return null;
    const normA = normalizeTitleForDup(item.title);
    for (let i = 0; i < state.tasks.length; i++) {
      const t = state.tasks[i];
      if (!t || t.status === 'canceled' || t.date !== item.date) continue;
      const normB = normalizeTitleForDup(t.title);
      const sim = titleTokenSimilarity(normA, normB);

      const titleMatch = Boolean(
        normA && normB && (
          normA === normB ||
          (Math.min(normA.length, normB.length) >= 8 && (normA.includes(normB) || normB.includes(normA))) ||
          sim >= 0.65
        )
      );
      if (titleMatch) return t;

      const sameSlot = t.subject === item.subject &&
        Number.isFinite(item.startMin) &&
        Math.abs(Number(t.startMin) - Number(item.startMin)) <= 15;
      if (sameSlot && (sim >= 0.3 || !normA || !normB)) {
        return t;
      }
    }
    return null;
  }

  function findConflictsForItem(item) {
    const conflicts = findConflicts(item.date, item.startMin, item.endMin);
    if (!item.duplicateTask) return conflicts;
    const dup = item.duplicateTask;
    const dupLabel = (dup.title || 'Nhiệm vụ').trim();
    return conflicts.filter((c) => !(
      c.source === 'task' &&
      c.startMin === Number(dup.startMin) &&
      c.endMin === Number(dup.endMin) &&
      c.label === dupLabel
    ));
  }

  function isCanceledTitle(title) {
    const s = String(title || '').normalize('NFC').toLowerCase();
    return /(?:^|[\s(\[-])(nghỉ|tạm\s*nghỉ|hủy\s*live|không\s*live|thầy\s*ốm|nghỉ\s*học)(?=$|[\s)\],.:\-–—])/i.test(s);
  }

  function postProcessParsedItems(items) {
    const rules = getSmartScheduleRules();
    return (Array.isArray(items) ? items : []).map((item) => {
      const next = { ...item };
      next.channel = normalizeChannelTag(next.channel || '');
      next.isCanceled = Boolean(next.isCanceled) || isCanceledTitle(next.title);
      next.duplicateTask = findDuplicateCalendarTask(next);
      next.autoSkipReason = matchesAutoSkipRule(next, rules);
      next.selected = !(next.isCanceled || Boolean(next.duplicateTask) || Boolean(next.autoSkipReason));
      return next;
    });
  }

  // ================= DATE, SUBJECT & VIETNAMESE SCHEDULE PARSER =================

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

  function detectDocumentSubject(headerLines) {
    const joined = (headerLines || []).join(' ').normalize('NFC').toLowerCase();
    if (!joined) return '';
    if (/(?:hsg\s*to[áa]n|đ[ộo]i\s*tuy[ểe]n\s*to[áa]n|hsg\s*toan)/i.test(joined)) return 'hsg';
    if (/(?:m[ôo]n\s*h[óo]a|h[óo]a\s*12|h[óo]a\s*h[ọo]c|kh[óo]a\s*t\s*&\s*e\.?\s*n|th[ầa]y\s*tr[ọo]ng)/i.test(joined)) return 'hoa';
    if (/(?:m[ôo]n\s*to[áa]n|kh[óo]a\s*tens|to[áa]n\s*12|to[áa]n\s*2k9|th[ầa]y\s*đ[ứu]c)/i.test(joined)) return 'toan';
    if (/(?:v[ậa]t\s*l[íý]|m[ôo]n\s*l[íý]|th[ầa]y\s*vna|mapstudy)/i.test(joined)) return 'ly';
    return '';
  }

  function guessSubjectFromLine(line, defaultSubject, docSubject) {
    const s = String(line || '').normalize('NFC').toLowerCase();

    // 1. HSG Toán tường minh
    if (/(?:^|[\s(\[.,:\-–—])(hsg\s*to[áa]n|đ[ộo]i\s*tuy[ểe]n\s*to[áa]n|hsg\s*(?:tp\.?\s*)?hcm|tp\.?\s*hcm)(?=$|[\s)\],.:\-–—])/i.test(s)) {
      return 'hsg';
    }

    // 2. Hóa học (loại trừ "tọa độ hóa", "tối ưu hóa", "hưng hóa", "văn hóa", và không khớp nhầm chữ "khóa")
    if (
      /(?:^|[\s(\[.,:\-–—])(m[ôo]n\s*h[óo]a|h[óo]a\s*12|h[óo]a\s*h[ọo]c|kh[óo]a\b[^.!?\n]{0,30}[\s&]h[óo]a|đ[ềe]\s*(?:thi\s*)?h[óo]a|th[ầa]y\s*tr[ọo]ng|este|ester|polymer|polime|đ[iệ]n\s*ph[âa]n|peptit|amin|h[ọo]c\s*k[ỳì]\s*\d+\s*h[óo]a)(?=$|[\s)\],.:\-–—])/i.test(s) ||
      (/(?:^|[\s(\[.,:\-–—])h[óo]a(?=$|[\s)\],.:\-–—])/i.test(s) && !/(?:t[ọo]a\s*đ[ộo]|đ[ạa]i\s*s[ốo]|t[ốo]i\s*[ưu]u|h[ưư]ng|v[ăa]n|chu[ẩa]n)\s*h[óo]a/i.test(s))
    ) {
      return 'hoa';
    }

    // 3. Vật lí
    if (/(?:^|[\s(\[.,:\-–—])(v[ậa]t\s*l[íý]|m[ôo]n\s*l[íý]|th[ầa]y\s*vna|mapstudy|nh[iệ]t\s*h[ọo]c|h[ạa]t\s*nh[âa]n|t[ừu]\s*tr[ườư][ờo]ng|t[ừu]\s*th[ôo]ng|s[óo]ng\s*c[ơơ]|dao\s*đ[ộo]ng|nh[óo]m\s*i[13]|nh[óo]m\s*m)(?=$|[\s)\],.:\-–—])/i.test(s)) {
      return 'ly';
    }

    // 4. Toán
    if (/(?:^|[\s(\[.,:\-–—])(to[áa]n|th[ầa]y\s*đ[ứu]c|tensa|tens|t[íi]ch\s*ph[âa]n|nguy[êe]n\s*h[àa]m|oxyz|h[àa]m\s*s[ốo]|logarit|x[áa]c\s*su[ấa]t|vect[ơo]|h[ệe]\s*th[ứu]c\s*l[ườư][ợo]ng|kh[ốo]i\s*tr[òo]n\s*xoay|t[ốo]i\s*[ưu]u\s*h[àa]m)(?=$|[\s)\],.:\-–—])/i.test(s)) {
      return 'toan';
    }

    // 5. Từ khóa HSG chung: chỉ xếp HSG Toán nếu không thuộc tài liệu Hóa / Lý
    const effectiveFallback = (defaultSubject && defaultSubject !== 'auto') ? defaultSubject : (docSubject || 'toan');
    if (
      /(?:^|[\s(\[.,:\-–—])(hsg|đ[ộo]i\s*tuy[ểe]n)(?=$|[\s)\],.:\-–—])/i.test(s) &&
      docSubject !== 'hoa' &&
      docSubject !== 'ly' &&
      effectiveFallback !== 'hoa' &&
      effectiveFallback !== 'ly'
    ) {
      return 'hsg';
    }

    return effectiveFallback;
  }

  function cleanTitleText(text) {
    let t = String(text || '').normalize('NFC');
    t = t.replace(/\(\s*[-–—:,./]*\s*\)/g, ' ');
    t = t.replace(/\[\s*[-–—:,./]*\s*\]/g, ' ');
    t = t.replace(/^[\s\-–—•*+👉📌📅📆⏰🕐🕒✅🔥✨|>]+/u, '');
    t = t.replace(/^[:;,.\-–—|]+\s*/, '');
    t = t.replace(/\s*[:;,.\-–—|]+$/, '');
    t = t.replace(/\s{2,}/g, ' ').trim();
    return t;
  }

  function parseVietnameseScheduleText(rawText, options) {
    const opts = options || {};
    const baseWeekStart = opts.weekStartDate instanceof Date && !isNaN(opts.weekStartDate.getTime())
      ? getMonday(opts.weekStartDate)
      : (typeof currentWeekStart !== 'undefined' && currentWeekStart ? getMonday(currentWeekStart) : getMonday(new Date()));
    const defaultDurationMin = Number(opts.defaultDurationMin) > 0 ? Number(opts.defaultDurationMin) : 90;
    const defaultSubject = opts.defaultSubject || 'auto';
    const weekMode = opts.weekMode || 'auto';

    const lines = String(rawText || '').normalize('NFC').split(/\r?\n/);

    const timeLineRe = /(?:^|[\s(\[,:\-–—•*/\]])(?:(?:lúc|luc|vào|vao)\s+)?(?:\d{1,2}\s*[hg](?:\d{2})?|\d{1,2}:\d{2})(?=$|[\s)\],.;:\-–—])/i;
    const weekRangeRe = /(?:tuần|từ)?\s*(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\s*[-–—~đến]+\s*(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/i;

    // Pre-scan các dòng tiêu đề đầu tiên trước buổi học có giờ đầu tiên
    const headerLines = [];
    for (let i = 0; i < lines.length && headerLines.length < 10; i++) {
      const ln = lines[i].trim();
      if (!ln) continue;
      if (timeLineRe.test(ln)) break;
      headerLines.push(ln);
    }

    let explicitHeaderYear = null;
    for (let i = 0; i < headerLines.length; i++) {
      const ym = headerLines[i].match(/(?:tháng[^;\n]*\s+)?năm\s*(20\d{2})\b/i);
      if (ym) {
        explicitHeaderYear = parseInt(ym[1], 10);
        break;
      }
    }

    let detectedWeekMonday = null;
    let detectedWeekLabelLocal = '';
    for (let i = 0; i < headerLines.length; i++) {
      const wm = headerLines[i].match(weekRangeRe);
      if (wm) {
        const d1 = parseInt(wm[1], 10);
        const m1 = parseInt(wm[2], 10);
        const y1 = wm[3] ? parseInt(wm[3], 10) : explicitHeaderYear;
        const d2 = parseInt(wm[4], 10);
        const m2 = parseInt(wm[5], 10);
        const iso1 = resolveDayMonthToISO(d1, m1, y1, baseWeekStart);
        if (iso1) {
          const dt1 = parseDateISO(iso1);
          const y2 = wm[6]
            ? parseInt(wm[6], 10)
            : (m2 < m1 ? dt1.getFullYear() + 1 : dt1.getFullYear());
          const iso2 = resolveDayMonthToISO(d2, m2, y2, dt1);
          if (iso2) {
            const diffDays = Math.round((parseDateISO(iso2).getTime() - dt1.getTime()) / 86400000);
            if (diffDays >= 3 && diffDays <= 7) {
              detectedWeekMonday = getMonday(dt1);
              const pad2 = (n) => String(n).padStart(2, '0');
              detectedWeekLabelLocal = `${pad2(d1)}/${pad2(m1)}–${pad2(d2)}/${pad2(m2)}`;
              break;
            }
          }
        }
      }
    }

    const weekStartDate = (weekMode === 'auto' && detectedWeekMonday) ? detectedWeekMonday : baseWeekStart;
    const docSubject = detectDocumentSubject(headerLines);

    const results = [];
    let contextDate = null;
    let pendingBlock = null;
    let lastSessionForLinks = null;
    let pendingLinkLabel = '';

    function finalizePendingBlock() {
      if (!pendingBlock) return;
      const joinedRaw = pendingBlock.rawLines.join(' ');
      const title = cleanTitleText(pendingBlock.title) || 'Buổi học livestream';
      const subject = guessSubjectFromLine(`${title} ${joinedRaw}`, defaultSubject, docSubject);
      const item = {
        id: pendingBlock.id,
        selected: true,
        date: pendingBlock.date,
        startMin: pendingBlock.startMin,
        endMin: pendingBlock.endMin,
        subject,
        title,
        channel: pendingBlock.channel || '',
        isCanceled: isCanceledTitle(title),
        lessonLinks: pendingBlock.lessonLinks
      };
      results.push(item);
      lastSessionForLinks = item;
      pendingBlock = null;
    }

    function extractInlineChannel(text) {
      let channel = '';
      const remaining = String(text || '').replace(/\(\s*([^()]{2,50})\s*\)/g, (full, inner) => {
        if (/(?:live|video\s*web|\btsa\b|anh\s*huy|fanpage|youtube|\bzoom\b|nh[óo]m\s*(?:i\d+|m)\b)/i.test(inner)) {
          const norm = normalizeChannelTag(inner);
          if (norm && !channel) channel = norm;
          return ' ';
        }
        return full;
      });
      return { remaining, channel };
    }

    const noiseLineRe = /^(?:l[ộo]\s*tr[ìi]nh\s*h[ọo]c\b|trang\s*ch[ủu]|b[àa]i\s*h[ọo]c|th[ờo]i\s*kh[óo]a\s*bi[ểe]u\b|tin\s*t[ứu]c|kh[ôo]ng\s*c[óo]\s*l[ịi]ch\s*h[ọo]c\.?|group\s*c[ộo]ng\s*đ[ồo]ng|group\s*chi[ếe]n|d[ấa]u\s*t[íi]ch\s*đ[ãa]\s*h[ọo]c|c[ậa]p\s*nh[ậa]t\s*ng[àa]y\b|th[ốo]ng\s*k[êe]\s*b[àa]i\s*gi[ảa]ng|\(th[ầa]y\s*s[ẽe]\s*c[ậa]p\s*nh[ậa]t)/i;
    const pureChannelLineRe = /^(?:live\s*web|live\s*page|video\s*web|youtube|fanpage|live\s*zoom|nh[óo]m\s*(?:i\d+|m))$/i;
    const sepLineRe = /^[-=_*•·~]{3,}$/;

    for (let i = 0; i < lines.length; i++) {
      const rawLine = lines[i].trim();
      if (!rawLine) continue;

      if (sepLineRe.test(rawLine)) {
        finalizePendingBlock();
        lastSessionForLinks = null;
        pendingLinkLabel = '';
        continue;
      }

      const displayLine = rawLine.replace(/\[([^\]]*)\]\([^)]+\)/g, '$1').trim();
      if (noiseLineRe.test(displayLine)) {
        finalizePendingBlock();
        lastSessionForLinks = null;
        pendingLinkLabel = '';
        continue;
      }

      const { cleaned: lineNoUrls, urls } = extractUrlsFromLine(rawLine, pendingLinkLabel);
      if (urls.length > 0) {
        pendingLinkLabel = '';
      }

      const strippedAfterUrl = lineNoUrls
        .replace(/^[\s\-–—•*👉🔗📌]*(?:link|url|tài\s*liệu|tai\s*lieu|video)?[\s:.\-–—]*/i, '')
        .replace(/^xem\s+b[àa]i\s+[^\s]{1,24}\s*[→➜➔➝▶>]*\s*$/i, '')
        .trim();

      // Dòng chỉ chứa URL (hoặc "Xem bài T3$9 →" đã tách link) -> gắn vào block/buổi phía trên
      if (urls.length > 0 && !strippedAfterUrl) {
        const target = pendingBlock || lastSessionForLinks;
        if (target) {
          urls.forEach((u) => {
            if (!target.lessonLinks.some((x) => x.url === u.url)) {
              target.lessonLinks.push(u);
            }
          });
        }
        continue;
      }

      // Dòng CTA "Xem bài ... →" không kèm URL (copy plain text) -> bỏ qua tránh dính vào tiêu đề
      if (urls.length === 0 && /^xem\s+b[àa]i\s+[^\n]{1,40}(?:→|➜|->)?\s*$/i.test(rawLine)) {
        continue;
      }

      // Dòng nhãn link (VD: "Link:", "Link đề:", "Link đề TSA 03:")
      if (urls.length === 0) {
        const lblMatch = rawLine.match(/^(?:link|t[àa]i\s*li[ệe]u)\s*(?:([^:]{0,40}))?:\s*$/i);
        if (lblMatch) {
          const subLbl = String(lblMatch[1] || '').trim();
          if (/^đ[ềe]$/i.test(subLbl)) pendingLinkLabel = 'Link đề';
          else if (/^đ[ềe]\s+/i.test(subLbl)) pendingLinkLabel = subLbl.replace(/^đ[ềe]\s+/i, 'Đề ');
          else pendingLinkLabel = subLbl || 'Link tài liệu';
          continue;
        }
      }

      // Dòng chrome / footer / không có lịch học
      if (noiseLineRe.test(lineNoUrls.trim())) {
        finalizePendingBlock();
        lastSessionForLinks = null;
        pendingLinkLabel = '';
        continue;
      }

      // Bỏ qua dòng tiêu đề tuần (không chứa giờ)
      if (weekRangeRe.test(lineNoUrls) && !timeLineRe.test(lineNoUrls)) {
        continue;
      }

      // Dòng chỉ ghi kênh/địa điểm ngay trong block nhiều dòng (VD: "Live web", "Video web", "Live page")
      if (pendingBlock && pureChannelLineRe.test(lineNoUrls.trim())) {
        pendingBlock.channel = normalizeChannelTag(lineNoUrls.trim());
        continue;
      }

      // Badge "HÔM NAY" đứng riêng 1 dòng dưới "Thứ 6"
      if (contextDate && /^h[ôo]m\s*nay$/i.test(lineNoUrls.trim())) {
        continue;
      }

      let work = lineNoUrls;
      let detectedDate = null;

      // 1. Nhận diện ngày cụ thể: dd/mm/yyyy hoặc dd/mm (tránh nhầm "thi ngày 29/11")
      const explicitDateRe = /(?:^|[\s(\[,:\-–—•*📅📌👉])(?:ngày|ngay)?\s*(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?=$|[\s)\],.:\-–—])/gi;
      let dm;
      while ((dm = explicitDateRe.exec(work)) !== null) {
        const beforeStr = work.slice(0, dm.index);
        if (/(?:thi|ki[ểe]m\s*tra|kt)\s*$/i.test(beforeStr)) {
          continue;
        }
        const d = parseInt(dm[1], 10);
        const m = parseInt(dm[2], 10);
        const y = dm[3] ? parseInt(dm[3], 10) : explicitHeaderYear;
        const iso = resolveDayMonthToISO(d, m, y, weekStartDate);
        if (iso) {
          detectedDate = iso;
          work = work.slice(0, dm.index) + ' ' + work.slice(dm.index + dm[0].length);
          break;
        }
      }

      // 2. Nhận diện Thứ 2..Thứ 7, T2..T7, Chủ nhật, CN (ưu tiên trước badge HÔM NAY)
      const weekdayRe = /(?:^|[\s(\[,:\-–—•*📅📌👉])(?:th[ứu]\s*([2-7])|t([2-7])|(ch[ủu]\s*nh[ậa]t|cn))(?=$|[\s)\],.:\-–—])/i;
      const wdMatch = work.match(weekdayRe);
      if (wdMatch) {
        if (!detectedDate) {
          let offset = 0;
          if (wdMatch[1]) offset = parseInt(wdMatch[1], 10) - 2;
          else if (wdMatch[2]) offset = parseInt(wdMatch[2], 10) - 2;
          else if (wdMatch[3]) offset = 6;
          detectedDate = formatDateISO(addDays(weekStartDate, offset));
        }
        work = work.replace(wdMatch[0], ' ');
        work = work.replace(/\b(?:h[ôo]m\s*nay|hom\s*nay)\b/ig, ' ');
      }

      // 3. Nhận diện từ khóa ngày tương đối (bảo toàn buổi tối/chiều/sáng cho parse giờ)
      const relDateRe = /(?:^|[\s(\[,:\-–—•*📅📌👉])(?:(s[áa]ng|tr[ưu]a|chi[ềe]u|t[ốo]i|đ[êe]m)\s*nay|(h[ôo]m\s*nay|hom\s*nay|ng[àa]y\s*mai|ngay\s*mai|ng[àa]y\s*kia|ngay\s*kia))(?=$|[\s)\],.:\-–—])/i;
      const relMatch = work.match(relDateRe);
      if (relMatch) {
        if (relMatch[1]) {
          // "tối nay" / "chiều nay"... -> giữ lại từ buổi ("tối"), và nếu đã có contextDate trong tuần thì giữ contextDate!
          work = work.replace(relMatch[0], ' ' + relMatch[1] + ' ');
          if (!detectedDate) {
            detectedDate = contextDate || formatDateISO(new Date());
          }
        } else if (relMatch[2]) {
          const token = relMatch[2].toLowerCase().replace(/\s+/g, ' ');
          const today = new Date();
          let offset = 0;
          if (token.includes('mai')) offset = 1;
          else if (token.includes('kia')) offset = 2;
          if (!detectedDate) {
            detectedDate = formatDateISO(addDays(today, offset));
          }
          work = work.replace(relMatch[0], ' ');
        }
      }

      // 4. Nhận diện khung giờ (khoảng giờ trước, sau đó giờ đơn lẻ)
      let startMin = null;
      let endMin = null;

      const rangeRe = /(?:(?:t[ừu])\s+)?\b(\d{1,2})(?:([hg])(\d{2})?|:(\d{2}))?\s*(s[áa]ng|tr[ưu]a|chi[ềe]u|t[ốo]i|đ[êe]m|am|pm)?\s*(?:[-–—~]|đ[ếe]n|t[ớo]i)\s*(\d{1,2})(?:([hg])(\d{2})?|:(\d{2}))\s*(s[áa]ng|tr[ưu]a|chi[ềe]u|t[ốo]i|đ[êe]m|am|pm)?(?=$|[\s)\],.;:\-–—])/i;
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

        const s = parseMeridiemHour(lh, lMin, lHint || rHint || '');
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

      if (startMin === null) {
        const singleRe = /(?:(?:l[úu]c|v[àa]o)\s+)?\b(?:(\d{1,2})([hg])(\d{2})?|(\d{1,2}):(\d{2}))\s*(s[áa]ng|tr[ưu]a|chi[ềe]u|t[ốo]i|đ[êe]m|am|pm)?(?=$|[\s)\],.;:\-–—])/i;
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

      // Dòng không có giờ
      if (startMin === null) {
        if (detectedDate) {
          // Header ngày mới (VD: "Thứ 2", "Thứ 6 HÔM NAY", "Thứ 7 (12/12):")
          finalizePendingBlock();
          contextDate = detectedDate;
          lastSessionForLinks = null;
          pendingLinkLabel = '';
          continue;
        }
        if (pendingBlock) {
          const { remaining, channel: inlineCh } = extractInlineChannel(work);
          if (inlineCh && !pendingBlock.channel) {
            pendingBlock.channel = inlineCh;
          }
          const partTitle = cleanTitleText(remaining);
          if (partTitle) {
            pendingBlock.title = pendingBlock.title ? `${pendingBlock.title} + ${partTitle}` : partTitle;
          }
          pendingBlock.rawLines.push(rawLine);
          urls.forEach((u) => {
            if (!pendingBlock.lessonLinks.some((x) => x.url === u.url)) {
              pendingBlock.lessonLinks.push(u);
            }
          });
        }
        continue;
      }

      // Có giờ -> chốt block cũ (nếu đang mở) trước khi tạo buổi mới
      finalizePendingBlock();
      pendingLinkLabel = '';
      if (detectedDate) {
        contextDate = detectedDate;
      }

      startMin = Math.max(START_MIN, Math.min(END_MIN - 15, startMin));
      endMin = Math.max(startMin + 15, Math.min(END_MIN, endMin));
      const itemDate = detectedDate || contextDate || formatDateISO(new Date());

      // Bóc số thứ tự đầu dòng ("1/", "7[TB]") & nhãn kênh trong ngoặc
      work = work
        .replace(/^\s*\d+\s*\[TB\]\s*/i, '')
        .replace(/^\s*\[TB\]\s*/i, '')
        .replace(/^\s*\d+\s*[/.)]\s*/, '');

      const { remaining: afterCh, channel: inlineCh } = extractInlineChannel(work);
      const inlineTitle = cleanTitleText(afterCh);

      if (!inlineTitle) {
        // Dòng chỉ có giờ (bố cục nhiều dòng kiểu Web Toán: "19h" -> dòng sau mới là tên bài)
        pendingBlock = {
          id: uid(),
          date: itemDate,
          startMin,
          endMin,
          title: '',
          channel: inlineCh || '',
          rawLines: [rawLine],
          lessonLinks: urls.slice()
        };
        lastSessionForLinks = pendingBlock;
      } else {
        const subject = guessSubjectFromLine(`${inlineTitle} ${rawLine}`, defaultSubject, docSubject);
        const item = {
          id: uid(),
          selected: true,
          date: itemDate,
          startMin,
          endMin,
          subject,
          title: inlineTitle,
          channel: inlineCh || '',
          isCanceled: isCanceledTitle(inlineTitle),
          lessonLinks: urls
        };
        results.push(item);
        lastSessionForLinks = item;
      }
    }

    finalizePendingBlock();

    parseVietnameseScheduleText.lastMeta = {
      detectedWeekLabel: detectedWeekLabelLocal,
      docSubject
    };

    return postProcessParsedItems(results);
  }

  // ================= MODAL UI & INTERACTIONS =================
  let activeScheduleTab = 'smart';

  function injectSmartScheduleModal() {
    if (document.getElementById('modal-smart-schedule')) return;

    const modalHtml = `
      <div class="modal-backdrop hidden" id="modal-smart-schedule">
        <div class="modal-box modal-xl sched-hub-modal-box">
          <div class="modal-header">
            <div>
              <h2>📅 Lịch học nhanh &amp; TKB Toán TENS</h2>
              <div class="smart-sched-subtitle" id="sched-hub-subtitle">Dán lịch từ Group Facebook, copy trực tiếp từ Web TKB (giữ link), hoặc Ctrl+V dán ảnh lịch.</div>
            </div>
            <button type="button" class="btn-icon" data-close-modal="modal-smart-schedule">✕</button>
          </div>
          <div class="sched-hub-tabs-bar">
            <div class="sched-hub-tabs" id="sched-hub-tabs" role="tablist" aria-label="Nguồn thêm lịch">
              <button type="button" class="sched-hub-tab-btn active" data-sched-tab="smart" role="tab" aria-selected="true">📋 Dán lịch nhanh</button>
              <button type="button" class="sched-hub-tab-btn" data-sched-tab="tenschool" role="tab" aria-selected="false">📅 TKB Toán TENS</button>
            </div>
          </div>
          <div class="sched-hub-pane" id="sched-hub-pane-smart">
            <div class="modal-body">
              <div class="smart-sched-input-head">
                <label for="smart-schedule-input">Nội dung lịch học (Text / Web TKB / Group FB)</label>
                <div class="smart-sched-input-actions">
                  <button type="button" class="btn-ghost btn-sm" id="btn-smart-sched-sample">✨ Dán ví dụ mẫu</button>
                  <button type="button" class="btn-ghost btn-sm" id="btn-smart-sched-clear">Xóa</button>
                </div>
              </div>
              <textarea id="smart-schedule-input" class="smart-sched-textarea" rows="5" placeholder="Dán lịch học từ Group Facebook (Hóa), copy trực tiếp từ trang Thời khóa biểu (Toán — tự giữ link Xem bài), hoặc Ctrl+V dán ảnh lịch (Vật lí)..."></textarea>

              <div class="smart-sched-img-box">
                <div class="ai-image-dropzone compact smart-sched-img-dropzone" id="smart-sched-img-dropzone">
                  <div class="ai-drop-text">
                    📷 <strong>Ctrl+V dán ảnh lịch</strong> hoặc <span class="dropzone-pick-link">chọn file ảnh</span> <span class="smart-sched-img-sub">(Lịch ảnh Thầy VNA / chụp màn hình Web TKB)</span>
                  </div>
                  <input type="file" id="smart-sched-img-input" accept="image/*" hidden />
                </div>
                <div class="ai-img-preview-row hidden" id="smart-sched-img-preview-wrap">
                  <img id="smart-sched-img-thumb" class="ai-img-thumb" alt="Ảnh lịch học" />
                  <div class="ai-img-preview-meta">
                    <div class="ai-img-preview-name" id="smart-sched-img-name">Ảnh lịch học</div>
                    <div class="ai-img-preview-actions">
                      <button type="button" class="btn-primary btn-sm" id="btn-smart-sched-scan-img">✨ Quét ảnh bằng Gemini</button>
                      <button type="button" class="btn-ghost btn-sm" id="btn-smart-sched-clear-img">✕ Xóa ảnh</button>
                    </div>
                  </div>
                </div>
                <div class="ai-inline-status hidden" id="smart-sched-ai-status"></div>
              </div>

              <div class="smart-sched-config">
                <div class="form-group">
                  <label for="smart-sched-default-subject">Môn mặc định</label>
                  <select id="smart-sched-default-subject">
                    <option value="auto" selected>✨ Tự nhận theo nội dung</option>
                    <option value="hsg">HSG Toán</option>
                    <option value="toan">Toán TN</option>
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
                    <option value="auto" selected>Tự nhận theo tiêu đề tuần</option>
                    <option value="current">Tuần đang xem trên Lịch</option>
                    <option value="next">Tuần sau</option>
                  </select>
                </div>
              </div>

              <div id="smart-schedule-ai-slot" class="smart-sched-ai-slot"></div>

              <div class="smart-sched-preview-head">
                <div class="smart-sched-preview-title">
                  <strong>Xem trước &amp; Chỉnh sửa</strong>
                  <span class="smart-sched-count-pill" id="smart-sched-count-pill">0 buổi</span>
                  <span class="smart-sched-week-pill hidden" id="smart-sched-week-pill"></span>
                  <span class="smart-sched-dup-summary hidden" id="smart-sched-dup-summary"></span>
                  <span class="smart-sched-conflict-summary hidden" id="smart-sched-conflict-summary"></span>
                </div>
                <button type="button" class="btn-ghost btn-sm hidden" id="btn-smart-sched-toggle-all">Bỏ chọn tất cả</button>
              </div>

              <div class="smart-sched-filter-bar hidden" id="smart-sched-filter-bar">
                <div class="smart-sched-filter-chips" id="smart-sched-filter-chips"></div>
                <button type="button" class="btn-ghost btn-sm" id="btn-smart-sched-toggle-rules">⚙ Quy tắc khóa học</button>
              </div>

              <div class="smart-sched-rules-panel hidden" id="smart-sched-rules-panel">
                <div class="smart-sched-rules-head">
                  <div class="smart-sched-rules-desc">Các kênh hoặc từ khóa lưu tại đây sẽ tự động <strong>bỏ tick sẵn</strong> ở những lần dán lịch tuần sau.</div>
                  <button type="button" class="btn-ghost btn-sm accent-outline" id="btn-smart-sched-save-unchecked">💾 Lưu các kênh đang bỏ chọn</button>
                </div>
                <div class="smart-sched-rules-tags" id="smart-sched-rules-tags"></div>
                <div class="smart-sched-rule-add-row">
                  <input type="text" id="smart-sched-rule-keyword-input" class="smart-sched-rule-input" placeholder="Thêm từ khóa tự bỏ tick (VD: TSA, 7-8 điểm, 05:00, anh Huy)..." />
                  <button type="button" class="btn-ghost btn-sm" id="btn-smart-sched-add-keyword">+ Thêm từ khóa</button>
                </div>
              </div>

              <div id="smart-schedule-preview" class="smart-sched-preview"></div>

              <div class="modal-footer smart-sched-footer">
                <div class="smart-sched-footer-hint">Tự động đối chiếu Tiết học 12A2, TKB cố định, lịch đã có &amp; quy tắc khóa học.</div>
                <div class="modal-footer-right">
                  <button type="button" class="btn-ghost" data-close-modal="modal-smart-schedule">Hủy</button>
                  <button type="button" class="btn-primary" id="btn-smart-sched-apply" disabled>✓ Thêm 0 lịch vào Lịch tuần</button>
                </div>
              </div>
            </div>
          </div>
          <div class="sched-hub-pane hidden" id="sched-hub-pane-tenschool"></div>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHtml);
  }

  function getSelectedWeekStart() {
    const base = typeof currentWeekStart !== 'undefined' && currentWeekStart
      ? getMonday(currentWeekStart)
      : getMonday(new Date());
    const mode = document.getElementById('smart-sched-week-mode')?.value || 'auto';
    return mode === 'next' ? addDays(base, 7) : base;
  }

  function runParseAndRender() {
    lastParseSource = 'text';
    const textarea = document.getElementById('smart-schedule-input');
    const defaultSubject = document.getElementById('smart-sched-default-subject')?.value || 'auto';
    const defaultDurationMin = parseInt(document.getElementById('smart-sched-default-duration')?.value || '90', 10);
    const weekMode = document.getElementById('smart-sched-week-mode')?.value || 'auto';
    const weekStartDate = getSelectedWeekStart();

    parsedItems = parseVietnameseScheduleText(textarea?.value || '', {
      weekStartDate,
      weekMode,
      defaultDurationMin,
      defaultSubject
    });

    detectedWeekLabel = (weekMode === 'auto' && parseVietnameseScheduleText.lastMeta?.detectedWeekLabel) || '';
    renderPreviewList();
  }

  function formatConflictSummary(conflicts) {
    if (!conflicts.length) return '';
    return conflicts
      .slice(0, 2)
      .map((c) => `${c.label} (${minToTimeStr(c.startMin)}–${minToTimeStr(c.endMin)})`)
      .join(', ') + (conflicts.length > 2 ? ` +${conflicts.length - 2}` : '');
  }

  function renderFilterAndRulesBar() {
    const filterBar = document.getElementById('smart-sched-filter-bar');
    const chipsWrap = document.getElementById('smart-sched-filter-chips');
    const rulesPanel = document.getElementById('smart-sched-rules-panel');
    const rulesTagsWrap = document.getElementById('smart-sched-rules-tags');

    const rules = getSmartScheduleRules();
    const skipChannelSet = new Set(rules.autoSkipChannels.map((c) => c.toLowerCase()));

    if (filterBar && chipsWrap) {
      const groupMap = new Map();
      parsedItems.forEach((it) => {
        const key = it.channel ? it.channel : '__none__';
        if (!groupMap.has(key)) {
          groupMap.set(key, {
            key,
            label: it.channel || 'Chưa gắn kênh',
            total: 0,
            selected: 0,
            isSkippedRule: it.channel ? skipChannelSet.has(it.channel.toLowerCase()) : false
          });
        }
        const entry = groupMap.get(key);
        entry.total += 1;
        if (it.selected) entry.selected += 1;
      });

      const hasChannels = Array.from(groupMap.keys()).some((k) => k !== '__none__');
      const hasRules = rules.autoSkipChannels.length > 0 || rules.autoSkipKeywords.length > 0;
      filterBar.classList.toggle('hidden', !parsedItems.length && !hasRules && !showRulesPanel);

      if (parsedItems.length > 0 && (hasChannels || groupMap.size > 0)) {
        chipsWrap.innerHTML = Array.from(groupMap.values()).map((g) => {
          const allSelected = g.selected === g.total;
          const partial = g.selected > 0 && g.selected < g.total;
          return `
            <button type="button"
              class="smart-sched-channel-chip ${allSelected ? 'is-active' : (partial ? 'is-partial' : 'is-muted')} ${g.isSkippedRule ? 'is-rule-skipped' : ''}"
              data-channel-key="${escapeHtml(g.key)}"
              title="Bấm để chọn/bỏ chọn tất cả buổi thuộc ${escapeHtml(g.label)}">
              <span>${g.isSkippedRule ? '🔕 ' : ''}${escapeHtml(g.label)}</span>
              <span class="chip-count">${g.selected}/${g.total}</span>
            </button>
          `;
        }).join('');
      } else {
        chipsWrap.innerHTML = '<span class="smart-sched-filter-hint">Quản lý quy tắc tự bỏ tick theo khóa học:</span>';
      }
    }

    if (rulesPanel) {
      rulesPanel.classList.toggle('hidden', !showRulesPanel);
    }

    if (rulesTagsWrap) {
      const tags = [];
      rules.autoSkipChannels.forEach((ch) => {
        tags.push(`
          <span class="smart-sched-rule-chip is-channel">
            <span>📍 Kênh: ${escapeHtml(ch)}</span>
            <button type="button" class="smart-sched-rule-del" data-rule-type="channel" data-rule-val="${escapeHtml(ch)}" title="Xóa quy tắc">✕</button>
          </span>
        `);
      });
      rules.autoSkipKeywords.forEach((kw) => {
        tags.push(`
          <span class="smart-sched-rule-chip is-keyword">
            <span>🔤 Từ khóa: ${escapeHtml(kw)}</span>
            <button type="button" class="smart-sched-rule-del" data-rule-type="keyword" data-rule-val="${escapeHtml(kw)}" title="Xóa quy tắc">✕</button>
          </span>
        `);
      });
      rulesTagsWrap.innerHTML = tags.length
        ? tags.join('')
        : '<span class="smart-sched-rules-empty">Chưa có quy tắc nào. Hãy bỏ tick các kênh không học rồi bấm <strong>💾 Lưu các kênh đang bỏ chọn</strong>, hoặc thêm từ khóa ở dưới.</span>';
    }
  }

  function updateSummaryAndApplyBtn() {
    const selectedCount = parsedItems.filter((it) => it.selected).length;
    const conflictCount = parsedItems.filter((it) => {
      if (!it.selected) return false;
      return findConflictsForItem(it).length > 0;
    }).length;
    const dupCount = parsedItems.filter((it) => Boolean(it.duplicateTask)).length;

    const countPill = document.getElementById('smart-sched-count-pill');
    if (countPill) countPill.textContent = `${selectedCount}/${parsedItems.length} buổi`;

    const weekPill = document.getElementById('smart-sched-week-pill');
    if (weekPill) {
      if (detectedWeekLabel && parsedItems.length > 0) {
        weekPill.textContent = `📅 Tuần ${detectedWeekLabel}`;
        weekPill.classList.remove('hidden');
      } else {
        weekPill.classList.add('hidden');
      }
    }

    const dupSum = document.getElementById('smart-sched-dup-summary');
    if (dupSum) {
      if (dupCount > 0) {
        dupSum.textContent = `🔁 ${dupCount} đã có trên lịch`;
        dupSum.classList.remove('hidden');
      } else {
        dupSum.classList.add('hidden');
      }
    }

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

    renderFilterAndRulesBar();
  }

  function buildRowMetaHtml(item) {
    const conflicts = findConflictsForItem(item);
    const hasConflict = conflicts.length > 0;
    const linksCount = Array.isArray(item.lessonLinks) ? item.lessonLinks.length : 0;
    const linksTooltip = linksCount
      ? item.lessonLinks.map((l) => `${l.title}: ${l.url}`).join('\n')
      : '';
    const dup = item.duplicateTask;
    const dupText = dup
      ? `${dup.title || 'Buổi học'} (${minToTimeStr(dup.startMin)}–${minToTimeStr(dup.endMin)})`
      : '';

    const pills = [];
    if (item.channel) {
      pills.push(`<span class="smart-sched-channel-pill">📍 ${escapeHtml(item.channel)}</span>`);
    }
    if (item.isCanceled) {
      pills.push('<span class="smart-sched-canceled-pill">⛔ Buổi nghỉ / Hủy</span>');
    }
    if (dup) {
      pills.push(`<span class="smart-sched-dup-pill" title="${escapeHtml(dupText)}">🔁 Đã có trên lịch: ${escapeHtml(dupText)}</span>`);
    }
    if (item.autoSkipReason) {
      pills.push(`<span class="smart-sched-rule-pill">🔕 Ngoài khóa (${escapeHtml(item.autoSkipReason)})</span>`);
    }
    if (linksCount > 0) {
      pills.push(`<span class="smart-sched-link-pill" title="${escapeHtml(linksTooltip)}">🔗 ${linksCount} link đính kèm</span>`);
    }
    if (hasConflict) {
      pills.push(`<span class="conflict-pill">⚠ Trùng giờ: ${escapeHtml(formatConflictSummary(conflicts))}</span>`);
    }

    return { html: pills.join(''), hasConflict, hasAnyMeta: pills.length > 0 };
  }

  function renderPreviewList() {
    const container = document.getElementById('smart-schedule-preview');
    if (!container) return;

    if (!parsedItems.length) {
      container.innerHTML = `
        <div class="smart-sched-empty">
          Dán lịch từ Group Facebook / Web TKB vào ô trên, hoặc nhấn <strong>Ctrl+V dán ảnh lịch</strong> (lịch thầy VNA / chụp màn hình) để xem trước danh sách buổi học.
        </div>
      `;
      updateSummaryAndApplyBtn();
      return;
    }

    container.innerHTML = parsedItems.map((item, idx) => {
      const meta = buildRowMetaHtml(item);
      const subjectOptions = ['hsg', 'toan', 'ly', 'hoa', 'other']
        .map((key) => {
          const label = SUBJECTS[key]?.name || key;
          return `<option value="${key}" ${item.subject === key ? 'selected' : ''}>${escapeHtml(label)}</option>`;
        })
        .join('');

      return `
        <div class="smart-sched-row ${item.selected ? '' : 'is-unchecked'} ${meta.hasConflict ? 'has-conflict' : ''} ${item.duplicateTask ? 'is-duplicate' : ''} ${item.isCanceled ? 'is-canceled' : ''}" data-idx="${idx}">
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
          <div class="smart-sched-row-meta ${meta.hasAnyMeta ? '' : 'hidden'}" data-meta-idx="${idx}">
            ${meta.html}
          </div>
        </div>
      `;
    }).join('');

    updateSummaryAndApplyBtn();
  }

  function refreshRowConflictUI(idx) {
    const item = parsedItems[idx];
    if (!item) return;
    item.duplicateTask = findDuplicateCalendarTask(item);
    const rowEl = document.querySelector(`.smart-sched-row[data-idx="${idx}"]`);
    if (!rowEl) return;

    const meta = buildRowMetaHtml(item);
    rowEl.classList.toggle('has-conflict', meta.hasConflict);
    rowEl.classList.toggle('is-duplicate', Boolean(item.duplicateTask));
    rowEl.classList.toggle('is-canceled', Boolean(item.isCanceled));

    const metaEl = rowEl.querySelector(`[data-meta-idx="${idx}"]`);
    if (metaEl) {
      metaEl.innerHTML = meta.html;
      metaEl.classList.toggle('hidden', !meta.hasAnyMeta);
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
        subject: (it.subject && it.subject !== 'auto') ? it.subject : 'toan',
        status: 'todo',
        notes: it.channel ? `Kênh: ${it.channel}` : '',
        lessonLinks: Array.isArray(it.lessonLinks) ? it.lessonLinks.map((l) => ({
          id: l.id || uid(),
          title: l.title || 'Link bài học',
          url: l.url
        })) : [],
        attachments: []
      });
    });

    saveState();
    window.dispatchEvent(new CustomEvent('studyos:reminders-updated', { detail: { source: 'smart-schedule' } }));
    closeSmartScheduleModal();
    if (earliestDate && typeof jumpCalendarToDate === 'function') {
      jumpCalendarToDate(earliestDate);
    } else if (typeof renderCalendar === 'function') {
      renderCalendar();
    }
    showToast(`Đã thêm ${selected.length} lịch học vào Lịch tuần!`);
  }

  function setSmartScheduleAiStatus(msg, type) {
    const el = document.getElementById('smart-sched-ai-status');
    if (!el) return;
    if (!msg) {
      el.classList.add('hidden');
      el.textContent = '';
      el.className = 'ai-inline-status hidden';
      return;
    }
    el.textContent = msg;
    el.className = `ai-inline-status is-${type || 'info'}`;
  }

  function clearSmartScheduleImage() {
    smartScheduleImage = null;
    const dropzone = document.getElementById('smart-sched-img-dropzone');
    const wrap = document.getElementById('smart-sched-img-preview-wrap');
    const imgEl = document.getElementById('smart-sched-img-thumb');
    const fileInp = document.getElementById('smart-sched-img-input');
    if (dropzone) dropzone.classList.remove('hidden');
    if (wrap) wrap.classList.add('hidden');
    if (imgEl) imgEl.removeAttribute('src');
    if (fileInp) fileInp.value = '';
    setSmartScheduleAiStatus('', 'info');
  }

  async function loadSmartScheduleImageFile(file, autoScanIfKey) {
    if (!file) return;
    setSmartScheduleAiStatus('Đang nén ảnh lịch...', 'info');
    try {
      smartScheduleImage = await compressImageFileToBase64(file, 1600, 0.88);
      const dropzone = document.getElementById('smart-sched-img-dropzone');
      const wrap = document.getElementById('smart-sched-img-preview-wrap');
      const imgEl = document.getElementById('smart-sched-img-thumb');
      const nameEl = document.getElementById('smart-sched-img-name');
      if (imgEl) imgEl.src = smartScheduleImage.previewDataUrl;
      if (nameEl) nameEl.textContent = `${smartScheduleImage.name} (${smartScheduleImage.width}×${smartScheduleImage.height})`;
      if (dropzone) dropzone.classList.add('hidden');
      if (wrap) wrap.classList.remove('hidden');

      const cfg = getGeminiConfig();
      if (autoScanIfKey && cfg.apiKey) {
        await runSmartScheduleAiScan();
      } else if (!cfg.apiKey) {
        document.getElementById('smart-sched-ai-fallback-box')?.classList.remove('hidden');
        setSmartScheduleAiStatus(
          'Đã nạp ảnh lịch! Cài API Key để tự quét ngay, hoặc bấm "📋 Copy Prompt tách lịch" gửi kèm ảnh sang Gemini Web rồi dán JSON vào ô dưới (0đ).',
          'info'
        );
      } else {
        setSmartScheduleAiStatus('Ảnh lịch đã sẵn sàng. Nhấn "✨ Quét ảnh bằng Gemini" để tách buổi học.', 'info');
      }
    } catch (err) {
      setSmartScheduleAiStatus('✕ ' + (err?.message || 'Không đọc được ảnh lịch.'), 'error');
    }
  }

  function setScheduleHubTab(tab, tenschoolOptions) {
    const next = tab === 'tenschool' ? 'tenschool' : 'smart';
    activeScheduleTab = next;

    const modal = document.getElementById('modal-smart-schedule');
    if (!modal) return;

    modal.querySelectorAll('[data-sched-tab]').forEach((btn) => {
      const isActive = btn.dataset.schedTab === next;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });

    const smartPane = document.getElementById('sched-hub-pane-smart');
    const tsPane = document.getElementById('sched-hub-pane-tenschool');
    const subtitle = document.getElementById('sched-hub-subtitle');

    if (smartPane) smartPane.classList.toggle('hidden', next !== 'smart');
    if (tsPane) tsPane.classList.toggle('hidden', next !== 'tenschool');
    if (subtitle) {
      subtitle.textContent = next === 'tenschool'
        ? 'Xem trước, kiểm tra thay đổi và đồng bộ trực tiếp Thời khóa biểu Toán TENS 2K9 vào Lịch tuần.'
        : 'Dán lịch từ Group Facebook, copy trực tiếp từ Web TKB (giữ link), hoặc Ctrl+V dán ảnh lịch.';
    }

    if (next === 'tenschool' && tsPane && window.StudyOSTenschool) {
      if (typeof window.StudyOSTenschool.mountEmbeddedUI === 'function') {
        window.StudyOSTenschool.mountEmbeddedUI(tsPane);
      }
      if (typeof window.StudyOSTenschool.activateEmbedded === 'function') {
        window.StudyOSTenschool.activateEmbedded(tenschoolOptions || {});
      }
    }

    if (window.StudyOSMotion && typeof window.StudyOSMotion.refreshAllSlidingPills === 'function') {
      requestAnimationFrame(() => window.StudyOSMotion.refreshAllSlidingPills(true));
    }
  }

  function closeSmartScheduleModal() {
    const modal = document.getElementById('modal-smart-schedule');
    if (!modal || modal.classList.contains('hidden')) return;
    if (window.StudyOSModalStack && typeof window.StudyOSModalStack.hideModalSmooth === 'function') {
      window.StudyOSModalStack.hideModalSmooth(modal);
    } else {
      modal.classList.add('hidden');
    }
  }

  function openSmartScheduleModal(presetText, options) {
    injectSmartScheduleModal();
    const modal = document.getElementById('modal-smart-schedule');
    const textarea = document.getElementById('smart-schedule-input');
    if (!modal || !textarea) return;

    const targetTab = options && options.tab === 'tenschool' ? 'tenschool' : 'smart';

    if (typeof presetText === 'string') {
      textarea.value = presetText;
      lastParseSource = 'text';
    }
    modal.classList.remove('hidden');
    setScheduleHubTab(targetTab, options?.tenschoolOptions);

    if (targetTab === 'smart') {
      if (lastParseSource === 'ai' && parsedItems.length > 0 && typeof presetText !== 'string') {
        parsedItems = postProcessParsedItems(parsedItems);
        renderPreviewList();
      } else {
        runParseAndRender();
      }
      setTimeout(() => textarea.focus(), 40);
    }
  }

  function reapplyRulesToPreview() {
    const rules = getSmartScheduleRules();
    parsedItems = parsedItems.map((it) => {
      const nextReason = matchesAutoSkipRule(it, rules);
      const prevReason = it.autoSkipReason || '';
      const next = { ...it, autoSkipReason: nextReason };
      if (next.isCanceled || next.duplicateTask) {
        next.selected = false;
      } else if (nextReason) {
        next.selected = false;
      } else if (prevReason && !nextReason) {
        next.selected = true;
      }
      return next;
    });
    renderPreviewList();
  }

  function bindSmartScheduleEvents() {
    const openBtn = document.getElementById('btn-open-smart-schedule');
    if (openBtn && !openBtn.dataset.boundSmart) {
      openBtn.dataset.boundSmart = '1';
      openBtn.addEventListener('click', () => openSmartScheduleModal(undefined, { tab: 'smart' }));
    }

    const modal = document.getElementById('modal-smart-schedule');
    if (!modal || modal.dataset.boundSmart) return;
    modal.dataset.boundSmart = '1';

    window.StudyOSMotion?.initSlidingPills?.('#sched-hub-tabs', '[data-sched-tab]');

    modal.addEventListener('click', (e) => {
      if (e.target === modal || e.target.closest('[data-close-modal="modal-smart-schedule"]')) {
        closeSmartScheduleModal();
        return;
      }
      const tabBtn = e.target.closest('[data-sched-tab]');
      if (tabBtn) {
        const nextTab = tabBtn.dataset.schedTab;
        if (nextTab !== activeScheduleTab) {
          setScheduleHubTab(nextTab);
        }
      }
    });

    const textarea = document.getElementById('smart-schedule-input');
    if (textarea) {
      if (typeof window.bindImeSafeInput === 'function') {
        window.bindImeSafeInput(textarea, runParseAndRender, 180);
      } else {
        textarea.addEventListener('input', (e) => {
          if (!e.isComposing) runParseAndRender();
        });
        textarea.addEventListener('compositionend', () => {
          runParseAndRender();
        });
      }
      textarea.addEventListener('paste', (e) => {
        const items = e.clipboardData?.items || [];
        let imageFile = null;
        for (let i = 0; i < items.length; i++) {
          if (items[i].type && items[i].type.startsWith('image/')) {
            imageFile = items[i].getAsFile();
            if (imageFile) break;
          }
        }
        const plain = e.clipboardData?.getData('text/plain') || '';
        if (imageFile && !plain.trim()) {
          e.preventDefault();
          loadSmartScheduleImageFile(imageFile, true);
          return;
        }

        const html = e.clipboardData?.getData('text/html') || '';
        if (html) {
          const converted = convertClipboardHtmlToRichText(html);
          if (converted.recoveredLinksCount > 0 && converted.text) {
            e.preventDefault();
            const start = typeof textarea.selectionStart === 'number' ? textarea.selectionStart : textarea.value.length;
            const end = typeof textarea.selectionEnd === 'number' ? textarea.selectionEnd : textarea.value.length;
            const before = textarea.value.slice(0, start);
            const after = textarea.value.slice(end);
            textarea.value = before + converted.text + after;
            const caret = start + converted.text.length;
            textarea.setSelectionRange(caret, caret);
            runParseAndRender();
            if (typeof showToast === 'function') {
              showToast(`Đã giữ lại ${converted.recoveredLinksCount} link bài học từ nội dung copy!`);
            }
          }
        }
      });
    }

    // Image dropzone & file input
    const imgDropzone = document.getElementById('smart-sched-img-dropzone');
    const imgInp = document.getElementById('smart-sched-img-input');
    if (imgDropzone && imgInp) {
      imgDropzone.addEventListener('click', () => imgInp.click());
      imgDropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        imgDropzone.classList.add('dragover');
      });
      imgDropzone.addEventListener('dragleave', () => imgDropzone.classList.remove('dragover'));
      imgDropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        imgDropzone.classList.remove('dragover');
        const file = Array.from(e.dataTransfer?.files || []).find((f) => f.type.startsWith('image/'));
        if (file) loadSmartScheduleImageFile(file, false);
      });
      imgInp.addEventListener('change', () => {
        const file = imgInp.files?.[0];
        if (file) loadSmartScheduleImageFile(file, false);
      });
    }

    document.getElementById('btn-smart-sched-clear-img')?.addEventListener('click', clearSmartScheduleImage);
    document.getElementById('btn-smart-sched-scan-img')?.addEventListener('click', () => {
      if (typeof runSmartScheduleAiScan === 'function') runSmartScheduleAiScan();
    });

    // Config changes: keep AI results intact when lastParseSource === 'ai'
    document.getElementById('smart-sched-default-subject')?.addEventListener('change', (e) => {
      if (lastParseSource === 'ai') {
        const val = e.target.value;
        if (val !== 'auto') {
          parsedItems.forEach((it) => {
            if (!it.hasExplicitSubject) it.subject = val;
            it.duplicateTask = findDuplicateCalendarTask(it);
          });
        }
        renderPreviewList();
      } else {
        runParseAndRender();
      }
    });

    document.getElementById('smart-sched-default-duration')?.addEventListener('change', (e) => {
      if (lastParseSource === 'ai') {
        const dur = parseInt(e.target.value || '90', 10);
        parsedItems.forEach((it) => {
          if (!it.hasExplicitEnd && Number.isFinite(it.startMin)) {
            it.endMin = Math.min(END_MIN, it.startMin + dur);
          }
        });
        renderPreviewList();
      } else {
        runParseAndRender();
      }
    });

    document.getElementById('smart-sched-week-mode')?.addEventListener('change', () => {
      if (lastParseSource === 'text') runParseAndRender();
    });

    document.getElementById('btn-smart-sched-sample')?.addEventListener('click', () => {
      if (textarea) {
        textarea.value = SAMPLE_SCHEDULE_TEXT;
        runParseAndRender();
      }
    });

    document.getElementById('btn-smart-sched-clear')?.addEventListener('click', () => {
      if (textarea) textarea.value = '';
      clearSmartScheduleImage();
      lastParseSource = 'text';
      detectedWeekLabel = '';
      parsedItems = [];
      renderPreviewList();
      textarea?.focus();
    });

    document.getElementById('btn-smart-sched-toggle-all')?.addEventListener('click', () => {
      const allSelected = parsedItems.length > 0 && parsedItems.every((it) => it.selected);
      parsedItems.forEach((it) => { it.selected = !allSelected; });
      renderPreviewList();
    });

    // Channel filter chips & course rules panel
    document.getElementById('smart-sched-filter-chips')?.addEventListener('click', (e) => {
      const chip = e.target.closest('.smart-sched-channel-chip');
      if (!chip) return;
      const key = chip.dataset.channelKey;
      const targets = parsedItems.filter((it) => (it.channel || '__none__') === key);
      if (!targets.length) return;
      const allSelected = targets.every((it) => it.selected);
      targets.forEach((it) => { it.selected = !allSelected; });
      renderPreviewList();
    });

    document.getElementById('btn-smart-sched-toggle-rules')?.addEventListener('click', () => {
      showRulesPanel = !showRulesPanel;
      renderFilterAndRulesBar();
    });

    document.getElementById('btn-smart-sched-save-unchecked')?.addEventListener('click', () => {
      const channelStats = new Map();
      parsedItems.forEach((it) => {
        if (!it.channel) return;
        const k = it.channel.toLowerCase();
        if (!channelStats.has(k)) {
          channelStats.set(k, { label: it.channel, selected: 0, total: 0 });
        }
        const st = channelStats.get(k);
        st.total += 1;
        if (it.selected) st.selected += 1;
      });
      const uncheckedChannels = [];
      channelStats.forEach((st) => {
        if (st.total > 0 && st.selected === 0) uncheckedChannels.push(st.label);
      });
      if (!uncheckedChannels.length) {
        showToast('Hãy bỏ tick hết các buổi của ít nhất 1 kênh trước khi lưu quy tắc.');
        return;
      }
      const cur = getSmartScheduleRules();
      saveSmartScheduleRules({
        autoSkipChannels: [...cur.autoSkipChannels, ...uncheckedChannels],
        autoSkipKeywords: cur.autoSkipKeywords
      });
      reapplyRulesToPreview();
      showToast(`Đã lưu ${uncheckedChannels.length} kênh vào quy tắc tự bỏ tick cho tuần sau!`);
    });

    const addKeywordRule = () => {
      const inp = document.getElementById('smart-sched-rule-keyword-input');
      const kw = (inp?.value || '').normalize('NFC').trim();
      if (!kw) return;
      const cur = getSmartScheduleRules();
      saveSmartScheduleRules({
        autoSkipChannels: cur.autoSkipChannels,
        autoSkipKeywords: [...cur.autoSkipKeywords, kw]
      });
      inp.value = '';
      reapplyRulesToPreview();
      showToast(`Đã thêm từ khóa bỏ tick "${kw}".`);
    };

    document.getElementById('btn-smart-sched-add-keyword')?.addEventListener('click', addKeywordRule);
    document.getElementById('smart-sched-rule-keyword-input')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        addKeywordRule();
      }
    });

    document.getElementById('smart-sched-rules-tags')?.addEventListener('click', (e) => {
      const del = e.target.closest('.smart-sched-rule-del');
      if (!del) return;
      const type = del.dataset.ruleType;
      const val = (del.dataset.ruleVal || '').toLowerCase();
      const cur = getSmartScheduleRules();
      if (type === 'channel') {
        cur.autoSkipChannels = cur.autoSkipChannels.filter((c) => c.toLowerCase() !== val);
      } else {
        cur.autoSkipKeywords = cur.autoSkipKeywords.filter((k) => k.toLowerCase() !== val);
      }
      saveSmartScheduleRules(cur);
      reapplyRulesToPreview();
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
          item.hasExplicitSubject = true;
          refreshRowConflictUI(idx);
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
            item.hasExplicitEnd = true;
            e.target.value = minToTimeStr(parsed);
            e.target.classList.remove('is-invalid');
          } else {
            item.endMin = NaN;
            e.target.classList.add('is-invalid');
          }
          refreshRowConflictUI(idx);
        }
      });

      const handleSchedTitleInput = (e) => {
        if (e.target.classList.contains('smart-sched-title-input')) {
          const idx = parseInt(e.target.dataset.idx, 10);
          if (!isNaN(idx) && parsedItems[idx]) {
            parsedItems[idx].title = e.target.value;
          }
        }
      };
      if (typeof window.bindImeSafeInput === 'function') {
        window.bindImeSafeInput(preview, handleSchedTitleInput, 180);
      } else {
        preview.addEventListener('input', handleSchedTitleInput);
      }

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

  // ================= PHASE 6: GEMINI AI CLIENT (LOCAL KEY ONLY) =================

  const GEMINI_KEY_STORAGE = 'studyos_gemini_api_key';
  const HSG_GEMINI_KEY_FALLBACK = 'hsg_gemini_api_key';
  const GEMINI_MODEL_STORAGE = 'studyos_gemini_model';
  const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
  const GEMINI_MODELS = [
    { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (Khuyên dùng · Nhanh & Miễn phí)' },
    { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (Thông minh nhất · Đọc ảnh phức tạp)' },
    { id: 'gemini-3.6-flash', label: 'Gemini 3.6 Flash (Ổn định)' },
    { id: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash-Lite (Dự phòng nhanh)' }
  ];

  function getGeminiConfig() {
    let apiKey = '';
    let fromFallback = false;
    try {
      const own = (localStorage.getItem(GEMINI_KEY_STORAGE) || '').trim();
      if (own) {
        apiKey = own;
      } else {
        const fb = (localStorage.getItem(HSG_GEMINI_KEY_FALLBACK) || '').trim();
        if (fb) {
          apiKey = fb;
          fromFallback = true;
        }
      }
      const savedModel = (localStorage.getItem(GEMINI_MODEL_STORAGE) || '').trim();
      const model = GEMINI_MODELS.some((m) => m.id === savedModel) ? savedModel : DEFAULT_GEMINI_MODEL;
      return { apiKey, model, fromFallback };
    } catch (_) {
      return { apiKey: '', model: DEFAULT_GEMINI_MODEL, fromFallback: false };
    }
  }

  function saveGeminiConfig({ apiKey, model }) {
    try {
      const cleanKey = String(apiKey || '').trim();
      if (cleanKey) {
        localStorage.setItem(GEMINI_KEY_STORAGE, cleanKey);
      } else {
        localStorage.removeItem(GEMINI_KEY_STORAGE);
      }
      const cleanModel = GEMINI_MODELS.some((m) => m.id === model) ? model : DEFAULT_GEMINI_MODEL;
      localStorage.setItem(GEMINI_MODEL_STORAGE, cleanModel);
    } catch (_) {
      // ignore storage errors
    }
    refreshGeminiKeyBadges();
  }

  function clearStudyOSGeminiKey() {
    try {
      localStorage.removeItem(GEMINI_KEY_STORAGE);
    } catch (_) {
      // ignore
    }
    refreshGeminiKeyBadges();
  }

  function refreshGeminiKeyBadges() {
    const cfg = getGeminiConfig();
    const hasKey = Boolean(cfg.apiKey);
    const badgeText = hasKey
      ? (cfg.fromFallback ? `✓ Dùng chung key HSG (${cfg.model})` : `✓ Đã cài API Key (${cfg.model})`)
      : 'Chưa cài API Key · Dùng Copy Prompt 0đ';

    document.querySelectorAll('[data-gemini-status-badge]').forEach((el) => {
      el.textContent = badgeText;
      el.classList.toggle('is-ready', hasKey);
    });
  }

  async function copyTextToClipboard(text) {
    const str = String(text || '');
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(str);
        return true;
      } catch (_) {
        // fallback below
      }
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = str;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (_) {
      return false;
    }
  }

  function compressImageFileToBase64(file, maxWidth = 1600, quality = 0.85) {
    return new Promise((resolve, reject) => {
      if (!file || !(file instanceof Blob)) {
        reject(new Error('File ảnh không hợp lệ.'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Không thể đọc file ảnh.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Định dạng ảnh không được trình duyệt hỗ trợ.'));
        img.onload = () => {
          try {
            let targetW = img.naturalWidth || img.width || 800;
            let targetH = img.naturalHeight || img.height || 600;
            if (targetW > maxWidth) {
              const ratio = maxWidth / targetW;
              targetW = Math.round(targetW * ratio);
              targetH = Math.round(targetH * ratio);
            }
            const canvas = document.createElement('canvas');
            canvas.width = targetW;
            canvas.height = targetH;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, targetW, targetH);
            ctx.drawImage(img, 0, 0, targetW, targetH);
            const dataUrl = canvas.toDataURL('image/jpeg', quality);
            const base64 = dataUrl.replace(/^data:image\/jpeg;base64,/, '');
            resolve({
              base64,
              mimeType: 'image/jpeg',
              previewDataUrl: dataUrl,
              width: targetW,
              height: targetH,
              name: file.name || 'clipboard-image.jpg'
            });
          } catch (err) {
            reject(new Error('Không thể nén ảnh: ' + (err?.message || err)));
          }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function repairLatexJsonEscapes(rawJson) {
    const s = String(rawJson || '');
    let out = '';
    let inString = false;
    let i = 0;
    const len = s.length;

    while (i < len) {
      const ch = s[i];
      if (!inString) {
        if (ch === '"') inString = true;
        out += ch;
        i += 1;
        continue;
      }

      if (ch === '"') {
        inString = false;
        out += ch;
        i += 1;
        continue;
      }

      if (ch === '\\') {
        const next = s[i + 1];
        if (next === undefined) {
          out += '\\\\';
          i += 1;
          continue;
        }
        // Keep already-escaped backslash, quote, slash
        if (next === '\\' || next === '"' || next === '/') {
          out += '\\' + next;
          i += 2;
          continue;
        }
        // Keep valid \uXXXX unicode escapes
        if (next === 'u' && /^[0-9a-fA-F]{4}$/.test(s.slice(i + 2, i + 6))) {
          out += s.slice(i, i + 6);
          i += 6;
          continue;
        }
        // Escape single-backslash LaTeX commands that collide with JSON escapes (\f, \t, \r, \b, \n)
        const fromNext = s.slice(i + 1);
        const isLatexCollide = (
          (next === 'f' && /^(?:frac|forall)/.test(fromNext)) ||
          (next === 't' && /^(?:times|text|theta|tan|tanh|tau|tfrac|triangle|tilde|to(?![a-zA-Z\u00C0-\u024F\u1EA0-\u1EF9]))/.test(fromNext)) ||
          (next === 'r' && /^(?:right|rho|rangle|rarrow|rightarrow|Rightarrow)/.test(fromNext)) ||
          (next === 'b' && /^(?:beta|begin|bar|binom|big|bigg|Big|Bigg|boldsymbol|bot|bullet)/.test(fromNext)) ||
          (next === 'n' && /^(?:neq|nabla|notin|nu(?![a-zA-Z\u00C0-\u024F\u1EA0-\u1EF9]))/.test(fromNext))
        );
        if (isLatexCollide) {
          out += '\\\\' + next;
          i += 2;
          continue;
        }
        // Keep normal valid JSON escapes (\b, \f, \n, \r, \t)
        if (next === 'b' || next === 'f' || next === 'n' || next === 'r' || next === 't') {
          out += '\\' + next;
          i += 2;
          continue;
        }
        // Any other escape (\sqrt, \dfrac, \alpha, \pi, \le, \ge, \int, \(, \), \[, \], \{, \}, ...)
        out += '\\\\' + next;
        i += 2;
        continue;
      }

      out += ch;
      i += 1;
    }

    return out;
  }

  function parseJsonPreferLatexRepair(jsonStr) {
    try {
      return JSON.parse(repairLatexJsonEscapes(jsonStr));
    } catch (_) {
      return JSON.parse(jsonStr);
    }
  }

  function extractJsonFromText(rawText) {
    const raw = String(rawText || '').trim();
    if (!raw) {
      throw new Error('Nội dung JSON đang trống.');
    }

    // 1. Bóc khối ```json ... ``` hoặc ``` ... ```
    const fencedMatch = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fencedMatch && fencedMatch[1]) {
      try {
        return parseJsonPreferLatexRepair(fencedMatch[1].trim());
      } catch (_) {
        // tiếp tục thử các bước dưới
      }
    }

    // 2. Thử parse trực tiếp (ưu tiên repair LaTeX escape để tránh JSON.parse ăn \frac thành \u000crac)
    try {
      return parseJsonPreferLatexRepair(raw);
    } catch (_) {
      // tiếp tục tìm khối {...} hoặc [...]
    }

    // 3. Tìm dấu mở đầu tiên ({ hoặc [) và dấu đóng tương ứng cuối cùng
    const firstObj = raw.indexOf('{');
    const firstArr = raw.indexOf('[');
    let startIdx = -1;
    let endChar = '';

    if (firstObj !== -1 && (firstArr === -1 || firstObj < firstArr)) {
      startIdx = firstObj;
      endChar = '}';
    } else if (firstArr !== -1) {
      startIdx = firstArr;
      endChar = ']';
    }

    if (startIdx !== -1) {
      const endIdx = raw.lastIndexOf(endChar);
      if (endIdx > startIdx) {
        const slice = raw.slice(startIdx, endIdx + 1);
        try {
          return parseJsonPreferLatexRepair(slice);
        } catch (err) {
          throw new Error('JSON sai cú pháp: ' + err.message);
        }
      }
    }

    throw new Error('Không tìm thấy dữ liệu JSON hợp lệ trong văn bản.');
  }

  async function callGeminiJson({ prompt, imageBase64, mimeType, attachments, apiKeyOverride, modelOverride, onModelFallback, _retried }) {
    const cfg = getGeminiConfig();
    const apiKey = (apiKeyOverride !== undefined ? String(apiKeyOverride).trim() : cfg.apiKey);
    const model = modelOverride || cfg.model || DEFAULT_GEMINI_MODEL;

    if (!apiKey) {
      const err = new Error('Chưa cài đặt Gemini API Key. Hãy nhấn "⚙ API Key" hoặc dùng chế độ Copy Prompt → Dán JSON (0đ).');
      err.code = 'NO_KEY';
      throw err;
    }

    const parts = [{ text: String(prompt || '') }];
    if (Array.isArray(attachments) && attachments.length > 0) {
      attachments.forEach((att) => {
        if (!att || !att.data) return;
        parts.push({
          inline_data: {
            mime_type: att.mimeType || 'image/jpeg',
            data: att.data
          }
        });
      });
    } else if (imageBase64) {
      parts.push({
        inline_data: {
          mime_type: mimeType || 'image/jpeg',
          data: imageBase64
        }
      });
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    let res;
    try {
      res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            responseMimeType: 'application/json'
          }
        })
      });
    } catch (_) {
      throw new Error('Không kết nối được tới máy chủ Gemini. Hãy kiểm tra mạng Internet.');
    }

    if (!res.ok) {
      let detail = '';
      try {
        const errBody = await res.json();
        detail = errBody?.error?.message || '';
      } catch (_) {
        // ignore
      }
      if (res.status === 404 && !_retried) {
        let fallbackModel = '';
        const suggestedMatches = Array.from(String(detail || '').matchAll(/models\/(gemini-[a-z0-9.-]+)/gi));
        for (const m of suggestedMatches) {
          if (m[1] && m[1] !== model) {
            fallbackModel = m[1];
            break;
          }
        }
        if (!fallbackModel && model !== DEFAULT_GEMINI_MODEL) {
          fallbackModel = DEFAULT_GEMINI_MODEL;
        }
        if (fallbackModel) {
          if (typeof onModelFallback === 'function') {
            onModelFallback(fallbackModel);
          }
          return callGeminiJson({
            prompt,
            imageBase64,
            mimeType,
            attachments,
            apiKeyOverride,
            modelOverride: fallbackModel,
            onModelFallback,
            _retried: true
          });
        }
      }
      if (res.status === 413) {
        throw new Error('File đề thi quá lớn so với giới hạn gửi trực tiếp (413). Hãy dùng chế độ "📋 Copy Prompt → Dán JSON (0đ)" trên Gemini Web.');
      }
      if (res.status === 400) {
        const isTooLarge = /too large|payload|size|token/i.test(detail);
        if (isTooLarge) {
          throw new Error('File đề thi vượt kích thước xử lý (400). Hãy dùng chế độ "📋 Copy Prompt → Dán JSON (0đ)" trên Gemini Web.');
        }
        throw new Error('Yêu cầu không hợp lệ hoặc API Key sai định dạng (400).' + (detail ? ` ${detail}` : ''));
      }
      if (res.status === 401 || res.status === 403) {
        throw new Error('Gemini API Key không hợp lệ hoặc không có quyền truy cập (401/403). Hãy kiểm tra lại Key.');
      }
      if (res.status === 429) {
        throw new Error('Vượt hạn mức miễn phí tạm thời của Gemini (429). Chờ 1 phút hoặc dùng chế độ Copy Prompt → Dán JSON.');
      }
      throw new Error(`Lỗi Gemini API (HTTP ${res.status}).${detail ? ' ' + detail : ''}`);
    }

    const data = await res.json();
    const rawParts = data?.candidates?.[0]?.content?.parts || [];
    const answerParts = rawParts.filter((p) => p && !p.thought && typeof p.text === 'string' && p.text.trim());
    const combinedText = (answerParts.length ? answerParts : rawParts)
      .map((p) => p?.text || '')
      .join('\n')
      .trim();
    if (!combinedText) {
      throw new Error('Gemini không trả về nội dung nào. Hãy thử lại với ảnh rõ nét hơn.');
    }

    return extractJsonFromText(combinedText);
  }

  // ================= MODAL: GEMINI API SETTINGS =================

  function injectGeminiSettingsModal() {
    if (document.getElementById('modal-gemini-settings')) return;
    const modelOptionsHtml = GEMINI_MODELS.map((m) => (
      `<option value="${m.id}">${escapeHtml(m.label)}</option>`
    )).join('');

    const html = `
      <div class="modal-backdrop hidden" id="modal-gemini-settings">
        <div class="modal-box">
          <div class="modal-header">
            <div>
              <h2>⚙ Cài đặt Trợ lý AI Gemini</h2>
              <div class="smart-sched-subtitle">Dùng chung cho Quét ảnh bảng điểm (C1), Tách mục lục (C2) &amp; Smart Paste lịch (A3).</div>
            </div>
            <button type="button" class="btn-icon" data-close-modal="modal-gemini-settings">✕</button>
          </div>
          <div class="modal-body">
            <div class="ai-privacy-notice">
              🔒 <strong>Bảo mật tuyệt đối:</strong> API Key chỉ lưu cục bộ trong <code>localStorage</code> của máy này — <strong>không</strong> đồng bộ lên Firestore và <strong>không</strong> xuất ra file sao lưu <code>.json</code>.
            </div>

            <div class="form-group">
              <label for="gemini-api-key-input">Gemini API Key (Miễn phí tại Google AI Studio)</label>
              <div class="ai-key-input-row">
                <input type="password" id="gemini-api-key-input" autocomplete="off" spellcheck="false" placeholder="AIzaSy..." />
                <button type="button" class="btn-ghost btn-sm" id="btn-gemini-toggle-vis" title="Hiện / Ẩn key">👁</button>
              </div>
              <div class="ai-key-helper-row">
                <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer" class="ai-studio-link">↗ Lấy API Key miễn phí tại Google AI Studio</a>
                <span class="ai-fallback-hint hidden" id="gemini-fallback-hint">Đang đọc fallback từ trang HSG Toán</span>
              </div>
            </div>

            <div class="form-group">
              <label for="gemini-model-select">Model Gemini</label>
              <select id="gemini-model-select">${modelOptionsHtml}</select>
            </div>

            <div class="ai-settings-status hidden" id="gemini-settings-status"></div>

            <div class="modal-footer ai-settings-footer">
              <button type="button" class="btn-danger btn-sm" id="btn-gemini-clear-key">Xóa key</button>
              <div class="modal-footer-right">
                <button type="button" class="btn-ghost btn-sm" id="btn-gemini-test">Kiểm tra kết nối</button>
                <button type="button" class="btn-ghost btn-sm" data-close-modal="modal-gemini-settings">Đóng</button>
                <button type="button" class="btn-primary btn-sm" id="btn-gemini-save">Lưu cài đặt</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
    document.body.insertAdjacentHTML('beforeend', html);
  }

  function setGeminiSettingsStatus(msg, type) {
    const el = document.getElementById('gemini-settings-status');
    if (!el) return;
    if (!msg) {
      el.classList.add('hidden');
      el.textContent = '';
      el.className = 'ai-settings-status hidden';
      return;
    }
    el.textContent = msg;
    el.className = `ai-settings-status is-${type || 'info'}`;
  }

  function openGeminiSettingsModal() {
    injectGeminiSettingsModal();
    const modal = document.getElementById('modal-gemini-settings');
    const keyInp = document.getElementById('gemini-api-key-input');
    const modelSel = document.getElementById('gemini-model-select');
    const fbHint = document.getElementById('gemini-fallback-hint');
    if (!modal || !keyInp || !modelSel) return;

    const cfg = getGeminiConfig();
    keyInp.type = 'password';
    keyInp.value = cfg.apiKey;
    modelSel.value = cfg.model;
    if (fbHint) fbHint.classList.toggle('hidden', !cfg.fromFallback);
    setGeminiSettingsStatus('', 'info');

    modal.classList.remove('hidden');
    setTimeout(() => keyInp.focus(), 40);
  }

  function bindGeminiSettingsEvents() {
    const modal = document.getElementById('modal-gemini-settings');
    if (!modal || modal.dataset.boundGemini) return;
    modal.dataset.boundGemini = '1';

    modal.addEventListener('click', (e) => {
      if (e.target === modal || e.target.closest('[data-close-modal="modal-gemini-settings"]')) {
        modal.classList.add('hidden');
      }
    });

    document.getElementById('btn-gemini-toggle-vis')?.addEventListener('click', () => {
      const inp = document.getElementById('gemini-api-key-input');
      if (!inp) return;
      inp.type = inp.type === 'password' ? 'text' : 'password';
    });

    document.getElementById('btn-gemini-save')?.addEventListener('click', () => {
      const apiKey = document.getElementById('gemini-api-key-input')?.value || '';
      const model = document.getElementById('gemini-model-select')?.value || DEFAULT_GEMINI_MODEL;
      saveGeminiConfig({ apiKey, model });
      modal.classList.add('hidden');
      showToast(apiKey.trim() ? 'Đã lưu Gemini API Key cục bộ trên máy này!' : 'Đã cập nhật cài đặt Gemini (không có Key).');
    });

    document.getElementById('btn-gemini-clear-key')?.addEventListener('click', () => {
      clearStudyOSGeminiKey();
      const inp = document.getElementById('gemini-api-key-input');
      const cfg = getGeminiConfig();
      if (inp) inp.value = cfg.apiKey;
      const fbHint = document.getElementById('gemini-fallback-hint');
      if (fbHint) fbHint.classList.toggle('hidden', !cfg.fromFallback);
      setGeminiSettingsStatus(
        cfg.fromFallback
          ? 'Đã xóa key riêng của StudyOS (hiện đang dùng fallback key từ trang HSG Toán).'
          : 'Đã xóa Gemini API Key khỏi trình duyệt.',
        'info'
      );
      showToast('Đã xóa Gemini API Key của StudyOS.');
    });

    document.getElementById('btn-gemini-test')?.addEventListener('click', async () => {
      const btn = document.getElementById('btn-gemini-test');
      const apiKey = (document.getElementById('gemini-api-key-input')?.value || '').trim();
      const modelSel = document.getElementById('gemini-model-select');
      const model = modelSel?.value || DEFAULT_GEMINI_MODEL;
      if (!apiKey) {
        setGeminiSettingsStatus('Vui lòng nhập API Key trước khi kiểm tra kết nối.', 'error');
        return;
      }
      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Đang kiểm tra...';
      }
      setGeminiSettingsStatus(`Đang gọi thử ${model}...`, 'info');
      let usedModel = model;
      try {
        const res = await callGeminiJson({
          prompt: 'Trả về đúng JSON sau: {"ok": true}',
          apiKeyOverride: apiKey,
          modelOverride: model,
          onModelFallback: (m) => {
            usedModel = m;
            if (modelSel && GEMINI_MODELS.some((opt) => opt.id === m)) {
              modelSel.value = m;
            }
          }
        });
        if (res && res.ok) {
          setGeminiSettingsStatus(`✓ Kết nối thành công với ${usedModel}! Hãy nhấn "Lưu cài đặt".`, 'success');
        } else {
          setGeminiSettingsStatus(`✓ Máy chủ phản hồi hợp lệ (${usedModel}). Hãy nhấn "Lưu cài đặt".`, 'success');
        }
      } catch (err) {
        setGeminiSettingsStatus('✕ ' + (err?.message || 'Lỗi kết nối Gemini.'), 'error');
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.textContent = 'Kiểm tra kết nối';
        }
      }
    });
  }

  // ================= C1: EXAM SCORE SHEET AI SCANNER BAR =================

  let examScanImage = null;

  function buildExamScanPrompt(subjectKey) {
    const sub = subjectKey && SUBJECTS[subjectKey] ? subjectKey : 'toan';
    if (sub === 'hsg') {
      return [
        'Bạn là trợ lý OCR đọc bảng điểm đề thi Học sinh giỏi Toán TP.HCM (thang 20 điểm, thường 6 câu tự luận: 4-4-3-3-3-3).',
        'Hãy đọc kỹ ảnh chụp bảng điểm/phiếu chấm đính kèm, bao gồm CẢ số điểm từng câu LẪN mọi chữ viết tay hoặc gõ máy ghi chú lỗi sai, lưu ý câu làm nhầm, hay nhận xét tổng quan ghi bên cạnh / ở lề / bên dưới bảng điểm.',
        'CHỈ trả về DUY NHẤT 1 JSON object hợp lệ (không giải thích thêm) theo schema:',
        '{',
        '  "examName": "Tên đề nếu nhìn thấy, hoặc chuỗi rỗng",',
        '  "subject": "hsg",',
        '  "duration": 120,',
        '  "hsgQuestions": [',
        '    { "num": 1, "max": 4, "score": 3.5, "note": "Ghi chú ngắn của riêng câu này nếu có, hoặc chuỗi rỗng" }',
        '  ],',
        '  "mistakes": "Tổng hợp các lỗi sai cụ thể, câu mất điểm, kiến thức quên/nhầm hoặc lưu ý cần tránh rút ra từ ghi chú bên cạnh/dưới bảng điểm (ngăn cách mỗi ý bằng \\n; trả \\"\\" nếu ảnh không có ghi chú lỗi)",',
        '  "comment": "Nhận xét chung về đề (độ khó, thời gian, tâm lý, đánh giá tổng quan) nếu ảnh có ghi (trả \\"\\" nếu không có)"',
        '}',
        'Quy tắc bắt buộc:',
        '- score phải nằm trong [0, max]. Không bịa câu không có trong ảnh.',
        '- Tách bạch rõ ràng: lỗi sai từng câu / kiến thức quên / lưu ý cần tránh đưa vào "mistakes"; nhận xét tổng quan về đề / thời gian / tâm lý làm bài đưa vào "comment".',
        '- Quy tắc chống bịa: nếu ảnh chỉ có điểm số thuần túy mà KHÔNG có chữ ghi chú lỗi hay nhận xét nào bên cạnh/dưới bảng điểm, bắt buộc trả "" cho "mistakes" và "comment" (tuyệt đối không tự suy diễn thêm).'
      ].join('\n');
    }

    const cfg = TN_CONFIG[sub] || TN_CONFIG.toan;
    const subName = SUBJECTS[sub]?.name || sub;
    const defaultTime = SUBJECTS[sub]?.defaultTime || 90;
    return [
      `Bạn là trợ lý OCR đọc ảnh chụp kết quả thi trắc nghiệm TN THPT 2025+ (TenSchool / Mapstudy / Azota / Shub) môn ${subName}.`,
      `Cấu trúc môn ${subName}: Phần I có ${cfg.p1Count} câu (${cfg.p1Point}đ/câu, tối đa ${cfg.p1Max}đ), Phần II có ${cfg.p2Count} câu Đúng/Sai (mỗi câu 4 ý a/b/c/d), Phần III có ${cfg.p3Count} câu trả lời ngắn (${cfg.p3Point}đ/câu, tối đa ${cfg.p3Max}đ).`,
      'Hãy đọc kỹ ảnh chụp đính kèm, bao gồm CẢ bảng điểm/câu sai LẪN mọi chữ viết tay hoặc gõ máy ghi chú lỗi sai, lưu ý câu làm nhầm, hay nhận xét tổng quan ghi bên cạnh / ở lề / bên dưới bảng điểm.',
      'CHỈ trả về DUY NHẤT 1 JSON object hợp lệ (không giải thích thêm) theo schema sau:',
      '{',
      '  "examName": "Tên đề nếu nhìn thấy, hoặc chuỗi rỗng",',
      `  "subject": "${sub}",`,
      `  "duration": ${defaultTime},`,
      '  "p1WrongNums": [9, 12],',
      '  "p2CorrectCounts": { "1": 4, "2": 3, "3": 2, "4": 4 },',
      '  "p3WrongNums": [6],',
      '  "partScoresFallback": { "p1": null, "p2": null, "p3": null },',
      '  "mistakes": "Tổng hợp các lỗi sai cụ thể, câu mất điểm, kiến thức quên/nhầm hoặc lưu ý cần tránh rút ra từ ghi chú bên cạnh/dưới bảng điểm (ngăn cách mỗi ý bằng \\n; trả \\"\\" nếu ảnh không có ghi chú lỗi)",',
      '  "comment": "Nhận xét chung về đề (độ khó, thời gian, tâm lý, đánh giá tổng quan) nếu ảnh có ghi (trả \\"\\" nếu không có)"',
      '}',
      'Quy tắc bắt buộc:',
      `- p1WrongNums: mảng số thứ tự các câu làm SAI hoặc BỎ TRỐNG ở Phần I (trong khoảng 1..${cfg.p1Count}). Nếu đúng hết tất cả câu Phần I thì trả về []. Nếu ảnh KHÔNG hiện từng câu mà chỉ hiện điểm tổng Phần I thì đặt p1WrongNums = null và điền điểm vào partScoresFallback.p1.`,
      `- p2CorrectCounts: object map số câu "1".."${cfg.p2Count}" tới số ý đúng (0..4). Nếu ảnh không hiện chi tiết từng câu Phần II thì đặt null và điền partScoresFallback.p2.`,
      `- p3WrongNums: mảng số thứ tự các câu SAI/BỎ TRỐNG ở Phần III (1..${cfg.p3Count}). Nếu đúng hết trả về []. Nếu ảnh không hiện từng câu thì đặt null và điền partScoresFallback.p3.`,
      '- Tách bạch rõ ràng: phần liệt kê lỗi sai từng câu, bẫy quên/nhầm, kiến thức hổng đưa vào "mistakes"; phần đánh giá tổng quan đề, độ khó, thời gian, tâm lý làm bài đưa vào "comment".',
      '- Quy tắc chống bịa: nếu ảnh chỉ có điểm số thuần túy mà KHÔNG có chữ ghi chú lỗi hay nhận xét nào bên cạnh/dưới bảng điểm, bắt buộc trả "" cho "mistakes" và "comment" (tuyệt đối không tự suy diễn thêm).'
    ].join('\n');
  }

  function injectExamAiScanBar() {
    if (document.getElementById('exam-ai-scan-bar')) return;
    const form = document.getElementById('form-exam');
    const topGrid = form?.querySelector('.exam-top-grid');
    if (!form || !topGrid) return;

    const barHtml = `
      <div class="exam-ai-scan-bar" id="exam-ai-scan-bar">
        <div class="exam-ai-bar-head">
          <div class="exam-ai-bar-title-wrap">
            <span class="exam-ai-bar-title">✨ AI Quét ảnh bảng điểm</span>
            <span class="ai-key-pill" data-gemini-status-badge>Chưa cài API Key · Dùng Copy Prompt 0đ</span>
          </div>
          <div class="exam-ai-bar-actions">
            <button type="button" class="btn-ghost btn-sm" id="btn-exam-ai-toggle-drop">📷 Dán / Chọn ảnh</button>
            <button type="button" class="btn-ghost btn-sm" id="btn-exam-ai-toggle-fallback">📋 Copy Prompt / Dán JSON</button>
            <button type="button" class="btn-ghost btn-sm" id="btn-exam-ai-settings" title="Cài đặt Gemini API Key">⚙ API Key</button>
          </div>
        </div>

        <div class="exam-ai-panel hidden" id="exam-ai-drop-panel">
          <div class="ai-image-dropzone" id="exam-ai-dropzone">
            <div class="ai-drop-text">
              <strong>Nhấn Ctrl+V để dán ảnh chụp bảng điểm</strong> hoặc <span class="dropzone-pick-link">chọn file ảnh</span>
            </div>
            <div class="ai-drop-hint">Hỗ trợ ảnh chụp TenSchool, Mapstudy, Azota, phiếu chấm HSG... Tự đọc điểm, câu sai lẫn ghi chú lỗi sai &amp; nhận xét viết cạnh bảng điểm.</div>
            <input type="file" id="exam-ai-file-input" accept="image/*" hidden />
          </div>
          <div class="ai-img-preview-row hidden" id="exam-ai-preview-wrap">
            <img id="exam-ai-preview-img" class="ai-img-thumb" alt="Ảnh bảng điểm" />
            <div class="ai-img-preview-meta">
              <div class="ai-img-preview-name" id="exam-ai-preview-name">Ảnh bảng điểm</div>
              <div class="ai-img-preview-actions">
                <button type="button" class="btn-primary btn-sm" id="btn-exam-ai-run-scan">✨ Quét ảnh điền điểm</button>
                <button type="button" class="btn-ghost btn-sm" id="btn-exam-ai-clear-img">✕ Xóa ảnh</button>
              </div>
            </div>
          </div>
          <div class="ai-inline-status hidden" id="exam-ai-scan-status"></div>
        </div>

        <div class="exam-ai-panel hidden" id="exam-ai-fallback-panel">
          <div class="ai-fallback-intro">
            <strong>Chế độ 0đ (không cần API Key):</strong> (1) Nhấn <em>Copy Prompt</em> → gửi kèm ảnh lên Gemini Web / ChatGPT → (2) Dán JSON kết quả vào ô dưới để tự điền điểm, lỗi sai &amp; nhận xét.
          </div>
          <div class="ai-fallback-toolbar">
            <button type="button" class="btn-ghost btn-sm" id="btn-exam-ai-copy-prompt">📋 Copy Prompt chuẩn (theo môn đang chọn)</button>
            <button type="button" class="btn-ghost btn-sm" id="btn-exam-ai-clear-json">Xóa ô JSON</button>
          </div>
          <textarea id="exam-ai-json-input" class="ai-json-textarea" rows="4" placeholder='Dán JSON từ Gemini vào đây, VD: { "examName": "Đề thử AI", "subject": "toan", "p1WrongNums": [9, 12], "p2CorrectCounts": {"1":4,"2":3,"3":2,"4":4}, "p3WrongNums": [6], "mistakes": "Câu 12: quên ĐKXĐ", "comment": "Đề vừa sức" }'></textarea>
          <div class="ai-fallback-apply-row">
            <button type="button" class="btn-primary btn-sm" id="btn-exam-ai-apply-json">✓ Áp dụng JSON vào form điểm</button>
          </div>
        </div>
      </div>
    `;

    topGrid.insertAdjacentHTML('beforebegin', barHtml);
    refreshGeminiKeyBadges();
  }

  function setExamScanStatus(msg, type) {
    const el = document.getElementById('exam-ai-scan-status');
    if (!el) return;
    if (!msg) {
      el.classList.add('hidden');
      el.textContent = '';
      el.className = 'ai-inline-status hidden';
      return;
    }
    el.textContent = msg;
    el.className = `ai-inline-status is-${type || 'info'}`;
  }

  async function loadExamScanImageFile(file, autoScanIfKey) {
    if (!file) return;
    document.getElementById('exam-ai-drop-panel')?.classList.remove('hidden');
    setExamScanStatus('Đang xử lý ảnh...', 'info');
    try {
      examScanImage = await compressImageFileToBase64(file, 1600, 0.85);
      const wrap = document.getElementById('exam-ai-preview-wrap');
      const imgEl = document.getElementById('exam-ai-preview-img');
      const nameEl = document.getElementById('exam-ai-preview-name');
      if (imgEl) imgEl.src = examScanImage.previewDataUrl;
      if (nameEl) nameEl.textContent = `${examScanImage.name} (${examScanImage.width}×${examScanImage.height})`;
      if (wrap) wrap.classList.remove('hidden');

      const cfg = getGeminiConfig();
      if (autoScanIfKey && cfg.apiKey) {
        await runExamAiScan();
      } else if (!cfg.apiKey) {
        setExamScanStatus('Đã tải ảnh! Cài API Key để quét trực tiếp, hoặc nhấn "📋 Copy Prompt / Dán JSON" để dùng miễn phí qua Gemini Web.', 'info');
      } else {
        setExamScanStatus('Ảnh đã sẵn sàng. Nhấn "✨ Quét ảnh điền điểm" để bắt đầu.', 'info');
      }
    } catch (err) {
      setExamScanStatus('✕ ' + (err?.message || 'Không đọc được ảnh.'), 'error');
    }
  }

  function clearExamScanImage() {
    examScanImage = null;
    const wrap = document.getElementById('exam-ai-preview-wrap');
    const imgEl = document.getElementById('exam-ai-preview-img');
    const fileInp = document.getElementById('exam-ai-file-input');
    if (wrap) wrap.classList.add('hidden');
    if (imgEl) imgEl.removeAttribute('src');
    if (fileInp) fileInp.value = '';
    setExamScanStatus('', 'info');
  }

  async function runExamAiScan() {
    if (!examScanImage || !examScanImage.base64) {
      showToast('Hãy dán (Ctrl+V) hoặc chọn ảnh bảng điểm trước!');
      return;
    }
    const btn = document.getElementById('btn-exam-ai-run-scan');
    const subject = document.getElementById('exam-subject')?.value || 'toan';
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Đang quét ảnh...';
    }
    setExamScanStatus('Đang gửi ảnh tới Gemini để đọc điểm, câu sai & ghi chú...', 'info');
    try {
      const prompt = buildExamScanPrompt(subject);
      const parsed = await callGeminiJson({
        prompt,
        imageBase64: examScanImage.base64,
        mimeType: examScanImage.mimeType
      });
      if (typeof window.applyScannedExamToModal === 'function') {
        const ok = window.applyScannedExamToModal(parsed);
        if (ok) {
          setExamScanStatus('✓ Đã tự động điền điểm, câu sai & ghi chú! Hãy kiểm tra lại bằng mắt rồi bấm Lưu.', 'success');
          showToast('Đã quét bảng điểm & ghi chú thành công! Hãy kiểm tra lại trước khi lưu.');
        } else {
          setExamScanStatus('✕ Không thể áp dụng dữ liệu AI trả về.', 'error');
        }
      }
    } catch (err) {
      setExamScanStatus('✕ ' + (err?.message || 'Lỗi khi quét ảnh.'), 'error');
      if (err?.code === 'NO_KEY') {
        document.getElementById('exam-ai-fallback-panel')?.classList.remove('hidden');
      }
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = '✨ Quét ảnh điền điểm';
      }
    }
  }

  function bindExamAiScanEvents() {
    const bar = document.getElementById('exam-ai-scan-bar');
    if (!bar || bar.dataset.boundAiScan) return;
    bar.dataset.boundAiScan = '1';

    document.getElementById('btn-exam-ai-settings')?.addEventListener('click', openGeminiSettingsModal);

    document.getElementById('btn-exam-ai-toggle-drop')?.addEventListener('click', () => {
      const drop = document.getElementById('exam-ai-drop-panel');
      if (drop) drop.classList.toggle('hidden');
    });

    document.getElementById('btn-exam-ai-toggle-fallback')?.addEventListener('click', () => {
      const fb = document.getElementById('exam-ai-fallback-panel');
      if (fb) fb.classList.toggle('hidden');
    });

    const dropzone = document.getElementById('exam-ai-dropzone');
    const fileInp = document.getElementById('exam-ai-file-input');
    if (dropzone && fileInp) {
      dropzone.addEventListener('click', () => fileInp.click());
      dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone.classList.add('dragover');
      });
      dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
      dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.classList.remove('dragover');
        const file = Array.from(e.dataTransfer?.files || []).find((f) => f.type.startsWith('image/'));
        if (file) loadExamScanImageFile(file, false);
      });
      fileInp.addEventListener('change', () => {
        const file = fileInp.files?.[0];
        if (file) loadExamScanImageFile(file, false);
      });
    }

    document.getElementById('btn-exam-ai-run-scan')?.addEventListener('click', runExamAiScan);
    document.getElementById('btn-exam-ai-clear-img')?.addEventListener('click', clearExamScanImage);

    document.getElementById('btn-exam-ai-copy-prompt')?.addEventListener('click', async () => {
      const sub = document.getElementById('exam-subject')?.value || 'toan';
      const prompt = buildExamScanPrompt(sub);
      const ok = await copyTextToClipboard(prompt);
      showToast(ok ? 'Đã copy Prompt C1 (đọc điểm & ghi chú)! Dán kèm ảnh bảng điểm vào Gemini Web rồi copy JSON dán lại.' : 'Không copy được tự động.');
    });

    document.getElementById('btn-exam-ai-clear-json')?.addEventListener('click', () => {
      const ta = document.getElementById('exam-ai-json-input');
      if (ta) {
        ta.value = '';
        ta.focus();
      }
    });

    document.getElementById('btn-exam-ai-apply-json')?.addEventListener('click', () => {
      const ta = document.getElementById('exam-ai-json-input');
      const raw = ta?.value || '';
      try {
        const parsed = extractJsonFromText(raw);
        if (typeof window.applyScannedExamToModal === 'function') {
          const ok = window.applyScannedExamToModal(parsed);
          if (ok) {
            showToast('✓ Đã điền điểm, câu sai & ghi chú từ JSON! Hãy kiểm tra lại bằng mắt.');
          } else {
            showToast('Dữ liệu JSON không đúng định dạng bảng điểm.');
          }
        }
      } catch (err) {
        showToast('✕ ' + (err?.message || 'JSON không hợp lệ.'));
      }
    });
  }

  // ================= C2: AI SYLLABUS EXTRACTOR MODAL (4-LEVEL RECURSIVE) =================

  let aiSyllabusImage = null;
  let aiSyllabusPreview = []; // Recursive: [{ id, selected, name, note, subtopics: [...] }]
  let aiSyllabusOnImported = null;
  let activeImportOutlineTab = 'paste';

  function normMasteryName(raw) {
    if (window.StudyOSMastery && typeof window.StudyOSMastery.normOutlineName === 'function') {
      return window.StudyOSMastery.normOutlineName(raw);
    }
    return String(raw || '')
      .normalize('NFC')
      .toLowerCase()
      .replace(/^[\s\-–—•*+▪◦📌👉]+/u, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function getAiSyllabusMaxDepth() {
    return (window.StudyOSMastery && Number(window.StudyOSMastery.MAX_DEPTH)) || 4;
  }

  function getAiSyllabusTargetContext() {
    const maxDepth = getAiSyllabusMaxDepth();
    const subId = document.getElementById('ai-syl-subject')?.value || '';
    const targetParentId = document.getElementById('ai-syl-target-parent')?.value || '';
    const subjects = Array.isArray(state?.mastery) ? state.mastery : [];
    const curSub = subjects.find((s) => s.id === subId) || subjects[0] || null;

    if (!curSub) {
      return {
        subId: '',
        curSub: null,
        targetParentId: '',
        targetParentNode: null,
        targetArr: [],
        targetPathText: '',
        baseDepth: 1,
        remainingDepth: maxDepth
      };
    }

    if (targetParentId && window.StudyOSMastery && typeof window.StudyOSMastery.findNode === 'function') {
      const found = window.StudyOSMastery.findNode(targetParentId, curSub.id);
      if (found && found.subject.id === curSub.id && found.depth < maxDepth) {
        const remaining = Math.max(1, maxDepth - found.depth);
        const pathLabels = [curSub.name].concat((found.path || []).map((n) => n.name));
        return {
          subId: curSub.id,
          curSub,
          targetParentId: found.node.id,
          targetParentNode: found.node,
          targetArr: Array.isArray(found.node.subtopics) ? found.node.subtopics : [],
          targetPathText: pathLabels.join(' › '),
          baseDepth: found.depth + 1,
          remainingDepth: remaining
        };
      }
    }

    return {
      subId: curSub.id,
      curSub,
      targetParentId: '',
      targetParentNode: null,
      targetArr: Array.isArray(curSub.topics) ? curSub.topics : [],
      targetPathText: curSub.name,
      baseDepth: 1,
      remainingDepth: maxDepth
    };
  }

  const VALID_SYL_KINDS = new Set(['topic', 'exam_set', 'exam']);
  const SYL_TOPIC_GUARD_RE = /^(?:chuyên\s*đề|vấn\s*đề|chương|bài\s*(?:giảng|học|tập)|dạng|lý\s*thuyết|phương\s*pháp|chủ\s*đề|mục\s*lục|tuần|buổi|phần\s*lý\s*thuyết|tổng\s*hợp\s*kiến\s*thức)(?=$|[\s:.,;\-–—/()0-9])/i;
  const SYL_PART_EXAM_RE = /^phần\b.*\bđề\s*(?:số\s*)?\d+\b/i;

  function buildSyllabusPrompt(subjectName, targetPathText, remainingDepth) {
    const depth = Math.max(1, Math.min(getAiSyllabusMaxDepth(), Number(remainingDepth) || 4));
    const whereText = targetPathText
      ? `vị trí "${targetPathText}" (môn ${subjectName || 'hiện tại'})`
      : `môn ${subjectName || 'hiện tại'}`;

    let schemaLines = [];
    if (depth === 1) {
      schemaLines = [
        '[',
        '  { "name": "Mục 1: Tên bài tập / dạng toán nhỏ", "kind": "topic", "note": "" },',
        '  { "name": "Đề số 01", "kind": "exam", "duration": 50, "note": "" }',
        ']'
      ];
    } else if (depth === 2) {
      schemaLines = [
        '[',
        '  {',
        '    "name": "Dạng 1 / Chương 1 hoặc Bộ đề ...",',
        '    "kind": "topic|exam_set",',
        '    "note": "",',
        '    "subtopics": [',
        '      { "name": "Bài 1: ... hoặc Đề số 01", "kind": "topic|exam", "duration": 50, "note": "" }',
        '    ]',
        '  }',
        ']'
      ];
    } else if (depth === 3) {
      schemaLines = [
        '[',
        '  {',
        '    "name": "Chương 1: ... hoặc Phần II: Bộ đề tinh túy",',
        '    "kind": "topic|exam_set",',
        '    "note": "",',
        '    "subtopics": [',
        '      {',
        '        "name": "Dạng 1: ... hoặc Đề số 01",',
        '        "kind": "topic|exam",',
        '        "subtopics": [',
        '          { "name": "Bài tập 1–10: ...", "kind": "topic" }',
        '        ]',
        '      }',
        '    ]',
        '  }',
        ']'
      ];
    } else {
      schemaLines = [
        '[',
        '  {',
        '    "name": "Tên sách / Khóa học / Chuyên đề lớn",',
        '    "kind": "topic|exam_set",',
        '    "note": "",',
        '    "subtopics": [',
        '      {',
        '        "name": "Chương 1: ... hoặc Phần II: Bộ 15 đề tinh túy",',
        '        "kind": "topic|exam_set",',
        '        "subtopics": [',
        '          {',
        '            "name": "Dạng 1: ... hoặc Đề số 01",',
        '            "kind": "topic|exam",',
        '            "duration": 50,',
        '            "subtopics": [',
        '              { "name": "Bài tập 1–10: ...", "kind": "topic" }',
        '            ]',
        '          }',
        '        ]',
        '      }',
        '    ]',
        '  }',
        ']'
      ];
    }

    return [
      `Bạn là trợ lý học tập THPT, đang tách mục lục sách / khóa học / đề cương để nhập vào ${whereText} dưới dạng cây phân cấp tối đa ${depth} tầng.`,
      'CHỈ trả về DUY NHẤT 1 JSON array hợp lệ theo schema đệ quy sau (không giải thích thêm):',
      ...schemaLines,
      'Quy tắc bắt buộc:',
      '1. Giữ đúng tiếng Việt có dấu, loại bỏ số trang, dấu chấm nối (....) và ký tự trang trí thừa.',
      `2. Tuyệt đối KHÔNG vượt quá ${depth} cấp lồng nhau (nếu mục lục nguồn có ít cấp hơn ${depth} thì giữ nguyên đúng số cấp tự nhiên, không ép thêm tầng giả).`,
      '3. Gộp các mục con thuộc cùng một chương/chuyên đề vào đúng mảng "subtopics" của cha, không tạo trùng lặp.',
      '4. Phân loại trường tùy chọn "kind":',
      '   - "topic": Chương, chuyên đề, dạng toán, bài giảng, bài tập lý thuyết.',
      '   - "exam_set": Sách luyện đề thuần hoặc một phần/chương chuyên chứa danh sách nhiều đề thi thử.',
      '   - "exam": Một đề thi cụ thể (chỉ dùng cho mục lá cuối như "Đề số 01", "Đề minh họa 02").',
      '5. Quy tắc với Sách lai (VD "Sách tư duy giải đề toán" có cả chương chuyên đề lẫn phần đề thi):',
      '   - Gốc sách giữ "kind": "topic", các chương chuyên đề giữ "topic", phần/nhánh bộ đề gắn "exam_set", từng đề gắn "exam".',
      '   - Tuyệt đối KHÔNG gắn "exam" cho "Chuyên đề 1", "Vấn đề 2", "Chương 3", "Dạng 1".',
      '   - Giữ gọn tên từng đề ("Đề số 01", "Đề số 02"...); có thể trả thêm "duration": 50 (số phút) nếu mục lục có ghi thời gian làm bài.'
    ].join('\n');
  }

  function normalizeSyllabusAiData(parsed, remainingDepth, opts) {
    const o = opts || {};
    const targetParentKind = VALID_SYL_KINDS.has(o.targetParentKind) ? o.targetParentKind : 'topic';
    const maxLevels = Math.max(1, Math.min(getAiSyllabusMaxDepth(), Number(remainingDepth) || getAiSyllabusMaxDepth()));
    const M = window.StudyOSMastery;

    let rootArr = [];
    if (Array.isArray(parsed)) {
      rootArr = parsed;
    } else if (parsed && typeof parsed === 'object') {
      if (Array.isArray(parsed.topics)) rootArr = parsed.topics;
      else if (Array.isArray(parsed.subtopics)) rootArr = parsed.subtopics;
      else if (Array.isArray(parsed.children)) rootArr = parsed.children;
      else if (Array.isArray(parsed.items)) rootArr = parsed.items;
      else rootArr = [parsed];
    }

    function normalizeList(list, curLevel) {
      const out = [];
      if (!Array.isArray(list)) return out;

      for (let i = 0; i < list.length; i++) {
        const raw = list[i];
        if (typeof raw === 'string') {
          const name = raw.trim();
          if (name) {
            out.push({
              id: uid(),
              selected: true,
              name,
              note: '',
              nodeKind: 'topic',
              examDuration: 0,
              userEditedKind: false,
              _rawKind: '',
              _hadExplicitKind: false,
              subtopics: []
            });
          }
          continue;
        }
        if (!raw || typeof raw !== 'object') continue;

        const name = String(raw.name || raw.topic || raw.title || '').trim();
        const note = typeof raw.note === 'string' ? raw.note.trim() : '';
        const durRaw = Number(raw.duration ?? raw.examDuration);
        const examDuration = (Number.isFinite(durRaw) && durRaw > 0) ? Math.round(durRaw) : 0;
        const rawKindStr = typeof (raw.kind ?? raw.nodeKind) === 'string'
          ? String(raw.kind ?? raw.nodeKind).trim().toLowerCase()
          : '';
        const hasExplicitKind = VALID_SYL_KINDS.has(rawKindStr);
        const userEditedKind = Boolean(raw.userEditedKind);
        const selected = raw.selected !== undefined ? Boolean(raw.selected) : true;
        const rawChildren = Array.isArray(raw.subtopics)
          ? raw.subtopics
          : (Array.isArray(raw.children)
              ? raw.children
              : (Array.isArray(raw.items) ? raw.items : []));

        if (!name && !rawChildren.length) continue;

        if (curLevel >= maxLevels) {
          // Đã đạt giới hạn tầng cho phép: giữ node hiện tại và trải phẳng hậu duệ vào cùng cấp thay vì tạo tầng vượt giới hạn
          if (name) {
            out.push({
              id: raw.id || uid(),
              selected,
              name,
              note,
              nodeKind: 'topic',
              examDuration,
              userEditedKind,
              _rawKind: hasExplicitKind ? rawKindStr : '',
              _hadExplicitKind: hasExplicitKind,
              subtopics: []
            });
          }
          if (rawChildren.length) {
            const flattened = normalizeList(rawChildren, maxLevels);
            flattened.forEach((f) => out.push(f));
          }
        } else {
          const children = normalizeList(rawChildren, curLevel + 1);
          if (name) {
            out.push({
              id: raw.id || uid(),
              selected,
              name,
              note,
              nodeKind: 'topic',
              examDuration,
              userEditedKind,
              _rawKind: hasExplicitKind ? rawKindStr : '',
              _hadExplicitKind: hasExplicitKind,
              subtopics: children
            });
          } else {
            children.forEach((c) => out.push(c));
          }
        }
      }
      return out;
    }

    const roots = normalizeList(rootArr, 1);

    function resolveKindBottomUp(node, curLevel, parentHintKind) {
      const subs = Array.isArray(node.subtopics) ? node.subtopics : [];
      const childKinds = subs.map((c) => resolveKindBottomUp(c, curLevel + 1, 'topic'));
      const hasChildren = subs.length > 0;
      const atMaxLevel = curLevel >= maxLevels;
      const lower = node.name.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
      const isTopicGuarded = SYL_TOPIC_GUARD_RE.test(lower) && !SYL_PART_EXAM_RE.test(lower);

      if (node.userEditedKind && VALID_SYL_KINDS.has(node._rawKind)) {
        let k = node._rawKind;
        if (hasChildren && k === 'exam') k = 'topic';
        if (atMaxLevel && k === 'exam_set') k = 'topic';
        node.nodeKind = k;
      } else if (node._hadExplicitKind && VALID_SYL_KINDS.has(node._rawKind)) {
        let k = node._rawKind;
        if (hasChildren && k === 'exam') {
          k = (M && typeof M.classifyNodeKind === 'function')
            ? M.classifyNodeKind(node.name, { hasChildren: true, childKinds, parentKind: parentHintKind })
            : 'topic';
        } else if (atMaxLevel && k === 'exam_set') {
          k = (M && typeof M.classifyNodeKind === 'function')
            ? M.classifyNodeKind(node.name, { hasChildren: false, parentKind: parentHintKind })
            : 'topic';
        } else if ((k === 'exam' || k === 'exam_set') && isTopicGuarded) {
          k = 'topic';
        }
        node.nodeKind = k;
      } else {
        let inferred = (M && typeof M.classifyNodeKind === 'function')
          ? M.classifyNodeKind(node.name, { hasChildren, childKinds, parentKind: parentHintKind })
          : 'topic';
        if (atMaxLevel && inferred === 'exam_set') inferred = 'topic';
        node.nodeKind = inferred;
      }
      return node.nodeKind;
    }

    function refineKindTopDown(node, parentKind) {
      const subs = Array.isArray(node.subtopics) ? node.subtopics : [];
      if (subs.length === 0 && !node.userEditedKind && !node._hadExplicitKind && parentKind === 'exam_set') {
        node.nodeKind = (M && typeof M.classifyNodeKind === 'function')
          ? M.classifyNodeKind(node.name, { hasChildren: false, parentKind: 'exam_set' })
          : 'exam';
      }
      for (let i = 0; i < subs.length; i++) {
        refineKindTopDown(subs[i], node.nodeKind);
      }
      delete node._rawKind;
      delete node._hadExplicitKind;
    }

    for (let i = 0; i < roots.length; i++) {
      resolveKindBottomUp(roots[i], 1, targetParentKind);
    }
    for (let i = 0; i < roots.length; i++) {
      refineKindTopDown(roots[i], targetParentKind);
    }

    return roots;
  }

  function setImportOutlineTab(tab) {
    activeImportOutlineTab = tab === 'ai' ? 'ai' : 'paste';
    const pasteBtn = document.getElementById('btn-imp-tab-paste');
    const aiBtn = document.getElementById('btn-imp-tab-ai');
    const pastePane = document.getElementById('imp-pane-paste');
    const aiPane = document.getElementById('imp-pane-ai');
    if (pasteBtn) {
      pasteBtn.classList.toggle('active', activeImportOutlineTab === 'paste');
      pasteBtn.setAttribute('aria-selected', activeImportOutlineTab === 'paste' ? 'true' : 'false');
    }
    if (aiBtn) {
      aiBtn.classList.toggle('active', activeImportOutlineTab === 'ai');
      aiBtn.setAttribute('aria-selected', activeImportOutlineTab === 'ai' ? 'true' : 'false');
    }
    if (pastePane) pastePane.classList.toggle('hidden', activeImportOutlineTab !== 'paste');
    if (aiPane) aiPane.classList.toggle('hidden', activeImportOutlineTab !== 'ai');
  }

  function injectAiSyllabusModal() {
    if (document.getElementById('modal-ai-syllabus')) return;

    const html = `
      <div class="modal-backdrop hidden" id="modal-ai-syllabus">
        <div class="modal-box modal-xl">
          <div class="modal-header">
            <div>
              <h2>📥 Nhập mục lục (Dán nhanh &amp; AI)</h2>
              <div class="smart-sched-subtitle">Dán mục lục thụt lề 0đ hoặc dùng AI tách từ ảnh chụp / văn bản — tự gộp thông minh không trùng lặp.</div>
            </div>
            <div class="ai-modal-head-right">
              <button type="button" class="btn-ghost btn-sm" id="btn-ai-syl-settings">⚙ API Key</button>
              <button type="button" class="btn-icon" data-close-modal="modal-ai-syllabus">✕</button>
            </div>
          </div>
          <div class="modal-body">
            <div class="ai-syl-config-head">
              <div class="ai-syl-config-grid">
                <div class="form-group">
                  <label for="ai-syl-subject">Môn học đích</label>
                  <select id="ai-syl-subject"></select>
                </div>
                <div class="form-group">
                  <label for="ai-syl-target-parent">Vị trí nhập đích</label>
                  <select id="ai-syl-target-parent"></select>
                </div>
              </div>
              <div class="ai-syl-depth-row">
                <span class="ai-syl-depth-badge" id="ai-syl-depth-badge">Độ sâu cho phép: tối đa 4 tầng</span>
              </div>
            </div>

            <div class="ms-import-tabs" role="tablist">
              <button type="button" class="ms-import-tab-btn active" id="btn-imp-tab-paste" data-imp-tab="paste" role="tab" aria-selected="true">📋 Dán mục lục nhanh (Thụt lề)</button>
              <button type="button" class="ms-import-tab-btn" id="btn-imp-tab-ai" data-imp-tab="ai" role="tab" aria-selected="false">✨ AI tách từ ảnh / văn bản</button>
            </div>

            <!-- TAB 1: DÁN MỤC LỤC NHANH (THỤT LỀ) -->
            <div class="ms-import-pane" id="imp-pane-paste">
              <div class="mastery-outline-head">
                <div class="mastery-bulk-hint" id="imp-paste-hint">
                  Thụt đầu dòng bằng phím <code>Tab</code> hoặc dấu cách (2 hoặc 4 khoảng trắng) để tạo cây tới <strong>4 tầng</strong>. Tự bỏ dấu <code>-</code>, <code>•</code>, <code>*</code> và gộp không trùng.
                </div>
                <button type="button" class="btn-ghost btn-sm" id="btn-imp-paste-sample">Dán mẫu thử</button>
              </div>
              <textarea id="imp-paste-textarea" class="ms-bulk-textarea ms-outline-textarea" rows="8" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="Sách tư duy giải đề toán&#10;  Chương 1: Ứng dụng đạo hàm&#10;    Vấn đề 1: Tính đơn điệu hàm số&#10;    Vấn đề 2: Cực trị hàm số&#10;  Phần II: Bộ đề tinh túy&#10;    Đề số 01&#10;    Đề số 02"></textarea>
              <div class="imp-paste-meta-row">
                <div class="mastery-outline-preview-col">
                  <div class="outline-live-preview" id="imp-paste-preview">Nhập hoặc dán mục lục thụt lề để xem trước số mục theo cấp.</div>
                  <label class="mastery-outline-detect-chk">
                    <input type="checkbox" id="chk-imp-paste-detect" checked />
                    <span>Tự nhận diện Bộ đề &amp; Đề thi</span>
                  </label>
                </div>
                <button type="button" class="btn-ghost btn-sm accent-outline" id="btn-imp-paste-to-ai" title="Chuyển nội dung sang Tab AI để tách tự động nếu văn bản lộn xộn">✨ Văn bản lộn xộn? Chuyển sang AI tách</button>
              </div>
              <div class="modal-footer smart-sched-footer">
                <div class="smart-sched-footer-hint">Hỗ trợ phím <code>Tab</code> / <code>Shift+Tab</code> để thụt lề · Ctrl+V ảnh sẽ tự chuyển sang Tab AI.</div>
                <div class="modal-footer-right">
                  <button type="button" class="btn-ghost" data-close-modal="modal-ai-syllabus">Hủy</button>
                  <button type="button" class="btn-primary" id="btn-imp-paste-import">✓ Nhập ngay vào Bản đồ</button>
                </div>
              </div>
            </div>

            <!-- TAB 2: AI TÁCH TỪ ẢNH / VĂN BẢN -->
            <div class="ms-import-pane hidden" id="imp-pane-ai">
              <div class="ai-syl-input-grid">
                <div class="ai-syl-img-col">
                  <label class="ai-section-lbl">Ảnh chụp mục lục (tùy chọn)</label>
                  <div class="ai-image-dropzone compact" id="ai-syl-dropzone">
                    <div class="ai-drop-text"><strong>Ctrl+V dán ảnh</strong> hoặc <span class="dropzone-pick-link">chọn file</span></div>
                    <div class="ai-drop-hint">Ảnh mục lục sách, khóa học, PDF...</div>
                    <input type="file" id="ai-syl-file-input" accept="image/*" hidden />
                  </div>
                  <div class="ai-img-preview-row hidden" id="ai-syl-preview-wrap">
                    <img id="ai-syl-preview-img" class="ai-img-thumb" alt="Ảnh mục lục" />
                    <div class="ai-img-preview-meta">
                      <div class="ai-img-preview-name" id="ai-syl-preview-name">Ảnh mục lục</div>
                      <button type="button" class="btn-ghost btn-sm" id="btn-ai-syl-clear-img">✕ Xóa ảnh</button>
                    </div>
                  </div>
                </div>

                <div class="ai-syl-text-col">
                  <label class="ai-section-lbl" for="ai-syl-text-input">Hoặc dán văn bản mục lục / đề cương</label>
                  <textarea id="ai-syl-text-input" class="smart-sched-textarea ai-syl-textarea" rows="4" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="VD:&#10;Sách Chinh phục Toán 12&#10;  Chương 1: Ứng dụng đạo hàm&#10;    Dạng 1: Tính đơn điệu&#10;      Bài tập 1–10: Cơ bản"></textarea>
                </div>
              </div>

              <div class="ai-syl-action-bar">
                <div class="ai-syl-action-left">
                  <button type="button" class="btn-primary btn-sm" id="btn-ai-syl-run">✨ Phân tích bằng Gemini</button>
                  <button type="button" class="btn-ghost btn-sm" id="btn-ai-syl-toggle-fallback">📋 Dùng Gemini Web (Copy Prompt → Dán JSON)</button>
                </div>
                <span class="ai-key-pill" data-gemini-status-badge>Chưa cài API Key · Dùng Copy Prompt 0đ</span>
              </div>

              <div class="ai-inline-status hidden" id="ai-syl-status"></div>

              <div class="exam-ai-panel hidden" id="ai-syl-fallback-box">
                <div class="ai-fallback-intro">
                  <strong>Chế độ 0đ:</strong> Copy Prompt (tự khớp độ sâu vị trí đích) → dán kèm ảnh/mục lục vào Gemini Web → dán JSON kết quả vào ô dưới để xem trước dạng cây.
                </div>
                <div class="ai-fallback-toolbar">
                  <button type="button" class="btn-ghost btn-sm" id="btn-ai-syl-copy-prompt">📋 Copy Prompt tách mục lục</button>
                  <button type="button" class="btn-ghost btn-sm" id="btn-ai-syl-clear-json">Xóa ô JSON</button>
                </div>
                <textarea id="ai-syl-json-input" class="ai-json-textarea" rows="4" placeholder='[{"name":"Sách Toán 12","subtopics":[{"name":"Chương 1: Đạo hàm","subtopics":[{"name":"Dạng 1: Đơn điệu","subtopics":[{"name":"Bài tập 1–10"}]}]}]}]'></textarea>
                <div class="ai-fallback-apply-row">
                  <button type="button" class="btn-primary btn-sm" id="btn-ai-syl-parse-json">✓ Xem trước cây từ JSON</button>
                </div>
              </div>

              <div class="smart-sched-preview-head">
                <div class="smart-sched-preview-title">
                  <strong>Xem trước &amp; Chỉnh sửa cây mục lục</strong>
                  <span class="smart-sched-count-pill" id="ai-syl-count-pill">0 mục</span>
                </div>
                <button type="button" class="btn-ghost btn-sm hidden" id="btn-ai-syl-toggle-all">Bỏ chọn tất cả</button>
              </div>

              <div id="ai-syl-tree-preview" class="ai-syl-tree-preview"></div>

              <div class="modal-footer smart-sched-footer">
                <div class="smart-sched-footer-hint">Tự động gộp thông minh các nhánh trùng tên &amp; đồng bộ tức thì sang Pomodoro Tasks.</div>
                <div class="modal-footer-right">
                  <button type="button" class="btn-ghost" data-close-modal="modal-ai-syllabus">Hủy</button>
                  <button type="button" class="btn-primary" id="btn-ai-syl-import" disabled>✓ Nhập vào Bản đồ chuyên đề</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', html);
    refreshGeminiKeyBadges();
  }

  function setAiSyllabusStatus(msg, type) {
    const el = document.getElementById('ai-syl-status');
    if (!el) return;
    if (!msg) {
      el.classList.add('hidden');
      el.textContent = '';
      el.className = 'ai-inline-status hidden';
      return;
    }
    el.textContent = msg;
    el.className = `ai-inline-status is-${type || 'info'}`;
  }

  function updateAiSyllabusDepthBadge() {
    const badge = document.getElementById('ai-syl-depth-badge');
    if (!badge) return;
    const ctx = getAiSyllabusTargetContext();
    const destHint = ctx.targetParentNode
      ? `Vào nhánh cấp ${ctx.baseDepth - 1} · `
      : 'Tại gốc môn học · ';
    badge.textContent = `${destHint}Độ sâu cho phép: tối đa ${ctx.remainingDepth} tầng`;
  }

  function populateAiSyllabusSelects(preferredSubId, preferredParentId) {
    const subSel = document.getElementById('ai-syl-subject');
    const parentSel = document.getElementById('ai-syl-target-parent');
    if (!subSel || !parentSel || typeof state === 'undefined') return;

    const subjects = Array.isArray(state.mastery) ? state.mastery : [];
    subSel.innerHTML = subjects.map((s) => (
      `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)}</option>`
    )).join('');

    if (preferredSubId && subjects.some((s) => s.id === preferredSubId)) {
      subSel.value = preferredSubId;
    }

    refreshAiSyllabusParentSelect(preferredParentId);
  }

  function refreshAiSyllabusParentSelect(preferredParentId) {
    const subSel = document.getElementById('ai-syl-subject');
    const parentSel = document.getElementById('ai-syl-target-parent');
    if (!subSel || !parentSel || typeof state === 'undefined') return;

    const maxDepth = getAiSyllabusMaxDepth();
    const curSub = (state.mastery || []).find((s) => s.id === subSel.value) || (state.mastery || [])[0];
    const opts = [`<option value="">(Gốc môn học — tách tối đa ${maxDepth} tầng)</option>`];
    const validIds = new Set(['']);

    const walk = (nodes, depth) => {
      if (!Array.isArray(nodes) || depth >= maxDepth) return;
      nodes.forEach((nd) => {
        if (!nd || !nd.id) return;
        const remain = maxDepth - depth;
        const prefix = depth === 1 ? '' : (depth === 2 ? '  └─ ' : '    └─ ');
        opts.push(
          `<option value="${escapeHtml(nd.id)}">${escapeHtml(prefix + (nd.name || '(Không tên)'))} (tối đa ${remain} tầng con)</option>`
        );
        validIds.add(nd.id);
        if (Array.isArray(nd.subtopics) && nd.subtopics.length && depth + 1 < maxDepth) {
          walk(nd.subtopics, depth + 1);
        }
      });
    };

    if (curSub && Array.isArray(curSub.topics)) {
      walk(curSub.topics, 1);
    }

    parentSel.innerHTML = opts.join('');
    if (preferredParentId && validIds.has(preferredParentId)) {
      parentSel.value = preferredParentId;
    } else {
      parentSel.value = '';
    }

    updateAiSyllabusDepthBadge();
  }

  function getPreviewNodeByPath(pathStr) {
    const parts = String(pathStr || '').split('.').map((n) => parseInt(n, 10));
    if (!parts.length || parts.some((n) => isNaN(n) || n < 0)) return null;
    let arr = aiSyllabusPreview;
    let node = null;
    const ancestors = [];
    for (let i = 0; i < parts.length; i++) {
      const idx = parts[i];
      if (!Array.isArray(arr) || !arr[idx]) return null;
      node = arr[idx];
      if (i < parts.length - 1) {
        ancestors.push(node);
        arr = node.subtopics;
      }
    }
    return { node, parentArr: arr, index: parts[parts.length - 1], ancestors };
  }

  function setSubtreeSelected(node, flag) {
    if (!node) return;
    node.selected = Boolean(flag);
    if (Array.isArray(node.subtopics)) {
      node.subtopics.forEach((c) => setSubtreeSelected(c, flag));
    }
  }

  function countPreviewSelection(nodes, baseDepth) {
    const countsByDepth = {};
    let selectedTotal = 0;
    let allTotal = 0;
    let examSetCount = 0;
    let examCount = 0;

    function walk(list, relLevel, parentActive) {
      if (!Array.isArray(list)) return;
      for (let i = 0; i < list.length; i++) {
        const nd = list[i];
        allTotal++;
        const isEffSelected = parentActive && Boolean(nd.selected);
        if (isEffSelected) {
          const actualDepth = baseDepth + relLevel - 1;
          countsByDepth[actualDepth] = (countsByDepth[actualDepth] || 0) + 1;
          selectedTotal++;
          if (nd.nodeKind === 'exam_set') examSetCount++;
          else if (nd.nodeKind === 'exam') examCount++;
        }
        if (Array.isArray(nd.subtopics) && nd.subtopics.length) {
          walk(nd.subtopics, relLevel + 1, isEffSelected);
        }
      }
    }

    walk(nodes, 1, true);
    return { countsByDepth, selectedTotal, allTotal, examSetCount, examCount };
  }

  function updateAiSyllabusSummary() {
    const ctx = getAiSyllabusTargetContext();
    const { countsByDepth, selectedTotal, allTotal, examSetCount, examCount } = countPreviewSelection(aiSyllabusPreview, ctx.baseDepth);

    const pill = document.getElementById('ai-syl-count-pill');
    if (pill) {
      const parts = Object.keys(countsByDepth)
        .map(Number)
        .sort((a, b) => a - b)
        .map((d) => `${countsByDepth[d]} cấp ${d}`);
      const kindParts = [];
      if (examSetCount > 0) kindParts.push(`${examSetCount} Bộ đề`);
      if (examCount > 0) kindParts.push(`${examCount} Đề`);
      let text = parts.length ? parts.join(' · ') : '0 mục';
      if (kindParts.length) text += ` (${kindParts.join(', ')})`;
      pill.textContent = text;
    }

    const toggleAllBtn = document.getElementById('btn-ai-syl-toggle-all');
    if (toggleAllBtn) {
      toggleAllBtn.classList.toggle('hidden', allTotal === 0);
      toggleAllBtn.textContent = (allTotal > 0 && selectedTotal === allTotal) ? 'Bỏ chọn tất cả' : 'Chọn tất cả';
    }

    const importBtn = document.getElementById('btn-ai-syl-import');
    if (importBtn) {
      importBtn.disabled = selectedTotal === 0;
      importBtn.textContent = selectedTotal > 0
        ? `✓ Nhập ${selectedTotal} mục vào Bản đồ chuyên đề`
        : '✓ Nhập vào Bản đồ chuyên đề';
    }
  }

  function renderAiSyllabusPreview() {
    const container = document.getElementById('ai-syl-tree-preview');
    if (!container) return;

    if (!aiSyllabusPreview.length) {
      container.innerHTML = `
        <div class="smart-sched-empty">
          Dán ảnh chụp mục lục hoặc nội dung đề cương rồi nhấn <strong>✨ Phân tích bằng Gemini</strong> (hoặc dùng chế độ <strong>Copy Prompt → Dán JSON</strong>).
        </div>
      `;
      updateAiSyllabusSummary();
      return;
    }

    const ctx = getAiSyllabusTargetContext();
    const maxDepth = getAiSyllabusMaxDepth();

    function renderList(list, pathPrefix, relLevel, existingSiblings) {
      if (!Array.isArray(list) || !list.length) return '';
      const existingMap = new Map();
      (existingSiblings || []).forEach((ex) => {
        const k = normMasteryName(ex?.name);
        if (k && !existingMap.has(k)) existingMap.set(k, ex);
      });

      const actualDepth = Math.min(maxDepth, ctx.baseDepth + relLevel - 1);
      const lvlCls = `lvl-${Math.min(4, relLevel)}`;

      return list.map((nd, idx) => {
        const path = pathPrefix ? `${pathPrefix}.${idx}` : String(idx);
        const matchEx = existingMap.get(normMasteryName(nd.name));
        const isMerge = Boolean(matchEx);
        const hasChildren = Array.isArray(nd.subtopics) && nd.subtopics.length > 0;
        const kind = VALID_SYL_KINDS.has(nd.nodeKind) ? nd.nodeKind : 'topic';
        const kindMeta = kind === 'exam_set'
          ? { cls: 'is-exam-set', label: '🗂 Bộ đề', title: 'Bộ đề / Sách luyện đề (bấm để đổi loại)' }
          : (kind === 'exam'
              ? { cls: 'is-exam', label: '📝 Đề', title: 'Đề thi cụ thể (bấm để đổi loại)' }
              : { cls: 'is-topic', label: '📚 CĐ', title: 'Chuyên đề / Bài học (bấm để đổi loại)' });
        const kindBtnHtml = `<button type="button" class="ai-syl-kind-btn ${kindMeta.cls}" data-ai-syl-kind-path="${path}" title="${escapeHtml(kindMeta.title)}">${kindMeta.label}</button>`;
        const durBadgeHtml = nd.examDuration > 0
          ? `<span class="ai-syl-dur-tag" title="Thời gian làm bài">${nd.examDuration}p</span>`
          : '';
        const badgeHtml = isMerge
          ? '<span class="ai-syl-badge is-merge">Gộp vào có sẵn</span>'
          : '<span class="ai-syl-badge is-new">Tạo mới</span>';

        const childrenHtml = hasChildren
          ? `<div class="ai-syl-children">${renderList(nd.subtopics, path, relLevel + 1, matchEx ? matchEx.subtopics : [])}</div>`
          : '';

        return `
          <div class="ai-syl-node ${lvlCls} ${nd.selected ? '' : 'is-unchecked'}" data-path="${path}">
            <div class="ai-syl-node-row">
              <input type="checkbox" class="smart-sched-check ai-syl-node-cb" data-path="${path}" ${nd.selected ? 'checked' : ''} />
              <span class="ai-syl-depth-tag">C${actualDepth}</span>
              ${kindBtnHtml}
              <input type="text" class="ai-syl-node-name" data-path="${path}" value="${escapeHtml(nd.name)}" placeholder="Tên mục..." />
              ${durBadgeHtml}
              ${badgeHtml}
              <button type="button" class="btn-icon btn-xs btn-icon-danger ai-syl-node-del" data-path="${path}" title="Xóa mục này">✕</button>
            </div>
            ${childrenHtml}
          </div>
        `;
      }).join('');
    }

    container.innerHTML = renderList(aiSyllabusPreview, '', 1, ctx.targetArr);
    updateAiSyllabusSummary();
  }

  async function loadAiSyllabusImageFile(file) {
    if (!file) return;
    setAiSyllabusStatus('Đang xử lý ảnh mục lục...', 'info');
    try {
      aiSyllabusImage = await compressImageFileToBase64(file, 1600, 0.85);
      const wrap = document.getElementById('ai-syl-preview-wrap');
      const imgEl = document.getElementById('ai-syl-preview-img');
      const nameEl = document.getElementById('ai-syl-preview-name');
      if (imgEl) imgEl.src = aiSyllabusImage.previewDataUrl;
      if (nameEl) nameEl.textContent = `${aiSyllabusImage.name} (${aiSyllabusImage.width}×${aiSyllabusImage.height})`;
      if (wrap) wrap.classList.remove('hidden');
      setAiSyllabusStatus('Đã nạp ảnh mục lục. Nhấn "✨ Phân tích bằng Gemini" để tách cây.', 'info');
    } catch (err) {
      setAiSyllabusStatus('✕ ' + (err?.message || 'Không đọc được ảnh.'), 'error');
    }
  }

  function clearAiSyllabusImage() {
    aiSyllabusImage = null;
    const wrap = document.getElementById('ai-syl-preview-wrap');
    const imgEl = document.getElementById('ai-syl-preview-img');
    const fileInp = document.getElementById('ai-syl-file-input');
    if (wrap) wrap.classList.add('hidden');
    if (imgEl) imgEl.removeAttribute('src');
    if (fileInp) fileInp.value = '';
  }

  async function runAiSyllabusAnalyze() {
    const textInput = (document.getElementById('ai-syl-text-input')?.value || '').trim();
    if (!aiSyllabusImage && !textInput) {
      showToast('Hãy dán ảnh mục lục hoặc nhập văn bản đề cương trước!');
      return;
    }

    const ctx = getAiSyllabusTargetContext();
    const btn = document.getElementById('btn-ai-syl-run');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Đang phân tích...';
    }
    setAiSyllabusStatus(`Đang gửi tới Gemini để tách cây mục lục (tối đa ${ctx.remainingDepth} tầng)...`, 'info');

    try {
      let prompt = buildSyllabusPrompt(ctx.curSub?.name || '', ctx.targetPathText, ctx.remainingDepth);
      if (textInput) {
        prompt += `\n\nNội dung mục lục / đề cương:\n${textInput}`;
      }
      const parsed = await callGeminiJson({
        prompt,
        imageBase64: aiSyllabusImage?.base64 || '',
        mimeType: aiSyllabusImage?.mimeType || 'image/jpeg'
      });
      aiSyllabusPreview = normalizeSyllabusAiData(parsed, ctx.remainingDepth, {
        targetParentKind: ctx.targetParentNode?.nodeKind || 'topic'
      });
      if (!aiSyllabusPreview.length) {
        setAiSyllabusStatus('✕ Gemini không tách được mục nào từ nội dung trên.', 'error');
      } else {
        setAiSyllabusStatus('✓ Đã tách xong! Bạn có thể sửa tên, bấm chip 📚/🗂/📝 đổi loại, bỏ tick hoặc xóa nhánh trước khi Nhập.', 'success');
      }
      renderAiSyllabusPreview();
    } catch (err) {
      setAiSyllabusStatus('✕ ' + (err?.message || 'Lỗi khi gọi Gemini.'), 'error');
      if (err?.code === 'NO_KEY') {
        document.getElementById('ai-syl-fallback-box')?.classList.remove('hidden');
      }
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = '✨ Phân tích bằng Gemini';
      }
    }
  }

  function extractSelectedSyllabusTree(nodes) {
    const out = [];
    if (!Array.isArray(nodes)) return out;
    for (let i = 0; i < nodes.length; i++) {
      const nd = nodes[i];
      if (!nd || !nd.selected) continue;
      const cleanName = String(nd.name || '').trim();
      if (!cleanName) continue;
      out.push({
        name: cleanName,
        note: String(nd.note || '').trim(),
        nodeKind: VALID_SYL_KINDS.has(nd.nodeKind) ? nd.nodeKind : 'topic',
        examDuration: Number(nd.examDuration) > 0 ? Math.round(Number(nd.examDuration)) : 0,
        subtopics: extractSelectedSyllabusTree(nd.subtopics || [])
      });
    }
    return out;
  }

  function applyAiSyllabusToMastery() {
    if (typeof state === 'undefined' || !Array.isArray(state.mastery)) return;
    const M = window.StudyOSMastery;
    if (!M || typeof M.mergeOutlineTree !== 'function') {
      showToast('Module Mastery Store chưa sẵn sàng, hãy tải lại trang.');
      return;
    }

    const ctx = getAiSyllabusTargetContext();
    if (!ctx.curSub) {
      showToast('Không tìm thấy môn học đích.');
      return;
    }

    const selectedTree = extractSelectedSyllabusTree(aiSyllabusPreview);
    if (!selectedTree.length) {
      showToast('Chưa có mục nào được chọn để nhập.');
      return;
    }

    const res = M.mergeOutlineTree(ctx.subId, ctx.targetParentId || null, selectedTree, {
      source: 'ai-syllabus',
      autoCreateCategories: true
    });
    if (!res.ok) {
      showToast(res.reason === 'MAX_DEPTH'
        ? `Vị trí đích đã đạt giới hạn tối đa ${getAiSyllabusMaxDepth()} cấp!`
        : 'Không thể nhập cây mục lục.');
      return;
    }

    if (res.addedNodes === 0 && res.mergedBranches === 0) {
      showToast('Tất cả mục đã tồn tại — không có mục mới nào được thêm.');
      return;
    }

    document.getElementById('modal-ai-syllabus')?.classList.add('hidden');
    if (typeof aiSyllabusOnImported === 'function') {
      aiSyllabusOnImported({
        subjectId: ctx.subId,
        targetParentId: ctx.targetParentId || null,
        touchedIds: res.touchedIds || [],
        touchedTopicIds: res.touchedIds || []
      });
    }

    const parts = [];
    if (res.addedNodes > 0) parts.push(`${res.addedNodes} mục mới`);
    if (res.mergedBranches > 0) parts.push(`gộp vào ${res.mergedBranches} nhánh có sẵn`);
    const kindNotes = [];
    const setCount = Array.isArray(res.createdExamSetIds) ? res.createdExamSetIds.length : 0;
    const exCount = Number(res.createdExamCount) || 0;
    if (setCount > 0) kindNotes.push(`${setCount} Bộ đề đã tạo Loại đề`);
    if (exCount > 0) kindNotes.push(`${exCount} Đề thi`);
    if (res.skippedDups > 0) kindNotes.push(`bỏ qua ${res.skippedDups} mục trùng`);
    const extraText = kindNotes.length ? ` (${kindNotes.join(', ')})` : '';
    showToast(`✓ Đã nhập ${parts.join(', ')}${extraText}!`);
  }

  function formatImpPastePreviewText(parsed, baseDepth) {
    const maxDepth = getAiSyllabusMaxDepth();
    if (!parsed || !parsed.totalCount) {
      return 'Nhập hoặc dán mục lục thụt lề để xem trước số mục theo cấp.';
    }
    const parts = [];
    (parsed.countsByLevel || []).forEach((cnt, idx) => {
      if (cnt > 0) parts.push(`${cnt} cấp ${baseDepth + idx}`);
    });
    const kindParts = [];
    if (parsed.examSetCount > 0) kindParts.push(`${parsed.examSetCount} Bộ đề`);
    if (parsed.examCount > 0) kindParts.push(`${parsed.examCount} Đề thi`);
    const kindSummary = kindParts.length
      ? ` (gồm ${kindParts.join(', ')})`
      : ` (tổng ${parsed.totalCount} mục)`;
    let text = `Sẽ tạo/gộp: ${parts.join(' · ')}${kindSummary}`;
    if (parsed.clampedCount > 0) {
      text += ` · ⚠ ${parsed.clampedCount} dòng vượt quá ${maxDepth} cấp sẽ được kẹp vào cấp ${maxDepth}`;
    }
    return text;
  }

  function updateImpPastePreview() {
    const ta = document.getElementById('imp-paste-textarea');
    const prevEl = document.getElementById('imp-paste-preview');
    const hintEl = document.getElementById('imp-paste-hint');
    const detectCb = document.getElementById('chk-imp-paste-detect');
    const importBtn = document.getElementById('btn-imp-paste-import');
    const ctx = getAiSyllabusTargetContext();
    const maxDepth = getAiSyllabusMaxDepth();

    if (hintEl) {
      if (ctx.remainingDepth > 1) {
        hintEl.innerHTML = `Thụt đầu dòng bằng phím <code>Tab</code> hoặc dấu cách (2 hoặc 4 khoảng trắng) để tạo cây tới <strong>${ctx.remainingDepth} tầng</strong>${ctx.baseDepth > 1 ? ` (cấp ${ctx.baseDepth}→${maxDepth})` : ''}. Tự bỏ dấu <code>-</code>, <code>•</code>, <code>*</code> và gộp không trùng.`;
      } else {
        hintEl.innerHTML = `Dán mỗi dòng 1 mục con (cấp cuối ${maxDepth}). Tự bỏ dấu <code>-</code>, <code>•</code>, <code>*</code> ở đầu dòng.`;
      }
    }

    const M = window.StudyOSMastery;
    if (!ta || !prevEl || !M || typeof M.parseIndentedOutline !== 'function') return;

    const parsed = M.parseIndentedOutline(ta.value || '', ctx.remainingDepth, {
      detectExamKinds: detectCb ? detectCb.checked : true,
      parentKind: ctx.targetParentNode?.nodeKind || 'topic'
    });
    prevEl.textContent = formatImpPastePreviewText(parsed, ctx.baseDepth);
    prevEl.classList.toggle('has-warning', parsed.clampedCount > 0);
    prevEl.classList.toggle('has-data', parsed.totalCount > 0);
    if (importBtn) {
      importBtn.disabled = parsed.totalCount === 0;
      importBtn.textContent = parsed.totalCount > 0
        ? `✓ Nhập ${parsed.totalCount} mục vào Bản đồ`
        : '✓ Nhập ngay vào Bản đồ';
    }
  }

  function applyPasteOutlineToMastery() {
    const M = window.StudyOSMastery;
    if (!M || typeof M.parseIndentedOutline !== 'function' || typeof M.mergeOutlineTree !== 'function') {
      showToast('Module Mastery Store chưa sẵn sàng, hãy tải lại trang.');
      return;
    }
    const ta = document.getElementById('imp-paste-textarea');
    const detectCb = document.getElementById('chk-imp-paste-detect');
    const ctx = getAiSyllabusTargetContext();
    if (!ctx.curSub || !ta) {
      showToast('Không tìm thấy môn học đích.');
      return;
    }

    const parsed = M.parseIndentedOutline(ta.value || '', ctx.remainingDepth, {
      detectExamKinds: detectCb ? detectCb.checked : true,
      parentKind: ctx.targetParentNode?.nodeKind || 'topic'
    });
    if (!parsed.totalCount) {
      showToast('Chưa có dòng hợp lệ nào để nhập.');
      return;
    }

    const res = M.mergeOutlineTree(ctx.subId, ctx.targetParentId || null, parsed.nodes, {
      source: 'outline-import',
      autoCreateCategories: true
    });
    if (!res.ok) {
      showToast(res.reason === 'MAX_DEPTH'
        ? `Vị trí đích đã đạt giới hạn tối đa ${getAiSyllabusMaxDepth()} cấp!`
        : 'Không thể nhập mục lục.');
      return;
    }

    if (res.addedNodes === 0 && res.mergedBranches === 0) {
      showToast(res.skippedDups > 0
        ? `Tất cả ${res.skippedDups} mục đều đã tồn tại trong "${ctx.curSub.name}".`
        : 'Không có mục mới nào được thêm.');
      return;
    }

    document.getElementById('modal-ai-syllabus')?.classList.add('hidden');
    if (typeof aiSyllabusOnImported === 'function') {
      aiSyllabusOnImported({
        subjectId: ctx.subId,
        targetParentId: ctx.targetParentId || null,
        touchedIds: res.touchedIds || [],
        touchedTopicIds: res.touchedIds || []
      });
    }

    const parts = [];
    if (res.addedNodes > 0) parts.push(`thêm ${res.addedNodes} mục mới`);
    if (res.mergedBranches > 0) parts.push(`gộp vào ${res.mergedBranches} nhánh có sẵn`);
    const extras = [];
    const setCount = Array.isArray(res.createdExamSetIds) ? res.createdExamSetIds.length : 0;
    const exCount = Number(res.createdExamCount) || 0;
    if (setCount > 0) extras.push(`${setCount} Bộ đề đã tạo Loại đề`);
    if (exCount > 0) extras.push(`${exCount} Đề thi`);
    if (res.skippedDups > 0) extras.push(`bỏ qua ${res.skippedDups} mục trùng`);
    const clampedTotal = (parsed.clampedCount || 0) + (res.clampedNodes || 0);
    if (clampedTotal > 0) extras.push(`kẹp ${clampedTotal} mục vào cấp ${getAiSyllabusMaxDepth()}`);
    const extraText = extras.length ? ` (${extras.join(', ')})` : '';
    showToast(`✓ Đã ${parts.join(', ')}${extraText}!`);
  }

  function handleImpOutlineTabKey(e) {
    if (e.key !== 'Tab' || e.isComposing) return;
    const ta = e.target;
    if (!ta || ta.id !== 'imp-paste-textarea') return;
    e.preventDefault();
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const val = ta.value;
    if (e.shiftKey) {
      const lineStart = val.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
      const linePrefix = val.slice(lineStart, lineStart + 2);
      const removeLen = linePrefix === '  ' ? 2 : (val[lineStart] === '\t' || val[lineStart] === ' ' ? 1 : 0);
      if (removeLen > 0) {
        ta.value = val.slice(0, lineStart) + val.slice(lineStart + removeLen);
        const nextPos = Math.max(lineStart, start - removeLen);
        ta.setSelectionRange(nextPos, Math.max(nextPos, end - removeLen));
        updateImpPastePreview();
      }
    } else {
      ta.value = val.slice(0, start) + '  ' + val.slice(end);
      ta.setSelectionRange(start + 2, start + 2);
      updateImpPastePreview();
    }
  }

  function openAiSyllabusModal(opts) {
    injectAiSyllabusModal();
    bindAiSyllabusEvents();
    const modal = document.getElementById('modal-ai-syllabus');
    if (!modal) return;

    const options = opts || {};
    aiSyllabusOnImported = typeof options.onImported === 'function' ? options.onImported : null;
    aiSyllabusPreview = [];
    clearAiSyllabusImage();

    const preferredParent = options.targetParentId || options.targetTopicId || '';
    populateAiSyllabusSelects(options.subjectId || '', preferredParent);

    const pasteInp = document.getElementById('imp-paste-textarea');
    const detectChk = document.getElementById('chk-imp-paste-detect');
    const textInp = document.getElementById('ai-syl-text-input');
    const jsonInp = document.getElementById('ai-syl-json-input');
    if (pasteInp) pasteInp.value = '';
    if (detectChk) detectChk.checked = true;
    if (textInp) textInp.value = '';
    if (jsonInp) jsonInp.value = '';
    setAiSyllabusStatus('', 'info');
    refreshGeminiKeyBadges();
    updateImpPastePreview();
    renderAiSyllabusPreview();

    const initialTab = options.initialTab === 'ai' ? 'ai' : 'paste';
    setImportOutlineTab(initialTab);

    modal.classList.remove('hidden');
    if (initialTab === 'paste' && pasteInp && window.innerWidth > 960) {
      setTimeout(() => pasteInp.focus(), 30);
    }
  }

  function bindAiSyllabusEvents() {
    const modal = document.getElementById('modal-ai-syllabus');
    if (!modal || modal.dataset.boundAiSyl) return;
    modal.dataset.boundAiSyl = '1';

    modal.addEventListener('click', (e) => {
      if (e.target === modal || e.target.closest('[data-close-modal="modal-ai-syllabus"]')) {
        modal.classList.add('hidden');
      }
    });

    modal.querySelector('.ms-import-tabs')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-imp-tab]');
      if (!btn) return;
      setImportOutlineTab(btn.dataset.impTab);
      if (btn.dataset.impTab === 'paste') {
        updateImpPastePreview();
      }
    });

    document.getElementById('btn-ai-syl-settings')?.addEventListener('click', openGeminiSettingsModal);

    document.getElementById('ai-syl-subject')?.addEventListener('change', () => {
      refreshAiSyllabusParentSelect('');
      const ctx = getAiSyllabusTargetContext();
      if (aiSyllabusPreview.length) {
        aiSyllabusPreview = normalizeSyllabusAiData(aiSyllabusPreview, ctx.remainingDepth, {
          targetParentKind: ctx.targetParentNode?.nodeKind || 'topic'
        });
      }
      updateImpPastePreview();
      renderAiSyllabusPreview();
    });

    document.getElementById('ai-syl-target-parent')?.addEventListener('change', () => {
      updateAiSyllabusDepthBadge();
      const ctx = getAiSyllabusTargetContext();
      if (aiSyllabusPreview.length) {
        aiSyllabusPreview = normalizeSyllabusAiData(aiSyllabusPreview, ctx.remainingDepth, {
          targetParentKind: ctx.targetParentNode?.nodeKind || 'topic'
        });
      }
      updateImpPastePreview();
      renderAiSyllabusPreview();
    });

    // Tab 1: Dán mục lục nhanh (Thụt lề)
    const pasteTa = document.getElementById('imp-paste-textarea');
    if (pasteTa) {
      pasteTa.addEventListener('keydown', handleImpOutlineTabKey);
      if (typeof window.bindImeSafeInput === 'function') {
        window.bindImeSafeInput(pasteTa, updateImpPastePreview, 180);
      } else {
        pasteTa.addEventListener('input', (e) => {
          if (!e.isComposing) updateImpPastePreview();
        });
        pasteTa.addEventListener('compositionend', updateImpPastePreview);
      }
    }
    document.getElementById('chk-imp-paste-detect')?.addEventListener('change', updateImpPastePreview);

    document.getElementById('btn-imp-paste-sample')?.addEventListener('click', () => {
      const ta = document.getElementById('imp-paste-textarea');
      if (!ta) return;
      const ctx = getAiSyllabusTargetContext();
      if (ctx.remainingDepth === 1) {
        ta.value = ['Bài tập 1–10: Cơ bản', 'Bài tập 11–20: Vận dụng', 'Đề số 01', 'Đề số 02'].join('\n');
      } else if (ctx.remainingDepth === 2) {
        ta.value = [
          'Chương 1: Ứng dụng đạo hàm',
          '  Vấn đề 1: Tính đơn điệu',
          '  Vấn đề 2: Cực trị hàm số',
          'Phần II: Bộ đề tinh túy',
          '  Đề số 01',
          '  Đề số 02'
        ].join('\n');
      } else {
        ta.value = [
          'Sách tư duy giải đề toán',
          '  Chương 1: Ứng dụng đạo hàm',
          '    Vấn đề 1: Tính đơn điệu hàm số',
          '    Vấn đề 2: Cực trị hàm số',
          '  Phần II: Bộ đề tinh túy',
          '    Đề số 01',
          '    Đề số 02',
          '    Đề số 03'
        ].join('\n');
      }
      updateImpPastePreview();
      ta.focus();
    });

    document.getElementById('btn-imp-paste-to-ai')?.addEventListener('click', () => {
      const pasteVal = document.getElementById('imp-paste-textarea')?.value || '';
      const aiText = document.getElementById('ai-syl-text-input');
      if (aiText && pasteVal.trim()) {
        aiText.value = pasteVal;
      }
      setImportOutlineTab('ai');
      if (aiText) aiText.focus();
      showToast('Đã chuyển nội dung sang Tab AI tách từ ảnh / văn bản!');
    });

    document.getElementById('btn-imp-paste-import')?.addEventListener('click', applyPasteOutlineToMastery);

    const dropzone = document.getElementById('ai-syl-dropzone');
    const fileInp = document.getElementById('ai-syl-file-input');
    if (dropzone && fileInp) {
      dropzone.addEventListener('click', () => fileInp.click());
      dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone.classList.add('dragover');
      });
      dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
      dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.classList.remove('dragover');
        const file = Array.from(e.dataTransfer?.files || []).find((f) => f.type.startsWith('image/'));
        if (file) loadAiSyllabusImageFile(file);
      });
      fileInp.addEventListener('change', () => {
        const file = fileInp.files?.[0];
        if (file) loadAiSyllabusImageFile(file);
      });
    }

    document.getElementById('btn-ai-syl-clear-img')?.addEventListener('click', clearAiSyllabusImage);
    document.getElementById('btn-ai-syl-run')?.addEventListener('click', runAiSyllabusAnalyze);

    document.getElementById('btn-ai-syl-toggle-fallback')?.addEventListener('click', () => {
      document.getElementById('ai-syl-fallback-box')?.classList.toggle('hidden');
    });

    document.getElementById('btn-ai-syl-copy-prompt')?.addEventListener('click', async () => {
      const ctx = getAiSyllabusTargetContext();
      const prompt = buildSyllabusPrompt(ctx.curSub?.name || '', ctx.targetPathText, ctx.remainingDepth);
      const ok = await copyTextToClipboard(prompt);
      showToast(ok
        ? `Đã copy Prompt tách tối đa ${ctx.remainingDepth} tầng! Dán kèm ảnh/mục lục vào Gemini Web rồi dán JSON lại.`
        : 'Không copy được tự động.');
    });

    document.getElementById('btn-ai-syl-clear-json')?.addEventListener('click', () => {
      const ta = document.getElementById('ai-syl-json-input');
      if (ta) {
        ta.value = '';
        ta.focus();
      }
    });

    document.getElementById('btn-ai-syl-parse-json')?.addEventListener('click', () => {
      const raw = document.getElementById('ai-syl-json-input')?.value || '';
      const ctx = getAiSyllabusTargetContext();

      try {
        const parsed = extractJsonFromText(raw);
        aiSyllabusPreview = normalizeSyllabusAiData(parsed, ctx.remainingDepth, {
          targetParentKind: ctx.targetParentNode?.nodeKind || 'topic'
        });
        if (!aiSyllabusPreview.length) {
          setAiSyllabusStatus('✕ JSON hợp lệ nhưng không có mục nào.', 'error');
        } else {
          setAiSyllabusStatus(`✓ Đã đọc xong cây mục lục (tối đa ${ctx.remainingDepth} tầng) từ JSON! Kiểm tra hoặc bấm chip 📚/🗂/📝 để đổi loại rồi bấm Nhập.`, 'success');
        }
        renderAiSyllabusPreview();
      } catch (err) {
        setAiSyllabusStatus('✕ ' + (err?.message || 'JSON không hợp lệ.'), 'error');
      }
    });

    document.getElementById('btn-ai-syl-toggle-all')?.addEventListener('click', () => {
      const ctx = getAiSyllabusTargetContext();
      const { selectedTotal, allTotal } = countPreviewSelection(aiSyllabusPreview, ctx.baseDepth);
      const nextFlag = !(allTotal > 0 && selectedTotal === allTotal);
      aiSyllabusPreview.forEach((nd) => setSubtreeSelected(nd, nextFlag));
      renderAiSyllabusPreview();
    });

    document.getElementById('btn-ai-syl-import')?.addEventListener('click', applyAiSyllabusToMastery);

    const previewEl = document.getElementById('ai-syl-tree-preview');
    if (previewEl) {
      previewEl.addEventListener('change', (e) => {
        if (e.target.classList.contains('ai-syl-node-cb')) {
          const hit = getPreviewNodeByPath(e.target.dataset.path);
          if (!hit) return;
          const checked = e.target.checked;
          hit.node.selected = checked;
          if (checked) {
            // Nếu tick lại 1 mục con mà cha đang bỏ tick -> bật lại chuỗi tổ tiên
            hit.ancestors.forEach((anc) => { anc.selected = true; });
            // Nếu tick lại 1 nhánh cha mà toàn bộ con đang bỏ tick -> tick lại toàn bộ con
            if (Array.isArray(hit.node.subtopics) && hit.node.subtopics.length && hit.node.subtopics.every((c) => !c.selected)) {
              hit.node.subtopics.forEach((c) => setSubtreeSelected(c, true));
            }
          }
          renderAiSyllabusPreview();
        } else if (e.target.classList.contains('ai-syl-node-name')) {
          const hit = getPreviewNodeByPath(e.target.dataset.path);
          if (hit) {
            hit.node.name = e.target.value;
            renderAiSyllabusPreview();
          }
        }
      });

      const handleAiSylNameInput = (e) => {
        if (e.target.classList.contains('ai-syl-node-name')) {
          const hit = getPreviewNodeByPath(e.target.dataset.path);
          if (hit) hit.node.name = e.target.value;
        }
      };
      if (typeof window.bindImeSafeInput === 'function') {
        window.bindImeSafeInput(previewEl, handleAiSylNameInput, 180);
      } else {
        previewEl.addEventListener('input', handleAiSylNameInput);
      }

      previewEl.addEventListener('click', (e) => {
        const kindBtn = e.target.closest('[data-ai-syl-kind-path]');
        if (kindBtn) {
          const hit = getPreviewNodeByPath(kindBtn.dataset.aiSylKindPath);
          if (!hit) return;
          const ctx = getAiSyllabusTargetContext();
          const maxDepth = getAiSyllabusMaxDepth();
          const actualDepth = ctx.baseDepth + hit.ancestors.length;
          const hasChildren = Array.isArray(hit.node.subtopics) && hit.node.subtopics.length > 0;
          const canBeExamSet = actualDepth < maxDepth;
          const canBeExam = !hasChildren;

          const allowed = ['topic'];
          if (canBeExam) allowed.push('exam');
          if (canBeExamSet) allowed.push('exam_set');

          const curKind = VALID_SYL_KINDS.has(hit.node.nodeKind) ? hit.node.nodeKind : 'topic';
          const curIdx = allowed.indexOf(curKind);
          hit.node.nodeKind = allowed[(curIdx + 1) % allowed.length];
          hit.node.userEditedKind = true;
          renderAiSyllabusPreview();
          return;
        }

        const delBtn = e.target.closest('.ai-syl-node-del');
        if (!delBtn) return;
        const hit = getPreviewNodeByPath(delBtn.dataset.path);
        if (!hit || !Array.isArray(hit.parentArr)) return;
        hit.parentArr.splice(hit.index, 1);
        renderAiSyllabusPreview();
      });
    }
  }

  // ================= A3 BONUS: GEMINI HELPER IN SMART SCHEDULE =================

  function buildSmartScheduleAiPrompt(rawText, hasImage) {
    const weekStart = getSelectedWeekStart();
    const weekStartISO = formatDateISO(weekStart);
    const weekEndISO = formatDateISO(addDays(weekStart, 6));
    const defaultSubject = document.getElementById('smart-sched-default-subject')?.value || 'auto';
    const defaultDuration = parseInt(document.getElementById('smart-sched-default-duration')?.value || '90', 10);

    return [
      'Bạn là trợ lý tách thời khóa biểu / lịch học / lịch livestream THPT Việt Nam thành JSON chuẩn cho học sinh 2K9.',
      hasImage
        ? 'Hãy đọc thật kỹ ảnh thời khóa biểu đính kèm (kể cả dạng bảng có ô Ngày/Thứ gộp dọc nhiều dòng, cột Thời gian, Nội dung, Địa điểm) lẫn văn bản nếu có.'
        : 'Hãy phân tích văn bản thời khóa biểu / lịch học tiếng Việt dưới đây.',
      `Tuần tham chiếu nếu lịch không ghi rõ tuần hoặc chỉ ghi Thứ 2..CN: từ ${weekStartISO} (Thứ 2) đến ${weekEndISO} (Chủ nhật).`,
      `Môn mặc định (nếu nội dung không nêu rõ): "${defaultSubject}". Thời lượng mặc định nếu chỉ có giờ bắt đầu: ${defaultDuration} phút.`,
      'CHỈ trả về DUY NHẤT 1 JSON object hợp lệ (không giải thích thêm) theo schema:',
      '{',
      '  "weekRange": "30/11-06/12",',
      '  "detectedSubject": "hsg|toan|ly|hoa|other",',
      '  "items": [',
      '    {',
      '      "date": "YYYY-MM-DD",',
      '      "start": "19:00",',
      '      "end": "20:30",',
      '      "subject": "hsg|toan|ly|hoa|other",',
      '      "title": "Tên buổi học ngắn gọn, bỏ số thứ tự đầu dòng",',
      '      "channel": "Nhóm I1 | Nhóm I3 | Nhóm M | Youtube | Fanpage | Live Zoom | Live web | Video web | Live page | LIVE KHÓA E.N | TSA | Anh Huy hỗ trợ",',
      '      "canceled": false,',
      '      "links": [{ "title": "Đề TSA 03", "url": "https://..." }]',
      '    }',
      '  ]',
      '}',
      'Quy tắc bắt buộc:',
      '1. Nếu tiêu đề lịch có khoảng tuần (VD: "30/11 - 06/12", "Tuần 30/11-6/12"), hãy ghi vào "weekRange" và tính chính xác "date" (YYYY-MM-DD) của từng Thứ 2..CN theo đúng tuần đó.',
      '2. Nếu là bảng gộp ô dọc theo cột Ngày/Thứ (như lịch Thầy VNA), mọi hàng thuộc vùng gộp của "Thứ X" đều phải gán đúng ngày của Thứ X đó; KHÔNG bỏ sót các ca 05:00 hay 11:30.',
      '3. Giữ nguyên thông tin cột "Địa điểm" hoặc kênh trong ngoặc vào trường "channel" (VD: "Nhóm I1", "Nhóm I3", "Nhóm M", "Youtube", "Fanpage", "Live Zoom", "Live web", "Video web", "Live page", "LIVE KHÓA E.N", "TSA", "Anh Huy hỗ trợ").',
      '4. Phân biệt môn chính xác: "ĐỀ HSG MÔN HÓA..." thuộc môn "hoa" (Hóa học), chỉ gán "hsg" cho HSG Toán TP.HCM / đội tuyển Toán.',
      '5. Nếu buổi ghi "(nghỉ...)" hoặc "tạm nghỉ" / "hủy", đặt "canceled": true. Nếu là link trung gian l.facebook.com/l.php?u=..., giải mã ra URL gốc.',
      rawText ? `\nNội dung văn bản bổ sung:\n${rawText}` : ''
    ].filter(Boolean).join('\n');
  }

  function applyAiScheduleJsonToPreview(parsed) {
    const arr = Array.isArray(parsed)
      ? parsed
      : (Array.isArray(parsed?.items) ? parsed.items : []);
    const defaultDuration = parseInt(document.getElementById('smart-sched-default-duration')?.value || '90', 10);
    const defaultSubject = document.getElementById('smart-sched-default-subject')?.value || 'auto';
    const docSub = (parsed && !Array.isArray(parsed) && SUBJECTS[parsed.detectedSubject])
      ? parsed.detectedSubject
      : '';
    const converted = [];

    arr.forEach((it) => {
      if (!it || typeof it !== 'object') return;
      const dateStr = typeof it.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(it.date.trim())
        ? it.date.trim()
        : formatDateISO(new Date());
      let startMin = parseFlexibleTime(String(it.start || ''));
      if (startMin === null) startMin = 20 * 60;
      let endMin = parseFlexibleTime(String(it.end || ''));
      const hasExplicitEnd = endMin !== null && endMin > startMin;
      if (!hasExplicitEnd) {
        endMin = Math.min(END_MIN, startMin + defaultDuration);
      }
      startMin = Math.max(START_MIN, Math.min(END_MIN - 15, startMin));
      endMin = Math.max(startMin + 15, Math.min(END_MIN, endMin));

      const title = String(it.title || '').normalize('NFC').trim() || 'Buổi học livestream';
      const channel = normalizeChannelTag(it.channel || '');
      const hasExplicitSubject = Boolean(it.subject && SUBJECTS[it.subject]);
      const subject = hasExplicitSubject
        ? it.subject
        : guessSubjectFromLine(`${title} ${channel}`, defaultSubject, docSub);

      const rawLinks = Array.isArray(it.links) ? it.links : [];
      const lessonLinks = rawLinks
        .map((u) => {
          const rawUrl = typeof u === 'string' ? u.trim() : (typeof u?.url === 'string' ? u.url.trim() : '');
          const clean = unwrapTrackingUrl(rawUrl);
          if (!clean) return null;
          return {
            id: uid(),
            title: (typeof u === 'object' && u?.title) ? String(u.title).trim() : labelForUrl(clean),
            url: clean
          };
        })
        .filter(Boolean);

      converted.push({
        id: uid(),
        selected: true,
        date: dateStr,
        startMin,
        endMin,
        hasExplicitEnd,
        subject,
        hasExplicitSubject,
        title,
        channel,
        isCanceled: Boolean(it.canceled) || isCanceledTitle(title),
        lessonLinks
      });
    });

    if (!converted.length) {
      throw new Error('Không tìm thấy buổi học nào hợp lệ trong JSON.');
    }

    lastParseSource = 'ai';
    const rawWeekRange = parsed && !Array.isArray(parsed) ? String(parsed.weekRange || '').trim() : '';
    detectedWeekLabel = rawWeekRange ? rawWeekRange.replace(/\s*[-–—~]+\s*/g, '–') : '';
    parsedItems = postProcessParsedItems(converted);
    renderPreviewList();
    setSmartScheduleAiStatus(`✓ Đã tách ${parsedItems.length} buổi học từ AI! Kiểm tra lại tick chọn rồi bấm Thêm.`, 'success');
    showToast(`✨ AI đã tách ${parsedItems.length} buổi học vào bảng xem trước!`);
  }

  async function runSmartScheduleAiScan() {
    const raw = (document.getElementById('smart-schedule-input')?.value || '').trim();
    const hasImage = Boolean(smartScheduleImage && smartScheduleImage.base64);
    if (!hasImage && !raw) {
      showToast('Hãy dán nội dung lịch học hoặc dán ảnh lịch trước!');
      return;
    }

    const scanBtn = document.getElementById('btn-smart-sched-scan-img');
    const aiRunBtn = document.getElementById('btn-smart-sched-ai-run');
    if (scanBtn) {
      scanBtn.disabled = true;
      scanBtn.textContent = 'Đang quét ảnh...';
    }
    if (aiRunBtn) {
      aiRunBtn.disabled = true;
      aiRunBtn.textContent = 'Đang nhờ Gemini tách...';
    }
    setSmartScheduleAiStatus(
      hasImage
        ? 'Đang gửi ảnh thời khóa biểu tới Gemini để đọc tất cả các buổi học...'
        : 'Đang nhờ Gemini phân tích lịch học...',
      'info'
    );

    try {
      const prompt = buildSmartScheduleAiPrompt(raw, hasImage);
      const parsed = await callGeminiJson({
        prompt,
        imageBase64: hasImage ? smartScheduleImage.base64 : '',
        mimeType: hasImage ? (smartScheduleImage.mimeType || 'image/jpeg') : undefined
      });
      applyAiScheduleJsonToPreview(parsed);
    } catch (err) {
      const msg = err?.message || 'Lỗi khi nhờ Gemini tách lịch.';
      setSmartScheduleAiStatus('✕ ' + msg, 'error');
      showToast('✕ ' + msg);
      if (err?.code === 'NO_KEY') {
        document.getElementById('smart-sched-ai-fallback-box')?.classList.remove('hidden');
      }
    } finally {
      if (scanBtn) {
        scanBtn.disabled = false;
        scanBtn.textContent = '✨ Quét ảnh bằng Gemini';
      }
      if (aiRunBtn) {
        aiRunBtn.disabled = false;
        aiRunBtn.textContent = '✨ Nhờ Gemini tách (nếu khó đọc)';
      }
    }
  }

  function initSmartScheduleAiSlot() {
    const slot = document.getElementById('smart-schedule-ai-slot');
    if (!slot || slot.dataset.boundAiSlot) return;
    slot.dataset.boundAiSlot = '1';

    slot.innerHTML = `
      <div class="smart-sched-ai-bar">
        <div class="smart-sched-ai-actions">
          <button type="button" class="btn-ghost btn-sm accent-outline" id="btn-smart-sched-ai-run">✨ Nhờ Gemini tách (nếu khó đọc)</button>
          <button type="button" class="btn-ghost btn-sm" id="btn-smart-sched-ai-fallback">📋 Copy Prompt / Dán JSON</button>
          <button type="button" class="btn-ghost btn-sm" id="btn-smart-sched-ai-key">⚙ API Key</button>
          <span class="ai-key-pill" data-gemini-status-badge>Chưa cài API Key · Dùng Copy Prompt 0đ</span>
        </div>
        <div class="exam-ai-panel hidden" id="smart-sched-ai-fallback-box">
          <div class="ai-fallback-intro">
            <strong>Chế độ 0đ (cho ảnh lịch Vật lí hoặc lịch khó đọc):</strong> (1) Nhấn <em>Copy Prompt tách lịch</em> → gửi kèm ảnh sang Gemini Web → (2) Dán JSON trả về vào ô dưới.
          </div>
          <div class="ai-fallback-toolbar">
            <button type="button" class="btn-ghost btn-sm" id="btn-smart-sched-copy-prompt">📋 Copy Prompt tách lịch</button>
            <button type="button" class="btn-ghost btn-sm" id="btn-smart-sched-clear-json">Xóa ô JSON</button>
            <button type="button" class="btn-primary btn-sm" id="btn-smart-sched-apply-json">✓ Đổ JSON vào xem trước</button>
          </div>
          <textarea id="smart-sched-ai-json-input" class="ai-json-textarea" rows="3" placeholder='{"weekRange":"30/11-06/12","detectedSubject":"ly","items":[{"date":"2026-11-30","start":"19:00","end":"20:30","subject":"ly","title":"Live mô hình thực tế từ trường","channel":"Nhóm I1","links":[]}]}'></textarea>
        </div>
      </div>
    `;

    refreshGeminiKeyBadges();

    document.getElementById('btn-smart-sched-ai-key')?.addEventListener('click', openGeminiSettingsModal);

    document.getElementById('btn-smart-sched-ai-fallback')?.addEventListener('click', () => {
      document.getElementById('smart-sched-ai-fallback-box')?.classList.toggle('hidden');
    });

    document.getElementById('btn-smart-sched-copy-prompt')?.addEventListener('click', async () => {
      const raw = document.getElementById('smart-schedule-input')?.value || '';
      const hasImage = Boolean(smartScheduleImage && smartScheduleImage.base64);
      const ok = await copyTextToClipboard(buildSmartScheduleAiPrompt(raw, hasImage || !raw.trim()));
      showToast(ok ? 'Đã copy Prompt tách lịch! Dán kèm ảnh vào Gemini Web rồi copy JSON dán lại.' : 'Không copy được tự động.');
    });

    document.getElementById('btn-smart-sched-clear-json')?.addEventListener('click', () => {
      const ta = document.getElementById('smart-sched-ai-json-input');
      if (ta) {
        ta.value = '';
        ta.focus();
      }
    });

    document.getElementById('btn-smart-sched-apply-json')?.addEventListener('click', () => {
      const rawJson = document.getElementById('smart-sched-ai-json-input')?.value || '';
      try {
        const parsed = extractJsonFromText(rawJson);
        applyAiScheduleJsonToPreview(parsed);
      } catch (err) {
        showToast('✕ ' + (err?.message || 'JSON không hợp lệ.'));
      }
    });

    document.getElementById('btn-smart-sched-ai-run')?.addEventListener('click', runSmartScheduleAiScan);
  }

  // ================= GLOBAL CTRL+V IMAGE PASTE HANDLER =================

  function bindGlobalImagePaste() {
    if (document.body.dataset.boundStudyosAiPaste) return;
    document.body.dataset.boundStudyosAiPaste = '1';

    document.addEventListener('paste', (e) => {
      if (e.defaultPrevented) return;
      const items = e.clipboardData?.items;
      if (!items || !items.length) return;

      let imageFile = null;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type && items[i].type.startsWith('image/')) {
          imageFile = items[i].getAsFile();
          if (imageFile) break;
        }
      }
      // Không có ảnh trong clipboard -> tuyệt đối không chặn Ctrl+V text bình thường!
      if (!imageFile) return;

      const geminiSettingsOpen = !document.getElementById('modal-gemini-settings')?.classList.contains('hidden');
      if (geminiSettingsOpen) return;

      const smartSchedOpen = !document.getElementById('modal-smart-schedule')?.classList.contains('hidden');
      if (smartSchedOpen && activeScheduleTab === 'smart') {
        const plain = e.clipboardData?.getData('text/plain') || '';
        const targetTag = (e.target?.tagName || '').toUpperCase();
        if ((targetTag === 'TEXTAREA' || targetTag === 'INPUT') && plain.trim()) {
          return;
        }
        e.preventDefault();
        loadSmartScheduleImageFile(imageFile, true);
        return;
      }

      const syllabusOpen = !document.getElementById('modal-ai-syllabus')?.classList.contains('hidden');
      if (syllabusOpen) {
        e.preventDefault();
        if (activeImportOutlineTab !== 'ai') {
          setImportOutlineTab('ai');
        }
        loadAiSyllabusImageFile(imageFile);
        return;
      }

      const examModalOpen = !document.getElementById('modal-exam')?.classList.contains('hidden');
      if (examModalOpen) {
        e.preventDefault();
        loadExamScanImageFile(imageFile, true);
      }
    });
  }

  function initAutomation() {
    injectSmartScheduleModal();
    bindSmartScheduleEvents();
    injectGeminiSettingsModal();
    bindGeminiSettingsEvents();
    injectExamAiScanBar();
    bindExamAiScanEvents();
    injectAiSyllabusModal();
    bindAiSyllabusEvents();
    initSmartScheduleAiSlot();
    bindGlobalImagePaste();
    refreshGeminiKeyBadges();
  }

  window.StudyOSAuto = {
    getBusyIntervalsForDate,
    findConflicts,
    parseVietnameseScheduleText,
    openSmartScheduleModal,
    unwrapTrackingUrl,
    convertClipboardHtmlToRichText,
    findDuplicateCalendarTask,
    getSmartScheduleRules,
    saveSmartScheduleRules,
    getGeminiConfig,
    saveGeminiConfig,
    extractJsonFromText,
    repairLatexJsonEscapes,
    callGeminiJson,
    openGeminiSettingsModal,
    openAiSyllabusModal,
    openImportOutlineModal: openAiSyllabusModal
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAutomation);
  } else {
    initAutomation();
  }
})();
