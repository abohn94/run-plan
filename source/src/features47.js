/* ---------- Today: every workout of the day in the big top card, swipe side to side ---------- */
var _today47 = VIEWS.today;
VIEWS.today = function () {
  var h = _today47();
  try {
    var d = dayOf(App.today), parts = d ? d.parts.filter(function (p) { return p.type !== 'rest'; }) : [];
    if (parts.length < 2) return h;
    var tpl = document.createElement('template'); tpl.innerHTML = h;
    var kids = [].slice.call(tpl.content.children);
    var hero = kids.filter(function (e) { return /(^| )(herow|hero)( |$)/.test(e.className || ''); })[0];
    if (!hero) return h;
    /* the extra sessions were separate bubbles under the hero: they become slides */
    kids.forEach(function (e) { if (e !== hero && /(^| )(sess|liftbub|crossbub)( |$)/.test(e.className || '')) e.remove(); });
    var zz = zonesAt(App.today), n = parts.length;
    var slides = parts.map(function (p, i) { if (i === 0) return hero.outerHTML; var b = document.createElement('div'); b.innerHTML = heroHTML(p, App.today, zz); [].forEach.call(b.querySelectorAll('.venue, .tipc'), function (v) { v.remove(); }); return b.innerHTML; });
    var name = function (p) { return p.type === 'strength' ? 'Lift' : p.type === 'cross' ? 'Cross' : E.isRun(p) ? 'Run' : 'Workout'; };
    var car = '<div class="herocar"><div class="hc-head"><span class="hc-n" id="hcN">1 of ' + n + ' · ' + esc(parts.map(name).join(' + ')) + '</span><span class="hc-hint">Swipe ‹ ›</span></div>' +
      '<div class="hc-track" id="hcTrack">' + slides.map(function (s, i) { return '<div class="hc-slide" data-i="' + i + '">' + s + '</div>'; }).join('') + '</div>' +
      '<div class="hc-dots" role="tablist">' + parts.map(function (p, i) { return '<button class="hc-dot' + (i ? '' : ' on') + '" data-hc="' + i + '" aria-label="' + esc(name(p) + ': ' + p.title) + '"></button>'; }).join('') + '</div></div>';
    var box = document.createElement('div'); box.innerHTML = car;
    hero.replaceWith(box.firstChild);
    var out = document.createElement('div'); [].slice.call(tpl.content.children).forEach(function (e) { out.appendChild(e); });
    return out.innerHTML;
  } catch (e) { return h; }
};
function hcSync(tr) {
  var w = tr.clientWidth || 1, i = Math.round(tr.scrollLeft / (tr.firstElementChild ? tr.firstElementChild.offsetWidth + 10 : w)), n = tr.children.length;
  i = Math.max(0, Math.min(n - 1, i));
  var car = tr.closest('.herocar'); if (!car) return;
  [].forEach.call(car.querySelectorAll('.hc-dot'), function (b, k) { b.classList.toggle('on', k === i); });
  var lab = car.querySelector('.hc-n'); if (lab) lab.textContent = lab.textContent.replace(/^\d+ of/, (i + 1) + ' of');
}
document.addEventListener('scroll', function (e) { var t = e.target; if (t && t.classList && t.classList.contains('hc-track')) hcSync(t); }, true);
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('.hc-dot'); if (!b) return;
  var tr = b.closest('.herocar').querySelector('.hc-track'), s = tr.children[+b.dataset.hc];
  if (s) tr.scrollTo({ left: s.offsetLeft - tr.firstElementChild.offsetLeft, behavior: 'smooth' });
});
