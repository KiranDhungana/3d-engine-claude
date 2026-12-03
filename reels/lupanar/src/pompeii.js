// A Roman Pompeii kit (adapted from dancing-plague's medieval.js): stucco houses with low tile roofs on a basalt street
// with raised kerbs and stepping stones, the Lupanar (two storeys at a fork), a tiny cell with an empty stone bed,
// faded fresco panels (blurred, nothing explicit), scratched graffiti on plaster, Vesuvius, an ash column, ash fall,
// Romans in tunics, archaeologists and modern tourists. YouTube-safe: no nudity anywhere.
//   const P = pompeii(scene, { seed }); P.lupanar is at (0, 0, -16) facing +z; the street runs along z, x -2.6..2.6.
import * as THREE from 'three';
import { makeStick } from './stick.js';
import { hat } from './city.js';
import { accessorize } from './accessories.js';

const std = (c, r = 0.9, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...o });
const box = (w, h, d, m, p = [0, 0, 0], r = [0, 0, 0]) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(...p); b.rotation.set(...r); return b; };
const cyl = (r0, r1, h, m, p = [0, 0, 0], seg = 14) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); c.position.set(...p); return c; };
export const shadowAll = o => { o.traverse(c => { if (c.isMesh && !c.userData.noShadow) { c.castShadow = true; c.receiveShadow = true; } }); return o; };
const R = seed => { let a = seed * 9301 + 49297; return () => ((a = (a * 16807) % 2147483647) - 1) / 2147483646; };
const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

const WALLS = [0xf0e2c4, 0xe8c99a, 0xd9a07a, 0xf4ead6, 0xe0b88a, 0xc98a6a];
const RED = std(0x9a2e22), TILE = std(0xb4573a, 0.8), DARK = std(0x2a1e18), WOOD = std(0x6a4a2e);
const BASALT = std(0x4a4a4e, 0.95), KERB = std(0x8a8478, 0.95), STONE = std(0x9c9282, 0.95), MORTAR = std(0xc8bea8, 1);

// basalt paving texture
let _pave = null;
function paveTex() {
  if (_pave) return _pave;
  _pave = canvasTex(512, 512, (x, w, h) => { const r = R(4); x.fillStyle = '#3a3a3e'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) { const cx = r() * w, cy = r() * h, s = 22 + r() * 26; x.fillStyle = `hsl(30,4%,${26 + r() * 14}%)`; x.beginPath();
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + r() * 0.4; x.lineTo(cx + Math.cos(a) * s, cy + Math.sin(a) * s); } x.closePath(); x.fill(); x.strokeStyle = '#2a2a2c'; x.lineWidth = 3; x.stroke(); } });
  _pave.wrapS = _pave.wrapT = THREE.RepeatWrapping; return _pave;
}

