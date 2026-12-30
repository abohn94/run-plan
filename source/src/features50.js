/* ---------- heart-rate misreads: a stretch the wrist sensor got wrong is left out ----------
   S.hrFix[activity id] = { date, from, to (seconds into the run), avg, max, was: {avg, max}, laps: {index: bpm}, z: [seconds per zone], off }
   Corrected numbers replace Garmin's before anything is worked out from them, so the review, charts, zones and comparisons all agree. */
function hrFixOf(id) { return id && (st().hrFix || {})[String(id)] || null; }
function hrFixSeries(id, f) {
  var s = SERIES[id]; if (!s || !s.s || !s.s.hr || !s.s.t) return;
  if (!s._hr0) s._hr0 = { hr: s.s.hr, sum: s.sum, stam: s.s.stam };
  if (f.off) { s.s.hr = s._hr0.hr; s.sum = s._hr0.sum; if (s._hr0.stam) s.s.stam = s._hr0.stam; return; }
  if (f.est) delete s.s.stam;
  s.s.hr = s._hr0.hr.map(function (v, i) { var t = s.s.t[i]; return t >= f.from && t <= f.to ? null : v; });
  s.sum = Object.assign({}, s._hr0.sum || {}, { averageHR: f.avg, maxHR: f.max });
  if (f.est) Object.keys(HRF_SUM).forEach(function (k) { var v = f.est[HRF_SUM[k]]; if (v == null) delete s.sum[k]; else s.sum[k] = v; });
  if (s.sum.hrZ && f.z) s.sum.hrZ = s.sum.hrZ.map(function (z) { return Object.assign({}, z, { s: f.z[z.z - 1] }); });
}
/* f.est: training effect, load and calories Garmin worked out from the false heart rate, re-estimated from your clean runs
   of similar length and heart rate. Stamina can't be rebuilt, so it's left blank. */
