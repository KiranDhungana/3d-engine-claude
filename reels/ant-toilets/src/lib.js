// Shared building blocks for zach-d-films shorts. Import what a story needs instead of rewriting it:
//   import { mats, box, cyl, shadowAll, ground, hill, stoneWall, banner, army, joseon, pose, STAND, CHEER, idle,
//            hwacha, rocketArrow, holeWorld, smokePuff, volley, LOOKS, stage, lit, storehouse } from './lib.js';
// mats() gives cached materials (X.M = materials(), plus grass, dirt, stones, flags, smoke...).
// LOOKS: field | wall | store | fire | gold | night | studio. Wrap each shot: { build: lit(s1, 'field') } and build its stage with stage(makeStage, size).
import * as THREE from 'three';
import { makeHuman } from './human.js';
import { arrow, glowSprite, sparks, streak, lightShaft } from './props.js';
import { materials } from './materials.js';
import { rng } from './textures.js';
import { kf, lerp, smooth, easeOut, easeIn, easeInOut, range, clamp, V, cam, place, shake } from './anim.js';
let X = null;
export function mats() {
  if (X) return X;
  const M = materials();
  const std = (color, roughness = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  X = {
    M,
    grass: std(0x6aa84f, 1), grassDark: std(0x4f8a3c, 1), dirt: std(0x9c7b55, 1), courtyard: std(0xb7aa94, 0.95),
    stones: [std(0x9d978d, 0.95), std(0x8a847b, 0.95), std(0xaea89c, 0.95), std(0x7d776f, 0.95)],
    paper: std(0xeadfc4, 0.85), twine: std(0x6b4a2e, 0.9), hole: new THREE.MeshBasicMaterial({ color: 0x140c06 }),
    red: std(0xa8231c, 0.75), navy: std(0x23345e, 0.85), white: std(0xece6da, 0.85), lacquer: std(0x26232a, 0.4), lacquerRed: std(0x5a1a1a, 0.45),
    flagRed: std(0xc22a22, 0.8, { side: THREE.DoubleSide }), flagWhite: std(0xf0ebe0, 0.8, { side: THREE.DoubleSide }), flagBlue: std(0x2c4f9a, 0.8, { side: THREE.DoubleSide }),
    tarp: std(0xc9b48c, 0.95, { side: THREE.DoubleSide }), steelHelm: std(0x3a3c42, 0.35, { metalness: 0.8 }),
    smoke: new THREE.MeshStandardMaterial({ color: 0xdcd7ce, roughness: 1, transparent: true, opacity: 0.55, depthWrite: false }),
  };
  return X;
}
export const shadowAll = o => { o.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }); return o; };
export const box = (w, h, d, mat, p = [0, 0, 0], r = [0, 0, 0]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(...p); m.rotation.set(...r); return m; };
export const cyl = (r0, r1, h, mat, seg = 16) => new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat);

