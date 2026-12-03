// A 1500s Rhine-town kit: half-timbered gable houses round a cobbled square, a red-sandstone cathedral spire,
// villagers in plain clothes, market stalls, a wooden dance stage, a drum and a pipe, and a dance pose.
//   const T = oldTown(scene, { seed }); const v = villager(i, face); v.setPose(dancePose(t, seed, k, wild));
// The square spans x -11..11, z -15..7; houses face into it; the spire stands behind at z about -48.
import * as THREE from 'three';
import { makeStick } from './stick.js';
import { cobbleTex, barrel, wagon } from './city.js';
import { accessorize } from './accessories.js';

const std = (c, r = 0.85, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...o });
const box = (w, h, d, m, p = [0, 0, 0], r = [0, 0, 0]) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(...p); b.rotation.set(...r); return b; };
const cyl = (r0, r1, h, m, p = [0, 0, 0], seg = 12) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); c.position.set(...p); return c; };
export const shadowAll = o => { o.traverse(c => { if (c.isMesh && !c.userData.noShadow) { c.castShadow = true; c.receiveShadow = true; } }); return o; };
const R = seed => { let a = seed * 9301 + 49297; return () => ((a = (a * 16807) % 2147483647) - 1) / 2147483646; };

const WALLS = [0xefe3c8, 0xe9cf9e, 0xd9a88a, 0xf2e8d8, 0xc9b48e, 0xe8c2a0, 0xdcd6c0];
const ROOFS = [0x8a3a26, 0x7a3020, 0x9a4a2e, 0x6a2e22];
const TIMBER = std(0x3a2418, 0.9), GLASS = std(0x24303a, 0.2, { metalness: 0.3 }), STONE = std(0xa8604a, 0.9);
const SHUT = [std(0x2f5a3a), std(0x6a2a22), std(0x2a4060)];

// a half-timbered house, gable to the front (+z)
export function timberHouse({ w = 6, h = 8, d = 8, seed = 1 } = {}) {
  const r = R(seed), g = new THREE.Group(), wall = std(WALLS[(r() * WALLS.length) | 0], 0.95), sh = SHUT[(r() * 3) | 0];
  g.add(box(w, 3.0, d, STONE, [0, 1.5, 0]));                       // a stone ground floor
  g.add(box(w + 0.3, h - 3.0, d + 0.3, wall, [0, 3.0 + (h - 3) / 2, 0]));   // the jettied upper floors
  const fz = d / 2 + 0.17;
  for (let i = 0; i <= 4; i++) g.add(box(0.18, h - 3.0, 0.08, TIMBER, [-w / 2 + i * w / 4, 3 + (h - 3) / 2, fz]));
  for (let y = 3; y <= h + 0.01; y += (h - 3) / 2) g.add(box(w + 0.3, 0.2, 0.09, TIMBER, [0, y, fz]));
  const fl = (h - 3) / 2;
  for (let f = 0; f < 2; f++) for (let c = 0; c < 4; c++) {
    const x = -w / 2 + (c + 0.5) * w / 4, y = 3 + f * fl + fl / 2;
    if ((c + f + seed) % 2) { const dg = box(0.14, Math.hypot(w / 4, fl) * 0.95, 0.07, TIMBER, [x, y, fz], [0, 0, (c % 2 ? 1 : -1) * Math.atan2(w / 4, fl)]); g.add(dg); }
    else { g.add(box(0.75, 0.95, 0.06, GLASS, [x, y, fz + 0.02])); g.add(box(0.32, 0.95, 0.05, sh, [x - 0.56, y, fz + 0.03])); g.add(box(0.32, 0.95, 0.05, sh, [x + 0.56, y, fz + 0.03])); }
  }
  // the steep gable roof (a triangular prism, ridge front to back)
  const rh = w * 0.95, roof = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, d + 0.9, 3), std(ROOFS[(r() * ROOFS.length) | 0], 0.8));
  roof.rotation.x = -Math.PI / 2;
  roof.scale.set((w + 0.8) / Math.sqrt(3), 1, rh / 1.5); roof.position.set(0, h + rh / 3, 0); g.add(roof);
  const gh = rh * (w + 0.1) / (w + 0.8), gz = d / 2 + 0.47, gable = new THREE.Shape(); gable.moveTo(-(w + 0.1) / 2, 0); gable.lineTo((w + 0.1) / 2, 0); gable.lineTo(0, gh); gable.closePath();
  const gm = new THREE.Mesh(new THREE.ShapeGeometry(gable), wall); gm.position.set(0, h + 0.05, gz); g.add(gm);
  g.add(box(0.16, gh * 0.85, 0.08, TIMBER, [0, h + gh * 0.43, gz + 0.03]));
  g.add(box(w + 0.1, 0.18, 0.08, TIMBER, [0, h + 0.1, gz + 0.03]));
  g.add(box(0.55, 0.65, 0.06, GLASS, [-w * 0.16, h + rh * 0.22, gz + 0.03]));
  g.add(box(0.55, 0.65, 0.06, GLASS, [w * 0.16, h + rh * 0.22, gz + 0.03]));
  // a door and a shop window on the ground floor
  g.add(box(1.2, 2.2, 0.1, std(0x4a2e1c), [-w / 2 + 1.2, 1.1, d / 2 + 0.03]));
  g.add(box(1.8, 1.1, 0.06, GLASS, [w / 2 - 1.6, 1.6, d / 2 + 0.03]));
  if (r() > 0.4) g.add(box(2.4, 0.05, 1.2, std([0x7a2a24, 0x2b5a3a, 0xc8a050][(r() * 3) | 0], 0.9, { side: THREE.DoubleSide }), [w / 2 - 1.6, 2.5, d / 2 + 0.6], [0.4, 0, 0]));
  return shadowAll(g);
}