var HRF_KEYS = ['te', 'ane', 'load', 'teLabel', 'calories', 'stam0', 'stam1', 'stamMin'];
var HRF_SUM = { trainingEffect: 'te', anaerobicTrainingEffect: 'ane', activityTrainingLoad: 'load', trainingEffectLabel: 'teLabel', calories: 'calories', beginPotentialStamina: 0, endPotentialStamina: 0, minAvailableStamina: 0 };
function hrFixEst(a, f) {
  if (!a || !f.est) return;
  if (!a._est0) { a._est0 = {}; HRF_KEYS.forEach(function (k) { a._est0[k] = a[k]; }); }
  HRF_KEYS.forEach(function (k) { var v = f.off ? a._est0[k] : f.est[k]; if (v == null) delete a[k]; else a[k] = v; });
}
function hrFixBig(f) { return !!f && f.was && Math.abs(f.was.avg - f.avg) >= 10; }
/* a badly misread run in the last few days also throws off Garmin's own recovery time, load and status */
function hrFixRecent(date) { var F = st().hrFix || {}; return Object.keys(F).map(function (k) { return F[k]; }).filter(function (f) { return !f.off && hrFixBig(f) && f.date <= date && E.diffD(f.date, date) <= 6; }).pop() || null; }
var _recoveryLeft50 = recoveryLeft;
recoveryLeft = function (date) { return hrFixRecent(date) ? null : _recoveryLeft50(date); };
var _tsHTML50 = trainingStatusHTML;
trainingStatusHTML = function (date) {
  var h = _tsHTML50(date), f = hrFixRecent(date); if (!h || !f) return h;
  var i = h.lastIndexOf('</div>');
  return h.slice(0, i) + '<p class="tiny muted" style="margin:6px 2px 0"><b>Don\'t go by these for now.</b> Garmin worked out its load, status and recovery time from the false heart rate on ' + fmtD(f.date, { weekday: 'short', month: 'short', day: 'numeric' }) + ' (' + f.was.max + ' bpm). Your plan doesn\'t use them.</p>' + h.slice(i);
};
function applyHrFix() {
  var F = st().hrFix || {}, x = GX();
  Object.keys(F).forEach(function (id) {
    var f = F[id], a = actById(id), V = Store.garmin && Store.garmin.fitness && Store.garmin.fitness.vo2;
    /* Garmin works VO2 max out from heart rate, so a reading from a badly misread run isn't used for your paces */
    if (a && hrFixBig(f)) {
      if (a._vo0 === undefined) { a._vo0 = a.vo2 || null; a._vf0 = (V && V[f.date]) || null; }
      if (f.off) { if (a._vo0) a.vo2 = a._vo0; if (V && a._vf0) V[f.date] = a._vf0; } else { delete a.vo2; if (V) delete V[f.date]; }
    }
    hrFixEst(a, f);
    if (a) { a.avgHR = f.off ? f.was.avg : f.avg; a.maxHR = f.off ? f.was.max : f.max; }
    var L = x.laps && x.laps[id] && x.laps[id].laps;
    if (L) L.forEach(function (l, i) { if (!f.laps || f.laps[i] === undefined) return; if (l._hr0 === undefined) l._hr0 = l.hr; l.hr = f.off ? l._hr0 : f.laps[i]; });
    if (x.zones && x.zones[id] && f.z) { x._z0 = x._z0 || {}; if (!x._z0[id]) x._z0[id] = x.zones[id]; x.zones[id] = f.off ? x._z0[id] : f.z; }
    hrFixSeries(id, f);
  });
}
var _recompute50 = recompute;
recompute = function () { try { applyHrFix(); } catch (e) { console.warn(e); } return _recompute50.apply(this, arguments); };
var _seriesFor50 = seriesFor;
seriesFor = function (id, cb) { return _seriesFor50(id, function (s) { var f = hrFixOf(id); if (s && f) { try { hrFixSeries(String(id), f); } catch (e) { console.warn(e); } } cb(s); }); };
seriesFor.wait = {};
/* a run logged with the watch's number gets the corrected one, and back again if the correction is turned off */
var _applyG50 = applyGarmin;
applyGarmin = function () {
  try { applyHrFix(); } catch (e) { console.warn(e); }
  var r = _applyG50(), F = st().hrFix || {}, todo = [];
  Object.keys(F).forEach(function (id) {
    var f = F[id], l = logOf(f.date), hr = f.off ? f.was.avg : f.avg, mx = f.off ? f.was.max : f.max, from = f.off ? f.avg : f.was.avg;
    ['run', 'xrun'].forEach(function (s) { if (!l[s] || String(l[s].gid) !== id) return;
      var te = !f.est || f.was.te == null ? undefined : f.off ? f.was.te : f.est.te;
      if ((l[s].hr === from && from !== hr) || (te !== undefined && l[s].te != null && l[s].te !== te)) todo.push({ d: f.date, s: s, hr: l[s].hr === from ? hr : l[s].hr, mx: mx, te: te }); });
  });
  if (!todo.length) return r;
  Store.editMany(todo.map(function (t) { return ['logs', t.d]; }), function (S) { todo.forEach(function (t) { S.logs[t.d][t.s].hr = t.hr; S.logs[t.d][t.s].maxhr = t.mx; if (t.te !== undefined) S.logs[t.d][t.s].te = t.te; }); });
  return true;
};
ACTIONS['hrfix'] = function (a) {
  Store.edit('hrFix', String(a.id), function (S) { var f = S.hrFix[a.id]; if (a.off) f.off = 1; else delete f.off; });
  recompute(); applyGarmin(); recompute(); render();
  toast(a.off ? 'Using the watch\'s heart rate as recorded' : 'Misread left out again');
};
function hrFixCard(id, f) {
  var t = function (s) { return E.clock(Math.round(s)); };
  return '<section class="card hrfixc"><div class="eyebrow">Heart rate</div><h3 style="margin-top:2px">' + (f.off ? 'Using the watch\'s reading as is' : 'Misread left out') + '</h3><p class="small muted" style="margin:4px 0 0">' +
    (f.off ? 'The stretch from ' + t(f.from) + ' to ' + t(f.to) + ' looks like a misread, but it\'s being counted.' : 'The stretch from ' + t(f.from) + ' to ' + t(f.to) + ' isn\'t counted. Average without it: <b>' + f.avg + ' bpm</b> (the watch said ' + f.was.avg + '), top <b>' + f.max + '</b> (the watch said ' + f.was.max + ').' +
      (f.est ? '<br><span style="display:block;margin-top:8px"><b>Training effect, estimated:</b> aerobic ' + f.est.te.toFixed(1) + ' (Garmin said ' + f.was.te.toFixed(1) + '), anaerobic ' + f.est.ane.toFixed(1) + ' (' + f.was.ane.toFixed(1) + '), load ' + f.est.load + ' (' + f.was.load + '). Based on your own clean runs of about this length and heart rate.</span>' : '')) +
    '</p><div class="btns" style="margin-top:10px"><button class="btn sm ghost" data-act="hrfix" data-arg="' + jattr({ id: String(id), off: f.off ? 0 : 1 }) + '">' + (f.off ? 'Leave it out' : 'Count it anyway') + '</button></div></section>';
}
var _activity50 = VIEWS.activity;
VIEWS.activity = function () {
  var h = _activity50();
  try {
    var a = actByKey(App.args[0]), id = a && a.g && a.g.id, f = hrFixOf(id); if (!f) return h;
    var card = hrFixCard(id, f), i = h.indexOf('<section class="card rreview"'); if (i > 0) return h.slice(0, i) + card + h.slice(i);
    return h + card;
  } catch (e) { return h; }
};
