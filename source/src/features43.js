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
/* the fitness the app had before this run: Garmin's fastest 5K inside the trial already counts as a recent effort, so
   leave that day's activities out to show an honest prediction */
function ttPrevV(date) {
  var g = Store.garmin, key = date + '|' + (g && g.updated);
  if (ttPrevV.k === key) return ttPrevV.v;
  var v = App.an && App.an.vNow;
  try { if (g && g.activities) { var g2 = Object.assign({}, g, { activities: g.activities.filter(function (a) { return a.date !== date; }) }); var an = E.analyze(App.plan, st(), g2); if (an && an.vNow) v = an.vNow; } } catch (e) { /* keep current */ }
  ttPrevV.k = key; ttPrevV.v = v; return v;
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
    var g = ttGarmin(t.date), day = E.fmtDate(t.date, { weekday: 'long' });
    if (!g && !l) return;   /* nothing synced yet */
    h += '<section class="card offer ttask"><div class="eyebrow">5K time trial · ' + day + '</div><h3>Log your time trial?</h3>' +
      (g ? '<p class="small">Garmin\'s fastest 5K in this run: <b class="mono">' + E.clock(g.sec) + '</b> (' + pace(g.sec / 3.10686) + '/mi). Your fitness going in predicted <b class="mono">' + E.clock(E.predict(ttPrevV(t.date), 3.10686)) + '</b>.</p>' : '<p class="small">Your run synced, but Garmin didn\'t find a 5K split in it. Enter your time to update your paces.</p>') +
      '<p class="tiny muted">Logging it resets every training pace from ' + day + ' on, whether it\'s faster or slower than predicted.</p><div class="btns">' +
      (g ? '<button class="btn sm primary" data-act="tt-use" data-arg="' + jattr({ date: t.date, sec: g.sec }) + '">Use ' + E.clock(g.sec) + '</button>' : '') +
      '<button class="btn sm' + (g ? '' : ' primary') + '" data-act="sheet" data-arg="' + jattr({ sheet: 'run', date: t.date, slot: 'run' }) + '">' + (g ? 'Enter a different time' : 'Enter my time') + '</button>' +
      '<button class="btn sm ghost" data-act="tt-no" data-arg="' + jattr({ date: t.date }) + '">Wasn\'t a full effort</button></div></section>';
  });
  return h;
}
function ttResultCard(t, l) {
  var v0 = l.seg.prev, v1 = E.vdotOf(l.seg.mi, l.seg.sec), w = App.week, zz = w && w.zonesAdj, d = v1 - v0;
  var dir = Math.abs(d) < 0.3 ? 'right on your predicted fitness' : d > 0 ? 'faster than predicted' : 'slower than predicted';
  return '<section class="card ttres"><div class="spread"><div class="eyebrow">Time trial · ' + E.clock(l.seg.sec) + '</div><button class="ins-x" data-act="tt-hide" data-arg="' + jattr({ date: t.date }) + '" aria-label="Hide">×</button></div>' +
    '<h3>Paces updated</h3><p class="small">' + E.clock(l.seg.sec) + ' is ' + dir + '. Fitness <b>VDOT ' + v0.toFixed(1) + ' → ' + v1.toFixed(1) + '</b>, and every pace from here on uses it.</p>' +
    (zz ? '<div class="grid3 ttz">' + [['Easy', 'E'], ['Threshold', 'T'], ['Intervals', 'I']].map(function (r) { return '<div class="metric"><span>' + r[0] + '</span><b class="mono">' + pace(zz[r[1]][0]) + '–' + pace(zz[r[1]][1]) + '</b><em>effort ' + E.zoneRpe(r[1]) + '</em></div>'; }).join('') + '</div>' : '') +
    '<p class="tiny muted" style="margin-top:8px">Effort still comes first: if a pace feels wrong on the day, run the effort and heart rate. <a href="#/zones">All zones</a></p></section>';
}
ACTIONS['tt-use'] = function (a) {
  var prev = ttPrevV(a.date);
  Store.edit('logs', a.date, function (S) {
    S.logs[a.date] = S.logs[a.date] || {};
    var r = S.logs[a.date].run || (S.logs[a.date].run = { ptype: 'speed', src: 'manual' });
    r.seg = { mi: 3.10686, sec: a.sec, race: true, prev: prev ? Math.round(prev * 100) / 100 : null, from: 'garmin' };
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
