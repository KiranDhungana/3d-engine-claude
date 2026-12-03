// A 1986 Cleveland kit for the Balloonfest Short: instanced balloons (deterministic), a net-covered balloon pen on a downtown
// square with a stone tower, 1980s people, a highway with boxy cars, a lakeside runway with a small plane, a choppy grey lake,
// an empty open boat and a Coast Guard boat, rain, storm clouds, a TV, a big number counter.
//   const B = balloons(3000, { size: [0.4, 0.6] }); scene.add(B); B.userData.update((i, o, r) => { o.x = ...; o.y = ...; o.s = 1; })
//   (r = six random numbers of balloon i, always the same; o = {x, y, z, s, rx, rz})
//   publicSquare(scene) -> { pen, crowd }: the pen is 26 x 18 m at the origin, 8 m high; the stage is at z = 12.6; the crowd from z = 19.
import * as THREE from 'three';
import { makeStick } from './stick.js';
import { loadPeople } from './person.js';
import { makeCrowd } from './crowd.js';
const CROWD_T = Object.values(await loadPeople(...['anna', 'maya', 'ken', 'joe', 'walt'].map(n => `people/crowd/${n}.glb`)));
import { hat } from './city.js';
import { accessorize } from './accessories.js';
import { labelTex } from './things.js';
import { softBox } from './soft.js';

const std = (c, r = 0.85, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...o });
const box = (w, h, d, m, p = [0, 0, 0], r = [0, 0, 0], max = 0.04) => { const b = new THREE.Mesh(softBox(w, h, d, max), m); b.position.set(...p); b.rotation.set(...r); return b; };
const cyl = (r0, r1, h, m, p = [0, 0, 0], seg = 14, rot = null) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); c.position.set(...p); if (rot) c.rotation.set(...rot); return c; };
const sph = (r, m, p = [0, 0, 0], s = [1, 1, 1]) => { const x = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), m); x.position.set(...p); x.scale.set(...s); return x; };
export const shadowAll = o => { o.traverse(c => { if (c.isMesh && !c.userData.noShadow) { c.castShadow = true; c.receiveShadow = true; } }); return o; };
export const R = seed => { let a = seed * 9301 + 49297; return () => ((a = (a * 16807) % 2147483647) - 1) / 2147483646; };
const tick = (scene, f) => { (scene.userData.ticks ||= []).push(f); };
const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const noHit = o => { o.traverse(c => { c.raycast = () => {}; }); return o; };
const _d = new THREE.Object3D(), _v = new THREE.Vector3();

// ---------- balloons ----------
export const COLORS = [0xe8283a, 0xf7c51e, 0x1f7be0, 0x22a854, 0xff7a1c, 0xf04f9a, 0x8a3fd0, 0xffffff, 0x18b8c8, 0xe8283a, 0xf7c51e, 0x1f7be0];
const _bg = {};
export function balloonGeo(seg = 14) {
  if (_bg[seg]) return _bg[seg];
  const p = [], n = Math.max(6, seg * 0.8 | 0);
  for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 0.86; p.push(new THREE.Vector2(Math.sin(a) * 0.5 * (a > 1.57 ? 1 - 0.16 * ((a - 1.57) / 1.1) ** 2 : 1), Math.cos(a) * (a > 1.57 ? 0.66 : 0.52))); }
  p.push(new THREE.Vector2(0.05, -0.66), new THREE.Vector2(0.1, -0.73), new THREE.Vector2(0.001, -0.73));
  p[0].x = 0.0001;
  return (_bg[seg] = new THREE.LatheGeometry(p.reverse(), seg));
}
const _bm = new THREE.MeshPhysicalMaterial({ roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 0.8 });
const _bmCheap = new THREE.MeshStandardMaterial({ roughness: 0.34, envMapIntensity: 0.8 });
export function balloons(n = 500, { seed = 7, size = [0.3, 0.4], seg = 12, shadow = false } = {}) {
  const m = new THREE.InstancedMesh(balloonGeo(seg), seg > 10 ? _bm : _bmCheap, n), r = R(seed), rr = [], sz = [], c = new THREE.Color();
  for (let i = 0; i < n; i++) { rr.push([r(), r(), r(), r(), r(), r()]); sz.push(size[0] + r() * (size[1] - size[0])); m.setColorAt(i, c.set(COLORS[(r() * COLORS.length) | 0])); }
  m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = false; m.raycast = () => {}; m.userData.noShadow = !shadow;
  const o = { x: 0, y: 0, z: 0, s: 1, rx: 0, rz: 0 };
  m.userData.update = fn => { for (let i = 0; i < n; i++) { o.s = 1; o.rx = 0; o.rz = 0; fn(i, o, rr[i]); _d.position.set(o.x, o.y, o.z); _d.rotation.set(o.rx, rr[i][5] * 6.28, o.rz); _d.scale.setScalar(Math.max(0.0001, o.s * sz[i])); _d.updateMatrix(); m.setMatrixAt(i, _d.matrix); } m.instanceMatrix.needsUpdate = true; };
  return m;
}
const fract = x => x - Math.floor(x);
// ready motions
export const stream = (t, { at = [0, 0, 0], w = 6, d = 3, h = 8, v = 2.4, y0 = -1, hole = null, drift = 0 }) => (i, o, r) => {   // an endless column of rising balloons
  const u = fract(r[1] + t * v * (0.7 + r[3] * 0.6) / h); o.y = at[1] + y0 + u * h; o.x = at[0] + (r[0] - 0.5) * w + Math.sin(t * 2 + r[4] * 9) * 0.12 + drift * u; o.z = at[2] + (r[2] - 0.5) * d;
  if (hole) { const dx = o.x - hole[0], dy = o.y - hole[1]; const q = Math.hypot(dx, dy); if (q < hole[2] && o.z > hole[3]) { const k = hole[2] / Math.max(0.05, q); o.x = hole[0] + dx * k; o.y = hole[1] + dy * k; } }
  o.rx = Math.sin(t * 3 + r[4] * 9) * 0.25; o.rz = Math.sin(t * 2.6 + r[5] * 9) * 0.25; };
export const cloud = (t, { at = [0, 20, 0], s = [20, 8, 14], rise = 0, wind = [0, 0], turn = 0.02 }) => (i, o, r) => {   // a blob of balloons
  const a = r[0] * 6.283 + t * turn * (0.5 + r[3]), q = Math.cbrt(r[1]), e = Math.acos(2 * r[2] - 1);
  o.x = at[0] + Math.cos(a) * Math.sin(e) * q * s[0] * (1 + 0.25 * Math.sin(a * 3 + e * 4)) + wind[0] * t + Math.sin(t * 1.1 + r[4] * 9) * 0.25;
  o.y = at[1] + Math.cos(e) * q * s[1] * (1 + 0.2 * Math.sin(a * 5)) + rise * t * (0.8 + r[3] * 0.5) + Math.sin(t * 1.4 + r[5] * 9) * 0.25;
  o.z = at[2] + Math.sin(a) * Math.sin(e) * q * s[2] + wind[1] * t; o.rz = Math.sin(t + r[4] * 9) * 0.2; };
export const fall = (t, { at = [0, 0, 0], w = 12, d = 12, h = 12, v = 4, wind = -4, floor = 0.2 }) => (i, o, r) => {   // pushed down and sideways by wind and rain
  const u = fract(r[1] + t * v * (0.7 + r[3] * 0.6) / h); o.y = at[1] + floor + (1 - u) * h; o.x = at[0] + (r[0] - 0.5) * w + wind * (u - 0.5) * h / v + Math.sin(t * 3 + r[4] * 9) * 0.2; o.z = at[2] + (r[2] - 0.5) * d;
  o.rz = (wind < 0 ? -1 : 1) * (0.7 + Math.sin(t * 5 + r[4] * 9) * 0.3); o.rx = Math.sin(t * 4 + r[5] * 9) * 0.4; };
export const pile = (t, { at = [0, 0, 0], w = 12, d = 20, depth = 0.5, keep = [], roll = 0.1, hop = 0.05, r0 = 0.2 }) => (i, o, r) => {   // lying on the ground, jostled by the wind
  o.x = at[0] + (r[0] - 0.5) * w + Math.sin(t * 0.9 + r[4] * 9) * roll; o.z = at[2] + (r[2] - 0.5) * d; o.y = at[1] + r0 + r[1] * r[1] * depth + Math.max(0, Math.sin(t * 3 + r[5] * 20)) * hop;
  for (const [kx, kz, kr] of keep) { const dx = o.x - kx, dz = o.z - kz, q = Math.hypot(dx, dz); if (q < kr) { const k = kr / Math.max(0.05, q); o.x = kx + dx * k; o.z = kz + dz * k; } }
  o.rz = 1.2 + Math.sin(t * 1.5 + r[4] * 9) * 0.4; o.rx = r[3] * 3; };
