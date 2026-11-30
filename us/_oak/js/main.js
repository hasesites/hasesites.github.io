/* OAKLINE — motion that measures twice and cuts once. */
(() => {
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FINE = matchMedia('(hover:hover) and (pointer:fine)').matches;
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

  /* nav: takes the tone of the section beneath it */
  const nav = $('[data-nav]'), menu = $('#menu'), menuBtn = $('.nav__menu'), dock = $('.dock');
  let lastY = 0, ticking = false;
  function navUpdate() {
    ticking = false;
    const y = scrollY, open = menu.classList.contains('is-open');
    nav.classList.toggle('is-solid', y > innerHeight * .7 && !open);
    nav.classList.toggle('is-hidden', !open && y > innerHeight && y > lastY + 4);
    if (y < lastY - 4) nav.classList.remove('is-hidden');
    lastY = y;
    const under = document.elementsFromPoint(innerWidth / 2, 36).map(e => e.closest('section,footer')).find(Boolean);
    nav.classList.toggle('is-light', !open && !!under && under.dataset.tone !== 'dark');
    const c = document.getElementById('contact').getBoundingClientRect();
    dock.classList.toggle('is-on', !open && y > innerHeight * .8 && c.top > innerHeight * .6 && document.getElementById('estimate').hidden);
    let act = null;
    ['services', 'approach', 'work', 'area'].forEach(id => { const r = document.getElementById(id).getBoundingClientRect(); if (r.top < innerHeight * .45 && r.bottom > innerHeight * .45) act = id; });
    $$('.nav__links a').forEach(a => a.classList.toggle('is-active', a.getAttribute('href') === '#' + act));
  }
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(navUpdate); } }, { passive: true });
  navUpdate();
  function setMenu(open) {
    menuBtn.setAttribute('aria-expanded', open);
    if (open) { menu.hidden = false; requestAnimationFrame(() => menu.classList.add('is-open')); lenis && lenis.stop(); }
    else { menu.classList.remove('is-open'); setTimeout(() => { if (!menu.classList.contains('is-open')) menu.hidden = true; }, 700); lenis && lenis.start(); }
    navUpdate();
  }
  menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
  addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('is-open')) { setMenu(false); menuBtn.focus(); } });
  $$('[data-link]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    if (menu.classList.contains('is-open')) setMenu(false);
    go(document.querySelector(a.getAttribute('href')));
  }));

  /* manifesto: split the lead into words so it can be read in */
  const lead = $('.mani__lead');
  [...lead.childNodes].forEach(n => {
    if (n.nodeType !== 3) return;
    const frag = document.createDocumentFragment();
    n.textContent.split(/(\s+)/).forEach(t => {
      if (!t) return;
      if (/^\s+$/.test(t)) frag.append(t);
      else { const s = document.createElement('span'); s.className = 'w'; s.textContent = t; frag.append(s); }
    });
    n.replaceWith(frag);
  });
  const words = $$('.w', lead), chips = $$('.chip', lead);

  /* service area map — built before any ScrollTrigger measures the page */
  (function () {
    const A = window.OAK_AREA;            // Lead Scout: the company's own town and real nearby towns
    if (A && !A.towns) { const f = $('.area__map'); if (f) f.remove(); $('.area__towns').innerHTML = ''; return; }
    const svg = $('.map'), W = 640, H = 560, C = A ? { lat: A.lat, lon: A.lon } : { lat: 35.7796, lon: -78.6382 };
    const pxMi = A ? A.pxMi : 13.2, kLon = 69 * Math.cos(C.lat * Math.PI / 180);
    const P = (lat, lon) => [W / 2 + (lon - C.lon) * kLon * pxMi, H / 2 - (lat - C.lat) * 69 * pxMi];
    const towns = A ? A.towns : [['Raleigh', 35.7796, -78.6382, 1], ['Cary', 35.7915, -78.7811], ['Apex', 35.7327, -78.8503], ['Morrisville', 35.8235, -78.8256], ['Holly Springs', 35.6513, -78.8336], ['Fuquay-Varina', 35.5843, -78.8], ['Garner', 35.7113, -78.6142], ['Knightdale', 35.7877, -78.4806], ['Wendell', 35.781, -78.3697], ['Wake Forest', 35.9799, -78.5097], ['Rolesville', 35.9232, -78.4575], ['Clayton', 35.6507, -78.4564]];
    const miles = (la, lo) => Math.round(Math.hypot((la - C.lat) * 69, (lo - C.lon) * kLon));
    const pt = (la, lo) => P(la, lo).map(n => n.toFixed(1)).join(' ');
    const river = `M${pt(36.03, -78.75)} C${pt(35.99, -78.62)} ${pt(35.93, -78.62)} ${pt(35.86, -78.57)} S${pt(35.74, -78.52)} ${pt(35.64, -78.40)} L${pt(35.56, -78.28)}`;
    const [cx, cy] = P(C.lat, C.lon);
    let grid = '<g class="grid">';
    for (let x = 0; x <= W; x += 80) grid += `<line x1="${x}" y1="0" x2="${x}" y2="${H}"/>`;
    for (let y = 0; y <= H; y += 80) grid += `<line x1="0" y1="${y}" x2="${W}" y2="${y}"/>`;
    svg.innerHTML = grid + '</g>' + (A ? '' : `<path class="water" d="${river}"/>`) + `<circle class="ring" cx="${cx}" cy="${cy}" r="${(A ? A.ring : 20) * pxMi}"/><circle class="pulse" cx="${cx}" cy="${cy}" r="6"/>` +
      towns.map(([n, la, lo, hq], k) => { const [x, y] = P(la, lo); const left = A ? lo < C.lon - 0.02 : (lo < -78.76 || n === 'Garner'); return `<g class="town${hq ? ' hq' : ''}" data-k="${k}"><circle cx="${x}" cy="${y}" r="${hq ? 6 : 3.5}"/><text x="${left ? x - 10 : x + 10}" y="${y + (hq ? 6 : 4)}" text-anchor="${left ? 'end' : 'start'}">${n}</text></g>`; }).join('');
    $('.area__towns').innerHTML = towns.map(([n, la, lo, hq], k) => `<li data-k="${k}">${n}<span>${hq ? 'Base' : miles(la, lo) + ' mi'}</span></li>`).join('');
    const hl = (k, on) => $$(`[data-k="${k}"]`).forEach(e => e.classList.toggle('is-hl', on));
    $$('[data-k]').forEach(e => { e.addEventListener('pointerenter', () => hl(e.dataset.k, true)); e.addEventListener('pointerleave', () => hl(e.dataset.k, false)); });
  })();

  /* the reticle sits on the climber, wherever object-fit puts him */
  const scaleSec = $('.scale'), scaleImg = $('.scale__media img'), ret = $('.reticle');
  function placeReticle() {
    const W = scaleSec.clientWidth, H = scaleSec.clientHeight, iw = 16, ih = 9;
    const s = Math.max(W / iw, H / ih), dw = iw * s, dh = ih * s;
    const ox = (W - dw) * .55, oy = (H - dh) * .43;
    ret.style.left = (ox + dw * .548) + 'px';
    ret.style.top = (oy + dh * .44) + 'px';
  }
  placeReticle(); addEventListener('resize', placeReticle);

  /* work: horizontal film strip on desktop, stacked elsewhere */
  const work = $('.work'), track = $('.work__track');
  const HORIZ = !RM && matchMedia('(min-width:1024px)').matches;
  if (HORIZ) work.classList.remove('is-stack');

  if (RM) {
    $$('[data-in],[data-reveal]').forEach(e => { e.style.opacity = 1; e.style.transform = 'none'; });
    words.forEach(w => w.style.opacity = 1);
    $('.sheet').classList.add('is-in');
  } else {
    /* hero entrance */
    gsap.set('.hero__title .l>span', { yPercent: 110 });
    gsap.timeline({ defaults: { ease: E } })
      .fromTo('.hero__media img', { scale: 1.14 }, { scale: 1, duration: 3.2, ease: 'power2.out' })
      .to('.hero__title .l>span', { yPercent: 0, duration: 1.5, stagger: .11 }, .35)
      .to('.hero [data-in]', { opacity: 1, y: 0, duration: 1.3, stagger: .1 }, .95);
    gsap.to('.hero__media', { yPercent: 9, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('.hero__title', { y: -90, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('.hero__title, .hero__aside', { opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: '35% top', end: '85% top', scrub: true } });

    /* hero depth: the photo and the type sit at different distances */
    if (FINE) {
      const hero = $('.hero'), mx = gsap.quickTo('.hero__media img', 'x', { duration: 1.6, ease: 'power3' }), my = gsap.quickTo('.hero__media img', 'y', { duration: 1.6, ease: 'power3' });
      const tx = gsap.quickTo('.hero__title', 'x', { duration: 1.8, ease: 'power3' });
      hero.addEventListener('pointermove', e => {
        const nx = e.clientX / innerWidth - .5, ny = e.clientY / innerHeight - .5;
        mx(nx * -26); my(ny * -16); tx(nx * 10);
      });
    }

    /* reveals */
    ScrollTrigger.batch('[data-reveal]', {
      start: 'top 88%', once: true,
      onEnter: els => gsap.to(els, { opacity: 1, y: 0, duration: 1.3, stagger: .08, ease: E })
    });
    $$('[data-plate]').forEach(p => {
      gsap.to(p, { clipPath: 'inset(0% 0 0 0)', duration: 1.6, ease: 'power3.inOut', scrollTrigger: { trigger: p, start: 'top 85%', once: true } });
      gsap.fromTo($('img', p), { scale: 1.14 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: p, start: 'top bottom', end: 'bottom top', scrub: true } });
    });

    /* manifesto: read in word by word, photographs open as they're named */
    gsap.set(chips, { width: 0 });
    ScrollTrigger.create({
      trigger: lead, start: 'top 78%', end: 'bottom 45%', scrub: true,
      onUpdate: self => {
        const n = words.length, p = self.progress * (n + 4);
        words.forEach((w, i) => w.style.opacity = Math.max(.13, Math.min(1, p - i)).toFixed(2));
      }
    });
    chips.forEach(c => gsap.to(c, { width: '1.7em', duration: 1.1, ease: E, scrollTrigger: { trigger: c, start: 'top 70%', once: true } }));

    /* scale band */
    gsap.fromTo('.scale__media,.reticle', { y: -60 }, { y: 60, ease: 'none', scrollTrigger: { trigger: '.scale', start: 'top bottom', end: 'bottom top', scrub: true } });
    const circ = $('.reticle circle'), ticks = $('.reticle path');
    gsap.set(circ, { strokeDasharray: 290, strokeDashoffset: 290 });
    gsap.timeline({ scrollTrigger: { trigger: '.scale', start: 'top 45%', once: true } })
      .fromTo('.reticle svg', { scale: 2.2, opacity: 0 }, { scale: 1, opacity: 1, duration: 1.4, ease: E })
      .to(circ, { strokeDashoffset: 0, duration: 1.4, ease: 'power2.inOut' }, 0)
      .from(ticks, { opacity: 0, duration: .6 }, .8)
      .from('.reticle__label', { opacity: 0, x: -12, duration: .9, ease: E }, 1);
    gsap.from('.scale__quote p', { y: 60, opacity: 0, duration: 1.4, ease: E, scrollTrigger: { trigger: '.scale__quote', start: 'top 88%', once: true } });

    /* approach: the rope pays out as the steps descend */
    const rope = $('.appr__rope path'), stepsEl = $('.appr__steps');
    const drawRope = () => {
      if (getComputedStyle(rope.parentNode).display === 'none') return;
      const b = stepsEl.getBoundingClientRect();
      const pts = $$('.step', stepsEl).map(st => [st.offsetLeft, st.offsetTop]);
      let d = `M${-b.left} ${pts[0][1] - 40} C ${pts[0][0] * .5 - b.left * .5} ${pts[0][1] - 40} ${pts[0][0] - 60} ${pts[0][1]} ${pts[0][0]} ${pts[0][1]}`;
      for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], sag = 46; d += ` C ${x0 + (x1 - x0) * .35} ${y0 + sag} ${x0 + (x1 - x0) * .7} ${y1 + sag * .6} ${x1} ${y1}`; }
      const [xl, yl] = pts[pts.length - 1]; d += ` C ${xl + 80} ${yl + 30} ${b.width} ${yl + 60} ${innerWidth - b.left} ${yl + 70}`;
      rope.setAttribute('d', d);
      const L = rope.getTotalLength(); rope.style.strokeDasharray = L; return L;
    };
    drawRope();
    const ropeST = ScrollTrigger.create({ trigger: stepsEl, start: 'top 75%', end: 'bottom 65%', scrub: true, onRefresh: drawRope,
      onUpdate: self => { const L = parseFloat(rope.style.strokeDasharray) || 0; rope.style.strokeDashoffset = L * (1 - self.progress); } });
    rope.style.strokeDashoffset = rope.style.strokeDasharray;

    /* work */
    if (HORIZ) {
      const dist = () => track.scrollWidth - innerWidth;
      const strip = gsap.to(track, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: work, start: 'top top', end: () => '+=' + dist(), pin: '.work__pin', scrub: 1, invalidateOnRefresh: true, anticipatePin: 1 } });
      $$('.shot__img img').forEach(img => gsap.fromTo(img, { xPercent: -6 }, { xPercent: 6, ease: 'none', scrollTrigger: { trigger: img.parentNode, containerAnimation: strip, start: 'left right', end: 'right left', scrub: true } }));
      gsap.from('.work__title', { y: 50, opacity: 0, duration: 1.3, ease: E, scrollTrigger: { trigger: work, start: 'top 70%', once: true } });
    } else {
      $$('.shot__img').forEach(f => gsap.from(f, { clipPath: 'inset(100% 0 0 0)', duration: 1.5, ease: 'power3.inOut', scrollTrigger: { trigger: f, start: 'top 88%', once: true } }));
      gsap.from('.work__title', { y: 40, opacity: 0, duration: 1.3, ease: E, scrollTrigger: { trigger: '.work__title', start: 'top 88%', once: true } });
    }

    /* the estimate sheet settles onto the page and ticks itself off */
    const sheet = $('.sheet');
    gsap.fromTo(sheet, { rotation: 5, y: 120 }, { rotation: -1.6, y: 0, ease: 'none', scrollTrigger: { trigger: '.trust', start: 'top bottom', end: 'center center', scrub: 1 } });
    ScrollTrigger.create({ trigger: sheet, start: 'top 60%', once: true, onEnter: () => {
      sheet.classList.add('is-in');
      $$('.is-check dd', sheet).forEach((d, i) => d.style.setProperty('--d', (i * .14) + 's'));
    } });

    /* trust: counted, not claimed */
    $$('[data-count]').forEach(el => {
      const n = +el.dataset.count; if (!n) return;
      const o = { v: 0 };
      gsap.to(o, { v: n, duration: 1.6, ease: 'power2.out', onUpdate: () => el.textContent = Math.round(o.v), scrollTrigger: { trigger: el, start: 'top 85%', once: true } });
    });

    /* map pins drop in */
    gsap.from('.map .town', { opacity: 0, y: -10, duration: .8, stagger: .05, ease: E, scrollTrigger: { trigger: '.map', start: 'top 75%', once: true } });
    gsap.from('.map .ring', { scale: .6, opacity: 0, transformOrigin: '50% 50%', duration: 1.6, ease: E, scrollTrigger: { trigger: '.map', start: 'top 75%', once: true } });

    /* final call */
    gsap.set('.cta__title .l>span', { yPercent: 110 });
    gsap.to('.cta__title .l>span', { yPercent: 0, duration: 1.5, stagger: .12, ease: E, scrollTrigger: { trigger: '.cta__title', start: 'top 85%', once: true } });
    gsap.fromTo('.cta__media', { yPercent: -6 }, { yPercent: 4, ease: 'none', scrollTrigger: { trigger: '.cta', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.from('.foot__word', { yPercent: 40, ease: 'none', scrollTrigger: { trigger: '.foot', start: 'top bottom', end: 'bottom bottom', scrub: true } });
  }

  /* services: a photograph follows the pointer down the index */
  (function () {
    const fl = $('.svc-float'), list = $('.svcs__list'), sec = $('.svcs');
    if (!FINE || !fl) return;
    fl.innerHTML = $$('.svc__fig img').map(i => `<img src="${i.currentSrc || i.src}" alt="">`).join('');
    const imgs = $$('img', fl);
    $$('.svc__fig img').forEach((i, k) => i.addEventListener('load', () => { imgs[k].src = i.currentSrc || i.src; }, { once: true }));
    const qx = gsap.quickTo(fl, 'x', { duration: RM ? .01 : .7, ease: 'power3' }), qy = gsap.quickTo(fl, 'y', { duration: RM ? .01 : .7, ease: 'power3' });
    const qr = gsap.quickTo(fl, 'rotation', { duration: .9, ease: 'power3' });
    let px = 0, rt = 0;
    list.addEventListener('pointermove', e => {
      const r = sec.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      const body = $('.svc__body', list).getBoundingClientRect().left - r.left;
      qx(Math.min(x + 36, body - fl.offsetWidth - 28)); qy(y - fl.offsetHeight * .5); qr(Math.max(-6, Math.min(6, (e.clientX - px) * .4))); px = e.clientX;
      clearTimeout(rt); rt = setTimeout(() => qr(0), 140);
      const li = e.target.closest('.svc');
      if (li) imgs.forEach((m, k) => m.classList.toggle('is-on', k === +li.dataset.i));
    });
    list.addEventListener('pointerenter', () => fl.classList.add('is-on'));
    list.addEventListener('pointerleave', () => { fl.classList.remove('is-on'); imgs.forEach(m => m.classList.remove('is-on')); });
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
      const btn = form.querySelector('[type=submit]'), lbl = $('span', btn); btn.disabled = true; lbl.textContent = 'Sending…';
      setTimeout(() => {
        btn.disabled = false; lbl.textContent = 'Send request';
        const fd = new FormData(form);
        $('.done__name').textContent = fd.get('name').trim().split(' ')[0];
        $('.done__sum').textContent = `${fd.get('service')} · ${fd.get('address').trim()}, ${fd.get('zip')} · ${fd.get('phone')}${fd.get('urgent') === 'Yes' ? ' · Marked urgent' : ''}`;
        form.hidden = true; done.hidden = false; panel.scrollTop = 0; done.focus(); tried = false;
      }, 800);
    });
  })();

  /* footer wordmark fills the width exactly */
  const fw = $('.foot__word');
  const fit = () => { fw.style.fontSize = '100px'; fw.style.fontSize = (100 * fw.parentNode.clientWidth * .97 / fw.offsetWidth).toFixed(2) + 'px'; };
  fit(); addEventListener('resize', fit); document.fonts && document.fonts.ready.then(fit);

  addEventListener('load', () => { placeReticle(); ScrollTrigger.refresh(); });
})();
