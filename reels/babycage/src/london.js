// 1930s London kit: a street of brick tenements (washing lines, chimney smoke, lamps, a red double-decker bus),
// the hero tenement with a real window opening on floor 4 and a small room behind it, a window baby cage,
// a cartoon baby, the mother (dress, apron, headscarf), the doctor, modern onlookers, big text, a lightbulb.
//   const L = londonStreet(scene); L.hero.sash(k); L.bus.drive(t)
// Hero facade faces +z at z = 4; its window (WIN) is the cage's spot; street z 4..16, opposite row from z = 16 (faces -z).
import * as THREE from 'three';
import { makeStick, POSES } from './stick.js';
import { building, brickTex, cobbleTex, hat } from './city.js';
import { labelTex } from './things.js';
import { accessorize } from './accessories.js';
import { smoke } from './dressing.js';
import { softBox, hardBrick } from './soft.js';
import { brickRelief, facadeDetail, streetDetail, cageDetail, paving } from './detail.js';

const R = seed => { let a = seed * 9301 + 49297; return () => { a = (a * 16807) % 2147483647; return (a - 1) / 2147483646; }; };
const std = (color, roughness = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const box = (w, h, d, m, p = [0, 0, 0], r = [0, 0, 0]) => { const o = new THREE.Mesh(softBox(w, h, d), m); o.position.set(...p); o.rotation.set(...r); return o; };
const cyl = (r0, r1, h, m, p = [0, 0, 0], seg = 16) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); o.position.set(...p); return o; };
const sph = (r, m, p = [0, 0, 0], seg = 20) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, seg, seg / 2), m); o.position.set(...p); return o; };
export const shadowAll = o => { o.traverse(c => { if (c.isMesh && !c.userData.noShadow) { c.castShadow = true; c.receiveShadow = true; } }); return o; };
const tick = (scene, f) => { (scene.userData.ticks ||= []).push(f); };

export const HW = 8, HH = 16, HD = 8;            // hero block size
export const WIN = [0, 12.56, HD / 2];           // the cage's spot: centre of the window sill, outside face
export const FLOOR = 11.7;                        // the room's floor height