// one balloon, with a string
export function balloon(color = 0xe8283a, s = 0.34, string = 0.8) {
  const g = new THREE.Group(), b = new THREE.Mesh(balloonGeo(24), new THREE.MeshPhysicalMaterial({ color, roughness: 0.22, clearcoat: 0.8, clearcoatRoughness: 0.15 })); b.scale.setScalar(s); g.add(b); g.b = b;
  if (string) g.add(cyl(0.004, 0.004, string, std(0xf4f4f4), [0, -s * 0.73 - string / 2, 0], 5));
  return shadowAll(g);
}

// ---------- weather ----------
export function rain(scene, { n = 500, box: b = [-8, 0, -10, 8, 10, 8], v = 16, slant = -0.25, opacity = 0.4, seed = 3 } = {}) {
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.006, 0.5, 0.006), new THREE.MeshBasicMaterial({ color: 0xcfdcea, transparent: true, opacity, depthWrite: false }), n), r = R(seed), P = [];
  for (let i = 0; i < n; i++) P.push([r(), r(), r()]);
  m.frustumCulled = false; m.raycast = () => {}; m.userData.noShadow = true; scene.add(m);
  const H = b[4] - b[1];
  tick(scene, t => { for (let i = 0; i < n; i++) { const u = fract(P[i][1] + t * v * (0.9 + P[i][2] * 0.2) / H), y = b[1] + (1 - u) * H; _d.position.set(b[0] + P[i][0] * (b[3] - b[0]) + slant * u * H, y, b[2] + P[i][2] * (b[5] - b[2])); _d.rotation.set(0, 0, -slant); _d.scale.setScalar(1); _d.updateMatrix(); m.setMatrixAt(i, _d.matrix); } m.instanceMatrix.needsUpdate = true; });
  return m;
}
export function stormClouds({ y = 34, n = 16, spread = [120, 60], at = [0, -50], seed = 5, color = 0x78828e } = {}) {
  const r = R(seed), g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color, emissive: 0x20242c, emissiveIntensity: 0.5 });
  for (let i = 0; i < n; i++) { const c = new THREE.Group(), k = 5 + r() * 6; c.position.set(at[0] + (r() - 0.5) * spread[0], y + (r() - 0.5) * 5, at[1] + (r() - 0.5) * spread[1]);
    for (let p = 0; p < 5; p++) { const s = new THREE.Mesh(new THREE.SphereGeometry(k * (0.5 + r() * 0.5), 16, 10), m); s.position.set((r() - 0.5) * k * 2.4, (r() - 0.4) * k * 0.4, (r() - 0.5) * k * 1.4); s.scale.y = 0.6; c.add(s); } g.add(c); }
  return noHit(g);
}

// ---------- buildings ----------
const _ft = {};
function facadeTex(wall, glass = '#2b3a4a') {
  const k = wall + glass; if (_ft[k]) return _ft[k];
  const t = canvasTex(128, 128, (x) => { x.fillStyle = wall; x.fillRect(0, 0, 128, 128); const r = R(wall.length + wall.charCodeAt(1)); for (let i = 0; i < 300; i++) { x.fillStyle = `rgba(0,0,0,${r() * 0.05})`; x.fillRect(r() * 128, r() * 128, 3, 2); }
    x.fillStyle = 'rgba(0,0,0,0.28)'; x.fillRect(30, 18, 70, 86); x.fillStyle = glass; x.fillRect(34, 22, 62, 78); const gr = x.createLinearGradient(34, 22, 96, 100); gr.addColorStop(0, 'rgba(200,225,245,0.55)'); gr.addColorStop(0.5, 'rgba(120,150,180,0.12)'); gr.addColorStop(1, 'rgba(200,225,245,0.3)'); x.fillStyle = gr; x.fillRect(34, 22, 62, 78);
    x.fillStyle = wall; x.fillRect(63, 22, 4, 78); x.fillRect(34, 58, 62, 4); x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(28, 102, 74, 6); });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return (_ft[k] = t);
}
const WALLS = ['#b8a88e', '#8a5a44', '#a89a86', '#c8bda8', '#7a6a5c', '#9c8878', '#a4664a'];
export function office({ w = 12, h = 24, d = 12, wall = WALLS[0], shop = true, seed = 1 } = {}) {
  const g = new THREE.Group(), bay = 2.2, fl = 2.6, r = R(seed), trim = std(new THREE.Color(wall).multiplyScalar(1.12).getHex(), 0.85);
  const geo = new THREE.BoxGeometry(w, h, d), U = geo.attributes.uv, N = geo.attributes.normal;
  for (let i = 0; i < U.count; i++) { const side = Math.abs(N.getX(i)) > 0.5; U.setXY(i, U.getX(i) * Math.round((side ? d : w) / bay), U.getY(i) * Math.round(h / fl)); }
  const mat = std(0xffffff, 0.85, { map: facadeTex(wall) }), top = std(0x6a6660, 0.95);
  const b = new THREE.Mesh(geo, [mat, mat, top, top, mat, mat]); b.position.y = h / 2; g.add(b);
  const n = Math.round(w / bay), nd = Math.round(d / bay);
  for (let i = 0; i <= n; i += 1) for (const s of [-1, 1]) g.add(box(0.34, h, 0.3, trim, [-w / 2 + i * w / n, h / 2, s * d / 2]));
  for (let i = 1; i < nd; i += 1) for (const s of [-1, 1]) g.add(box(0.3, h, 0.34, trim, [s * w / 2, h / 2, -d / 2 + i * d / nd]));
  g.add(box(w + 0.7, 0.7, d + 0.7, trim, [0, h + 0.1, 0], [0, 0, 0], 0.12)); g.add(box(w + 0.5, 0.35, d + 0.5, trim, [0, 4.6, 0], [0, 0, 0], 0.1));
  g.add(box(2.4, 1.6, 2.4, top, [(r() - 0.5) * w * 0.4, h + 1, (r() - 0.5) * d * 0.4]));
  if (shop) { const C = [0x2a5a8a, 0xa8322a, 0x2a6a3a, 0xc88a1a, 0x6a3a7a]; for (const s of [-1, 1]) { g.add(box(w - 1, 3, 0.2, std(0x24303a, 0.15, { metalness: 0.4 }), [0, 1.7, s * (d / 2 + 0.06)])); g.add(box(w - 0.8, 0.7, 0.34, std(C[(r() * 5) | 0], 0.7), [0, 3.6, s * (d / 2 + 0.14)])); const a = box(w - 1.2, 0.07, 1.4, std(C[(r() * 5) | 0], 0.9), [0, 3.0, s * (d / 2 + 0.75)], [s * 0.32, 0, 0]); g.add(a); } }
  return shadowAll(g);
}
// a tall stepped stone tower with a spire
export function tower() {
  const g = new THREE.Group(), W = '#c9bda4', stone = std(0xc9bda4, 0.8);
  const a = office({ w: 20, h: 22, d: 14, wall: W, shop: false }); g.add(a);
  const b = office({ w: 11, h: 22, d: 11, wall: W, shop: false }); b.position.y = 22; g.add(b);
  const c = office({ w: 7.5, h: 9, d: 7.5, wall: W, shop: false }); c.position.y = 44; g.add(c);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.add(box(1.4, 3, 1.4, stone, [x * 5, 45.5, z * 5])); const p = new THREE.Mesh(new THREE.ConeGeometry(1, 1.6, 4), stone); p.position.set(x * 5, 47.8, z * 5); p.rotation.y = Math.PI / 4; g.add(p); }
  const dr = cyl(2.6, 3.0, 5, stone, [0, 55.5, 0], 20); g.add(dr); for (let i = 0; i < 12; i++) g.add(box(0.5, 4.4, 0.5, stone, [Math.cos(i / 12 * 6.28) * 3, 55.4, Math.sin(i / 12 * 6.28) * 3]));
  const sp = new THREE.Mesh(new THREE.ConeGeometry(2.7, 7, 20), std(0x7a9a86, 0.6)); sp.position.y = 61.5; g.add(sp); g.add(cyl(0.08, 0.12, 4, std(0xd8d8d8, 0.4), [0, 66.6, 0], 8));
  return shadowAll(g);
}
export function tree(s = 1, seed = 1) {
  const g = new THREE.Group(), r = R(seed); g.add(cyl(0.14, 0.2, 2.2, std(0x5a4232, 0.95), [0, 1.1, 0], 8)); const L = std([0x4a7a34, 0x5a8a3a, 0x8a8a34, 0xb0722a][(r() * 4) | 0], 0.95);
  for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75 + r() * 0.35, 2), L); b.position.set((r() - 0.5) * 1.5, 2.6 + r() * 1.3, (r() - 0.5) * 1.5); g.add(b); }
  g.scale.setScalar(s); return noHit(shadowAll(g));
}
function paveTex() { return canvasTex(256, 256, (x) => { const r = R(4); x.fillStyle = '#b9b1a4'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 172 + r() * 26 | 0; x.fillStyle = `rgb(${v},${v - 7},${v - 18})`; x.fillRect(i * 64 + 2, j * 64 + 2, 60, 60); } }); }
function asphaltTex() { return canvasTex(256, 256, (x) => { const r = R(6); x.fillStyle = '#4a4c50'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 2600; i++) { const v = 58 + r() * 44 | 0; x.fillStyle = `rgba(${v},${v},${v + 3},0.6)`; x.fillRect(r() * 256, r() * 256, 2, 2); } }); }

