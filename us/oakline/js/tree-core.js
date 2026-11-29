/* OAKLINE tree engine: procedural oak / pine as smooth tapered tubes + instanced leaves.
   Growth, defect highlighting and pruning run in the vertex shader, so animating costs nothing on the CPU. */
import * as THREE from '../vendor/three.module.min.js';

export function rng(seed) {
  let s = seed | 0;
  const r = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  r.range = (a, b) => a + r() * (b - a);
  return r;
}

const UP = new THREE.Vector3(0, 1, 0);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const perp = d => new THREE.Vector3().crossVectors(d, Math.abs(d.y) < .92 ? UP : V(1, 0, 0)).normalize();

/* ---------------- structure ---------------- */
export function growTree(o = {}) {
  const R = rng(o.seed ?? 7);
  const kind = o.kind || 'oak';
  const maxGen = o.maxGen ?? 6;
  const leafN = o.leafN ?? 22;
  const branches = [], leaves = [];

  function addLeaves(p, d, grow, bid, n, spread) {
    for (let i = 0; i < n; i++) {
      const off = V(R.range(-1, 1), R.range(-.45, .8), R.range(-1, 1)).normalize().multiplyScalar(Math.pow(R(), .55) * spread);
      const pos = p.clone().add(off).addScaledVector(d, spread * .25);
      // leaves face the sky and the outside of the crown, with natural scatter
      const out = V(pos.x, 0, pos.z).normalize().multiplyScalar(.6).add(V(0, 1, 0)).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), out);
      q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(R.range(-.9, .9), R.range(-.9, .9), R.range(0, 6.28))));
      leaves.push({ p: pos, q, s: R.range(.55, .95), grow, bid, fall: R() });
    }
  }

  function branch(pos, dir, len, rad, gen, grow, parent) {
    const b = { id: branches.length, parent, gen, pts: [pos.clone()], rad: [rad], grow, kids: [], def: 0 };
    branches.push(b); if (parent >= 0) branches[parent].kids.push(b.id);
    const n = gen < 2 ? 7 : gen < 4 ? 5 : 4;
    const taper = kind === 'pine' && gen === 0 ? .08 : gen === 0 ? .58 : .5;
    let p = pos.clone(), d = dir.clone();
    const wob = gen === 0 ? .05 : .11;
    for (let i = 1; i <= n; i++) {
      d.x += R.range(-wob, wob); d.z += R.range(-wob, wob); d.y += R.range(-wob * .5, wob * .5);
      if (kind === 'oak') {
        d.y += gen < 3 ? .035 : -.03 * (1 - Math.abs(d.y));   // young wood reaches up, outer limbs settle
        if (gen >= 1) { const h = V(d.x, 0, d.z).normalize(); d.addScaledVector(h, .025); } // crown spreads
      } else if (kind === 'pine' && gen > 0) d.y += -.02;
      d.normalize();
      p = p.clone().addScaledVector(d, len / n);
      b.pts.push(p); b.rad.push(rad * (1 - (1 - taper) * i / n));
    }
    const endR = rad * taper;
    const leafy = o.leafless ? false : true;
    if (kind === 'pine') return pineKids(b, d, len, rad, gen, grow);
    if (gen >= maxGen || endR < .009) { if (leafy) { addLeaves(p, d, grow + 1, b.id, leafN, .42); addLeaves(b.pts[n - 1], d, grow + .8, b.id, leafN >> 1, .36); } return b; }
    if (leafy && gen >= maxGen - 2) for (let i = 1; i < b.pts.length; i++) addLeaves(b.pts[i], d, grow + i / n, b.id, Math.round(leafN / (gen >= maxGen - 1 ? 2.5 : 5)), .34);
    const kids = gen === 0 ? (o.scaffolds ?? 5) : (R() < .5 ? 3 : 2);
    let az = R.range(0, 6.283);
    for (let k = 0; k < kids; k++) {
      az += 2.39996;
      const t = gen === 0 ? R.range(.62, .98) : R.range(.55, .98);
      const f = t * n, i0 = Math.min(n - 1, Math.floor(f));
      const start = b.pts[i0].clone().lerp(b.pts[i0 + 1], f - i0);
      const rAt = rad * (1 - (1 - taper) * t);
      const side = perp(d).applyAxisAngle(d, az);
      const spread = gen === 0 ? R.range(.62, .95) : R.range(.38, .78);
      const cd = d.clone().multiplyScalar(Math.cos(spread)).addScaledVector(side, Math.sin(spread)).normalize();
      if (gen === 0) cd.y = Math.max(cd.y, .45);
      branch(start, cd, len * (gen === 0 ? R.range(.95, 1.15) : R.range(.68, .84)), Math.min(rAt * .78, endR * R.range(.85, 1.1)) * (gen === 0 ? 1.15 : 1), gen + 1, grow + 1 + t * .4, b.id);
    }
    if (gen > 0 && gen < maxGen - 1 && R() < .55) branch(p, d, len * .6, endR * .85, gen + 1, grow + 1, b.id);
    return b;
  }

  function pineKids(b, d, len, rad, gen, grow) {
    const p = b.pts[b.pts.length - 1];
    if (gen === 0) {
      const whorls = 15;
      for (let w = 0; w < whorls; w++) {
        const t = .58 + .42 * (w / whorls);
        const f = t * (b.pts.length - 1), i0 = Math.min(b.pts.length - 2, Math.floor(f));
        const start = b.pts[i0].clone().lerp(b.pts[i0 + 1], f - i0);
        const per = 3 + (R() < .5 ? 1 : 0);
        const az0 = R.range(0, 6.28);
        for (let k = 0; k < per; k++) {
          const az = az0 + k / per * 6.283 + R.range(-.3, .3);
          const cd = V(Math.cos(az), R.range(-.05, .35), Math.sin(az)).normalize();
          const L = len * .16 * (1.15 - t) * R.range(.8, 1.2) + .4;
          branch(start, cd, L, rad * .14, 1, grow + t * 1.5, b.id);
        }
      }
      addLeaves(p, d, grow + 2, b.id, leafN, .45);
    } else if (gen === 1) {
      for (let i = 1; i < b.pts.length; i++) addLeaves(b.pts[i], d, grow + 1, b.id, leafN >> 1, .42);
      addLeaves(p, d, grow + 1, b.id, leafN, .5);
    }
    return b;
  }

  if (kind === 'pine') branch(V(0, 0, 0), V(R.range(-.02, .02), 1, R.range(-.02, .02)).normalize(), o.height ?? 11, o.radius ?? .26, 0, 0, -1);
  else branch(V(0, 0, 0), V(R.range(-.05, .05), 1, R.range(-.05, .05)).normalize(), o.trunk ?? 2.7, o.radius ?? .34, 0, 0, -1);

  // roots: same rules, pulled down and out
  const roots = [];
  if (o.roots) {
    const RR = rng((o.seed ?? 7) + 99);
    const root = (pos, dir, len, rad, gen, grow) => {
      const b = { pts: [pos.clone()], rad: [rad], grow, def: 0 };
      roots.push(b);
      let p = pos.clone(), d = dir.clone();
      for (let i = 1; i <= 8; i++) {
        d.x += RR.range(-.2, .2); d.z += RR.range(-.2, .2); d.y += RR.range(-.09, .03) - .012 * gen; d.normalize();
        p = p.clone().addScaledVector(d, len / 8); if (p.y > -.05) p.y = -.05 - RR() * .04;
        b.pts.push(p); b.rad.push(rad * (1 - .7 * i / 8));
      }
      if (gen >= 3) return;
      const kids = RR() < .5 ? 2 : 3;
      for (let k = 0; k < kids; k++) {
        const t = RR.range(.35, 1), f = t * 8, i0 = Math.min(7, Math.floor(f));
        const st = b.pts[i0].clone().lerp(b.pts[i0 + 1], f - i0);
        const cd = d.clone().addScaledVector(perp(d).applyAxisAngle(d, RR.range(0, 6.28)), RR.range(.5, .9)).normalize();
        root(st, cd, len * RR.range(.55, .75), rad * (1 - .7 * t) * .8, gen + 1, grow + 1 + t * .5);
      }
    };
    const N = 9;
    for (let i = 0; i < N; i++) { const a = i / N * 6.283 + RR.range(-.2, .2); root(V(Math.cos(a) * .16, .12, Math.sin(a) * .16), V(Math.cos(a), RR.range(-.45, -.2), Math.sin(a)).normalize(), RR.range(2.8, 3.8), .13, 0, 0); }
  }

  const maxGrow = Math.max(...branches.map(b => b.grow)) + 1.4;
  const bbox = new THREE.Box3(); branches.forEach(b => b.pts.forEach(p => bbox.expandByPoint(p))); leaves.forEach(l => bbox.expandByPoint(l.p));
  return { branches, leaves, roots, maxGrow, bbox, kind };
}

