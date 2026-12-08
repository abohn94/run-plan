/* ================= Judge each week by the target it actually had =================
   The plan trims weeks as it goes (matching what you have been running, shin-load ceilings, busy days, your own
   edits). Once a week is over, rebuilding the plan shows its original total again, so reviews compared your miles
   against a number you were never asked to run. The app now records the current week's target as the week goes
   and every review, check-in and "behind" message uses that. */
function withMi(p, v) { var q = Object.assign({}, p, { mi: v, changed: true, from: p.from || p.title, note: 'Set at ' + mi(v) + ' mi that week.' }); if ((p.type === 'easy' || p.type === 'recovery' || p.type === 'long') && p.steps && p.steps.length === 1 && p.steps[0].k === 'run') q.steps = [Object.assign({}, p.steps[0], { mi: v })]; return q; }
function runSnap(w) { var o = {}; w.days.forEach(function (d) { d.parts.forEach(function (p) { if (E.isRun(p) && p.type !== 'race') o[partKeyOf(d, p)] = Math.round((p.mi || 0) * 10) / 10; }); }); return o; }
function recordWeekTarget() {
  var w = App.week; if (!w || !w.tot || !App.plan || App.today < w.start || App.today > w.end) return;
  var mi = Math.round((w.tot0 != null ? w.tot0 : w.tot.mi) * 10) / 10, parts = runSnap(w), cur = (st().wkTarget || {})[w.start];
  if (cur && cur.mi === mi && JSON.stringify(cur.parts || {}) === JSON.stringify(parts)) return;
  Store.edit('wkTarget', w.start, function (S) { S.wkTarget = S.wkTarget || {}; S.wkTarget[w.start] = { mi: mi, parts: parts, at: App.today }; var ks = Object.keys(S.wkTarget).sort(); while (ks.length > 30) delete S.wkTarget[ks.shift()]; });
}
/* past weeks show what they were set at everywhere (week view, progress bars, season bars, charts, tables): each run
   takes the distance it had that week, or, for weeks recorded before run-by-run snapshots, the easy and long runs are
   scaled to the recorded total */
function applyWeekTargets() {
  var P = App.plan, T = st().wkTarget || {}; if (!P) return;
  P.weeks.forEach(function (w) {
    var tg = T[w.start]; if (!tg || !(+tg.mi > 0) || w.end >= App.today || w.tot0 != null) return;
    w.tot0 = w.tot.mi;
    if (Math.abs(tg.mi - w.tot.mi) < 0.05 && !tg.parts) return;
    if (tg.parts) w.days.forEach(function (d) { d.parts = d.parts.map(function (p) { var k = partKeyOf(d, p), v = tg.parts[k]; if (!E.isRun(p) || v == null || Math.abs(v - (p.mi || 0)) < 0.05) return p; return withMi(p, v); }); });
    else {
      var flex = 0, fixed = 0; w.days.forEach(function (d) { d.parts.forEach(function (p) { if (!E.isRun(p)) return; if (p.type === 'easy' || p.type === 'recovery' || p.type === 'long') flex += p.mi || 0; else fixed += p.mi || 0; }); });
      var f = flex > 0 ? Math.max(0.3, (tg.mi - fixed) / flex) : 1;
      if (Math.abs(f - 1) > 0.01) w.days.forEach(function (d) { d.parts = d.parts.map(function (p) { if (!E.isRun(p) || !(p.type === 'easy' || p.type === 'recovery' || p.type === 'long')) return p; var v = Math.round((p.mi || 0) * f * 2) / 2; return withMi(p, v); }); });
    }
    var t = 0, runs = 0; w.days.forEach(function (d) { d.parts.forEach(function (p) { if (E.isRun(p)) { t += p.mi || 0; runs++; } }); });
    w.tot = Object.assign({}, w.tot, { mi: tg.parts ? Math.round(t * 10) / 10 : +tg.mi, runs: runs });
  });
}
var _recompute45 = recompute;
recompute = function () {
  var r = _recompute45.apply(this, arguments);
  try { applyWeekTargets(); } catch (e) { console.warn(e); }
  setTimeout(function () { try { recordWeekTarget(); } catch (e) { console.warn(e); } }, 0);
  return r;
};
/* the weekly check-in */
var _weekFacts45 = weekFacts;
weekFacts = function (ws) { var f = _weekFacts45(ws); if (f && f.w) f.planned = f.w.tot0 != null ? f.w.tot.mi : E.weekTarget(st(), f.w); return f; };
App.p45 = { record: recordWeekTarget };