// ---------- the square ----------
export function publicSquare(scene, { n = 5000, crowdN = 260, net = true, wet = false, banner = true, towers = true, penBalloons = true, seed = 9, crowdNear = null } = {}) {
  const pt = paveTex(); pt.wrapS = pt.wrapT = THREE.RepeatWrapping; pt.repeat.set(50, 50);
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), std(wet ? 0x9aa0a8 : 0xffffff, wet ? 0.28 : 0.9, { map: pt, metalness: wet ? 0.15 : 0 })); gr.rotation.x = -Math.PI / 2; gr.position.y = 0.005; gr.receiveShadow = true; scene.add(gr);
  const at = asphaltTex(); at.wrapS = at.wrapT = THREE.RepeatWrapping; at.repeat.set(4, 40);
  for (const s of [-1, 1]) { const rd = new THREE.Mesh(new THREE.PlaneGeometry(8, 160), std(0xffffff, wet ? 0.35 : 0.9, { map: at })); rd.rotation.x = -Math.PI / 2; rd.position.set(s * 24, 0.02, 0); rd.receiveShadow = true; scene.add(rd); }
  if (towers) {
    const r = R(seed); let i = 0;
    const T = tower(); T.position.set(3, 0, -38); scene.add(T);
    for (const [x, z, w, h, d] of [[-20, -38, 18, 24, 14], [23, -40, 16, 30, 14], [-38, -22, 14, 34, 18], [-38, -2, 14, 22, 18], [-38, 18, 14, 28, 18], [38, -20, 14, 26, 18], [38, 0, 14, 36, 18], [38, 20, 14, 22, 18], [-52, -44, 20, 46, 16], [48, -50, 18, 42, 16], [-6, -62, 26, 34, 14], [24, -66, 18, 52, 14]]) { const b = office({ w, h, d, wall: WALLS[i % WALLS.length], seed: ++i }); b.position.set(x, 0, z); if (Math.abs(x) > 30 && z > -30) { b.rotation.y = Math.PI / 2; b.scale.set(1, 1, 1); } scene.add(b); }
  }
  for (let i = 0; i < 12; i++) { const t = tree(1.3, i + 2); t.position.set((i % 2 ? 1 : -1) * 18.6, 0, -14 + (i >> 1) * 6.6); scene.add(t); }
  // the pen: scaffold, net, balloons
  const pen = new THREE.Group(); scene.add(pen); const pole = std(0xe8e4da, 0.5, { metalness: 0.3 }), W = 26, D = 18, H = 8;
  for (let i = 0; i <= 6; i++) for (const s of [-1, 1]) { pen.add(cyl(0.08, 0.08, H, pole, [-W / 2 + i * W / 6, H / 2, s * D / 2], 8)); if (i < 6) pen.add(cyl(0.04, 0.04, 5.6, pole, [-W / 2 + (i + 0.5) * W / 6, 1.9, s * D / 2], 6, [0, 0, i % 2 ? 0.84 : -0.84])); }
  for (let i = 1; i < 4; i++) for (const s of [-1, 1]) pen.add(cyl(0.08, 0.08, H, pole, [s * W / 2, H / 2, -D / 2 + i * D / 4], 8));
  for (const y of [3.6, H]) { for (const s of [-1, 1]) { pen.add(cyl(0.06, 0.06, W, pole, [0, y, s * D / 2], 8, [0, 0, Math.PI / 2])); pen.add(cyl(0.06, 0.06, D, pole, [s * W / 2, y, 0], 8, [Math.PI / 2, 0, 0])); } }
  noHit(shadowAll(pen));
  const lines = (pts) => { const g = new THREE.BufferGeometry().setFromPoints(pts); return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xf2f2ee, transparent: true, opacity: 0.8 })); };
  const halves = [];
  if (net) {
    const bulge = (x, z) => H + 0.25 + 1.1 * Math.cos(x / W * Math.PI) * Math.cos(z / D * Math.PI);
    for (const s of [-1, 1]) { const pts = []; for (let x = 0; x <= W / 2; x += 0.65) for (let z = -D / 2; z < D / 2 - 0.1; z += 0.9) pts.push(new THREE.Vector3(x, bulge(x, z), z), new THREE.Vector3(x, bulge(x, z + 0.9), z + 0.9));
      for (let z = -D / 2; z <= D / 2; z += 0.6) for (let x = 0; x < W / 2 - 0.1; x += 1.3) pts.push(new THREE.Vector3(x, bulge(x, z), z), new THREE.Vector3(x + 1.3, bulge(x + 1.3, z), z));
      const L = lines(pts); L.scale.x = s; L.raycast = () => {}; pen.add(L); halves.push(L); }
    const pts = []; for (const s of [-1, 1]) { for (let x = -W / 2; x <= W / 2; x += 0.65) pts.push(new THREE.Vector3(x, 3.6, s * D / 2 + s * 0.06), new THREE.Vector3(x, H, s * D / 2 + s * 0.06)); for (let y = 3.6; y <= H; y += 0.6) pts.push(new THREE.Vector3(-W / 2, y, s * D / 2 + s * 0.06), new THREE.Vector3(W / 2, y, s * D / 2 + s * 0.06)); }
    const L = lines(pts); L.raycast = () => {}; pen.add(L);
  }
  let B = null;
  if (penBalloons) { B = balloons(n, { seed, size: [0.42, 0.62], seg: 8 }); scene.add(B); }
  // k: seconds since the net opened (negative = shut)
  const release = (k, t = k, { v = 7, spill = 0 } = {}) => {
    const op = Math.max(0, Math.min(1, k / 0.7)), e = 1 - (1 - op) ** 3; halves.forEach((L, i) => { L.scale.x = (i ? 1 : -1) * 1; L.position.x = (i ? 1 : -1) * e * 1.2; L.position.y = -e * 2.2; L.material.opacity = 0.8 * (1 - e * 0.75); });
    if (!B) return;
    B.userData.update((i, o, r) => {
      const x0 = (r[0] - 0.5) * (W - 0.8), z0 = (r[2] - 0.5) * (D - 0.6), top = H + 1.0 * Math.cos(x0 / W * Math.PI) * Math.cos(z0 / D * Math.PI);
      const dep = r[1] * r[1] * 4.2, y0 = top - dep - 0.25, dl = dep * 0.28 + Math.abs(x0) / W * 0.5 + r[3] * 0.5, u = Math.max(0, k - dl);
      o.x = x0 + Math.sin(t * 1.6 + r[4] * 9) * 0.06; o.y = y0 + Math.sin(t * 2 + r[5] * 9) * 0.05; o.z = z0;
      if (u > 0) { const a = u * u / (u + 0.35); o.y += a * v * (0.75 + r[3] * 0.5); o.x += (x0 * 0.12 + 1.2 * Math.sin(r[4] * 6.28 + u)) * a * 0.5 + a * 0.8; o.z += (z0 * 0.1 + Math.cos(r[5] * 6.28 + u)) * a * 0.5; o.rz = Math.sin(u * 4 + r[4] * 9) * 0.3; }
    });
  };
  release(-1, 0);
  // the stage
  const st = new THREE.Group(); st.position.set(0, 0, 12.6); scene.add(st);
  st.add(box(6, 0.9, 3.4, std(0x2a4a8a, 0.85), [0, 0.45, 0])); st.add(box(6.1, 0.1, 3.5, std(0x9a7248, 0.85), [0, 0.9, 0])); for (let i = 0; i < 6; i++) { const f = new THREE.Mesh(new THREE.CircleGeometry(0.5, 20, Math.PI, Math.PI), std([0xe8283a, 0xffffff, 0x1f5bc0][i % 3], 0.9, { side: THREE.DoubleSide })); f.position.set(-2.5 + i, 0.9, 1.72); st.add(f); }
  shadowAll(st); st.userData.tag = undefined;
  if (banner) { const bt = canvasTex(1024, 512, x => { x.fillStyle = '#f7c51e'; x.fillRect(0, 0, 1024, 512); x.strokeStyle = '#c01828'; x.lineWidth = 22; x.strokeRect(18, 18, 988, 476); x.fillStyle = '#c01828'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 190px Arial Black, Arial'; x.fillText('WORLD', 512, 165); x.fillText('RECORD!', 512, 360, 920); }); const bm = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 2.0), new THREE.MeshStandardMaterial({ map: bt, roughness: 0.9, side: THREE.DoubleSide })); bm.position.set(0, 5.7, 9.4); bm.raycast = () => {}; scene.add(bm); pen.userData.banner = bm; }
  const crowd = crowdN ? makeCrowd(scene, CROWD_T, crowdN, { area: [-13, 19, 13, 36], near: crowdNear }) : null;
  return { pen, B, release, stage: st, crowd };
}
export const STAGE_Y = 0.95;

// an instanced crowd facing -z (seen from behind or far away)
export function crowdMesh(scene, n, [x0, z0, x1, z1], { seed = 12, face = -1 } = {}) {
  const r = R(seed), c = new THREE.Color(), P = [];
  const body = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.19, 0.62, 4, 10), std(0xffffff, 0.9), n), head = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 14, 10), std(0xfbfaf6, 0.7), n), hair = new THREE.InstancedMesh(new THREE.SphereGeometry(0.215, 14, 8, 0, 6.283, 0, 1.75), std(0xffffff, 0.95), n), arm = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.045, 0.5, 3, 6), std(0x1b1b1f, 0.8), n * 2), leg = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.06, 0.6, 3, 6), std(0x24344f, 0.9), n * 2);
  const CC = [0xe84a5a, 0x2f8ad8, 0xf2c23a, 0x3ab07a, 0xf07ab0, 0x7a5ad0, 0xffffff, 0x20a8b0, 0xf2883a], HC = [0x2a1a10, 0x5a3a1e, 0x8a5a2a, 0xc89a50, 0x151210];
  for (let i = 0; i < n; i++) { P.push({ x: x0 + r() * (x1 - x0), z: z0 + r() * (z1 - z0), s: 0.85 + r() * 0.25, p: r() * 6.28, up: r() > 0.35, sp: 5 + r() * 4 }); body.setColorAt(i, c.set(CC[(r() * CC.length) | 0])); hair.setColorAt(i, c.set(HC[(r() * 5) | 0])); }
  for (const m of [body, head, hair, arm, leg]) { m.frustumCulled = false; m.castShadow = true; m.raycast = () => {}; scene.add(m); }
  const put = (m, i, x, y, z, rx, rz, s) => { _d.position.set(x, y, z); _d.rotation.set(rx, 0, rz); _d.scale.setScalar(s); _d.updateMatrix(); m.setMatrixAt(i, _d.matrix); };
  const set = (t, cheer = 1) => { P.forEach((p, i) => { const hop = Math.max(0, Math.sin(t * p.sp + p.p)) * 0.14 * cheer, y = hop, s = p.s;
      put(body, i, p.x, y + 1.0 * s, p.z, 0, 0, s); put(head, i, p.x, y + 1.68 * s, p.z, 0, 0, s); put(hair, i, p.x, y + 1.7 * s, p.z - face * 0.03, -face * 0.5, 0, s);
      for (const q of [-1, 1]) { const up = p.up ? cheer : 0; const a = q * (0.25 + up * (2.35 + Math.sin(t * p.sp + p.p) * 0.2)); put(arm, i * 2 + (q > 0 ? 1 : 0), p.x + q * (0.21 + 0.22 * Math.abs(Math.sin(a))) * s, y + (1.32 - 0.3 * Math.cos(a)) * s, p.z, 0, a, s); put(leg, i * 2 + (q > 0 ? 1 : 0), p.x + q * 0.1 * s, y + 0.36 * s, p.z, 0, 0, s); } });
    for (const m of [body, head, hair, arm, leg]) m.instanceMatrix.needsUpdate = true; };
  set(0, 1); return { set };
}