// ---------- the hero tenement ----------
export function heroBlock({ color = '#7a4630', seed = 2 } = {}) {
  const g = new THREE.Group(), w = HW, h = HH, d = HD;
  const t = brickTex(color, seed % 3).clone(); t.needsUpdate = true; t.repeat.set(w / 2.4, h / 1.2);
  const B = brickRelief(new THREE.MeshStandardMaterial({ map: t, roughness: 0.92 }));
  facadeDetail(g, { w, h, d, seed, skip: [1, 3], grid: { cols: 3, floors: 4 } });
  const trim = std(0xe6dccb, 0.8), glass = std(0x1c2530, 0.12, { metalness: 0.4 });
  const fz = d / 2 - 0.15, iz = d / 2 - 1.8, X0 = 0.6, Y0 = 12.55, Y1 = 14.4, RX = 2.2, RY0 = FLOOR, RY1 = 14.9;
  // front slab with the window hole
  g.add(hardBrick(w / 2 - X0, h, 0.3, B, [-(w / 2 + X0) / 2, h / 2, fz], w, h), hardBrick(w / 2 - X0, h, 0.3, B, [(w / 2 + X0) / 2, h / 2, fz], w, h));
  g.add(hardBrick(2 * X0, Y0, 0.3, B, [0, Y0 / 2, fz], w, h), hardBrick(2 * X0, h - Y1, 0.3, B, [0, (h + Y1) / 2, fz], w, h));
  // fillers round the room and the body behind it
  g.add(hardBrick(w / 2 - RX, h, 3, B, [-(w / 2 + RX) / 2, h / 2, iz], w, h), hardBrick(w / 2 - RX, h, 3, B, [(w / 2 + RX) / 2, h / 2, iz], w, h));
  g.add(hardBrick(2 * RX, RY0, 3, B, [0, RY0 / 2, iz], w, h), hardBrick(2 * RX, h - RY1, 3, B, [0, (h + RY1) / 2, iz], w, h));
  g.add(hardBrick(w, h, d - 3.3, B, [0, h / 2, (-d / 2 + d / 2 - 3.3) / 2], w, h));
  g.add(box(w + 0.35, 0.45, d + 0.35, trim, [0, h + 0.05, 0]));
  g.add(box(w + 0.1, 0.18, 0.2, trim, [0, 3.2, d / 2 + 0.1]));
  // the other windows
  const cols = 3, floors = 4;
  for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) {
    const x = (c - 1) * (w / cols), y = 3.9 + f * 2.9;
    g.add(box(1.3, 0.14, 0.26, trim, [x, y - 0.04, d / 2 + 0.1]));
    g.add(box(1.32, 0.22, 0.14, trim, [x, y + 1.86, d / 2 + 0.06]));
    if (f === 3 && c === 1) continue;
    g.add(box(1.05, 1.75, 0.08, glass, [x, y + 0.88, d / 2 + 0.01])); g.add(box(0.08, 1.75, 0.1, trim, [x, y + 0.88, d / 2 + 0.03]));
  }
  // ground floor: a door and two windows
  g.add(box(1.4, 2.6, 0.12, trim, [-2.6, 1.3, d / 2 + 0.03])); g.add(box(1.15, 2.4, 0.1, std(0x24402f, 0.6), [-2.6, 1.2, d / 2 + 0.08]));
  for (const x of [0.3, 2.7]) g.add(box(1.3, 1.6, 0.08, glass, [x, 1.6, d / 2 + 0.01]));
  // the room behind the window: wallpaper, floorboards, a lamp
  const wp = new THREE.MeshStandardMaterial({ map: wallpaperTex(), roughness: 0.9 }), fl = std(0x7a5636, 0.7);
  const pl = (W, H, m, p, r) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(W, H), m); o.position.set(...p); o.rotation.set(...r); o.receiveShadow = true; return o; };
  const ry = (RY0 + RY1) / 2, rz0 = d / 2 - 3.3, rz1 = d / 2 - 0.3, rzc = (rz0 + rz1) / 2;
  g.add(pl(2 * RX, RY1 - RY0, wp, [0, ry, rz0 + 0.005], [0, 0, 0]));
  g.add(pl(3, RY1 - RY0, wp, [-RX + 0.005, ry, rzc], [0, Math.PI / 2, 0]), pl(3, RY1 - RY0, wp, [RX - 0.005, ry, rzc], [0, -Math.PI / 2, 0]));
  g.add(pl(2 * RX, 3, fl, [0, RY0 + 0.005, rzc], [-Math.PI / 2, 0, 0]), pl(2 * RX, 3, std(0xe8e0cc), [0, RY1 - 0.005, rzc], [Math.PI / 2, 0, 0]));
  // inner face of the front wall, round the hole
  g.add(pl(RX - X0, RY1 - RY0, wp, [-(RX + X0) / 2, ry, rz1 - 0.005], [0, Math.PI, 0]), pl(RX - X0, RY1 - RY0, wp, [(RX + X0) / 2, ry, rz1 - 0.005], [0, Math.PI, 0]));
  g.add(pl(2 * X0, Y0 - RY0, wp, [0, (Y0 + RY0) / 2, rz1 - 0.005], [0, Math.PI, 0]), pl(2 * X0, RY1 - Y1, wp, [0, (RY1 + Y1) / 2, rz1 - 0.005], [0, Math.PI, 0]));
  g.add(box(2 * RX, 0.16, 0.04, std(0x6b4a2e), [0, RY0 + 0.08, rz0 + 0.03]));
  const lamp = new THREE.PointLight(0xffd8a0, 6, 6, 1.6); lamp.position.set(0.6, 14.3, rz0 + 1.2); g.add(lamp);
  g.add(cyl(0.02, 0.02, 0.4, std(0x222222), [0.6, 14.7, rz0 + 1.2], 6), sph(0.12, std(0xfff0c8, 0.3, { emissive: 0xffd890, emissiveIntensity: 1.2 }), [0.6, 14.42, rz0 + 1.2]));
  // a framed picture, an armchair and a side table with a teapot
  g.add(box(0.7, 0.55, 0.04, std(0x5a3a22), [-1.2, 13.6, rz0 + 0.03]), box(0.58, 0.43, 0.02, std(0xb8c8a0), [-1.2, 13.6, rz0 + 0.05]));
  const ch = armchair(); ch.position.set(-1.1, RY0, rz1 - 0.7); ch.rotation.y = Math.PI / 2; g.add(ch);
  const tb = new THREE.Group(); tb.add(cyl(0.3, 0.3, 0.04, std(0x6b4a2e), [0, 0.6, 0], 20), cyl(0.03, 0.03, 0.6, std(0x5a3a22), [0, 0.3, 0], 8));
  tb.add(teapot()); tb.children.at(-1).position.y = 0.62; tb.position.set(1.3, RY0, rz0 + 1.0); g.add(tb);
  // the window: frame, a fixed top sash and a bottom sash that slides up (sash(k), 0 shut .. 1 open)
  const wf = std(0xf2ede2, 0.6), gl = new THREE.MeshStandardMaterial({ color: 0xbfd6e8, roughness: 0.05, transparent: true, opacity: 0.28, depthWrite: false });
  g.add(box(0.16, Y1 - Y0 + 0.12, 0.4, wf, [-X0 + 0.02, (Y0 + Y1) / 2, fz]), box(0.16, Y1 - Y0 + 0.12, 0.4, wf, [X0 - 0.02, (Y0 + Y1) / 2, fz]), box(2 * X0 + 0.12, 0.16, 0.4, wf, [0, Y1 - 0.02, fz]));
  const top = new THREE.Group(); top.position.set(0, 0, d / 2 - 0.2); g.add(top);
  top.add(box(1.0, 0.86, 0.02, gl, [0, 13.92, 0])); top.add(box(1.04, 0.06, 0.05, wf, [0, 13.52, 0]), box(0.04, 0.86, 0.04, wf, [0, 13.92, 0]));
  const sash = new THREE.Group(); sash.position.set(0, 0, d / 2 - 0.1); g.add(sash);
  sash.add(box(1.0, 0.86, 0.02, gl, [0, 13.03, 0])); sash.add(box(1.04, 0.07, 0.05, wf, [0, 12.62, 0]), box(1.04, 0.06, 0.05, wf, [0, 13.44, 0]), box(0.04, 0.86, 0.04, wf, [0, 13.03, 0]));
  g.add(box(1.5, 0.12, 0.4, trim, [0, 12.5, d / 2 + 0.12]));
  g.sash = k => { sash.position.y = 0.84 * k; };
  return shadowAll(g);
}
function wallpaperTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#e8d9b4'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#d4bf92'; for (let i = 0; i < 8; i++) x.fillRect(i * 32, 0, 10, 256);
  x.fillStyle = '#b8574a'; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.beginPath(); x.arc(i * 32 + 21, j * 32 + (i % 2) * 16 + 8, 4, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2.5); return t;
}
export function armchair() {
  const g = new THREE.Group(), m = std(0x6a2e2a, 0.9);
  g.add(box(0.8, 0.42, 0.75, m, [0, 0.21, 0]), box(0.8, 0.6, 0.18, m, [0, 0.7, -0.3]), box(0.14, 0.3, 0.75, m, [-0.37, 0.55, 0]), box(0.14, 0.3, 0.75, m, [0.37, 0.55, 0]));
  return shadowAll(g);
}
export function teapot() {
  const g = new THREE.Group(), m = std(0xf2f0ea, 0.3);
  const b = sph(0.1, m, [0, 0.09, 0]); b.scale.y = 0.85; g.add(b); g.add(sph(0.025, std(0x3a6ab0, 0.4), [0, 0.18, 0], 10));
  const sp = cyl(0.012, 0.02, 0.12, m, [0.11, 0.1, 0], 8); sp.rotation.z = -0.9; g.add(sp);
  return shadowAll(g);
}
export function teacup() {
  const g = new THREE.Group(), m = std(0xf2f0ea, 0.3);
  g.add(cyl(0.045, 0.03, 0.06, m, [0, 0.03, 0], 14), cyl(0.07, 0.07, 0.008, m, [0, 0, 0], 16), cyl(0.04, 0.04, 0.005, std(0x8a4a20, 0.2), [0, 0.058, 0], 14));
  return shadowAll(g);
}

