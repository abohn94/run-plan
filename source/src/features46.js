/* ---------- home-screen widget links: #/go/checkin | run | lift | prehab ---------- */
TITLES.go = 'Today';
VIEWS.go = function () {
  var what = App.args[0] || 'today', d = App.today, day = dayOf(d), parts = day ? day.parts : [], to = '#/today';
  var lift = parts.filter(function (p) { return p.type === 'strength'; })[0], draft = wkLoad(d);
  if (what === 'checkin') to = '#/today/checkin';
  else if (what === 'run') to = parts.some(E.isRun) ? '#/day/' + d : '#/today';
  else if (what === 'lift') to = draft ? '#/workout/' + d + (draft.key ? '/' + draft.key : '') : lift ? '#/workout/' + d + '/' + lift.key : '#/strength';
  else if (what === 'prehab') to = '#/shins';
  setTimeout(function () { location.replace(location.href.split('#')[0] + to); }, 0);
  return '<div class="card small muted">Opening…</div>';
};
