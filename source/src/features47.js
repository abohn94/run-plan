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
    var top0 = App.hcTop && App.hcTop.date === App.today && App.hcTop.i < n ? App.hcTop.i : 0;
    var car = '<div class="herocar" data-n="' + n + '"><div class="hc-head"><span class="hc-n">' + (top0 + 1) + ' of ' + n + ' · ' + esc(parts.map(name).join(' + ')) + '</span></div>' +
      '<div class="hc-stack">' + slides.map(function (s, i) { var pos = (i - top0 + n) % n; return '<div class="hc-slide" data-i="' + i + '" data-pos="' + pos + '" style="' + hcStyle(pos, n) + '"' + (pos ? ' aria-hidden="true"' : '') + '>' + s + '</div>'; }).join('') + '</div>' +
      '<div class="hc-dots">' + parts.map(function (p, i) { return '<button class="hc-dot' + (i === top0 ? ' on' : '') + '" data-hc="' + i + '" aria-label="' + esc(name(p) + ': ' + p.title) + '"></button>'; }).join('') + '</div></div>';
    var box = document.createElement('div'); box.innerHTML = car;
    hero.replaceWith(box.firstChild);
    var out = document.createElement('div'); [].slice.call(tpl.content.children).forEach(function (e) { out.appendChild(e); });
    return out.innerHTML;
  } catch (e) { return h; }
};
/* the stack: the top card sits flat, the ones behind peek out below it, a bit smaller and dimmer */
function hcStyle(pos, n) { var k = Math.min(pos, 2); return 'z-index:' + (n - pos) + ';transform:translateX(' + (k * 16) + 'px) scale(' + (1 - k * 0.06) + ');opacity:' + (pos > 2 ? 0 : 1) + ';' + (pos ? 'pointer-events:none;' : ''); }
function hcLayout(car) {
  var n = +car.dataset.n, top = 0;
  [].forEach.call(car.querySelectorAll('.hc-slide'), function (el) { var pos = +el.dataset.pos; el.style.cssText = hcStyle(pos, n); if (pos) el.setAttribute('aria-hidden', 'true'); else { el.removeAttribute('aria-hidden'); top = +el.dataset.i; } });
  [].forEach.call(car.querySelectorAll('.hc-dot'), function (b, k) { b.classList.toggle('on', k === top); });
  var lab = car.querySelector('.hc-n'); if (lab) lab.textContent = lab.textContent.replace(/^\d+ of/, (top + 1) + ' of');
  App.hcTop = { date: App.today, i: top };
}
/* the top card flips off to the side it was swiped and goes to the back of the stack */
function hcNext(car, dir) {
  var n = +car.dataset.n, topEl = car.querySelector('.hc-slide[data-pos="0"]'); if (!topEl || car.dataset.busy) return;
  car.dataset.busy = '1';
  topEl.style.transition = 'transform .22s ease-in, opacity .22s ease-in';
  topEl.style.transform = 'translateX(' + (dir * 115) + '%) rotate(' + (dir * 12) + 'deg)'; topEl.style.opacity = '0';
  setTimeout(function () {
    [].forEach.call(car.querySelectorAll('.hc-slide'), function (el) { var p = +el.dataset.pos; el.dataset.pos = p === 0 ? n - 1 : p - 1; });
    topEl.style.transition = 'none'; hcLayout(car); topEl.style.opacity = '0';
    requestAnimationFrame(function () { topEl.style.transition = ''; hcLayout(car); delete car.dataset.busy; });
  }, 230);
}
var HC = null;
document.addEventListener('pointerdown', function (e) {
  var el = e.target.closest && e.target.closest('.hc-slide[data-pos="0"]'); if (!el) return;
  HC = { el: el, car: el.closest('.herocar'), x: e.clientX, y: e.clientY, dx: 0, on: false };
});
document.addEventListener('pointermove', function (e) {
  if (!HC) return; var dx = e.clientX - HC.x, dy = e.clientY - HC.y;
  if (!HC.on) { if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { HC = null; return; } if (Math.abs(dx) < 8) return; HC.on = true; HC.el.style.transition = 'none'; }
  HC.dx = dx; HC.el.style.transform = 'translateX(' + dx + 'px) rotate(' + (dx / 25) + 'deg)';
});
function hcEnd() {
  if (!HC) return; var h = HC; HC = null; if (!h.on) return;
  h.car.dataset.dragged = '1'; setTimeout(function () { delete h.car.dataset.dragged; }, 50);
  if (Math.abs(h.dx) > Math.min(90, h.el.offsetWidth * 0.25)) hcNext(h.car, h.dx > 0 ? 1 : -1);
  else { h.el.style.transition = ''; hcLayout(h.car); }
}
document.addEventListener('pointerup', hcEnd); document.addEventListener('pointercancel', hcEnd);
document.addEventListener('click', function (e) {
  var car = e.target.closest && e.target.closest('.herocar'); if (!car) return;
  if (car.dataset.dragged) { e.preventDefault(); e.stopPropagation(); return; }
  var b = e.target.closest('.hc-dot'); if (!b) return;
  var want = +b.dataset.hc, n = +car.dataset.n, cur = +(car.querySelector('.hc-slide[data-pos="0"]') || {}).dataset.i || 0;
  [].forEach.call(car.querySelectorAll('.hc-slide'), function (el) { el.dataset.pos = (+el.dataset.i - want + n) % n; });
  if (want !== cur) hcLayout(car);
}, true);
