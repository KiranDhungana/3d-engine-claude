// An Oregon beach kit (1970) for the exploding-whale Short: sand, dunes with grass, a moving sea with foam, a far headland,
// a cartoon sperm whale (X eyes), what's left of it, pink-and-grey blubber chunks (rain and burst, cartoony, never bloody),
// dynamite crates, a rope line, a 1970s sedan that can be crushed, seagulls, stink lines, a blast, a lightbulb,
// 1970s onlookers, highway officials in hard hats and a newsman with a 16 mm film camera.
//   beach(scene): sea toward -z (shore at z = -9), dunes beyond z = 30; the whale lies at the origin along x, head to +x.
//   Rope line at z = 13, crowd behind it; the car parks near (9, 0, 19).
import * as THREE from 'three';
import { makeStick } from './stick.js';
import { hat } from './city.js';
import { accessorize } from './accessories.js';
import { labelTex } from './things.js';

const std = (c, r = 0.9, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...o });
const box = (w, h, d, m, p = [0, 0, 0], r = [0, 0, 0]) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(...p); b.rotation.set(...r); return b; };
const cyl = (r0, r1, h, m, p = [0, 0, 0], seg = 14) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); c.position.set(...p); return c; };
const sph = (r, m, p = [0, 0, 0], s = [1, 1, 1]) => { const x = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), m); x.position.set(...p); x.scale.set(...s); return x; };
export const shadowAll = o => { o.traverse(c => { if (c.isMesh && !c.userData.noShadow) { c.castShadow = true; c.receiveShadow = true; } }); return o; };
const R = seed => { let a = seed * 9301 + 49297; return () => ((a = (a * 16807) % 2147483647) - 1) / 2147483646; };
const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const tick = (scene, f) => { (scene.userData.ticks ||= []).push(f); };

// ---------- materials ----------
let _sand = null;
function sandTex() {
  if (_sand) return _sand;
  _sand = canvasTex(512, 512, (x, w, h) => { const r = R(3); x.fillStyle = '#e4cfa2'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { x.fillStyle = `hsla(${36 + r() * 10},${30 + r() * 25}%,${62 + r() * 22}%,0.5)`; x.fillRect(r() * w, r() * h, 2, 2); }
    for (let i = 0; i < 40; i++) { x.strokeStyle = 'rgba(160,130,90,0.12)'; x.lineWidth = 3; x.beginPath(); const y = r() * h; x.moveTo(0, y); for (let k = 0; k <= 8; k++) x.lineTo(k * w / 8, y + Math.sin(k + i) * 6); x.stroke(); } });
  _sand.wrapS = _sand.wrapT = THREE.RepeatWrapping; _sand.repeat.set(40, 40); return _sand;
}
export const BM = {
  sand: () => std(0xffffff, 0.95, { map: sandTex() }),
  wet: std(0xb8a07a, 0.5),
  sea: std(0x3f8fa8, 0.25, { metalness: 0.1 }),
  foam: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, transparent: true, opacity: 0.85 }),
  dune: std(0xd9c08e, 0.95), grass: std(0x7a8a48, 0.9), drift: std(0x9a8a74, 0.9),
  whale: std(0x5e6672, 0.55), belly: std(0x9aa2ac, 0.6), ink: new THREE.MeshBasicMaterial({ color: 0x15151a }),
  pink: std(0xf2909e, 0.55), pink2: std(0xe87888, 0.5), skin: std(0x6a7280, 0.6),
  wood: std(0xb08250, 0.85), red: std(0xc8322a, 0.6),
};

