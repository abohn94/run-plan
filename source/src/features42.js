/* ================= Combine two lifts into one session =================
   In Edit week, drag a lift onto another lift (or tap one, then tap the other) and the app asks whether to combine
   them: a trimmed session of about 45 minutes with the heavy lifts from both, or the full sessions back to back.
   The lift you dragged is folded into the one you dropped it on; a combined lift can be switched between the two
   lengths or separated again from the same screen. */
function cbFind(key) {
  var w = null, f = null;
  (App.plan ? App.plan.weeks : []).some(function (x) { var r = findPart(x, key); if (r) { w = x; f = r; return true; } return false; });
  return f ? { w: w, d: f.d, p: f.p } : null;
}
function cbOk(f) { return f && f.p.type === 'strength' && E.LIFT[f.p.key] && !f.p.mix && f.d.date >= App.today && !partDone(f.d.date, f.p); }
function cbShort(p) { return String(E.LIFT[p.key].name).replace(/ Day$| & Core$/, ''); }
function cbAsk(dragKey, targetKey) {
  var a = cbFind(dragKey), b = cbFind(targetKey);
  if (!cbOk(a) || !cbOk(b) || a.w !== b.w || a.p.key === b.p.key) return false;
  App.ui.edSel = null;
  openSheet('combine', { drag: dragKey, target: targetKey });
  return true;
}
function cbMinutes(p, withKey) { var m = E.liftMod(p.key, p.v, withKey); return m && m.blocks ? m.blocks.reduce(function (s, b) { return s + b.min; }, 0) : 0; }
edDropHook = function (dd, e, dayEl) {
  $$('.edchip.combo').forEach(function (x) { x.classList.remove('combo'); });
  if (!/\|lift$/.test(dd.key) && !dd.el.classList.contains('t-strength')) return false;
  var el = document.elementFromPoint(e.clientX, e.clientY), chip = el && el.closest ? el.closest('.edchip.t-strength') : null;
  if (!chip && dayEl && dayEl.dataset.edday !== dd.from) chip = $('.edchip.t-strength', dayEl);   /* dropped on a day that already has a lift */
  if (!chip || chip.dataset.edkey === dd.key) return false;
  return cbAsk(dd.key, chip.dataset.edkey);
};
edTapHook = function (selKey, chip) {
  var sel = $('.edchip.sel'); if (!sel || !sel.classList.contains('t-strength') || !chip.classList.contains('t-strength')) return false;
  return cbAsk(selKey, chip.dataset.edkey);
};
/* show which lift you'd combine with while dragging */
document.addEventListener('pointermove', function (e) {
  if (App.view !== 'editweek') return;
  var lifted = $('.edchip.lifted'); $$('.edchip.combo').forEach(function (x) { x.classList.remove('combo'); });
  if (!lifted || !lifted.classList.contains('t-strength')) return;
  var el = document.elementFromPoint(e.clientX, e.clientY), chip = el && el.closest ? el.closest('.edchip.t-strength') : null;
  if (!chip) { var day = el && el.closest ? el.closest('[data-edday]') : null; if (day && day.dataset.edday !== lifted.dataset.from) chip = $('.edchip.t-strength', day); }
  if (chip && chip !== lifted && !chip.classList.contains('dn')) chip.classList.add('combo');
}, { passive: true });

