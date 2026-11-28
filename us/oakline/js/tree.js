/* OAKLINE — procedural oak. Crown → structure → roots → defects → care, driven by scroll. */
import * as THREE from '../vendor/three.module.min.js';

const sec = document.querySelector('.structure');
const canvas = document.querySelector('.structure__gl');
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SMALL = innerWidth < 820 || (navigator.hardwareConcurrency || 8) <= 4;

function glOK() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
}
if (!glOK()) { document.documentElement.classList.add('no-gl'); }
else init();

function init() {
  /* ---------- seeded random ---------- */
  let s = 20261129;
  const rnd = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const rr = (a, b) => a + rnd() * (b - a);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const UP = V(0, 1, 0);

  /* ---------- grow the tree (data only) ---------- */
  const MAXGEN = SMALL ? 5 : 6;
  const LEAFN = SMALL ? 18 : 32;
  const segs = [];      // tapered segments {a,b,r0,r1,gen,order,bid}
  const leaves = [];    // {p,q,s,order,bid}
  const branches = [];  // {id,parent,gen,kids:[],segs:[],leaves:[],mid}
  const defects = [];   // {id,type,mid}
  const TYPES = [['Deadwood', 'remove at the collar'], ['Crossing limb', 'reduce before it rubs'], ['Heavy end weight', 'reduction cut'], ['Weak union', 'subordinate one stem'], ['Deadwood', 'remove at the collar'], ['Over-extended limb', 'shorten to a lateral']];

  function perp(d) { const a = Math.abs(d.y) < .9 ? UP : V(1, 0, 0); return new THREE.Vector3().crossVectors(d, a).normalize(); }

  function grow(pos, dir, len, rad, gen, order, parent, azimuth) {
    const br = { id: branches.length, parent, gen, kids: [], segs: [], leaves: [], mid: null };
    branches.push(br); if (parent >= 0) branches[parent].kids.push(br.id);
    const nSeg = gen < 2 ? 4 : 3;
    let p = pos.clone(), d = dir.clone();
    const taper = gen === 0 ? .62 : .58;
    const pts = [];
    for (let i = 0; i < nSeg; i++) {
      d.add(V(rr(-.16, .16), rr(-.08, .16) + (gen > 1 ? .06 : .02), rr(-.16, .16))).normalize();
      if (gen > 2) d.y -= .03 * (1 - Math.abs(d.y)); // outer limbs settle under their own weight
      d.normalize();
      const np = p.clone().addScaledVector(d, len / nSeg);
      const r0 = rad * (1 - (1 - taper) * i / nSeg), r1 = rad * (1 - (1 - taper) * (i + 1) / nSeg);
      br.segs.push(segs.length);
      segs.push({ a: p.clone(), b: np.clone(), r0, r1, gen, order: order + i / nSeg, bid: br.id, defect: -1 });
      if (i === 1) br.mid = np.clone();
      pts.push(np.clone());
      if (gen >= MAXGEN - 1 && i > 0) addCluster(np, d, order + i / nSeg, br, LEAFN >> 2, .35);
      p = np;
    }
    const endR = rad * taper;
    if (gen >= MAXGEN || endR < .012) { addCluster(p, d, order + 1, br, LEAFN, .55); return; }
    const kids = gen === 0 ? (SMALL ? 5 : 6) : (rnd() < .45 ? 3 : 2);
    let az = azimuth ?? rr(0, Math.PI * 2);
    for (let k = 0; k < kids; k++) {
      az += 2.39996; // golden angle spreads the limbs around the stem
      const t = gen === 0 ? rr(.55, 1) : rr(.6, 1);
      const idx = Math.min(pts.length - 1, Math.floor(t * pts.length));
      const start = idx === 0 ? pos.clone().lerp(pts[0], t * pts.length) : pts[idx - 1].clone().lerp(pts[idx], (t * pts.length) % 1);
      const side = perp(d).applyAxisAngle(d, az);
      const spread = gen === 0 ? rr(.75, 1.05) : rr(.45, .85);
      const cd = d.clone().multiplyScalar(Math.cos(spread)).addScaledVector(side, Math.sin(spread)).normalize();
      if (gen === 0) cd.y = Math.max(cd.y, .35);
      const cl = len * (gen === 0 ? rr(.78, .95) : rr(.66, .82));
      const cr = endR * (gen === 0 ? rr(.62, .74) : rr(.62, .78));
      grow(start, cd, cl, cr, gen + 1, order + 1 + t * .3, br.id, rr(0, 6.28));
    }
    // the leader keeps going a little on young branches
    if (gen > 0 && gen < MAXGEN - 1 && rnd() < .5) grow(p, d, len * .55, endR * .8, gen + 1, order + 1, br.id);
  }

  function addCluster(p, d, order, br, n, spread) {
    for (let i = 0; i < n; i++) {
      const o = V(rr(-1, 1), rr(-.5, 1), rr(-1, 1)).normalize().multiplyScalar(Math.pow(rnd(), .6) * spread);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rr(0, 6.28), rr(0, 6.28), rr(0, 6.28)));
      br.leaves.push(leaves.length);
      leaves.push({ p: p.clone().add(o).addScaledVector(d, .1), q, s: rr(.7, 1.15), order, bid: br.id, defect: -1, dead: false });
    }
  }

  // trunk: slight lean, flared base
  grow(V(0, 0, 0), V(.06, 1, .02).normalize(), 3.4, .36, 0, 0, -1, .3);

  // pick defects: gen 2–3 limbs, spread around the crown so labels never stack
  (function pickDefects() {
    const cands = branches.filter(b => (b.gen === 2 || b.gen === 3) && b.mid).map(b => ({ b, az: Math.atan2(b.mid.z, b.mid.x), y: b.mid.y }));
    cands.sort(() => rnd() - .5);
    const chosen = [];
    for (const c of cands) {
      if (chosen.length >= (SMALL ? 4 : 6)) break;
      if (chosen.every(o => Math.hypot(Math.atan2(Math.sin(o.az - c.az), Math.cos(o.az - c.az)) * 1.6, (o.y - c.y) * .6) > 1.1)) chosen.push(c);
    }
    chosen.forEach((c, k) => {
      const type = k % TYPES.length, dead = type === 0 || type === 4;
      defects.push({ id: k, type, mid: c.b.mid.clone() });
      const stack = [c.b.id];
      while (stack.length) {
        const b = branches[stack.pop()];
        b.segs.forEach(i => segs[i].defect = k);
        b.leaves.forEach(i => { leaves[i].defect = k; leaves[i].dead = dead; });
        stack.push(...b.kids);
      }
    });
  })();

  // roots
  const roots = [];
  function root(pos, dir, len, rad, gen, order) {
    let p = pos.clone(), d = dir.clone();
    for (let i = 0; i < 3; i++) {
      d.add(V(rr(-.25, .25), rr(-.12, .04) - .03 * gen, rr(-.25, .25))).normalize();
      const np = p.clone().addScaledVector(d, len / 3);
      if (np.y > -.04) np.y = -.04 - rnd() * .05;
      roots.push({ a: p.clone(), b: np.clone(), r0: rad * (1 - .45 * i / 3), r1: rad * (1 - .45 * (i + 1) / 3), order: order + i / 3 });
      p = np;
    }
    if (gen >= (SMALL ? 3 : 4)) return;
    const kids = rnd() < .5 ? 2 : 3;
    for (let k = 0; k < kids; k++) {
      const side = perp(d).applyAxisAngle(d, rr(0, 6.28));
      const cd = d.clone().addScaledVector(side, rr(.4, .9)).normalize();
      root(p, cd, len * rr(.6, .8), rad * .55, gen + 1, order + 1);
    }
  }
  const RN = SMALL ? 6 : 8;
  for (let i = 0; i < RN; i++) {
    const a = i / RN * Math.PI * 2 + rr(-.2, .2);
    root(V(Math.cos(a) * .2, .1, Math.sin(a) * .2), V(Math.cos(a), rr(-.35, -.15), Math.sin(a)).normalize(), rr(2.4, 3.4), .2, 0, 0);
  }
  // sinker roots
  for (let i = 0; i < 3; i++) root(V(rr(-.1, .1), 0, rr(-.1, .1)), V(rr(-.3, .3), -1, rr(-.3, .3)).normalize(), 1.6, .14, 1, 0);

  const maxOrder = Math.max(...segs.map(s => s.order)) + 1;
  const maxROrder = Math.max(...roots.map(s => s.order)) + 1;
  const bbox = new THREE.Box3(); leaves.forEach(l => bbox.expandByPoint(l.p)); segs.forEach(s => bbox.expandByPoint(s.b));
  const height = bbox.max.y;
  let canopyR = 0; leaves.forEach(l => canopyR = Math.max(canopyR, Math.hypot(l.p.x, l.p.z)));
  canopyR *= .92;

  /* ---------- three.js scene ---------- */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !SMALL, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, SMALL ? 1.5 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.3;
  renderer.shadowMap.enabled = !SMALL;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x060b08, .028);
  const camera = new THREE.PerspectiveCamera(30, 1, .1, 120);

  scene.add(new THREE.HemisphereLight(0xeee6c8, 0x1a2a1c, 1.7));
  const key = new THREE.DirectionalLight(0xffdfaa, 3.4);
  key.position.set(6, 12, 5); key.castShadow = !SMALL;
  key.shadow.mapSize.set(1024, 1024); key.shadow.camera.left = key.shadow.camera.bottom = -9; key.shadow.camera.right = key.shadow.camera.top = 9; key.shadow.camera.far = 40; key.shadow.bias = -.0006; key.shadow.radius = 4;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xb8d4b0, 2.2); rim.position.set(-7, 5, -8); scene.add(rim);
  const under = new THREE.PointLight(0xd4b483, 0, 14, 1.6); under.position.set(0, -2.2, 0); scene.add(under);

  // branches
  const cyl = new THREE.CylinderGeometry(.87, 1, 1, SMALL ? 6 : 8, 1, false); cyl.translate(0, .5, 0);
  const barkMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .92, metalness: 0 });
  const bMesh = new THREE.InstancedMesh(cyl, barkMat, segs.length);
  bMesh.castShadow = true; bMesh.receiveShadow = true;
  const cBark = new THREE.Color(0x5a5140), cBarkHi = new THREE.Color(0x6e6450), cDef = new THREE.Color(0xffd79a), cDim = new THREE.Color(0x26241c), cDead = new THREE.Color(0x6a5a44);
  segs.forEach((sg, i) => { sg.dir = sg.b.clone().sub(sg.a); sg.len = sg.dir.length(); sg.dir.normalize(); sg.q = new THREE.Quaternion().setFromUnitVectors(UP, sg.dir); bMesh.setColorAt(i, (sg.defect >= 0 && (defects[sg.defect].type === 0 || defects[sg.defect].type === 4)) ? cDead : (sg.gen < 2 ? cBark : cBarkHi)); });
  scene.add(bMesh);
  const jointIdx = segs.map((sg, i) => sg.gen <= 2 ? i : -1).filter(i => i >= 0);
  const jMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ color: 0x5a5140, roughness: .92 }), jointIdx.length);
  jMesh.castShadow = true; scene.add(jMesh);

  // roots
  const rootMat = new THREE.MeshStandardMaterial({ color: 0x6b5638, roughness: .85, emissive: 0x3a2a14, emissiveIntensity: .0, transparent: true, opacity: 1 });
  const rMesh = new THREE.InstancedMesh(cyl, rootMat, roots.length);
  roots.forEach(sg => { sg.dir = sg.b.clone().sub(sg.a); sg.len = sg.dir.length(); sg.dir.normalize(); sg.q = new THREE.Quaternion().setFromUnitVectors(UP, sg.dir); });
  scene.add(rMesh);

  // leaves
  const shape = new THREE.Shape();
  shape.moveTo(0, 0); shape.bezierCurveTo(.065, .05, .075, .14, 0, .22); shape.bezierCurveTo(-.075, .14, -.065, .05, 0, 0);
  const leafGeo = new THREE.ShapeGeometry(shape, 3); leafGeo.translate(0, -.02, 0);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: .75 });
  const lMesh = new THREE.InstancedMesh(leafGeo, leafMat, leaves.length);
  lMesh.castShadow = !SMALL;
  const leafCols = [0x4f6e36, 0x5f7f3e, 0x728f48, 0x7d8456, 0x46632f, 0x96985c].map(c => new THREE.Color(c));
  leaves.forEach((l, i) => { const c = leafCols[Math.floor(rnd() * leafCols.length)].clone(); if (rnd() < .05) c.set(0xb8925a); c.offsetHSL(0, 0, rr(-.04, .05)); lMesh.setColorAt(i, c); });
  scene.add(lMesh);

  // ground: soft disc + drip line
  const gtex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, '#fff'); gr.addColorStop(.35, '#b3b3b3'); gr.addColorStop(.7, '#333'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); })();
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x15261b, roughness: 1, transparent: true, alphaMap: gtex, depthWrite: false });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(canopyR * 1.7, 72), groundMat);
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const soilMat = new THREE.MeshBasicMaterial({ color: 0x0b140e, transparent: true, opacity: .85, depthWrite: false, side: THREE.DoubleSide, alphaMap: gtex });
  const soil = new THREE.Mesh(new THREE.CircleGeometry(canopyR * 1.7, 72), soilMat); soil.rotation.x = -Math.PI / 2; soil.position.y = -.005; scene.add(soil);
  const dripMat = new THREE.MeshBasicMaterial({ color: 0xd4b483, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const drip = new THREE.Mesh(new THREE.RingGeometry(canopyR - .02, canopyR + .02, 128), dripMat); drip.rotation.x = -Math.PI / 2; drip.position.y = .02; scene.add(drip);
  // grade grid that appears in the root view
  const grid = new THREE.GridHelper(canopyR * 3.6, 24, 0xd4b483, 0x2c4232); grid.material.transparent = true; grid.material.opacity = 0; grid.position.y = .01; scene.add(grid);

  // dust motes
  const DN = SMALL ? 140 : 320, dpos = new Float32Array(DN * 3);
  for (let i = 0; i < DN; i++) { dpos[i * 3] = rr(-8, 8); dpos[i * 3 + 1] = rr(-1, 11); dpos[i * 3 + 2] = rr(-8, 8); }
  const dgeo = new THREE.BufferGeometry(); dgeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  const dust = new THREE.Points(dgeo, new THREE.PointsMaterial({ color: 0xf3e6c4, size: .035, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(dust);

  /* ---------- state ---------- */
  const st = { p: 0, tp: 0, yaw: .6, yawV: 0, pitch: 0, px: 0, py: 0 };
  const m4 = new THREE.Matrix4(), sc = new THREE.Vector3(), pv = new THREE.Vector3(), q = new THREE.Quaternion();
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  function phase(p) {
    return {
      grow: sm(0, .16, p),
      leaf: sm(.12, .2, p) * (1 - sm(.36, .46, p)) + sm(.88, .96, p),
      roots: sm(.52, .64, p) * (1 - sm(.68, .76, p)),
      soil: 1 - sm(.5, .6, p) * (1 - sm(.68, .76, p)),
      flag: sm(.70, .76, p) * (1 - sm(.86, .9, p)),
      cut: sm(.86, .95, p),
      step: p < .36 ? 0 : p < .52 ? 1 : p < .7 ? 2 : p < .86 ? 3 : 4,
    };
  }

  let lastKey = '', colorDirty = false; const tmpC = new THREE.Color();
  function updateInstances(ph, t) {
    const key = [ph.grow, ph.leaf, ph.roots, ph.flag, ph.cut].map(v => v.toFixed(3)).join('|') + (ph.flag > 0 ? (t * 4 | 0) : '');
    if (key === lastKey) return; lastKey = key;
    const G = ph.grow * (maxOrder + 1);
    let vis = 0;
    segs.forEach((sg, i) => {
      let v = Math.min(1, Math.max(0, G - sg.order));
      let off = 0;
      if (sg.defect >= 0) { v *= 1 - ph.cut; off = ph.cut * ph.cut * 3; }
      if (v > .02) vis++;
      const r = (sg.r0) * (0.35 + .65 * Math.min(1, v * 1.5)) * (sg.defect >= 0 ? 1 + ph.flag * .9 : 1);
      sc.set(r, sg.len * v + 1e-4, r);
      pv.copy(sg.a); pv.y -= off;
      m4.compose(pv, sg.q, sc); bMesh.setMatrixAt(i, m4);
      const base = (sg.defect >= 0 && (defects[sg.defect].type === 0 || defects[sg.defect].type === 4)) ? cDead : (sg.gen < 2 ? cBark : cBarkHi);
      if (sg.defect >= 0) {
        const pulse = .7 + .3 * Math.sin(t * 5 + sg.defect);
        bMesh.setColorAt(i, tmpC.copy(base).lerp(cDef, ph.flag * pulse));
      } else if (ph.flag > 0 || colorDirty) bMesh.setColorAt(i, tmpC.copy(base).lerp(cDim, ph.flag * .75));
    });
    colorDirty = ph.flag > 0;
    bMesh.instanceMatrix.needsUpdate = true; if (bMesh.instanceColor) bMesh.instanceColor.needsUpdate = true;
    // joints: smooth the seams on trunk and scaffold limbs
    jMesh.material.color.copy(cBark).lerp(cDim, ph.flag * .75);
    jointIdx.forEach((si, k) => { const sg = segs[si]; const v = Math.min(1, Math.max(0, G - sg.order)); sc.setScalar(sg.defect >= 0 ? 1e-4 : sg.r0 * .94 * (v > 0 ? (0.35 + .65 * Math.min(1, v * 1.5)) : 1e-4)); m4.compose(sg.a, q, sc); jMesh.setMatrixAt(k, m4); });
    jMesh.instanceMatrix.needsUpdate = true;
    let lv = 0;
    leaves.forEach((l, i) => {
      let v = Math.min(1, Math.max(0, (ph.leaf * 1.3 - (l.order / maxOrder) * .3)));
      if (l.dead) v = 0; else if (l.defect >= 0) v *= (1 - ph.cut);
      if (v > .05) lv++;
      sc.setScalar(l.s * v + 1e-4); pv.copy(l.p); if (l.defect >= 0) pv.y -= ph.cut * ph.cut * 3;
      m4.compose(pv, l.q, sc); lMesh.setMatrixAt(i, m4);
    });
    lMesh.instanceMatrix.needsUpdate = true;
    const RG = ph.roots * (maxROrder + 1);
    roots.forEach((sg, i) => {
      const v = Math.min(1, Math.max(0, RG - sg.order));
      sc.set(sg.r0, sg.len * v + 1e-4, sg.r0); m4.compose(sg.a, sg.q, sc); rMesh.setMatrixAt(i, m4);
    });
    rMesh.instanceMatrix.needsUpdate = true;
    readout(vis, lv, ph);
  }

  /* ---------- HUD ---------- */
  const stepsEl = [...document.querySelectorAll('.structure__steps li')];
  const rB = document.querySelector('[data-r=branches]'), rL = document.querySelector('[data-r=leaves]'), rF = document.querySelector('[data-r=flag]');
  const prog = document.querySelector('.structure__progress i');
  let lastStep = -1;
  function readout(vb, vl, ph) {
    rB.textContent = vb.toLocaleString('en-US'); rL.textContent = vl.toLocaleString('en-US');
    rF.textContent = ph.flag > .5 ? defects.length : ph.cut > .5 ? '0' : '—';
  }
  const labelsBox = document.querySelector('.structure__labels');
  const labels = [];
  const mkLabel = (title, sub, pos, show) => { const el = document.createElement('div'); el.className = 'tl'; el.innerHTML = `<div>${title}<small>${sub}</small></div>`; labelsBox.appendChild(el); labels.push({ el, pos, show }); };
  defects.filter(d => d.mid).slice(0, SMALL ? 2 : 4).forEach(d => mkLabel(TYPES[d.type][0], TYPES[d.type][1], d.mid, s => s === 3));
  const trunkTop = segs.filter(s => s.gen === 0).reduce((a, s) => s.b.y > a.y ? s.b : a, V(0, 0, 0));
  mkLabel('Main union', 'where scaffold limbs carry load', trunkTop.clone().add(V(0, -.2, 0)), s => s === 1);
  mkLabel('Scaffold limb', 'permanent structure', segs.find(s => s.gen === 1 && s.order > 1.4).b.clone(), s => s === 1);
  mkLabel('Drip line', 'roots run well past it', V(canopyR, 0, 0), s => s === 2);
  mkLabel('Root zone', 'top 18 in. of soil', V(-1.6, -.6, .8), s => s === 2);
  mkLabel('Crown kept', 'risk removed, form intact', V(0, height * .8, 0), s => s === 4);

  /* ---------- camera & interaction ---------- */
  const target = V(0, height * .48, 0);
  let W = 1, H = 1, dist = 18;
  function resize() {
    W = canvas.clientWidth; H = canvas.clientHeight;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    const desk = W > 820;
    // frame the tree: fit height in view, then push it right of the HUD column on desktop
    const fitH = height * 1.25;
    dist = fitH / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * (desk ? 1 : 1.25) * (W / H < .8 ? 1.25 : 1);
    if (desk) camera.setViewOffset(W, H, -W * .16, 0, W, H); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  resize(); addEventListener('resize', resize);

  let drag = null;
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false }; });
  addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect();
    st.px = (e.clientX - r.left) / r.width - .5; st.py = (e.clientY - r.top) / r.height - .5;
    if (!drag) return;
    const dx = e.clientX - drag.x; drag.x = e.clientX;
    if (Math.abs(dx) > 1) drag.moved = true;
    st.yawV += dx * .0035;
  }, { passive: true });
  addEventListener('pointerup', () => drag = null);
  addEventListener('pointercancel', () => drag = null);

  /* ---------- scroll ---------- */
  function readScroll() {
    const r = sec.getBoundingClientRect();
    const total = r.height - innerHeight;
    st.tp = Math.min(1, Math.max(0, -r.top / total));
  }
  addEventListener('scroll', readScroll, { passive: true }); readScroll();
  if (RM) st.p = st.tp;

  /* ---------- loop ---------- */
  let visible = false, last = performance.now();
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) { last = performance.now(); } }, { rootMargin: '100px' }).observe(sec);
  const clock = { t: 0 };
  function frame(now) {
    requestAnimationFrame(frame);
    if (!visible) return;
    const dt = Math.min(.05, (now - last) / 1000); last = now; clock.t += dt;
    st.p += (st.tp - st.p) * (RM ? 1 : Math.min(1, dt * 4));
    const ph = phase(st.p);
    // orbit
    if (!RM) st.yaw += dt * .09 * (drag ? 0 : 1);
    st.yaw += st.yawV; st.yawV *= .92;
    const pitch = THREE.MathUtils.lerp(.12, -.02, ph.roots) + st.py * .08;
    const yaw = st.yaw + st.px * .25;
    const dd = dist * (1 + ph.roots * .12 - ph.flag * .08);
    const ty = target.y - ph.roots * height * .26;
    camera.position.set(Math.sin(yaw) * Math.cos(pitch) * dd, ty + Math.sin(pitch) * dd + 1.2, Math.cos(yaw) * Math.cos(pitch) * dd);
    camera.lookAt(0, ty, 0);
    // materials
    groundMat.opacity = .25 + .75 * ph.soil; soilMat.opacity = .85 * ph.soil;
    dripMat.opacity = ph.roots * .9 * (1 - ph.cut);
    grid.material.opacity = ph.roots * .35 * (1 - ph.cut);
    rootMat.emissiveIntensity = ph.roots * .9; under.intensity = ph.roots * 6;
    rMesh.visible = ph.roots > .001;
    // dust drift
    const a = dgeo.attributes.position.array;
    if (!RM) { for (let i = 0; i < DN; i++) { a[i * 3 + 1] += dt * .06; if (a[i * 3 + 1] > 11) a[i * 3 + 1] = -1; } dgeo.attributes.position.needsUpdate = true; }
    updateInstances(ph, clock.t);
    renderer.render(scene, camera);
    // HUD
    if (ph.step !== lastStep) { stepsEl.forEach((li, k) => li.classList.toggle('is-on', k === ph.step)); lastStep = ph.step; }
    prog.style.transform = `scaleX(${st.p.toFixed(4)})`;
    labels.forEach(l => {
      const on = l.show(ph.step) && st.p > .02;
      l.el.classList.toggle('is-on', on);
      if (!on) return;
      pv.copy(l.pos); if (ph.step === 2 && l.pos.y <= 0) pv.y = l.pos.y;
      pv.project(camera);
      const x = (pv.x * .5 + .5) * W, y = (-pv.y * .5 + .5) * H;
      l.x = x; l.y = y;
    });
    const act = labels.filter(l => l.el.classList.contains('is-on')).sort((a, b) => a.y - b.y);
    for (let k = 1; k < act.length; k++) if (Math.abs(act[k].x - act[k - 1].x) < 220 && act[k].y - act[k - 1].y < 38) act[k].y = act[k - 1].y + 38;
    act.forEach(l => l.el.style.transform = `translate(${l.x.toFixed(1)}px,${l.y.toFixed(1)}px) translate(-4px,-50%)`);
  }
  requestAnimationFrame(frame);
  window.OAK_TREE = { renderer, scene, camera, st, segs, leaves, defects };
}
