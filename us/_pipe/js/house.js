// Procedural 3D cutaway of a house's plumbing: drawn architecture (paper + ink edges), real-looking copper
// supply lines, PVC drains, and water moving through them. The copy column decides what the camera looks at.
import * as THREE from '../vendor/three.module.min.js';

const root = document.documentElement;
const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-gl]');
const tagsEl = document.querySelector('[data-tags]');
const conf = window.PIPE || { focus: [] };
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = matchMedia('(max-width: 899px)').matches;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (e) {
  root.classList.add('no-gl');
  throw e;
}
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.setClearColor(0x000000, 0);
renderer.shadowMap.enabled = !mobile;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 200);
const house = new THREE.Group();
scene.add(house);

// ---------- environment for metal reflections (no external HDR) ----------
{
  const env = new THREE.Scene();
  const box = new THREE.Mesh(new THREE.BoxGeometry(30, 30, 30), new THREE.MeshBasicMaterial({ color: 0xc9cfc8, side: THREE.BackSide }));
  env.add(box);
  const panel = (w, h, x, y, z, c) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m);
  };
  panel(16, 6, 0, 14, 4, 0xffffff);
  panel(8, 10, 14, 4, 6, 0xfff4e6);
  panel(10, 6, -12, 2, -8, 0xe6eef7);
  panel(30, 4, 0, -14, 0, 0x30404a);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(env, 0.03).texture;
  pm.dispose();
}

// ---------- lights ----------
scene.add(new THREE.HemisphereLight(0xf7f8f4, 0xb8beb6, 1.1));
const sun = new THREE.DirectionalLight(0xfff6ea, 1.6);
sun.position.set(9, 16, 12);
sun.castShadow = !mobile;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 50 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.02;
sun.target.position.set(4, 0, 1);
scene.add(sun, sun.target);

// ---------- materials ----------
const C = { ink: 0x10202a, paper: 0xf6f7f3, wall: 0xeceee8, cut: 0x10202a, earth: 0xd7dbd2, cold: 0x2560c8, hot: 0xd5412a, drain: 0x8b979c };
const M = {
  paper: new THREE.MeshStandardMaterial({ color: C.paper, roughness: 0.95 }),
  wall: new THREE.MeshStandardMaterial({ color: C.wall, roughness: 0.95 }),
  slab: new THREE.MeshStandardMaterial({ color: 0xdfe3dc, roughness: 0.9 }),
  earth: new THREE.MeshStandardMaterial({ color: C.earth, roughness: 1 }),
  porcelain: new THREE.MeshStandardMaterial({ color: 0xfbfbf8, roughness: 0.28, metalness: 0 }),
  enamel: new THREE.MeshStandardMaterial({ color: 0xe9ece8, roughness: 0.45 }),
  counter: new THREE.MeshStandardMaterial({ color: 0xc7cec6, roughness: 0.7 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x24343d, roughness: 0.6 }),
  copper: new THREE.MeshStandardMaterial({ color: 0xc27a43, metalness: 0.92, roughness: 0.32 }),
  fitting: new THREE.MeshStandardMaterial({ color: 0xa8652f, metalness: 0.9, roughness: 0.38 }),
  pvc: new THREE.MeshStandardMaterial({ color: 0xe9ecec, roughness: 0.55 }),
  pvcJoint: new THREE.MeshStandardMaterial({ color: 0xd3d8d9, roughness: 0.55 }),
  red: new THREE.MeshStandardMaterial({ color: C.hot, roughness: 0.45 }),
  bandCold: new THREE.MeshStandardMaterial({ color: C.cold, roughness: 0.5 }),
  bandHot: new THREE.MeshStandardMaterial({ color: C.hot, roughness: 0.5 }),
  water: new THREE.MeshStandardMaterial({ color: 0x5f93e6, roughness: 0.1, transparent: true, opacity: 0.75 }),
};
const edgeMat = new THREE.LineBasicMaterial({ color: C.ink, transparent: true, opacity: 0.5 });