SHEETS.combine = function (a) {
  var A = cbFind(a.drag), B = cbFind(a.target); if (!A || !B) return '<p>Those sessions changed. Close and try again.</p>';
  var full = cbMinutes(B.p, A.p.key + '+'), same = A.d.date === B.d.date, day = E.DOW_LONG[E.dow(B.d.date)];
  return '<h3>Combine these lifts?</h3><p class="small muted">' + esc(cbShort(A.p)) + (same ? '' : ' (' + A.d.dow + ')') + ' and ' + esc(cbShort(B.p)) + (same ? '' : ' (' + B.d.dow + ')') + ' become one session on ' + day + '.</p>' +
    '<div class="altlist">' +
    '<button class="alt" data-act="cb-apply" data-arg="' + jattr({ drag: a.drag, target: a.target, full: false }) + '"><b>Keep it about 45 minutes</b><span>The heavy lifts from both sessions, three working sets each, and one finisher from each. Every main muscle group still gets trained this week.</span></button>' +
    '<button class="alt" data-act="cb-apply" data-arg="' + jattr({ drag: a.drag, target: a.target, full: true }) + '"><b>Do both in full (about ' + full + ' min)</b><span>Everything from both workouts with one warm-up, heavy lifts first while you are fresh, supersets kept.</span></button>' +
    (same ? '' : '<button class="alt" data-act="cb-move" data-arg="' + jattr({ drag: a.drag, to: B.d.date }) + '"><b>Just move it to ' + day + '</b><span>Two separate sessions on the same day.</span></button>') +
    '</div><div class="btns"><button class="btn ghost" data-act="sheet-close">Cancel</button></div>';
};
ACTIONS['cb-apply'] = function (a) {
  var A = cbFind(a.drag), B = cbFind(a.target); closeSheet();
  if (!A || !B) { toast('Those sessions changed'); return; }
  var tk = partKeyOf(B.d, B.p);
  applyOps([{ t: 'remove', key: a.drag }, { t: 'mix', key: tk, with: A.p.key + (a.full ? '+' : '') }], a.full ? 'Combined: full sessions on ' + B.d.dow : 'Combined into one 45-minute session on ' + B.d.dow);
};
ACTIONS['cb-move'] = function (a) { closeSheet(); edMove(a.drag, a.to); toast('Moved to ' + E.DOW_LONG[E.dow(a.to)]); };
/* combined lifts in Edit week: switch length or separate them again */
function cbRows(w) {
  var rows = [];
  w.days.forEach(function (d) {
    d.parts.forEach(function (p) {
      if (p.type !== 'strength' || !p.mix) return;
      var base = String(p.mix).replace(/\+$/, ''), full = base !== p.mix, r = (w.removed || []).filter(function (x) { return x.p.type === 'strength' && x.p.key === base && x.into === d.date; })[0];
      rows.push({ d: d, p: p, base: base, full: full, rkey: r ? r.key : null, key: partKeyOf(d, p) });
    });
  });
  return rows;
}
var _editweek42 = VIEWS.editweek;
VIEWS.editweek = function () {
  var h = _editweek42(); if (!App.plan) return h;
  var n = E.clamp(+App.args[0] || (App.week ? App.week.n : 1), 1, App.plan.weeks.length), w = App.plan.weeks[n - 1];
  var rows = cbRows(w).filter(function (r) { return r.d.date >= App.today && !partDone(r.d.date, r.p); });
  var card = rows.map(function (r) {
    var other = r.full ? r.base : r.base + '+', mins = r.full ? 45 : cbMinutes(r.p, r.base + '+');
    return '<section class="card cbcard"><div class="eyebrow">Combined lift · ' + r.d.dow + '</div><b>' + esc(r.p.title.replace(/^Combined: /, '')) + '</b><p class="small muted">' + (r.full ? 'Both sessions in full, about ' + r.p.min + ' minutes.' : 'Heavy lifts from both, about 45 minutes.') + '</p>' +
      '<div class="btns"><button class="btn sm" data-act="cb-len" data-arg="' + jattr({ key: r.key, with: other }) + '">' + (r.full ? 'Trim to 45 min' : 'Make it full (' + mins + ' min)') + '</button>' +
      (r.rkey ? '<button class="btn sm ghost" data-act="cb-split" data-arg="' + jattr({ key: r.key, rkey: r.rkey }) + '">Separate again</button>' : '') + '</div></section>';
  }).join('');
  var tip = '<p class="tiny muted cbtip">Drag a lift onto another lift to combine them into one session.</p>';
  var i = h.indexOf('<div class="sechead"><h2>Check</h2>');
  return i > 0 ? h.slice(0, i) + card + tip + h.slice(i) : h + card + tip;
};
ACTIONS['cb-len'] = function (a) { applyOps([{ t: 'mix', key: a.key, with: a.with }], /\+$/.test(a.with) ? 'Full sessions' : 'Trimmed to about 45 minutes'); };
ACTIONS['cb-split'] = function (a) { applyOps([{ t: 'mix', key: a.key, with: null }, { t: 'restore', key: a.rkey }], 'Separated: two sessions again'); };
App.p42 = { ask: cbAsk };

/* ================= Effort next to every pace =================
   Each pace comes with a suggested effort on the same 1-10 scale you rate runs on in Garmin (2 easy, 3 moderate,
   5 hard, 7 very hard), so you can run by feel when the paces don't match the day. The zones page explains the scale. */
var _zones42 = VIEWS.zones;
VIEWS.zones = function () {
  var h = _zones42(); if (!App.plan) return h;
  var note = '<p class="small muted effnote">Effort uses the same 1–10 scale you rate runs on in Garmin Connect: <b>2</b> easy, <b>3</b> moderate, <b>5</b> hard, <b>7</b> very hard, <b>10</b> all out. When pace and effort disagree, trust effort and heart rate.</p>';
  var i = h.indexOf('</div>', h.indexOf('class="pagehead"'));
  return i > 0 ? h.slice(0, i + 6) + note + h.slice(i + 6) : note + h;
};
