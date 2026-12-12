/* ---------- Hills and flats: section-by-section run review ----------
   A run is split into climbs, descents and flat stretches from the elevation trace (smoothed over ~100 m, grade over 50 m,
   2.5% marks a climb or descent; wiggles under 100 m or 4 m are absorbed). Each section is judged on its own terms, the
   way a coach reads a hilly run: flats against the pace target, climbs and descents by effort (grade-adjusted pace and
   heart rate), never by raw pace. */
function terrain(s) {
  if (!s || !s.d || !s.el || s.d.length < 10) return null;
  var STEP = 25, n = s.d.length, D = s.d[n - 1], pts = [], j0 = 1;
  var at = function (key, dist) { while (j0 < n - 1 && s.d[j0] < dist) j0++; var i = j0, a = s.d[i - 1], b = s.d[i], f = b > a ? Math.min(1, Math.max(0, (dist - a) / (b - a))) : 0, va = s[key][i - 1], vb = s[key][i]; if (va == null) return vb; if (vb == null) return va; return va + (vb - va) * f; };
  for (var x = 0; x <= D; x += STEP) pts.push({ d: x, el: at('el', x) });
  if (pts.length < 8) return null;
  pts.forEach(function (p, i) { var a = Math.max(0, i - 2), b = Math.min(pts.length - 1, i + 2), z = 0, c = 0; for (var k = a; k <= b; k++) if (pts[k].el != null) { z += pts[k].el; c++; } p.es = c ? z / c : 0; });
  pts.forEach(function (p, i) { var a = Math.max(0, i - 1), b = Math.min(pts.length - 1, i + 1); p.g = b > a ? (pts[b].es - pts[a].es) / ((b - a) * STEP) * 100 : 0; });
  var lab = function (g) { return g >= 2.5 ? 'up' : g <= -2.5 ? 'down' : 'flat'; }, segs = [];
  pts.forEach(function (p, i) { if (!i) return; var L = lab(p.g), last = segs[segs.length - 1]; if (last && last.k === L) last.i1 = i; else segs.push({ k: L, i0: i - 1, i1: i }); });
  for (var guard = 0, changed = true; changed && guard < 500; guard++) {
    changed = false;
    for (var j = 0; j < segs.length && !changed; j++) { var g = segs[j], len = (g.i1 - g.i0) * STEP, dz = Math.abs(pts[g.i1].es - pts[g.i0].es); if (segs.length > 1 && (len < 100 || (g.k !== 'flat' && dz < 4))) { if (j > 0) segs[j - 1].i1 = g.i1; else segs[j + 1].i0 = g.i0; segs.splice(j, 1); changed = true; } }
    for (var j2 = 1; j2 < segs.length && !changed; j2++) if (segs[j2].k === segs[j2 - 1].k) { segs[j2 - 1].i1 = segs[j2].i1; segs.splice(j2, 1); changed = true; }
  }
  var stat = function (d0, d1) {
    var tt = 0, dd = 0, gt = 0, hr = [], hmax = 0;
    for (var i = 1; i < n; i++) { var m = (s.d[i] + s.d[i - 1]) / 2; if (m < d0 || m > d1) continue; var dt = s.t[i] - s.t[i - 1], dx = s.d[i] - s.d[i - 1]; if (dt <= 0 || dt > 60 || dx < 0) continue; tt += dt; dd += dx; if (s.gap && s.gap[i] > 0) gt += s.gap[i] * dt; if (s.hr && s.hr[i]) { hr.push(s.hr[i]); hmax = Math.max(hmax, s.hr[i]); } }
    return { t: tt, pace: dd > 0 ? tt / dd * MI_M : null, gap: gt > 0 ? tt / gt * MI_M : null, hr: hr.length ? Math.round(mean(hr)) : null, hrMax: hmax ? Math.round(hmax) : null, hr0: hr.length ? Math.round(hr[0]) : null, hr1: hr.length ? Math.round(hr[hr.length - 1]) : null };
  };
  var out = segs.map(function (g) {
    var a = pts[g.i0], b = pts[g.i1], len = b.d - a.d, dz = b.es - a.es, gm = 0;
    for (var i = g.i0; i <= g.i1; i++) gm = g.k === 'down' ? Math.min(gm, pts[i].g) : Math.max(gm, pts[i].g);
    var ft = Math.round(dz * 3.28084), r = Object.assign({ k: g.k, from: a.d, to: b.d, mi0: round1(a.d / MI_M * 10) / 10, len: len, ft: ft, grade: len ? dz / len * 100 : 0, gmax: gm }, stat(a.d, b.d));
    r.major = g.k !== 'flat' && (Math.abs(ft) >= 25 || (Math.abs(r.grade) >= 4 && len >= 150));
    return r;
  });
  return { segs: out, profile: pts.map(function (p) { return [Math.round(p.d), Math.round(p.es * 3.28084)]; }), climbFt: out.reduce(function (a, x) { return a + (x.ft > 0 ? x.ft : 0); }, 0) };
}
/* ---------- Grade-adjusted time for a fast effort (time trials and races) ----------
   From the run's second-by-second trace (Garmin chart data: distance, time, elevation and Garmin's own grade-adjusted
   speed, a point every ~10 s): find the fastest 5 km (or the given distance), then work out what each short stretch
   would have taken on flat ground.
   - Garmin's grade-adjusted speed is used when the watch recorded it (it is tuned on real runs).
   - Otherwise the elevation trace is smoothed over ~125 m, grade taken over 50 m, and each 25 m stretch scaled by the
     energy cost of running at that grade (Minetti 2002), with the downhill benefit halved because lab values overstate
     it for real running, and grades capped at ±15%.
   Returns the window, its clock time, the flat-equivalent time, climb and descent, and quarter-mile splits. */