// the cathedral: a tall west front with one octagonal spire (Strasbourg's has one tower)
export function cathedral() {
  const g = new THREE.Group(), m = std(0xb8705a, 0.9), dark = std(0x5a2e26, 0.9);
  g.add(box(22, 26, 12, m, [0, 13, 0]));
  g.add(box(8, 18, 8, m, [-7, 35, 0]));
  const oct = cyl(3.2, 3.6, 10, m, [-7, 49, 0], 8); g.add(oct);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(3.4, 22, 8), m); spire.position.set(-7, 65, 0); g.add(spire);
  g.add(cyl(0.3, 0.3, 3, dark, [-7, 77, 0], 6));
  const rose = new THREE.Mesh(new THREE.CircleGeometry(4, 32), dark); rose.position.set(0, 17, 6.05); g.add(rose);
  for (const x of [-7, 0, 7]) g.add(box(3, 8, 0.2, dark, [x, 4.5, 6.05]));
  for (const x of [-10, -3.5, 3.5, 10]) g.add(box(1, 26, 1.2, m, [x, 13, 6.3]));
  return shadowAll(g);
}

// a market stall: a table of goods under a striped cloth
export function stall(seed = 1) {
  const r = R(seed), g = new THREE.Group(), wood = std(0x7a5432);
  g.add(box(2.4, 0.1, 1.2, wood, [0, 0.9, 0]));
  for (const x of [-1.1, 1.1]) for (const z of [-0.5, 0.5]) g.add(box(0.1, z < 0 ? 2.4 : 2.1, 0.1, wood, [x, z < 0 ? 1.2 : 1.05, z]));
  g.add(box(2.7, 0.05, 1.6, std([0xb03a2e, 0x2e6a4a, 0xd8b040][(r() * 3) | 0], 0.9, { side: THREE.DoubleSide }), [0, 2.25, 0.05], [-0.18, 0, 0]));
  for (let i = 0; i < 7; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), std([0xd8402a, 0xe8a020, 0x6a9a2a][i % 3])); s.position.set(-0.9 + i * 0.3, 1.05, (r() - 0.5) * 0.5); g.add(s); }
  return shadowAll(g);
}