function edges(mesh, angle = 25) {
  const l = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, angle), edgeMat);
  l.position.copy(mesh.position); l.rotation.copy(mesh.rotation); l.scale.copy(mesh.scale);
  house.add(l);
}
function box(x0, x1, y0, y1, z0, z1, mat, opt = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  m.castShadow = !!opt.cast; m.receiveShadow = opt.receive !== false;
  house.add(m);
  if (opt.edges !== false) edges(m);
  return m;
}
function cyl(r, h, x, y, z, mat, opt = {}) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(opt.r2 ?? r, r, h, opt.seg || 32), mat);
  m.position.set(x, y + h / 2, z);
  m.castShadow = true; m.receiveShadow = true;
  house.add(m);
  if (opt.edges) edges(m, 40);
  return m;
}

// ---------- architecture: a drawn cutaway ----------
const W = 8, D = 2.3, B = -2.6, G = 0, U = 2.8, R = 5.6;
box(-0.18, 0, B, R, 0, D, M.wall);                 // left wall (cut)
box(-0.18, W, B, R, -0.18, 0, M.wall);             // back wall
box(0, W, B - 0.25, B, 0, D, M.slab);              // basement floor
box(0, W, G - 0.22, G, 0, D, M.slab);              // ground floor
box(0, W, U - 0.22, U, 0, D, M.slab);              // upper floor
box(0, W, R - 0.16, R, 0, D, M.slab);              // ceiling
box(W, W + 3.2, B - 0.25, G, -0.18, D, M.earth);   // soil beside the basement   // soil beside the basement
box(-1.6, -0.18, B - 0.25, G, -0.18, D, M.earth);  // soil on the street side
// fixtures
box(0.05, 1.9, U, U + 0.55, 0.05, 0.95, M.porcelain, { cast: true });               // tub
box(0.18, 1.77, U + 0.42, U + 0.56, 0.17, 0.83, M.water, { edges: false });         // water in tub
box(4.0, 4.6, U, U + 0.42, 0.25, 0.7, M.porcelain, { cast: true });                 // toilet bowl
box(3.95, 4.65, U + 0.42, U + 0.98, 0.05, 0.3, M.porcelain, { cast: true });        // toilet tank
box(5.25, 6.35, U, U + 0.82, 0.05, 0.68, M.counter, { cast: true });                // vanity
box(5.45, 6.15, U + 0.82, U + 0.9, 0.12, 0.6, M.porcelain);                         // basin
box(4.6, 7.6, G, G + 0.92, 0.05, 0.75, M.counter, { cast: true });                  // kitchen counter
box(5.45, 6.35, G + 0.92, G + 0.98, 0.12, 0.62, M.porcelain);                       // kitchen sink
const heater = cyl(0.44, 1.6, 3.0, B, 1.05, M.enamel, { edges: true });             // water heater
cyl(0.46, 0.08, 3.0, B + 1.6, 1.05, M.dark);
cyl(0.35, 0.05, 6.6, B, 1.5, M.dark, { seg: 28 });                                 // sump pit rim
cyl(0.32, 0.28, 6.6, B - 0.25, 1.5, M.dark, { seg: 28 });
cyl(0.14, 0.42, 6.6, B, 1.5, M.enamel);                                             // sump pump
// main shutoff valve: body + red handwheel
const valve = new THREE.Group();
{
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 14), M.fitting);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 10), M.fitting);
  stem.position.y = 0.14;
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.03, 10, 28), M.red);
  wheel.rotation.x = Math.PI / 2; wheel.position.y = 0.25;
  valve.add(body, stem, wheel);
  valve.position.set(0.7, -1.7, 1.6);
  valve.traverse(o => { o.castShadow = true; });
  house.add(valve);
}