// ---------- people ----------
// the hero: the organizer with the idea (teal windbreaker, curly hair, mustache, whistle-ish medal, headphones)
export function organizer(face = 'grin') {
  const s = makeStick({ outfit: 'jacket', outfitColor: 0x12a5a0, outfit2: 0xf6f2e8, hair: 'curly', hairColor: 0x5a3418, face });
  accessorize(s, ['mustache', { name: 'tie', color: 0xe8283a }, 'watch']);
  const hb = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.022, 8, 28), std(0xe8283a, 0.7)); hb.rotation.x = Math.PI / 2 - 0.15; hb.position.set(0, 0.32, 0); s.j.head.add(hb);
  return s;
}
const P80 = [0xf04f9a, 0x2f8ad8, 0xf2c23a, 0x8a5ad8, 0x3ab07a, 0xf2703a, 0x18b8c8];
export function person80(i = 0, face = 'happy', { kid = false } = {}) {
  const s = makeStick({ outfit: ['jacket', 'stripes', 'shirt', 'dress', 'shirt', 'jacket'][i % 6], outfitColor: P80[i % 7], outfit2: [0xffffff, 0xf7c51e, 0x22252e][i % 3], hair: ['curly', 'long', 'spiky', 'bob', 'short', 'bun'][i % 6], hairColor: [0x3a2618, 0xc89a50, 0x8a5a2a, 0x1a1410, 0xa8482a][i % 5], face, scale: kid ? 0.68 : 1 });
  if (i % 4 === 1) s.j.head.add(hat('cap', [0xc01828, 0x1f5bc0, 0xf7c51e][i % 3])); if (i % 3 === 0) accessorize(s, ['headband']); if (i % 5 === 2) accessorize(s, ['headphones']);
  return s;
}
// a Coast Guard crew member: navy jacket, orange life vest, cap
export function guardsman(face = 'worried', { binos = false } = {}) {
  const s = makeStick({ outfit: 'jacket', outfitColor: 0x1d2d52, outfit2: 0xe9edf2, hair: 'short', hairColor: 0x2a1e14, face });
  const v = std(0xf0641e, 0.85); s.j.chest.add(shadowAll(box(0.11, 0.3, 0.07, v, [-0.075, 0.17, 0.105], [0, -0.25, 0]))); s.j.chest.add(shadowAll(box(0.11, 0.3, 0.07, v, [0.075, 0.17, 0.105], [0, 0.25, 0]))); s.j.chest.add(shadowAll(box(0.26, 0.32, 0.06, v, [0, 0.17, -0.1]))); s.j.chest.add(box(0.28, 0.035, 0.28, std(0x22252e), [0, 0.08, 0]));
  const c = new THREE.Group(); c.add(cyl(0.2, 0.205, 0.1, std(0x1a2746, 0.9), [0, 0.05, 0], 24)); c.add(sph(0.2, std(0x1a2746, 0.9), [0, 0.09, 0], [1, 0.4, 1])); c.add(box(0.22, 0.02, 0.15, std(0x1a2746, 0.8), [0, 0.02, 0.22], [0.15, 0, 0])); c.position.y = 0.32; s.j.head.add(shadowAll(c)); s.cap = c;
  if (binos) { const b = binoculars(); s.j.head.add(b); b.position.set(0, 0.2, 0.25); s.binos = b; }
  return s;
}
export function binoculars() { const g = new THREE.Group(), m = std(0x1a1c20, 0.4), l = std(0x3a5a78, 0.1, { metalness: 0.6 }); for (const s of [-1, 1]) { g.add(cyl(0.05, 0.04, 0.16, m, [s * 0.065, 0, 0.06], 16, [Math.PI / 2, 0, 0])); g.add(cyl(0.044, 0.044, 0.01, l, [s * 0.065, 0, 0.142], 16, [Math.PI / 2, 0, 0])); } g.add(box(0.06, 0.03, 0.06, m, [0, 0.01, 0.04])); return noHit(shadowAll(g)); }
export const PULL = k => ({ lSh: [-2.75 + k * 1.15, 0, 0.16], lEl: [-0.25 - k * 1.0, 0, 0], rSh: [-0.2, 0, -2.35 - k * 0.3], rEl: [-0.3, 0, -0.35 * k], spine: [-0.08 + k * 0.2, -0.1 + k * 0.16, 0.05], head: [-0.15 + k * 0.05, 0, -0.06 * k], drop: -0.1 * k, lKn: [0.3 * k, 0, 0], rKn: [0.3 * k, 0, 0], lHip: [-0.25 * k, 0, 0.1], rHip: [-0.25 * k, 0, -0.1] });
export const CHEER2 = t => ({ lSh: [-0.2, 0, 2.5 + Math.sin(t * 11) * 0.25], rSh: [-0.2, 0, -2.5 - Math.sin(t * 11) * 0.25], lEl: [-0.3, 0, 0], rEl: [-0.3, 0, 0], head: [-0.18, 0, 0] });
export const LOOKUP = { head: [-0.5, 0, 0], spine: [-0.1, 0, 0], lSh: [0.1, 0, 0.35], rSh: [0.1, 0, -0.35] };
export const POINTUP = t => ({ head: [-0.4, 0, 0], spine: [-0.1, 0, 0], rSh: [-2.5 + Math.sin(t * 6) * 0.06, 0, -0.2], rEl: [-0.1, 0, 0], lSh: [0.1, 0, 0.4], lEl: [-0.7, 0, 0] });
export const SHIELD = t => ({ spine: [0.3, 0, 0], head: [0.15 + Math.sin(t * 12) * 0.06, 0.2, 0], lSh: [-2.1, 0, 0.35], lEl: [-1.5, 0, -0.6], rSh: [-2.0 + Math.sin(t * 10) * 0.15, 0, -0.45], rEl: [-1.5, 0, 0.6], drop: -0.14, lKn: [0.4, 0, 0], rKn: [0.4, 0, 0], lHip: [-0.35, 0, 0.1], rHip: [-0.35, 0, -0.1] });
export const DRIVE = { ...{ lHip: [-1.5, 0, 0.08], rHip: [-1.5, 0, -0.08], lKn: [1.2, 0, 0], rKn: [1.2, 0, 0], drop: -0.45 }, lSh: [-1.2, 0, 0.1], rSh: [-1.2, 0, -0.1], lEl: [-0.5, 0, 0], rEl: [-0.5, 0, 0] };
export const BINO = { lSh: [-1.35, 0, 0.5], lEl: [-2.1, 0, -0.5], rSh: [-1.35, 0, -0.5], rEl: [-2.1, 0, 0.5] };
export const BOW = { head: [0.4, 0, 0], spine: [0.06, 0, 0], lSh: [0.05, 0, 0.12], lEl: [-0.15, 0, 0], rSh: [-0.1, 0, -0.05], rEl: [-1.15, 0, 0.3] };
export const SLUMP = { ...{ lHip: [-1.5, 0, 0.14], rHip: [-1.5, 0, -0.14], lKn: [1.5, 0, 0], rKn: [1.5, 0, 0], drop: -0.45 }, spine: [0.4, 0, 0], head: [0.2, 0, 0], lSh: [-0.7, 0, 0.15], rSh: [-0.7, 0, -0.15], lEl: [-0.7, 0, 0], rEl: [-0.7, 0, 0] };