// ---------- the beach ----------
export function beach(scene, { seed = 3, size = 500, sea = true, dunes = true, headland = true } = {}) {
  const r = R(seed);
  const g = new THREE.Mesh(new THREE.PlaneGeometry(size, size), BM.sand()); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; scene.add(g);
  const wet = new THREE.Mesh(new THREE.PlaneGeometry(size, 9), BM.wet); wet.rotation.x = -Math.PI / 2; wet.position.set(0, 0.01, -13); wet.receiveShadow = true; scene.add(wet);
  if (sea) {
    const geo = new THREE.PlaneGeometry(size, 300, 80, 40); geo.rotateX(-Math.PI / 2); geo.translate(0, 0.03, -167);
    const m = new THREE.Mesh(geo, BM.sea); m.receiveShadow = true; scene.add(m);
    const pos = geo.attributes.position, base = Float32Array.from(pos.array);
    const foams = [0, 1, 2].map(i => { const f = new THREE.Mesh(new THREE.PlaneGeometry(size, 0.6 + i * 0.3), BM.foam); f.rotation.x = -Math.PI / 2; f.userData.noShadow = true; scene.add(f); return f; });
    tick(scene, t => {
      for (let i = 0; i < pos.count; i++) { const x = base[i * 3], z = base[i * 3 + 2]; pos.setY(i, 0.03 + (Math.sin(x * 0.18 + t * 1.3) * 0.12 + Math.sin(z * 0.25 - t * 1.7) * 0.16) * Math.min(1, (-17 - z) / 12 + 0.25)); }
      pos.needsUpdate = true; geo.computeVertexNormals();
      foams.forEach((f, i) => { const u = (t * 0.16 + i / 3) % 1; f.position.set(0, 0.06, -17 + Math.sin(u * Math.PI) * 6 - i * 1.5); f.material.opacity = 0.85 * Math.sin(u * Math.PI); });
    });
  }
  if (dunes) {
    for (let i = 0; i < 26; i++) { const side = i % 3, x = side === 0 ? -80 + r() * 160 : (side === 1 ? -1 : 1) * (45 + r() * 50), z = side === 0 ? 34 + r() * 40 : -4 + r() * 70;
      const s = 6 + r() * 10, d = sph(1, BM.dune, [x, -s * 0.15, z], [s * 1.6, s * 0.38, s]); d.receiveShadow = true; scene.add(d);
      for (let k = 0; k < 10; k++) { const a = r() * 6.28, rr = r() * 0.8; const gx = x + Math.cos(a) * rr * s * 1.4, gz = z + Math.sin(a) * rr * s * 0.9;
        const ht = s * 0.38 * Math.sqrt(Math.max(0, 1 - rr * rr)) - s * 0.15; const tuft = grassTuft(r); tuft.position.set(gx, ht - 0.05, gz); scene.add(tuft); } }
    for (let i = 0; i < 7; i++) { const l = cyl(0.18, 0.22, 3 + r() * 3, BM.drift, [-40 + r() * 80, 0.15, -5 + r() * 12], 8); l.rotation.set(Math.PI / 2, 0, r() * 3); l.castShadow = true; scene.add(l); }
  }
  if (headland) {
    const h = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.MeshLambertMaterial({ color: 0x4d6a4a })); h.scale.set(90, 38, 60); h.position.set(-170, -8, -140); scene.add(h);
    const h2 = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.MeshLambertMaterial({ color: 0x5f7a5a })); h2.scale.set(70, 26, 50); h2.position.set(190, -8, -170); scene.add(h2);
  }
  return g;
}
function grassTuft(r) { const g = new THREE.Group(); for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.6 + r() * 0.5, 4), BM.grass); b.position.set((r() - 0.5) * 0.3, 0.3, (r() - 0.5) * 0.3); b.rotation.set((r() - 0.5) * 0.6, 0, (r() - 0.5) * 0.6); g.add(b); } return g; }

// ---------- the whale ----------
// a cartoon sperm whale lying on its side-ish, head to +x, about 12 m long, 3 m high. X eyes (it's dead).
export function whale() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const trunk = new THREE.Mesh(new THREE.CapsuleGeometry(1.45, 6, 10, 24), BM.whale); trunk.rotation.z = Math.PI / 2; trunk.position.set(-0.5, 1.4, 0); body.add(trunk);
  const head = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.9, 2.9, 6, 6, 6), BM.whale); rounden(head.geometry, 0.9); head.position.set(3.6, 1.55, 0); body.add(head);
  const jaw = box(3.4, 0.35, 1.0, BM.belly, [3.3, 0.35, 0]); body.add(jaw);
  const belly = sph(1, BM.belly, [0.2, 0.55, 0], [4.6, 0.6, 1.25]); body.add(belly);
  const tail = cyl(0.35, 1.3, 4.2, BM.whale, [-5.6, 1.2, 0], 18); tail.rotation.z = Math.PI / 2; body.add(tail);
  const flukes = new THREE.Group(); flukes.position.set(-7.8, 1.0, 0); body.add(flukes);
  for (const s of [-1, 1]) { const f = sph(1, BM.whale, [0, 0, s * 1.0], [0.9, 0.16, 1.4]); f.rotation.y = s * 0.35; flukes.add(f); }
  flukes.rotation.x = 0.5;
  const fl = sph(1, BM.whale, [2.0, 0.5, 1.5], [1.1, 0.14, 0.5]); fl.rotation.set(0.6, 0.3, -0.2); body.add(fl);
  // X eyes on both sides, near the back of the head
  for (const s of [-1, 1]) { const e = new THREE.Group(); e.position.set(2.2, 1.35, s * 1.47); e.rotation.y = s < 0 ? Math.PI : 0;
    e.add(box(0.36, 0.07, 0.04, BM.ink, [0, 0, 0], [0, 0, 0.785])); e.add(box(0.36, 0.07, 0.04, BM.ink, [0, 0, 0], [0, 0, -0.785])); body.add(e); }
  // wrinkles (sperm whale skin) and a blowhole
  for (let i = 0; i < 9; i++) { const w = new THREE.Mesh(new THREE.TorusGeometry(1.46, 0.025, 6, 30, Math.PI * 0.9), std(0x4e5662, 0.6)); w.position.set(-3.2 + i * 0.55, 1.4, 0); w.rotation.set(0, Math.PI / 2, Math.PI * 0.05); body.add(w); }
  body.add(sph(0.12, BM.ink, [5.4, 2.95, 0.4], [1.4, 0.4, 1]));
  body.rotation.x = 0.12; g.userData.tag = 'whale';
  // puff(k): bloats a little (smell beats); jiggle(t): a wobble
  g.userData.puff = k => body.scale.set(1, 1 + k * 0.06, 1 + k * 0.08);
  return shadowAll(g);
}
function rounden(geo, rr) { const p = geo.attributes.position, v = new THREE.Vector3(); geo.computeBoundingBox(); const b = geo.boundingBox, hx = (b.max.x - b.min.x) / 2, hy = (b.max.y - b.min.y) / 2, hz = (b.max.z - b.min.z) / 2;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const cx = Math.max(-hx + rr, Math.min(hx - rr, v.x)), cy = Math.max(-hy + rr, Math.min(hy - rr, v.y)), cz = Math.max(-hz + rr, Math.min(hz - rr, v.z));
    const d = new THREE.Vector3(v.x - cx, v.y - cy, v.z - cz); if (d.length() > 1e-4) d.setLength(rr); p.setXYZ(i, cx + d.x, cy + d.y, cz + d.z); } geo.computeVertexNormals(); }

