/* ---------- faster Garmin: opening the app starts a sync by itself, and the app watches closely for the result ---------- */
var AS = { gapOpen: 5 * 60000, gapStay: 15 * 60000, cap: 25, on: 0 };   /* the cap keeps GitHub's free minutes safe */
function asLog() { var d = null; try { d = JSON.parse(LS.get('rp-autosync') || 'null'); } catch (e) { d = null; } return d && d.day === E.today() ? d : { day: E.today(), n: 0, at: d ? d.at : 0 }; }
function garminAge() { var u = Store.garmin && Store.garmin.updated; return u ? Date.now() - new Date(u).getTime() : Infinity; }
function actIds() { var o = {}; ((Store.garmin && Store.garmin.activities) || []).forEach(function (a) { o[a.id] = 1; }); return o; }
function autoSync(gap) {
  if (Store.mode !== 'github' || document.hidden || navigator.onLine === false || AS.on) return;
  var l = asLog(); if (garminAge() < gap || Date.now() - (l.at || 0) < gap || l.n >= AS.cap) return;
  l.n++; l.at = Date.now(); LS.set('rp-autosync', JSON.stringify(l));
  renderSyncChip('busy');
  Store.syncNow().then(function () { pollGarmin(0); }, function () { renderSyncChip(); });
}
/* first look after 12 seconds, then every 5: a sync usually lands in about 20-30 */
pollGarmin = function (n) {
  if (!n) { if (AS.on) return; AS.on = 1; AS.end = 0; AS.t0 = Date.now() - 5000; AS.had = actIds(); }
  if (n > 20) { AS.on = 0; renderSyncChip(); return; }
  setTimeout(function () {
    Store.refreshGarmin().then(function (changed) {
      if (!changed) {
        /* nothing new at Garmin leaves the file untouched, so ask the job itself whether it has finished */
        if (n < 3) { renderSyncChip('busy'); return pollGarmin(n + 1); }
        return Store.lastRun().then(function (r) {
          if (r && r.status === 'completed' && new Date(r.at).getTime() >= AS.t0) { if (AS.end) { AS.on = 0; renderSyncChip(); loadExtra(); return; } AS.end = 1; }
          renderSyncChip('busy'); pollGarmin(n + 1);
        });
      }
      AS.on = 0; renderSyncChip();
      var fresh = Store.garmin.activities.filter(function (a) { return !AS.had[a.id] && !/walking/.test(a.type || ''); });
      if (fresh.length) toast(fresh.length === 1 ? 'Your ' + HYD_NAME(fresh[0]).toLowerCase() + ' just came in' : fresh.length + ' new workouts just came in');
      /* laps, zones and charts are saved a few seconds after the workout itself */
      [8000, 20000, 40000].forEach(function (ms) { setTimeout(function () { if (!document.hidden) loadExtra(); }, ms); });
    });
  }, n ? 5000 : 12000);
};
document.addEventListener('visibilitychange', function () { if (!document.hidden) setTimeout(function () { autoSync(AS.gapOpen); }, 2500); });
setTimeout(function () { autoSync(AS.gapOpen); }, 5000);
/* left open with today's workout still to come in: look again every 15 minutes */
setInterval(function () {
  var d = App.plan && dayOf(App.today); if (!d || document.hidden) return;
  if (d.parts.some(function (p) { return p.type !== 'rest' && !partDone(App.today, p); })) autoSync(AS.gapStay);
}, 60000);