// ---------- the world ----------
export function ground(scene, mat, size = 400) {
  const g = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
  g.rotation.x = -Math.PI / 2; g.position.y = -0.003; g.receiveShadow = true; scene.add(g); return g;
}
export function hill(scene, x, z, r, h, mat) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 24), mat); m.scale.set(1, h / r, 1); m.position.set(x, 0, z);
  m.receiveShadow = true; scene.add(m); return m;
}
// a stone wall along x, centred, with battlements; base at y=0
export function stoneWall(len = 16, h = 3, thick = 1.2, seed = 4) {
  const X = mats(); const g = new THREE.Group(); const R = rng(seed);
  const rows = Math.round(h / 0.32);
  for (let r = 0; r < rows; r++) {
    let x = -len / 2 + (r % 2 ? 0.25 : 0);
    while (x < len / 2) {
      const w = 0.45 + R() * 0.35; const ww = Math.min(w, len / 2 - x);
      g.add(box(ww - 0.03, 0.3, thick + R() * 0.04, X.stones[Math.floor(R() * 4)], [x + ww / 2, r * 0.32 + 0.15, (R() - 0.5) * 0.04]));
      x += w;
    }
  }
  for (let x = -len / 2 + 0.35; x < len / 2; x += 1.0) g.add(box(0.55, 0.5, thick, X.stones[Math.floor(R() * 4)], [x, rows * 0.32 + 0.25, 0]));
  return shadowAll(g);
}
// a cloth banner on a pole (flag waves in update)
export function banner(mat, h = 3.2) {
  const X = mats(); const g = new THREE.Group();
  const pole = cyl(0.025, 0.025, h, X.M.woodDark, 8); pole.position.y = h / 2; g.add(pole);
  const geo = new THREE.PlaneGeometry(0.9, 1.2, 8, 4); geo.translate(0.45, 0, 0);
  const flag = new THREE.Mesh(geo, mat); flag.position.y = h - 0.65; g.add(flag);
  const base = geo.attributes.position.array.slice();
  g.wave = t => { const a = geo.attributes.position.array; for (let i = 0; i < a.length; i += 3) { const x = base[i]; a[i + 2] = Math.sin(t * 4 + x * 4) * 0.12 * x; } geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); };
  return shadowAll(g);
}
// an army of simple soldiers (instanced: fast), marching toward +z; update(t, {vz, turn})
export function army(cols, rows, sp, { x0 = 0, z0 = -10, seed = 3, banners = 4 } = {}) {
  const X = mats(); const g = new THREE.Group(); const N = cols * rows; const R = rng(seed);
  const parts = [
    [new THREE.CapsuleGeometry(0.22, 0.62, 4, 10), X.lacquer, [0, 0.75, 0]],
    [new THREE.SphereGeometry(0.15, 14, 10), X.M.skin, [0, 1.35, 0]],
    [new THREE.ConeGeometry(0.21, 0.24, 12), X.lacquerRed, [0, 1.5, 0]],
    [new THREE.CylinderGeometry(0.018, 0.018, 2.5, 6), X.M.woodDark, [0.3, 1.25, 0]],
    [new THREE.ConeGeometry(0.035, 0.18, 6), X.M.steelBright, [0.3, 2.57, 0]],
  ];
  const meshes = parts.map(([geo, mat]) => { const im = new THREE.InstancedMesh(geo, mat, N); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; g.add(im); return im; });
  const base = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) base.push([x0 + (c - (cols - 1) / 2) * sp + (R() - 0.5) * 0.5, z0 - r * sp + (R() - 0.5) * 0.5, R() * 6]);
  const flags = [];
  for (let i = 0; i < banners; i++) { const b = banner([X.flagRed, X.flagWhite, X.flagBlue][i % 3], 3.4); const k = Math.floor(R() * N); flags.push([b, k]); g.add(b); }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), e = new THREE.Euler();
  g.update = (t, { vz = 0.6, turn = 0, run = 0 } = {}) => {
    base.forEach(([bx, bz, ph], i) => {
      const z = bz + vz * t; const bob = Math.abs(Math.sin(t * (6 + run * 4) + ph)) * (0.06 + run * 0.06);
      e.set(0, turn * Math.PI + Math.sin(t * 1.3 + ph) * 0.06, 0); q.setFromEuler(e);
      parts.forEach(([, , off], k) => { p.set(off[0], off[1], off[2]).applyQuaternion(q); p.x += bx; p.y += bob; p.z += z; m.compose(p, q, s); meshes[k].setMatrixAt(i, m); });
    });
    meshes.forEach(im => { im.instanceMatrix.needsUpdate = true; });
    flags.forEach(([b, k]) => { b.position.set(base[k][0] + 0.6, 0, base[k][1] + vz * t); b.wave(t); });
  };
  g.update(0);
  return g;
}

