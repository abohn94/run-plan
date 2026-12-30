/* ================= Calf care =================
   Prep before runs, loosening after them, strength on set days, and rehab steps when a calf is sore.
   Everything is stored on the day's log: calf 'tight|L', calfP (prep), calfL (loosened), calfS (strength). */
TITLES.calves = 'Calf care'; TABOF.calves = 'more';
var CALF_K = [['loose', 'Loose'], ['tight', 'Tight'], ['sore', 'Sore'], ['hurt', 'Hurts']], CALF_SIDE = { L: 'left', R: 'right', B: 'both' };
function calfOf(d) { var v = logOf(d).calf; if (!v) return null; v = String(v).split('|'); return { k: v[0], side: v[1] || '' }; }
function calfRecent(n) { var out = []; for (var i = 0; i < n; i++) { var d = E.addD(App.today, -i), c = calfOf(d); if (c) out.push({ d: d, k: c.k, side: c.side }); } return out; }
function calfWorst(n) { var r = ['loose', 'tight', 'sore', 'hurt'], w = 0; calfRecent(n).forEach(function (x) { w = Math.max(w, r.indexOf(x.k)); }); return r[w]; }
/* the latest answer wins: a calf that has settled shouldn't keep an old warning */
function calfNow() { var L = calfRecent(3); return L.length ? L[0] : null; }
function calfRunOn(d) { return activities().some(function (a) { return a.kind === 'run' && a.date === d; }); }
function calfHardP(p) { return p.type === 'speed' || p.type === 'long' || p.type === 'race'; }
function calfHardDay(d) { var day = dayOf(d); return !!day && day.parts.some(calfHardP); }
/* why a day loads the calves more than usual */
function calfWhy(d) {
  var out = [], day = dayOf(d), P = day ? day.parts : [], L = logOf(d), n = 0, x = d;
  if (P.some(function (p) { return p.type === 'long'; })) out.push('long run');
  if (P.some(function (p) { return p.type === 'speed' || p.type === 'race'; })) out.push('faster running');
  while (n < 6 && calfRunOn(E.addD(x, -1))) { n++; x = E.addD(x, -1); }
  if (n) out.push((n + 1) + ' run days in a row');
  if (Object.keys(st().footing || {}).some(function (k) { return k.indexOf(d) === 0 && st().footing[k] && ['packed', 'snow', 'ice', 'mixed'].indexOf(st().footing[k].k) >= 0; })) out.push('snow or ice');
  return out;
}

/* ---------- strength: one level, shared with the shin routine and lifts ---------- */
var CALF_LV = [
  { n: 'Both legs', ex: [['Straight-knee calf raise', '3 × 15', 'Both legs, off the floor. 2 s up, 3 s down.'], ['Soleus raise (bent knee)', '3 × 15', 'Both legs, knees bent. 3 s down.']] },
  { n: 'One leg', ex: [['Straight-knee calf raise', '3 × 12 each leg', 'One leg, off a step, all the way up and all the way down. 3 s down.'], ['Soleus raise (bent knee)', '3 × 15 each leg', 'One leg, knee bent. 3 s down.'], ['Eccentric heel drop (single leg)', '2 × 10 each leg', 'Up on two legs, down on one over 3 s.']] },
  { n: 'One leg with weight', ex: [['Straight-knee calf raise', '4 × 8 each leg', 'One leg, off a step, holding a dumbbell or wearing a loaded backpack. The last 2 reps should be hard but clean. 3 s down.'], ['Soleus raise (bent knee)', '4 × 8 each leg', 'Heavy dumbbell on the thigh. 3 s down.'], ['Pogo hops', '3 × 20', 'Small, quick bounces with stiff ankles. Stop if the calf feels tight.']] }
];
function calfLiftDone(d) { var l = logOf(d).lift, m = l && l.key && E.LIFT[l.key]; return !!m && m.blocks.some(function (b) { return b.ex.some(function (x) { return /calf raise|heel drop|soleus/i.test(x.n); }); }); }
function calfStrOn(d) { var L = logOf(d); return !!(L.calfS || L.shins) || calfLiftDone(d); }
function calfStrCount(n) { var c = 0; for (var i = 0; i < n; i++) if (calfStrOn(E.addD(App.today, -i))) c++; return c; }
function calfLevel() {
  var pick = (st().prefs || {}).calfLvl, c = rcLast(), lo = c && c.heelL != null && c.heelR != null ? Math.min(c.heelL, c.heelR) : null, lv, why;
  if (lo == null) { lv = 1; why = 'No single-leg calf raise test yet, so start with both legs.'; }
  else if (lo < 15) { lv = 1; why = 'Your weaker leg did ' + lo + ' single-leg raises. Build a base on both legs first.'; }
  else if (lo < 25) { lv = 2; why = 'Your weaker leg did ' + lo + ' single-leg raises. The target is 25.'; }
  else {
    var done = calfStrCount(28);
    if (done >= 4) { lv = 3; why = 'Your weaker leg did ' + lo + ' single-leg raises and you\'ve done ' + done + ' sessions in 4 weeks, so add weight.'; }
    else { lv = 2; why = 'Your weaker leg did ' + lo + ' single-leg raises, which is strong. Do ' + plural(4 - done, 'more session') + ' here before adding weight.'; }
  }
  var back = (st().checkins || []).some(function (x) { return x.pain && E.diffD(x.date, App.today) <= 6 && x.where === 'other' && /\bback\b/i.test(x.note || ''); });
  if (back && lv > 2) { lv = 2; why = 'You could add weight, but your back was sore this week. Stay at bodyweight until it\'s settled.'; }
  var now = calfNow(); if (now && now.k === 'sore' && lv > 1) { lv--; why = 'Your calves are sore, so go one level easier until they settle.'; }
  return { auto: lv, lv: pick || lv, picked: !!pick, why: why };
}
/* the next good day: 2 days since the last one, never the day before a hard run, not on a hard day */
function calfStrNext() {
  var last = null, i, d; for (i = 0; i < 14; i++) { d = E.addD(App.today, -i); if (calfStrOn(d)) { last = d; break; } }
  for (i = 0; i < 9; i++) { d = E.addD(App.today, i); if (last && E.diffD(last, d) < 2) continue; if (calfHardDay(d) || calfHardDay(E.addD(d, 1))) continue; return { d: d, last: last }; }
  return { d: null, last: last };
}