/* pick defect limbs spread around the crown; their whole subtree is flagged */
export function markDefects(tree, count, seed = 3) {
  const R = rng(seed), { branches, leaves } = tree;
  const c = branches.filter(b => b.gen === 2 || b.gen === 3).map(b => { const m = b.pts[2]; return { b, az: Math.atan2(m.z, m.x), y: m.y }; }).sort(() => R() - .5);
  const chosen = [];
  for (const x of c) { if (chosen.length >= count) break; if (chosen.every(o => Math.hypot(Math.atan2(Math.sin(o.az - x.az), Math.cos(o.az - x.az)) * 1.5, (o.y - x.y) * .5) > 1)) chosen.push(x); }
  const set = new Set();
  chosen.forEach(x => { const st = [x.b.id]; while (st.length) { const b = branches[st.pop()]; b.def = 1; set.add(b.id); st.push(...b.kids); } });
  leaves.forEach(l => { l.def = set.has(l.bid) ? 1 : 0; });
  return chosen.length;
}

/* ---------------- geometry ---------------- */
function tubes(list, quality = 1) {
  const pos = [], nor = [], cen = [], base = [], grw = [], def = [], uv = [], idx = [];
  let v0 = 0;
  for (const b of list) {
    const gen = b.gen ?? 3;
    const curve = new THREE.CatmullRomCurve3(b.pts, false, 'centripetal');
    const S = Math.max(3, Math.round((gen < 1 ? 28 : gen < 2 ? 18 : gen < 4 ? 9 : 5) * quality));
    const Rn = Math.max(4, Math.round((gen < 1 ? 16 : gen < 2 ? 10 : gen < 4 ? 7 : 5) * Math.min(1, quality + .2)));
    const fr = curve.computeFrenetFrames(S, false);
    const span = b.pts.length - 1;
    for (let j = 0; j <= S; j++) {
      const t = j / S, c = curve.getPointAt(t);
      const f = t * span, i0 = Math.min(span - 1, Math.floor(f));
      let r = b.rad[i0] + (b.rad[i0 + 1] - b.rad[i0]) * (f - i0);
      if (gen === 0 && t < .12) r *= 1 + (1 - t / .12) ** 2 * .55; // root flare
      const N = fr.normals[j], B = fr.binormals[j];
      for (let k = 0; k <= Rn; k++) {
        const a = k / Rn * Math.PI * 2, cs = Math.cos(a), sn = Math.sin(a);
        const nx = cs * N.x + sn * B.x, ny = cs * N.y + sn * B.y, nz = cs * N.z + sn * B.z;
        pos.push(c.x + nx * r, c.y + ny * r, c.z + nz * r); nor.push(nx, ny, nz);
        cen.push(c.x, c.y, c.z); base.push(b.pts[0].x, b.pts[0].y, b.pts[0].z);
        grw.push(b.grow + t); def.push(b.def || 0); uv.push(k / Rn, t * span * r * 0 + t * (b.len || span));
      }
    }
    for (let j = 0; j < S; j++) for (let k = 0; k < Rn; k++) {
      const a = v0 + j * (Rn + 1) + k, c = a + Rn + 1;
      idx.push(a, c, a + 1, a + 1, c, c + 1);
    }
    v0 += (S + 1) * (Rn + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aCenter', new THREE.Float32BufferAttribute(cen, 3));
  g.setAttribute('aBase', new THREE.Float32BufferAttribute(base, 3));
  g.setAttribute('aGrow', new THREE.Float32BufferAttribute(grw, 1));
  g.setAttribute('aDef', new THREE.Float32BufferAttribute(def, 1));
  g.setIndex(idx);
  return g;
}

function leafGeometry(kind) {
  const w = kind === 'pine' ? .012 : .055, h = kind === 'pine' ? .26 : .17;
  const sh = new THREE.Shape();
  sh.moveTo(0, 0); sh.bezierCurveTo(w, h * .2, w * 1.15, h * .62, 0, h); sh.bezierCurveTo(-w * 1.15, h * .62, -w, h * .2, 0, 0);
  const g = new THREE.ShapeGeometry(sh, 4);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, (x / w) ** 2 * .012 - (y / h) * (1 - y / h) * .03); }
  g.translate(0, -h * .15, 0);
  g.computeVertexNormals();
  return g;
}