// ---------- people: Joseon defenders and their commander ----------
export function joseonHelmet(tassel = true) {
  const X = mats(); const g = new THREE.Group();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.135, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), X.steelHelm); dome.scale.set(1.02, 1.15, 1.02); g.add(dome);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.025, 24), X.steelHelm); brim.position.y = 0.005; g.add(brim);
  const spike = cyl(0.008, 0.02, 0.09, X.M.steelBright, 8); spike.position.y = 0.19; g.add(spike);
  if (tassel) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.1, 10), X.red); t.position.y = 0.17; t.rotation.x = Math.PI; g.add(t); }
  return shadowAll(g);
}
export function joseon(outfit = 'archer', { robe = 'navy', commander = false } = {}) {
  const X = mats(); const h = makeHuman(outfit);
  const rc = commander ? X.red : X[robe];
  h.root.traverse(c => { if (!c.isMesh) return; if (c.material === X.M.cloth) c.material = rc; else if (c.material === X.M.clothGrey) c.material = X.white; });
  const helm = joseonHelmet(true); helm.position.set(0, 0.12, -0.005); h.j.head.add(helm);
  return h;
}
export const STAND = { lSh: [0.05, 0, 0.16], rSh: [0.05, 0, -0.16], lEl: [-0.25, 0, 0], rEl: [-0.25, 0, 0], lHip: [0, 0, 0.07], rHip: [0, 0, -0.07], lAn: [0, 0, -0.07], rAn: [0, 0, 0.07] };
export const idle = (t, k = 1) => Math.sin(t * 1.6) * 0.012 * k;
export function pose(h, t, extra = {}) { const p = { ...STAND, ...extra }; p.chest = [idle(t) + (extra.chest?.[0] || 0), extra.chest?.[1] || 0, extra.chest?.[2] || 0]; h.setPose(p); }
export const CHEER = { lSh: [0, 0, 2.5], rSh: [0, 0, -2.5], lEl: [-0.3, 0, 0], rEl: [-0.3, 0, 0] };

