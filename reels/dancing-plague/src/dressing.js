// Set dressing and background life: fill a room or an outdoor place with props, people and air, in one call each.
//   dressRoom(scene, { w, d, h, kind: 'office' | 'lab' | 'attic' | 'workshop', seed, keep: [[x, z, r], ...] })
//   dressOutdoor(scene, { kind: 'base' | 'street' | 'desert' | 'farm', area: [x0, z0, x1, z1], seed, keep })
//   extras(scene, [{ pos, rot, action: 'talk' | 'clipboard' | 'walk' | 'salute' | 'carry' | 'point' | 'idle' | 'sweep', look }], { make })
//   dust(scene, { box }), embers(scene, { at }), smoke(scene, { at }), birds(scene, { n, area }), leaves(scene, { box })
// Everything that moves registers itself in scene.userData.ticks; the renderer runs those every frame (no code in the shot).
// `keep` lists circles [x, z, radius] to leave empty (where the action happens).
import * as THREE from 'three';
import { labelTex, crate } from './things.js';
import { barrel as _barrel } from './city.js';
import { makeStick, walkPose, blinkAt } from './stick.js';

const R = seed => { let a = seed * 9301 + 49297; return () => ((a = (a * 16807) % 2147483647) - 1) / 2147483646; };
const std = (color, roughness = 0.8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const box = (w, h, d, m, p = [0, 0, 0], r = [0, 0, 0]) => { const x = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); x.position.set(...p); x.rotation.set(...r); return x; };
const cyl = (r0, r1, h, m, p = [0, 0, 0], seg = 16) => { const x = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); x.position.set(...p); return x; };
const sph = (r, m, p = [0, 0, 0], s = [1, 1, 1]) => { const x = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), m); x.position.set(...p); x.scale.set(...s); return x; };
const shade = o => { o.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }); return o; };
const tick = (scene, f) => { (scene.userData.ticks ||= []).push(f); };
const free = (keep, x, z, r = 0.5) => !(keep || []).some(([kx, kz, kr]) => Math.hypot(x - kx, z - kz) < kr + r);
const BOOKS = [0x8a2a2a, 0x2a4a8a, 0x3a6a3a, 0xc8a050, 0x5a3a6a, 0x2a2a30, 0xa86a3a, 0xe0d8c0];