// a low terracotta roof (a shallow prism, ridge along x)
function roof(w, d, h = 1.2) {
  const s = new THREE.Shape(); s.moveTo(-d / 2 - 0.4, 0); s.lineTo(d / 2 + 0.4, 0); s.lineTo(0, h); s.closePath();
  const g = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: w + 0.6, bevelEnabled: false }), TILE); g.rotation.y = Math.PI / 2; g.position.set(-(w + 0.6) / 2, 0, 0); return g;
}
// a Pompeian house: stucco above a red dado, a dark doorway, small high windows, a low tile roof. Front at +z
export function romanHouse({ w = 6, h = 4.2, d = 7, seed = 1, shop = false } = {}) {
  const r = R(seed), g = new THREE.Group(), wall = std(WALLS[(r() * WALLS.length) | 0], 0.95);
  g.add(box(w, h, d, wall, [0, h / 2, 0]));
  g.add(box(w + 0.02, 1.0, d + 0.02, RED, [0, 0.5, 0]));
  const fz = d / 2 + 0.03;
  if (shop) { g.add(box(2.6, 2.4, 0.1, DARK, [-w / 2 + 1.8, 1.2, fz])); g.add(box(2.4, 0.9, 0.5, std(0xd8ccb4), [-w / 2 + 1.8, 0.45, fz + 0.25])); }
  else g.add(box(1.1, 2.3, 0.1, DARK, [-w / 2 + 1.2, 1.15, fz]));
  g.add(box(1.3, 2.5, 0.12, WOOD, [-w / 2 + 1.2 + (shop ? 0.6 : 0), 1.25, fz - 0.05]));
  for (let i = 0; i < 2; i++) g.add(box(0.55, 0.5, 0.06, DARK, [w / 2 - 1.1 - i * 1.6, h - 1.0, fz]));
  g.add(box(w + 0.3, 0.18, d + 0.3, std(0xe8dcc4), [0, h, 0]));
  const rf = roof(w, d); rf.position.y = h + 0.09; g.add(rf);
  return shadowAll(g);
}
// the Lupanar: two storeys, a corner building with two doorways, a wooden balcony and a plaque
export function lupanar({ sign = true } = {}) {
  const g = new THREE.Group(), wall = std(0xeed8b0, 0.95), W = 8, D = 9, H = 6.6;
  g.add(box(W, H, D, wall, [0, H / 2, 0])); g.add(box(W + 0.02, 1.1, D + 0.02, RED, [0, 0.55, 0]));
  for (const x of [-2, 2]) { g.add(box(1.3, 2.5, 0.12, DARK, [x, 1.25, D / 2 + 0.02])); g.add(box(1.7, 0.25, 0.3, STONE, [x, 2.6, D / 2 + 0.1])); }
  for (let i = 0; i < 4; i++) g.add(box(0.6, 0.7, 0.06, DARK, [-3 + i * 2, 4.9, D / 2 + 0.02]));
  g.add(box(W, 0.12, 1.1, WOOD, [0, 3.6, D / 2 + 0.55])); for (let i = 0; i < 9; i++) g.add(box(0.06, 0.8, 0.06, WOOD, [-3.8 + i * 0.95, 4.05, D / 2 + 1.05])); g.add(box(W, 0.08, 0.08, WOOD, [0, 4.45, D / 2 + 1.05]));
  g.add(box(0.14, 3.6, 0.14, WOOD, [-3.9, 1.8, D / 2 + 1.0])); g.add(box(0.14, 3.6, 0.14, WOOD, [3.9, 1.8, D / 2 + 1.0]));
  g.add(box(W + 0.3, 0.2, D + 0.3, std(0xe8dcc4), [0, H, 0])); const rf = roof(W, D, 1.5); rf.position.y = H + 0.1; g.add(rf);
  g.userData.doors = [[-2, 1.2, D / 2 + 0.3], [2, 1.2, D / 2 + 0.3]];
  return shadowAll(g);
}
// the street: basalt paving, raised kerbs, stepping stones, houses on both sides, the Lupanar where the road forks
export function pompeii(scene, { seed = 3, lup = true, rows = true, z0 = 26, z1 = -10, far = true } = {}) {
  const t = paveTex().clone(); t.needsUpdate = true; t.repeat.set(40, 40);
  const ground = box(300, 0.2, 300, new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, color: 0xb0aaa0 }), [0, -0.1, 0]); ground.receiveShadow = true; scene.add(ground);
  const r = R(seed), houses = [];
  if (rows) for (const side of [-1, 1]) {
    scene.add(shadowAll(box(1.4, 0.35, z0 - z1 + 8, KERB, [side * 3.3, 0.175, (z0 + z1) / 2 - 4])));
    let z = z0; while (z > z1 - 4) { const w = 5 + r() * 3, h = 3.8 + r() * 1.8; const hs = romanHouse({ w, h, d: 7, seed: seed * 17 + houses.length, shop: r() > 0.55 });
      hs.rotation.y = -side * Math.PI / 2; hs.position.set(side * (4.0 + 3.5), 0.35, z - w / 2); scene.add(hs); houses.push(hs); z -= w + 0.15; }
  }
  for (const x of [-1.1, 0, 1.1]) scene.add(shadowAll(cyl(0.38, 0.42, 0.32, KERB, [x, 0.16, 6], 10)));
  let L = null; if (lup) { L = lupanar(); L.position.set(0, 0, -16); scene.add(L); }
  if (far) for (let i = 0; i < 14; i++) { const hs = romanHouse({ w: 6 + r() * 3, h: 3.6 + r() * 2.5, d: 8, seed: 200 + i }); hs.position.set(-40 + i * 6.5 + r() * 2, 0, -30 - r() * 8); hs.rotation.y = (r() - 0.5) * 0.3; scene.add(hs); }
  return { houses, lupanar: L };
}
// a whole-town view for aerials: a grid of roofs, a forum with columns, the city wall
export function town(scene, { seed = 9, n = 9 } = {}) {
  const r = R(seed); const gr = box(500, 0.2, 500, std(0x8a9a5a, 1), [0, -0.1, 0]); gr.receiveShadow = true; scene.add(gr);
  const st = box(2 * n * 9 + 10, 0.05, 2 * n * 9 + 10, std(0x6a6660, 1), [0, 0.02, 0]); st.receiveShadow = true; scene.add(st);
  for (let i = -n; i <= n; i++) for (let k = -n; k <= n; k++) {
    if (Math.abs(i) <= 1 && Math.abs(k) <= 1) continue; if (Math.hypot(i, k) > n + 0.5) continue;
    const hs = romanHouse({ w: 6 + r() * 1.6, h: 3.4 + r() * 2.4, d: 6.5 + r(), seed: i * 31 + k * 7 + 500 }); hs.position.set(i * 9 + (r() - 0.5), 0, k * 9 + (r() - 0.5)); hs.rotation.y = r() > 0.5 ? 0 : Math.PI; scene.add(hs);
  }
  const col = std(0xf2ead8); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; scene.add(shadowAll(cyl(0.4, 0.45, 6, col, [Math.cos(a) * 8, 3, Math.sin(a) * 8]))); }
  const tm = new THREE.Group(); tm.add(box(8, 1, 12, col, [0, 0.5, 0])); tm.add(box(7, 7, 10, std(0xf6eedc), [0, 4.5, 0])); const rf = roof(7, 10, 2); rf.rotation.y = 0; rf.position.set(0, 8, -5.3); tm.add(rf); tm.position.set(0, 0, 0); scene.add(shadowAll(tm));
  const wall = std(0xa89a80); for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2, R0 = (n + 1.3) * 9; const s = box(15, 3.5, 1.5, wall, [Math.cos(a) * R0, 1.75, Math.sin(a) * R0]); s.rotation.y = -a + Math.PI / 2; scene.add(shadowAll(s)); }
}

