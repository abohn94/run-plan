/* ================= Judge each week by the target it actually had =================
   The plan trims weeks as it goes (matching what you have been running, shin-load ceilings, busy days, your own
   edits). Once a week is over, rebuilding the plan shows its original total again, so reviews compared your miles
   against a number you were never asked to run. The app now records the current week's target as the week goes
   and every review, check-in and "behind" message uses that. */
function recordWeekTarget() {
  var w = App.week; if (!w || !w.tot || !App.plan || App.today < w.start || App.today > w.end) return;
  var mi = Math.round(w.tot.mi * 10) / 10, cur = (st().wkTarget || {})[w.start];
  if (cur && cur.mi === mi) return;
  Store.edit('wkTarget', w.start, function (S) { S.wkTarget = S.wkTarget || {}; S.wkTarget[w.start] = { mi: mi, at: App.today }; var ks = Object.keys(S.wkTarget).sort(); while (ks.length > 30) delete S.wkTarget[ks.shift()]; });
}
var _recompute45 = recompute;
recompute = function () { var r = _recompute45.apply(this, arguments); setTimeout(function () { try { recordWeekTarget(); } catch (e) { console.warn(e); } }, 0); return r; };
/* the weekly check-in */
var _weekFacts45 = weekFacts;
weekFacts = function (ws) { var f = _weekFacts45(ws); if (f && f.w) f.planned = E.weekTarget(st(), f.w); return f; };
/* a past week in the plan view: planned = what it was set at */
var _plan45 = VIEWS.plan;
VIEWS.plan = function () {
  var h = _plan45.apply(this, arguments), p = App.plan; if (!p) return h;
  var cur = App.week ? App.week.n : 1, sel = E.clamp(+App.args[0] || cur, 1, p.weeks.length), w = p.weeks[sel - 1];
  if (!w || w.end >= App.today) return h;
  var t = E.weekTarget(st(), w); if (!t || Math.abs(t - w.tot.mi) < 0.05) return h;
  return h.replace('<div class="metric"><span>Planned</span><b>' + mi(w.tot.mi) + ' mi</b></div>', '<div class="metric"><span>Planned</span><b>' + mi(t) + ' mi</b></div>');
};
App.p45 = { record: recordWeekTarget };
