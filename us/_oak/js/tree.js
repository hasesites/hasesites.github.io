/* The interactive oak: grows, sheds its leaves to show structure, reveals roots, flags risk, is pruned. */
import * as THREE from '../vendor/three.module.min.js';
import { growTree, buildTree, markDefects } from './tree-core.js';

const sec = document.querySelector('.tree');
const canvas = document.querySelector('.tree__gl');
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SMALL = innerWidth < 820 || (navigator.hardwareConcurrency || 8) <= 4;
const ok = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } })();
if (!ok) document.documentElement.classList.add('no-gl'); else init();

function init() {
  const data = growTree({ seed: 20261129, kind: 'oak', maxGen: SMALL ? 5 : 6, leafN: SMALL ? 20 : 26, scaffolds: 5, roots: true });
  markDefects(data, 4, 5);
  const T = buildTree(data, { quality: SMALL ? .6 : 1, barkColor: 0x4a3d31, hi: 0xff6a2a, leafColors: [0x4a6838, 0x557340, 0x5f7a46, 0x6a7f4c, 0x435f34, 0x73835a] });
  const H = data.bbox.max.y, crownR = Math.max(data.bbox.max.x, -data.bbox.min.x, data.bbox.max.z, -data.bbox.min.z);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, SMALL ? 1.25 : 1.5));   // Lead Scout: 2x → 1.5x, same look, ~45% fewer pixels
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;   // the light is fixed: shadows only change when the tree itself changes

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x15110d, .018);
  const camera = new THREE.PerspectiveCamera(30, 1, .1, 200);
  scene.add(T.group);

  scene.add(new THREE.HemisphereLight(0xd6dccf, 0x1f1913, 1.25));
  const key = new THREE.DirectionalLight(0xfff1dc, 3.4);
  key.position.set(7, 14, 6); key.castShadow = true;
  key.shadow.mapSize.set(SMALL ? 1024 : 2048, SMALL ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, far: 60 });
  key.shadow.bias = -.0004; key.shadow.normalBias = .02;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xc2d2bb, 2.2); rim.position.set(-8, 6, -9); scene.add(rim);

  // ground: shadow catcher + a soft dark disc that thins out when we look at the roots
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: .5, transparent: true }));
  shadow.rotation.x = -Math.PI / 2; shadow.receiveShadow = true; scene.add(shadow);
  const tex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, '#fff'); gr.addColorStop(.45, '#999'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); })();
  const soilMat = new THREE.MeshBasicMaterial({ color: 0x0f0c09, transparent: true, alphaMap: tex, depthWrite: false, opacity: .95 });
  const soil = new THREE.Mesh(new THREE.CircleGeometry(crownR * 2, 64), soilMat); soil.rotation.x = -Math.PI / 2; soil.position.y = -.01; scene.add(soil);
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xff7a3d, transparent: true, opacity: 0, depthWrite: false });
  const grade = new THREE.Mesh(new THREE.RingGeometry(crownR * .98, crownR, 128), lineMat); grade.rotation.x = -Math.PI / 2; grade.position.y = .01; scene.add(grade);

  /* stages, driven by scroll */
  const STAGES = [
    ['Crown', 'What you see from the street is only part of the story.'],
    ['Structure', 'Unions, leaders and limb weight decide how a tree carries its load.'],
    ['Roots', 'Most roots live in the top foot or two of soil, spreading well past the canopy.'],
    ['Assessment', 'Deadwood, crossing limbs and heavy ends are where risk concentrates.'],
    ['Care', 'Targeted cuts remove the risk. The tree keeps its form.']
  ];
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const phase = p => ({
    grow: sm(.0, .24, p),
    leaf: 1 - sm(.36, .5, p) + sm(.86, .98, p),
    roots: sm(.52, .64, p) * (1 - sm(.68, .76, p)),
    flag: sm(.7, .76, p) * (1 - sm(.86, .9, p)),
    cut: sm(.86, .94, p),
    stage: p < .36 ? 0 : p < .51 ? 1 : p < .69 ? 2 : p < .86 ? 3 : 4
  });

  /* camera framing */
  let W = 1, Hh = 1, dist = 20;
  function resize() {
    W = canvas.clientWidth; Hh = canvas.clientHeight;
    renderer.setSize(W, Hh, false);
    camera.aspect = W / Hh;
    const desk = W > 900;
    dist = (H * 1.3) / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * (W / Hh < .8 ? 1.45 : 1.05);
    if (desk) camera.setViewOffset(W, Hh, -W * .17, 0, W, Hh); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  resize(); addEventListener('resize', resize);

  /* input */
  const st = { p: 0, tp: 0, yaw: .5, yv: 0, px: 0, py: 0 };
  let drag = null;
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX }; });
  addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect();
    st.px = (e.clientX - r.left) / r.width - .5; st.py = (e.clientY - r.top) / r.height - .5;
    if (drag) { st.yv += (e.clientX - drag.x) * .0028; drag.x = e.clientX; }
  }, { passive: true });
  addEventListener('pointerup', () => drag = null);
  addEventListener('pointercancel', () => drag = null);
  const read = () => { const r = sec.getBoundingClientRect(); st.tp = Math.min(1, Math.max(0, -r.top / (r.height - innerHeight))); };
  addEventListener('scroll', read, { passive: true }); read();
  if (RM) st.p = st.tp;

  /* caption */
  const nEl = document.querySelector('.tree__n'), nameEl = document.querySelector('.tree__name'), textEl = document.querySelector('.tree__text'), cap = document.querySelector('.tree__caption'), bar = document.querySelector('.tree__bar i');
  let stage = 0;
  cap.style.transition = 'opacity .45s ease';
  function setStage(s) {
    if (s === stage) return; stage = s;
    cap.style.opacity = 0;
    document.querySelectorAll('.tree__steps li').forEach((li, k) => li.classList.toggle('is-on', k === s));
    setTimeout(() => { nEl.textContent = `${s + 1} / 5`; nameEl.textContent = STAGES[s][0]; textEl.textContent = STAGES[s][1]; cap.style.opacity = 1; }, RM ? 0 : 280);
  }

  /* loop */
  let visible = false, last = performance.now();
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; last = performance.now(); }, { rootMargin: '200px' }).observe(sec);
  const target = new THREE.Vector3();
  let shadowSig = '';
  function frame(now) {
    requestAnimationFrame(frame);
    if (!visible) return;
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    st.p += (st.tp - st.p) * (RM ? 1 : 1 - Math.exp(-dt * 3.2));
    const ph = phase(st.p);
    // tree state lives in shader uniforms
    const g = ph.grow * data.maxGrow;
    T.U.uGrow.value = g;
    T.U.uThick.value = .3 + .7 * Math.min(1, ph.grow * 1.25);
    T.U.uLeaf.value = Math.min(1, ph.leaf) * sm(.6, 1, ph.grow);
    T.U.uFlag.value = ph.flag;
    T.U.uCut.value = ph.cut;
    if (T.RU) T.RU.uGrow.value = ph.roots * 6;
    T.rMesh.visible = ph.roots > .002;
    soilMat.opacity = .95 - ph.roots * .8;
    shadow.material.opacity = .5 * (1 - ph.roots * .7);
    lineMat.opacity = ph.roots * .55;
    // camera: slow orbit, drag, slight pointer parallax; lowers for the roots
    if (!RM && !drag) st.yaw += dt * .05;
    st.yaw += st.yv; st.yv *= .9;
    const yaw = st.yaw + st.px * .18;
    const pitch = .1 - ph.roots * .16 + st.py * .05;
    const ty = H * .5 - ph.roots * H * .32 - (1 - ph.grow) * H * .18;
    const d = dist * (1 + ph.roots * .08) * (1.1 - .1 * ph.grow);
    target.set(0, ty, 0);
    camera.position.set(Math.sin(yaw) * Math.cos(pitch) * d, ty + Math.sin(pitch) * d, Math.cos(yaw) * Math.cos(pitch) * d);
    camera.lookAt(target);
    const sig = [g, T.U.uThick.value, T.U.uLeaf.value, ph.cut, ph.roots].map(v => v.toFixed(3)).join();
    if (sig !== shadowSig) { shadowSig = sig; renderer.shadowMap.needsUpdate = true; }
    renderer.render(scene, camera);
    setStage(ph.stage);
    bar.style.transform = `scaleX(${st.p.toFixed(4)})`;
  }
  // compile every shader now (while idle), not on the first visible frame mid-scroll
  const rv = T.rMesh && T.rMesh.visible; if (T.rMesh) T.rMesh.visible = true;
  try { renderer.compile(scene, camera); } catch (e) {}
  if (T.rMesh) T.rMesh.visible = rv;
  renderer.shadowMap.needsUpdate = true;
  requestAnimationFrame(frame);
  window.OAK_TREE = { st, T, renderer };
}
