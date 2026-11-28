/* OAKLINE — site choreography. GSAP + ScrollTrigger + Lenis. */
(() => {
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FINE = matchMedia('(pointer: fine)').matches;
  const isDesk = () => innerWidth > 820;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  gsap.registerPlugin(ScrollTrigger);
  window.OAK = { RM, FINE };

  /* ---------------- smooth scroll ---------------- */
  let lenis = null;
  if (!RM && window.Lenis) {
    lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.95, touchMultiplier: 1.4 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.stop();
  }
  window.OAK.lenis = lenis;
  const scrollToEl = (el) => {
    if (!el) return;
    if (lenis) lenis.scrollTo(el, { duration: 1.6, easing: t => 1 - Math.pow(1 - t, 4) });
    else el.scrollIntoView({ behavior: RM ? 'auto' : 'smooth' });
  };

  /* ---------------- loader ---------------- */
  if (!RM) gsap.set('.hero__title .ln__in', { yPercent: 105 });
  const loader = $('.loader');
  const pct = $('.loader__pct');
  const bar = $('.loader__bar i');
  const heroImgs = $$('.hero img');
  let loaded = 0;
  const prog = { v: 0 };
  const total = heroImgs.length + 1;
  const bump = () => { loaded++; gsap.to(prog, { v: loaded / total, duration: .6, ease: 'power2.out', onUpdate: paint }); };
  function paint() { bar.style.transform = `scaleX(${prog.v})`; pct.textContent = String(Math.round(prog.v * 100)).padStart(3, '0'); }
  heroImgs.forEach(img => (img.complete && img.naturalWidth) ? bump() : (img.addEventListener('load', bump, { once: true }), img.addEventListener('error', bump, { once: true })));
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(bump);
  const t0 = performance.now();
  let started = false;
  const waitDone = () => new Promise(res => {
    const check = () => (loaded >= total && performance.now() - t0 > (RM ? 200 : 1500)) || performance.now() - t0 > 7000 ? res() : setTimeout(check, 80);
    check();
  });
  waitDone().then(() => setTimeout(intro, RM ? 0 : 350));

  function intro() {
    if (started) return; started = true;
    document.body.classList.remove('is-loading');
    document.body.classList.add('is-ready');
    if (RM) {
      loader.remove(); lenis && lenis.start();
      $$('.reveal-up').forEach(e => { e.style.opacity = 1; e.style.transform = 'none'; });
      ScrollTrigger.refresh();
      return;
    }
    const tl = gsap.timeline({ defaults: { ease: 'expo.out' }, onComplete: () => { lenis && lenis.start(); ScrollTrigger.refresh(); } });
    tl.to('.loader__inner', { y: -40, opacity: 0, duration: .7, ease: 'power3.in' })
      .to(loader, { clipPath: 'inset(0 0 100% 0)', duration: 1.2, ease: 'expo.inOut' }, '-=.15')
      .set(loader, { display: 'none' })
      .from('.hero__bg img', { scale: 1.35, duration: 2.6, ease: 'expo.out' }, '-=1.05')
      .from('.hero__mid img', { scale: 1.25, yPercent: 6, duration: 2.6 }, '<')
      .from('.hero__fg img', { scale: 1.5, xPercent: 8, duration: 2.8 }, '<')
      .fromTo('.hero__title .ln__in', { yPercent: 105 }, { yPercent: 0, duration: 1.6, stagger: .12 }, '<+.55')
      .to('.reveal-up', { opacity: 1, y: 0, duration: 1.2, stagger: .08 }, '<+.5')
      .from('.nav', { y: -30, opacity: 0, duration: 1.2, clearProps: 'transform,opacity' }, '<');
  }

  /* ---------------- nav ---------------- */
  const nav = $('[data-nav]');
  let lastY = 0, navTick = false;
  function navUpdate() {
    navTick = false;
    const y = scrollY;
    nav.classList.toggle('is-scrolled', y > 40);
    const menuOpen = $('.menu').classList.contains('is-open');
    nav.classList.toggle('is-hidden', !menuOpen && y > innerHeight * .9 && y > lastY + 2);
    if (y < lastY - 2) nav.classList.remove('is-hidden');
    lastY = y;
    const stack = document.elementsFromPoint(innerWidth / 2, 36);
    const sec = stack.map(e => e.closest && e.closest('[data-theme]')).find(e => e && !nav.contains(e));
    nav.classList.toggle('is-light', !menuOpen && !!sec && sec.dataset.theme === 'light');
    // active link
    const ids = ['services', 'approach', 'projects', 'contact'];
    let act = null;
    ids.forEach(id => { const r = document.getElementById(id).getBoundingClientRect(); if (r.top < innerHeight * .4 && r.bottom > innerHeight * .4) act = id; });
    $$('.nav__links a').forEach(a => a.classList.toggle('is-active', a.getAttribute('href') === '#' + act));
  }
  addEventListener('scroll', () => { if (!navTick) { navTick = true; requestAnimationFrame(navUpdate); } }, { passive: true });
  navUpdate();

  const burger = $('.nav__burger'), menu = $('.menu');
  function setMenu(open) {
    burger.setAttribute('aria-expanded', open); burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (open) { menu.hidden = false; requestAnimationFrame(() => menu.classList.add('is-open')); lenis && lenis.stop(); }
    else { menu.classList.remove('is-open'); setTimeout(() => { if (!menu.classList.contains('is-open')) menu.hidden = true; }, 800); lenis && lenis.start(); }
    navUpdate();
  }
  burger.addEventListener('click', () => setMenu(burger.getAttribute('aria-expanded') !== 'true'));
  $$('[data-link]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href');
    if (!id || !id.startsWith('#')) return;
    e.preventDefault();
    if (menu.classList.contains('is-open')) setMenu(false);
    scrollToEl(document.querySelector(id));
  }));

  /* ---------------- cursor ---------------- */
  if (FINE && !RM) {
    document.documentElement.classList.add('has-cursor');
    const cur = $('.cursor'), ring = $('.cursor__ring'), dot = $('.cursor__dot'), label = $('.cursor__label');
    let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my;
    addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; dot.style.transform = `translate(${mx}px,${my}px)`; }, { passive: true });
    gsap.ticker.add(() => { rx = lerp(rx, mx, .18); ry = lerp(ry, my, .18); ring.style.transform = `translate(${rx}px,${ry}px)`; });
    document.addEventListener('pointerover', e => {
      const c = e.target.closest('[data-cursor]');
      const h = e.target.closest('a,button,label,input,textarea');
      cur.classList.toggle('is-label', !!c && !h);
      label.textContent = c ? c.dataset.cursor : '';
      cur.classList.toggle('is-hover', !!h);
    });
    document.addEventListener('pointerleave', () => cur.style.opacity = 0);
    document.addEventListener('pointerenter', () => cur.style.opacity = 1);
  }

  /* ---------------- magnetic ---------------- */
  if (FINE && !RM) $$('[data-magnetic]').forEach(b => {
    const xTo = gsap.quickTo(b, 'x', { duration: .8, ease: 'elastic.out(1,.4)' }), yTo = gsap.quickTo(b, 'y', { duration: .8, ease: 'elastic.out(1,.4)' });
    b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); xTo((e.clientX - r.left - r.width / 2) * .28); yTo((e.clientY - r.top - r.height / 2) * .38); });
    b.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
  });

  /* ---------------- hero ---------------- */
  const hero = $('.hero');
  // pointer parallax (uses the independent `translate` property so scroll transforms stay intact)
  if (FINE && !RM) {
    const layers = [['.hero__bg img', 10], ['.hero__mid img', 22], ['.hero__title', 30], ['.hero__fg img', 56]].map(([s, a]) => ({ el: $(s), a, x: 0, y: 0 }));
    let px = 0, py = 0;
    hero.addEventListener('pointermove', e => { px = e.clientX / innerWidth - .5; py = e.clientY / innerHeight - .5; });
    gsap.ticker.add(() => {
      if (scrollY > innerHeight * 2) return;
      layers.forEach(l => { l.x = lerp(l.x, -px * l.a, .06); l.y = lerp(l.y, -py * l.a * .5, .06); l.el.style.translate = `${l.x.toFixed(2)}px ${l.y.toFixed(2)}px`; });
    });
  }
  // atmosphere: drifting pollen in the light
  (function dust() {
    const c = $('.hero__dust'); const ctx = c.getContext('2d');
    let W, H, dpr, parts = [];
    const N = innerWidth < 700 ? 40 : 90;
    const resize = () => { dpr = Math.min(devicePixelRatio || 1, 2); W = c.width = c.clientWidth * dpr; H = c.height = c.clientHeight * dpr; };
    resize(); addEventListener('resize', resize);
    for (let i = 0; i < N; i++) parts.push({ x: Math.random(), y: Math.random(), z: Math.random(), vx: (Math.random() - .3) * .00012, vy: (Math.random() - .6) * .0001, p: Math.random() * 6.28 });
    let run = true;
    new IntersectionObserver(([e]) => run = e.isIntersecting).observe(hero);
    const sun = { x: .63, y: .45 };
    function frame(t) {
      requestAnimationFrame(frame);
      if (!run || RM) return;
      ctx.clearRect(0, 0, W, H);
      for (const p of parts) {
        p.x += p.vx + Math.sin(t * .0003 + p.p) * .00006; p.y += p.vy + Math.cos(t * .0002 + p.p) * .00005;
        if (p.x > 1.05) p.x = -.05; if (p.x < -.05) p.x = 1.05; if (p.y < -.05) p.y = 1.05; if (p.y > 1.05) p.y = -.05;
        const d = Math.hypot(p.x - sun.x, (p.y - sun.y) * .6);
        const glow = Math.max(0, 1 - d * 2.2);
        const r = (0.6 + p.z * 1.8) * dpr;
        const a = (0.08 + glow * .6) * (0.5 + .5 * Math.sin(t * .001 + p.p * 3));
        ctx.fillStyle = `rgba(255,240,205,${a.toFixed(3)})`;
        ctx.beginPath(); ctx.arc(p.x * W, p.y * H, r, 0, 6.283); ctx.fill();
      }
    }
    if (!RM) requestAnimationFrame(frame);
  })();

  /* ---------------- word splitting helper ---------------- */
  function splitWords(el, cls = 'wd') {
    const walk = node => {
      [...node.childNodes].forEach(n => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) frag.appendChild(document.createTextNode(' '));
            else { const s = document.createElement('span'); s.className = cls; s.textContent = part; frag.appendChild(s); }
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && !n.matches('[aria-hidden=true]')) walk(n);
      });
    };
    walk(el);
    return $$('.' + cls, el);
  }

  /* everything scroll-driven is set up once the page has laid out */
  const mm = gsap.matchMedia();

  // ---- statement words (static split so RM still reads fine)
  const stWords = splitWords($('.statement__title'));

  if (RM) {
    stWords.forEach(w => w.style.opacity = 1);
  } else {
    /* hero → statement: camera pushes past the trunk, light falls away */
    gsap.timeline({ scrollTrigger: { trigger: hero, start: 'top top', end: '+=85%', scrub: true, pin: true, pinSpacing: true } })
      .to('.hero__fg', { scale: 1.9, xPercent: -18, yPercent: 8, transformOrigin: '74% 60%', ease: 'power2.in' }, 0)
      .to('.hero__mid', { scale: 1.18, yPercent: 4, ease: 'none' }, 0)
      .to('.hero__bg', { scale: 1.12, ease: 'none' }, 0)
      .to('.hero__title', { yPercent: -36, opacity: 0, ease: 'power1.in' }, 0)
      .to('.hero__dust', { opacity: 0 }, 0)
      .to('.hero__ui', { opacity: 0, y: -40, ease: 'power1.in', duration: .5 }, 0)
      .to('.hero__shade', { opacity: .92, ease: 'power2.in' }, .3);

    /* statement */
    gsap.to(stWords, { opacity: 1, stagger: .1, ease: 'none', scrollTrigger: { trigger: '.statement__title', start: 'top 80%', end: 'bottom 45%', scrub: true } });
    gsap.to('.statement__inline', { width: '1.9em', ease: 'none', scrollTrigger: { trigger: '.statement__title', start: 'top 65%', end: 'bottom 40%', scrub: true } });
    gsap.to('.statement__plate-mask', { clipPath: 'inset(0% 0% 0% 0%)', ease: 'none', scrollTrigger: { trigger: '.statement__plate', start: 'top 90%', end: 'center 50%', scrub: true } });
    gsap.to('.statement__plate-mask img', { scale: 1, ease: 'none', scrollTrigger: { trigger: '.statement__plate', start: 'top bottom', end: 'bottom top', scrub: true } });

    /* generic reveals */
    $$('.services__title, .chap__title, .approach__title, .why__title, .area__title, .faq__title, .structure__title, .statement__lead, .chap__lead').forEach(el => {
      gsap.from(el, { y: 60, opacity: 0, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%' } });
    });
    $$('.statement__cols p, .statement__triad > div, .chap__body > p:not(.chap__num):not(.chap__lead), .chap__list li, .storm-steps li, .why__list li, .area__p, .faq__p, .qa').forEach(el => {
      gsap.from(el, { y: 26, opacity: 0, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 92%' } });
    });
    $$('.sindex li').forEach((li, i) => gsap.from(li, { y: 40, opacity: 0, duration: 1.2, delay: i * .07, ease: 'expo.out', scrollTrigger: { trigger: '.sindex', start: 'top 85%' } }));

    /* removal plate parallax */
    gsap.fromTo('.chap__media img', { yPercent: -6 }, { yPercent: 6, ease: 'none', scrollTrigger: { trigger: '.chap--removal', start: 'top bottom', end: 'bottom top', scrub: true } });
    /* pruning */
    gsap.fromTo('.chap__full img', { yPercent: -12 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: '.chap--pruning', start: 'top bottom', end: 'bottom top', scrub: true } });
    ScrollTrigger.create({ trigger: '.chap--pruning', start: 'top 40%', onEnter: () => $('.chap--pruning').classList.add('in-view') });
    /* stump */
    gsap.to('.chap__disc-rot img', { rotate: 70, ease: 'none', scrollTrigger: { trigger: '.chap--stump', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.to('.disc-ticks', { rotate: -25, ease: 'none', scrollTrigger: { trigger: '.chap--stump', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.to('.depth__bar', { height: 140, ease: 'none', scrollTrigger: { trigger: '.chap--stump', start: 'top 70%', end: 'center 40%', scrub: true } });
    const cnt = { v: 0 };
    ScrollTrigger.create({ trigger: '.chap__disc', start: 'top 70%', once: true, onEnter: () => gsap.to(cnt, { v: 87, duration: 2.4, ease: 'expo.out', onUpdate: () => $('.disc-count').textContent = Math.round(cnt.v) }) });
    /* storm */
    gsap.fromTo('.chap__storm-media img', { yPercent: -10 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: '.chap--storm', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.from('.chap__title--xl span', { yPercent: 40, opacity: 0, stagger: .12, duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: '.chap__title--xl', start: 'top 85%' } });

    /* projects */
    $$('.proj').forEach((p, i) => {
      const img = $('.proj__img', p), im = $('img', p);
      gsap.fromTo(img, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.6, ease: 'expo.inOut', scrollTrigger: { trigger: p, start: 'top 85%' } });
      gsap.fromTo(im, { scale: 1.35 }, { scale: 1.08, ease: 'none', scrollTrigger: { trigger: p, start: 'top bottom', end: 'bottom top', scrub: true } });
      gsap.from([$('.proj__meta', p), $('.proj__t', p), $('.proj__d', p)], { y: 30, opacity: 0, stagger: .08, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: p, start: 'top 70%' } });
      if (isDesk()) gsap.to(p, { y: [-40, 60, -20, 40, 0][i], ease: 'none', scrollTrigger: { trigger: p, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
    gsap.fromTo('.projects__title', { xPercent: -4 }, { xPercent: 6, ease: 'none', scrollTrigger: { trigger: '.projects', start: 'top bottom', end: 'top top', scrub: true } });

    /* why */
    gsap.to('.why__img', { clipPath: 'inset(0 0% 0 0)', duration: 1.6, ease: 'expo.inOut', scrollTrigger: { trigger: '.why__img', start: 'top 85%' } });

    /* final */
    gsap.fromTo('.final__bg img', { yPercent: -8, scale: 1.1 }, { yPercent: 6, scale: 1, ease: 'none', scrollTrigger: { trigger: '.final', start: 'top bottom', end: 'bottom bottom', scrub: true } });
    gsap.from('.final__title .ln__in', { yPercent: 105, stagger: .14, duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: '.final__title', start: 'top 80%' } });
    gsap.from('.final__row > *', { y: 30, opacity: 0, stagger: .1, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '.final__row', start: 'top 92%' } });
  }

  /* ---------------- services index: floating preview ---------------- */
  (function () {
    const list = $('.sindex'), fl = $('.sindex__float'), img = $('img', fl);
    if (!FINE) return;
    let x = 0, y = 0, cx = 0, cy = 0, on = false;
    $$('a', list).forEach(a => {
      a.addEventListener('pointerenter', () => { img.src = a.dataset.img; fl.classList.add('is-on'); list.classList.add('is-hovering'); on = true; });
      a.addEventListener('pointerleave', () => { fl.classList.remove('is-on'); list.classList.remove('is-hovering'); on = false; });
    });
    list.addEventListener('pointermove', e => { x = e.clientX; y = e.clientY; });
    gsap.ticker.add(() => {
      if (!on && fl.style.opacity === '0') return;
      cx = lerp(cx || x, x, .12); cy = lerp(cy || y, y, .12);
      const rot = clamp((x - cx) * .06, -10, 10);
      fl.style.left = (cx + 40) + 'px'; fl.style.top = (cy - 200) + 'px'; fl.style.rotate = rot + 'deg';
    });
  })();

  /* removal gauge follows pointer height */
  (function () {
    const m = $('.chap__media'), mark = $('.gauge__mark');
    m.addEventListener('pointermove', e => { const r = m.getBoundingClientRect(); mark.style.setProperty('--m', clamp((e.clientY - r.top) / r.height * 100, 2, 98) + '%'); });
  })();

  /* pruning cut markers */
  (function () {
    const f = $('.chap__full'), pts = $$('.cut-pt', f);
    f.addEventListener('pointerenter', () => f.classList.add('is-live'));
    f.addEventListener('pointerleave', () => { f.classList.remove('is-live'); pts.forEach(p => p.classList.remove('is-near')); });
    f.addEventListener('pointermove', e => {
      let best = null, bd = 1e9;
      pts.forEach(p => { const r = p.getBoundingClientRect(); const d = Math.hypot(r.left - e.clientX, r.top - e.clientY); if (d < bd) { bd = d; best = p; } });
      pts.forEach(p => p.classList.toggle('is-near', p === best && bd < 220));
    });
  })();

  /* stump ticks */
  (function () {
    const s = $('.disc-ticks'); let h = '';
    for (let i = 0; i < 180; i++) {
      const a = i / 180 * Math.PI * 2, lg = i % 15 === 0, r1 = 98, r2 = lg ? 92 : 95.5;
      h += `<line class="${lg ? 'lg' : ''}" x1="${100 + Math.cos(a) * r1}" y1="${100 + Math.sin(a) * r1}" x2="${100 + Math.cos(a) * r2}" y2="${100 + Math.sin(a) * r2}"/>`;
    }
    s.innerHTML = h;
  })();

  /* storm lightning */
  (function () {
    const fl = $('.flash'), sec = $('.chap--storm');
    if (RM) return;
    const strike = () => gsap.timeline().to(fl, { opacity: .9, duration: .05 }).to(fl, { opacity: .1, duration: .08 }).to(fl, { opacity: .7, duration: .04 }).to(fl, { opacity: 0, duration: 1.2, ease: 'power2.out' });
    let timer, vis = false;
    const loop = () => { if (vis) strike(); timer = setTimeout(loop, 4500 + Math.random() * 5000); };
    new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis && !timer) timer = setTimeout(loop, 900); }).observe(sec);
    $('.chap__title--xl').addEventListener('pointerenter', strike);
  })();

  /* ---------------- approach: horizontal chapter ---------------- */
  (function () {
    const sec = $('.approach'), track = $('.approach__track'), svg = $('.approach__line'), path = $('path', svg);
    // plan drawing grid
    const g = $('.plan__grid'); let gl = '';
    for (let x = 0; x <= 400; x += 20) gl += `<line x1="${x}" y1="0" x2="${x}" y2="300"/>`;
    for (let y = 0; y <= 300; y += 20) gl += `<line x1="0" y1="${y}" x2="400" y2="${y}"/>`;
    g.innerHTML = gl;
    const drawEls = $$('.plan__house, .plan__canopy, .plan__rig, .plan__path, .plan__dim');
    drawEls.forEach(el => { const L = Math.ceil(el.getTotalLength()); el.style.setProperty('--len', L); el.setAttribute('data-draw', ''); });

    function linePath() {
      const tr = track.getBoundingClientRect();
      const pts = $$('.step__n', track).map(n => { const r = n.getBoundingClientRect(); return [r.left - tr.left - (isDesk() ? parseFloat(getComputedStyle(n.parentElement).paddingLeft) : 0), r.top - tr.top + 7]; });
      if (!pts.length) return 0;
      let d = `M ${pts[0][0] - 160} ${pts[0][1]}`;
      let prev = [pts[0][0] - 160, pts[0][1]];
      pts.forEach(p => { const mx = (prev[0] + p[0]) / 2; d += ` C ${mx} ${prev[1]}, ${mx} ${p[1]}, ${p[0]} ${p[1]}`; prev = p; });
      d += ` L ${track.scrollWidth} ${prev[1]}`;
      svg.setAttribute('viewBox', `0 0 ${track.scrollWidth} ${track.offsetHeight}`);
      svg.style.width = track.scrollWidth + 'px';
      path.setAttribute('d', d);
      const L = path.getTotalLength(); path.style.strokeDasharray = L; return L;
    }

    mm.add({ desk: '(min-width: 821px)', mob: '(max-width: 820px)' }, ctx => {
      const { desk } = ctx.conditions;
      if (RM) { drawEls.forEach(el => el.style.strokeDashoffset = 0); return; }
      if (desk) {
        const dist = () => track.scrollWidth - innerWidth;
        const L = linePath();
        path.style.strokeDashoffset = L;
        const tween = gsap.to(track, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: sec, start: 'top top', end: () => '+=' + dist(), pin: true, scrub: 1, invalidateOnRefresh: true, onRefresh: () => { const l = linePath(); path.style.strokeDasharray = l; } , onUpdate: self => { const l = parseFloat(path.style.strokeDasharray) || L; path.style.strokeDashoffset = l * (1 - self.progress); } } });
        $$('.step__img img', track).forEach(im => gsap.to(im, { scale: 1, ease: 'none', scrollTrigger: { trigger: im.parentElement, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true } }));
        $$('.step__t', track).forEach(t => gsap.from(t, { xPercent: 30, opacity: 0, ease: 'none', scrollTrigger: { trigger: t, containerAnimation: tween, start: 'left 95%', end: 'left 55%', scrub: true } }));
        gsap.to(drawEls, { strokeDashoffset: 0, stagger: .15, duration: 1.6, ease: 'power2.inOut', scrollTrigger: { trigger: '.step__plan', containerAnimation: tween, start: 'left 80%' } });
        gsap.from('.plan__drop, .plan__trunk, .plan__lbl', { opacity: 0, stagger: .08, duration: .8, scrollTrigger: { trigger: '.step__plan', containerAnimation: tween, start: 'left 70%' } });
      } else {
        $$('.step__img img', track).forEach(im => gsap.to(im, { scale: 1, ease: 'none', scrollTrigger: { trigger: im.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } }));
        gsap.to(drawEls, { strokeDashoffset: 0, stagger: .15, duration: 1.6, ease: 'power2.inOut', scrollTrigger: { trigger: '.step__plan', start: 'top 80%' } });
      }
    });
  })();

  /* ---------------- testimonials ---------------- */
  (function () {
    const sec = $('.voices'), quotes = $$('.quote'), tabs = $$('.voices__bars button');
    const DUR = 7;
    sec.style.setProperty('--dur', DUR + 's');
    quotes.forEach(q => {
      const bq = $('blockquote', q);
      bq.innerHTML = bq.textContent.trim().split(/\s+/).map(w => `<span class="qw"><span>${w}</span></span>`).join(' ');
    });
    let i = 0, timer, busy = false;
    const show = (n, dir = 1) => {
      if (n === i || busy) return;
      busy = true;
      const out = quotes[i], inn = quotes[n];
      tabs.forEach((t, k) => t.setAttribute('aria-selected', k === n));
      $$('.voices__img img').forEach((im, k) => im.classList.toggle('is-on', k === n));
      inn.classList.add('is-on');
      if (RM) { out.classList.remove('is-on'); i = n; busy = false; return; }
      gsap.timeline({ onComplete: () => { out.classList.remove('is-on'); busy = false; } })
        .to($$('.qw>span', out), { yPercent: -110 * dir, duration: .7, stagger: .012, ease: 'power3.in' })
        .to($('figcaption', out), { opacity: 0, duration: .4 }, 0)
        .fromTo($$('.qw>span', inn), { yPercent: 110 * dir }, { yPercent: 0, duration: 1.1, stagger: .018, ease: 'expo.out' }, '-=.15')
        .fromTo($('figcaption', inn), { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: .8 }, '<+.3');
      i = n;
      restart();
    };
    const next = d => show((i + d + quotes.length) % quotes.length, d);
    function restart() { clearTimeout(timer); timer = setTimeout(() => { if (!sec.classList.contains('is-paused')) next(1); else restart(); }, DUR * 1000); tabs.forEach(t => { const b = t.querySelector('i'); b.style.animation = 'none'; b.offsetWidth; b.style.animation = ''; }); }
    $$('.voices__btn').forEach(b => b.addEventListener('click', () => next(+b.dataset.dir)));
    tabs.forEach((t, k) => t.addEventListener('click', () => show(k, k > i ? 1 : -1)));
    sec.addEventListener('pointerenter', () => sec.classList.add('is-paused'));
    sec.addEventListener('pointerleave', () => sec.classList.remove('is-paused'));
    sec.addEventListener('focusin', () => sec.classList.add('is-paused'));
    sec.addEventListener('focusout', () => sec.classList.remove('is-paused'));
    sec.addEventListener('keydown', e => { if (e.key === 'ArrowRight') next(1); if (e.key === 'ArrowLeft') next(-1); });
    new IntersectionObserver(([e]) => { if (e.isIntersecting) restart(); else clearTimeout(timer); }).observe(sec);
  })();

  /* ---------------- service area map ---------------- */
  (function () {
    const svg = $('.map'), W = 800, H = 640;
    const C = { lat: 35.7796, lon: -78.6382 };
    const pxMi = 16.9, kLon = 69 * Math.cos(C.lat * Math.PI / 180);
    const P = (lat, lon) => [W / 2 + (lon - C.lon) * kLon * pxMi, H / 2 - (lat - C.lat) * 69 * pxMi];
    const towns = [
      ['Raleigh', 35.7796, -78.6382, 1], ['Cary', 35.7915, -78.7811], ['Apex', 35.7327, -78.8503], ['Morrisville', 35.8235, -78.8256],
      ['Holly Springs', 35.6513, -78.8336], ['Fuquay-Varina', 35.5843, -78.8000], ['Garner', 35.7113, -78.6142], ['Knightdale', 35.7877, -78.4806],
      ['Wendell', 35.7810, -78.3697], ['Wake Forest', 35.9799, -78.5097], ['Rolesville', 35.9232, -78.4575], ['Clayton', 35.6507, -78.4564]
    ];
    const miles = (a, b) => Math.hypot((a[1] - C.lat) * 69, (a[2] - C.lon) * kLon);
    // value noise for contours
    const seed = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
    const sm = t => t * t * (3 - 2 * t);
    const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi; const a = seed(xi, yi), b = seed(xi + 1, yi), c = seed(xi, yi + 1), d = seed(xi + 1, yi + 1); return lerp(lerp(a, b, sm(xf)), lerp(c, d, sm(xf)), sm(yf)); };
    const fbm = (x, y) => vn(x, y) * .55 + vn(x * 2.1, y * 2.1) * .28 + vn(x * 4.3, y * 4.3) * .17;
    const GX = 100, GY = 80, cw = W / GX, ch = H / GY, F = [];
    for (let j = 0; j <= GY; j++) { F[j] = []; for (let i = 0; i <= GX; i++) F[j][i] = fbm(i / 18, j / 18) * .85 + (1 - j / GY) * .25; }
    let contours = '';
    for (let L = .3, k = 0; L < .95; L += .035, k++) {
      let d = '';
      for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) {
        const v = [F[j][i], F[j][i + 1], F[j + 1][i + 1], F[j + 1][i]];
        const p = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
        const e = [];
        for (let s = 0; s < 4; s++) { const a = v[s], b = v[(s + 1) % 4]; if ((a < L) !== (b < L)) { const t = (L - a) / (b - a); const A = p[s], B = p[(s + 1) % 4]; e.push([(A[0] + (B[0] - A[0]) * t) * cw, (A[1] + (B[1] - A[1]) * t) * ch]); } }
        if (e.length >= 2) d += `M${e[0][0].toFixed(1)} ${e[0][1].toFixed(1)}L${e[1][0].toFixed(1)} ${e[1][1].toFixed(1)}`;
        if (e.length === 4) d += `M${e[2][0].toFixed(1)} ${e[2][1].toFixed(1)}L${e[3][0].toFixed(1)} ${e[3][1].toFixed(1)}`;
      }
      contours += `<path class="contour${k % 4 === 0 ? ' major' : ''}" d="${d}"/>`;
    }
    const pt = (lat, lon) => P(lat, lon).map(n => n.toFixed(1)).join(' ');
    // schematic river and lakes
    const river = `M${pt(36.03, -78.75)} C${pt(35.99, -78.62)} ${pt(35.93, -78.62)} ${pt(35.86, -78.57)} S${pt(35.74, -78.52)} ${pt(35.64, -78.40)} L${pt(35.58, -78.30)}`;
    const lake = `M${pt(36.035, -78.84)} C${pt(36.05, -78.80)} ${pt(36.02, -78.76)} ${pt(36.03, -78.72)} S${pt(36.0, -78.64)} ${pt(36.01, -78.58)} C${pt(36.0, -78.60)} ${pt(35.99, -78.66)} ${pt(36.005, -78.71)} S${pt(36.02, -78.80)} ${pt(36.035, -78.84)} Z`;
    const roads = [
      `M${pt(35.79, -78.64)} L${pt(35.80, -78.79)} L${pt(35.86, -78.95)} L${pt(35.95, -79.06)}`,
      `M${pt(35.77, -78.66)} L${pt(35.72, -78.83)} L${pt(35.62, -78.86)} L${pt(35.55, -78.85)}`,
      `M${pt(35.79, -78.62)} L${pt(35.80, -78.48)} L${pt(35.78, -78.30)} L${pt(35.76, -78.20)}`,
      `M${pt(35.80, -78.63)} L${pt(35.90, -78.56)} L${pt(35.99, -78.51)} L${pt(36.06, -78.48)}`,
      `M${pt(35.77, -78.63)} L${pt(35.70, -78.60)} L${pt(35.64, -78.46)} L${pt(35.58, -78.38)}`
    ];
    const [cx, cy] = P(C.lat, C.lon);
    const ticks = []; for (let x = 40; x < W; x += 40) ticks.push(`<line class="tick" x1="${x}" y1="0" x2="${x}" y2="${x % 200 === 0 ? 10 : 5}"/>`);
    for (let y = 40; y < H; y += 40) ticks.push(`<line class="tick" x1="0" y1="${y}" x2="${y % 200 === 0 ? 10 : 5}" y2="${y}"/>`);
    svg.innerHTML = `<defs><clipPath id="mc"><rect width="${W}" height="${H}"/></clipPath></defs>
      <g clip-path="url(#mc)">
        <g class="m-contours">${contours}</g>
        <path class="lake" d="${lake}"/>
        <path class="river" d="${river}"/>
        <g class="m-roads">${roads.map(d => `<path class="road" d="${d}"/>`).join('')}</g>
        <ellipse class="road" cx="${cx}" cy="${cy}" rx="${4.6 * pxMi}" ry="${4.1 * pxMi}"/>
        ${[10, 20].map(r => `<circle class="radius" cx="${cx}" cy="${cy}" r="${r * pxMi}"/><text class="radius-lbl" x="${cx + r * pxMi * .72 + 6}" y="${cy - r * pxMi * .72}">${r} mi</text>`).join('')}
        <circle class="pulse" cx="${cx}" cy="${cy}" r="10"/>
      </g>
      <rect class="frame" x=".5" y=".5" width="${W - 1}" height="${H - 1}"/>
      ${ticks.join('')}
      <text class="tick-lbl" x="${W - 12}" y="${H - 12}" text-anchor="end">N ↑  ·  0 — 5 mi</text>
      <line class="tick" x1="${W - 12 - 5 * pxMi}" y1="${H - 30}" x2="${W - 12}" y2="${H - 30}"/>
      <text class="tick-lbl" x="${P(35.995, -78.70)[0]}" y="${P(35.995, -78.70)[1] + 14}" text-anchor="middle">Falls Lake</text>
      <text class="tick-lbl" x="${P(35.86, -78.545)[0] + 8}" y="${P(35.86, -78.545)[1]}">Neuse River</text>
      <g class="m-towns">${towns.map(([n, la, lo, hq], k) => { const [x, y] = P(la, lo); const left = lo < -78.75 || n === 'Garner'; return `<g class="town${hq ? ' hq' : ''}" data-k="${k}" tabindex="0" role="listitem" aria-label="${n}"><circle cx="${x}" cy="${y}" r="${hq ? 7 : 5}"/><text x="${left ? x - 12 : x + 12}" y="${y + (hq ? 7 : 4)}" text-anchor="${left ? 'end' : 'start'}">${n}</text></g>`; }).join('')}</g>`;
    const list = $('.area__towns');
    list.innerHTML = towns.map(([n, la, lo, hq], k) => `<li data-k="${k}">${n}<span>${hq ? 'Base' : Math.round(miles([0, la, lo])) + ' mi'}</span></li>`).join('');
    const hl = (k, on) => { $$(`[data-k="${k}"]`).forEach(e => e.classList.toggle('is-hl', on)); };
    $$('[data-k]').forEach(e => { e.addEventListener('pointerenter', () => hl(e.dataset.k, true)); e.addEventListener('pointerleave', () => hl(e.dataset.k, false)); e.addEventListener('focus', () => hl(e.dataset.k, true)); e.addEventListener('blur', () => hl(e.dataset.k, false)); });
    if (!RM) {
      gsap.from('.m-contours path', { opacity: 0, duration: 1.6, stagger: .04, ease: 'power2.out', scrollTrigger: { trigger: svg, start: 'top 80%' } });
      gsap.from('.m-towns .town', { opacity: 0, y: 10, duration: .9, stagger: .06, ease: 'expo.out', scrollTrigger: { trigger: svg, start: 'top 70%' } });
      gsap.from('.radius', { scale: 0, transformOrigin: `${cx}px ${cy}px`, duration: 1.8, stagger: .2, ease: 'expo.out', scrollTrigger: { trigger: svg, start: 'top 70%' } });
    }
  })();

  /* ---------------- FAQ ---------------- */
  $$('.qa button').forEach(b => b.addEventListener('click', () => {
    const qa = b.closest('.qa'), open = !qa.classList.contains('is-open');
    $$('.qa.is-open').forEach(o => { if (o !== qa) { o.classList.remove('is-open'); $('button', o).setAttribute('aria-expanded', 'false'); } });
    qa.classList.toggle('is-open', open); b.setAttribute('aria-expanded', open);
    clearTimeout(window.__faqT); window.__faqT = setTimeout(() => ScrollTrigger.refresh(), 750);
  }));

  /* ---------------- estimate drawer + form ---------------- */
  (function () {
    const dr = $('#estimate'), panel = $('.drawer__panel', dr), form = $('form', dr), done = $('.done', dr);
    let lastFocus = null;
    const open = (svc) => {
      lastFocus = document.activeElement;
      if (!done.hidden) { done.hidden = true; form.hidden = false; form.reset(); $$('.field', form).forEach(f => f.classList.remove('is-bad')); $$('.err', form).forEach(e => e.textContent = ''); $('.urgent-note').hidden = true; }
      if (svc) { const r = form.querySelector(`input[name=service][value="${svc}"]`); if (r) r.checked = true; }
      dr.hidden = false; lenis && lenis.stop(); document.documentElement.style.overflow = 'hidden';
      requestAnimationFrame(() => requestAnimationFrame(() => dr.classList.add('is-open')));
      setTimeout(() => (form.querySelector('input[name=service]:checked') ? $('#f-name') : form.querySelector('input[name=service]')).focus({ preventScroll: true }), 500);
      if (menu.classList.contains('is-open')) setMenu(false);
    };
    const close = () => {
      dr.classList.remove('is-open');
      setTimeout(() => { dr.hidden = true; document.documentElement.style.overflow = ''; lenis && lenis.start(); lastFocus && lastFocus.focus({ preventScroll: true }); }, 800);
    };
    $$('[data-estimate]').forEach(b => b.addEventListener('click', () => open(b.dataset.service)));
    $$('[data-close]', dr).forEach(b => b.addEventListener('click', close));
    dr.addEventListener('keydown', e => {
      if (e.key === 'Escape') close();
      if (e.key === 'Tab') {
        const f = $$('button,input,textarea,a[href]', panel).filter(el => !el.closest('[hidden]') && el.offsetParent !== null);
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    form.addEventListener('change', e => { if (e.target.name === 'urgent') $('.urgent-note').hidden = e.target.value !== 'Yes'; });
    const phoneIn = $('#f-phone');
    phoneIn.addEventListener('input', () => {
      let d = phoneIn.value.replace(/\D/g, ''); if (d.length === 11 && d[0] === '1') d = d.slice(1); d = d.slice(0, 10);
      phoneIn.value = d.length > 6 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : d.length > 3 ? `(${d.slice(0, 3)}) ${d.slice(3)}` : d;
    });
    $('#f-zip').addEventListener('input', e => e.target.value = e.target.value.replace(/\D/g, '').slice(0, 5));
    const rules = {
      service: v => v ? '' : 'Choose a service — or “Not sure yet”.',
      name: v => v.trim().length >= 2 ? '' : 'Please enter your name.',
      phone: v => v.replace(/\D/g, '').length === 10 ? '' : 'Enter a 10-digit US phone number.',
      email: v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? '' : 'Enter a valid email address.',
      address: v => v.trim().length >= 5 ? '' : 'Enter the property’s street address.',
      zip: v => /^\d{5}$/.test(v) ? '' : '5-digit ZIP.'
    };
    let tried = false;
    const check = (name) => {
      const val = name === 'service' ? (form.querySelector('input[name=service]:checked') || {}).value || '' : form.elements[name].value;
      const msg = rules[name](val);
      const err = form.querySelector(`[data-err=${name}]`); err.textContent = msg;
      if (name !== 'service') { const f = form.elements[name].closest('.field'); f.classList.toggle('is-bad', !!msg); form.elements[name].setAttribute('aria-invalid', !!msg); if (msg) form.elements[name].setAttribute('aria-describedby', err.id || (err.id = 'e-' + name)); }
      return !msg;
    };
    Object.keys(rules).forEach(n => { if (n !== 'service') form.elements[n].addEventListener('blur', () => { if (tried || form.elements[n].value) check(n); }); });
    form.addEventListener('change', e => { if (tried && e.target.name === 'service') check('service'); });
    form.addEventListener('submit', e => {
      e.preventDefault(); tried = true;
      const bad = Object.keys(rules).filter(n => !check(n));
      const st = $('.form__status', form);
      if (bad.length) {
        st.textContent = `Please check ${bad.length} field${bad.length > 1 ? 's' : ''}.`;
        const firstBad = bad[0] === 'service' ? form.querySelector('input[name=service]') : form.elements[bad[0]];
        firstBad.focus();
        if (!RM) gsap.fromTo(form.querySelector('[type=submit]'), { x: -6 }, { x: 0, duration: .5, ease: 'elastic.out(1,.3)' });
        return;
      }
      st.textContent = '';
      const btn = form.querySelector('[type=submit]'); const lbl = $('span', btn); btn.disabled = true; lbl.textContent = 'Sending…';
      setTimeout(() => {
        btn.disabled = false; lbl.textContent = 'Send request';
        const fd = new FormData(form);
        $('.done__name', done).textContent = fd.get('name').trim().split(' ')[0];
        $('.done__sum', done).textContent = `${fd.get('service')} · ${fd.get('address').trim()}, ${fd.get('zip')} · ${fd.get('phone')}${fd.get('urgent') === 'Yes' ? ' · Marked urgent' : ''}`;
        form.hidden = true; done.hidden = false; panel.scrollTop = 0; done.focus();
        tried = false;
      }, 900);
    });
  })();

  /* refresh after images settle */
  addEventListener('load', () => ScrollTrigger.refresh());
})();