// a rope between two world points: rope.set(a, b)
export function rope(scene, r = 0.035, color = 0xd8b878) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 8), std(color, 0.95)); m.raycast = () => {}; m.castShadow = true; scene.add(m);
  m.set = (a, b) => { _v.subVectors(b, a); m.position.copy(a).addScaledVector(_v, 0.5); m.scale.set(1, _v.length(), 1); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), _v.normalize()); }; return m; }

// ---------- the helium bench ----------
export function heliumTank(color = 0x8a1f2a) { const g = new THREE.Group(), m = std(color, 0.35, { metalness: 0.4 }), br = std(0xc8a24a, 0.3, { metalness: 0.8 }); g.add(cyl(0.2, 0.2, 1.2, m, [0, 0.6, 0], 28)); g.add(sph(0.2, m, [0, 1.2, 0], [1, 0.8, 1])); g.add(cyl(0.05, 0.06, 0.16, br, [0, 1.42, 0], 12)); g.add(cyl(0.07, 0.07, 0.04, std(0x2a2a2e), [0, 1.52, 0], 16)); g.add(cyl(0.025, 0.035, 0.2, br, [0, 1.42, 0.12], 10, [Math.PI / 2, 0, 0])); const l = new THREE.Mesh(new THREE.CylinderGeometry(0.203, 0.203, 0.3, 28, 1, true, -0.9, 1.8), new THREE.MeshStandardMaterial({ map: labelTex('HELIUM', { bg: '#f2efe6', fg: '#8a1f2a', font: 'bold 110px Arial Black, Arial' }), roughness: 0.7 })); l.position.y = 0.8; g.add(l); return shadowAll(g); }

// ---------- cars and the road ----------
export function car80({ color = 0x8a2a32, lamps = 0 } = {}) {
  const g = new THREE.Group(), m = std(color, 0.35, { metalness: 0.35 }), dk = std(0x16171a, 0.7), chrome = std(0xd5d8dd, 0.2, { metalness: 0.9 }), gl = std(0x8fb2c4, 0.08, { metalness: 0.4, transparent: true, opacity: 0.22 });
  const body = new THREE.Group(); g.add(body);
  body.add(box(1.9, 0.5, 4.9, m, [0, 0.62, 0], [0, 0, 0], 0.1)); body.add(box(1.92, 0.1, 4.7, dk, [0, 0.5, 0])); body.add(box(1.84, 0.12, 1.7, m, [0, 0.9, 1.5], [0.03, 0, 0], 0.06)); body.add(box(1.84, 0.12, 1.1, m, [0, 0.9, -1.85], [0, 0, 0], 0.06));
  for (const z of [-2.48, 2.48]) body.add(box(1.94, 0.2, 0.16, chrome, [0, 0.47, z], [0, 0, 0], 0.05));
  body.add(box(1.1, 0.2, 0.05, dk, [0, 0.7, 2.45])); for (let i = 0; i < 7; i++) body.add(box(0.03, 0.18, 0.06, chrome, [-0.45 + i * 0.15, 0.7, 2.46]));
  for (const s of [-1, 1]) { body.add(box(0.32, 0.2, 0.06, std(0xfff4d8, 0.2, { emissive: 0xfff0c0, emissiveIntensity: lamps }), [s * 0.75, 0.7, 2.45])); body.add(box(0.5, 0.18, 0.06, std(0xc01818, 0.3, { emissive: 0xc01010, emissiveIntensity: 0.4 + lamps * 0.5 }), [s * 0.65, 0.7, -2.45]));
    body.add(box(0.02, 0.42, 0.03, dk, [s * 0.955, 0.66, 0.55])); body.add(box(0.02, 0.42, 0.03, dk, [s * 0.955, 0.66, -0.6])); body.add(box(0.03, 0.03, 0.2, chrome, [s * 0.96, 0.78, 0.0])); body.add(box(0.16, 0.12, 0.1, m, [s * 1.02, 1.0, 0.75], [0, 0, 0], 0.03)); }
  const cab = new THREE.Group(); cab.position.set(0, 0.9, -0.25); body.add(cab); cab.add(box(1.6, 0.08, 1.75, m, [0, 0.56, -0.05], [0, 0, 0], 0.04));
  for (const [x, z, a] of [[-0.8, 1.05, -0.4], [0.8, 1.05, -0.4], [-0.8, -1.05, 0.35], [0.8, -1.05, 0.35]]) cab.add(box(0.07, 0.62, 0.09, m, [x, 0.28, z - Math.sign(z) * 0.06], [a, 0, 0])); for (const s of [-1, 1]) cab.add(box(0.07, 0.55, 0.1, m, [s * 0.82, 0.28, 0]));
  cab.add(noHit(box(1.55, 0.6, 0.03, gl, [0, 0.28, 1.0], [-0.4, 0, 0]))); cab.add(noHit(box(1.55, 0.6, 0.03, gl, [0, 0.28, -1.0], [0.35, 0, 0]))); for (const s of [-1, 1]) cab.add(noHit(box(0.02, 0.5, 1.8, gl, [s * 0.82, 0.28, 0])));
  for (const s of [-1, 1]) cab.add(box(0.55, 0.6, 0.16, std(0x5a4a3c), [s * 0.4, 0.05, -0.35], [-0.1, 0, 0])); cab.add(cyl(0.02, 0.02, 0.01, dk)); const sw = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.022, 8, 24), dk); sw.position.set(0.4, 0.12, 0.52); sw.rotation.x = -0.4; cab.add(sw); g.wheel = sw;
  const wheels = []; for (const [x, z] of [[-0.9, 1.55], [0.9, 1.55], [-0.9, -1.5], [0.9, -1.5]]) { const p = new THREE.Group(); p.rotation.order = 'YXZ'; p.position.set(x, 0.34, z); g.add(p); p.add(cyl(0.34, 0.34, 0.24, dk, [0, 0, 0], 22, [0, 0, Math.PI / 2])); p.add(cyl(0.18, 0.18, 0.25, chrome, [0, 0, 0], 12, [0, 0, Math.PI / 2])); for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28; p.add(box(0.252, 0.05, 0.05, dk, [0, Math.cos(a) * 0.12, Math.sin(a) * 0.12])); } wheels.push(p); }
  g.body = body; g.cab = cab; g.roll = d => wheels.forEach(w => w.rotation.x = d / 0.34); g.steer = a => { wheels[0].rotation.y = wheels[1].rotation.y = a; }; return shadowAll(g);
}
// a wet highway along z (x from -7 to 7), guard rails, lamps, trees, a far skyline toward -z
export function highway(scene, { wet = true, sign = null, skyline = true } = {}) {
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), std(0x5d7346, 0.98)); grass.rotation.x = -Math.PI / 2; grass.position.y = -0.04; grass.receiveShadow = true; scene.add(grass);
  const at = asphaltTex(); at.wrapS = at.wrapT = THREE.RepeatWrapping; at.repeat.set(6, 80); const rd = new THREE.Mesh(new THREE.PlaneGeometry(16, 240), std(wet ? 0xc8ccd2 : 0xffffff, wet ? 0.3 : 0.9, { map: at, metalness: wet ? 0.1 : 0 })); rd.rotation.x = -Math.PI / 2; rd.position.y = 0.01; rd.receiveShadow = true; scene.add(rd);
  const wl = std(0xf2efe6, 0.6), yl = std(0xf0c020, 0.6); for (const s of [-1, 1]) { scene.add(box(0.15, 0.01, 240, wl, [s * 7, 0.02, 0])); scene.add(box(0.12, 0.01, 240, yl, [s * 0.14, 0.02, 0])); for (let z = -110; z < 60; z += 6) scene.add(box(0.14, 0.01, 2.6, wl, [s * 3.5, 0.022, z]));
    const rail = std(0xb8bcc2, 0.4, { metalness: 0.6 }); for (const y of [0.55, 0.72]) scene.add(noHit(shadowAll(box(0.06, 0.13, 180, rail, [s * 8.4, y, -20])))); for (let z = -100; z < 60; z += 4) scene.add(noHit(shadowAll(box(0.1, 0.8, 0.1, rail, [s * 8.45, 0.4, z]))));
    for (let z = -90; z < 40; z += 22) { const L = new THREE.Group(); L.add(cyl(0.07, 0.11, 8, rail, [0, 4, 0], 8)); L.add(box(2.2, 0.08, 0.08, rail, [-s * 1.1, 8, 0])); L.add(box(0.6, 0.1, 0.25, std(0xfff4d0, 0.4, { emissive: 0xfff0c0, emissiveIntensity: 0.5 }), [-s * 2.1, 7.94, 0])); L.position.set(s * 9.4, 0, z); scene.add(noHit(shadowAll(L))); }
    for (let i = 0; i < 12; i++) { const t = tree(1.5 + (i % 3) * 0.3, i + (s > 0 ? 40 : 3)); t.position.set(s * (13 + (i * 7) % 9), 0, -90 + i * 12); scene.add(t); } }
  if (skyline) { let i = 0; for (const [x, z, w, h] of [[-26, -95, 14, 30], [-8, -105, 12, 44], [10, -100, 16, 26], [28, -96, 14, 38], [44, -100, 14, 24], [-44, -100, 16, 22]]) { const b = office({ w, h, d: 12, wall: WALLS[i++ % 7], shop: false, seed: i }); b.position.set(x, 0, z); scene.add(b); } }
  if (sign) { const G = new THREE.Group(); const st = std(0xa8acb2, 0.5, { metalness: 0.5 }); for (const s of [-1, 1]) G.add(cyl(0.14, 0.16, 7, st, [s * 8.8, 3.5, 0], 10)); G.add(box(17.6, 0.2, 0.2, st, [0, 6.9, 0])); const p = new THREE.Mesh(softBox(6, 1.9, 0.1), [0, 1, 2, 3].map(() => std(0x0f6a3a)).concat([std(0xffffff, 0.6, { map: labelTex(sign, { bg: '#0f6a3a', fg: '#ffffff', font: 'bold 92px Arial', w: 768, h: 244, border: 8 }) }), std(0x0f6a3a)])); p.position.set(-3, 6.2, 0.15); G.add(p); G.position.z = -22; scene.add(noHit(shadowAll(G))); }
}