// ---------------- indoor props ----------------
export function bookshelf({ w = 1.2, h = 2.0, seed = 1 } = {}) {
  const g = new THREE.Group(), r = R(seed), wd = std(0x5a3d26, 0.7);
  g.add(box(w, h, 0.05, wd, [0, h / 2, -0.17])); for (const s of [-1, 1]) g.add(box(0.05, h, 0.36, wd, [s * w / 2, h / 2, 0]));
  for (let k = 0; k < 5; k++) { const y = 0.05 + k * (h - 0.1) / 4; g.add(box(w, 0.04, 0.36, wd, [0, y, 0]));
    if (k < 4) { let x = -w / 2 + 0.06; while (x < w / 2 - 0.08) { const bw = 0.03 + r() * 0.05, bh = 0.22 + r() * 0.16; if (r() < 0.12) { x += 0.08; continue; }
      const b = box(bw, bh, 0.24, std(BOOKS[(r() * BOOKS.length) | 0], 0.75), [x + bw / 2, y + 0.02 + bh / 2, 0.02], [0, 0, r() < 0.1 ? 0.25 : 0]); g.add(b); x += bw + 0.004; } } }
  return shade(g);
}
export function cabinet({ color = 0x6f7a72 } = {}) {
  const g = new THREE.Group(), m = std(color, 0.45, { metalness: 0.4 });
  g.add(box(0.5, 1.3, 0.6, m, [0, 0.65, 0])); for (let i = 0; i < 3; i++) { g.add(box(0.46, 0.008, 0.01, std(0x3a3f3a), [0, 0.43 + i * 0.4, 0.302])); g.add(box(0.12, 0.025, 0.03, std(0xc8ccd0, 0.3, { metalness: 0.8 }), [0, 0.3 + i * 0.4, 0.31])); }
  return shade(g);
}
export function lamp({ on = true, color = 0x2f5a3a } = {}) {
  const g = new THREE.Group(), m = std(color, 0.4, { metalness: 0.3 });
  g.add(cyl(0.09, 0.1, 0.03, m, [0, 0.015, 0])); const arm = cyl(0.012, 0.012, 0.36, m, [0, 0.19, 0], 8); arm.rotation.z = 0.25; g.add(arm);
  const sh = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.13, 20, 1, true), std(color, 0.4, { side: THREE.DoubleSide })); sh.position.set(-0.08, 0.38, 0); sh.rotation.z = 0.5; g.add(sh);
  if (on) { const b = sph(0.035, new THREE.MeshStandardMaterial({ color: 0xfff2c8, emissive: 0xffd890, emissiveIntensity: 2 }), [-0.1, 0.35, 0]); g.add(b);
    const L = new THREE.PointLight(0xffc880, 2.5, 3, 1.6); L.position.set(-0.12, 0.3, 0.05); g.add(L); }
  return shade(g);
}
export function poster(lines = ['KEEP', 'IT SECRET'], { w = 0.6, h = 0.85, bg = '#c8b48a', fg = '#3a2a1a' } = {}) {
  const t = labelTex(lines[0], { bg, fg, font: 'bold 70px Arial Black, Arial', w: 360, h: 512, lines, border: 10 });
  return shade(new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.01), [std(0xd8d0c0), std(0xd8d0c0), std(0xd8d0c0), std(0xd8d0c0), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 }), std(0xd8d0c0)]));
}
export function mapBoard({ w = 1.2, h = 0.8, seed = 2 } = {}) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 340; const x = c.getContext('2d'), r = R(seed);
  x.fillStyle = '#b8945e'; x.fillRect(0, 0, 512, 340); x.fillStyle = '#e8e0c8'; x.fillRect(30, 26, 452, 288); x.strokeStyle = '#6a8ab0'; x.lineWidth = 3;
  x.beginPath(); for (let i = 0; i < 9; i++) x.lineTo(40 + r() * 430, 40 + r() * 260); x.stroke(); x.fillStyle = '#9ab88a'; for (let i = 0; i < 6; i++) { x.beginPath(); x.ellipse(60 + r() * 400, 60 + r() * 220, 20 + r() * 50, 12 + r() * 30, r() * 3, 0, 7); x.fill(); }
  x.strokeStyle = '#c42a2a'; x.lineWidth = 2; x.beginPath(); const pts = [0, 1, 2, 3].map(() => [70 + r() * 380, 60 + r() * 220]); pts.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.stroke();
  pts.forEach(([a, b]) => { x.fillStyle = '#c42a2a'; x.beginPath(); x.arc(a, b, 6, 0, 7); x.fill(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return shade(new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.03), [std(0x7a5a36), std(0x7a5a36), std(0x7a5a36), std(0x7a5a36), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }), std(0x7a5a36)]));
}
export function clock(scene) {
  const g = new THREE.Group(); const face = cyl(0.16, 0.16, 0.04, std(0xf2eee2, 0.6), [0, 0, 0], 32); face.rotation.x = Math.PI / 2; g.add(face);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.015, 8, 32), std(0x2a2a30)); g.add(rim);
  const hand = (l, w) => { const p = new THREE.Group(); p.position.z = 0.025; const m = box(w, l, 0.006, std(0x111114), [0, l / 2, 0]); p.add(m); g.add(p); return p; };
  const hh = hand(0.08, 0.014), mh = hand(0.12, 0.009); hh.rotation.z = -1.2;
  tick(scene, t => { mh.rotation.z = -t * 0.8; hh.rotation.z = -1.2 - t * 0.07; });
  return shade(g);
}
export function plant({ seed = 3 } = {}) {
  const g = new THREE.Group(), r = R(seed), lm = std(0x3f7a3a, 0.7);
  g.add(cyl(0.16, 0.12, 0.3, std(0xa8603a, 0.8), [0, 0.15, 0])); g.add(cyl(0.15, 0.15, 0.02, std(0x3a2a1c), [0, 0.29, 0]));
  for (let i = 0; i < 9; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 6), lm); const a = i * 0.7 + r(); l.scale.set(0.45, 1.6, 0.25); l.position.set(Math.sin(a) * 0.08, 0.5 + r() * 0.2, Math.cos(a) * 0.08); l.rotation.set(Math.cos(a) * 0.6, 0, -Math.sin(a) * 0.6); g.add(l); }
  return shade(g);
}
export function chair({ color = 0x6b4a2e } = {}) {
  const g = new THREE.Group(), m = std(color, 0.7);
  g.add(box(0.45, 0.05, 0.45, m, [0, 0.46, 0])); g.add(box(0.45, 0.5, 0.05, m, [0, 0.72, -0.2]));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(box(0.04, 0.46, 0.04, m, [x * 0.2, 0.23, z * 0.2]));
  return shade(g);
}
export function coatRack() {
  const g = new THREE.Group(), m = std(0x4a3420, 0.6);
  g.add(cyl(0.025, 0.03, 1.8, m, [0, 0.9, 0], 10)); g.add(cyl(0.22, 0.25, 0.04, m, [0, 0.02, 0], 16));
  const coat = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.6, 6, 12), std(0x5a6440, 0.9)); coat.scale.z = 0.5; coat.position.set(0.12, 1.25, 0); g.add(coat);
  const hat = cyl(0.12, 0.13, 0.08, std(0x4a5236, 0.8), [-0.05, 1.78, 0.06], 16); g.add(hat);
  return shade(g);
}
export function deskClutter({ seed = 4 } = {}) {   // papers, a phone, a mug, a pen pot: put it on a desk top (y = desk height)
  const g = new THREE.Group(), r = R(seed), pm = std(0xefe8d6, 0.9);
  for (let i = 0; i < 5; i++) g.add(box(0.21, 0.004, 0.28, pm, [-0.5 + r() * 0.3, 0.003 + i * 0.004, (r() - 0.5) * 0.3], [0, r() * 0.8, 0]));
  const ph = new THREE.Group(); ph.add(box(0.2, 0.08, 0.22, std(0x161616, 0.4), [0, 0.04, 0])); const rc = cyl(0.025, 0.025, 0.22, std(0x161616, 0.4), [0, 0.11, 0], 10); rc.rotation.z = Math.PI / 2; ph.add(rc); ph.position.set(0.55, 0, -0.15); g.add(ph);
  const mug = cyl(0.045, 0.04, 0.1, std(0xe8e2d0, 0.4), [0.3, 0.05, 0.2], 16); g.add(mug); g.add(cyl(0.04, 0.04, 0.005, std(0x3a2416), [0.3, 0.095, 0.2], 16));
  const pot = cyl(0.04, 0.04, 0.1, std(0x5a5a62, 0.4, { metalness: 0.4 }), [-0.75, 0.05, -0.2], 12); g.add(pot);
  for (let i = 0; i < 3; i++) { const p = cyl(0.005, 0.005, 0.15, std([0xc23b3b, 0x2c63b8, 0x1a1a1a][i]), [-0.75 + (i - 1) * 0.015, 0.13, -0.2], 6); p.rotation.z = (i - 1) * 0.2; g.add(p); }
  return shade(g);
}