// what's left after the blast: the back half still on the sand, torn pink at the front, a scorched crater
export function whaleRemains() {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CapsuleGeometry(1.35, 3.0, 10, 24), BM.whale); trunk.rotation.z = Math.PI / 2; trunk.position.set(-2.2, 1.25, 0); g.add(trunk);
  const tail = cyl(0.35, 1.2, 3.8, BM.whale, [-5.4, 1.1, 0], 18); tail.rotation.z = Math.PI / 2; g.add(tail);
  for (const s of [-1, 1]) { const f = sph(1, BM.whale, [-7.4, 0.9, s * 1.0], [0.9, 0.16, 1.4]); f.rotation.set(0.5, s * 0.35, 0); g.add(f); }
  const torn = lump(1.6, 7, BM.pink); torn.position.set(0.1, 1.15, 0); torn.scale.set(0.7, 0.95, 1); g.add(torn);
  for (let i = 0; i < 5; i++) { const b = lump(0.5 + i * 0.12, 20 + i, i % 2 ? BM.pink2 : BM.pink); b.position.set(0.9 + (i % 3) * 0.6, 0.4 + (i % 2) * 0.6, -1.2 + i * 0.6); g.add(b); }
  const crater = new THREE.Mesh(new THREE.CircleGeometry(4.5, 32), std(0x8a7458, 1)); crater.rotation.x = -Math.PI / 2; crater.position.set(2.5, 0.02, 0); crater.receiveShadow = true; g.add(crater);
  g.rotation.x = 0.1; g.userData.tag = 'whale';
  return shadowAll(g);
}

