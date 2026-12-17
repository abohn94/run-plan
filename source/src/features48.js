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
    (compact && k ? '' : '<p class="small muted" style="margin:4px 0 0">' + (k && E.FOOTING[k].f >= 1.05 ? 'Pace targets for this run allow up to ' + Math.round((E.FOOTING[k].f - 1) * 100) + '% slower, form numbers aren\'t held against you, and it won\'t be used to change your paces.' : 'Snow and ice cost speed at the same effort and change your stride. Tell the app so it judges the run fairly.') + '</p>') +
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

/* ---------- two runs in a day: each one ticks off only the planned run it was ---------- */
function samePart(a, b) { return a && b && a.type === b.type && a.title === b.title && (a.mi || 0) === (b.mi || 0); }
var _partDone48 = partDone;
partDone = function (date, p) {
  if (!E.isRun(p)) return _partDone48(date, p);
  var l = logOf(date); if (l.done) return true;
  var d = dayOf(date), rs = d ? d.parts.filter(E.isRun) : [];
  if (rs.length < 2) return _partDone48(date, p);
  return ['run', 'xrun'].some(function (s) { return l[s] && samePart(runPartFor(date, s), p); });
};
/* watch runs logged before this fix on a two-run day: match them to the planned run closest in distance */
function fixRunMatch() {
  var logs = st().logs || {}, fixes = [];
  Object.keys(logs).forEach(function (date) {
    var d = dayOf(date), rs = d ? d.parts.filter(E.isRun) : []; if (rs.length < 2) return;
    var taken = [];
    ['run', 'xrun'].forEach(function (s) { var r = logs[date][s]; if (r && r.pt) taken.push(r.pt); });
    ['run', 'xrun'].forEach(function (s) {
      var r = logs[date][s]; if (!r || r.pt || r.skip || r.src !== 'garmin' || !(+r.mi > 0)) return;
      var free = rs.filter(function (q) { return taken.indexOf(q.title) < 0; }); if (!free.length) return;
      var p = free.slice().sort(function (x, y) { return Math.abs((x.mi || 0) - r.mi) - Math.abs((y.mi || 0) - r.mi); })[0];
      taken.push(p.title); fixes.push({ date: date, s: s, pt: p.title, type: p.type });
    });
  });
  if (!fixes.length) return false;
  Store.editMany(fixes.map(function (f) { return ['logs', f.date]; }), function (S) { fixes.forEach(function (f) { var r = S.logs[f.date][f.s]; r.pt = f.pt; if (r.ptype !== 'race') r.ptype = f.type; }); });
  return true;
}
var _applyG48 = applyGarmin;
applyGarmin = function () { var r = _applyG48(); var m = false; try { m = fixRunMatch(); } catch (e) { m = false; } return r || m; };
/* the session page: each planned run shows its own log and logs into its own slot */
function runSlotFor(date, x) {
  var l = logOf(date), hit = ['run', 'xrun'].filter(function (s) { return l[s] && samePart(runPartFor(date, s), x); })[0];
  if (hit) return hit;
  return !l.run ? 'run' : !l.xrun ? 'xrun' : 'run';
}
var _partDetail48 = partDetail;
partDetail = function (x, date, w, zz, l, idx) {
  var d = dayOf(date), rs = d ? d.parts.filter(E.isRun) : [];
  if (!E.isRun(x) || rs.length < 2) return _partDetail48(x, date, w, zz, l, idx);
  var s = runSlotFor(date, x), own = l[s] && samePart(runPartFor(date, s), x) ? l[s] : null;
  var l2 = Object.assign({}, l, { run: own, xrun: null });
  var h = _partDetail48(x, date, w, zz, l2, idx);
  return s === 'run' ? h : h.split(jattr({ sheet: 'run', date: date, slot: 'run' }).slice(1, -1)).join(jattr({ sheet: 'run', date: date, slot: s }).slice(1, -1));
};