// ---------- the baby cage ----------
// origin at the wall face, centre of the cage floor; it sticks out to +z. Painted cream bars, a mattress, two brackets.
export function babyCage({ w = 1.3, h = 1.0, d = 0.9 } = {}) {
  const g = new THREE.Group(), m = std(0xeae4d2, 0.45, { metalness: 0.3 }), fr = std(0x2f4a3a, 0.5, { metalness: 0.4 });
  g.add(box(w, 0.06, d, fr, [0, 0.03, d / 2]));
  g.add(box(w - 0.08, 0.08, d - 0.08, std(0xf6f2ea, 0.95), [0, 0.1, d / 2]));                 // mattress
  g.add(box(w - 0.3, 0.03, d - 0.3, std(0x8fbfe4, 0.95), [0.08, 0.155, d / 2 + 0.04], [0, 0.15, 0]));   // little blanket
  const fb = []; for (const [x, z] of [[-w / 2, 0], [w / 2, 0], [-w / 2, d], [w / 2, d]]) fb.push(box(0.05, h, 0.05, fr, [x, h / 2, z]));
  fb.push(box(w, 0.05, 0.05, fr, [0, h, d]), box(0.05, 0.05, d, fr, [-w / 2, h, d / 2]), box(0.05, 0.05, d, fr, [w / 2, h, d / 2]), box(w, 0.05, 0.05, fr, [0, h, 0]), box(w, 0.025, 0.025, m, [0, h * 0.5, d]));
  fb.forEach(o => { o.raycast = () => {}; g.add(o); });
  const bar = o => { o.raycast = () => {}; g.add(o); };
  for (let i = 1; i < 10; i++) bar(cyl(0.011, 0.011, h, m, [-w / 2 + i * w / 10, h / 2, d], 6));
  for (const s of [-1, 1]) for (let i = 1; i < 7; i++) bar(cyl(0.011, 0.011, h, m, [s * w / 2, h / 2, i * d / 7], 6));
  for (let i = 1; i < 8; i++) { const o = cyl(0.01, 0.01, d, m, [-w / 2 + i * w / 8, h, d / 2], 5); o.rotation.x = Math.PI / 2; o.raycast = () => {}; g.add(o); }
  // brackets to the wall
  for (const s of [-1, 1]) { const b = box(0.05, 1.25, 0.05, fr, [s * (w / 2 - 0.05), -0.45, d * 0.45], [0.8, 0, 0]); g.add(b); g.add(box(0.06, 0.18, 0.04, fr, [s * (w / 2 - 0.05), -0.9, 0.02])); }
  // a rattle on the mattress
  const ra = new THREE.Group(); ra.add(sph(0.045, std(0xf2c23a, 0.4), [0, 0, 0], 14), cyl(0.012, 0.012, 0.12, std(0xe0503a, 0.5), [0, -0.08, 0], 6)); ra.position.set(0.42, 0.2, d - 0.22); ra.rotation.z = 1.4; g.add(ra);
  cageDetail(g, { w, h, d });
  g.userData.tag = 'cage';
  return shadowAll(g);
}