// fill a room made by things.room() (open toward +z): bookshelves, cabinets, posters, a map, a clock, plants, a coat rack, chairs
export function dressRoom(scene, { w = 8, d = 7, h = 3.2, kind = 'office', seed = 1, keep = [], posters = [['KEEP', 'IT SECRET'], ['WAR', 'BONDS']] } = {}) {
  const r = R(seed), back = -d / 2 + 0.25, add = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; scene.add(o); return o; };
  if (kind === 'attic') {
    for (let i = 0; i < 7; i++) { const x = -w / 2 + 0.6 + r() * (w - 1.2), z = back + r() * 1.2; if (!free(keep, x, z)) continue; const c = r() < 0.6 ? crate('', { s: 0.4 + r() * 0.3 }) : _barrel(); c.position.set(x, 0, z); c.rotation.y = r() * 3; scene.add(c); }
    for (let i = 0; i < 4; i++) { const x = -w / 2 + 0.3 + r() * (w - 0.6); if (free(keep, x, back)) add(box(0.5 + r() * 0.6, 0.02, 0.4, std(0x9a8a6a, 0.95), [0, 0, 0]), x, 0.01, back + 0.6, r() * 3); }
    return;
  }
  // along the back wall
  let x = -w / 2 + 0.7;
  const backs = kind === 'lab' ? ['cabinet', 'shelf', 'board', 'cabinet', 'clock', 'shelf'] : kind === 'workshop' ? ['shelf', 'board', 'cabinet', 'shelf'] : ['shelf', 'poster', 'board', 'clock', 'cabinet', 'poster', 'shelf'];
  for (const k of backs) {
    if (x > w / 2 - 0.5) break;
    if (k === 'shelf') { if (free(keep, x + 0.6, back)) add(bookshelf({ w: 1.2, h: Math.min(2.1, h - 0.6), seed: seed + x * 7 | 0 }), x + 0.6, 0, back); x += 1.4; }
    else if (k === 'cabinet') { if (free(keep, x + 0.3, back)) add(cabinet(), x + 0.3, 0, back + 0.05); x += 0.75; }
    else if (k === 'poster') { add(poster(posters[(r() * posters.length) | 0], { bg: ['#c8b48a', '#b8c8d0', '#d0b0a0'][(r() * 3) | 0] }), x + 0.35, 1.65, -d / 2 + 0.06); x += 0.85; }
    else if (k === 'board') { add(mapBoard({ seed: seed + 3 }), x + 0.65, 1.6, -d / 2 + 0.07); x += 1.45; }
    else if (k === 'clock') { add(clock(scene), x + 0.25, 2.3, -d / 2 + 0.07); x += 0.6; }
  }
  // corners and sides
  if (free(keep, w / 2 - 0.45, back + 0.4)) add(plant({ seed }), w / 2 - 0.45, 0, back + 0.4);
  if (free(keep, -w / 2 + 0.45, d / 2 - 1.8)) add(coatRack(), -w / 2 + 0.45, 0, d / 2 - 1.8);
  if (free(keep, w / 2 - 0.35, 0.3)) add(cabinet({ color: 0x7a6a52 }), w / 2 - 0.35, 0, 0.3, -Math.PI / 2);
  if (free(keep, -w / 2 + 1.2, back + 1.1)) add(chair(), -w / 2 + 1.2, 0, back + 1.1, 0.6);
}
// put clutter on a desk (things.desk at x, z, height h)
export function dressDesk(scene, { x = 0, z = 0, h = 0.85, seed = 4, lampOn = true } = {}) {
  const c = deskClutter({ seed }); c.position.set(x, h + 0.04, z); scene.add(c);
  const l = lamp({ on: lampOn }); l.position.set(x + 0.95, h + 0.04, z - 0.35); scene.add(l);
  return c;
}

