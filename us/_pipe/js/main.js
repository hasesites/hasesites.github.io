(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var mobile = window.matchMedia('(max-width: 899px)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // smooth scroll (desktop pointer only)
  var lenis = null;
  if (!reduce && !mobile && window.Lenis) {
    lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 0.95 });
    if (window.gsap && window.ScrollTrigger) {
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
      gsap.ticker.lagSmoothing(0);
    } else {
      (function raf(t) { lenis.raf(t); requestAnimationFrame(raf); })(0);
    }
    $$('a[href^="#"]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var id = a.getAttribute('href');
        var el = id.length > 1 && document.querySelector(id);
        if (!el) return;
        e.preventDefault();
        lenis.scrollTo(el, { offset: -72, duration: 1.3 });
      });
    });
  }
  window.PIPE_SCROLL = function (el) {
    if (lenis) lenis.scrollTo(el, { offset: -72, duration: 1.3 });
    else el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };

  // header + call dock
  var top = $('[data-top]'), dock = $('.dock'), hero = $('.hero');
  function onScroll() {
    var y = window.scrollY;
    top.classList.toggle('is-scrolled', y > 8);
    if (dock && hero) dock.classList.toggle('is-on', y > hero.offsetHeight * 0.6);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // which part of the house the copy is talking about -> 3D focus
  var chapters = $$('[data-chapter]');
  var current = null;
  function setFocus(name) {
    if (name === current) return;
    current = name;
    window.PIPE_FOCUS = name;
    window.dispatchEvent(new CustomEvent('pipe:focus', { detail: name }));
  }
  function pickChapter() {
    var mid = window.innerHeight * (mobile ? 0.62 : 0.5), best = null, bestD = 1e9;
    chapters.forEach(function (c) {
      var r = c.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      var d = r.top <= mid && r.bottom >= mid ? 0 : Math.min(Math.abs(r.top - mid), Math.abs(r.bottom - mid));
      if (d < bestD) { bestD = d; best = c; }
    });
    if (best) {
      chapters.forEach(function (c) { c.classList.toggle('is-on', c === best); });
      setFocus(best.getAttribute('data-chapter'));
    }
  }
  window.addEventListener('scroll', pickChapter, { passive: true });
  window.addEventListener('resize', pickChapter);
  pickChapter();

  // reveals, parallax
  if (window.gsap && window.ScrollTrigger && !reduce) {
    gsap.registerPlugin(ScrollTrigger);
    var heroBits = $$('.hero__title, .hero__lead, .hero__actions, .hero__badges');
    gsap.from(heroBits, { y: 26, opacity: 0, duration: 1.1, ease: 'expo.out', stagger: 0.09, delay: 0.15 });
    $$('.chapter, .visit__head, .step, .fact, .area__copy, .request__copy, .form').forEach(function (el) {
      el.classList.add('rv');
      ScrollTrigger.create({ trigger: el, start: 'top 86%', once: true,
        onEnter: function () { gsap.to(el, { y: 0, opacity: 1, duration: 1, ease: 'expo.out' }); } });
    });
    var vp = $('.visit__photo img');
    if (vp) gsap.fromTo(vp, { yPercent: -8 }, { yPercent: 6, ease: 'none',
      scrollTrigger: { trigger: '.visit__photo', start: 'top bottom', end: 'bottom top', scrub: true } });
    $$('.fact__big').forEach(function (el) {
      var m = el.textContent.match(/^(\d+)(\+?)$/);
      if (!m || +m[1] > 1900) return;
      var o = { v: 0 }, n = +m[1];
      ScrollTrigger.create({ trigger: el, start: 'top 88%', once: true, onEnter: function () {
        gsap.to(o, { v: n, duration: 1.4, ease: 'power3.out', onUpdate: function () { el.textContent = Math.round(o.v) + m[2]; } });
      } });
    });
  }

  // service-area runs draw in
  var map = $('.area__map');
  if (map) {
    if (reduce || !('IntersectionObserver' in window)) map.classList.add('is-on');
    else new IntersectionObserver(function (es, io) {
      es.forEach(function (e) { if (e.isIntersecting) { map.classList.add('is-on'); io.disconnect(); } });
    }, { threshold: 0.35 }).observe(map);
    $$('.run', map).forEach(function (r, i) { r.style.transitionDelay = (0.15 + i * 0.09) + 's'; });
  }

  // "Ask about ..." preselects the service in the form
  $$('[data-service]').forEach(function (a) {
    a.addEventListener('click', function () {
      var v = a.getAttribute('data-service');
      var r = $$('input[name="service"]').filter(function (i) { return i.value === v; })[0];
      if (r) r.checked = true;
    });
  });

  // demo form: validated here, not sent
  var form = $('[data-form]');
  if (form) form.addEventListener('submit', function (e) {
    e.preventDefault();
    var bad = [];
    ['name', 'phone'].forEach(function (n) {
      var i = form.elements[n], f = i.closest('.field');
      var ok = n === 'phone' ? i.value.replace(/\D/g, '').length >= 10 : i.value.trim().length > 1;
      f.classList.toggle('is-bad', !ok);
      if (!ok) bad.push(n === 'phone' ? 'a phone number' : 'your name');
    });
    var pick = $('.pick', form), picked = $$('input[name="service"]', form).some(function (i) { return i.checked; });
    pick.classList.toggle('is-bad', !picked);
    if (!picked) bad.push('what you need');
    var st = $('.form__status', form);
    if (bad.length) {
      st.className = 'form__status is-bad';
      st.textContent = 'Please add ' + bad.join(', ') + '.';
      return;
    }
    st.className = 'form__status is-ok';
    st.textContent = 'Request ready. On the live site it would go straight to the office.';
    form.querySelector('button[type=submit]').textContent = 'Request ready';
  });
})();
