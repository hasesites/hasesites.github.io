// Hero: the headline is printed on tiles under a sheet of clear water. The surface is a small height-field
// simulation (ripples you make with the cursor or a finger, plus the odd drip); the floor is refracted
// through it and catches caustic light. No external assets: tiles and type are drawn from the page itself.
import * as THREE from '../vendor/three.module.min.js';

const root = document.documentElement;
const hero = document.querySelector('[data-hero]');
const canvas = document.querySelector('[data-water]');
const headline = document.querySelector('[data-headline]');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = matchMedia('(max-width: 899px)').matches;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
if (!renderer.capabilities.isWebGL2) throw new Error('WebGL2 needed');
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.5 : 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
const scene = new THREE.Scene(); scene.add(quad);
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const updateMat = new THREE.ShaderMaterial({
  vertexShader: VERT,
  uniforms: { tex: { value: null }, delta: { value: new THREE.Vector2() } },
  fragmentShader: `
    uniform sampler2D tex; uniform vec2 delta; varying vec2 vUv;
    void main(){
      vec4 info = texture2D(tex, vUv);
      vec2 dx = vec2(delta.x, 0.0), dy = vec2(0.0, delta.y);
      float avg = (texture2D(tex, vUv - dx).r + texture2D(tex, vUv + dx).r +
                   texture2D(tex, vUv - dy).r + texture2D(tex, vUv + dy).r) * 0.25;
      info.g += (avg - info.r) * 2.0;
      info.g *= 0.986;
      info.r += info.g;
      info.r *= 0.9985;
      gl_FragColor = info;
    }`,
});
const dropMat = new THREE.ShaderMaterial({
  vertexShader: VERT,
  uniforms: { tex: { value: null }, center: { value: new THREE.Vector2() }, radius: { value: 0.03 },
              strength: { value: 0.02 }, aspect: { value: 1 } },
  fragmentShader: `
    uniform sampler2D tex; uniform vec2 center; uniform float radius, strength, aspect; varying vec2 vUv;
    void main(){
      vec4 info = texture2D(tex, vUv);
      vec2 d = center - vUv; d.x *= aspect;
      float drop = max(0.0, 1.0 - length(d) / radius);
      drop = 0.5 - cos(drop * 3.14159265) * 0.5;
      info.r += drop * strength;
      gl_FragColor = info;
    }`,
});
const viewMat = new THREE.ShaderMaterial({
  vertexShader: VERT,
  uniforms: { water: { value: null }, floor: { value: null }, delta: { value: new THREE.Vector2() } },
  fragmentShader: `
    uniform sampler2D water, floor; uniform vec2 delta; varying vec2 vUv;
    void main(){
      float h  = texture2D(water, vUv).r;
      float hl = texture2D(water, vUv - vec2(delta.x, 0.0)).r, hr = texture2D(water, vUv + vec2(delta.x, 0.0)).r;
      float hd = texture2D(water, vUv - vec2(0.0, delta.y)).r, hu = texture2D(water, vUv + vec2(0.0, delta.y)).r;
      vec3 n = normalize(vec3((hl - hr) * 26.0, (hd - hu) * 26.0, 1.0));
      vec2 uv = vUv + n.xy * 0.06;
      vec3 col = texture2D(floor, uv).rgb;
      // caustics: light gathers where the surface curves inward
      float lap = (hl + hr + hd + hu - 4.0 * h);
      col += vec3(0.95, 0.99, 1.0) * clamp(-lap * 26.0, 0.0, 0.32);
      col *= 1.0 - clamp(lap * 14.0, 0.0, 0.10);
      // a whisper of water colour where it is deeper
      col = mix(col, col * vec3(0.90, 0.96, 1.0), clamp(h * 9.0 + 0.04, 0.0, 0.40));
      // sun on the surface
      vec3 L = normalize(vec3(-0.45, 0.55, 0.70));
      vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
      col += pow(max(dot(n, H), 0.0), 220.0) * 1.25;
      gl_FragColor = vec4(col, 1.0);
    }`,
});

let simA, simB, W = 2, H = 2, floorTex = null, aspect = 1;
function makeTarget() {
  return new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false });
}
function pass(mat, target) {
  quad.material = mat;
  renderer.setRenderTarget(target);
  renderer.render(scene, cam);
  renderer.setRenderTarget(null);
}
function swap() { const t = simA; simA = simB; simB = t; }
function step() {
  updateMat.uniforms.tex.value = simA.texture;
  pass(updateMat, simB); swap();
}
function drop(x, y, radius, strength) {     // x, y in 0..1 from the top-left
  if (!simA) return;
  dropMat.uniforms.tex.value = simA.texture;
  dropMat.uniforms.center.value.set(x, 1 - y);
  dropMat.uniforms.radius.value = radius;
  dropMat.uniforms.strength.value = strength;
  dropMat.uniforms.aspect.value = aspect;
  pass(dropMat, simB); swap();
}

