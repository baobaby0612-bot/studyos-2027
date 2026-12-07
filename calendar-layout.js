/* ============================================================================
   StudyOS 2027 — Engine Xếp chồng Lịch học kiểu Google Calendar (calendar-layout.js)
   Thuật toán: Cụm liên thông -> Đợt sóng Bậc thang (Cascade) -> Cột Gối đầu (Layered)
   Exposes: window.StudyOSCalendarLayout (cùng module.exports cho Node unit test)
   ============================================================================ */
(function (root) {
  'use strict';

  const DEFAULT_OPTIONS = {
    startMinBound: 270,       // 04:30
    endMinBound: 1440,        // 24:00
    viewCols: 7,              // 1 | 3 | 7
    cascadeThresholdMin: 30,  // >= 30p so với thẻ liền trước -> mở sóng bậc thang mới
    anchorThresholdMin: 45,   // hoặc >= 45p so với đầu sóng hiện tại...
    minGapMin: 20,            // ...và >= 20p so với thẻ liền trước -> mở sóng mới
    indentStepPct: 6,         // mỗi bậc thang thụt thêm 6%
    maxIndentPct: 22,         // giới hạn thụt tối đa 22%
    rightGutterPct: 4,        // chừa 4% mép phải để vẫn bấm/kéo tạo việc trên nền trống
    overlapExpandFactor: 1.5  // cột bên trái gối đầu rộng ~1.5x bước cột cơ sở
  };

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  function subtractInterval(intervals, cutStart, cutEnd) {
    if (cutEnd <= cutStart) return intervals;
    const next = [];
    for (let i = 0; i < intervals.length; i++) {
      const a = intervals[i][0];
      const b = intervals[i][1];
      if (cutEnd <= a || cutStart >= b) {
        next.push([a, b]);
      } else {
        if (a < cutStart) next.push([a, cutStart]);
        if (cutEnd < b) next.push([cutEnd, b]);
      }
    }
    return next;
  }

  function computeCoveredAreaRatio(itemA, blockers) {
    const duration = itemA.e - itemA.s;
    const width = itemA.widthPct;
    const totalArea = duration * width;
    if (totalArea <= 0 || !blockers.length) return 0;

    const aRight = itemA.leftPct + width;
    const rects = [];
    const ySet = new Set();

    for (let i = 0; i < blockers.length; i++) {
      const B = blockers[i];
      const y1 = Math.max(itemA.s, B.s);
      const y2 = Math.min(itemA.e, B.e);
      const x1 = Math.max(itemA.leftPct, B.leftPct);
      const x2 = Math.min(aRight, B.leftPct + B.widthPct);
      if (y2 > y1 && x2 > x1) {
        rects.push({ y1, y2, x1, x2 });
        ySet.add(y1);
        ySet.add(y2);
      }
    }

    if (!rects.length) return 0;
    const ys = Array.from(ySet).sort((a, b) => a - b);
    let coveredArea = 0;

    for (let i = 0; i < ys.length - 1; i++) {
      const yStart = ys[i];
      const yEnd = ys[i + 1];
      const dy = yEnd - yStart;
      if (dy <= 0) continue;

      const xIntervals = [];
      for (let j = 0; j < rects.length; j++) {
        const r = rects[j];
        if (r.y1 <= yStart && r.y2 >= yEnd) {
          xIntervals.push([r.x1, r.x2]);
        }
      }
      if (!xIntervals.length) continue;
      xIntervals.sort((a, b) => a[0] - b[0] || a[1] - b[1]);

      let mergedLen = 0;
      let curS = xIntervals[0][0];
      let curE = xIntervals[0][1];
      for (let k = 1; k < xIntervals.length; k++) {
        if (xIntervals[k][0] <= curE) {
          if (xIntervals[k][1] > curE) curE = xIntervals[k][1];
        } else {
          mergedLen += curE - curS;
          curS = xIntervals[k][0];
          curE = xIntervals[k][1];
        }
      }
      mergedLen += curE - curS;
      coveredArea += dy * mergedLen;
    }

    return coveredArea / totalArea;
  }

  function computeMaxSimultaneous(cluster) {
    const events = [];
    for (let i = 0; i < cluster.length; i++) {
      events.push({ t: cluster[i].s, d: 1 });
      events.push({ t: cluster[i].e, d: -1 });
    }
    events.sort((a, b) => a.t - b.t || a.d - b.d);
    let cur = 0;
    let maxSim = 0;
    for (let i = 0; i < events.length; i++) {
      cur += events[i].d;
      if (cur > maxSim) maxSim = cur;
    }
    return maxSim;
  }

  function computeGoogleCalendarLayout(rawItems, userOptions) {
    const opts = Object.assign({}, DEFAULT_OPTIONS, userOptions || {});
    const startBound = Number(opts.startMinBound);
    const endBound = Number(opts.endMinBound);
    const viewCols = Number(opts.viewCols) || 7;
    const cascadeThresholdMin = Number(opts.cascadeThresholdMin);
    const anchorThresholdMin = Number(opts.anchorThresholdMin);
    const minGapMin = Number(opts.minGapMin);
    const indentStepPct = Number(opts.indentStepPct);
    const maxIndentPct = Number(opts.maxIndentPct);
    const rightGutterPct = Number(opts.rightGutterPct);
    const overlapExpandFactor = Number(opts.overlapExpandFactor);

    const normalized = [];
    if (Array.isArray(rawItems)) {
      for (let i = 0; i < rawItems.length; i++) {
        const it = rawItems[i];
        if (!it || it.id == null) continue;
        const rawS = Number(it.startMin);
        const rawE = Number(it.endMin);
        if (!Number.isFinite(rawS) || !Number.isFinite(rawE)) continue;
        const s = Math.max(startBound, rawS);
        if (s >= endBound) continue;
        let e = Math.min(endBound, rawE);
        if (e <= s) {
          e = Math.min(endBound, s + 15);
        }
        if (e <= s) continue;
        normalized.push({
          id: String(it.id),
          kind: it.kind === 'fixed' ? 'fixed' : 'task',
          s,
          e
        });
      }
    }

    normalized.sort((a, b) => {
      if (a.s !== b.s) return a.s - b.s;
      const durA = a.e - a.s;
      const durB = b.e - b.s;
      if (durA !== durB) return durB - durA; // dài hơn đứng trước/trái
      const kindA = a.kind === 'fixed' ? 0 : 1;
      const kindB = b.kind === 'fixed' ? 0 : 1;
      if (kindA !== kindB) return kindA - kindB; // fixed đứng sau task
      if (a.id < b.id) return -1;
      if (a.id > b.id) return 1;
      return 0;
    });

    const itemsOut = {};
    const groupsOut = {};

    // Tách cụm liên thông (Connected Clusters)
    const clusters = [];
    let curCluster = [];
    let clusterMaxEnd = -1;

    for (let i = 0; i < normalized.length; i++) {
      const it = normalized[i];
      if (curCluster.length && it.s >= clusterMaxEnd) {
        clusters.push(curCluster);
        curCluster = [];
        clusterMaxEnd = -1;
      }
      curCluster.push(it);
      if (it.e > clusterMaxEnd) clusterMaxEnd = it.e;
    }
    if (curCluster.length) clusters.push(curCluster);

    let groupCounter = 0;

    for (let cIdx = 0; cIdx < clusters.length; cIdx++) {
      const cluster = clusters[cIdx];

      if (cluster.length === 1) {
        const single = cluster[0];
        itemsOut[single.id] = {
          leftPct: 0,
          widthPct: 100,
          exposedWidthPct: 100,
          zIndex: 12,
          cascadeLevel: 0,
          waveIndex: 0,
          waveCols: 1,
          colInWave: 0,
          isOverlapped: false,
          isCovered: false,
          isNarrow: false,
          expandLeft: false,
          overlapGroupId: null,
          overlapCount: 1
        };
        continue;
      }

      const groupId = `grp_${groupCounter++}`;
      const minStart = cluster[0].s;
      let maxEnd = cluster[0].e;
      for (let i = 1; i < cluster.length; i++) {
        if (cluster[i].e > maxEnd) maxEnd = cluster[i].e;
      }

      // Chia Đợt sóng (Waves) trong cụm
      const waves = [];
      let curWave = {
        items: [cluster[0]],
        anchorStart: cluster[0].s,
        lastStart: cluster[0].s,
        maxEnd: cluster[0].e,
        cascadeLevel: 0
      };

      for (let i = 1; i < cluster.length; i++) {
        const it = cluster[i];
        const diffFromLast = it.s - curWave.lastStart;
        const diffFromAnchor = it.s - curWave.anchorStart;
        const openNewWave =
          diffFromLast >= cascadeThresholdMin ||
          (diffFromAnchor >= anchorThresholdMin && diffFromLast >= minGapMin);

        if (openNewWave) {
          waves.push(curWave);
          curWave = {
            items: [it],
            anchorStart: it.s,
            lastStart: it.s,
            maxEnd: it.e,
            cascadeLevel: 0
          };
        } else {
          curWave.items.push(it);
          curWave.lastStart = it.s;
          if (it.e > curWave.maxEnd) curWave.maxEnd = it.e;
        }
      }
      waves.push(curWave);

      // Tính cascadeLevel & chia cột gối đầu (Layered Columns) cho từng sóng
      const positioned = [];
      const usableEnd = Math.max(10, 100 - rightGutterPct);
      let waveBaseZ = 0;

      for (let wIdx = 0; wIdx < waves.length; wIdx++) {
        const wave = waves[wIdx];
        let maxActiveCascadeLevel = -1;
        for (let j = 0; j < wIdx; j++) {
          if (waves[j].maxEnd > wave.anchorStart) {
            if (waves[j].cascadeLevel > maxActiveCascadeLevel) {
              maxActiveCascadeLevel = waves[j].cascadeLevel;
            }
          }
        }
        const cascadeLevel = maxActiveCascadeLevel < 0 ? 0 : Math.min(4, maxActiveCascadeLevel + 1);
        wave.cascadeLevel = cascadeLevel;

        const baseLeft = Math.min(maxIndentPct, cascadeLevel * indentStepPct);
        const colEnds = [];
        const assignedCols = [];

        for (let i = 0; i < wave.items.length; i++) {
          const it = wave.items[i];
          let col = -1;
          for (let c = 0; c < colEnds.length; c++) {
            if (colEnds[c] <= it.s) {
              col = c;
              colEnds[c] = it.e;
              break;
            }
          }
          if (col === -1) {
            col = colEnds.length;
            colEnds.push(it.e);
          }
          assignedCols.push(col);
        }

        const waveCols = Math.max(1, colEnds.length);
        const rawSpan = usableEnd - baseLeft;
        const span = Math.max(Math.min(30, rawSpan), rawSpan); // giữ invariant leftPct + widthPct <= 100
        const step = span / waveCols;

        for (let i = 0; i < wave.items.length; i++) {
          const it = wave.items[i];
          const colInWave = assignedCols[i];
          const leftPct = round2(Math.min(99, Math.max(0, baseLeft + colInWave * step)));
          let widthPct;
          if (waveCols === 1 || colInWave === waveCols - 1) {
            widthPct = round2(Math.max(1, Math.min(100 - leftPct, usableEnd - leftPct)));
          } else {
            const expanded = step * overlapExpandFactor;
            widthPct = round2(Math.max(1, Math.min(100 - leftPct, usableEnd - leftPct, expanded)));
          }
          const zIndex = 12 + Math.min(24, waveBaseZ + colInWave);

          positioned.push({
            id: it.id,
            s: it.s,
            e: it.e,
            leftPct,
            widthPct,
            zIndex,
            cascadeLevel,
            waveIndex: wIdx,
            waveCols,
            colInWave
          });
        }
        waveBaseZ += waveCols;
      }

      // Tính exposedWidthPct, isCovered, isNarrow, expandLeft
      for (let i = 0; i < positioned.length; i++) {
        const A = positioned[i];
        const aRight = A.leftPct + A.widthPct;
        const blockers = [];
        let topIntervals = [[A.leftPct, aRight]];
        let hasTopBlocker = false;

        for (let j = 0; j < positioned.length; j++) {
          if (i === j) continue;
          const B = positioned[j];
          if (B.zIndex <= A.zIndex) continue;
          if (!(B.s < A.e && B.e > A.s)) continue;
          const bRight = B.leftPct + B.widthPct;
          if (!(B.leftPct < aRight && bRight > A.leftPct)) continue;

          blockers.push(B);
          if ((B.s - A.s) < 28) {
            hasTopBlocker = true;
            topIntervals = subtractInterval(topIntervals, B.leftPct, bRight);
          }
        }

        let maxExposedBand = 0;
        for (let k = 0; k < topIntervals.length; k++) {
          const w = topIntervals[k][1] - topIntervals[k][0];
          if (w > maxExposedBand) maxExposedBand = w;
        }
        const exposedWidthPct = round2(maxExposedBand);

        let isCovered = false;
        if (blockers.length) {
          if (hasTopBlocker) {
            isCovered = true;
          } else {
            isCovered = computeCoveredAreaRatio(A, blockers) > 0.35;
          }
        }

        let isNarrow = false;
        if (viewCols <= 1) {
          isNarrow = false;
        } else if (viewCols <= 3) {
          isNarrow = exposedWidthPct < 30;
        } else {
          isNarrow = exposedWidthPct < 44;
        }

        const expandLeft = A.leftPct > 40;

        itemsOut[A.id] = {
          leftPct: A.leftPct,
          widthPct: A.widthPct,
          exposedWidthPct,
          zIndex: A.zIndex,
          cascadeLevel: A.cascadeLevel,
          waveIndex: A.waveIndex,
          waveCols: A.waveCols,
          colInWave: A.colInWave,
          isOverlapped: true,
          isCovered,
          isNarrow,
          expandLeft,
          overlapGroupId: groupId,
          overlapCount: cluster.length
        };
      }

      groupsOut[groupId] = {
        id: groupId,
        itemIds: cluster.map((x) => x.id),
        minStart,
        maxEnd,
        maxSimultaneous: computeMaxSimultaneous(cluster)
      };
    }

    return {
      items: itemsOut,
      groups: groupsOut
    };
  }

  const api = {
    DEFAULT_OPTIONS,
    computeGoogleCalendarLayout
  };

  if (root) {
    root.StudyOSCalendarLayout = api;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