// ---------- pipes ----------
const UP = new THREE.Vector3(0, 1, 0);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const runs = [];
function pipe(kind, pts, opt = {}) {
  const r = opt.r || (kind === 'drain' ? 0.085 : 0.045);
  const mat = kind === 'drain' || kind === 'sump' ? M.pvc : M.copper;
  const joint = kind === 'drain' || kind === 'sump' ? M.pvcJoint : M.fitting;
  const segs = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], len = a.distanceTo(b);
    const dir = b.clone().sub(a).normalize();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 16, 1, true), mat);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(UP, dir);
    m.castShadow = true;
    house.add(m);
    segs.push({ a, b, len, dir, q: m.quaternion.clone(), from: total });
    total += len;
    if (kind === 'cold' || kind === 'hot') {          // colour bands like pipe tags
      for (let d = 1.2; d < len - 0.5; d += 3.2) {
        const band = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.32, r * 1.32, 0.07, 16), kind === 'hot' ? M.bandHot : M.bandCold);
        band.position.copy(a).addScaledVector(dir, d);
        band.quaternion.copy(m.quaternion);
        house.add(band);
      }
    }
  }
  pts.forEach((p, i) => {
    if (i === 0 && !opt.cap) return;
    const j = new THREE.Mesh(new THREE.SphereGeometry(r * 1.28, 16, 12), joint);
    j.position.copy(p); j.castShadow = true; house.add(j);
  });
  runs.push({ kind, segs, total, r, speed: opt.speed || (kind === 'drain' ? 0.55 : 1.1) });
}
// cold supply: street -> main shutoff -> riser -> bath; branches to heater, kitchen, tub
pipe('cold', [V(-1.6, -1.7, 1.6), V(2.3, -1.7, 1.6), V(2.3, -1.7, 0.35), V(2.3, 3.25, 0.35), V(5.6, 3.25, 0.35), V(5.6, 3.62, 0.35)]);
pipe('cold', [V(2.3, -0.75, 0.35), V(2.85, -0.75, 0.35), V(2.85, -0.75, 0.95), V(2.85, -1.0, 0.95)], { speed: 0.8 });
pipe('cold', [V(2.3, 0.55, 0.35), V(5.75, 0.55, 0.35), V(5.75, 1.0, 0.35)], { speed: 0.9 });
pipe('cold', [V(2.3, 3.25, 0.35), V(1.1, 3.25, 0.35), V(1.1, 3.55, 0.35)], { speed: 0.9 });
pipe('cold', [V(4.3, 3.25, 0.35), V(4.3, 3.3, 0.12)], { speed: 0.6 });
// hot supply: heater -> riser -> bath and kitchen
pipe('hot', [V(3.15, -1.0, 0.95), V(3.15, -0.45, 0.95), V(3.15, -0.45, 0.6), V(2.6, -0.45, 0.6), V(2.6, 3.42, 0.6), V(5.9, 3.42, 0.6), V(5.9, 3.62, 0.45)]);
pipe('hot', [V(2.6, 0.7, 0.6), V(6.0, 0.7, 0.6), V(6.0, 1.0, 0.45)], { speed: 0.9 });
pipe('hot', [V(2.6, 3.42, 0.6), V(1.3, 3.42, 0.6), V(1.3, 3.55, 0.45)], { speed: 0.9 });
// drains & vent: fixtures -> stack -> building drain -> sewer
pipe('drain', [V(3.6, 6.9, 0.3), V(3.6, -2.22, 0.3), V(W + 0.2, -2.22, 0.3), V(W + 3.2, -2.42, 0.3)], { cap: true, speed: 0.6 });
pipe('drain', [V(1.0, U - 0.05, 0.55), V(1.0, U - 0.32, 0.55), V(3.6, U - 0.36, 0.3)], { r: 0.06 });
pipe('drain', [V(4.3, U - 0.05, 0.45), V(4.3, U - 0.42, 0.45), V(3.6, U - 0.5, 0.3)], { r: 0.075 });
pipe('drain', [V(5.8, U + 0.7, 0.35), V(5.8, U - 0.3, 0.35), V(3.6, U - 0.42, 0.3)], { r: 0.055 });
pipe('drain', [V(5.9, G + 0.85, 0.4), V(5.9, G - 0.35, 0.4), V(3.6, G - 0.48, 0.3)], { r: 0.06 });
pipe('sump', [V(6.6, B + 0.4, 1.5), V(6.6, -0.45, 1.5), V(W + 1.4, -0.45, 1.5)], { r: 0.05, speed: 0.7 });

