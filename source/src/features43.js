/* ================= 5K time trial: log the result from Garmin =================
   When a time-trial day has synced from Garmin, Today asks you to confirm the result, pre-filled with Garmin's fastest
   5K inside that run (the trial itself, without the warm-up and cool-down). Confirming logs it as a time trial, which
   resets every training pace from that day on, faster or slower. Afterwards a card shows what changed. */
function ttDays() {
  var out = [], p = App.plan; if (!p) return out;
  p.weeks.forEach(function (w) { if (w.end < E.addD(App.today, -6) || w.start > App.today) return; w.days.forEach(function (d) { if (d.date > App.today || E.diffD(d.date, App.today) > 5) return; d.parts.forEach(function (x) { if (x.tt) out.push({ date: d.date, p: x }); }); }); });
  return out;
}
function ttGarmin(date) {
  var best = null;
  ((Store.garmin && Store.garmin.activities) || []).forEach(function (a) { if (!a.run || a.date !== date || !a.best) return; var s = +a.best['5k']; if (s > 0 && (!best || s < best.sec)) best = { sec: Math.round(s), id: a.id, name: a.name }; });
  return best;
}
/* the same 5K on flat ground: Garmin's grade-adjusted pace for the laps that make up the trial (the hard laps, within
   6% of the 5K's pace), compared with how long those laps actually took. Uphills make GAP faster than your clock pace,
   downhills slower, so a loop that climbs and descends equally changes little. Without laps, the whole run's numbers
   are used as a rougher guide. Treadmill runs have no grade data. */
function ttHill(date, g) {
  if (!g) return null;
  var a = ((Store.garmin && Store.garmin.activities) || []).filter(function (x) { return x.id === g.id; })[0];
  if (!a || /treadmill/i.test(a.type || '')) return null;
  /* best: the run's full trace, adjusted every few seconds (fetched once; the card redraws when it arrives) */
  var ser = typeof SERIES !== 'undefined' ? SERIES[String(g.id)] : null;
  if (ser === undefined && typeof seriesFor === 'function' && !ttHill.asked[g.id]) { ttHill.asked[g.id] = 1; seriesFor(g.id, function () { if (App.view === 'today') render(); }); }
  var eg = ser && ser.s ? E.effortGap(ser.s, 5000) : null;
  if (eg && eg.t > 0) {
    var r0 = eg.adj / eg.t; if (r0 > 0.9 && r0 < 1.06) { var sx = Math.round(g.sec * r0); return { sec: sx, diff: g.sec - sx, up: eg.upFt, down: eg.downFt, src: 'trace', via: eg.src, splits: eg.splits, hilly: Math.abs(g.sec - sx) >= 3 }; }
  }
  var L = (GX().laps || {})[String(g.id)], p5 = g.sec / 3.10686, act = 0, adj = 0, up = 0, down = 0, src = 'laps';
  ((L && L.laps) || []).forEach(function (l) { var d = +l.d || 0, t = +l.t || 0, gp = +l.gap || 0; if (d < 200 || !t || !gp || /REST|RECOVERY|WARMUP|COOLDOWN/.test(l.type || '')) return; if (t / d * 1609.344 > p5 * 1.06) return; act += t; adj += d / gp; up += +l.up || 0; down += +l.down || 0; });
  if (act < 600) { if (!(+a.gapSpd > 0) || !(+a.distM > 0) || !(+(a.movS || a.durS) > 0)) return null; act = +(a.movS || a.durS); adj = +a.distM / +a.gapSpd; up = +a.elevM || 0; down = null; src = 'run'; }
  var r = adj / act; if (!(r > 0.9 && r < 1.06)) return null;
  var sec = Math.round(g.sec * r);
  return { sec: sec, diff: g.sec - sec, up: Math.round(up * 3.281), down: down == null ? null : Math.round(down * 3.281), src: src, hilly: Math.abs(g.sec - sec) >= 3 };
}
/* the fitness the app had before this run: Garmin's fastest 5K inside the trial already counts as a recent effort, so
   leave that day's activities out to show an honest prediction */
