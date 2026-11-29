/* OAKLINE — calm, purposeful motion. */
(() => {
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  gsap.registerPlugin(ScrollTrigger);
  const E = 'expo.out';

  /* smooth scroll */
  let lenis = null;
  if (!RM && window.Lenis) {
    lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 0.9 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  window.OAK = { RM, lenis };
  const go = el => { if (!el) return; lenis ? lenis.scrollTo(el, { duration: 1.4 }) : el.scrollIntoView({ behavior: RM ? 'auto' : 'smooth' }); };

  /* nav: solid after hero, hides on scroll down, matches the tone beneath it */
  const nav = $('[data-nav]'), menu = $('#menu'), menuBtn = $('.nav__menu');
  let lastY = 0, ticking = false;
  function navUpdate() {
    ticking = false;
    const y = scrollY, open = menu.classList.contains('is-open');
    nav.classList.toggle('is-solid', y > innerHeight * .6 && !open);
    nav.classList.toggle('is-hidden', !open && y > innerHeight && y > lastY + 4);
    if (y < lastY - 4) nav.classList.remove('is-hidden');
    lastY = y;
    const under = document.elementsFromPoint(innerWidth / 2, 40).map(e => e.closest('section')).find(Boolean);
    nav.classList.toggle('is-light', !open && !!under && under.dataset.tone !== 'dark');
    let act = null;
    ['services', 'approach', 'projects', 'contact'].forEach(id => { const r = document.getElementById(id).getBoundingClientRect(); if (r.top < innerHeight * .45 && r.bottom > innerHeight * .45) act = id; });
    $$('.nav__links a').forEach(a => a.classList.toggle('is-active', a.getAttribute('href') === '#' + act));
  }
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(navUpdate); } }, { passive: true });
  navUpdate();
  function setMenu(open) {
    menuBtn.setAttribute('aria-expanded', open);
    if (open) { menu.hidden = false; requestAnimationFrame(() => menu.classList.add('is-open')); lenis && lenis.stop(); }
    else { menu.classList.remove('is-open'); setTimeout(() => { if (!menu.classList.contains('is-open')) menu.hidden = true; }, 500); lenis && lenis.start(); }
    navUpdate();
  }
  menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
  $$('[data-link]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    if (menu.classList.contains('is-open')) setMenu(false);
    go(document.querySelector(a.getAttribute('href')));
  }));

  /* hero entrance: the image settles, the headline rises */
  if (RM) {
    $$('[data-in],[data-reveal]').forEach(e => { e.style.opacity = 1; e.style.transform = 'none'; });
  } else {
    gsap.timeline({ defaults: { ease: E } })
      .fromTo('.hero__media img', { scale: 1.08, opacity: 0 }, { scale: 1, opacity: 1, duration: 2.8, ease: 'power2.out' })
      .to('.hero__title .line>span', { y: 0, yPercent: 0, duration: 1.6, stagger: .12 }, .5)
      .to('.hero [data-in]', { opacity: 1, y: 0, duration: 1.4, stagger: .1 }, 1.0);
    gsap.set('.hero__title .line>span', { yPercent: 105 });
    // gentle depth on the way out of the hero
    gsap.to('.hero__media img', { yPercent: 8, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('.hero__content', { y: -60, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'center center', end: 'bottom 20%', scrub: true } });

    /* reveals */
    ScrollTrigger.batch('[data-reveal]', {
      start: 'top 88%', once: true,
      onEnter: els => gsap.to(els, { opacity: 1, y: 0, duration: 1.3, stagger: .09, ease: E })
    });
    $$('[data-plate]').forEach(p => {
      const img = $('img', p);
      gsap.to(p, { clipPath: 'inset(0% 0 0 0)', duration: 1.6, ease: 'power3.inOut', scrollTrigger: { trigger: p, start: 'top 85%', once: true } });
      gsap.fromTo(img, { scale: 1.08 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: p, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
    gsap.to('.contact__title .line>span', { yPercent: 0, y: 0, duration: 1.6, stagger: .12, ease: E, scrollTrigger: { trigger: '.contact__title', start: 'top 80%', once: true } });
    gsap.set('.contact__title .line>span', { yPercent: 105 });
    gsap.fromTo('.contact__media img', { yPercent: -6 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: '.contact', start: 'top bottom', end: 'bottom bottom', scrub: true } });
  }

  /* services: the sticky frame follows whichever service is in view */
  (function () {
    const items = $$('.svc'), imgs = $$('.services__frame img');
    const set = i => { items.forEach((s, k) => s.classList.toggle('is-on', k === i)); imgs.forEach((m, k) => m.classList.toggle('is-on', k === i)); };
    items.forEach((s, i) => {
      ScrollTrigger.create({ trigger: s, start: 'top 55%', end: 'bottom 55%', onToggle: self => self.isActive && set(i) });
      s.addEventListener('pointerenter', () => matchMedia('(min-width:901px)').matches && set(i));
    });
  })();

  /* testimonials */
  (function () {
    const q = $$('.quote'), count = $('.voices__count b'), sec = $('.voices');
    let i = 0, timer;
    const show = n => { i = (n + q.length) % q.length; q.forEach((x, k) => x.classList.toggle('is-on', k === i)); count.textContent = i + 1; restart(); };
    const restart = () => { clearTimeout(timer); if (!RM) timer = setTimeout(() => show(i + 1), 8000); };
    $$('.arrow').forEach(b => b.addEventListener('click', () => show(i + +b.dataset.dir)));
    sec.addEventListener('keydown', e => { if (e.key === 'ArrowRight') show(i + 1); if (e.key === 'ArrowLeft') show(i - 1); });
    sec.addEventListener('pointerenter', () => clearTimeout(timer));
    sec.addEventListener('pointerleave', restart);
    new IntersectionObserver(([e]) => e.isIntersecting ? restart() : clearTimeout(timer)).observe(sec);
  })();

  /* service area: quiet map, towns placed by real coordinates */
  (function () {
    const svg = $('.map'), W = 640, H = 560, C = { lat: 35.7796, lon: -78.6382 };
    const pxMi = 13.2, kLon = 69 * Math.cos(C.lat * Math.PI / 180);
    const P = (lat, lon) => [W / 2 + (lon - C.lon) * kLon * pxMi, H / 2 - (lat - C.lat) * 69 * pxMi];
    const towns = [['Raleigh', 35.7796, -78.6382, 1], ['Cary', 35.7915, -78.7811], ['Apex', 35.7327, -78.8503], ['Morrisville', 35.8235, -78.8256], ['Holly Springs', 35.6513, -78.8336], ['Fuquay-Varina', 35.5843, -78.8], ['Garner', 35.7113, -78.6142], ['Knightdale', 35.7877, -78.4806], ['Wendell', 35.781, -78.3697], ['Wake Forest', 35.9799, -78.5097], ['Rolesville', 35.9232, -78.4575], ['Clayton', 35.6507, -78.4564]];
    const miles = (la, lo) => Math.round(Math.hypot((la - C.lat) * 69, (lo - C.lon) * kLon));
    const pt = (la, lo) => P(la, lo).map(n => n.toFixed(1)).join(' ');
    const river = `M${pt(36.03, -78.75)} C${pt(35.99, -78.62)} ${pt(35.93, -78.62)} ${pt(35.86, -78.57)} S${pt(35.74, -78.52)} ${pt(35.64, -78.40)} L${pt(35.56, -78.28)}`;
    const [cx, cy] = P(C.lat, C.lon);
    svg.innerHTML = `<path class="water" d="${river}"/><circle class="ring" cx="${cx}" cy="${cy}" r="${20 * pxMi}"/>` +
      towns.map(([n, la, lo, hq], k) => { const [x, y] = P(la, lo); const left = lo < -78.76 || n === 'Garner'; return `<g class="town${hq ? ' hq' : ''}" data-k="${k}"><circle cx="${x}" cy="${y}" r="${hq ? 6 : 3.5}"/><text x="${left ? x - 10 : x + 10}" y="${y + (hq ? 6 : 4)}" text-anchor="${left ? 'end' : 'start'}">${n}</text></g>`; }).join('');
    $('.area__towns').innerHTML = towns.map(([n, la, lo, hq], k) => `<li data-k="${k}">${n}<span>${hq ? 'Base' : miles(la, lo) + ' mi'}</span></li>`).join('');
    const hl = (k, on) => $$(`[data-k="${k}"]`).forEach(e => e.classList.toggle('is-hl', on));
    $$('[data-k]').forEach(e => { e.addEventListener('pointerenter', () => hl(e.dataset.k, true)); e.addEventListener('pointerleave', () => hl(e.dataset.k, false)); });
  })();

  /* FAQ */
  $$('.qa button').forEach(b => b.addEventListener('click', () => {
    const qa = b.closest('.qa'), open = !qa.classList.contains('is-open');
    $$('.qa.is-open').forEach(o => { if (o !== qa) { o.classList.remove('is-open'); $('button', o).setAttribute('aria-expanded', 'false'); } });
    qa.classList.toggle('is-open', open); b.setAttribute('aria-expanded', open);
    clearTimeout(window.__fq); window.__fq = setTimeout(() => ScrollTrigger.refresh(), 750);
  }));

  /* estimate drawer + validated form */
  (function () {
    const dr = $('#estimate'), panel = $('.drawer__panel', dr), form = $('form', dr), done = $('.done', dr);
    let last = null;
    const reset = () => { form.reset(); form.hidden = false; done.hidden = true; $$('.field', form).forEach(f => f.classList.remove('is-bad')); $$('.err', form).forEach(e => e.textContent = ''); $('.urgent', form).hidden = true; $('.form__status').textContent = ''; };
    const open = svc => {
      last = document.activeElement;
      if (!done.hidden) reset();
      if (svc) { const r = form.querySelector(`input[name=service][value="${svc}"]`); if (r) r.checked = true; }
      dr.hidden = false; lenis && lenis.stop(); document.documentElement.style.overflow = 'hidden';
      requestAnimationFrame(() => requestAnimationFrame(() => dr.classList.add('is-open')));
      setTimeout(() => form.querySelector('input[name=service]').focus({ preventScroll: true }), 450);
      if (menu.classList.contains('is-open')) setMenu(false);
    };
    const close = () => {
      dr.classList.remove('is-open');
      setTimeout(() => { dr.hidden = true; document.documentElement.style.overflow = ''; lenis && lenis.start(); last && last.focus({ preventScroll: true }); }, 750);
    };
    $$('[data-estimate]').forEach(b => b.addEventListener('click', () => open(b.dataset.service)));
    $$('[data-close]', dr).forEach(b => b.addEventListener('click', close));
    dr.addEventListener('keydown', e => {
      if (e.key === 'Escape') close();
      if (e.key !== 'Tab') return;
      const f = $$('button,input,textarea,a[href]', panel).filter(el => el.offsetParent !== null);
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    });
    form.addEventListener('change', e => { if (e.target.name === 'urgent') $('.urgent', form).hidden = e.target.value !== 'Yes'; });
    const ph = $('#f-phone');
    ph.addEventListener('input', () => {
      let d = ph.value.replace(/\D/g, ''); if (d.length === 11 && d[0] === '1') d = d.slice(1); d = d.slice(0, 10);
      ph.value = d.length > 6 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : d.length > 3 ? `(${d.slice(0, 3)}) ${d.slice(3)}` : d;
    });
    $('#f-zip').addEventListener('input', e => e.target.value = e.target.value.replace(/\D/g, '').slice(0, 5));
    const rules = {
      service: v => v ? '' : 'Choose a service, or “Not sure yet”.',
      name: v => v.trim().length >= 2 ? '' : 'Please enter your name.',
      phone: v => v.replace(/\D/g, '').length === 10 ? '' : 'Enter a 10-digit US phone number.',
      email: v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? '' : 'Enter a valid email address.',
      address: v => v.trim().length >= 5 ? '' : 'Enter the property’s street address.',
      zip: v => /^\d{5}$/.test(v) ? '' : 'Enter a 5-digit ZIP.'
    };
    let tried = false;
    const check = n => {
      const val = n === 'service' ? (form.querySelector('input[name=service]:checked') || {}).value || '' : form.elements[n].value;
      const msg = rules[n](val); form.querySelector(`[data-err=${n}]`).textContent = msg;
      if (n !== 'service') { const el = form.elements[n]; el.closest('.field').classList.toggle('is-bad', !!msg); el.setAttribute('aria-invalid', !!msg); el.setAttribute('aria-describedby', 'e-' + n); }
      return !msg;
    };
    Object.keys(rules).forEach(n => { if (n !== 'service') form.elements[n].addEventListener('blur', () => { if (tried || form.elements[n].value) check(n); }); });
    form.addEventListener('change', e => { if (tried && e.target.name === 'service') check('service'); });
    form.addEventListener('submit', e => {
      e.preventDefault(); tried = true;
      const bad = Object.keys(rules).filter(n => !check(n)), st = $('.form__status');
      if (bad.length) { st.textContent = `Please check ${bad.length} field${bad.length > 1 ? 's' : ''}.`; (bad[0] === 'service' ? form.querySelector('input[name=service]') : form.elements[bad[0]]).focus(); return; }
      st.textContent = '';
      const btn = form.querySelector('[type=submit]'); btn.disabled = true; btn.textContent = 'Sending…';
      setTimeout(() => {
        btn.disabled = false; btn.textContent = 'Send request';
        const fd = new FormData(form);
        $('.done__name').textContent = fd.get('name').trim().split(' ')[0];
        $('.done__sum').textContent = `${fd.get('service')} · ${fd.get('address').trim()}, ${fd.get('zip')} · ${fd.get('phone')}${fd.get('urgent') === 'Yes' ? ' · Marked urgent' : ''}`;
        form.hidden = true; done.hidden = false; panel.scrollTop = 0; done.focus(); tried = false;
      }, 800);
    });
  })();

  addEventListener('load', () => ScrollTrigger.refresh());
})();
