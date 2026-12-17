/* ---------- rehydrate: after a workout, how much to drink, from Garmin's sweat-loss estimate ----------
   Replace about 125–150% of the fluid lost over the next 2–4 hours (you keep producing urine as you drink, so 100% isn't enough);
   sodium with it helps you hold on to it. Garmin's estimate comes from your weight, heart rate, time and temperature. */
var OZ_ML = 29.5735;
function hydSweat(a) {
  if (!a) return null;
  if (+a.sweat > 0) return +a.sweat;
  var s = SERIES[String(a.id)]; if (s === undefined && a.run) { seriesFor(a.id, function (v) { if (v && v.sum && v.sum.waterEstimated && App.view === 'today') render(); }); return null; }
  return s && s.sum && +s.sum.waterEstimated > 0 ? +s.sum.waterEstimated : null;
}
function hydPlan(sweatMl, drankMl) {
  var net = Math.max(0, sweatMl - (drankMl || 0)), r2 = function (ml) { return Math.max(2, Math.round(ml / OZ_ML / 2) * 2); };
  return { lost: Math.round(sweatMl / OZ_ML), drank: drankMl ? Math.round(drankMl / OZ_ML) : 0, net: Math.round(net / OZ_ML), lo: r2(net * 1.25), hi: r2(net * 1.5), salt: net >= 900,
    lostMl: Math.round(sweatMl / 10) * 10, drankMl: drankMl ? Math.round(drankMl / 10) * 10 : 0, loMl: Math.round(net * 1.25 / 50) * 50, hiMl: Math.round(net * 1.5 / 50) * 50 };
}
function ozMl(oz, ml) { return oz + ' oz (' + ml.toLocaleString('en-US') + ' mL)'; }
var HYD_NAME = function (a) { return a.run ? (/treadmill|indoor/i.test(a.type || '') ? 'Treadmill run' : 'Run') : a.strength ? 'Lift' : String(a.type || 'Workout').replace(/_/g, ' ').replace(/^./, function (c) { return c.toUpperCase(); }); };
function hydToday() {
  var g = Store.garmin; if (!g || !g.activities) return null;
  var acts = g.activities.filter(function (a) { return a.date === App.today && (a.durS || 0) >= 600 && !/walking/.test(a.type || ''); });
  var rows = [], sweat = 0, drank = 0;
  acts.forEach(function (a) { var s = hydSweat(a); if (!s) return; rows.push({ a: a, s: s }); sweat += s; drank += +a.drank || 0; });
  if (sweat < 200) return null;
  return { rows: rows.sort(function (x, y) { return (x.a.start || '') < (y.a.start || '') ? -1 : 1; }), plan: hydPlan(sweat, drank), key: App.today + ':' + Math.round(sweat) };
}
function hydCardHTML(h) {
  var p = h.plan, cup = function (oz) { var c = Math.round(oz / 8 * 2) / 2; return String(c).replace('.5', '½'); };
  return '<section class="card hydc"><div class="eyebrow">Rehydrate</div><h3 style="margin-top:2px">Drink ' + p.lo + '–' + p.hi + ' oz (' + p.loMl.toLocaleString('en-US') + '–' + p.hiMl.toLocaleString('en-US') + ' mL) over the next 2–4 hours</h3>' +
    '<p class="small" style="margin:4px 0 0">Garmin estimates you sweated out about <b>' + ozMl(p.lost, p.lostMl) + '</b>' + (h.rows.length > 1 ? ' today (' + h.rows.map(function (x) { return HYD_NAME(x.a).toLowerCase() + ' ' + ozMl(Math.round(x.s / OZ_ML), Math.round(x.s / 10) * 10); }).join(', ') + ')' : '') + (p.drank ? ', and you drank ' + ozMl(p.drank, p.drankMl) + ' during it' : '') + '. Replace about 1¼ to 1½ times that, since some of what you drink is lost as urine. That\'s about ' + cup(p.lo) + '–' + cup(p.hi) + ' cups.</p>' +
    '<ul class="plain small" style="margin:8px 0 0">' +
    '<li>Sip it over a few hours, not all at once. Water with your next meal counts.</li>' +
    (p.salt ? '<li>That\'s a big loss: add sodium with it (an electrolyte drink, or a salty meal or snack) so you hold on to the fluid.</li>' : '<li>A normal meal has enough salt to help you hold on to it.</li>') +
    '<li>Pale yellow urine means you\'re caught up.</li></ul>' +
    '<div class="btns" style="margin-top:10px"><button class="btn sm" data-act="hyd-done" data-arg="' + jattr({ k: h.key }) + '">Done</button></div></section>';
}
ACTIONS['hyd-done'] = function (a) { Store.edit('seen', 'hyd:' + a.k, function (S) { S.seen = S.seen || {}; S.seen['hyd:' + a.k] = 1; }); toast('Nice. Keep sipping through the day'); };
var _today49 = VIEWS.today;
VIEWS.today = function () {
  var h = _today49();
  try {
    var x = hydToday(); if (!x || (st().seen || {})['hyd:' + x.key]) return h;
    var card = hydCardHTML(x), i = h.indexOf('<section class="card lv-');
    return i > 0 ? h.slice(0, i) + card + h.slice(i) : h + card;
  } catch (e) { return h; }
};
/* every run's page: the same advice for that run */
var _activity49 = VIEWS.activity;
VIEWS.activity = function () {
  var h = _activity49();
  try {
    var a = actByKey(App.args[0]); if (!a || !a.g) return h;
    var s = hydSweat(a.g); if (!s || s < 150) return h;
    var p = hydPlan(s, a.g.drank || 0), line = '<div class="banner info small hydline"><b>Rehydrate:</b> about ' + ozMl(p.lost, p.lostMl) + ' of sweat lost' + (p.drank ? ' (' + ozMl(p.drank, p.drankMl) + ' drunk during)' : '') + '. Drink ' + p.lo + '–' + p.hi + ' oz (' + p.loMl.toLocaleString('en-US') + '–' + p.hiMl.toLocaleString('en-US') + ' mL) over the 2–4 hours after' + (p.salt ? ', with some sodium' : '') + '.</div>';
    var i = h.indexOf('<section class="card rreview"'); return i > 0 ? h.slice(0, i) + line + h.slice(i) : h + line;
  } catch (e) { return h; }
};
