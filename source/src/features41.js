/* ================= Hills and flats on the run page =================
   A coach doesn't average a hilly run: flat stretches are judged against the pace target, climbs and descents by effort
   (grade-adjusted pace and heart rate). Built from the watch's per-second elevation, pace and heart rate. */
function terrainFor(a) {
  var g = a && a.g || {}, ser = g.id ? SERIES[String(g.id)] : null, s = ser && (ser.s || ser);
  if (!s || !s.el || !s.d) return null;
  var T = E.terrain(s); if (!T) return null;
  var p = null; try { p = plannedRunOn(a.date, a.g && a.g.id); } catch (e) {}
  var zz = _zonesAt7(a.date) || {}, R = E.terrainReview(T, { laps: lapsFor(g.id) || [], steps: (p && p.steps) || [], zz: zz, hrz: zz.hr || {}, kind: (p && p.type) || 'easy' });
  return R;
}
function profileSVG(R) {
  var P = R.profile; if (!P || P.length < 3) return '';
  var W = 340, Hh = 96, pl = 30, pb = 16, pt = 8, maxD = P[P.length - 1][0] || 1, els = P.map(function (x) { return x[1]; }), lo = Math.min.apply(null, els), hi = Math.max.apply(null, els); if (hi - lo < 20) { hi += 10; lo -= 10; }
  var X = function (d) { return pl + (W - pl - 4) * d / maxD; }, Y = function (e) { return pt + (Hh - pt - pb) * (1 - (e - lo) / (hi - lo)); };
  var line = P.map(function (x, i) { return (i ? 'L' : 'M') + X(x[0]).toFixed(1) + ' ' + Y(x[1]).toFixed(1); }).join(' ');
  var area = line + ' L' + X(maxD).toFixed(1) + ' ' + (Hh - pb) + ' L' + X(0).toFixed(1) + ' ' + (Hh - pb) + ' Z';
  var bands = '', n = 0;
  R.secs.forEach(function (s) { if (!s.major) return; var c = s.k === 'up' ? 'var(--red)' : 'var(--blue)'; bands += '<rect x="' + X(s.from).toFixed(1) + '" y="' + pt + '" width="' + Math.max(2, X(s.to) - X(s.from)).toFixed(1) + '" height="' + (Hh - pt - pb) + '" fill="' + c + '" opacity=".16"/>'; if (s.k === 'up') { n++; bands += '<text x="' + ((X(s.from) + X(s.to)) / 2).toFixed(1) + '" y="' + (pt + 10) + '" font-size="10" font-weight="800" text-anchor="middle" fill="var(--red)">' + n + '</text>'; } });
  var ticks = ''; for (var m = 0; m <= maxD / MI + 0.001; m += maxD / MI > 6 ? 2 : 1) ticks += '<text x="' + X(m * MI).toFixed(1) + '" y="' + (Hh - 3) + '" font-size="9" text-anchor="middle" fill="var(--muted)">' + m + '</text>';
  return '<svg viewBox="0 0 ' + W + ' ' + Hh + '" class="hillsvg" role="img" aria-label="Elevation profile with climbs numbered" style="width:100%;height:auto;display:block">' + bands + '<path d="' + area + '" fill="var(--line)" opacity=".55"/><path d="' + line + '" fill="none" stroke="var(--ink)" stroke-width="1.6"/>' +
    '<text x="2" y="' + (Y(hi) + 4).toFixed(1) + '" font-size="9" fill="var(--muted)">' + Math.round(hi) + ' ft</text><text x="2" y="' + (Y(lo) + 2).toFixed(1) + '" font-size="9" fill="var(--muted)">' + Math.round(lo) + '</text>' + ticks + '</svg>';
}
var MI = E.MI_M;
function hillsHTML(a) {
  var R = terrainFor(a); if (!R || (!R.climbs.length && R.climbFt < 40)) return '';
  var n = 0, rows = R.secs.filter(function (s) { return s.major || (s.k === 'flat' && s.v && s.len >= 240); }).map(function (s) {
    var lab = s.k === 'up' ? 'Climb ' + (++n) : s.k === 'down' ? 'Descent' : 'Flat';
    var head = lab + ' · mile ' + s.mi0.toFixed(1) + ' · ' + (s.len / MI).toFixed(2) + ' mi' + (s.k !== 'flat' ? ' · ' + (s.ft > 0 ? '+' : '') + s.ft + ' ft at ' + Math.abs(s.grade).toFixed(1) + '%' + (Math.abs(s.gmax) >= Math.abs(s.grade) + 1 ? ' (max ' + Math.abs(s.gmax).toFixed(0) + '%)' : '') : '');
    var det = (s.pace ? pace(s.pace) + ' on the watch' : '') + (s.gap ? ' · ' + pace(s.gap) + ' adjusted' : '') + (s.hr0 ? ' · HR ' + s.hr0 + (s.k === 'up' ? '→' + s.hrMax : '') : '');
    return '<div class="hillrow ' + s.k + '"><div class="spread"><b class="small">' + esc(head) + '</b>' + (s.v ? '<span class="pill ' + (s.tone === 'off' ? 'warn' : 'good') + '">' + esc(s.v.split(':')[0].split(';')[0]) + '</span>' : '') + '</div><p class="tiny muted">' + esc(det) + (s.after ? '. ' + esc(s.after) : '') + '</p></div>';
  }).join('');
  return '<section class="card stack hillcard"><div class="spread"><h3>Hills and flats</h3><span class="small muted">' + (a.g && a.g.elevM ? Math.round(a.g.elevM * 3.28084) : R.climbFt) + ' ft of climbing</span></div>' + profileSVG(R) +
    '<p class="tiny muted">Numbered bands are the climbs; blue bands are the descents. Flat stretches are judged on pace, and hills by effort (grade-adjusted pace and heart rate), not raw pace. Targets are the day\'s plan paces' + (R.target ? ' (' + R.target.z + ': ' + pace(R.target.p[0]) + '–' + pace(R.target.p[1]) + '/mi)' : '') + '.</p>' +
    (R.take.length ? '<div class="stack tight">' + R.take.map(function (t) { return '<p class="small">' + esc(t) + '</p>'; }).join('') + '</div>' : '') +
    '<details class="mwhy"><summary>Section by section</summary><div class="stack tight" style="margin-top:6px">' + rows + '</div></details></section>';
}
var _act41 = VIEWS.activity;
VIEWS.activity = function () {
  var h = _act41.apply(this, arguments), a = actByKey(App.args[0]); if (!a || a.kind !== 'run') return h;
  var c = ''; try { c = hillsHTML(a); } catch (e) { console.warn(e); }
  if (!c) return h;
  var i = h.indexOf('<section class="card rreview">'); if (i < 0) return h + c;
  var j = h.indexOf('</section>', i); return h.slice(0, j + 10) + c + h.slice(j + 10);
};
/* "How it went" reads the hills too: flat sections on target, and climbs pushed above the workout */
var _rr41 = runReview;
runReview = function (a) {
  var r = _rr41(a), R = null; try { R = terrainFor(a); } catch (e) {}
  if (!R || !R.climbs.length) return r;
  if (R.flats.mi >= 0.3 && R.target && R.flats.on / R.flats.mi >= 0.7) r.good.unshift({ txt: 'Flat sections on target: ' + pace(R.flatAvg) + '/mi against ' + pace(R.target.p[0]) + '–' + pace(R.target.p[1]) + '. The slower laps were the hills, not your pacing.' });
  r.good = r.good.filter(function (x, i) { return i < 2; });
  if (R.pushed.length && R.target) r.fix = { txt: 'You pushed ' + (R.pushed.length > 1 ? R.pushed.length + ' climbs' : 'the climb at mile ' + R.pushed[0].mi0.toFixed(1)) + ' well above the workout (heart rate up to ' + Math.max.apply(null, R.pushed.map(function (c) { return c.hrMax || 0; })) + ').', tip: 'On climbs, hold the effort and let the pace drop 30–60 s/mi. Grade-adjusted pace should stay near ' + pace(R.target.p[1]) + '/mi.' };
  return r;
};