// ---------- the hwacha ----------
export function rocketArrow() {
  const X = mats(); const a = arrow();
  const tube = cyl(0.017, 0.017, 0.17, X.paper, 14); tube.rotation.x = Math.PI / 2; tube.position.z = -0.15; a.add(tube);
  for (const z of [-0.08, -0.22]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.0175, 0.003, 6, 16), X.twine); w.position.z = z; a.add(w); }
  const fuse = cyl(0.0025, 0.0025, 0.05, X.twine, 6); fuse.rotation.x = Math.PI / 2; fuse.position.z = -0.255; a.add(fuse);
  return shadowAll(a);
}
export const GRID = 10, HX = 0.085, HY = 0.066, FACE_Z = 0.226;
// launcher face points +z (tilted up by `tilt`); a.arrows[i] sit in the holes when loaded
export function hwacha({ tilt = 0.42, loaded = 0 } = {}) {
  const X = mats(), M = X.M; const g = new THREE.Group();
  for (const s of [-1, 1]) { // wheels
    const w = new THREE.Group(); w.position.set(s * 0.72, 0.55, 0.05);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.045, 10, 36), M.woodDark); rim.rotation.y = Math.PI / 2; w.add(rim);
    const hub = cyl(0.08, 0.08, 0.16, M.woodDark); hub.rotation.z = Math.PI / 2; w.add(hub);
    for (let k = 0; k < 10; k++) { const sp = box(0.03, 0.9, 0.03, M.wood); sp.rotation.x = k * Math.PI / 10; w.add(sp); }
    g.add(w);
  }
  const axle = cyl(0.04, 0.04, 1.5, M.woodDark); axle.rotation.z = Math.PI / 2; axle.position.set(0, 0.55, 0.05); g.add(axle);
  for (const s of [-1, 1]) g.add(box(0.09, 0.09, 2.3, M.wood, [s * 0.46, 0.62, -0.35], [0.06, 0, 0]));
  g.add(box(1.0, 0.06, 0.9, M.wood, [0, 0.66, 0]));
  g.add(box(0.06, 0.55, 0.06, M.woodDark, [0, 0.38, -1.2])); // rest leg at the back
  const L = new THREE.Group(); L.position.set(0, 0.95, 0.05); L.rotation.x = -tilt; g.add(L);
  L.add(box(GRID * HX + 0.12, GRID * HY + 0.12, 0.45, M.wood));
  for (const s of [-1, 1]) L.add(box(0.05, GRID * HY + 0.18, 0.5, M.woodDark, [s * (GRID * HX / 2 + 0.08), 0, 0]));
  L.add(box(GRID * HX + 0.22, 0.05, 0.5, M.woodDark, [0, GRID * HY / 2 + 0.09, 0]));
  const holes = [], arrows = [];
  const holeGeo = new THREE.CircleGeometry(0.022, 14);
  for (let r = 0; r < GRID; r++) for (let c = 0; c < GRID; c++) {
    const hx = (c - (GRID - 1) / 2) * HX, hy = (r - (GRID - 1) / 2) * HY;
    const hole = new THREE.Mesh(holeGeo, X.hole); hole.position.set(hx, hy, FACE_Z + 0.001); L.add(hole); holes.push(hole);
  }
  g.launcher = L; g.holes = holes; g.arrows = arrows;
  g.load = (n = GRID * GRID) => { for (let i = arrows.length; i < n; i++) { const a = rocketArrow(); const h = holes[i]; a.position.set(h.position.x, h.position.y, FACE_Z + 0.28); L.add(a); arrows.push(a); } };
  if (loaded) g.load(loaded);
  return shadowAll(g);
}
// where hole i is, and which way it points, in world space
export function holeWorld(cart, i) {
  cart.updateMatrixWorld(true);
  const h = cart.holes[i]; const p = cart.launcher.localToWorld(h.position.clone());
  const d = new THREE.Vector3(0, 0, 1).transformDirection(cart.launcher.matrixWorld);
  return { p, d };
}
// a puff of smoke: a few soft spheres that grow and rise
export function smokePuff(seed = 1, n = 5) {
  const X = mats(); const g = new THREE.Group(); const R = rng(seed);
  for (let i = 0; i < n; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), X.smoke.clone()); s.userData.o = [R() - 0.5, R() * 0.5, R() - 0.5, 0.6 + R() * 0.6]; g.add(s); }
  g.update = (t, size = 1) => {
    g.children.forEach(s => { const [ox, oy, oz, k] = s.userData.o; const a = clamp(t * 3) * clamp(1 - t / 3.5); s.visible = t > 0 && a > 0.01; s.position.set(ox * size * (1 + t), oy * size + t * 0.35 * size, oz * size * (1 + t)); s.scale.setScalar(size * k * (0.4 + t * 0.6)); s.material.opacity = 0.55 * a; });
  };
  g.update(-1);
  return g;
}
// the volley: 100 rockets with flame, glow and trails, launched in a ripple from the cart (t = time since launch)
export function volley(scene, cart, { speed = 34, spreadSeed = 5, stagger = 0.008 } = {}) {
  const R = rng(spreadSeed); const items = [];
  for (let i = 0; i < GRID * GRID; i++) {
    const { p, d } = holeWorld(cart, i);
    const dir = d.clone().add(V((R() - 0.5) * 0.08, (R() - 0.5) * 0.06, (R() - 0.5) * 0.08)).normalize();
    const fl = glowSprite(0xff9a40, 0.18); const tr = streak(0xffd9a0); scene.add(fl, tr);
    items.push({ p0: p, dir, t0: i * stagger + R() * 0.05, fl, tr, ar: cart.arrows[i] });
  }
  return t => {
    items.forEach(it => {
      const tt = t - it.t0;
      if (tt <= 0) { it.fl.visible = false; it.tr.visible = false; if (it.ar) it.ar.visible = true; return; }
      if (it.ar) it.ar.visible = false;
      const pos = it.p0.clone().addScaledVector(it.dir, speed * tt * (0.4 + Math.min(tt, 1) * 0.6)).add(V(0, -2.2 * tt * tt, 0));
      it.fl.visible = true; it.fl.position.copy(pos); it.fl.scale.setScalar(0.25 + 0.1 * Math.sin(tt * 40)); it.fl.material.opacity = 0.95;
      const back = pos.clone().addScaledVector(it.dir, -Math.min(2.5, tt * 12));
      it.tr.set(back, pos, 0.012, 0.6);
    });
  };
}