/* ---------------- shader injection ---------------- */
const GROW_VS = `
  float gk = smoothstep(aGrow - 0.45, aGrow, uGrow) * (1.0 - aDef * uCut);
  vec3 thick = aCenter + (transformed - aCenter) * uThick;
  transformed = mix(aBase, thick, gk);`;
function inject(mat, U, part) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    if (part === 'bark') {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 aCenter; attribute vec3 aBase; attribute float aGrow; attribute float aDef;\nuniform float uGrow, uThick, uCut;\nvarying float vDef; varying vec2 vBark;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + GROW_VS + '\nvDef = aDef; vBark = uv;');
      if (sh.fragmentShader) sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uFlag; uniform vec3 uHi; varying float vDef; varying vec2 vBark;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float ridge = sin(vBark.x * 44.0 + sin(vBark.y * 3.1 + vBark.x * 7.0) * 2.2 + sin(vBark.y * 13.0) * .35) * 0.5 + 0.5;
          diffuseColor.rgb *= 0.86 + 0.16 * smoothstep(0.2, 0.9, ridge);
          diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - uFlag * 0.55), uHi, vDef * uFlag);`);
    } else if (part === 'leaf') {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aGrow; attribute float aDef; attribute float aFall;\nuniform float uGrow, uLeaf, uCut, uFlag;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float ls = smoothstep(aGrow - 0.2, aGrow + 0.55, uGrow) * smoothstep(aFall - 0.12, aFall, uLeaf) * (1.0 - aDef * max(uCut, uFlag));
          transformed *= ls;`);
    }
  };
  mat.customProgramCacheKey = () => part + '-oak';
}

