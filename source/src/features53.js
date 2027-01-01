/* ================= While you're sick =================
   No training nudges on sick days, and no all-out tests until you've been back for a while. */
function sickOn(d) {
  if ((st().life || []).some(function (e) { return e.kind === 'sick' && e.from <= d && e.to >= d; })) return true;
  var c = (st().checkins || []).filter(function (x) { return x.date <= d; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; })[0];
  return !!c && !!c.ill && E.diffD(c.date, d) <= 1;
}
function sickLately(n) { for (var i = 0; i <= n; i++) if (sickOn(E.addD(App.today, -i))) return true; return false; }
var _cf53 = coachFindings;
coachFindings = function () {
  var out = _cf53.apply(this, arguments) || []; if (!out.filter) return out;
  if (sickOn(App.today)) return out.filter(function (x) { return /^(pain|niggle|sick|ill|hr-|chest)/.test(String(x.id || '')); });
  return sickLately(14) ? out.filter(function (x) { return x.id !== 'ltretest'; }) : out;
};
var _ct53 = calfToday; calfToday = function () { return sickOn(App.today) && !calfRe() ? '' : _ct53(); };
var _today53 = VIEWS.today;
VIEWS.today = function () {
  var h = _today53(); if (!st().profile || !App.plan || !sickOn(App.today)) return h;
  var t = document.createElement('template'); t.innerHTML = h;
  [].slice.call(t.content.querySelectorAll('.shinrem')).forEach(function (e) { if (e.querySelector('a[href="#/shins"]') || e.getAttribute('href') === '#/shins') e.remove(); });
  return t.innerHTML;
};
/* a weekday name alone means this week; further out it needs the date */
var _dlab53 = dlab; dlab = function (d) { return E.diffD(App.today, d) > 6 ? fmtD(d, { weekday: 'long', month: 'long', day: 'numeric' }) : _dlab53(d); };