// ---------- people ----------
const bonnet = (color = 0x9cc8ec) => { const g = new THREE.Group(), m = std(color, 0.9);
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.215, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.6), m); b.position.y = 0.2; b.rotation.x = -0.55; g.add(b);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.022, 8, 28), std(0xf6f2ea, 0.9)); rim.position.set(0, 0.25, 0.04); rim.rotation.x = 0.4; g.add(rim);
  return shadowAll(g); };
// the hero: a baby in a blue romper and bonnet, big head; sits by default
export function baby(face = 'happy') {
  const s = makeStick({ scale: 0.42, outfit: 'shirt', outfitColor: 0x9cc8ec, face, color: 0x2a2a30 });
  s.j.head.scale.setScalar(1.55); s.j.head.add(bonnet()); s.face = new THREE.Object3D(); s.face.position.y = 0.2; s.j.head.add(s.face);
  s.root.userData.tag = 'person'; return s;
}
export const SIT = { ...POSES.sit, lSh: [-0.5, 0, 0.5], rSh: [-0.5, 0, -0.5], lEl: [-0.6, 0, 0], rEl: [-0.6, 0, 0] };
export const BOUNCE = t => ({ ...SIT, lSh: [-1.1 + Math.sin(t * 9) * 0.5, 0, 0.7], rSh: [-1.1 - Math.sin(t * 9) * 0.5, 0, -0.7], spine: [Math.sin(t * 9) * 0.06, 0, 0], drop: -0.45 + Math.abs(Math.sin(t * 9)) * 0.04 });
export const GRAB = t => ({ ...SIT, lSh: [-1.5, 0, 0.25], rSh: [-1.5, 0, -0.25], lEl: [-0.3, 0, 0], rEl: [-0.3, 0, 0], spine: [0.15 + Math.sin(t * 6) * 0.05, 0, 0] });
export const CLAP = t => ({ ...SIT, lSh: [-1.2, 0, 0.35 + Math.abs(Math.sin(t * 8)) * 0.4], rSh: [-1.2, 0, -0.35 - Math.abs(Math.sin(t * 8)) * 0.4], lEl: [-0.9, 0, 0], rEl: [-0.9, 0, 0] });
export const ARMSUP = t => ({ ...SIT, lSh: [-0.3, 0, 2.5 + Math.sin(t * 7) * 0.2], rSh: [-0.3, 0, -2.5 - Math.sin(t * 7) * 0.2], lEl: [-0.3, 0, 0], rEl: [-0.3, 0, 0] });

// the mother: a sage 1930s dress, a white apron, a red headscarf
export function mother(face = 'happy') {
  const s = makeStick({ outfit: 'dress', outfitColor: 0x6f8f62, hair: 'bun', hairColor: 0x5a3a24, face });
  const a = box(0.22, 0.5, 0.02, std(0xf6f2ea, 0.9), [0, -0.12, 0.105]); s.j.spine.add(a);
  accessorize(s, [{ name: 'bandana', color: 0xc8443a }]);
  s.root.userData.tag = 'person'; return s;
}
// arms that hold the baby at the chest: put the baby with holdBaby(m, b)
export const CRADLE = { lSh: [-0.75, 0, 0.3], rSh: [-0.75, 0, -0.3], lEl: [-1.35, 0, -0.75], rEl: [-1.35, 0, 0.75] };
export function holdBaby(m, b) { m.j.chest.add(b.root); b.root.position.set(0, -0.42, 0.24); b.root.rotation.set(0, 0, 0); }
export const LEAN = { spine: [0.42, 0, 0], lSh: [-1.35, 0, 0.25], rSh: [-1.35, 0, -0.25], lEl: [-0.35, 0, 0], rEl: [-0.35, 0, 0], head: [-0.25, 0, 0] };