// the floor: tiles and the real headline, measured from the page so both line up exactly
function paintFloor() {
  const r = hero.getBoundingClientRect();
  const dpr = renderer.getPixelRatio();
  const c = document.createElement('canvas');
  c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr);
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  g.fillStyle = '#e9ece6'; g.fillRect(0, 0, r.width, r.height);
  const tile = 96, ox = (r.width / 2) % tile, oy = (r.height / 2) % tile;
  g.fillStyle = '#e1e5de';
  for (let x = ox; x < r.width; x += tile) g.fillRect(Math.round(x), 0, 1, r.height);
  for (let y = oy; y < r.height; y += tile) g.fillRect(0, Math.round(y), r.width, 1);
  const cs = getComputedStyle(headline);
  g.fillStyle = '#0f1e27';
  g.textBaseline = 'alphabetic';
  if ('letterSpacing' in g) g.letterSpacing = cs.letterSpacing;
  g.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const fs = parseFloat(cs.fontSize);
  headline.querySelectorAll('span').forEach(sp => {
    const b = sp.getBoundingClientRect();
    const m = g.measureText(sp.textContent);
    const asc = m.fontBoundingBoxAscent ?? fs * 0.8, desc = m.fontBoundingBoxDescent ?? fs * 0.2;
    const base = b.top - r.top + b.height / 2 + (asc - desc) / 2;
    g.fillText(sp.textContent, b.left - r.left, base);
  });
  if (floorTex) floorTex.dispose();
  floorTex = new THREE.CanvasTexture(c);
  floorTex.colorSpace = THREE.SRGBColorSpace;
  floorTex.minFilter = THREE.LinearFilter; floorTex.generateMipmaps = false;
  viewMat.uniforms.floor.value = floorTex;
}

function resize() {
  const w = hero.clientWidth, h = hero.clientHeight;
  renderer.setSize(w, h, false);
  aspect = w / h;
  const base = small ? 170 : 300;
  W = Math.round(aspect >= 1 ? base * aspect : base);
  H = Math.round(aspect >= 1 ? base : base / aspect);
  simA && simA.dispose(); simB && simB.dispose();
  simA = makeTarget(); simB = makeTarget();
  renderer.setRenderTarget(simA); renderer.clear(); renderer.setRenderTarget(simB); renderer.clear(); renderer.setRenderTarget(null);
  updateMat.uniforms.delta.value.set(1 / W, 1 / H);
  viewMat.uniforms.delta.value.set(1 / W, 1 / H);
  paintFloor();
}

// input: the cursor drags a soft wake, a click or tap drops a bigger ring
let last = null, moved = false;
function local(e) { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; }
canvas.addEventListener('pointermove', e => {
  const p = local(e);
  if (last) {
    const dx = p[0] - last[0], dy = p[1] - last[1], d = Math.hypot(dx * aspect, dy);
    const n = Math.min(14, Math.ceil(d / 0.005));
    for (let i = 1; i <= n; i++) drop(last[0] + dx * i / n, last[1] + dy * i / n, 0.02, 0.004);
  }
  last = p;
  if (!moved) { moved = true; root.classList.add('is-touched'); }
}, { passive: true });
canvas.addEventListener('pointerleave', () => { last = null; });
canvas.addEventListener('pointerdown', e => { const p = local(e); drop(p[0], p[1], 0.035, 0.05); });

// render loop (paused when the page has covered the water)
let running = true, nextDrip = 0;
function active() { return !document.hidden && scrollY < hero.offsetHeight * 1.02; }
function frame(t) {
  requestAnimationFrame(frame);
  if (!active()) return;
  if (!reduce && t > nextDrip) {            // a slow drip, as from a faucet left not quite closed
    drop(0.58 + Math.random() * 0.36, 0.2 + Math.random() * 0.55, 0.022, 0.035);
    nextDrip = t + 1700 + Math.random() * 1800;
  }
  step(); step();
  viewMat.uniforms.water.value = simA.texture;
  pass(viewMat, null);
}

function fontReady() {
  const cs = getComputedStyle(headline);
  try { return document.fonts.check(`${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily.split(',')[0]}`, 'Clear'); } catch (e) { return true; }
}

async function start() {
  const cs = getComputedStyle(headline);
  try { await document.fonts.load(`${cs.fontWeight} 100px ${cs.fontFamily.split(',')[0]}`, 'Clear drains.'); } catch (e) { /* draw with what we have */ }
  for (let i = 0; i < 25 && !fontReady(); i++) await new Promise(r => setTimeout(r, 200));
  resize();
  let tm; addEventListener('resize', () => { clearTimeout(tm); tm = setTimeout(resize, 150); });
  // an opening splash so the water reads as water before anyone touches it
  drop(0.30, 0.48, 0.05, 0.06);
  if (reduce) {
    drop(0.7, 0.4, 0.04, 0.04);
    for (let i = 0; i < 40; i++) step();
  } else {
    setTimeout(() => drop(0.74, 0.32, 0.03, 0.04), 650);
    requestAnimationFrame(frame);
  }
  const still = () => { viewMat.uniforms.water.value = simA.texture; pass(viewMat, null); };
  still();
  // show the water only after a frame with the type is on screen
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('gl-on')));
  const repaint = () => { paintFloor(); if (reduce) still(); };
  try { document.fonts.addEventListener('loadingdone', repaint); } catch (e) {}
  setTimeout(repaint, 1500);
  if (reduce) addEventListener('resize', () => setTimeout(still, 200));
}
start();