// ---------- the runway ----------
export function plane({ color = 0xd02a2a } = {}) {
  const g = new THREE.Group(), w = std(0xf4f4f0, 0.35), m = std(color, 0.4), dk = std(0x1a1c20, 0.6), gl = std(0x9fc4dc, 0.08, { transparent: true, opacity: 0.2, metalness: 0.3 });
  g.add(sph(0.62, w, [0, 1.35, 0.4], [0.95, 0.76, 2.2])); const tl = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.55, 3.2, 20), w); tl.rotation.x = -Math.PI / 2; tl.position.set(0, 1.45, -2.1); g.add(tl); g.add(cyl(0.48, 0.55, 0.9, w, [0, 1.25, 1.6], 24, [Math.PI / 2, 0, 0]));
  g.add(box(1.2, 0.16, 3.6, m, [0, 1.16, 0.2], [0, 0, 0], 0.06)); g.add(noHit(box(1.06, 0.55, 1.5, gl, [0, 1.85, 0.35], [0, 0, 0], 0.1)));
  g.add(noHit(box(8.6, 0.13, 1.25, w, [0, 2.2, 0.2], [0, 0, 0], 0.06))); for (const s of [-1, 1]) { g.add(noHit(box(1.2, 0.135, 1.27, m, [s * 3.8, 2.2, 0.2]))); g.add(noHit(cyl(0.03, 0.03, 2.1, w, [s * 1.35, 1.6, 0.3], 8, [0, 0, s * -0.95]))); }
  for (const [x, z] of [[-0.55, -1.0], [0.55, -1.0]]) g.add(noHit(box(0.04, 0.5, 0.04, w, [x * 0.8, 1.95, z + 0.6])));
  g.add(box(2.7, 0.1, 0.8, w, [0, 1.55, -3.5])); g.add(box(0.12, 1.3, 0.8, m, [0, 2.1, -3.55], [-0.25, 0, 0]));
  for (const [x, z] of [[-0.9, 0.1], [0.9, 0.1], [0, 1.5]]) { g.add(cyl(0.2, 0.2, 0.14, dk, [x, 0.2, z], 18, [0, 0, Math.PI / 2])); g.add(cyl(0.04, 0.04, 0.9, w, [x * 0.75, 0.6, z], 8, [0, 0, x * 0.35])); }
  const pr = new THREE.Group(); pr.position.set(0, 1.25, 2.1); pr.add(box(0.14, 1.7, 0.04, dk)); g.add(pr); const cn = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.35, 18), m); cn.rotation.x = Math.PI / 2; cn.position.set(0, 1.25, 2.2); g.add(cn);
  g.spin = t => { pr.rotation.z = t * 37; }; g.userData.tag = 'plane'; return shadowAll(g);
}
export function runway(scene) {
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), std(0x66784c, 0.98)); grass.rotation.x = -Math.PI / 2; grass.position.y = -0.05; grass.receiveShadow = true; scene.add(grass);
  const at = asphaltTex(); at.wrapS = at.wrapT = THREE.RepeatWrapping; at.repeat.set(8, 60); const rd = new THREE.Mesh(new THREE.PlaneGeometry(22, 200), std(0xb8bcc4, 0.35, { map: at })); rd.rotation.x = -Math.PI / 2; rd.position.y = 0.01; rd.receiveShadow = true; scene.add(rd);
  const wl = std(0xf2f2ee, 0.6); for (let z = -90; z < 30; z += 9) scene.add(box(0.5, 0.01, 5, wl, [0, 0.02, z])); for (const s of [-1, 1]) { scene.add(box(0.4, 0.01, 190, wl, [s * 10, 0.02, 0])); for (let i = 0; i < 4; i++) scene.add(box(0.9, 0.01, 8, wl, [s * (2 + i * 2), 0.02, 14])); for (let z = -80; z < 30; z += 10) { const l = new THREE.Group(); l.add(cyl(0.06, 0.08, 0.3, std(0xd0a020), [0, 0.15, 0], 8)); l.add(sph(0.1, std(0xfff4c0, 0.3, { emissive: 0xfff0b0, emissiveIntensity: 1 }), [0, 0.35, 0])); l.position.set(s * 11, 0, z); scene.add(noHit(l)); } }
  const lk = lake(scene, { at: [-112, -0.6, -60], size: 180, amp: 0.25 });
  const T = new THREE.Group(); T.add(cyl(1.3, 1.7, 11, std(0xd8d4ca, 0.9), [0, 5.5, 0], 16)); T.add(cyl(2.6, 2.0, 2.2, std(0x35566a, 0.1, { metalness: 0.4 }), [0, 12.1, 0], 8)); T.add(cyl(2.9, 2.9, 0.4, std(0xe8e4da), [0, 13.4, 0], 8)); T.add(cyl(0.04, 0.04, 2.5, std(0xd02a2a), [0, 14.8, 0], 6)); T.position.set(19, 0, -40); scene.add(noHit(shadowAll(T)));
  for (const [x, z] of [[24, -22], [26, -58]]) { const h = new THREE.Group(); h.add(box(12, 4, 10, std(0x9aa6ae, 0.7, { metalness: 0.2 }), [0, 2, 0])); const rf = new THREE.Mesh(new THREE.CylinderGeometry(6.1, 6.1, 10.2, 28, 1, false, 0, Math.PI), std(0x7a8890, 0.6, { metalness: 0.3 })); rf.rotation.set(Math.PI / 2, Math.PI / 2, 0); rf.rotation.set(0, 0, Math.PI / 2); rf.rotation.y = Math.PI / 2; rf.scale.set(0.35, 1, 1); rf.position.y = 4; h.add(rf); h.position.set(x, 0, z); scene.add(noHit(shadowAll(h))); }
  let i = 0; for (const [x, z, w, h] of [[34, -105, 14, 34], [52, -100, 14, 24], [18, -110, 12, 46], [2, -112, 12, 26], [66, -90, 14, 30]]) { const b = office({ w, h, d: 12, wall: WALLS[i++ % 7], shop: false, seed: i }); b.position.set(x, 0, z); scene.add(b); }
  // the windsock
  const ws = new THREE.Group(); ws.add(cyl(0.06, 0.08, 5, std(0xe8e4da), [0, 2.5, 0], 8)); const sk = new THREE.Group(); sk.position.y = 4.9; ws.add(sk); for (let k = 0; k < 5; k++) { const s = cyl(0.36 - k * 0.05, 0.31 - k * 0.05, 0.5, std(k % 2 ? 0xf6f4ee : 0xf0641e, 0.9, { side: THREE.DoubleSide }), [-0.3 - k * 0.5, 0, 0], 14, [0, 0, Math.PI / 2]); sk.add(s); } ws.position.set(-13.5, 0, -8); scene.add(shadowAll(ws)); tick(scene, t => { sk.rotation.z = 0.12 + Math.sin(t * 7) * 0.07; sk.rotation.y = Math.sin(t * 3) * 0.2; });
  return lk;
}
export function barricade(lines = ['RUNWAY', 'CLOSED'], { w = 3.4 } = {}) {
  const g = new THREE.Group(), wd = std(0xf4f2ec, 0.8); const st = new THREE.MeshStandardMaterial({ map: canvasTex(256, 32, (x) => { x.fillStyle = '#f6f4ee'; x.fillRect(0, 0, 256, 32); x.fillStyle = '#f0641e'; for (let i = -1; i < 9; i++) { x.beginPath(); x.moveTo(i * 32, 32); x.lineTo(i * 32 + 16, 32); x.lineTo(i * 32 + 40, 0); x.lineTo(i * 32 + 24, 0); x.fill(); } }), roughness: 0.8 });
  for (const s of [-1, 1]) { g.add(box(0.1, 2.0, 0.1, wd, [s * w * 0.42, 1, 0])); g.add(box(0.1, 0.1, 1.2, wd, [s * w * 0.42, 0.05, 0])); const l = sph(0.11, std(0xf0a020, 0.3, { emissive: 0xff9a10, emissiveIntensity: 1 }), [s * w * 0.42, 2.1, 0]); g.add(l); (g.lamps ||= []).push(l.material); }
  for (const y of [0.45, 0.85]) g.add(box(w, 0.24, 0.06, st, [0, y, 0.06]));
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.94, w * 0.47), new THREE.MeshStandardMaterial({ map: labelTex('', { lines, bg: '#f7d21e', fg: '#151515', font: 'bold 100px Arial Black, Arial', border: 10 }), roughness: 0.7, side: THREE.DoubleSide })); p.position.set(0, 1.75, 0.08); g.add(p);
  g.blink = t => g.lamps.forEach((m, i) => { m.emissiveIntensity = Math.sin(t * 8 + i * 3.14) > 0 ? 2.4 : 0.1; }); g.userData.tag = 'barricade'; return shadowAll(g);
}