// ---- inside: the cell, the bed, the blanket, the frescoes, the graffiti ----
// a raised stone bed with a stone pillow at the head; blocks: the separate stones (for building it up), along x
export function stoneBed({ L = 1.9, W = 0.85, H = 0.6, plaster = true } = {}) {
  const g = new THREE.Group(), blocks = []; const m = plaster ? std(0xd8ccb2, 1) : STONE;
  for (let row = 0; row < 3; row++) for (let i = 0; i < 4; i++) { const b = box(L / 4 - 0.02, H / 3 - 0.02, W, i % 2 ? m : std(0xcfc2a6, 1), [-L / 2 + (i + 0.5) * L / 4, (row + 0.5) * H / 3, 0]); g.add(b); blocks.push(b); }
  const top = box(L + 0.04, 0.06, W + 0.04, MORTAR, [0, H + 0.03, 0]); g.add(top); blocks.push(top);
  const pil = box(0.3, 0.16, W, m, [-L / 2 + 0.17, H + 0.13, 0]); g.add(pil); blocks.push(pil);
  g.userData.blocks = blocks; g.userData.top = H + 0.06; return shadowAll(g);
}
// a thin mattress, and a folded woollen blanket
export function mattress({ L = 1.6, W = 0.8 } = {}) { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(L, 0.12, W, 6, 1, 4), std(0xd9c48a, 1)); m.position.y = 0.06; g.add(m); for (let i = 0; i < 5; i++) g.add(box(0.015, 0.125, W + 0.01, std(0xb09a60), [-L / 2 + (i + 0.5) * L / 5, 0.06, 0])); return shadowAll(g); }
export function blanket({ color = 0x9a3a2a } = {}) { const g = new THREE.Group(); for (let i = 0; i < 3; i++) g.add(box(0.5, 0.05, 0.7, std(i % 2 ? color : new THREE.Color(color).multiplyScalar(0.85).getHex(), 1), [0, 0.025 + i * 0.05, 0])); g.add(box(0.5, 0.02, 0.06, std(0xe8d090), [0, 0.16, 0.25])); return shadowAll(g); }