// ---------- blubber chunks (cartoony: pink meat with a grey skin side) ----------
function lump(s, seed, mat) {
  const geo = new THREE.IcosahedronGeometry(s, 2), p = geo.attributes.position, v = new THREE.Vector3(), r = R(seed);
  const k = [r() * 6, r() * 6, r() * 6];
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = 1 + 0.22 * Math.sin(v.x / s * 2.3 + k[0]) * Math.sin(v.y / s * 2.1 + k[1]) + 0.15 * Math.sin(v.z / s * 3.1 + k[2]); v.multiplyScalar(n); p.setXYZ(i, v.x, v.y * 0.8, v.z); }
  geo.computeVertexNormals(); const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; return m;
}
export function chunk(s = 0.4, seed = 1) {
  const g = new THREE.Group(); g.add(lump(s, seed, seed % 3 ? BM.pink : BM.pink2));
  const sk = lump(s * 0.85, seed + 50, BM.skin); sk.position.set(0, s * 0.35, s * 0.2); sk.scale.set(1, 0.55, 0.9); g.add(sk);
  return g;
}
const G = 14;   // cartoon gravity (a little floaty)
const splat = (c, u, sy) => { c.scale.set(sy * (1 + 0.35 * u), sy * (1 - 0.5 * u), sy * (1 + 0.35 * u)); };
// chunks raining down over area [x0, z0, x1, z1] from height h; the first ones are already falling at t = 0.
// g.update(t) (deterministic); n chunks spread over T seconds
export function meatRain(n = 40, { area = [-6, -6, 6, 6], h = 16, T = 6, seed = 5, size = 0.35, pre = 1.2 } = {}) {
  const g = new THREE.Group(), r = R(seed), C = [], tf = Math.sqrt(2 * h / G);
  for (let i = 0; i < n; i++) { const s = size * (0.5 + r() * 1.1), c = chunk(s, i + seed * 31); g.add(c);
    C.push({ c, s, x: area[0] + r() * (area[2] - area[0]), z: area[1] + r() * (area[3] - area[1]), t0: -pre * tf + r() * (T + pre * tf), sp: [r() * 6, r() * 6], vx: (r() - 0.5) * 1.5 }); }
  g.update = t => C.forEach(o => { const u = t - o.t0; o.c.visible = u > 0;
    if (u < tf) { const y = h - 0.5 * G * u * u; o.c.position.set(o.x - o.vx * (tf - u), Math.max(o.s * 0.5, y), o.z); o.c.rotation.set(o.sp[0] * u, o.sp[1] * u, 0); o.c.scale.setScalar(1); }
    else { o.c.position.set(o.x, o.s * 0.3, o.z); o.c.rotation.set(o.sp[0] * tf, o.sp[1] * tf, 0); o.c.rotation.x = 0; o.c.rotation.z = 0; splat(o.c, Math.min(1, (u - tf) * 8), 1); } });
  g.update(0); return g;
}
// chunks blasted up from origin: they fly high, mostly toward +z (the crowd), and land and splat. g.update(t), t from the blast
export function meatBurst(n = 60, { origin = [0, 1.5, 0], speed = 16, up = 22, spread = 1, bias = [0, 0, 0.35], seed = 7, size = 0.45, big = 0 } = {}) {
  const g = new THREE.Group(), r = R(seed), C = [];
  for (let i = 0; i < n; i++) { const s = size * (0.5 + r() * 1.2) * (i < big ? 3 : 1), c = chunk(s, i + seed * 17); g.add(c);
    const a = r() * Math.PI * 2, sp = speed * (0.3 + r() * 0.8) * spread;
    C.push({ c, s, v: [Math.cos(a) * sp + bias[0] * speed, up * (0.55 + r() * 0.6), Math.sin(a) * sp + bias[2] * speed], d: r() * 0.08, w: [r() * 8, r() * 8] }); }
  g.update = t => C.forEach(o => { const u = Math.max(0, t - o.d), tl = 2 * o.v[1] / G; o.c.visible = t > o.d;
    const uu = Math.min(u, tl), y = origin[1] + o.v[1] * uu - 0.5 * G * uu * uu;
    o.c.position.set(origin[0] + o.v[0] * uu, Math.max(o.s * 0.3, y), origin[2] + o.v[2] * uu);
    if (u < tl) { o.c.rotation.set(o.w[0] * u, o.w[1] * u, 0); o.c.scale.setScalar(Math.min(1, u * 6 + 0.3)); } else { o.c.rotation.set(0, o.w[1] * tl, 0); splat(o.c, Math.min(1, (u - tl) * 8), 1); } });
  g.update(0); return g;
}
// chunks lying all over the sand (the aftermath): n splats inside area, leaving keep circles empty
export function meatField(n = 200, { area = [-30, -12, 30, 30], seed = 9, size = 0.35, keep = [] } = {}) {
  const g = new THREE.Group(), r = R(seed); let k = 0, tries = 0;
  while (k < n && tries++ < n * 20) { const x = area[0] + r() * (area[2] - area[0]), z = area[1] + r() * (area[3] - area[1]);
    if (keep.some(([kx, kz, kr]) => Math.hypot(x - kx, z - kz) < kr)) continue;
    const s = size * (0.4 + r() * 1.2), c = chunk(s, k + seed * 13); c.position.set(x, s * 0.3, z); c.rotation.y = r() * 6; splat(c, 1, 1); g.add(c); k++; }
  return g;
}