// ---------- the lake ----------
export const waveH = (x, z, t, a = 0.35) => (Math.sin(x * 0.33 + t * 1.3) * 0.5 + Math.sin(z * 0.41 - t * 1.6 + x * 0.12) * 0.6 + Math.sin(x * 0.9 + z * 0.7 + t * 2.3) * 0.18) * a;
export function lake(scene, { at = [0, 0, 0], size = 260, amp = 0.35, color = 0x4c6a74, seg = 130, rough = 0.16 } = {}) {
  const geo = new THREE.PlaneGeometry(size, size, seg, seg); geo.rotateX(-Math.PI / 2); const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.15, envMapIntensity: 0.75 })); m.position.set(...at); m.receiveShadow = true; m.userData.liquid = true; m.raycast = () => {}; scene.add(m);
  const p = geo.attributes.position, b = Float32Array.from(p.array);
  tick(scene, t => { for (let i = 0; i < p.count; i++) p.setY(i, waveH(b[i * 3] + at[0], b[i * 3 + 2] + at[2], t, amp)); p.needsUpdate = true; geo.computeVertexNormals(); });
  return m;
}
export const floatOn = (t, { at = [0, 0, 0], w = 40, d = 40, amp = 0.35, keep = [], drift = 0, sink = 0.06 }) => (i, o, r) => {
  o.x = at[0] + (r[0] - 0.5) * w + Math.sin(t * 0.7 + r[4] * 9) * 0.25 + drift * t; o.z = at[2] + (r[2] - 0.5) * d + Math.cos(t * 0.6 + r[5] * 9) * 0.25;
  for (const [kx, kz, rx, rz] of keep) { const dx = (o.x - kx) / rx, dz = (o.z - kz) / rz, q = Math.hypot(dx, dz); if (q < 1) { const k = 1 / Math.max(0.05, q); o.x = kx + dx * k * rx; o.z = kz + dz * k * rz; } }
  o.y = at[1] + waveH(o.x, o.z, t, amp) + sink; o.rz = 1.1 + Math.sin(t * 1.6 + r[4] * 9) * 0.5; o.rx = Math.sin(t * 1.3 + r[3] * 9) * 0.6; };