// a faded, cropped fresco panel: an ochre frame, a cream wall, two soft blurred silhouettes reclining (nothing shown)
export function fresco({ w = 0.9, h = 0.6, seed = 1 } = {}) {
  const tex = canvasTex(512, 340, (x, W, H) => { const r = R(seed);
    x.fillStyle = '#b8794a'; x.fillRect(0, 0, W, H); x.fillStyle = '#e8d2a8'; x.fillRect(26, 26, W - 52, H - 52);
    x.filter = 'blur(14px)';
    x.fillStyle = 'rgba(150,70,40,0.55)'; x.fillRect(40, H * 0.62, W - 80, 40);   // a couch
    x.fillStyle = 'rgba(120,60,40,0.5)'; x.beginPath(); x.ellipse(W * 0.38, H * 0.52, 70, 26, -0.2, 0, Math.PI * 2); x.fill(); x.beginPath(); x.arc(W * 0.26, H * 0.4, 22, 0, 7); x.fill();
    x.fillStyle = 'rgba(160,90,60,0.45)'; x.beginPath(); x.ellipse(W * 0.6, H * 0.47, 32, 62, 0.15, 0, Math.PI * 2); x.fill(); x.beginPath(); x.arc(W * 0.62, H * 0.24, 20, 0, 7); x.fill();
    x.fillStyle = 'rgba(80,120,90,0.35)'; x.fillRect(W * 0.78, H * 0.2, 40, H * 0.5);
    x.filter = 'none';
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${200 + r() * 40},${180 + r() * 40},${140 + r() * 40},${r() * 0.5})`; x.fillRect(r() * W, r() * H, 2 + r() * 6, 2 + r() * 6); }
    x.fillStyle = 'rgba(230,215,185,0.75)'; for (let i = 0; i < 6; i++) { x.beginPath(); x.ellipse(r() * W, r() * H, 20 + r() * 50, 10 + r() * 30, r() * 3, 0, 7); x.fill(); }   // flaked-off plaster
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 1 })); m.userData.noShadow = true; return m;
}
// scratched Latin-style graffiti on plaster; reveal(k) 0..1 scratches the letters in one by one
export const GRAFFITI = ['HIC FVI', 'FELIX', 'VALE', 'ROMA', 'SALVE', 'MARCVS', 'IIII', 'ATTICVS'];
export function graffiti({ w = 1.2, h = 0.9, lines = GRAFFITI } = {}) {
  const c = document.createElement('canvas'); c.width = 600; c.height = 450; const x = c.getContext('2d'); const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const r = R(7), spots = lines.map((s, i) => ({ s, x: 30 + (i % 2) * 280 + r() * 40, y: 70 + Math.floor(i / 2) * 100 + r() * 20, a: (r() - 0.5) * 0.25, sz: 40 + r() * 22 }));
  const total = lines.join('').length; let last = -1;
  const draw = k => { const n = Math.floor(k * total); if (n === last) return; last = n;
    x.fillStyle = '#ece2cc'; x.fillRect(0, 0, 600, 450); const rr = R(3); for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(150,130,100,${rr() * 0.12})`; x.fillRect(rr() * 600, rr() * 450, 3 + rr() * 9, 2 + rr() * 5); }
    let left = n; for (const p of spots) { if (left <= 0) break; const str = p.s.slice(0, left); left -= p.s.length;
      x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.font = `${p.sz}px 'Times New Roman', serif`; x.lineWidth = 2.2; x.strokeStyle = 'rgba(70,55,40,0.85)'; x.strokeText(str, 0, 0); x.strokeStyle = 'rgba(255,255,255,0.5)'; x.lineWidth = 1; x.strokeText(str, 1.5, 1.5); x.restore(); }
    tex.needsUpdate = true; };
  draw(1);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 1 })); m.userData.noShadow = true;
  m.userData.reveal = draw; m.userData.spots = spots; return m;
}
// old plaster: a base colour with mottling, stains, flaked patches and hairline cracks (cached per colour)
const _pl = {};
export function plasterTex(base = '#f2e8d4', seed = 2) {
  if (_pl[base + seed]) return _pl[base + seed];
  const t = canvasTex(512, 512, (x, w, h) => { const r = R(seed); x.fillStyle = base; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${r() > 0.5 ? '120,95,70' : '255,250,235'},${0.03 + r() * 0.06})`; x.beginPath(); x.ellipse(r() * w, r() * h, 8 + r() * 50, 6 + r() * 30, r() * 3, 0, 7); x.fill(); }
    for (let i = 0; i < 18; i++) { x.fillStyle = `rgba(90,70,50,${0.05 + r() * 0.08})`; const sx = r() * w; x.fillRect(sx, r() * h * 0.3, 3 + r() * 10, 40 + r() * 160); }   // drip stains
    x.strokeStyle = 'rgba(70,55,40,0.35)'; x.lineWidth = 1.2; for (let i = 0; i < 7; i++) { let px = r() * w, py = r() * h; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 8; k++) { px += (r() - 0.5) * 40; py += r() * 30; x.lineTo(px, py); } x.stroke(); }
    for (let i = 0; i < 2500; i++) { x.fillStyle = `rgba(0,0,0,${r() * 0.06})`; x.fillRect(r() * w, r() * h, 2, 2); } });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return (_pl[base + seed] = t);
}
// a big 3D sign for numbers in the scene ("79 AD", a year counter): white bold text with a dark outline on a clear plane.
// set(text) redraws it (cheap); the mesh faces +z, h is its height in metres
export function bigText(text = '79 AD', { h = 1, w = null, color = '#ffffff', stroke = '#1a1410', font = '900 150px Arial Black, Arial' } = {}) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d'); const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w || h * 4, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  m.userData.noShadow = true; let last = null;
  m.userData.set = s => { if (s === last) return; last = s; x.clearRect(0, 0, 1024, 256); x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    x.lineWidth = 26; x.strokeStyle = stroke; x.strokeText(s, 512, 136); x.fillStyle = color; x.fillText(s, 512, 136); tex.needsUpdate = true; };
  m.userData.set(text); return m;
}
// one tiny cell: 2.4 wide (x), 2.6 deep (z), 2.7 high, open to +z (the corridor); bed along the left wall, a fresco
// above the bed, graffiti on the right wall. { bed, blanket, frescoes, graf }
export function cella(scene, { at = [0, 0, 0], blank = true, frescoes = true, graf = true, ceiling = true } = {}) {
  const g = new THREE.Group(); g.position.set(...at); const W = 2.4, D = 2.6, H = 2.7, pl = new THREE.MeshStandardMaterial({ map: plasterTex(), roughness: 1 }), dado = new THREE.MeshStandardMaterial({ map: plasterTex('#8e3022'), roughness: 1 });
  g.add(box(W, 0.1, D, new THREE.MeshStandardMaterial({ map: plasterTex('#8a7a66', 3), roughness: 1 }), [0, -0.05, 0]));
  g.add(box(W, H, 0.12, pl, [0, H / 2, -D / 2])); g.add(box(0.12, H, D, pl, [-W / 2, H / 2, 0])); g.add(box(0.12, H, D, pl, [W / 2, H / 2, 0]));
  g.add(box(W - 0.1, 0.9, 0.02, dado, [0, 0.45, -D / 2 + 0.07])); g.add(box(0.02, 0.9, D, dado, [-W / 2 + 0.07, 0.45, 0])); g.add(box(0.02, 0.9, D, dado, [W / 2 - 0.07, 0.45, 0]));
  if (ceiling) g.add(box(W + 0.2, 0.12, D, std(0xd8ccb4, 1), [0, H + 0.06, 0]));
  const bed = stoneBed({ L: 1.85, W: 0.85, H: 0.6 }); bed.rotation.y = Math.PI / 2; bed.position.set(-W / 2 + 0.49, 0, -0.1); g.add(bed);
  let bl = null; if (blank) { bl = blanket(); bl.position.set(-W / 2 + 0.49, bed.userData.top, 0.35); g.add(bl); }
  const F = []; if (frescoes) { const f = fresco({ w: 0.8, h: 0.55, seed: at[0] * 3 + 1 }); f.position.set(-0.15, 1.95, -D / 2 + 0.07); g.add(f); F.push(f); }
  let gr = null; if (graf) { gr = graffiti({ w: 1.3, h: 0.95 }); gr.rotation.y = -Math.PI / 2; gr.position.set(W / 2 - 0.065, 1.45, -0.2); g.add(gr); }
  shadowAll(g); scene.add(g); return { group: g, bed, blanket: bl, frescoes: F, graf: gr };
}
// the ground-floor plan: a corridor running along x with cells either side (open roofs, for a top-down view)
export function plan(scene, { n = 10 } = {}) {
  const pl = std(0xf2e8d4, 1), g = new THREE.Group(); g.add(box(14.4, 0.1, 9, std(0x8a7a66, 1), [0, -0.05, 0]));
  const wall = (w, d, x, z) => g.add(box(w, 2.4, d, pl, [x, 1.2, z]));
  wall(14.4, 0.2, 0, -4.4); wall(14.4, 0.2, 0, 4.4); wall(0.2, 9, -7.1, 0); wall(0.2, 9, 7.1, 0);
  const beds = []; const cells = [-5.6, -2.8, 0, 2.8, 5.6].flatMap(x => [[x, -2.6], [x, 2.6]]).slice(0, n);
  for (const [x, z] of cells) { wall(0.15, 3.6, x - 1.4, z); wall(0.15, 3.6, x + 1.4, z); wall(0.9, 0.15, x - 0.95, z - Math.sign(z) * 1.8); wall(0.9, 0.15, x + 0.95, z - Math.sign(z) * 1.8);
    const b = stoneBed({ L: 1.7, W: 0.75 }); b.position.set(x - 0.95 + 0.38, 0, z + Math.sign(z) * 0.1); b.rotation.y = Math.PI / 2; g.add(b); beds.push(b);
    const bl = blanket(); bl.scale.setScalar(0.8); bl.position.set(x - 0.95 + 0.38, b.userData.top, z + Math.sign(z) * 0.8); g.add(bl); }
  shadowAll(g); scene.add(g); return { group: g, beds, cells };
}

// ---- Vesuvius, the eruption, the ash ----
export function vesuvius({ r = 70, h = 42 } = {}) {
  // a smooth lathe profile: a concave cone with a crater lip
  const pts = []; for (let i = 0; i <= 40; i++) { const u = i / 40, rad = 11 + (r - 11) * Math.pow(u, 1.6); pts.push(new THREE.Vector2(rad, (h - 6) * (1 - Math.pow(u, 0.75)))); }
  pts.unshift(new THREE.Vector2(8, h - 9)); pts.reverse();
  const g = new THREE.Group(), geo = new THREE.LatheGeometry(pts.reverse(), 64);
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0x6e7452, side: THREE.DoubleSide })); g.add(m);
  const som = new THREE.Mesh(new THREE.LatheGeometry(pts.map(v => new THREE.Vector2(v.x * 0.6, v.y * 0.7)), 48), new THREE.MeshLambertMaterial({ color: 0x627048, side: THREE.DoubleSide })); som.position.set(-r * 0.45, 0, -r * 0.3); g.add(som);
  m.renderOrder = -1; som.renderOrder = -2;
  g.userData.crater = [0, h - 6, 0]; return g;
}
let _puff = null;
function puff() { if (_puff) return _puff; _puff = canvasTex(128, 128, (x) => { for (let i = 0; i < 6; i++) { const cx = 64 + Math.sin(i * 2.1) * 14, cy = 64 + Math.cos(i * 1.7) * 12, gr = x.createRadialGradient(cx, cy, 2, cx, cy, 50); gr.addColorStop(0, 'rgba(255,255,255,0.6)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); } }); return _puff; }
// the eruption column: set(t, k) with k 0..1 the growth (a column rising, then spreading into an umbrella)
export function ashColumn({ n = 70, height = 90, spread = 55, size = 9, seed = 21 } = {}) {
  const g = new THREE.Group(), r = R(seed), S = [];
  for (let i = 0; i < n; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff(), color: new THREE.Color().setHSL(0.07, 0.08, 0.18 + r() * 0.2), transparent: true, depthWrite: false, rotation: r() * 6, fog: false })); g.add(m); S.push({ m, u: i / n, a: r() * 6.28, w: r(), k: 0.7 + r() * 0.8 }); }
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff(), color: 0xff6a20, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); g.add(glow);
  g.userData.set = (t, k) => { S.forEach(({ m, u, a, w, k: s }) => { const top = height * k, y = Math.min(u * height, top), umb = clamp01((u - 0.7) / 0.3) * k;
      const rad = (3 + u * 8) + umb * spread * w; m.position.set(Math.cos(a + t * 0.1) * rad, y + Math.sin(t * 0.6 + a) * 1.5, Math.sin(a + t * 0.1) * rad * 0.7);
      m.scale.setScalar(size * s * (0.6 + u * 1.4 + umb)); m.material.opacity = u * height <= top + 1 ? 0.92 : 0; m.material.rotation = a + t * 0.2; });
    glow.position.set(0, 2, 0); glow.scale.setScalar(26 * k); glow.material.opacity = 0.9 * k; };
  g.userData.set(0, 0); return g;
}
const clamp01 = v => Math.max(0, Math.min(1, v));
// falling ash: points in a box that drift down; call fall(t)
export function ashFall({ box: b = [-8, 0, -20, 8, 9, 8], n = 900, seed = 31, color = 0x8a8278, size = 0.06 } = {}) {
  const geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), r = R(seed), base = Array.from({ length: n }, () => [b[0] + r() * (b[3] - b[0]), r(), b[2] + r() * (b[5] - b[2]), r() * 6]);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const p = new THREE.Points(geo, new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0.85, depthWrite: false }));
  p.userData.fall = t => { base.forEach(([x, y0, z, ph], i) => { const y = b[1] + (((y0 - t * 0.12) % 1) + 1) % 1 * (b[4] - b[1]); pos[i * 3] = x + Math.sin(t + ph) * 0.3; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z + Math.cos(t * 0.8 + ph) * 0.3; }); geo.attributes.position.needsUpdate = true; };
  p.userData.fall(0); return p;
}
// a grey ash layer that rises to `level` (set .position.y / scale); a big box with a lumpy top
export function ashLayer({ w = 40, d = 60 } = {}) { const geo = new THREE.PlaneGeometry(w, d, 40, 60); geo.rotateX(-Math.PI / 2); const p = geo.attributes.position, r = R(8); for (let i = 0; i < p.count; i++) p.setY(i, Math.sin(p.getX(i) * 0.7) * 0.15 + Math.cos(p.getZ(i) * 0.5) * 0.15 + r() * 0.08); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, std(0x8c8880, 1)); m.receiveShadow = true; return m; }

// ---- people ----
const TUNIC = [0xe8dcc0, 0xb0452e, 0xc8a050, 0x5a6a9a, 0xf2eee4, 0x7a5a3a, 0x9a6a8a, 0x6a8a5a];
// a Roman in a tunic (men) or a long dress with a shawl (women); a belt, sometimes a laurel or a necklace
export function roman(i = 0, face = 'neutral', { scale = 1 } = {}) {
  const woman = i % 3 === 1, c = TUNIC[i % TUNIC.length];
  const s = makeStick({ outfit: 'dress', outfitColor: c, outfit2: 0xefe6d2, hair: woman ? (i % 2 ? 'bun' : 'long') : (i % 4 === 2 ? 'curly' : 'short'), hairColor: [0x2a1e16, 0x4a3020, 0x1a1612, 0x6a4a2a][i % 4], face, scale });
  accessorize(s, woman ? ['necklace', 'bracelet'] : (i % 4 === 0 ? ['belt', 'beard'] : ['belt']));
  if (!woman && i % 5 === 3) { const l = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.025, 6, 20), std(0x4a7a3a)); l.rotation.x = Math.PI / 2 - 0.15; l.position.set(0, 0.2, 0); s.j.head.add(l); }
  return s;
}
// an archaeologist (khaki shirt, wide hat, satchel) and a modern tourist (cap, backpack, camera)
export function wideHat(color = 0xc8a870) { const g = new THREE.Group(), m = std(color); g.add(cyl(0.17, 0.2, 0.15, m, [0, 0.08, 0], 18)); g.add(cyl(0.36, 0.36, 0.02, m, [0, 0, 0], 24)); g.add(cyl(0.205, 0.205, 0.04, std(0x5a3a22), [0, 0.03, 0], 18)); g.position.y = 0.33; g.rotation.x = -0.1; return shadowAll(g); }
export function archaeologist(i = 0, face = 'neutral') {
  const s = makeStick({ outfit: 'shirt', outfitColor: [0xb8a070, 0xa89060, 0x8a8a6a][i % 3], hair: i % 2 ? 'bob' : 'short', hairColor: [0x4a3020, 0x2a1e16, 0x8a6a3a][i % 3], face });
  s.j.head.add(wideHat([0xc8a870, 0xb89a68, 0xd0b888][i % 3])); accessorize(s, ['satchel', 'watch']); return s;
}
export function camera() { const g = new THREE.Group(); g.add(box(0.16, 0.1, 0.06, std(0x1e1e22, 0.4))); g.add(cyl(0.035, 0.035, 0.06, std(0x2a2a30, 0.3), [0.02, 0, 0.05])); g.children[1].rotation.x = Math.PI / 2; return shadowAll(g); }
export function tourist(i = 0, face = 'happy') {
  const s = makeStick({ outfit: ['stripes', 'shirt', 'jacket', 'shirt'][i % 4], outfitColor: [0x3a7ad8, 0xe8604a, 0x4ab08a, 0xf2c040, 0x9a5ad8][i % 5], hair: ['short', 'long', 'curly', 'bob', 'spiky'][i % 5], hairColor: [0x3a2618, 0xd8b060, 0x1e1a16, 0x8a4a2a][i % 4], face });
  if (i % 2 === 0) s.j.head.add(hat('cap', [0xe84a3a, 0x2a5ad8, 0x2a2a2a][i % 3])); accessorize(s, i % 3 === 0 ? ['backpack', 'watch'] : ['backpack']); return s;
}
// a small brush (for the archaeologist's hand) and a spade
export function brush() { const g = new THREE.Group(); g.add(cyl(0.012, 0.012, 0.22, WOOD, [0, 0.11, 0], 8)); g.add(box(0.06, 0.06, 0.02, std(0xd8c088), [0, 0.25, 0])); return shadowAll(g); }
export function spade() { const g = new THREE.Group(); g.add(cyl(0.02, 0.02, 1.0, WOOD, [0, 0.5, 0], 8)); g.add(box(0.2, 0.26, 0.02, std(0x8a8a90, 0.4, { metalness: 0.6 }), [0, -0.1, 0])); return shadowAll(g); }