// the doctor: dark suit, bow tie, stethoscope, head mirror, glasses and a moustache
export function doctor(face = 'smug') {
  const s = makeStick({ outfit: 'jacket', outfitColor: 0x34343c, hair: 'short', hairColor: 0x9a9a9a, face });
  accessorize(s, ['bowtie', 'stethoscope', 'headMirror', 'mustache']);
  s.root.userData.tag = 'person'; return s;
}
// a sign the doctor holds up in his right hand
export function sign(text = 'FRESH AIR!', { w = 0.9, h = 0.45 } = {}) {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ map: labelTex(text, { bg: '#f4ecd6', fg: '#2a5a2a', border: 14, font: 'bold 76px Arial Black, Arial' }), roughness: 0.8 });
  for (const k of [0, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(0, h / 2 + 0.25, k ? -0.012 : 0.012); p.rotation.y = k * Math.PI; g.add(p); }
  g.add(box(w, h, 0.02, std(0xd8ccb0), [0, h / 2 + 0.25, 0])); g.add(cyl(0.015, 0.015, 0.5, std(0x8a6a3a), [0, 0.0, 0], 6));
  return shadowAll(g);
}
// modern onlookers with phones
export function modern(i = 0, face = 'shock') {
  const s = makeStick(i % 2 ? { outfit: 'stripes', outfitColor: 0xe8603a, outfit2: 0xf6f2ea, hair: 'long', hairColor: 0x3a2618, face } : { outfit: 'shirt', outfitColor: 0x2fa6a0, hair: 'spiky', hairColor: 0x2a1a10, face });
  const ph = new THREE.Group(); ph.add(box(0.075, 0.15, 0.012, std(0x1a1a1e, 0.3)), box(0.065, 0.13, 0.004, new THREE.MeshBasicMaterial({ color: 0x9fd4ff, toneMapped: false }), [0, 0, 0.008]));
  ph.position.set(0, -0.1, 0.05); ph.rotation.x = Math.PI; s.j.rWr.add(ph); s.phone = ph;
  s.root.userData.tag = 'person'; return s;
}
export const PHONE = { rSh: [-1.0, 0, -0.2], rEl: [-1.4, 0, 0.3], head: [0.25, 0, 0] };
export const LOOKUP = { head: [-0.5, 0, 0], spine: [-0.1, 0, 0] };
const COATS = [0x2b2b30, 0x4a3a2c, 0x3a4250, 0x6a5440, 0x5a3a3a];
export function walker(i = 0) { const s = makeStick({ color: COATS[i % 5], face: 'neutral' }); s.j.head.add(hat(['cap', 'bowler', 'cap', 'bowler'][i % 4], 0x2a2a2e)); return s; }