// the cobbled square and the houses round it; returns { houses, spire }
export function oldTown(scene, { seed = 3, spire = true, stalls = true, back = true } = {}) {
  const t = cobbleTex().clone(); t.needsUpdate = true; t.repeat.set(30, 30);
  const ground = box(160, 0.2, 160, new THREE.MeshStandardMaterial({ map: t, roughness: 0.93, color: 0xd8c8b0 }), [0, -0.1, 0]); ground.receiveShadow = true; scene.add(ground);
  const r = R(seed), houses = [];
  const row = (x0, x1, place) => { let x = x0; let i = 0; while (x < x1) { const w = 5 + r() * 2.5, h = 7 + r() * 4; const hs = timberHouse({ w, h, d: 8, seed: seed * 13 + houses.length }); place(hs, x + w / 2); scene.add(hs); houses.push(hs); x += w + 0.1; i++; } };
  if (back) row(-30, 30, (hs, x) => hs.position.set(x, 0, -20));
  row(-36, 12, (hs, z) => { hs.rotation.y = Math.PI / 2; hs.position.set(-15.5, 0, -z); });
  row(-36, 12, (hs, z) => { hs.rotation.y = -Math.PI / 2; hs.position.set(15.5, 0, -z); });
  row(-30, 30, (hs, x) => { hs.rotation.y = Math.PI; hs.position.set(x, 0, 40); });
  let S = null; if (spire) { S = cathedral(); S.position.set(6, 0, -50); scene.add(S); }
  if (stalls) { const a = stall(seed); a.position.set(-9, 0, -12); a.rotation.y = 0.3; scene.add(a); const b = stall(seed + 1); b.position.set(9.5, 0, -11); b.rotation.y = -0.4; scene.add(b);
    for (const [x, z] of [[-11.5, -6], [-11, -5.2], [11.6, -3]]) { const k = barrel(); k.position.set(x, 0, z); scene.add(k); }
    const wg = wagon(); wg.position.set(-11, 0, 3); wg.rotation.y = 1.2; scene.add(wg); }
  // a stone well in the middle of the square
  return { houses, spire: S };
}

// a white linen coif (head cover) and a felt hat
export function coif(color = 0xf4f0e6) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.235, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), std(color, 0.9)); m.position.set(0, 0.25, -0.03); m.rotation.x = -0.35; m.scale.set(1, 0.9, 1.05); return shadowAll(m); }
export function feltHat(color = 0x3a2a1e) { const g = new THREE.Group(), m = std(color, 0.9); g.add(cyl(0.17, 0.19, 0.16, m, [0, 0.08, 0], 16)); g.add(cyl(0.3, 0.3, 0.025, m, [0, 0, 0], 20)); g.position.set(0, 0.36, 0); g.rotation.x = -0.12; return shadowAll(g); }

const CLOTH = [0x7a4a2a, 0x5a6a3a, 0x8a2e2a, 0x3a4a6a, 0x9a7a4a, 0x6a3a5a, 0x4a5a5a, 0xa8603a];
// a villager: i picks the clothes; women wear a dress and a coif, men a shirt or apron and a felt hat
export function villager(i = 0, face = 'neutral', { scale = 1 } = {}) {
  const woman = i % 2 === 0, c = CLOTH[i % CLOTH.length], c2 = CLOTH[(i * 3 + 2) % CLOTH.length];
  const s = makeStick({ outfit: woman ? (i % 4 === 0 ? 'dress' : 'apron') : (i % 3 === 0 ? 'apron' : 'shirt'), outfitColor: c, outfit2: woman ? 0xefe6d2 : c2,
    hair: woman ? (i % 3 ? 'bun' : 'long') : (i % 4 === 1 ? 'curly' : 'short'), hairColor: [0x3a2618, 0x6a4020, 0x1e1a16, 0x9a6a30][i % 4], face, scale });
  if (woman) s.j.head.add(coif(i % 3 === 2 ? 0xe8dcc0 : 0xf4f0e6)); else if (i % 3 !== 1) s.j.head.add(feltHat([0x3a2a1e, 0x2a2a2a, 0x5a3a22][i % 3]));
  if (!woman && i % 5 === 1) accessorize(s, ['beard']); else if (i % 5 === 3) accessorize(s, ['belt']);
  return s;
}