// ---------- moving water ----------
const flowGeo = new THREE.CylinderGeometry(1, 1, 1, 10);
const flowMat = {
  cold: new THREE.MeshBasicMaterial({ color: 0x4f8cf0 }),
  hot: new THREE.MeshBasicMaterial({ color: 0xff6a4d }),
  drain: new THREE.MeshBasicMaterial({ color: 0x6f8f9e }),
  sump: new THREE.MeshBasicMaterial({ color: 0x6f8f9e }),
};
const flows = runs.map(run => {
  const n = Math.max(3, Math.round(run.total * (mobile ? 0.55 : 0.8)));
  const im = new THREE.InstancedMesh(flowGeo, flowMat[run.kind], n);
  im.frustumCulled = false;
  house.add(im);
  return { run, im, n, off: Math.random() };
});
const tmpM = new THREE.Matrix4(), tmpP = new THREE.Vector3(), tmpS = new THREE.Vector3();
function updateFlows(t) {
  for (const f of flows) {
    const { run, im, n } = f;
    const r = run.r * 1.06;
    for (let i = 0; i < n; i++) {
      let d = (((i / n) + f.off + t * run.speed / run.total) % 1) * run.total;
      let s = run.segs[run.segs.length - 1];
      for (const sg of run.segs) { if (d <= sg.from + sg.len) { s = sg; break; } }
      const k = Math.min(1, (d - s.from) / s.len);
      tmpP.copy(s.a).addScaledVector(s.dir, k * s.len);
      const edge = Math.min(k * s.len, s.len - k * s.len);
      const len = Math.max(0.02, Math.min(0.16, edge * 2));
      tmpS.set(r, len, r);
      tmpM.compose(tmpP, s.q, tmpS);
      im.setMatrixAt(i, tmpM);
    }
    im.instanceMatrix.needsUpdate = true;
  }
}

// ---------- leak: drips from a failed joint inside the wall ----------
const leakAt = V(2.3, 1.75, 0.35);
const drips = [];
const leakGroup = new THREE.Group();
house.add(leakGroup);
{
  const dg = new THREE.SphereGeometry(0.035, 10, 8);
  for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(dg, M.water); leakGroup.add(m); drips.push(m); }
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(0.36, 40), M.water);
  puddle.rotation.x = -Math.PI / 2; puddle.position.set(2.35, G + 0.012, 0.6); puddle.scale.set(1.4, 1, 1);
  leakGroup.add(puddle);
  leakGroup.userData.puddle = puddle;
}
// focus ring (pulses around what the copy is talking about)
const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.018, 8, 64), new THREE.MeshBasicMaterial({ color: C.hot, transparent: true, opacity: 0 }));
house.add(ring);

// ---------- focus presets ----------
const SPOTS = {
  overview: { t: V(4.3, 1.5, 0.8), p: V(15.5, 6.2, 22) },
  drain:    { t: V(3.8, 1.4, 0.5), p: V(11, 4.2, 15), mark: V(3.6, 4.4, 0.3), label: 'Drain stack' },
  leak:     { t: V(2.5, 1.3, 0.5), p: V(7.5, 2.8, 9.5), mark: leakAt, label: 'Hidden leak' },
  heater:   { t: V(3.1, -1.5, 0.9), p: V(8.5, 0.4, 10.5), mark: V(3.0, -0.75, 1.05), label: 'Water heater' },
  sewer:    { t: V(7.6, -1.9, 0.6), p: V(13.5, 0.8, 13), mark: V(W + 1.2, -2.3, 0.3), label: 'Sewer line' },
  fixtures: { t: V(3.6, 3.5, 0.5), p: V(9.5, 5.6, 12.5), mark: V(4.3, 3.85, 0.2), label: 'Bathroom fixtures' },
  supply:   { t: V(2.8, 1.4, 0.4), p: V(10, 3.8, 14), mark: V(2.45, 4.1, 0.47), label: 'Supply lines' },
  sump:     { t: V(6.6, -1.9, 1.2), p: V(12, 0.6, 12.5), mark: V(6.6, -1.7, 1.5), label: 'Sump pump' },
  shutoff:  { mark: V(0.7, -1.38, 1.6), label: 'Main shutoff' },
};
const present = new Set(conf.focus || []);
const tags = [];
function addTag(key) {
  const s = SPOTS[key];
  if (!s || !s.mark) return;
  const a = document.createElement('a');
  a.className = 'tag';
  a.href = key === 'shutoff' ? '#request' : '#svc-' + key;
  a.innerHTML = '<i></i><span></span>';
  a.querySelector('span').textContent = s.label;
  a.addEventListener('click', e => {
    const el = key === 'shutoff' ? document.querySelector('.shutoff') : document.querySelector('[data-chapter="' + key + '"]');
    if (el && window.PIPE_SCROLL) { e.preventDefault(); window.PIPE_SCROLL(el); }
  });
  tagsEl.appendChild(a);
  tags.push({ key, el: a, pos: s.mark });
}
Object.keys(SPOTS).forEach(k => { if (present.has(k) || k === 'shutoff') addTag(k); });