/* ---------------- build ---------------- */
export function buildTree(tree, o = {}) {
  const U = {
    uGrow: { value: tree.maxGrow }, uThick: { value: 1 }, uCut: { value: 0 },
    uFlag: { value: 0 }, uLeaf: { value: 1 }, uHi: { value: new THREE.Color(o.hi ?? 0xd9dccf) }
  };
  const group = new THREE.Group();
  const bark = new THREE.MeshStandardMaterial({ color: o.barkColor ?? 0x211e1a, roughness: .95, metalness: 0 });
  inject(bark, U, 'bark');
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  inject(depth, U, 'bark');
  const bMesh = new THREE.Mesh(tubes(tree.branches, o.quality ?? 1), bark);
  bMesh.castShadow = true; bMesh.receiveShadow = true; bMesh.customDepthMaterial = depth;
  group.add(bMesh);

  let lMesh = null;
  if (tree.leaves.length) {
    const g = leafGeometry(tree.kind);
    const n = tree.leaves.length;
    const aG = new Float32Array(n), aD = new Float32Array(n), aF = new Float32Array(n);
    const lm = new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: .78, metalness: 0 });
    inject(lm, U, 'leaf');
    const ld = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
    inject(ld, U, 'leaf');
    lMesh = new THREE.InstancedMesh(g, lm, n);
    lMesh.customDepthMaterial = ld;
    const m = new THREE.Matrix4(), sc = new THREE.Vector3(), col = new THREE.Color();
    const pal = (o.leafColors ?? [0x3f5a32, 0x4a6638, 0x557140, 0x5f7748, 0x38512e, 0x6b7a4c]).map(c => new THREE.Color(c));
    const R = rng(11);
    tree.leaves.forEach((l, i) => {
      sc.setScalar(l.s); m.compose(l.p, l.q, sc); lMesh.setMatrixAt(i, m);
      col.copy(pal[Math.floor(R() * pal.length)]).offsetHSL(R.range(-.01, .01), R.range(-.05, .03), R.range(-.05, .04));
      lMesh.setColorAt(i, col);
      aG[i] = l.grow; aD[i] = l.def || 0; aF[i] = l.fall;
    });
    g.setAttribute('aGrow', new THREE.InstancedBufferAttribute(aG, 1));
    g.setAttribute('aDef', new THREE.InstancedBufferAttribute(aD, 1));
    g.setAttribute('aFall', new THREE.InstancedBufferAttribute(aF, 1));
    lMesh.castShadow = true; lMesh.receiveShadow = true;
    lMesh.frustumCulled = false;
    group.add(lMesh);
  }

  let rMesh = null, RU = null;
  if (tree.roots.length) {
    RU = { uGrow: { value: 0 }, uThick: { value: 1 }, uCut: { value: 0 }, uFlag: { value: 0 }, uHi: U.uHi };
    const rm = new THREE.MeshStandardMaterial({ color: 0x6b5e4b, roughness: .9, emissive: 0x2a2418, emissiveIntensity: 1 });
    inject(rm, RU, 'bark');
    rMesh = new THREE.Mesh(tubes(tree.roots.map(r => ({ ...r, gen: 2 })), .8), rm);
    group.add(rMesh);
  }
  return { group, U, RU, bMesh, lMesh, rMesh };
}