// breakwall with a small lighthouse (far background)
export function breakwall(scene, { z = -60, x0 = -60, x1 = 60, light = true, lx = 14 } = {}) {
  const r = R(8), m = std(0x7d7a74, 0.95), n = 160, I = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), m, n); for (let i = 0; i < n; i++) { _d.position.set(x0 + (x1 - x0) * i / n, 0.2 + r() * 0.9, z + (r() - 0.5) * 3); _d.rotation.set(r() * 3, r() * 3, r() * 3); _d.scale.setScalar(0.9 + r() * 0.9); _d.updateMatrix(); I.setMatrixAt(i, _d.matrix); } I.raycast = () => {}; I.frustumCulled = false; I.receiveShadow = true; scene.add(I);
  if (!light) return; const L = new THREE.Group(); L.add(cyl(2.4, 2.8, 2.4, std(0x8a867e, 0.95), [0, 1.2, 0], 14)); L.add(cyl(1.0, 1.5, 8, std(0xf2efe8, 0.8), [0, 6.2, 0], 18)); L.add(cyl(1.5, 1.5, 0.3, std(0x3a3a40), [0, 10.2, 0], 18)); const lm = sph(0.6, std(0xfff2c0, 0.2, { emissive: 0xffe8a0, emissiveIntensity: 1.6 }), [0, 11, 0]); L.add(lm); L.add(cyl(0.9, 0.9, 1.4, std(0xd8e4ea, 0.1, { transparent: true, opacity: 0.3 }), [0, 11, 0], 12)); const c = new THREE.Mesh(new THREE.ConeGeometry(1.2, 1.1, 14), std(0x8a2a26, 0.7)); c.position.y = 12.2; L.add(c); L.position.set(lx, 0, z); scene.add(noHit(shadowAll(L))); tick(scene, t => { lm.material.emissiveIntensity = 0.5 + 2.4 * Math.max(0, Math.sin(t * 1.4)) ** 3; });
}
// an empty 16-foot open boat, bow to +z, with a bench, an outboard, two rods, a tackle box and an anchor line
export function emptyBoat() {
  const g = new THREE.Group(), al = std(0xb9c2c8, 0.35, { metalness: 0.55, side: THREE.DoubleSide }), inn = std(0x7c8a90, 0.6, { side: THREE.DoubleSide }), wd = std(0x9a7248, 0.85), dk = std(0x24262b, 0.5);
  const N = 18, prof = [[0, 0.02], [0.45, 0.06], [0.72, 0.3], [0.82, 0.62]], P = [], I = [];
  for (let k = 0; k <= N; k++) { const u = k / N, z = -2.4 + u * 4.9, f = u < 0.45 ? 1 : Math.cos((u - 0.45) / 0.55 * 1.5) ** 0.75, lift = Math.max(0, u - 0.55) * 0.55; for (const s of [1]) for (let q = -3; q <= 3; q++) { const a = prof[Math.abs(q)]; P.push(Math.sign(q) * a[0] * f, a[1] + lift * (0.4 + Math.abs(q) / 3 * 0.6), z); } }
  for (let k = 0; k < N; k++) for (let q = 0; q < 6; q++) { const a = k * 7 + q; I.push(a, a + 7, a + 1, a + 1, a + 7, a + 8); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setIndex(I); geo.computeVertexNormals(); g.add(new THREE.Mesh(geo, al));
  g.add(box(1.6, 0.6, 0.06, al, [0, 0.33, -2.4])); for (const z of [-1.3, 0.2]) g.add(box(1.5, 0.06, 0.4, wd, [0, 0.42, z])); g.add(box(1.0, 0.06, 0.4, wd, [0, 0.48, 1.4]));
  for (const s of [-1, 1]) g.add(cyl(0.035, 0.035, 2.7, dk, [s * 0.82, 0.63, -1.05], 8, [Math.PI / 2, 0, 0]));
  g.add(box(0.34, 0.5, 0.36, dk, [0, 0.9, -2.55], [0, 0, 0], 0.08)); g.add(box(0.12, 0.9, 0.16, dk, [0, 0.3, -2.6])); g.add(cyl(0.03, 0.03, 0.5, dk, [0, 0.95, -2.2], 8, [Math.PI / 2, 0, 0]));
  g.add(box(0.5, 0.25, 0.28, std(0x2a6a4a, 0.6), [-0.35, 0.57, 0.2])); for (const s of [-1, 1]) { const rd = cyl(0.008, 0.018, 2.4, std(0x3a2a1c), [s * 0.62, 1.4, -0.6 + s * 0.5], 6, [0.35, 0, -s * 0.45]); g.add(noHit(rd)); }
  g.userData.tag = 'boat'; return shadowAll(g);
}
// a Coast Guard boat about 12 m long, bow to +z: white hull, the diagonal orange and blue stripe, cabin, mast, searchlight
export function guardBoat() {
  const g = new THREE.Group(), w = std(0xf4f5f3, 0.4), or = std(0xe8441e, 0.5), bl = std(0x1d3f94, 0.5), dk = std(0x23262c, 0.6), gl = std(0x24384a, 0.1, { metalness: 0.5 }), gy = std(0x8d959c, 0.8);
  const sh = new THREE.Shape(); sh.moveTo(-1.9, -6); sh.lineTo(1.9, -6); sh.lineTo(2.0, 1.5); sh.quadraticCurveTo(1.7, 4.4, 0, 6.4); sh.quadraticCurveTo(-1.7, 4.4, -2.0, 1.5); sh.closePath();
  const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 1.5, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 2 }), w); hull.rotation.x = Math.PI / 2; hull.position.y = 1.4; g.add(hull);
  const deck = new THREE.Mesh(new THREE.ShapeGeometry(sh), gy); deck.rotation.x = Math.PI / 2; deck.material.side = THREE.DoubleSide; deck.position.y = 1.54; g.add(deck); const bl0 = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: false }), dk); bl0.rotation.x = Math.PI / 2; bl0.position.y = 0.2; bl0.scale.set(1.04, 1.02, 1); g.add(bl0);
  for (const s of [-1, 1]) { const a = box(0.06, 1.75, 0.95, or, [s * 2.08, 0.85, 1.2], [0.35, 0, 0], 0.01), b = box(0.06, 1.75, 0.28, bl, [s * 2.08, 0.85, 0.35], [0.35, 0, 0], 0.01); g.add(a, b); const t = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.7), new THREE.MeshStandardMaterial({ map: labelTex('COAST GUARD', { bg: '#f4f5f3', fg: '#15161a', font: 'bold 120px Arial Black, Arial', w: 1024, h: 170 }), roughness: 0.6 })); t.position.set(s * 2.14, 0.85, -2.6); t.rotation.y = s * Math.PI / 2; g.add(t); }
  g.add(box(2.6, 1.9, 3.4, w, [0, 2.5, -0.6], [0, 0, 0], 0.12)); g.add(box(2.2, 0.75, 0.1, gl, [0, 2.85, 1.12])); for (const s of [-1, 1]) g.add(box(0.1, 0.75, 2.4, gl, [s * 1.3, 2.85, -0.5])); g.add(box(2.9, 0.16, 3.8, w, [0, 3.5, -0.6], [0, 0, 0], 0.06));
  g.add(cyl(0.06, 0.08, 2.4, w, [0, 4.7, -1.2], 10)); const rad = box(1.3, 0.12, 0.16, w, [0, 5.2, -1.1]); g.add(rad); const lg = new THREE.Group(); lg.position.set(0, 3.75, 0.9); lg.add(cyl(0.2, 0.16, 0.3, dk, [0, 0, 0], 16, [Math.PI / 2, 0, 0])); lg.add(sph(0.17, std(0xffffff, 0.2, { emissive: 0xfff4d0, emissiveIntensity: 3 }), [0, 0, 0.12], [1, 1, 0.4])); g.add(lg);
  const rl = std(0xd8dce0, 0.3, { metalness: 0.7 }); for (const s of [-1, 1]) { for (const z of [2, 3.2, 4.4]) g.add(cyl(0.03, 0.03, 0.9, rl, [s * (1.85 - (z - 2) * 0.35), 2.0, z], 8)); g.add(cyl(0.03, 0.03, 2.6, rl, [s * 1.45, 2.42, 3.2], 8, [Math.PI / 2, 0, -s * 0])); } noHit(rad);
  for (let i = 0; i < 2; i++) { const b = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.09, 10, 24), or); b.position.set(i ? 1.4 : -1.4, 2.2, -1.8); b.rotation.y = Math.PI / 2; g.add(b); }
  g.lamp = lg; tick0(g, t => { rad.rotation.y = t * 2.2; }); g.userData.tag = 'boat2'; return shadowAll(g);
}
const tick0 = (g, f) => { g.anim = f; };
export function dock(scene, { z = 2, w = 7 } = {}) { const wd = std(0x84705a, 0.95), g = new THREE.Group(); for (let i = 0; i < 24; i++) g.add(box(w, 0.1, 0.28, wd, [0, 0.95, z + 4 - i * 0.31], [0, 0, (i % 3 - 1) * 0.006])); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) g.add(cyl(0.16, 0.18, 2.6, std(0x5f4f3e, 0.95), [s * (w / 2 - 0.2), 0.6, z - 3 + k * 3.4], 12)); scene.add(shadowAll(g)); return g; }

// ---------- text and TV ----------
export function bigText(text = '1986', { h = 1, w = null, color = '#ffffff', stroke = '#1a1410', font = '900 150px Arial Black, Arial' } = {}) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w || h * 4, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, toneMapped: false, side: THREE.DoubleSide })); m.renderOrder = 20; m.raycast = () => {};
  m.userData.noShadow = true; let last = null;
  m.userData.set = s => { if (s === last) return; last = s; x.clearRect(0, 0, 1024, 256); x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = 26; x.strokeStyle = stroke; x.strokeText(s, 512, 136); x.fillStyle = color; x.fillText(s, 512, 136); tex.needsUpdate = true; };
  m.userData.set(text); return m;
}
export function tvSet() {
  const g = new THREE.Group(), wd = std(0x6a4628, 0.6), dk = std(0x1b1c20, 0.5); g.add(box(1.5, 1.1, 0.8, wd, [0, 0.55, -0.1], [0, 0, 0], 0.05)); g.add(box(1.4, 1.0, 0.1, dk, [0, 0.55, 0.3], [0, 0, 0], 0.04)); for (let i = 0; i < 2; i++) g.add(cyl(0.07, 0.07, 0.06, std(0xc8ccd2, 0.3, { metalness: 0.7 }), [0.56, 0.8 - i * 0.22, 0.36], 18, [Math.PI / 2, 0, 0])); for (let i = 0; i < 6; i++) g.add(box(0.2, 0.015, 0.02, wd, [0.56, 0.4 - i * 0.05, 0.36]));
  const ant = std(0xd5d8dd, 0.2, { metalness: 0.8 }); for (const s of [-1, 1]) g.add(noHit(cyl(0.01, 0.012, 0.9, ant, [s * 0.25, 1.5, -0.1], 6, [0, 0, -s * 0.5])));
  const c = document.createElement('canvas'); c.width = 512; c.height = 384; const x = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; const sc = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.82), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); sc.position.set(-0.13, 0.56, 0.356); g.add(sc);
  g.screen = t => { const r = R(5); x.fillStyle = '#8fa4b4'; x.fillRect(0, 0, 512, 384); x.fillStyle = '#5a626a'; for (let i = 0; i < 9; i++) { const h = 60 + r() * 120; x.fillRect(i * 60 - 10, 384 - h, 50, h); } x.fillStyle = '#6c7278'; x.fillRect(236, 120, 44, 264); x.beginPath(); x.moveTo(236, 120); x.lineTo(258, 70); x.lineTo(280, 120); x.fill();
    const CC = ['#e8283a', '#f7c51e', '#1f7be0', '#22a854', '#ff7a1c', '#f04f9a', '#ffffff']; for (let i = 0; i < 520; i++) { const px = (r() * 620 + t * 26 * (0.6 + r())) % 560 - 24, q = r(), py = 30 + q * 260 + Math.sin(t * 2 + i) * 4; x.fillStyle = CC[i % 7]; x.beginPath(); x.ellipse(px, py, 8, 10, 0, 0, 7); x.fill(); } x.fillStyle = 'rgba(0,0,0,0.12)'; for (let y = (t * 60) % 4; y < 384; y += 4) x.fillRect(0, y, 512, 1.5); tex.needsUpdate = true; };
  return shadowAll(g);
}
export function microphone() { const g = new THREE.Group(); g.add(cyl(0.03, 0.02, 0.22, std(0x22252b, 0.5), [0, 0, 0], 12)); g.add(sph(0.055, std(0x15161a, 0.95), [0, 0.14, 0])); g.add(box(0.1, 0.07, 0.1, std(0xd02a2a), [0, 0.06, 0])); return shadowAll(g); }