// ---------- light: one look per shot (the stage's sun, sky and haze, and the grade and ambient occlusion) ----------
export const LOOKS = {
  // morning over the battlefield: a warm low sun, a hazy horizon, gentle contrast
  field: { stage: { sunDir: [-10, 9, 6], sun: 2.6, sunColor: 0xffe2b8, hemi: 0.55, hemiSky: 0xbfd6f0, hemiGround: 0x6f7a4a,
    sky: { top: 0x3f7fc8, mid: 0x86b6e6, horizon: 0xf1dcc0, floorC: 0xe8d6bc }, fog: [0xdfd2c0, 35, 140] },
    post: { grade: { tint: [1.04, 1.0, 0.94], sat: 1.06, contrast: 1.06 }, ao: 1.0 } },
  // the wall: the same morning, closer
  wall: { stage: { sunDir: [-6, 7, 8], sun: 2.6, sunColor: 0xffe2b8, hemi: 0.5, hemiSky: 0xbfd6f0, hemiGround: 0x6f7a4a,
    sky: { top: 0x3f7fc8, mid: 0x86b6e6, horizon: 0xf1dcc0 }, fog: [0xdfd2c0, 12, 60] },
    post: { grade: { tint: [1.04, 1.0, 0.95], sat: 1.05, contrast: 1.08 }, ao: 1.2 } },
  // the storehouse: dark, warm, one shaft of sun through a barred window
  store: { stage: { sunDir: [-9, 6, 0.6], sun: 3.4, sunColor: 0xffd49a, hemi: 0.16, hemiSky: 0xffe0b0, hemiGround: 0x3a2a1c, rim: 0.25, rimColor: 0xffd0a0,
    env: 0.35, fog: [0x2a1d14, 4, 16] },
    post: { grade: { tint: [1.08, 1.0, 0.9], sat: 1.08, contrast: 1.14, lift: [0.025, 0.012, 0.0], vignette: 0.42 }, ao: 1.4 } },
  // the launch: fire and smoke, punchy
  fire: { stage: { sunDir: [-8, 8, 5], sun: 2.2, sunColor: 0xffd0a0, hemi: 0.45, hemiSky: 0xc8d4e6, hemiGround: 0x5a5040,
    sky: { top: 0x35679f, mid: 0x7ea2c8, horizon: 0xe8c9a6 }, fog: [0xc9bba8, 10, 70] },
    post: { grade: { tint: [1.06, 0.99, 0.92], sat: 1.1, contrast: 1.12 }, ao: 1.0 } },
  // the payoff: golden hour, long shadows
  gold: { stage: { sunDir: [-10, 4.5, 3], sun: 3.0, sunColor: 0xffc27a, hemi: 0.4, hemiSky: 0xd6c6e6, hemiGround: 0x5a4a30,
    sky: { top: 0x4a6aa8, mid: 0xc79a8c, horizon: 0xffc58a, floorC: 0xf0b888 }, fog: [0xf0c9a0, 18, 90] },
    post: { grade: { tint: [1.1, 1.0, 0.88], sat: 1.1, contrast: 1.1, lift: [0.02, 0.008, 0.0] }, ao: 1.1 } },
  // moonlit: cold blue, dark sky, soft contrast
  night: { stage: { sunDir: [6, 9, 4], sun: 1.3, sunColor: 0xa9c4ff, hemi: 0.3, hemiSky: 0x5a6fa8, hemiGround: 0x1c2233, rim: 1.6, rimColor: 0x9fc0ff, env: 0.4,
    sky: { top: 0x070b1c, mid: 0x14204a, horizon: 0x3a4a7a, floorC: 0x2a3550 }, fog: [0x1a2240, 20, 90] },
    post: { grade: { tint: [0.9, 0.97, 1.1], sat: 0.9, contrast: 1.08, lift: [0.0, 0.01, 0.03], vignette: 0.4 }, ao: 1.0 } },
  // the engine's default blue studio sky, with AO and a light grade
  studio: { stage: {}, post: { grade: { sat: 1.04, contrast: 1.04 }, ao: 0.9 } },
};
let LOOK = LOOKS.field;
// studio backdrops: a seamless coloured cyclorama for explaining shots (Zack D. style). Use LOOKS.teal (or orange, pink,
// yellow, purple, mint, white) and put studioFloor(scene, 'teal') in the shot: the floor, the haze and the sky are one colour.
const STUDIO = { teal: 0x34b3c4, orange: 0xf29a3a, pink: 0xf07aa8, yellow: 0xf2cf4a, purple: 0x8a6ad8, mint: 0x6fd3a6, white: 0xe9ecef };
const _sh = (c, k) => { const x = new THREE.Color(c).multiplyScalar(k); return x.getHex(); };
for (const [name, c] of Object.entries(STUDIO)) LOOKS[name] = { stage: { sunDir: [-4, 9, 7], sun: 2.2, sunColor: 0xfff6ec, hemi: 0.9, hemiSky: 0xffffff, hemiGround: _sh(c, 0.6), rim: 1.0, rimColor: 0xffffff, env: 0.8,
  sky: { top: _sh(c, 0.82), mid: _sh(c, 0.95), horizon: c, floorC: c }, fog: [c, 14, 46] },
  post: { grade: { sat: 1.08, contrast: 1.05, vignette: 0.32 }, ao: 0.9 } };
