(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var io = 'IntersectionObserver' in window;

  // header turns into a bar once the page sheet covers the water; call dock on phones
  var top = $('[data-top]'), dock = $('.dock'), hero = $('[data-hero]');
  var ticking = false;
  function onScroll() {
    ticking = false;
    var y = window.scrollY, h = hero ? hero.offsetHeight : 600;
    top.classList.toggle('is-scrolled', y > h - 90);
    if (dock) dock.classList.toggle('is-on', y > h * 0.5);
    drift(); fillLine();
  }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  window.addEventListener('resize', onScroll);

  // reveals (once)
  function reveal(items, opts) {
    if (reduce || !io) { items.forEach(function (el) { el.classList.add('is-in'); }); return; }
    var ob = new IntersectionObserver(function (es) {
      es.filter(function (e) { return e.isIntersecting; }).forEach(function (e, i) {
        e.target.style.transitionDelay = Math.min(i * 80, 320) + 'ms';
        e.target.classList.add('is-in'); ob.unobserve(e.target);
      });
    }, opts || { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    items.forEach(function (el) { ob.observe(el); });
  }
  reveal($$('[data-in]'));
  reveal($$('[data-reveal]'), { threshold: 0.15 });

  // services index: the list drives the photograph
  var svcs = $$('.svc'), imgs = $$('.index__img');
  function pick(i) {
    svcs.forEach(function (s, k) {
      var on = k === i;
      s.classList.toggle('is-on', on);
      s.querySelector('.svc__name').setAttribute('aria-selected', on ? 'true' : 'false');
    });
    imgs.forEach(function (im, k) { im.classList.toggle('is-on', k === i); });
  }
  svcs.forEach(function (s, i) {
    var b = s.querySelector('.svc__name');
    b.addEventListener('click', function () { pick(i); });
    if (finePointer) b.addEventListener('mouseenter', function () { pick(i); });
    b.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        var n = (i + (e.key === 'ArrowDown' ? 1 : -1) + svcs.length) % svcs.length;
        pick(n); svcs[n].querySelector('.svc__name').focus();
      }
    });
  });

  // emergency photo drifts slower than the page
  var driftImg = $('[data-drift]');
  function drift() {
    if (!driftImg || reduce) return;
    var r = driftImg.parentNode.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    var p = (r.top + r.height / 2 - innerHeight / 2) / innerHeight;
    driftImg.style.transform = 'translate3d(0,' + (p * -7).toFixed(2) + '%,0)';
  }

  // visit: water runs along the line as the steps come into view
  var line = $('[data-line]'), vsteps = $$('.vstep');
  function fillLine() {
    if (!line || !line.offsetParent) { vsteps.forEach(function (v) { v.classList.add('is-wet'); }); return; }
    var r = line.getBoundingClientRect();
    var p = Math.max(0, Math.min(1, (innerHeight * 0.85 - r.top) / (innerHeight * 0.55)));
    if (reduce) p = r.top < innerHeight ? 1 : 0;
    line.style.setProperty('--p', p.toFixed(3));
    vsteps.forEach(function (v, i) { v.classList.toggle('is-wet', p >= (i + 0.15) / vsteps.length); });
  }

  // service-area lines draw in
  var map = $('.area__map');
  if (map) {
    $$('.run', map).forEach(function (r, i) { r.style.transitionDelay = (0.1 + i * 0.07) + 's'; });
    if (reduce || !io) map.classList.add('is-on');
    else new IntersectionObserver(function (es, o) {
      es.forEach(function (e) { if (e.isIntersecting) { map.classList.add('is-on'); o.disconnect(); } });
    }, { threshold: 0.3 }).observe(map);
  }

  // estimate: three steps
  var form = $('[data-form]');
  if (form) {
    var steps = $$('.step', form), nav = $$('.steps__nav li', form), st = $('.steps__status', form), cur = 0;
    var show = function (n) {
      cur = n;
      steps.forEach(function (s, k) { s.classList.toggle('is-on', k === n); });
      nav.forEach(function (l, k) { l.classList.toggle('is-on', k <= n); });
      st.textContent = ''; st.className = 'steps__status';
      var first = steps[n].querySelector('input'); if (first && n === 2) first.focus({ preventScroll: true });
    };
    var need = function (name, msg) {
      if ($$('input[name="' + name + '"]', form).some(function (i) { return i.checked; })) return true;
      st.className = 'steps__status is-bad'; st.textContent = msg; return false;
    };
    $$('[data-next]', form).forEach(function (b) {
      b.addEventListener('click', function () {
        if (cur === 0 && !need('service', 'Pick what you need, or “Something else”.')) return;
        if (cur === 1 && !need('when', 'Pick how soon.')) return;
        show(cur + 1);
      });
    });
    $$('[data-back]', form).forEach(function (b) { b.addEventListener('click', function () { show(cur - 1); }); });
    $$('.tile input', form).forEach(function (i) {
      i.addEventListener('change', function () { if (cur < 2) setTimeout(function () { show(cur + 1); }, 220); });
    });
    $$('[data-service]').forEach(function (a) {
      a.addEventListener('click', function () {
        var v = a.getAttribute('data-service');
        $$('input[name="service"]', form).forEach(function (i) { i.checked = i.value === v; });
        show(1);
      });
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var bad = [];
      ['name', 'phone'].forEach(function (n) {
        var i = form.elements[n], f = i.closest('.field');
        var ok = n === 'phone' ? i.value.replace(/\D/g, '').length >= 10 : i.value.trim().length > 1;
        f.classList.toggle('is-bad', !ok);
        if (!ok) bad.push(n === 'phone' ? 'a phone number' : 'your name');
      });
      if (bad.length) { st.className = 'steps__status is-bad'; st.textContent = 'Please add ' + bad.join(' and ') + '.'; return; }
      st.className = 'steps__status is-ok';
      st.textContent = 'Request ready. On the live site it goes straight to the office.';
      form.querySelector('button[type=submit]').textContent = 'Request ready';
    });
  }

  onScroll();
})();