// ---------------- outdoor props ----------------
export function sandbags(n = 9) {
  const g = new THREE.Group(), m = std(0xb8a274, 0.95);
  for (let i = 0; i < n; i++) { const row = Math.floor(i / 4), b = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.34, 4, 10), m); b.rotation.z = Math.PI / 2; b.scale.set(1, 1, 0.75); b.position.set((i % 4) * 0.55 - 0.8 + row * 0.27, 0.13 + row * 0.24, 0); g.add(b); }
  return shade(g);
}
export function drums(n = 3, seed = 5) {
  const g = new THREE.Group(), r = R(seed);
  for (let i = 0; i < n; i++) { const c = [0x5a6440, 0x8a3a2a, 0x3a4a6a][i % 3], d = cyl(0.28, 0.28, 0.85, std(c, 0.5, { metalness: 0.4 }), [i * 0.6 + (r() - 0.5) * 0.1, 0.43, (r() - 0.5) * 0.3], 18); g.add(d);
    for (const y of [0.2, 0.65]) { const b = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.012, 6, 24), std(c, 0.4, { metalness: 0.5 })); b.rotation.x = Math.PI / 2; b.position.set(d.position.x, y, d.position.z); g.add(b); } }
  return shade(g);
}
export function fence(len = 10, { seed = 6 } = {}) {
  const g = new THREE.Group(), m = std(0x6a5a44, 0.9), wire = std(0x8a8a86, 0.4, { metalness: 0.6 });
  for (let x = 0; x <= len; x += 2) g.add(box(0.08, 1.3, 0.08, m, [x, 0.65, 0]));
  for (const y of [0.4, 0.8, 1.2]) g.add(box(len, 0.012, 0.012, wire, [len / 2, y, 0]));
  return shade(g);
}
export function signpost(lines = ['RESTRICTED', 'AREA'], { bg = '#e8d8a0', fg = '#8a1a1a' } = {}) {
  const g = new THREE.Group(); g.add(box(0.08, 1.5, 0.08, std(0x5a4a34), [0, 0.75, 0]));
  const t = labelTex(lines[0], { bg, fg, font: 'bold 80px Arial Black, Arial', w: 512, h: 256, lines, border: 10 });
  g.add(box(1.0, 0.5, 0.04, [std(0xd8c890), std(0xd8c890), std(0xd8c890), std(0xd8c890), new THREE.MeshStandardMaterial({ map: t }), std(0xd8c890)], [0, 1.45, 0.05]));
  return shade(g);
}
export function flagpole(scene, { h = 7, colors = ['#b22234', '#ffffff', '#3c3b6e'] } = {}) {
  const g = new THREE.Group(); g.add(cyl(0.05, 0.06, h, std(0xc8ccd0, 0.3, { metalness: 0.7 }), [0, h / 2, 0], 10)); g.add(sph(0.08, std(0xd8c070, 0.3, { metalness: 0.8 }), [0, h + 0.05, 0]));
  const c = document.createElement('canvas'); c.width = 192; c.height = 100; const x = c.getContext('2d');
  for (let i = 0; i < 7; i++) { x.fillStyle = i % 2 ? colors[1] : colors[0]; x.fillRect(0, i * 100 / 7, 192, 100 / 7 + 1); } x.fillStyle = colors[2]; x.fillRect(0, 0, 80, 54);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(1.6, 0.9, 16, 6), pos = geo.attributes.position, base = Float32Array.from(pos.array);
  const flag = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.8 })); flag.position.set(0.82, h - 0.5, 0); g.add(flag);
  tick(scene, T => { for (let i = 0; i < pos.count; i++) { const u = (base[i * 3] + 0.8) / 1.6; pos.setZ(i, Math.sin(base[i * 3] * 4 - T * 6) * 0.12 * u); } pos.needsUpdate = true; geo.computeVertexNormals(); });
  return shade(g);
}
export function tent({ color = 0x7a7a52 } = {}) {
  const g = new THREE.Group(); const t = new THREE.Mesh(new THREE.ConeGeometry(1.6, 1.9, 4, 1), std(color, 0.95)); t.position.y = 0.95; t.rotation.y = Math.PI / 4; t.scale.set(1, 1, 1.4); g.add(t);
  g.add(box(0.6, 1.0, 0.02, new THREE.MeshBasicMaterial({ color: 0x1a160e }), [0, 0.5, 1.14])); return shade(g);
}
export function rock({ s = 1, seed = 7 } = {}) { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.4 * s, 0), std(0x9a8470, 1)); const r = R(seed); m.scale.set(1 + r() * 0.5, 0.5 + r() * 0.4, 1 + r() * 0.3); m.position.y = 0.1 * s; return shade(m); }
export function cactus({ seed = 8 } = {}) {
  const g = new THREE.Group(), m = std(0x5a8a4a, 0.8), r = R(seed); const h = 1.2 + r() * 1.2;
  const trunk = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, h, 6, 12), m); trunk.position.y = h / 2 + 0.1; g.add(trunk);
  for (const s of [-1, 1]) { if (r() < 0.3) continue; const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.45, 6, 10), m); a.position.set(s * 0.3, h * 0.6 + 0.2, 0); g.add(a); const k = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.2, 6, 10), m); k.position.set(s * 0.18, h * 0.6 - 0.05, 0); k.rotation.z = s * Math.PI / 2; g.add(k); }
  return shade(g);
}
// fill an outdoor area [x0, z0, x1, z1] (leave `keep` circles clear)
export function dressOutdoor(scene, { kind = 'base', area = [-20, -30, 20, 10], seed = 3, keep = [], density = 1 } = {}) {
  const r = R(seed), [x0, z0, x1, z1] = area, n = Math.round(((x1 - x0) * (z1 - z0)) / 60 * density);
  const place = (make, tries = 8) => { for (let k = 0; k < tries; k++) { const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0); if (!free(keep, x, z, 1.2)) continue; const o = make(); o.position.set(x, 0, z); o.rotation.y = r() * Math.PI * 2; scene.add(o); keep = [...keep, [x, z, 1.0]]; return o; } };
  const kinds = { base: [() => sandbags(5 + (r() * 6 | 0)), () => drums(2 + (r() * 2 | 0), seed), () => crate('', { s: 0.6 + r() * 0.4 }), () => tent(), () => rock({ s: 0.6 + r() }), () => signpost()],
    desert: [() => rock({ s: 0.5 + r() * 1.5, seed: r() * 99 | 0 }), () => cactus({ seed: r() * 99 | 0 }), () => rock({ s: 0.3 + r() })],
    street: [() => _barrel(), () => crate('', { s: 0.5 + r() * 0.3 }), () => signpost(['NO', 'PARKING'], { fg: '#1a1a1a' })],
    farm: [() => crate('', { s: 0.6 }), () => _barrel(), () => rock({ s: 0.6 })] }[kind] || [];
  for (let i = 0; i < n; i++) place(kinds[(r() * kinds.length) | 0]);
  if (kind === 'base') { const f = fence(Math.min(24, x1 - x0)); f.position.set(x0, 0, z0 + 0.5); scene.add(f); const fp = flagpole(scene); fp.position.set(x1 - 3, 0, z0 + 3); scene.add(fp); }
}