// ---------- props ----------
export function dynamiteCrate({ s = 1 } = {}) {
  const g = new THREE.Group(), lab = new THREE.MeshStandardMaterial({ map: labelTex('DYNAMITE', { bg: '#efe2c0', fg: '#b3221a', font: '900 92px Arial Black, Arial', border: 14 }), roughness: 0.8 });
  g.add(box(0.8, 0.45, 0.5, BM.wood, [0, 0.225, 0]));
  for (const z of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.31), lab); p.position.set(0, 0.225, z * 0.252); if (z < 0) p.rotation.y = Math.PI; g.add(p); }
  const top = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.31), lab); top.rotation.x = -Math.PI / 2; top.position.y = 0.452; g.add(top);
  for (const y of [0.04, 0.41]) g.add(box(0.82, 0.05, 0.52, std(0x8a6038, 0.9), [0, y, 0]));
  g.scale.setScalar(s); return shadowAll(g);
}
// a bundle of three red sticks with a fuse (hold it in a hand: wrist at the origin)
export function dynamite() {
  const g = new THREE.Group();
  for (const [x, z] of [[-0.035, 0], [0.035, 0], [0, 0.055]]) { const c = cyl(0.033, 0.033, 0.3, BM.red, [x, 0.15, z], 12); g.add(c); }
  g.add(box(0.13, 0.04, 0.12, std(0x2a2a2a, 0.6), [0, 0.15, 0.02]));
  const fuse = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.3, 0.02), new THREE.Vector3(0.03, 0.38, 0.02), new THREE.Vector3(-0.02, 0.45, 0.03)]), 8, 0.007, 5), std(0xe0d0a0)); g.add(fuse);
  g.userData.tip = new THREE.Vector3(-0.02, 0.45, 0.03); return shadowAll(g);
}
// posts and a sagging rope along x, from x0 to x1 at z
export function ropeLine(x0 = -14, x1 = 14, z = 13, { every = 3 } = {}) {
  const g = new THREE.Group(), post = std(0xe8e0d0, 0.8), rope = std(0xc8a060, 0.9);
  for (let x = x0; x <= x1 + 0.01; x += every) { g.add(cyl(0.05, 0.06, 1.1, post, [x, 0.55, z], 8)); g.add(box(0.14, 0.12, 0.14, BM.red, [x, 1.1, z]));
    if (x + every <= x1 + 0.01) { const pts = []; for (let k = 0; k <= 8; k++) { const u = k / 8; pts.push(new THREE.Vector3(x + u * every, 0.98 - Math.sin(u * Math.PI) * 0.18, z)); }
      g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.015, 5), rope)); } }
  return shadowAll(g);
}
// a 1970s sedan facing +z: long hood, two-tone, chrome. crush(k) flattens the roof (0..1)
export function car70({ color = 0xc89a2a, roof = 0xf2ead8 } = {}) {
  const g = new THREE.Group(), m = std(color, 0.35, { metalness: 0.3 }), rm = std(roof, 0.4), chrome = std(0xdadde2, 0.15, { metalness: 0.9 }), dk = std(0x161616, 0.7), gl = std(0x8fb2c4, 0.1, { metalness: 0.5, transparent: true, opacity: 0.85 });
  const body = new THREE.Group(); g.add(body);
  body.add(box(2.0, 0.62, 5.4, m, [0, 0.66, 0])); body.add(box(2.02, 0.06, 5.42, chrome, [0, 0.62, 0]));
  for (const z of [-2.75, 2.75]) body.add(box(2.06, 0.18, 0.12, chrome, [0, 0.45, z]));
  body.add(box(1.6, 0.18, 0.04, std(0x2a2a2e, 0.5), [0, 0.75, 2.71]));
  for (const s of [-1, 1]) for (const dx of [0.62, 0.38]) body.add(sph(0.09, std(0xfff4d8, 0.2, { emissive: 0x332a10 }), [s * dx, 0.75, 2.72], [1, 1, 0.4]));
  for (const s of [-1, 1]) body.add(box(0.35, 0.1, 0.04, std(0xc02020, 0.4, { emissive: 0x300000 }), [s * 0.7, 0.75, -2.71]));
  const cab = new THREE.Group(); cab.position.set(0, 0.97, -0.3); body.add(cab);
  const roofM = box(1.75, 0.08, 2.0, rm, [0, 0.56, 0]); cab.add(roofM);
  for (const [x, z] of [[-0.82, 1.15], [0.82, 1.15], [-0.82, -1.0], [0.82, -1.0]]) cab.add(box(0.07, 0.56, 0.08, rm, [x, 0.28, z]));
  const glass = new THREE.Group(); cab.add(glass);
  glass.add(box(1.6, 0.5, 0.03, gl, [0, 0.28, 1.12], [-0.35, 0, 0])); glass.add(box(1.6, 0.48, 0.03, gl, [0, 0.28, -0.98], [0.35, 0, 0]));
  for (const s of [-1, 1]) glass.add(box(0.03, 0.46, 1.9, gl, [s * 0.83, 0.28, 0.05]));
  const wheels = [];
  for (const [x, z] of [[-0.95, 1.7], [0.95, 1.7], [-0.95, -1.7], [0.95, -1.7]]) { const w = cyl(0.36, 0.36, 0.26, dk, [x, 0.36, z], 18); w.rotation.z = Math.PI / 2; g.add(w); wheels.push(w);
    const hub = cyl(0.17, 0.17, 0.27, chrome, [x, 0.36, z], 14); hub.rotation.z = Math.PI / 2; g.add(hub); }
  g.userData.crush = k => { cab.scale.set(1 + k * 0.08, Math.max(0.12, 1 - k * 0.9), 1 + k * 0.05); cab.position.y = 0.97 - k * 0.12; glass.visible = k < 0.25;
    body.scale.set(1 + k * 0.05, 1 - k * 0.3, 1); body.position.y = -k * 0.12; body.rotation.x = Math.sin(k * 3) * 0.02 * (1 - k); wheels.forEach((w, i) => w.rotation.y = (i % 2 ? 1 : -1) * k * 0.25); };
  g.userData.roofY = () => 0.97 + 0.56 * cab.scale.y + body.position.y;
  g.userData.tag = 'car'; return shadowAll(g);
}
// a seagull facing +z: body, grey wings, orange beak. g.flap(v)
export function gull({ s = 1 } = {}) {
  const g = new THREE.Group(), w = std(0xf6f6f2, 0.7), gr = std(0x9aa0a8, 0.7), tip = std(0x222226, 0.7), or = std(0xf0a020, 0.5);
  g.add(sph(0.16, w, [0, 0, 0], [0.8, 0.75, 1.5])); g.add(sph(0.1, w, [0, 0.08, 0.24]));
  const bk = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.12, 8), or); bk.rotation.x = Math.PI / 2; bk.position.set(0, 0.07, 0.38); g.add(bk);
  for (const x of [-1, 1]) g.add(sph(0.016, tip, [x * 0.05, 0.12, 0.31]));
  const wings = [-1, 1].map(sd => { const p = new THREE.Group(); p.position.set(sd * 0.1, 0.05, 0); const a = box(0.42, 0.025, 0.22, gr, [sd * 0.21, 0, 0]); p.add(a); p.add(box(0.12, 0.026, 0.18, tip, [sd * 0.46, 0, -0.01])); g.add(p); return p; });
  g.userData.flap = v => { wings[0].rotation.z = -v; wings[1].rotation.z = v; };
  g.scale.setScalar(s); return shadowAll(g);
}
// gulls circling round centre [x, y, z] (radius r); ticks themselves
export function gulls(scene, { n = 6, center = [0, 7, 0], r = 6, seed = 21, s = 1.4 } = {}) {
  const rr = R(seed), G2 = [];
  for (let i = 0; i < n; i++) { const b = gull({ s: s * (0.8 + rr() * 0.4) }); scene.add(b); G2.push({ b, a: rr() * 6.28, rad: r * (0.6 + rr() * 0.6), h: rr() * 3, sp: 0.35 + rr() * 0.3, ph: rr() * 6 }); }
  tick(scene, t => G2.forEach(o => { const a = o.a + t * o.sp; o.b.position.set(center[0] + Math.cos(a) * o.rad, center[1] + o.h + Math.sin(t + o.ph) * 0.4, center[2] + Math.sin(a) * o.rad);
    o.b.rotation.set(0, -a, -0.35); o.b.userData.flap(Math.sin(t * 7 + o.ph) * 0.6); }));
}
// wavy green stink lines rising from at; ticks themselves
export function stink(scene, { at = [0, 3, 0], n = 6, spread = 4, h = 3, seed = 31, color = 0x9ac040 } = {}) {
  const rr = R(seed), L = [];
  for (let i = 0; i < n; i++) { const pts = []; for (let k = 0; k <= 10; k++) pts.push(new THREE.Vector3(Math.sin(k * 1.2) * 0.25, k / 10 * h * 0.6, 0));
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.06, 6), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, depthWrite: false }));
    m.userData.noShadow = true; scene.add(m); L.push({ m, x: (rr() - 0.5) * spread, z: (rr() - 0.5) * 2, ph: i / n }); }
  tick(scene, t => L.forEach(o => { const u = (t * 0.35 + o.ph) % 1; o.m.position.set(at[0] + o.x + Math.sin(t * 2 + o.ph * 6) * 0.2, at[1] + u * h, at[2] + o.z); o.m.rotation.y = t * 0.5 + o.ph * 3; o.m.material.opacity = 0.85 * Math.sin(u * Math.PI); }));
}
// the blast: a flash, an orange fireball, then grey-pink smoke and a sand spray. g.update(t) from the blast (t < 0 hides it)
let _soft = null;
function softTex() { return _soft || (_soft = canvasTex(128, 128, (x, w) => { const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, w, w); })); }
export function blast({ at = [0, 1.5, 0], scale = 1, seed = 41 } = {}) {
  const g = new THREE.Group(), rr = R(seed), P = [];
  const mk = (color, op) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex(), color, transparent: true, opacity: op, depthWrite: false })); g.add(s); return s; };
  const core = mk(0xfff2c0, 1); core.material.toneMapped = false;
  for (let i = 0; i < 26; i++) { const fire = i < 12; const s = mk(fire ? [0xffb040, 0xff7a20, 0xffd060][i % 3] : [0x8a8078, 0xc8a0a0, 0xd8c8a8][i % 3], 0.9); if (fire) s.material.toneMapped = false;
    const a = rr() * 6.28, el = rr() * 1.3; P.push({ s, fire, v: [Math.cos(a) * Math.cos(el), Math.sin(el) * 1.4 + 0.3, Math.sin(a) * Math.cos(el)], sp: (fire ? 7 : 4.5) * (0.5 + rr()), k: (fire ? 3 : 4) * (0.6 + rr() * 0.8) }); }
  g.update = t => { g.visible = t >= 0; if (t < 0) return; const s = scale;
    core.position.set(...at); core.scale.setScalar(s * 14 * Math.min(1, t * 10) * Math.max(0, 1 - t * 1.4)); core.material.opacity = Math.max(0, 1 - t * 1.6);
    P.forEach(p => { const d = p.sp * (1 - Math.exp(-t * 2.2)) * s; p.s.position.set(at[0] + p.v[0] * d, at[1] + p.v[1] * d + (p.fire ? 0 : t * 0.8 * s), at[2] + p.v[2] * d);
      p.s.scale.setScalar(p.k * s * (0.4 + Math.min(1.6, t * 1.5)));
      p.s.material.opacity = p.fire ? Math.max(0, 1 - t * 1.1) : Math.min(0.9, t * 3) * Math.max(0, 1 - t * 0.12); }); };
  g.update(-1); return g;
}
// a cartoon lightbulb for "a brilliant idea": on(k) lights it
export function lightbulb() {
  const g = new THREE.Group(), glass = new THREE.MeshStandardMaterial({ color: 0xfff8d0, roughness: 0.2, emissive: 0xffd040, emissiveIntensity: 0, transparent: true, opacity: 0.92 });
  g.add(sph(0.18, glass, [0, 0.2, 0])); g.add(cyl(0.08, 0.09, 0.12, std(0x9a9aa0, 0.3, { metalness: 0.8 }), [0, 0.0, 0], 12));
  const rays = new THREE.Group(); g.add(rays); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const r = box(0.03, 0.12, 0.02, new THREE.MeshBasicMaterial({ color: 0xffd040, toneMapped: false }), [Math.sin(a) * 0.34, 0.2 + Math.cos(a) * 0.34, 0], [0, 0, -a]); rays.add(r); }
  g.userData.on = k => { glass.emissiveIntensity = 2.2 * k; rays.visible = k > 0.3; rays.scale.setScalar(0.6 + k * 0.5); };
  g.userData.on(0); return g;
}
// big outlined text on a plane (dates, weights, counters): m.userData.set('8 TONS')
export function bigText(text = '1970', { h = 1, w = null, color = '#ffffff', stroke = '#1a1410', font = '900 150px Arial Black, Arial' } = {}) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d'); const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w || h * 4, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  m.userData.noShadow = true; let last = null;
  m.userData.set = s => { if (s === last) return; last = s; x.clearRect(0, 0, 1024, 256); x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    x.lineWidth = 26; x.strokeStyle = stroke; x.strokeText(s, 512, 136); x.fillStyle = color; x.fillText(s, 512, 136); tex.needsUpdate = true; };
  m.userData.set(text); return m;
}
// a 16 mm news film camera (two reels on top, lens turret to +z); hold it at the eye (on the head) or in the right hand
export function filmCamera() {
  const g = new THREE.Group(), body = std(0x3a3a40, 0.45, { metalness: 0.3 }), dk = std(0x18181c, 0.4), met = std(0xb8bcc4, 0.25, { metalness: 0.8 });
  g.add(box(0.13, 0.17, 0.24, body, [0, 0, 0]));
  for (const [x, y] of [[0, 0.03], [0.035, -0.04], [-0.035, -0.04]]) { const l = cyl(0.025, 0.03, 0.08, dk, [x, y, 0.15], 12); l.rotation.x = Math.PI / 2; g.add(l); const r = cyl(0.028, 0.028, 0.01, met, [x, y, 0.19], 12); r.rotation.x = Math.PI / 2; g.add(r); }
  for (const z of [-0.07, 0.07]) { const reel = cyl(0.09, 0.09, 0.035, dk, [0, 0.17, z], 22); reel.rotation.z = Math.PI / 2; g.add(reel); const hub = cyl(0.03, 0.03, 0.04, met, [0, 0.17, z], 10); hub.rotation.z = Math.PI / 2; g.add(hub); }
  g.add(box(0.04, 0.12, 0.05, dk, [0, -0.13, 0.02])); g.add(cyl(0.018, 0.018, 0.08, dk, [-0.07, 0.02, -0.12], 8));
  const lamp = sph(0.012, new THREE.MeshBasicMaterial({ color: 0xff3020, toneMapped: false }), [0.068, 0.06, 0.08]); g.add(lamp);
  g.userData.tag = 'filmcam'; return shadowAll(g);
}

