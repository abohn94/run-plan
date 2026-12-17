/* ---------- which planned run a logged run was: two runs on one day each keep their own plan ---------- */
function runPartFor(date, slot) {
  var d = dayOf(date), rs = d ? d.parts.filter(E.isRun) : [], r = logOf(date)[slot || 'run'];
  if (!rs.length) return null;
  if (r && r.pt) { var byT = rs.filter(function (p) { return p.title === r.pt; })[0]; if (byT) return byT; }
  if (rs.length > 1 && r && r.ptype) { var other = logOf(date)[slot === 'xrun' ? 'run' : 'xrun'], byK = rs.filter(function (p) { return p.type === r.ptype && !(other && other.pt === p.title); }); if (byK.length === 1) return byK[0]; }
  return rs[slot === 'xrun' && rs.length > 1 ? 1 : 0];
}

/* ---------- footing: November to April, outdoor runs ask about snow and ice ---------- */
var FOOT_ORDER = ['clear', 'wet', 'packed', 'snow', 'ice', 'mixed'];
function footOutdoor(date, slot) {
  var r = logOf(date)[slot]; if (!r || r.skip || !(+r.mi > 0)) return false;
  var a = r.gid ? actById(r.gid) : null, p = runPartFor(date, slot);
  return a ? !/treadmill|indoor/i.test((a.type || '') + ' ' + (a.name || '')) : !(p && p.treadmill);
}
function footCardHTML(date, slot, compact) {
  var k = E.footingOf(st(), date, slot), r = logOf(date)[slot] || {}, two = logOf(date).run && logOf(date).xrun;
  var what = two ? ' (' + mi(+r.mi || 0) + ' mi' + (r.pt ? ', ' + esc(r.pt.toLowerCase()) : '') + ')' : '';
  return '<section class="card footc"><div class="eyebrow">Footing</div><h3 style="margin-top:2px">' + (k ? esc(E.FOOTING[k].l) + what : 'Snow or ice on this run' + what + '?') + '</h3>' +
    (compact && k ? '' : '<p class="small muted" style="margin:4px 0 0">' + (k && E.FOOTING[k].f >= 1.05 ? 'Pace targets for this run are judged about ' + Math.round((E.FOOTING[k].f - 1) * 100) + '% slower, form numbers aren\'t held against you, and it won\'t be used to change your paces.' : 'Snow and ice cost speed at the same effort and change your stride. Tell the app so it judges the run fairly.') + '</p>') +
    '<div class="chips" style="margin-top:10px">' + FOOT_ORDER.map(function (x) { return '<button class="chip" data-act="foot-set" data-arg="' + jattr({ d: date, s: slot, k: x }) + '" aria-pressed="' + (k === x) + '">' + esc(E.FOOTING[x].l) + '</button>'; }).join('') + '</div></section>';
}
ACTIONS['foot-set'] = function (a) {
  var key = a.d + '|' + a.s;
  Store.edit('footing', key, function (S) { S.footing = S.footing || {}; if (S.footing[key] && S.footing[key].k === a.k) delete S.footing[key]; else S.footing[key] = { k: a.k, at: new Date().toISOString() }; });
  toast(a.k === 'clear' || a.k === 'wet' ? 'Saved' : 'Saved. The run is judged for ' + E.FOOTING[a.k].l.toLowerCase());
};
var _activity48 = VIEWS.activity;
VIEWS.activity = function () {
  var h = _activity48();
  try {
    var a = actByKey(App.args[0]); if (!a || a.kind !== 'run' || !E.winterMonth(a.date) || a.date > App.today) return h;
    var slot = a.slot || 'run'; if (!footOutdoor(a.date, slot)) return h;
    var tpl = document.createElement('template'); tpl.innerHTML = h;
    var first = tpl.content.firstElementChild, box = document.createElement('div'); box.innerHTML = footCardHTML(a.date, slot, true);
    if (first && first.nextSibling) tpl.content.insertBefore(box.firstChild, first.nextSibling); else tpl.content.appendChild(box.firstChild);
    var out = document.createElement('div'); out.appendChild(tpl.content); return out.innerHTML;
  } catch (e) { return h; }
};
var _today48 = VIEWS.today;
VIEWS.today = function () {
  var h = _today48();
  try {
    var t = App.today; if (!E.winterMonth(t)) return h;
    var ask = ['run', 'xrun'].filter(function (s) { return footOutdoor(t, s) && !E.footingOf(st(), t, s); });
    if (!ask.length) return h;
    var cards = ask.map(function (s) { return footCardHTML(t, s, false); }).join('');
    /* right after the day's workout cards */
    var i = h.indexOf('<section class="card lv-'); return i > 0 ? h.slice(0, i) + cards + h.slice(i) : cards + h;
  } catch (e) { return h; }
};