function ttPrevV(date) {
  var g = Store.garmin, key = date + '|' + (g && g.updated);
  if (ttPrevV.k === key) return ttPrevV.v;
  var v = App.an && App.an.vNow;
  try { if (g && g.activities) { var g2 = Object.assign({}, g, { activities: g.activities.filter(function (a) { return a.date !== date; }) }); var an = E.analyze(App.plan, st(), g2); if (an && an.vNow) v = an.vNow; } } catch (e) { /* keep current */ }
  ttPrevV.k = key; ttPrevV.v = v; return v;
}
ttHill.asked = {};
function ttSplitsHTML(hl) {
  if (!hl || !hl.splits || !hl.splits.length) return '';
  return '<details class="ttsplits"><summary class="small">Quarter-mile splits: actual and hill-adjusted</summary><div class="scroll"><table class="t fit"><thead><tr><th>Mile</th><th class="num">Pace</th><th class="num">Grade</th><th class="num">Adjusted</th></tr></thead><tbody>' +
    hl.splits.map(function (x) { return '<tr><td>' + x.mi.toFixed(2) + '</td><td class="num mono">' + pace(x.pace) + '</td><td class="num">' + (x.grade != null ? (x.grade > 0 ? '+' : '') + x.grade.toFixed(1) + '%' : '–') + '</td><td class="num mono"><b>' + pace(x.gap) + '</b></td></tr>'; }).join('') + '</tbody></table></div><p class="tiny muted">Adjusted = the pace that effort is worth on flat ground. Climbs show faster adjusted paces, descents slower.</p></details>';
}
function ttCard() {
  var seen = st().seen || {}, h = '';
  ttDays().forEach(function (t) {
    var l = logOf(t.date).run, k = 'tt:' + t.date;
    if (l && l.seg && l.seg.race) {
      if (seen[k + ':done'] || !l.seg.prev || E.diffD(t.date, App.today) > 3) return;
      h += ttResultCard(t, l); return;
    }
    if (seen[k] || (l && l.skip)) return;
    var g = ttGarmin(t.date), hl = null, day = E.fmtDate(t.date, { weekday: 'long' }); try { hl = ttHill(t.date, g); } catch (e) { hl = null; }
    if (!g && !l) return;   /* nothing synced yet */
    h += '<section class="card offer ttask"><div class="eyebrow">5K time trial · ' + day + '</div><h3>Log your time trial?</h3>' +
      (g ? '<p class="small">Garmin\'s fastest 5K in this run: <b class="mono">' + E.clock(g.sec) + '</b> (' + pace(g.sec / 3.10686) + '/mi). Your fitness going in predicted <b class="mono">' + E.clock(E.predict(ttPrevV(t.date), 3.10686)) + '</b>.</p>' +
        (hl && hl.hilly ? '<div class="banner info small tthill"><b>Hills:</b> ' + (hl.up ? 'about ' + hl.up + ' ft of climbing' + (hl.down != null ? ' and ' + hl.down + ' ft of descent' : '') + ' during the trial. ' : '') + 'On flat ground that effort is worth about <b class="mono">' + E.clock(hl.sec) + '</b> (' + pace(hl.sec / 3.10686) + '/mi), ' + (hl.src === 'trace' ? 'adjusting every few seconds of the trial for the grade you were on' + (hl.via === 'elevation' ? ' (from your elevation trace)' : ' (Garmin\'s grade-adjusted pace)') : 'from Garmin\'s grade-adjusted pace' + (hl.src === 'run' ? ' for the whole run, so treat it as a rough guide' : ' for each lap')) + '. ' + (hl.diff > 0 ? 'The hill-adjusted time sets your paces from your real fitness.' : 'The route ran downhill overall, so the adjusted time is slower.') + '</div>' + ttSplitsHTML(hl) : '') : '<p class="small">Your run synced, but Garmin didn\'t find a 5K split in it. Enter your time to update your paces.</p>') +
      '<p class="tiny muted">Logging it resets every training pace from ' + day + ' on, whether it\'s faster or slower than predicted.</p><div class="btns">' +
      (g && hl && hl.hilly ? '<button class="btn sm primary" data-act="tt-use" data-arg="' + jattr({ date: t.date, sec: hl.sec, raw: g.sec }) + '">Use ' + E.clock(hl.sec) + ' (hill-adjusted)</button><button class="btn sm" data-act="tt-use" data-arg="' + jattr({ date: t.date, sec: g.sec }) + '">Use ' + E.clock(g.sec) + ' (actual)</button>' : g ? '<button class="btn sm primary" data-act="tt-use" data-arg="' + jattr({ date: t.date, sec: g.sec }) + '">Use ' + E.clock(g.sec) + '</button>' : '') +
      '<button class="btn sm' + (g ? '' : ' primary') + '" data-act="sheet" data-arg="' + jattr({ sheet: 'run', date: t.date, slot: 'run' }) + '">' + (g ? 'Enter a different time' : 'Enter my time') + '</button>' +
      '<button class="btn sm ghost" data-act="tt-no" data-arg="' + jattr({ date: t.date }) + '">Wasn\'t a full effort</button></div></section>';
  });
  return h;
}
function ttResultCard(t, l) {
  var v0 = l.seg.prev, v1 = E.vdotOf(l.seg.mi, l.seg.sec), w = App.week, zz = w && w.zonesAdj, d = v1 - v0;
  var dir = Math.abs(d) < 0.3 ? 'right on your predicted fitness' : d > 0 ? 'faster than predicted' : 'slower than predicted';
  return '<section class="card ttres"><div class="spread"><div class="eyebrow">Time trial · ' + E.clock(l.seg.sec) + '</div><button class="ins-x" data-act="tt-hide" data-arg="' + jattr({ date: t.date }) + '" aria-label="Hide">×</button></div>' +
    '<h3>Paces updated</h3><p class="small">' + E.clock(l.seg.sec) + (l.seg.raw ? ' (hill-adjusted; ' + E.clock(l.seg.raw) + ' on the clock)' : '') + ' is ' + dir + '. Fitness <b>VDOT ' + v0.toFixed(1) + ' → ' + v1.toFixed(1) + '</b>, and every pace from here on uses it.</p>' +
    (zz ? '<div class="grid3 ttz">' + [['Easy', 'E'], ['Threshold', 'T'], ['Intervals', 'I']].map(function (r) { return '<div class="metric"><span>' + r[0] + '</span><b class="mono">' + pace(zz[r[1]][0]) + '–' + pace(zz[r[1]][1]) + '</b><em>effort ' + E.zoneRpe(r[1]) + '</em></div>'; }).join('') + '</div>' : '') +
    '<p class="tiny muted" style="margin-top:8px">Effort still comes first: if a pace feels wrong on the day, run the effort and heart rate. <a href="#/zones">All zones</a></p></section>';
}
ACTIONS['tt-use'] = function (a) {
  var prev = ttPrevV(a.date);
  Store.edit('logs', a.date, function (S) {
    S.logs[a.date] = S.logs[a.date] || {};
    var r = S.logs[a.date].run || (S.logs[a.date].run = { ptype: 'speed', src: 'manual' });
    r.seg = { mi: 3.10686, sec: a.sec, race: true, prev: prev ? Math.round(prev * 100) / 100 : null, from: 'garmin' };
    if (a.raw && a.raw !== a.sec) r.seg.raw = a.raw;   /* hill-adjusted: keep the clock time too */
  });
  recompute(); render();
  toast('Time trial logged: paces updated');
};
ACTIONS['tt-no'] = function (a) { Store.edit('seen', 'tt:' + a.date, function (S) { S.seen = S.seen || {}; S.seen['tt:' + a.date] = 1; }); toast('Okay, paces stay as they are'); };
ACTIONS['tt-hide'] = function (a) { Store.edit('seen', 'tt:' + a.date + ':done', function (S) { S.seen = S.seen || {}; S.seen['tt:' + a.date + ':done'] = 1; }); };
var _todayTT = VIEWS.today;
VIEWS.today = function () {
  var h = _todayTT(), c = ''; if (!App.plan) return h;
  try { c = ttCard(); } catch (e) { console.warn(e); c = ''; }
  if (!c) return h;
  var g = h.indexOf('class="greet"'), i = g >= 0 ? h.indexOf('</h1></div>', g) : -1;
  return i > 0 ? h.slice(0, i + 11) + c + h.slice(i + 11) : c + h;
};
App.p43 = { ttCard: ttCard, ttGarmin: ttGarmin };