// ---------- the street ----------
export function bus() {
  const g = new THREE.Group(), red = std(0xc8202a, 0.45), dk = std(0x1c2530, 0.15, { metalness: 0.3 }), cr = std(0xeee4c8, 0.6), bl = std(0x161616, 0.8);
  const L = 7.8, W = 2.4;
  g.add(box(L, 1.9, W, red, [0, 1.45, 0]), box(L - 0.3, 1.75, W, red, [0.1, 3.35, 0]));
  g.add(box(L - 0.05, 0.16, W + 0.02, cr, [0, 2.42, 0]));
  for (const y of [1.75, 3.45]) for (const s of [-1, 1]) g.add(box(L - 0.9, 0.7, 0.02, dk, [0.1, y, s * (W / 2 + 0.01)]));
  g.add(box(0.02, 0.7, W - 0.4, dk, [L / 2 + 0.01, 1.85, 0]), box(0.02, 0.6, W - 0.4, dk, [L / 2 - 0.14, 3.45, 0]));
  const dest = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.32), new THREE.MeshBasicMaterial({ map: labelTex('CHELSEA', { bg: '#141414', fg: '#ffe9a0', font: 'bold 120px Arial' }) })); dest.position.set(L / 2 - 0.13, 4.0, 0); dest.rotation.y = Math.PI / 2; g.add(dest);
  for (const x of [-2.6, 2.4]) for (const s of [-1, 1]) { const wh = cyl(0.5, 0.5, 0.3, bl, [x, 0.5, s * (W / 2 - 0.1)], 20); wh.rotation.x = Math.PI / 2; g.add(wh); }
  g.userData.tag = 'bus';
  g.drive = (t, { x0 = -40, v = 6, z = 9.2 } = {}) => { g.position.set(x0 + v * t, 0, z); };
  return shadowAll(g);
}
function lamppost() {
  const g = new THREE.Group(), m = std(0x24282a, 0.5, { metalness: 0.5 });
  g.add(cyl(0.07, 0.1, 4.2, m, [0, 2.1, 0], 10), box(0.36, 0.5, 0.36, std(0xfff1c8, 0.3, { emissive: 0xffd890, emissiveIntensity: 0.3 }), [0, 4.4, 0]), box(0.5, 0.08, 0.5, m, [0, 4.7, 0]));
  return shadowAll(g);
}
// a washing line from a to b with clothes on it, swaying (registers a tick)
export function washLine(scene, a, b, { n = 7, seed = 3 } = {}) {
  const r = R(seed), A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = new THREE.Group(); scene.add(g);
  const len = A.distanceTo(B), mid = A.clone().add(B).multiplyScalar(0.5);
  const rope = cyl(0.008, 0.008, len, std(0xdcd6c8), [0, 0, 0], 4); rope.position.copy(mid); rope.lookAt(B); rope.rotateX(Math.PI / 2); g.add(rope);
  const cols = [0xf6f2ea, 0x8fbfe4, 0xe8b8c8, 0xf2e2a0, 0xffffff, 0xc8d8b0];
  const C = []; for (let i = 0; i < n; i++) { const k = (i + 0.5) / n, p = A.clone().lerp(B, k); p.y -= Math.sin(k * Math.PI) * 0.35;
    const piv = new THREE.Group(); piv.position.copy(p); piv.lookAt(p.clone().add(new THREE.Vector3(B.z - A.z, 0, A.x - B.x))); g.add(piv);
    const w = 0.35 + r() * 0.35, h = 0.4 + r() * 0.4; const c = new THREE.Mesh(new THREE.PlaneGeometry(w, h), std(cols[(r() * 6) | 0], 0.95, { side: THREE.DoubleSide })); c.position.y = -h / 2; c.castShadow = true; piv.add(c); C.push({ piv, ph: r() * 6 }); }
  tick(scene, t => C.forEach(({ piv, ph }) => { piv.rotation.x = Math.sin(t * 2 + ph) * 0.18; }));
  return g;
}
function chimney(scene, x, y, z, seed, puff) {
  const g = new THREE.Group(), r = R(seed), b = std(0x6e3a2e, 0.9);
  const n = 2 + ((r() * 3) | 0); g.add(box(0.5 * n + 0.3, 1.3, 0.7, b, [0, 0.65, 0]), box(0.5 * n + 0.45, 0.15, 0.85, std(0xd8cfc0), [0, 1.3, 0]));
  for (let i = 0; i < n; i++) g.add(cyl(0.12, 0.15, 0.45, std(0xb8683a, 0.8), [(i - (n - 1) / 2) * 0.5, 1.6, 0], 10));
  g.position.set(x, y, z); scene.add(shadowAll(g));
  if (puff) smoke(scene, { at: [x, y + 1.9, z], n: 10, size: 0.8, height: 7, color: 0x8a8580, seed, drift: [0.8, 0, 0.3], opacity: 0.55 });
}
// a clock tower far away so the skyline says London
function clockTower() {
  const g = new THREE.Group(), s = std(0xc8b890, 0.9);
  g.add(box(6, 50, 6, s, [0, 25, 0]), box(7, 8, 7, s, [0, 54, 0]));
  for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.CircleGeometry(2.6, 28), std(0xf4ecd6, 0.6)); const a = i * Math.PI / 2; f.position.set(Math.sin(a) * 3.52, 54, Math.cos(a) * 3.52); f.rotation.y = a; g.add(f); }
  const sp = new THREE.Mesh(new THREE.ConeGeometry(4.6, 14, 4), std(0x5a6a5a, 0.7)); sp.position.y = 65; sp.rotation.y = Math.PI / 4; g.add(sp);
  return g;
}
const BR = ['#8a3b2a', '#9a5a3c', '#6e3a2e', '#a0705a', '#5e4a3e', '#7a4630'];
// the whole street: returns { hero, bus }. opts: bus (bool), lines (washing lines), cages (extra cages on other windows)
export function londonStreet(scene, { busOn = true, lines = true, walkers = true, cages = 0, smokeOn = true } = {}) {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), std(0x6f6a62, 1)); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const ct = cobbleTex().clone(); ct.needsUpdate = true; ct.wrapS = ct.wrapT = THREE.RepeatWrapping; ct.repeat.set(40, 4);
  const cb = ct.clone(); cb.colorSpace = THREE.NoColorSpace; cb.needsUpdate = true;
  const road = new THREE.Mesh(new THREE.PlaneGeometry(160, 8), new THREE.MeshStandardMaterial({ map: ct, bumpMap: cb, bumpScale: 2.5, roughness: 0.9 })); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.01, 10); road.receiveShadow = true; scene.add(road);
  const pv = paving(160, 2); for (const z of [5, 15]) { const p = box(160, 0.16, 2, pv, [0, 0.08, z]); p.receiveShadow = true; scene.add(p); }
  streetDetail(scene);
  const hero = heroBlock(); scene.add(hero);
  const r = R(7);
  // the hero's row (front at z = 4) and the opposite row (front at z = 16)
  for (const s of [-1, 1]) for (let i = 1; i < 6; i++) { const h = 13 + ((r() * 3) | 0) * 2.9, b = building({ w: 8.2, h, d: 8, color: BR[(i + (s > 0 ? 2 : 0)) % 6], seed: i * 3 + (s > 0 ? 1 : 0), shop: i % 2 === 0, door: i % 2 === 1 }); brickRelief(b.children[0].material); facadeDetail(b, { w: 8.2, h, d: 8, seed: i * 7 + (s > 0 ? 3 : 0) }); b.position.set(s * i * 8.3, 0, 0); scene.add(b);
    chimney(scene, s * i * 8.3 + (r() - 0.5) * 3, h + 0.3, -1 + r() * 2, i * 5 + (s > 0 ? 2 : 0), smokeOn && i < 4 && (i + s) % 2 === 0); }
  for (let i = -5; i <= 5; i++) { const h = 13 + ((r() * 3) | 0) * 2.9, b = building({ w: 8.2, h, d: 8, color: BR[(i + 9) % 6], seed: i + 20, shop: i % 2 !== 0, door: i % 2 === 0 }); brickRelief(b.children[0].material); facadeDetail(b, { w: 8.2, h, d: 8, seed: i + 50 }); b.position.set(i * 8.3, 0, 20); b.rotation.y = Math.PI; scene.add(b);
    chimney(scene, i * 8.3 + (r() - 0.5) * 3, h + 0.3, 20 + (r() - 0.5) * 2, i + 40, smokeOn && Math.abs(i) < 3 && i % 2 === 0); }
  chimney(scene, 2.2, HH + 0.3, -1, 3, smokeOn); chimney(scene, -2.5, HH + 0.3, 1.2, 4, false);
  // a taller row behind, the tower far off
  for (let i = -4; i <= 4; i++) { const b = building({ w: 9, h: 22 + (i % 3) * 3, d: 8, color: BR[(i + 12) % 6], seed: i + 60, shop: false }); b.position.set(i * 9.5 + 3, 0, -14); scene.add(b); }
  const tw = clockTower(); tw.position.set(-26, 0, -58); tw.scale.setScalar(0.62); scene.add(tw);
  for (const x of [-14, 10, 30, -34]) { const l = lamppost(); l.position.set(x, 0.16, 5.7); scene.add(l); }
  for (const x of [-24, 0, 20]) { const l = lamppost(); l.position.set(x, 0.16, 14.3); scene.add(l); }
  if (lines) { washLine(scene, [-6.2, 9.6, 4.2], [-6.2, 10.4, 16], { seed: 3 }); washLine(scene, [7.4, 7.2, 4.2], [7.4, 7.8, 16], { seed: 8, n: 8 }); washLine(scene, [-12, 12.6, 4.2], [-12, 12.0, 16], { seed: 11, n: 6 }); }
  const extraCages = [];
  const spots = [[-8.3 - 2.77, 9.7], [8.3, 12.6], [2.67, 6.8], [-2.67, 9.7], [-8.3 + 2.77, 12.6], [8.3 - 2.77, 6.8]];
  for (let i = 0; i < cages; i++) { const [x, y] = spots[i]; const c = babyCage(); c.position.set(x, y - 0.04, 4.1); scene.add(c); const b = baby(['happy', 'grin', 'laugh', 'surprised', 'happy', 'grin'][i]); b.root.position.set(x - 0.1, y + 0.13, 4.6); b.root.rotation.y = 0.3 - i * 0.12; delete b.root.userData.tag; delete c.userData.tag; scene.add(b.root); extraCages.push({ c, b }); }
  let B = null; if (busOn) { B = bus(); scene.add(B); }
  let W = []; if (walkers) for (let i = 0; i < 5; i++) { const w = walker(i); w.root.position.set(-12 + i * 6, 0.16, i % 2 ? 4.9 : 15.1); w.root.rotation.y = i % 2 ? Math.PI / 2 : -Math.PI / 2; delete w.root.userData.tag; scene.add(w.root); W.push({ w, i }); }
  return { hero, bus: B, extraCages, walkers: W };
}
// the walkers stroll along the pavement (call in update)
export function stroll(W, t, walkPose) { W.forEach(({ w, i }) => { const d = i % 2 ? 1 : -1, x = -12 + i * 6 + d * ((t * 1.1 + i * 2) % 10 - 5); w.root.position.x = x; w.setPose(walkPose(t + i, 1.7)); }); }