function minettiCost(g) { g = Math.max(-0.15, Math.min(0.15, g)); return 155.4 * Math.pow(g, 5) - 30.4 * Math.pow(g, 4) - 43.3 * Math.pow(g, 3) + 46.3 * g * g + 19.5 * g + 3.6; }
function gradeFactor(g) { var r = minettiCost(g) / 3.6; return g < 0 ? 1 + (r - 1) * 0.5 : r; }   /* effort relative to flat */
function effortGap(s, distM) {
  if (!s || !s.d || !s.t || s.d.length < 20) return null;
  distM = distM || 5000;
  var P = []; for (var i = 0; i < s.d.length; i++) if (s.d[i] != null && s.t[i] != null && (!P.length || s.d[i] >= P[P.length - 1].d)) P.push({ d: +s.d[i], t: +s.t[i], el: s.el && s.el[i] != null ? +s.el[i] : null, sp: s.sp ? +s.sp[i] : null, gap: s.gap ? +s.gap[i] : null });
  var n = P.length; if (n < 20 || P[n - 1].d - P[0].d < distM * 0.98) return null;
  var tAt = function (x) { var lo = 0, hi = n - 1; while (hi - lo > 1) { var m = (lo + hi) >> 1; if (P[m].d < x) lo = m; else hi = m; } var a = P[lo], b = P[hi]; return b.d > a.d ? a.t + (b.t - a.t) * Math.min(1, Math.max(0, (x - a.d) / (b.d - a.d))) : a.t; };
  var elAt = function (x) { var lo = 0, hi = n - 1; while (hi - lo > 1) { var m = (lo + hi) >> 1; if (P[m].d < x) lo = m; else hi = m; } var a = P[lo], b = P[hi]; if (a.el == null || b.el == null) return a.el != null ? a.el : b.el; return b.d > a.d ? a.el + (b.el - a.el) * Math.min(1, Math.max(0, (x - a.d) / (b.d - a.d))) : a.el; };
  /* fastest window of distM metres, starting at any recorded point */
  var best = null; for (var k = 0; k < n && P[k].d + distM <= P[n - 1].d; k++) { var dt = tAt(P[k].d + distM) - P[k].t; if (dt > 0 && (!best || dt < best.t)) best = { d0: P[k].d, d1: P[k].d + distM, t: dt }; }
  if (!best) return null;
  /* Garmin's grade-adjusted speed: flat-equivalent time of each recorded interval in the window */
  var gT = 0, gC = 0, hasG = false;
  for (var i2 = 1; i2 < n; i2++) { var a = P[i2 - 1], b = P[i2], x0 = Math.max(a.d, best.d0), x1 = Math.min(b.d, best.d1); if (x1 <= x0 || b.d <= a.d) continue; var frac = (x1 - x0) / (b.d - a.d), dtt = (b.t - a.t) * frac; gC += dtt; var sp = (a.sp + b.sp) / 2, gp = (a.gap + b.gap) / 2; if (sp > 0.5 && gp > 0.5) { gT += dtt * sp / gp; hasG = true; } else gT += dtt; }
  /* the elevation model, 25 m at a time */
  var STEP = 25, pts = []; for (var x = best.d0 - 75; x <= best.d1 + 75; x += STEP) pts.push({ d: x, el: elAt(Math.max(P[0].d, Math.min(P[n - 1].d, x))) });
  var hasEl = pts.every(function (p) { return p.el != null; }), own = 0, up = 0, down = 0;
  if (hasEl) {
    pts.forEach(function (p, i) { var lo = Math.max(0, i - 2), hi = Math.min(pts.length - 1, i + 2), z = 0; for (var q = lo; q <= hi; q++) z += pts[q].el; p.es = z / (hi - lo + 1); });
    pts.forEach(function (p, i) { var lo = Math.max(0, i - 1), hi = Math.min(pts.length - 1, i + 1); p.g = (pts[hi].es - pts[lo].es) / ((hi - lo) * STEP); });
    for (var j = 0; j < pts.length - 1; j++) { var s0 = pts[j].d, s1 = pts[j + 1].d; if (s0 < best.d0 || s1 > best.d1) continue; var dts = tAt(s1) - tAt(s0), dz = pts[j + 1].es - pts[j].es; own += dts / gradeFactor((pts[j].g + pts[j + 1].g) / 2); if (dz > 0) up += dz; else down -= dz; }
  }
  var adj = hasG ? gT * (best.t / gC) : hasEl ? own : null; if (!adj) return null;
  /* quarter-mile splits */
  var splits = [], Q = MI_M / 4;
  for (var y = best.d0; y < best.d1 - 30; y += Q) {
    var y1 = Math.min(best.d1, y + Q), tt = tAt(y1) - tAt(y), len = y1 - y, ft = hasEl ? Math.round((elAt(y1) - elAt(y)) * 3.28084) : null, gt = 0;
    if (hasG) { for (var i3 = 1; i3 < n; i3++) { var c = P[i3 - 1], e = P[i3], u0 = Math.max(c.d, y), u1 = Math.min(e.d, y1); if (u1 <= u0 || e.d <= c.d) continue; var fr = (u1 - u0) / (e.d - c.d), d3 = (e.t - c.t) * fr, s2 = (c.sp + e.sp) / 2, g2 = (c.gap + e.gap) / 2; gt += s2 > 0.5 && g2 > 0.5 ? d3 * s2 / g2 : d3; } }
    else { var gg = hasEl ? (elAt(y1) - elAt(y)) / len : 0; gt = tt / gradeFactor(gg); }
    splits.push({ mi: Math.round((y - best.d0 + len) / MI_M * 100) / 100, len: Math.round(len), pace: Math.round(tt / len * MI_M), gap: Math.round(gt / len * MI_M), ft: ft, grade: hasEl ? Math.round((elAt(y1) - elAt(y)) / len * 1000) / 10 : null });
  }
  return { d0: Math.round(best.d0), d1: Math.round(best.d1), t: Math.round(best.t), adj: Math.round(adj), own: hasEl ? Math.round(own) : null, garmin: hasG ? Math.round(gT * (best.t / gC)) : null, src: hasG ? 'garmin' : 'elevation', upFt: Math.round(up * 3.28084), downFt: Math.round(down * 3.28084), splits: splits };
}
/* ctx: {laps (with d, type), steps (planned), zz (pace zones, sec/mi [fast, slow]), hrz (hr zones), kind} */
function terrainReview(T, ctx) {
  if (!T || !T.segs || !T.segs.length) return null;
  ctx = ctx || {}; var zz = ctx.zz || {}, hrz = ctx.hrz || {}, steps = ctx.steps || [], laps = ctx.laps || [];
  var workZ = (steps.filter(function (x) { return x.k === 'run' || x.k === 'rep'; })[0] || {}).z || null;
  if (!workZ && /easy|recovery|long/.test(ctx.kind || 'easy')) workZ = 'E';
  /* which part of the run each section falls in: warm-up, work or cool-down (from the watch's laps) */
  var ranges = [], acc = 0; laps.forEach(function (l) { var ty = String(l.type || '').toUpperCase(); ranges.push({ a: acc, b: acc + (l.d || 0), ph: /WARMUP/.test(ty) ? 'wu' : /COOLDOWN/.test(ty) ? 'cd' : /RECOVERY|REST/.test(ty) ? 'rec' : 'work' }); acc += l.d || 0; });
  var phaseAt = function (d) { var r = ranges.filter(function (x) { return d >= x.a && d < x.b; })[0]; return r ? r.ph : 'work'; };
  var tgtFor = function (ph) { var z = ph === 'work' ? workZ : 'E'; return z && zz[z] ? { z: z, p: zz[z], slack: z === 'E' || z === 'REC' ? 20 : 8 } : null; };
  var hrTop = hrz.T ? hrz.T[1] : null, easyTop = hrz.E ? hrz.E[1] : null;
  var fmt = function (sx) { return sx ? fmtPace(sx) : '–'; };
  var flats = { mi: 0, on: 0, tsum: 0, dsum: 0, fast: 0, slow: 0 }, notes = [], secs = [];
  T.segs.forEach(function (g) {
    var mid = (g.from + g.to) / 2, ph = phaseAt(mid), tg = tgtFor(ph), eff = g.gap || g.pace, row = Object.assign({}, g, { ph: ph, tgt: tg }), v = '', tone = 'ok';
    if (g.k === 'flat') {
      if (tg && eff && ph === 'work' && g.len >= 100) { var lo = tg.p[0] - tg.slack, hi = tg.p[1] + tg.slack, m = g.len / MI_M; flats.mi += m; flats.tsum += eff * m; flats.dsum += m; if (eff >= lo && eff <= hi) flats.on += m; else if (eff < lo) flats.fast += m; else flats.slow += m; v = eff < lo ? 'faster than target' : eff > hi ? 'slower than target' : 'on target'; tone = eff >= lo && eff <= hi ? 'ok' : 'off'; }
    } else if (g.major) {
      if (g.k === 'up') {
        if (tg && g.gap && ph === 'work') { if (g.gap < tg.p[0] - 15) { v = 'pushed: effort above the workout'; tone = 'off'; } else if (g.gap > tg.p[1] + 25) { v = 'eased off (fine on a climb)'; } else v = 'ran it by effort'; }
        else if (easyTop && g.hrMax && g.hrMax > easyTop + 5 && (!tg || tg.z === 'E')) { v = 'heart rate left the easy zone'; tone = 'off'; }
        else v = 'steady climb';
        if (hrTop && g.hrMax >= hrTop) { v += (v ? '; ' : '') + 'heart rate hit ' + g.hrMax; tone = 'off'; }
      } else {
        if (tg && g.gap && ph === 'work' && g.gap < tg.p[0] - 20) { v = 'hard downhill: watch your shins and quads'; tone = 'off'; }
        else if (g.pace && g.gap && g.gap > (tg ? tg.p[1] + 30 : 1e9)) v = 'recovering on the way down';
        else v = 'controlled descent';
      }
    }
    row.v = v; row.tone = tone; secs.push(row);
  });
  var climbs = secs.filter(function (x) { return x.k === 'up' && x.major; }), pushed = climbs.filter(function (x) { return /pushed/.test(x.v); });
  var flatAvg = flats.dsum ? flats.tsum / flats.dsum : null, tgW = tgtFor('work');
  /* a climb pushed hard, then fast running after it before heart rate settled */
  pushed.forEach(function (c) { var i = secs.indexOf(c), nx = secs.slice(i + 1, i + 3).filter(function (x) { return x.ph === 'work'; }); var fastAfter = nx.filter(function (x) { return x.k !== 'up' && x.gap && tgW && x.gap < tgW.p[0] - 8 && x.hr && c.hrMax && x.hr > c.hrMax - 15; }); if (fastAfter.length) c.after = 'kept pushing after the top (heart rate stayed ' + fastAfter[0].hr + '+)'; });
  var take = [];
  if (flats.mi >= 0.2 && tgW) take.push('On the flat stretches of the main part you averaged ' + fmt(flatAvg) + '/mi against a ' + fmt(tgW.p[0]) + '–' + fmt(tgW.p[1]) + ' target: ' + Math.round(flats.on / flats.mi * 100) + '% of that distance was on target' + (flats.fast > flats.mi * 0.25 ? ', and ' + Math.round(flats.fast / flats.mi * 100) + '% was faster than planned' : '') + '.');
  if (climbs.length) take.push(plural0(climbs.length, 'real climb') + ' (' + climbs.map(function (c) { return 'mile ' + c.mi0.toFixed(1) + ', +' + c.ft + ' ft at ' + c.grade.toFixed(1) + '%'; }).join('; ') + ').' + (pushed.length ? ' You pushed ' + (pushed.length === climbs.length ? (climbs.length > 1 ? 'all of them' : 'it') : pushed.length + ' of them') + ': grade-adjusted ' + pushed.map(function (c) { return fmt(c.gap); }).join(' and ') + ', harder than the workout called for, with heart rate up to ' + Math.max.apply(null, pushed.map(function (c) { return c.hrMax || 0; })) + '.' : ' You ran them by effort, which is exactly right.'));
  if (pushed.length && tgW) take.push('On a ' + (tgW.z === 'E' ? 'easy' : 'steady or tempo') + ' day, hold the effort on climbs, not the pace: let the watch pace slow by 30–60 s/mi and keep grade-adjusted pace near ' + fmt(tgW.p[1]) + '. The hill still trains you, and you arrive at the top able to settle straight back into target pace.');
  else if (climbs.length && !pushed.length) take.push('Hills slowed the watch pace, not the effort, so this run did what it was meant to.');
  return { secs: secs, climbs: climbs, pushed: pushed, flats: flats, flatAvg: flatAvg, target: tgW, take: take, profile: T.profile, climbFt: T.climbFt };
}
function plural0(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
