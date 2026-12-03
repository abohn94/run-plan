/* ================= Threshold heart rate cross-check =================
   Garmin's lactate threshold heart rate sets your zones. The app checks it against your own hard efforts (races, time
   trials and sustained tempo stretches) and, when they consistently disagree by more than a few beats, offers to use
   its estimate instead. You decide; nothing changes on its own. */
function ltcNow() {
  if (!App.an || !Store.garmin) return null;
  var key = (Store.garmin.updated || '') + '|' + ((GX() || {}).updated || '') + '|' + App.an.vNow + '|' + (st().updatedAt || '') + '|' + JSON.stringify(st().metrics || []).length;
  if (ltcNow.k === key) return ltcNow.v;
  var g = null, v = null;
  try { g = E.hrAnchors(Store.garmin, GX()); v = E.lthrCheck(Store.garmin, GX(), st(), App.an.vNow, g && g.lthr); } catch (e) { console.warn(e); v = null; }
  ltcNow.k = key; ltcNow.v = v; return v;
}
function ltcMine() { var m = (st().metrics || []).filter(function (x) { return x && x.ltCheck; }); return m.length ? m[m.length - 1] : null; }
function ltcUsing() { try { var a = E.hrAnchors(Store.garmin, GX(), st().metrics); return a && a.lthr; } catch (e) { return null; } }
function ltcItem(x) {
  return '<li><b>' + fmtD(x.date, { month: 'short', day: 'numeric' }) + '</b> · ' + (x.src === 'race' ? 'time trial / race, ' + x.mins + ' min at ' + x.hr + ' bpm' : x.mins + ' min of tempo at ' + pace(x.pace) + '/mi, ' + x.hr + ' bpm') + ' → <b>' + x.est + '</b></li>';
}
function ltcCard(full) {
  var c = ltcNow(); if (!c) return '';
  var mine = ltcMine(), using = ltcUsing();
  var h = '<section class="card stack ltc"><div class="eyebrow">Threshold heart rate check</div>';
  if (c.verdict === 'none' || c.verdict === 'thin') {
    if (!full) return '';
    return h + '<p class="small">Not enough hard efforts yet to check Garmin\'s <b>' + (c.garmin || '–') + ' bpm</b>. It needs a time trial or race, or two sustained tempo efforts near your threshold pace (' + pace(c.tPace) + '/mi). Your next 5K time trial will be the first check.</p>' + (c.items.length ? '<ul class="plain small wkl">' + c.items.map(ltcItem).join('') + '</ul>' : '') + '</section>';
  }
  var head = c.verdict === 'agrees' ? 'Garmin\'s threshold looks right' : c.verdict === 'differs' ? 'Your threshold heart rate looks ' + (c.diff > 0 ? 'higher' : 'lower') + ' than Garmin\'s' : 'Mixed signals';
  h += '<h3>' + head + '</h3><div class="ltcnums"><span>Garmin<b>' + c.garmin + '</b></span><span>Your efforts<b>' + c.est + '</b></span>' + (using && using !== c.garmin ? '<span>Using<b>' + using + '</b></span>' : '') + '</div>';
  h += '<p class="small">' + (c.verdict === 'agrees' ? 'Your hard efforts put threshold within a few beats of Garmin\'s reading, so your zones are right.' : c.verdict === 'differs' ? (c.items.length > 1 ? 'Your hard efforts consistently point to' : (c.items[0].src === 'race' ? 'Your time trial points to' : 'Your hard effort points to')) + ' about <b>' + c.est + ' bpm</b>, ' + Math.abs(c.diff) + ' beats ' + (c.diff > 0 ? 'above' : 'below') + ' Garmin\'s. ' + (c.diff > 0 ? 'If Garmin is low, your zones are too, and steady running gets counted as hard.' : 'If Garmin is high, your zones are too, and hard running gets counted as easy.') : 'Your efforts disagree with each other, so the app is sticking with Garmin\'s reading for now.') + '</p>';
  if (full || c.verdict === 'differs') h += '<ul class="plain small wkl">' + c.items.map(ltcItem).join('') + '</ul>';
  if (c.verdict === 'differs' && !(mine && mine.ltHr === c.est)) h += '<div class="btns"><button class="btn sm primary" data-act="ltc-use" data-arg="' + jattr({ v: c.est }) + '">Use ' + c.est + ' for my zones</button><button class="btn sm ghost" data-act="ltc-keep" data-arg="' + jattr({ k: c.est + ':' + c.garmin }) + '">Keep Garmin\'s ' + c.garmin + '</button></div><p class="tiny muted">Using it moves your heart-rate zones and easy-run cap. Garmin\'s next new detection takes over again, and the check runs again.</p>';
  if (mine && using === mine.ltHr) h += '<p class="tiny muted">Using ' + mine.ltHr + ' bpm from your efforts since ' + fmtD(mine.date, { month: 'short', day: 'numeric' }) + '. <a href="#" data-act="ltc-undo">Go back to Garmin\'s</a></p>';
  if (full) h += '<p class="tiny muted">How it works: time trials and races count double. Heart rate after the first 5 minutes is scaled by length (a 20-minute 5K runs about 3% above threshold). Tempo stretches of 6+ minutes within 5% of threshold pace count once. Easy runs are left out because wrist heart rate swings too much on them.</p>';
  return h + '</section>';
}
ACTIONS['ltc-use'] = function (a) {
  Store.edit('metrics', null, function (S) { S.metrics = (S.metrics || []).filter(function (m) { return !(m && m.ltCheck && m.date === App.today); }).concat([{ id: 'ltc' + Date.now().toString(36), date: App.today, ltHr: a.v, ltCheck: true }]); });
  recompute(); render(); toast('Zones now use ' + a.v + ' bpm. Update Garmin to match');
};
ACTIONS['ltc-keep'] = function (a) { Store.edit('seen', 'ltc:' + a.k, function (S) { S.seen = S.seen || {}; S.seen['ltc:' + a.k] = 1; }); toast('Keeping Garmin\'s threshold'); };
ACTIONS['ltc-undo'] = function (a, b, e) { if (e) e.preventDefault(); Store.edit('metrics', null, function (S) { S.metrics = (S.metrics || []).filter(function (m) { return !(m && m.ltCheck); }); }); recompute(); render(); toast('Back to Garmin\'s threshold'); };
/* the Heart-rate zones page always shows the check */
var _hrz44 = VIEWS.hrzones;
VIEWS.hrzones = function () {
  var h = _hrz44(), c = ltcCard(true); if (!c) return h;
  var i = h.indexOf('<section class="card"><h3>Where these come from');
  return i > 0 ? h.slice(0, i) + c + h.slice(i) : h + c;
};
/* Today: only when the efforts clearly disagree and you haven't decided on this pair of numbers */
var _today44 = VIEWS.today;
VIEWS.today = function () {
  var h = _today44(); if (!App.plan) return h;
  var c = ltcNow(); if (!c || c.verdict !== 'differs') return h;
  var mine = ltcMine(); if (mine && mine.ltHr === c.est) return h;
  if ((st().seen || {})['ltc:' + c.est + ':' + c.garmin]) return h;
  var card = ltcCard(false), j = h.indexOf('class="greet"'), i = j >= 0 ? h.indexOf('</h1></div>', j) : -1;
  return i > 0 ? h.slice(0, i + 11) + card + h.slice(i + 11) : card + h;
};
App.p44 = { ltcNow: ltcNow };