export function studioFloor(scene, name = 'teal', size = 400) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(size, 0.2, size), new THREE.MeshStandardMaterial({ color: STUDIO[name] ?? name, roughness: 0.95 }));
  m.position.y = -0.1; m.receiveShadow = true; scene.add(m); return m;
}
export const STUDIO_COLORS = Object.keys(STUDIO);
export const stage = (makeStage, size = 30) => makeStage({ shadowSize: size, ...LOOK.stage });
// a shot built under a look: its stage takes the look's light, and its frames the look's grade (a shot can still override)
export const lit = (build, look) => (o) => {
  LOOK = LOOKS[look];
  const shot = build(o);
  shot.look = look;      // main.js: the film light of this mood
  const up = shot.update, post = LOOKS[look].post;
  shot.update = (t, T) => { const r = up(t, T) || {}; return { ...post, ...r, grade: { ...post.grade, ...(r.grade || {}) } }; };
  return shot;
};
// the storehouse: plank walls round the cart, a barred window on the left with a shaft of sun through it
export function storehouse(scene, t0 = 0) {
  const X = mats(), M = X.M; const g = new THREE.Group();
  const wall = (w, h, p, r) => { const m = box(w, h, 0.12, M.woodDark, p, r); g.add(m); return m; };
  wall(9, 4, [0, 2, -3.2], [0, 0, 0]);                      // back
  wall(9, 4, [0, 2, 7.5], [0, 0, 0]);                       // behind the camera
  wall(10.8, 4, [4.2, 2, 2.2], [0, Math.PI / 2, 0]);        // right
  // left wall with a window opening (x = -4.2), the window centred at z 0.4, y 2.3
  wall(4.3, 4, [-4.2, 2, -1.75 - 0.6], [0, Math.PI / 2, 0]);
  wall(6.5, 4, [-4.2, 2, 4.35], [0, Math.PI / 2, 0]);
  wall(1.3, 1.65, [-4.2, 0.82, 0.4], [0, Math.PI / 2, 0]);
  wall(1.3, 1.4, [-4.2, 3.3, 0.4], [0, Math.PI / 2, 0]);
  for (const dz of [-0.36, -0.12, 0.12, 0.36]) g.add(box(0.05, 0.95, 0.05, M.steelDark, [-4.2, 2.12, 0.4 + dz]));
  g.add(box(9, 0.12, 10.8, M.woodDark, [0, 4.05, 2.2]));    // roof
  for (let x = -3.6; x <= 3.6; x += 1.2) g.add(box(0.14, 0.14, 10.6, M.wood, [x, 3.9, 2.2])); // beams
  shadowAll(g); scene.add(g);
  const shafts = [lightShaft(V(-4.2, 2.3, 0.4), V(-0.4, 0.0, 0.6), 0.45, 1.25, 0xffd9a0, 0.42), lightShaft(V(-4.2, 2.3, 0.4), V(-1.2, 0.0, 1.6), 0.3, 0.9, 0xffe6c0, 0.18)];
  shafts.forEach(s => scene.add(s));
  // dust in the beam
  const dust = sparks(140, { speed: 0.06, spread: 3, gravity: 0.01, life: 99, size: 0.012, seed: 6, color: [0.9, 0.8, 0.6], dir: V(0, 1, 0) });
  dust.position.set(-1.8, 1.0, 0.6); scene.add(dust);
  return t => { shafts.forEach(s => s.tick(t + t0)); dust.update(4 + ((t + t0) % 30)); };
}