// ---------------- background people ----------------
// extras: small idle actions so the background is never frozen. make(i) can return a dressed stick (default: a plain one)
export function extras(scene, list, { make = null } = {}) {
  const P = list.map((e, i) => { const s = make ? make(i) : makeStick({ outfit: 'shirt', outfitColor: [0x5a6440, 0x8a7a5a, 0x3a4a6a][i % 3], hair: 'short' }); s.root.position.set(...e.pos); s.root.rotation.y = e.rot || 0; scene.add(s.root); s.root.userData.tag = null;   // background people: scenery, not checked
    let prop = null; if (e.action === 'clipboard') { prop = box(0.2, 0.28, 0.01, std(0xd8c8a0), [0, -0.1, 0.06]); s.j.lWr.add(prop); }
    if (e.action === 'carry') { prop = crate('', { s: 0.32 }); prop.position.set(0, 0.62, 0.32); s.root.add(prop); }
    if (e.action === 'sweep') { prop = cyl(0.015, 0.015, 1.2, std(0x8a6a3a), [0, -0.5, 0.05], 6); s.j.rWr.add(prop); }
    return { s, e, i }; });
  tick(scene, t => P.forEach(({ s, e, i }) => {
    const a = e.action || 'idle', b = Math.sin(t * 1.6 + i) * 0.015, k = t + i * 1.7;
    let pose = { chest: [b, 0, 0], lSh: [0.05, 0, 0.16], rSh: [0.05, 0, -0.16], lEl: [-0.25, 0, 0], rEl: [-0.25, 0, 0], head: [0, Math.sin(k * 0.5) * 0.3, 0] };
    if (a === 'talk') pose = { ...pose, rSh: [-0.7 + Math.sin(k * 3) * 0.2, 0, -0.3], rEl: [-1.0 + Math.sin(k * 2.3) * 0.3, 0, 0], head: [Math.sin(k * 5) * 0.04, 0, 0] };
    if (a === 'clipboard') pose = { ...pose, lSh: [-0.9, 0, 0.3], lEl: [-1.5, 0, -0.6], rSh: [-0.7, 0, -0.1], rEl: [-1.4 + Math.sin(k * 7) * 0.08, 0, 0.4], head: [0.35, 0, 0] };
    if (a === 'salute') pose = { ...pose, rSh: [-1.2, 0, -1.0], rEl: [-2.4, 0, 0.6], head: [-0.05, 0, 0] };
    if (a === 'point') pose = { ...pose, rSh: [-1.45 + Math.sin(k) * 0.1, 0.2, -0.2], rEl: [-0.05, 0, 0] };
    if (a === 'carry') pose = { ...pose, lSh: [-1.0, 0, 0.1], rSh: [-1.0, 0, -0.1], lEl: [-0.9, 0, 0], rEl: [-0.9, 0, 0] };
    if (a === 'sweep') pose = { ...pose, rSh: [-0.6 + Math.sin(k * 3) * 0.3, 0, -0.2], rEl: [-0.6, 0, 0], lSh: [-0.6 + Math.sin(k * 3) * 0.3, 0, 0.3], lEl: [-1.2, 0, 0], spine: [0.2, 0, 0] };
    if (a === 'walk' || a === 'carry') { const sp = e.speed ?? 1.0, dir = e.dir || [0, 0, 1], L = e.loop ?? 8, u = ((k * sp) % L) - L / 2;
      s.root.position.set(e.pos[0] + dir[0] * u, e.pos[1], e.pos[2] + dir[2] * u); s.root.rotation.y = Math.atan2(dir[0], dir[2]); pose = { ...walkPose(k, 1.7), ...(a === 'carry' ? { lSh: pose.lSh, rSh: pose.rSh, lEl: pose.lEl, rEl: pose.rEl } : {}) }; }
    s.setPose(pose); s.setBlink(blinkAt(t, 2.8, i));
    if (e.face) s.setFace(e.face);
  }));
  return P.map(p => p.s);
}