/* ---------- the guided routines ---------- */
function calfSteps(kind) {
  var now = calfNow(), touchy = now && now.k !== 'loose';
  if (kind === 'prep') return [['Walk', '90 seconds', 'Easy at first, then brisk.', 90], ['Knee-to-wall ankle rock', '10 each side', 'Heel stays down, knee over the second toe.'], ['Slow calf raises, straight knees', '12', 'Both feet. Pause at the top, 3 seconds down.'], ['Slow calf raises, bent knees', '12', 'Same, with knees bent. This wakes up the soleus, the deep calf muscle.']]
    .concat(touchy ? [] : [['Pogo hops', '2 × 15', 'Small, light bounces off the balls of your feet.']]).concat([['Start slow', 'First 10 minutes', 'Run easier than you want to. ' + (touchy ? 'Tightness should fade by now. If it builds instead, stop and walk home.' : 'Save any faster running until after this.')]]);
  return [['Walk', '5 minutes', 'Right after the run, until your breathing settles.', 300], ['Calf stretch, straight knee: left', '45 seconds', 'Left leg back, heel down, lean into the wall. A mild pull, never pain.', 45], ['Calf stretch, straight knee: right', '45 seconds', 'Same on the right.', 45], ['Calf stretch, bent knee: left', '45 seconds', 'Same position, but bend the back knee and keep the heel down.', 45], ['Calf stretch, bent knee: right', '45 seconds', 'Same on the right.', 45], ['Roll or massage: left', '60 seconds', 'Foam roller or hands, slowly from ankle to below the knee. Muscle only, not the shin bone or behind the knee.', 60], ['Roll or massage: right', '60 seconds', 'Same on the right.', 60]];
}
var CALF_RT = { prep: { t: 'Calf prep', min: 5, f: 'calfP', done: 'Calf prep done' }, loosen: { t: 'Loosen your calves', min: 10, f: 'calfL', done: 'Calves loosened' }, str: { t: 'Calf strength', min: 10, f: 'calfS', done: 'Calf strength done' } };
var calfTm = null;
function calfStop() { if (calfTm) { clearInterval(calfTm); calfTm = null; } }
SHEETS.calfgo = function (a) {
  calfStop();
  var S = calfSteps(a.k), i = a.i || 0, s = S[i], R = CALF_RT[a.k];
  return '<div class="spread"><h3>' + R.t + '</h3><span class="small muted">' + (i + 1) + ' of ' + S.length + '</span></div><div class="calfbar"><i style="width:' + Math.round((i + 1) / S.length * 100) + '%"></i></div>' +
    '<div class="calfstep"><h2>' + esc(s[0]) + '</h2><p class="calfdose">' + esc(s[1]) + '</p><p class="small">' + esc(s[2]) + '</p>' + (s[3] ? '<div class="calfclock" id="calfclock" role="timer">' + E.clock(s[3]) + '</div><button class="btn" id="calftb" data-act="calf-timer" data-arg="' + jattr({ s: s[3] }) + '">Start timer</button>' : '') + '</div>' +
    '<div class="btns calfnav">' + (i ? '<button class="btn ghost" data-act="calf-step" data-arg="' + jattr({ k: a.k, i: i - 1 }) + '">Back</button>' : '') + (i < S.length - 1 ? '<button class="btn primary" data-act="calf-step" data-arg="' + jattr({ k: a.k, i: i + 1 }) + '">Next</button>' : '<button class="btn primary" data-act="calf-done" data-arg="' + jattr({ k: a.k }) + '">Finish</button>') + '</div>';
};
/* swap the step inside the open sheet, so Back on the phone still closes it in one press */
ACTIONS['calf-step'] = function (a) { var c = $('#sheetCard'); if (!c || $('#sheet').hidden) return openSheet('calfgo', a); c.innerHTML = '<div class="grabber"></div>' + SHEETS.calfgo(a); };
ACTIONS['calf-timer'] = function (a) {
  if (calfTm) { calfStop(); var b0 = $('#calftb'); if (b0) b0.textContent = 'Start timer'; var c0 = $('#calfclock'); if (c0) c0.textContent = E.clock(a.s); return; }
  var end = Date.now() + a.s * 1000, b = $('#calftb'); if (b) b.textContent = 'Reset';
  calfTm = setInterval(function () {
    var el = $('#calfclock'); if (!el) return calfStop();
    var left = Math.max(0, Math.ceil((end - Date.now()) / 1000)); el.textContent = left ? E.clock(left) : 'Done';
    if (!left) { calfStop(); var b2 = $('#calftb'); if (b2) b2.textContent = 'Start again'; try { if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch (e) { /* ignore */ } }
  }, 250);
};
function calfSet(f, v, msg) { var d = App.today; Store.edit('logs', d, function (S) { S.logs[d] = S.logs[d] || {}; if (v == null) delete S.logs[d][f]; else S.logs[d][f] = v; }); if (msg) toast(msg); }
ACTIONS['calf-done'] = function (a) { var R = CALF_RT[a.k]; calfStop(); if (!$('#sheet').hidden) closeSheet(); calfSet(R.f, true, R.done); };
ACTIONS['calf-undo'] = function (a) { calfSet(CALF_RT[a.k].f, null); };
ACTIONS['calf-hide'] = function () { calfSet('calfX', true); };
ACTIONS['calf-say'] = function (a) {
  var c = calfOf(App.today); calfSet('calf', a.k + '|' + (a.k === 'loose' ? '' : a.side != null ? a.side : c ? c.side : ''));
  if (a.side == null) toast(a.k === 'hurt' ? 'Saved. See what to do about it.' : a.k === 'sore' ? 'Saved. Strength work eases off until they settle.' : 'Saved');
};
ACTIONS['calf-lvl'] = function (a) { Store.edit('prefs', 'calfLvl', function (S) { S.prefs = S.prefs || {}; if (a.v) S.prefs.calfLvl = a.v; else delete S.prefs.calfLvl; }); };
ACTIONS['calf-show'] = function () { Store.edit('prefs', 'calfOff', function (S) { S.prefs = S.prefs || {}; if (S.prefs.calfOff) delete S.prefs.calfOff; else S.prefs.calfOff = true; }); };
/* pain goes through the normal check-in, so the coach's pain rules see it */
ACTIONS['calf-ci'] = function () {
  openSheet('checkin'); var p = $('#ci-pain'), w = $('#ci-wherew'); if (!p || !sheetCtx || !sheetCtx.ci) return;
  p.checked = true; if (w) w.hidden = false; sheetCtx.ci.pain = true; sheetCtx.ci.where = 'calf';
  $$('[data-ci="where"]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === 'calf')); }); if (w) w.scrollIntoView({ block: 'center' });
};
function calfAsk(q) {
  var c = calfOf(App.today);
  return '<p class="small calfq"><b>' + q + '</b></p><div class="chips">' + CALF_K.map(function (x) { return '<button type="button" class="chip" data-act="calf-say" data-arg="' + jattr({ k: x[0] }) + '" aria-pressed="' + !!(c && c.k === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>' +
    (c && c.k !== 'loose' ? '<div class="chips calfside">' + [['L', 'Left'], ['R', 'Right'], ['B', 'Both']].map(function (x) { return '<button type="button" class="chip" data-act="calf-say" data-arg="' + jattr({ k: c.k, side: x[0] }) + '" aria-pressed="' + (c.side === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>' : '') +
    (c && c.k === 'hurt' ? '<a class="btn sm" href="#/calves/rehab">What to do about it</a>' : '');
}
function calfGo(k, main) { return logOf(App.today)[CALF_RT[k].f] ? '<div class="spread"><span class="small"><b>' + CALF_RT[k].done + ' ✓</b></span><button class="btn sm ghost" data-act="calf-undo" data-arg="' + jattr({ k: k }) + '">Undo</button></div>' : '<div class="btns"><button class="btn sm' + (main ? ' primary' : '') + '" data-act="sheet" data-arg="' + jattr({ sheet: 'calfgo', k: k }) + '">Start, ' + CALF_RT[k].min + ' min</button><button class="btn sm ghost" data-act="calf-done" data-arg="' + jattr({ k: k }) + '">Done already</button></div>'; }

/* ---------- rehab ---------- */
var CALF_RE = [
  { n: 'Settle it', when: 'Usually the first 2–5 days', run: 'No running.', list: ['Walk as normal, as long as you aren\'t limping.', 'Calf raises on both feet, 3 × 10, twice a day, at 3/10 pain or less. Skip them if they hurt more than that.', 'Bike or swim easily if it\'s pain-free.', 'Don\'t stretch or massage a sudden, sharp calf injury hard. It can pull on the healing part.'], next: 'You can walk 30 minutes without pain or a limp, and stairs are fine.' },
  { n: 'Rebuild', when: 'About 1–2 weeks', run: 'No running yet. Bike, swim or walk uphill if it\'s pain-free.', list: ['Every other day: straight-knee raises, 3 × 12, moving from two legs to one.', 'Every other day: bent-knee raises, 3 × 15, moving from two legs to one.', 'Gentle calf stretches, straight and bent knee, 2 × 30 seconds, only if they feel good.'], next: 'You can do 20 slow single-leg raises on the sore side, close to the other side, at 2/10 pain or less.' },
  { n: 'Add spring', when: 'About 1 week', run: 'Still no running.', list: ['Every other day: single-leg raises with a dumbbell or backpack, 3 × 8, straight and bent knee.', 'On the same days: pogo hops on two feet, 3 × 20. Move to one foot, 3 × 10, when they\'re easy.', 'Keep cycling or swimming for fitness.'], next: 'You can hop 20 times on the sore leg with no pain then or the next morning.' },
  { n: 'Back to running', when: 'About 2 weeks', run: 'Every other day, flat and easy.', list: ['Run 1: 10 × (1 minute easy, 1 minute walk).', 'Run 2: 6 × (3 minutes easy, 1 minute walk).', 'Run 3: 20 minutes easy. Then 30.', 'Next, add back-to-back run days. Then hills. Speed comes last.', 'Keep the strength work twice a week. A calf that\'s been hurt once is more likely to go again.'], next: 'You\'ve run 30 minutes twice with no pain during, after or the next morning.' }
];
function calfRe() { return (st().prefs || {}).calfRe || null; }
function calfReSet(v, msg) { Store.edit('prefs', 'calfRe', function (S) { S.prefs = S.prefs || {}; if (v) S.prefs.calfRe = v; else delete S.prefs.calfRe; }); if (msg) toast(msg); }
ACTIONS['calf-re'] = function (a) {
  var R = calfRe();
  if (a.go === 'start') return calfReSet({ s: 1, from: App.today, at: App.today }, 'Rehab started');
  if (!R) return;
  if (a.go === 'end') return calfReSet(null, 'Rehab closed');
  var s = Math.max(1, Math.min(4, R.s + (a.go === 'next' ? 1 : -1))); calfReSet({ s: s, from: R.from, at: App.today }, 'Step ' + s + ': ' + CALF_RE[s - 1].n);
};
function calfRehab() {
  var R = calfRe(), s = R && CALF_RE[R.s - 1], h = '';
  if (R) h += '<section class="card glow"><div class="eyebrow">Step ' + R.s + ' of 4 · day ' + (E.diffD(R.at, App.today) + 1) + '</div><h3 style="margin-top:2px">' + s.n + '</h3><p class="small" style="margin-top:4px"><b>' + s.run + '</b> ' + s.when + '.</p><ul class="plain small wkl">' + s.list.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul><p class="small"><b>' + (R.s < 4 ? 'Move on when: ' : 'You\'re done when: ') + '</b>' + s.next + '</p><p class="tiny muted">If pain goes above 3/10, or it\'s worse the next morning, go back a step.</p>' +
    '<div class="btns" style="margin-top:10px">' + (R.s < 4 ? '<button class="btn sm primary" data-act="calf-re" data-arg="' + jattr({ go: 'next' }) + '">I can do that: next step</button>' : '<button class="btn sm primary" data-act="calf-re" data-arg="' + jattr({ go: 'end' }) + '">I\'m back</button>') + (R.s > 1 ? '<button class="btn sm" data-act="calf-re" data-arg="' + jattr({ go: 'back' }) + '">Back a step</button>' : '') + (R.s < 4 ? '<button class="btn sm ghost" data-act="calf-re" data-arg="' + jattr({ go: 'end' }) + '">Stop rehab</button>' : '') + '</div>' +
    '<p class="small" style="margin-top:10px">Your plan doesn\'t pause by itself. <button class="linkb" data-act="sheet" data-arg="' + jattr({ sheet: 'life', kind: 'injured', level: R.s < 4 ? 'out' : 'modified' }) + '">' + (R.s < 4 ? 'Take runs off my plan' : 'Lighten my plan') + '</button></p></section>';
  h += '<section class="card"><h3>Get seen the same day</h3><ul class="plain small wkl"><li><b>A pop or a kick to the back of the leg</b>, or you can\'t rise onto your toes. That can be a torn Achilles.</li><li><b>One calf swollen, warm, red or tender at rest</b>, above all after travel, illness or time in bed. That can be a blood clot.</li></ul><p class="small"><b>Call 911</b> if you also have chest pain or trouble breathing.</p></section>';
  h += '<section class="card"><h3>Which one is it?</h3><div class="stack tight" style="margin-top:8px"><div class="banner"><b style="color:var(--green)">Tight, and it eases as you warm up.</b> Keep running. Do the prep before, loosen after, and keep up the strength work.</div><div class="banner warn"><b>Sore during or after, 3/10 or less, gone by morning.</b> Run easy and flat, leave a day between runs, and skip hills and speed until it\'s been quiet for a few days.</div><div class="banner warn"><b>4–5/10, or worse the next morning.</b> Skip today\'s run and rest it a day or two. If the next easy run brings it back, start rehab.</div><div class="banner" style="border-color:var(--danger)"><b style="color:var(--danger)">Sudden or sharp, 6/10 or more, or you\'re limping.</b> Stop running and start rehab. See a sports medicine clinician if it isn\'t clearly better in a week.</div></div><div class="btns" style="margin-top:12px"><button class="btn sm" data-act="calf-ci">Log the pain for my coach</button>' + (R ? '' : '<button class="btn sm primary" data-act="calf-re" data-arg="' + jattr({ go: 'start' }) + '">Start rehab</button>') + '</div></section>';
  if (!R) h += '<section class="card"><h3 style="margin-bottom:8px">The four rehab steps</h3>' + CALF_RE.map(function (x, i) { return '<div class="list-item"><div class="n">' + (i + 1) + '. ' + x.n + '</div><div class="d"></div><div class="c">' + x.when + '. Move on when: ' + x.next.charAt(0).toLowerCase() + x.next.slice(1) + '</div></div>'; }).join('') + '</section>';
  return h + '<p class="tiny muted">The times are typical, not a promise. This is general guidance, not a diagnosis.</p>';
}

/* ---------- history ---------- */
function calfHist() {
  var D = [], i, d; for (i = 13; i >= 0; i--) { d = E.addD(App.today, -i); D.push({ d: d, c: calfOf(d) }); }
  if (!D.some(function (x) { return x.c; })) return '';
  var A = [0, 0], B = [0, 0]; for (i = 0; i < 56; i++) { d = E.addD(App.today, -i); var c = calfOf(d); if (!c) continue; var hard = calfRunOn(d) && calfWhy(d).length || calfRunOn(E.addD(d, -1)) && calfWhy(E.addD(d, -1)).length, T = hard ? A : B; T[1]++; if (c.k !== 'loose') T[0]++; }
  return '<section class="card"><h3>Last 14 days</h3><div class="calfdots" role="img" aria-label="' + D.filter(function (x) { return x.c; }).map(function (x) { return fmtD(x.d, { month: 'short', day: 'numeric' }) + ' ' + x.c.k; }).join(', ') + '">' + D.map(function (x) { return '<span class="' + (x.c ? x.c.k : '') + (calfRunOn(x.d) ? ' ran' : '') + '"><i></i><small>' + fmtD(x.d, { weekday: 'narrow' }) + '</small></span>'; }).join('') + '</div><p class="tiny muted calfkey"><span class="loose"><i></i>Loose</span><span class="tight"><i></i>Tight</span><span class="sore"><i></i>Sore</span><span class="hurt"><i></i>Hurts</span><span>Underlined: ran</span></p>' +
    (A[1] >= 3 && B[1] >= 3 ? '<p class="small" style="margin-top:8px">Tight or worse on <b>' + A[0] + ' of ' + A[1] + '</b> days around long, fast or back-to-back runs, and on <b>' + B[0] + ' of ' + B[1] + '</b> other days.</p>' : '') + '</section>';
}

/* ---------- the page ---------- */
function calfStrCard() {
  var L = calfLevel(), lv = CALF_LV[L.lv - 1], nx = calfStrNext(), today = nx.d === App.today, did = calfStrOn(App.today);
  return '<section class="card"><div class="eyebrow">Level ' + L.lv + ' · ' + lv.n + '</div><h3 style="margin-top:2px">' + (did ? 'Done for today ✓' : today ? 'Today is a good day for it' : nx.d ? 'Next: ' + fmtD(nx.d, { weekday: 'long' }) : 'Twice a week') + '</h3><p class="small muted" style="margin-top:4px">' + (L.picked ? 'You picked this level. I\'d suggest level ' + L.auto + '. ' : '') + L.why + '</p>' +
    lv.ex.map(function (x) { return '<div class="list-item"><div class="n">' + exBtn(x[0]) + '</div><div class="d">' + x[1] + '</div><div class="c">' + x[2] + '</div></div>'; }).join('') +
    (did ? (logOf(App.today).calfS ? '<button class="btn sm ghost" data-act="calf-undo" data-arg="' + jattr({ k: 'str' }) + '">Undo</button>' : '') : '<button class="btn sm primary" data-act="calf-done" data-arg="' + jattr({ k: 'str' }) + '">Mark done</button>') +
    '<p class="tiny muted" style="margin-top:10px">' + plural(calfStrCount(14), 'session') + ' in the last 14 days. The shin routine and any lift with calf raises count, so don\'t do them twice.</p></section>' +
    '<section class="card"><h3>Level</h3><div class="segs" style="margin-top:8px">' + [[0, 'Auto'], [1, '1'], [2, '2'], [3, '3']].map(function (o) { return '<button class="segbtn" data-act="calf-lvl" data-arg="' + jattr({ v: o[0] }) + '" aria-pressed="' + ((L.picked ? L.lv : 0) === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div><ul class="plain small wkl" style="margin-top:10px"><li>Twice a week, with 2 days between.</li><li>Not on the day of, or the day before, a long run, speed work or a race.</li><li>A little soreness the next day is normal. If your calves are still sore after 2 days, drop a level.</li></ul></section>';
}
VIEWS.calves = function () {
  var tab = App.args[0] || 'today', T = [['today', 'Daily'], ['strength', 'Strength'], ['rehab', 'Rehab'], ['why', 'Why']], R = calfRe();
  var h = '<div class="pagehead"><h1>Calf care</h1><p>Loose, strong calves that are ready for the next run.</p></div><div class="segs gtabs">' + T.map(function (t) { return '<a href="#/calves/' + t[0] + '" class="seg' + (tab === t[0] ? ' on' : '') + '" aria-current="' + (tab === t[0]) + '">' + t[1] + '</a>'; }).join('') + '</div><div class="stack" style="margin-top:12px">';
  if (tab === 'strength') h += calfStrCard();
  else if (tab === 'rehab') h += calfRehab();
  else if (tab === 'why') h += '<section class="card"><h3>Your foot strike is changing</h3><p class="small" style="margin-top:4px">Landing on the heel puts more of the work on your knees. Landing on the midfoot or forefoot moves some of it to your calves and Achilles, and the forefoot most of all. Neither is better, but your calves need time to catch up.</p></section>' +
    '<section class="card"><h3>What that means for you</h3><ul class="plain small wkl"><li><b>Don\'t force it.</b> Let your foot land where it lands. Midfoot asks less of your calves than running on your toes.</li><li><b>Let your heel touch down</b> after you land, even on a forefoot landing.</li><li><b>Let it go when you\'re tired.</b> If your calves tighten late in a long run, relax your ankles and don\'t hold the new landing.</li><li><b>Keep your usual shoes.</b> Minimal or barefoot-style shoes add more load to the Achilles.</li><li><b>Check it on video.</b> Many runners guess their own foot strike wrong. Have someone film you from the side in slow motion.</li></ul></section>' +
    '<section class="card"><h3>What helps, and how much</h3><ul class="plain small wkl"><li><b>Strength is the main job.</b> It\'s what lets the calf handle more running.</li><li><b>Stretching and rolling</b> loosen the ankle a little. They aren\'t proven to prevent calf injuries, so do them because they feel good.</li><li><b>Before a run, any warm-up that gets you warm works.</b> Moving beats long holds.</li><li><b>Spacing matters.</b> Tightness after a long run or several days in a row is a sign of load, so the days between count.</li></ul></section>';
  else {
    if (R) h += '<a class="card shinrem" href="#/calves/rehab"><span aria-hidden="true">🦵</span><span><b>Rehab: step ' + R.s + ' of 4</b><small>' + CALF_RE[R.s - 1].n + '. ' + CALF_RE[R.s - 1].run + '</small></span><span class="chev">›</span></a>';
    h += '<section class="card">' + calfAsk('How are your calves today?') + '</section>';
    ['prep', 'loosen'].forEach(function (k) { h += '<section class="card"><div class="eyebrow">' + (k === 'prep' ? 'Before a run' : 'After a run, or any evening') + '</div><h3 style="margin:2px 0 8px">' + CALF_RT[k].t + '</h3>' + calfSteps(k).map(function (s) { return '<div class="list-item"><div class="n">' + s[0] + '</div><div class="d">' + s[1] + '</div><div class="c">' + s[2] + '</div></div>'; }).join('') + '<div style="margin-top:10px">' + calfGo(k, true) + '</div></section>'; });
    var nx = calfStrNext(), L = calfLevel();
    h += '<a class="card shinrem" href="#/calves/strength"><span aria-hidden="true">💪</span><span><b>Calf strength</b><small>Level ' + L.lv + ', ' + CALF_LV[L.lv - 1].n.toLowerCase() + '. ' + (calfStrOn(App.today) ? 'Done today.' : nx.d ? 'Next: ' + dlab(nx.d) + '.' : '') + '</small></span><span class="chev">›</span></a>' + calfHist() +
      '<button class="btn sm ghost" data-act="calf-show">' + ((st().prefs || {}).calfOff ? 'Show calf care on Today' : 'Hide calf care from Today') + '</button>';
  }
  return h + '</div>';
};

/* ---------- Today: only on days that load the calves, or when they're tight ---------- */
function calfToday() {
  var P = st().prefs || {}, d = App.today, day = dayOf(d), L = logOf(d), R = calfRe(); if (P.calfOff || !day) return '';
  if (R) return '<a class="card shinrem calfc" href="#/calves/rehab"><span aria-hidden="true">🦵</span><span><b>Calf rehab: step ' + R.s + ' of 4</b><small>' + CALF_RE[R.s - 1].n + '. ' + CALF_RE[R.s - 1].run + '</small></span><span class="chev">›</span></a>';
  if (L.calfX) return '';
  var runs = day.parts.filter(function (p) { return E.isRun(p); }), left = runs.some(function (p) { return !partDone(d, p); }), ran = calfRunOn(d), now = calfNow(), touchy = now && now.k !== 'loose', why = calfWhy(d);
  var hd = function (t, s) { return '<section class="card calfc"><div class="spread"><div class="eyebrow">Calf care</div><button class="btn sm ghost calfx" data-act="calf-hide" aria-label="Hide for today">✕</button></div><h3>' + t + '</h3><p class="small muted">' + s + '</p>'; }, more = '<a class="tiny" href="#/calves">All calf care ›</a></section>';
  var cap = function (a) { var s = a.join(', '); return s.charAt(0).toUpperCase() + s.slice(1); };
  if (left && !ran) {
    if (!why.length && !touchy || L.calfP) return '';
    if (now && now.k === 'hurt') return hd('Your calf hurt ' + (now.d === d ? 'today' : 'last time you logged it'), 'Check what to do before you run.') + '<div class="btns"><a class="btn sm primary" href="#/calves/rehab">What to do about it</a></div>' + more;
    return hd('Prep your calves before you run', cap(why.concat(touchy ? ['your calves were ' + now.k] : [])) + '.') + calfGo('prep', true) + more;
  }
  var y = E.addD(d, -1), after = !ran && calfRunOn(y) && calfWhy(y).length;
  if (ran ? !why.length && !touchy : !after && !touchy) return '';
  if (L.calfL && L.calf) return '';
  return hd('Loosen your calves', cap(ran ? (why.length ? why : ['they were ' + now.k]) : after ? ['yesterday: ' + calfWhy(y).join(', ')] : ['they were ' + now.k]) + '.') + calfGo('loosen', true) + calfAsk('How do they feel' + (ran ? '' : ' today') + '?') + more;
}
var _rank52 = todayRank;
todayRank = function (el, txt) { return / calfc /.test(' ' + (el.className || '') + ' ') ? 22 : _rank52(el, txt); };
var _today52 = VIEWS.today;
VIEWS.today = function () {
  var h = _today52(), c = ''; if (!st().profile || !App.plan) return h;
  try { c = calfToday(); } catch (e) { console.warn(e); } if (!c && h.indexOf(' hydc"') < 0) return h;
  try {
    /* right under the workout, with the rehydrate card just above it */
    var t = document.createElement('template'); t.innerHTML = h; var K = [].slice.call(t.content.children), at = null;
    K.forEach(function (el) { if (/ (herocar|herow|hero|venue|restrow|restcard|crossbub|liftbub) /.test(' ' + el.className + ' ')) at = el; });
    if (!at) for (var i = 0; i < K.length && todayRank(K[i], K[i].textContent || '') <= 22; i++) at = K[i];
    var hy = t.content.querySelector('.hydc'); if (at && hy && K.indexOf(hy) > K.indexOf(at)) { at.after(hy); at = hy; }
    if (at) { if (c) at.insertAdjacentHTML('afterend', c); return t.innerHTML; }
  } catch (e) { console.warn(e); }
  return h + c;
};

/* ---------- the shin routine uses the same calf level ---------- */
var _shins52 = VIEWS.shins;
VIEWS.shins = function () {
  var L = calfLevel(), lv = CALF_LV[L.lv - 1], keep = ROUTINE[0][1], hd = RC_FIX.heel.dose, tom = calfHardDay(E.addD(App.today, 1)), h;
  ROUTINE[0][1] = keep.filter(function (r) { return /Tibialis/.test(r[0]); }).concat(lv.ex.map(function (x) { return [x[0], tom ? '1 easy set' : x[1], x[2]]; }));
  RC_FIX.heel.dose = 'the calf raises in Shin and calf strength below, at your level ' + L.lv + ' (' + lv.n.toLowerCase() + ')';
  try { h = _shins52(); } finally { ROUTINE[0][1] = keep; RC_FIX.heel.dose = hd; }
  var c = '<a class="card shinrem" href="#/calves"><span aria-hidden="true">🦵</span><span><b>Calf care</b><small>' + (tom ? 'Tomorrow is a hard run, so do just one easy set of the calf raises.' : 'The calf raises below are your level ' + L.lv + '. Prep, loosening and rehab are here.') + '</small></span><span class="chev">›</span></a>';
  var i = h.indexOf('<section'); return i > 0 ? h.slice(0, i) + c + h.slice(i) : h + c;
};
var _warm52 = VIEWS.warmup;
VIEWS.warmup = function () { var h = _warm52(), c = '<a class="card shinrem" href="#/calves"><span aria-hidden="true">🦵</span><span><b>Tight calves?</b><small>A 5-minute prep before runs and a 10-minute loosening after.</small></span><span class="chev">›</span></a>', i = h.indexOf('<section'); return i > 0 ? h.slice(0, i) + c + h.slice(i) : h + c; };

/* ---------- menus and coach ---------- */
YOU_GROUPS.forEach(function (g) { var i = g[1].indexOf('#/shins'); if (i >= 0) g[1].splice(i, 0, '#/calves'); });
function calfMenu(h) { if (h.indexOf('href="#/calves"') >= 0) return h; var i = h.indexOf('<a href="#/shins"'); if (i < 0) i = h.indexOf('<a href="#/warmup"'); return i < 0 ? h : h.slice(0, i) + '<a href="#/calves">Calf care<span class="v">prep, strength, rehab</span><span class="chev">›</span></a>' + h.slice(i); }
var _more52 = VIEWS.more; VIEWS.more = function () { return calfMenu(_more52()); };
var _cf52 = coachFindings;
coachFindings = function () {
  var out = _cf52.apply(this, arguments) || [], P = st().prefs || {}, id = 'calf:' + wkStart(App.today);
  if (P.calfOff || (P.feat || {}).coach === false || (P.cfNo || {})[id] || (P.cfAcc || {})[id] || calfRe()) return out;
  var b = calfRecent(3).filter(function (x) { return x.k === 'sore' || x.k === 'hurt'; }), now = calfNow(); if (!now || (now.k !== 'sore' && now.k !== 'hurt') || (now.k === 'sore' && b.length < 2)) return out;
  var nh = daysAhead(2, calfHardP, calfRunOn(App.today) ? 1 : 0)[0];
  return out.concat([{ id: id, pri: 8, tone: 'act', title: now.k === 'hurt' ? 'Your calf hurts' : 'Your calves are staying sore', seen: now.k === 'hurt' ? 'You marked your ' + (now.side === 'B' ? 'calves' : (CALF_SIDE[now.side] ? CALF_SIDE[now.side] + ' ' : '') + 'calf') + ' as hurting ' + dlabPast(now.d) + '.' : 'Sore on ' + b.length + ' of the last 3 days. Soreness that doesn\'t clear in 2 days means they need more time between loads.', change: nh ? 'Run ' + dlab(nh.date) + '\'s ' + partLine(nh) + ' as an easy run, on flat ground.' : 'Keep the next runs easy and flat, with a day between them if you can.', plan: nh ? 'One hard session becomes easy. Your miles stay about the same.' : 'No change to the plan.', expect: 'It should settle in a few days. If it doesn\'t, or it changes how you walk, use the rehab steps on the Calf care page.', act: nh ? { ov: [[nh.date, 'easy']] } : null, label: nh ? 'Make it easy' : 'Got it' }]);
};
function dlabPast(d) { return d === App.today ? 'today' : d === E.addD(App.today, -1) ? 'yesterday' : 'on ' + fmtD(d, { weekday: 'long' }); }