// ---------- people ----------
const PALETTE = [0xd88a2a, 0x8a5a32, 0x2f7a8a, 0xb84a3a, 0x6a8a3a, 0xe0b040, 0x5a4a8a, 0xc86a8a];
// a 1970s onlooker (i picks the look); kid: smaller
export function onlooker(i = 0, face = 'neutral', { kid = false } = {}) {
  const s = makeStick({ outfit: ['jacket', 'stripes', 'shirt', 'dress', 'jacket', 'shirt'][i % 6], outfitColor: PALETTE[i % PALETTE.length], outfit2: [0xf2efe8, 0xe8d8a0, 0x2a2a2a][i % 3],
    hair: ['long', 'curly', 'short', 'bob', 'spiky', 'long', 'bun'][i % 7], hairColor: [0x3a2618, 0x8a5a2a, 0x1a1410, 0xc89a50][i % 4], face, scale: kid ? 0.7 : 1 });
  if (i % 5 === 1) s.j.head.add(hat('cap', [0x8a2a2a, 0x2a4a7a, 0x4a3a2a][i % 3]));
  if (i % 4 === 2) accessorize(s, ['scarf']); if (i % 6 === 4) accessorize(s, ['mustache']);
  return s;
}
// a hard hat (yellow by default) for the officials
export function hardHat(color = 0xf2c020) {
  const g = new THREE.Group(), m = std(color, 0.45);
  const d = new THREE.Mesh(new THREE.SphereGeometry(0.215, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), m); d.scale.set(1, 0.85, 1.08); g.add(d);
  const brim = cyl(0.27, 0.27, 0.02, m, [0, 0.005, 0.03], 28); brim.scale.set(1, 1, 1.12); g.add(brim);
  g.add(box(0.03, 0.03, 0.4, m, [0, 0.18, 0])); g.position.y = 0.3; g.rotation.x = -0.08; return shadowAll(g);
}
// a highway-division official: khaki jacket, hard hat; i = 0 is the boss with the idea (white hat, tie, clipboard look)
export function official(i = 0, face = 'neutral') {
  const s = makeStick({ outfit: 'jacket', outfitColor: [0x7a7a52, 0x5a6a7a, 0x8a6a42][i % 3], outfit2: 0xf2efe8, hair: ['short', 'spiky', 'short'][i % 3], hairColor: [0x2a1e14, 0x5a3a20, 0x1a1410][i % 3], face });
  s.j.head.add(hardHat(i === 0 ? 0xf4f4f0 : 0xf2c020));
  accessorize(s, i === 0 ? ['tie', 'watch', { name: 'nametag', text: 'HWY DIV' }] : i % 2 ? ['belt', 'mustache'] : ['belt', 'watch']);
  return s;
}
// the hero: a 1970s TV newsman with a film camera. N.cam is the camera; N.hold('eye' | 'hand' | 'none') moves it
export function newsman(face = 'neutral') {
  const s = makeStick({ outfit: 'jacket', outfitColor: 0x8a5a34, outfit2: 0xf2e6c8, hair: 'short', hairColor: 0x3a2414, face });
  accessorize(s, [{ name: 'tie', color: 0xd8902a }, 'mustache', { name: 'nametag', text: 'PRESS' }, 'watch']);
  const c = filmCamera(); s.cam = c; let mode = null;
  s.hold = m => { if (m === mode) return; mode = m; c.removeFromParent(); c.visible = m !== 'none';
    if (m === 'eye') { s.j.head.add(c); c.position.set(0.06, 0.02, 0.32); c.rotation.set(0, 0, 0); }
    else if (m === 'hand') { s.j.rWr.add(c); c.position.set(0, -0.08, 0.05); c.rotation.set(0, 0, 0); }
    else if (m === 'left') { s.j.lWr.add(c); c.position.set(0, -0.08, 0.05); c.rotation.set(0, 0, 0); } };
  s.hold('eye');
  return s;
}
// the filming pose (both hands up at the camera by the face), and a ducking-while-filming pose
export const FILM = { lSh: [-1.25, 0, 0.55], lEl: [-1.75, 0, -0.55], rSh: [-1.15, 0, -0.4], rEl: [-1.7, 0, 0.45], head: [0.05, 0, 0] };
export const DUCK = { spine: [0.4, 0, 0], head: [-0.25, 0, 0], lSh: [-1.25, 0, 0.55], lEl: [-1.75, 0, -0.55], rSh: [-1.15, 0, -0.4], rEl: [-1.7, 0, 0.45], drop: -0.14, lKn: [0.35, 0, 0], rKn: [0.35, 0, 0], lHip: [-0.35, 0, 0.07], rHip: [-0.35, 0, -0.07] };
export const NOSE = { rSh: [-1.0, 0, -0.25], rEl: [-2.35, 0, 0.55], lSh: [0.1, 0, 0.6], lEl: [-0.6, 0, 0], head: [-0.05, 0, 0.1], spine: [-0.06, 0, 0] };
export const CARRY = { lSh: [-0.9, 0, 0.25], lEl: [-0.9, 0, 0], rSh: [-0.9, 0, -0.25], rEl: [-0.9, 0, 0], spine: [0.15, 0, 0] };
export const LOOKUP = { head: [-0.5, 0, 0], spine: [-0.1, 0, 0], lSh: [0.1, 0, 0.35], rSh: [0.1, 0, -0.35] };
// a T-handle plunger detonator box: press(k) pushes the handle down (0..1); the handle is at y 0.62 up, 0.36 down
export function plunger() {
  const g = new THREE.Group(), w = std(0x6a4a2e, 0.8), met = std(0x9a9aa0, 0.3, { metalness: 0.8 });
  g.add(box(0.36, 0.3, 0.26, w, [0, 0.15, 0])); g.add(box(0.38, 0.03, 0.28, std(0x3a2a1a, 0.8), [0, 0.3, 0]));
  const h = new THREE.Group(); g.add(h); h.add(cyl(0.02, 0.02, 0.4, met, [0, 0, 0], 8)); const bar = cyl(0.025, 0.025, 0.36, std(0x222226, 0.5), [0, 0.2, 0], 10); bar.rotation.z = Math.PI / 2; h.add(bar);
  const wire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.18, 0.1, 0), new THREE.Vector3(0.6, 0.02, -0.3), new THREE.Vector3(1.5, 0.02, -2), new THREE.Vector3(3, 0.02, -8)]), 20, 0.012, 5), std(0xc02020, 0.6)); g.add(wire);
  g.userData.press = k => { h.position.y = 0.42 - k * 0.26; }; g.userData.press(0); g.userData.handle = h;
  return shadowAll(g);
}