// ---------------- air ----------------
function points(n, size, color, opacity, additive = true) {
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  return new THREE.Points(geo, new THREE.PointsMaterial({ color, size, transparent: true, opacity, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, sizeAttenuation: true }));
}
// dust motes floating in the air of a room (most visible in light beams): box [x0, y0, z0, x1, y1, z1]
export function dust(scene, { box: b = [-3, 0.3, -3, 3, 2.6, 3], n = 220, seed = 11, color = 0xfff0d0, size = 0.012 } = {}) {
  const p = points(n, size, color, 0.55), r = R(seed), base = Array.from({ length: n }, () => [b[0] + r() * (b[3] - b[0]), b[1] + r() * (b[4] - b[1]), b[2] + r() * (b[5] - b[2]), r() * 6]);
  scene.add(p); const a = p.geometry.attributes.position;
  tick(scene, t => { base.forEach(([x, y, z, ph], i) => a.setXYZ(i, x + Math.sin(t * 0.3 + ph) * 0.15, y + Math.sin(t * 0.2 + ph * 2) * 0.1 + ((t * 0.03 + ph) % 1) * 0.05, z + Math.cos(t * 0.25 + ph) * 0.15)); a.needsUpdate = true; });
  return p;
}
// embers rising from a fire at `at`
export function embers(scene, { at = [0, 0, 0], n = 70, spread = 1.5, height = 5, seed = 12 } = {}) {
  const p = points(n, 0.05, 0xff8a30, 0.95), r = R(seed), E = Array.from({ length: n }, () => [(r() - 0.5) * spread, (r() - 0.5) * spread, 0.6 + r() * 1.2, r() * 10, r() * 6]);
  scene.add(p); const a = p.geometry.attributes.position;
  tick(scene, t => { E.forEach(([x, z, sp, ph, w], i) => { const u = ((t * sp * 0.4 + ph) % 1); a.setXYZ(i, at[0] + x * (1 + u) + Math.sin(t * 2 + w) * 0.2 * u, at[1] + u * height, at[2] + z * (1 + u) + Math.cos(t * 1.7 + w) * 0.2 * u); }); a.needsUpdate = true; });
  return p;
}
// a soft column of smoke rising from `at`
// soft round smoke puff texture (blurred edges), shared
let _puff = null;
function puffTex() {
  if (_puff) return _puff;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  for (let i = 0; i < 6; i++) { const cx = 64 + Math.sin(i * 2.1) * 14, cy = 64 + Math.cos(i * 1.7) * 12, g = x.createRadialGradient(cx, cy, 2, cx, cy, 50);
    g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(0.6, 'rgba(255,255,255,0.2)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }
  _puff = new THREE.CanvasTexture(c); return _puff;
}
export function smoke(scene, { at = [0, 0, 0], n = 24, size = 1.0, height = 9, color = 0x47413c, seed = 13, drift = [0.6, 0, 0.2], opacity = 0.75 } = {}) {
  const g = new THREE.Group(), r = R(seed), S = [];
  for (let i = 0; i < n; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex(), color, transparent: true, opacity, depthWrite: false, rotation: r() * 6 })); g.add(m); S.push({ m, ph: i / n, w: r() * 6, k: size * (1.4 + r() * 1.2) }); }
  scene.add(g);
  tick(scene, t => S.forEach(({ m, ph, w, k }) => { const u = (t * 0.12 + ph) % 1; m.position.set(at[0] + drift[0] * u * height * 0.3 + Math.sin(w + t) * 0.3 * u, at[1] + u * height, at[2] + drift[2] * u * height * 0.3);
    m.scale.setScalar(k * (0.6 + u * 2.6)); m.material.opacity = opacity * (1 - u) * Math.min(1, u * 5); m.material.rotation = w + t * 0.15; }));
  return g;
}
// birds crossing the sky: area [x0, y, z0, x1, z1]
export function birds(scene, { n = 7, area = [-40, 26, -60, 40, -20], seed = 14, color = 0x2a2a30 } = {}) {
  const r = R(seed), m = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }), B = [];
  const wingShape = new THREE.Shape(); wingShape.moveTo(0, 0); wingShape.lineTo(0.6, 0.1); wingShape.lineTo(0.5, -0.12); wingShape.closePath();
  for (let i = 0; i < n; i++) { const b = new THREE.Group(); const w = [-1, 1].map(s => { const p = new THREE.Group(); const x = new THREE.Mesh(new THREE.ShapeGeometry(wingShape), m); x.rotation.x = -Math.PI / 2; if (s < 0) x.scale.x = -1; p.add(x); b.add(p); return p; });
    b.add(new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), m)); b.scale.setScalar(0.8 + r() * 0.6); scene.add(b); B.push({ b, w, o: [r() * 30, r() * 4, r() * 20], sp: 3 + r() * 2, ph: r() * 6 }); }
  tick(scene, t => B.forEach(({ b, w, o, sp, ph }) => { const L = area[3] - area[0], x = area[0] + ((t * sp + o[0]) % L); b.position.set(x, area[1] + o[1] + Math.sin(t + ph) * 0.4, area[2] + o[2] * ((area[4] - area[2]) / 20));
    b.rotation.y = Math.PI / 2; const f = Math.sin(t * 9 + ph) * 0.7; w[0].rotation.z = -f; w[1].rotation.z = f; }));
}
// leaves (or paper scraps: color) drifting down through a box
export function leaves(scene, { box: b = [-4, 0, -4, 4, 5, 4], n = 30, seed = 15, colors = [0xc8782a, 0xa84a2a, 0xd8a83a] } = {}) {
  const r = R(seed), L = [];
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.CircleGeometry(0.06, 5), new THREE.MeshStandardMaterial({ color: colors[i % colors.length], side: THREE.DoubleSide })); m.scale.y = 0.6; scene.add(m);
    L.push({ m, x: b[0] + r() * (b[3] - b[0]), z: b[2] + r() * (b[5] - b[2]), ph: r(), w: r() * 6 }); }
  tick(scene, t => L.forEach(({ m, x, z, ph, w }) => { const u = (t * 0.12 + ph) % 1; m.position.set(x + Math.sin(t * 1.3 + w) * 0.5, b[4] - u * (b[4] - b[1]), z + Math.cos(t + w) * 0.3); m.rotation.set(t * 2 + w, t * 1.5, w); }));
}