// ---------- camera control ----------
const cam = { p: SPOTS.overview.p.clone(), t: SPOTS.overview.t.clone() };
const goal = { p: cam.p.clone(), t: cam.t.clone() };
let focus = 'overview';
function aspectFit(p, t) {         // pull the camera back on narrow screens so the house still fits
  const a = camera.aspect, k = a < 1.05 ? Math.min(1.75, 1.05 / a + 0.18) : 1;
  return t.clone().add(p.clone().sub(t).multiplyScalar(k));
}
function setGoal(name) {
  focus = SPOTS[name] && SPOTS[name].p ? name : 'overview';
  const s = SPOTS[focus];
  goal.p.copy(aspectFit(s.p, s.t)); goal.t.copy(s.t);
  tags.forEach(g => g.el.classList.toggle('is-active', g.key === name));
  if (reduce) { cam.p.copy(goal.p); cam.t.copy(goal.t); }
}
addEventListener('pipe:focus', e => setGoal(e.detail));

const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
if (!mobile && !reduce) addEventListener('pointermove', e => {
  pointer.x = e.clientX / innerWidth - 0.5; pointer.y = e.clientY / innerHeight - 0.5;
}, { passive: true });

// ---------- sizing, visibility, loop ----------
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  setGoal(window.PIPE_FOCUS || focus);
}
new ResizeObserver(resize).observe(canvas);
resize();

let visible = true;
new IntersectionObserver(es => { visible = es[0].isIntersecting; }, { threshold: 0 }).observe(stage);

const proj = new THREE.Vector3();
function placeTags() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  for (const g of tags) {
    proj.copy(g.pos).applyMatrix4(house.matrixWorld).project(camera);
    const x = (proj.x * 0.5 + 0.5) * w, y = (-proj.y * 0.5 + 0.5) * h;
    const inView = proj.z < 1 && x > 12 && x < w - 40 && y > 70 && y < h - 70;
    g.el.style.transform = `translate(${x - 9}px, ${y}px) translateY(-50%)`;
    g.el.classList.toggle('is-on', inView);
  }
}

const clock = new THREE.Clock();
let t = 0;
function frame() {
  requestAnimationFrame(frame);
  if (!visible || document.hidden) { clock.getDelta(); return; }
  const dt = Math.min(clock.getDelta(), 0.05);
  if (!reduce) t += dt;
  const ease = reduce ? 1 : 1 - Math.pow(0.0025, dt);
  cam.p.lerp(goal.p, ease); cam.t.lerp(goal.t, ease);
  pointer.sx += (pointer.x - pointer.sx) * Math.min(1, dt * 3);
  pointer.sy += (pointer.y - pointer.sy) * Math.min(1, dt * 3);
  house.rotation.y = pointer.sx * 0.1;
  house.rotation.x = pointer.sy * 0.035;
  camera.position.copy(cam.p);
  camera.lookAt(cam.t);

  updateFlows(reduce ? 0.37 : t);

  // leak drips + focus ring
  const leaking = focus === 'leak';
  leakGroup.visible = leaking || present.has('leak');
  drips.forEach((m, i) => {
    const ph = ((t * 0.9 + i / drips.length) % 1);
    m.position.set(leakAt.x + 0.04, leakAt.y - ph * (leakAt.y - 0.03), leakAt.z + 0.12);
    m.scale.setScalar(ph > 0.96 ? 0.01 : 1);
    m.visible = leaking;
  });
  const pud = leakGroup.userData.puddle;
  pud.scale.setScalar(leaking ? 1 + Math.sin(t * 2) * 0.04 : 0.55);
  const s = SPOTS[focus];
  if (s && s.mark && focus !== 'overview') {
    ring.position.copy(s.mark);
    ring.lookAt(camera.position);
    const ph = (t * 0.7) % 1;
    ring.scale.setScalar(0.6 + ph * 0.9);
    ring.material.opacity = reduce ? 0.6 : (1 - ph) * 0.75;
  } else ring.material.opacity = 0;

  renderer.render(scene, camera);
  placeTags();
}
setGoal(window.PIPE_FOCUS || 'overview');
renderer.compile(scene, camera);
frame();
requestAnimationFrame(() => stage.classList.add('is-ready'));