// the dance: arms flung up, hips swinging, legs kicking in turn, a bounce. k 0..1 blends in from standing; wild scales it
const ST = { lSh: [0.05, 0, 0.16], rSh: [0.05, 0, -0.16], lEl: [-0.25, 0, 0], rEl: [-0.25, 0, 0] };
export function dancePose(t, seed = 0, k = 1, wild = 1, rate = 1) {
  const p = t * 5.2 * rate + seed * 1.7, a = Math.sin(p), b = Math.sin(p + Math.PI), w = wild;
  const D = {
    lSh: [Math.sin(p * 0.5) * 0.5 * w, 0, 1.3 + Math.sin(p * 0.7 + seed) * 0.9 * w], rSh: [Math.cos(p * 0.5) * 0.5 * w, 0, -(1.3 + Math.cos(p * 0.6 + seed) * 0.9 * w)],
    lEl: [-0.5 - 0.6 * Math.max(0, Math.sin(p * 1.3)) * w, 0, 0.3], rEl: [-0.5 - 0.6 * Math.max(0, Math.cos(p * 1.2)) * w, 0, -0.3],
    spine: [0.06 * w, Math.sin(p * 0.5) * 0.35 * w, Math.sin(p) * 0.14 * w], chest: [0, Math.sin(p * 0.5 + 1) * 0.2 * w, 0],
    head: [Math.sin(p * 1.1) * 0.22 * w, Math.sin(p * 0.6) * 0.35 * w, Math.cos(p) * 0.25 * w],
    lHip: [-Math.max(0, a) * 0.85 * w, 0, 0.1], lKn: [Math.max(0, a) * 1.2 * w + 0.1, 0, 0], rHip: [-Math.max(0, b) * 0.85 * w, 0, -0.1], rKn: [Math.max(0, b) * 1.2 * w + 0.1, 0, 0],
    drop: -0.05 - Math.abs(Math.sin(p * 2)) * 0.06 * w,
  };
  if (k >= 1) return D;
  const o = {};
  for (const key of Object.keys(D)) { if (key === 'drop') { o.drop = D.drop * k; continue; } const s0 = ST[key] || [0, 0, 0]; o[key] = D[key].map((v, i) => s0[i] + (v - s0[i]) * k); }
  return o;
}

// a wooden dance stage (a plank platform with rails) about 7 x 4.5, top at y 0.7
export function danceStage() {
  const g = new THREE.Group(), wood = std(0x9a7048), dark = std(0x5a3d26);
  g.add(box(7, 0.2, 4.6, wood, [0, 0.6, 0]));
  for (let i = 0; i < 14; i++) g.add(box(0.03, 0.01, 4.6, dark, [-3.25 + i * 0.5, 0.71, 0]));
  for (const x of [-3.4, 3.4]) for (const z of [-2.2, 2.2]) g.add(box(0.2, 0.6, 0.2, dark, [x, 0.3, z]));
  for (const x of [-3.4, 0, 3.4]) g.add(box(0.12, 1.6, 0.12, dark, [x, 1.4, -2.2]));
  g.add(box(7, 0.1, 0.1, dark, [0, 2.1, -2.2]));
  const banner = box(5, 0.9, 0.04, std(0xb03a2e, 0.9), [0, 1.65, -2.18]); g.add(banner);
  g.add(box(1.4, 0.15, 0.8, dark, [0, 0.38, 2.6]));
  return shadowAll(g);
}
// a drum to hang on a player's chest, and a long pipe
export function drum() { const g = new THREE.Group(); g.add(cyl(0.22, 0.22, 0.3, std(0xa8442a), [0, 0, 0], 20)); g.add(cyl(0.225, 0.225, 0.02, std(0xf0e4c8), [0, 0.15, 0], 20)); g.children.forEach(c => (c.rotation.x = Math.PI / 2)); return shadowAll(g); }
export function pipe() { const g = new THREE.Group(); const p = cyl(0.025, 0.05, 0.55, std(0x6a4a2a, 0.6), [0, -0.27, 0], 10); g.add(p); return shadowAll(g); }