// big outlined text on a plane (dates, counters): m.userData.set('1930s')
export function bigText(text = '1930s', { h = 1, w = null, color = '#ffffff', stroke = '#1a1410', font = '900 150px Arial Black, Arial' } = {}) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d'); const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w || h * 4, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  m.userData.noShadow = true; let last = null;
  m.userData.set = s => { if (s === last) return; last = s; x.clearRect(0, 0, 1024, 256); x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    x.lineWidth = 26; x.strokeStyle = stroke; x.strokeText(s, 512, 136); x.fillStyle = color; x.fillText(s, 512, 136); tex.needsUpdate = true; };
  m.userData.set(text); return m;
}
export function lightbulb() {
  const g = new THREE.Group(), glass = new THREE.MeshStandardMaterial({ color: 0xfff8d0, roughness: 0.2, emissive: 0xffd040, emissiveIntensity: 0, transparent: true, opacity: 0.92 });
  g.add(sph(0.18, glass, [0, 0.2, 0])); g.add(cyl(0.08, 0.09, 0.12, std(0x9a9aa0, 0.3, { metalness: 0.8 }), [0, 0.0, 0], 12));
  const rays = new THREE.Group(); g.add(rays); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; rays.add(box(0.03, 0.12, 0.02, new THREE.MeshBasicMaterial({ color: 0xffd040, toneMapped: false }), [Math.sin(a) * 0.34, 0.2 + Math.cos(a) * 0.34, 0], [0, 0, -a])); }
  g.userData.on = k => { glass.emissiveIntensity = 2.2 * k; rays.visible = k > 0.3; rays.scale.setScalar(0.6 + k * 0.5); };
  g.userData.on(0); return g;
}
// a patent drawing sheet (blue paper, white lines), front +z
export function patentSheet({ w = 2.2, h = 3.0 } = {}) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 700; const x = c.getContext('2d');
  x.fillStyle = '#24508a'; x.fillRect(0, 0, 512, 700); x.strokeStyle = '#dfe9f6'; x.fillStyle = '#dfe9f6'; x.lineWidth = 4;
  x.strokeRect(18, 18, 476, 664); x.font = 'bold 44px Arial'; x.textAlign = 'center'; x.fillText('BABY CAGE', 256, 80); x.font = 'bold 30px Arial'; x.fillText('PATENT  1922', 256, 124);
  x.lineWidth = 3; x.strokeRect(80, 250, 280, 200); for (let i = 1; i < 10; i++) { x.beginPath(); x.moveTo(80 + i * 28, 250); x.lineTo(80 + i * 28, 450); x.stroke(); }
  x.beginPath(); x.moveTo(360, 200); x.lineTo(360, 560); x.stroke(); x.beginPath(); x.moveTo(80, 450); x.lineTo(360, 560); x.stroke(); x.beginPath(); x.moveTo(360, 450); x.lineTo(420, 450); x.stroke();
  x.font = '26px Arial'; x.fillText('FIG. 1', 256, 640);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }));
}
// an old photo border that sits in front of the camera: call photoFrame(c) once, it follows the camera
export function photoFrame(camera, scene, { caption = 'LONDON, 1930s' } = {}) {
  const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0xf2ead6, toneMapped: false, depthTest: false });
  const D = 0.5, hh = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * D, ww = hh * 720 / 1280, b = ww * 0.09;
  for (const [w, h, x, y] of [[ww * 2, b * 1.0, 0, hh - b * 0.5], [ww * 2, b * 2.6, 0, -hh + b * 1.3], [b, hh * 2, -ww + b / 2, 0], [b, hh * 2, ww - b / 2, 0]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(x, y, -D); p.renderOrder = 10; g.add(p); }
  const cap = new THREE.Mesh(new THREE.PlaneGeometry(b * 7.2, b * 1.8), new THREE.MeshBasicMaterial({ map: labelTex(caption, { bg: null, fg: '#3a2a1a', font: 'italic bold 110px Georgia, serif', w: 1024, h: 256 }), transparent: true, toneMapped: false, depthTest: false }));
  cap.position.set(0, -hh + b * 1.3, -D + 0.001); cap.renderOrder = 11; g.add(cap);
  g.traverse(o => { o.userData.noShadow = true; o.raycast = () => {}; });
  camera.add(g); scene.add(camera); return g;
}
