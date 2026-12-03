import * as THREE from 'three';
import { V, cam, place, kf, range, easeOut, easeInOut, clamp, moves, move } from './anim.js';
import { LOOKS, lit, stage, studioFloor } from './lib.js';
import { loadPeople, makePerson } from './person.js';
import { actor, ACTS } from './perform.js';
import { follow } from './operator.js';
import { loadWorld, useSky } from './world.js';
import { loadMotions, mocap } from './mocap.js';
import { take, TOOLS } from './grips.js';
import { depthSun } from './soft.js';
import { lampLight, windowLight, haze } from './light.js';
import { bookshelf, plant, chair, poster } from './dressing.js';
import { desk } from './things.js';
import { WORDS } from './words.js';
import { chimp, banana, bananaBunch, bananaPile, whiteboard, laptop, phoneBox, schoolDesk, box3, clipboard, fry, fries, sign, hologram, flagTex, podium, monkeyCity, barsWall, calendarFlip, textPlane, screenCanvas, shadowAll } from './chimp.js';

// the realistic cast: doc (the lab scientist), anna, ken, joe, maya, walt
const CAST = await loadPeople('doc', 'anna', 'ken', 'joe', 'maya', 'walt');
const MO = await loadMotions();
const W = await loadWorld({ skies: ['lebombo', 'potsdamer_platz', 'kloofendal_48d_partly_cloudy_puresky', 'venice_sunset'],
  surfaces: ['laminate_floor_02', 'plastered_wall_02', 'wood_floor_deck', 'concrete_floor_02', 'aerial_beach_01', 'rocky_terrain_02', 'brick_wall_001', 'painted_plaster_wall'] });
// What would happen if monkeys suddenly had a higher IQ than humans?
export const CAPTIONS = [
  [0.00, 'What would happen'],
  [0.72, 'if monkeys suddenly'],
  [2.00, 'had a higher'],
  [2.80, 'IQ than humans?'],
  [4.40, 'At first'],
  [4.88, 'humans would probably'],
  [5.76, 'be excited'],
  [6.80, 'Scientists would teach'],
  [7.76, 'monkeys mathematics'],
  [9.12, 'programming'],
  [9.84, 'and engineering'],
  [11.36, 'But within months'],
  [12.32, 'the monkeys would'],
  [13.20, 'start teaching the scientists'],
  [15.28, 'They would develop'],
  [16.16, 'advanced technology'],
  [17.36, 'build their own'],
  [18.00, 'cities'],
  [18.64, 'and establish their'],
  [19.60, 'own government'],
  [20.88, 'Eventually'],
  [21.52, 'monkeys would become'],
  [22.64, 'CEOs'],
  [23.68, 'doctors'],
  [24.40, 'and presidents'],
  [25.76, 'Humans would start'],
  [26.56, 'losing their jobs'],
  [27.44, 'because monkeys could'],
  [28.40, 'work faster and were'],
  [29.44, 'willing to accept'],
  [30.16, 'bananas as payment'],
  [32.00, 'Soon'],
  [32.48, 'monkeys would start'],
  [33.36, 'studying human behavior'],
  [35.12, 'They would conduct'],
  [36.00, 'experiments to understand'],
  [37.12, 'why humans spend'],
  [38.08, 'eight hours a day'],
  [39.20, 'staring at rectangular'],
  [40.56, 'screens'],
  [41.84, 'Eventually'],
  [42.48, 'monkeys would build'],
  [43.28, 'zoos where humans'],
  [44.48, 'became the main'],
  [45.28, 'attraction'],
  [46.24, 'Monkey families would'],
  [47.36, 'visit on weekends'],
  [48.40, 'throwing french fries'],
  [49.36, 'at humans and watching'],
  [50.56, 'them fight over'],
  [51.20, 'Wi-Fi passwords'],
  [52.88, 'Scientists would even'],
  [53.92, 'attempt to teach'],
  [54.56, 'humans basic monkey'],
  [55.84, 'language'],
  [56.72, 'And whenever a human'],
  [57.76, 'successfully completed'],
  [58.72, 'a simple mathematical'],
  [59.92, 'equation'],
  [60.64, 'the monkeys would'],
  [61.52, 'clap in excitement'],
  [63.20, 'But the most'],
  [63.76, 'humiliating part?'],
  [65.04, 'A monkey would'],
  [65.76, 'upload a documentary'],
  [66.96, 'titled'],
  [67.68, '"How Humans Are'],
  [68.80, 'Surprisingly Intelligent'],
  [70.40, 'Animals."', 71.40],
];
export const DURATION = 71.60;
export const FADES = [];

const PI = Math.PI, W3 = () => new THREE.Vector3();
const RND = seed => { let a = seed * 9301 + 49297; return () => ((a = (a * 16807) % 2147483647) - 1) / 2147483646; };
const give = (p, seed, o = {}) => { p.A = actor(p, { seed, ...o }); p.root.updateMatrixWorld(true); p.play = (t, b, op) => p.A.play(t, b, op); p.M = mocap(p, MO); return p; };
const faceAt = (p, clip, t = 0) => { p.play(0, [{ at: 0, do: 'stand', face: 'neutral' }], {}); p.M.pose(clip, t); p.root.updateMatrixWorld(true); return p.face.getWorldPosition(W3()).toArray(); };
const add = (a, b) => a.map((x, i) => x + b[i]);
const camN = (f = 36) => { const c = cam(f); c.near = 0.01; c.updateProjectionMatrix(); return c; };
// a segmented camera: SEG = [[t0, u => ({ pos, look, fov })], ...]; each segment reads as a cut
function seg(c, t, SEG) { let i = SEG.length - 1; while (i > 0 && t < SEG[i][0]) i--; const f = SEG[i][1](t - SEG[i][0], t); if (f.fov && c.fov !== f.fov) { c.fov = f.fov; c.updateProjectionMatrix(); } place(c, f.pos, f.look); }
const person = (scene, who, seed, pos, ry = 0) => { const p = give(makePerson(CAST[who]), seed); p.root.position.set(...pos); p.root.rotation.y = ry; scene.add(p.root); return p; };
const CH = (scene, kind, pos, ry = 0, o = {}) => { const c = chimp({ kind, seed: o.seed ?? 1, scale: o.scale ?? 1 }); c.position.set(...pos); c.rotation.y = ry; if (o.mood) c.mood(o.mood); scene.add(c); return c; };
const cface = (c, beats, t = 0) => { if (beats) c.play(t, beats); c.updateMatrixWorld(true); return c.face.getWorldPosition(W3()).toArray(); };
const plane = (mat, w, h) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
const M = (color, roughness = 0.6, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const bx = (w, h, d, m, p = [0, 0, 0]) => { const x = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof m === 'number' ? M(m) : m); x.position.set(...p); x.castShadow = x.receiveShadow = true; return x; };
const cy = (r0, r1, h, m, p = [0, 0, 0], seg_ = 20) => { const x = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg_), typeof m === 'number' ? M(m) : m); x.position.set(...p); x.castShadow = x.receiveShadow = true; return x; };
const CAMPOS = [0.3, 1.35, 2.6], HOOKCAM = [0.8, 1.4, -0.3];   // "look at the camera" for chimps (a fixed point, so update stays a function of t)

function floorWall(scene, { floor = 'laminate_floor_02', wall = 'plastered_wall_02', tint = 0xe6ecef, wz = -1.6, size = 12, fsize = 1.2, back = null } = {}) {
  const fl = plane(W.surface(floor, { w: size, h: size, size: fsize }), size, size); fl.rotation.x = -PI / 2; fl.receiveShadow = true; scene.add(fl);
  if (wall) { const wl = plane(W.surface(wall, { w: size, h: 3.6, size: 1.2, tint }), size, 3.6); wl.position.set(0, 1.8, wz); wl.receiveShadow = true; scene.add(wl); }
  if (back != null) { const wl = plane(W.surface(wall, { w: size, h: 3.6, size: 1.2, tint }), size, 3.6); wl.position.set(0, 1.8, back); wl.rotation.y = PI; wl.receiveShadow = true; scene.add(wl); }
}
// big 3D numbers / words that change: m.set(n)
function counter(fn, { w = 1, h = 0.3, fg = '#ffffff', stroke = '#101010', font = '900 150px Arial Black, Arial', px = 768 } = {}) {
  const S = screenCanvas(px, Math.round(px * h / w), (x, Wd, Hd, n) => { const s = fn(n); x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    if (stroke) { x.lineWidth = 20; x.strokeStyle = stroke; x.strokeText(s, Wd / 2, Hd / 2); } x.fillStyle = fg; x.fillText(s, Wd / 2, Hd / 2); });
  const m = plane(new THREE.MeshBasicMaterial({ map: S.tex, transparent: true, toneMapped: false, depthWrite: false }), w, h); m.userData.text = true; m.userData.noShadow = true; m.set = n => S.draw(n); m.set(0); return m;
}
function confetti(scene, { n = 90, at = [0, 2.6, 0], spread = [2, 1.2], seed = 3, t0 = 0 } = {}) {
  const r = RND(seed), cols = [0xff4a6a, 0xffd23a, 0x4ad2ff, 0x7aff6a, 0xffffff, 0xff8a2a], items = [];
  for (let i = 0; i < n; i++) { const m = plane(new THREE.MeshBasicMaterial({ color: cols[i % cols.length], side: THREE.DoubleSide }), 0.035, 0.02); m.userData.noShadow = true; scene.add(m);
    items.push({ m, x: at[0] + (r() - 0.5) * spread[0], z: at[2] + (r() - 0.5) * spread[1], y0: at[1] + r() * 1.4, sp: 0.45 + r() * 0.5, ph: r() * 6 }); }
  return { update: t => items.forEach(o => { const u = Math.max(0, t - t0); o.m.position.set(o.x + 0.08 * Math.sin(u * 2 + o.ph), o.y0 - u * o.sp, o.z + 0.05 * Math.cos(u * 1.7 + o.ph)); o.m.rotation.set(u * 3 + o.ph, u * 2 + o.ph, 0); o.m.visible = t >= t0 && o.m.position.y > 0.02; }) };
}
function rocket() { const g = new THREE.Group(), w = M(0xf2f2f2, 0.4), red = M(0xd8262a, 0.4);
  g.add(cy(0.035, 0.035, 0.26, w, [0, 0.13, 0])); const nose = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.09, 20), red); nose.position.y = 0.305; g.add(nose);
  for (let i = 0; i < 3; i++) { const f = bx(0.004, 0.07, 0.05, red, [0, 0.03, 0]); const p = new THREE.Group(); p.rotation.y = i * PI * 2 / 3; f.position.z = 0.05; p.add(f); g.add(p); }
  const win = cy(0.016, 0.016, 0.005, M(0x48b0ff, 0.2), [0, 0.19, 0.034]); win.rotation.x = PI / 2; g.add(win); return shadowAll(g); }
function clockProp() { const g = new THREE.Group(); const face = cy(0.32, 0.32, 0.04, M(0xffffff, 0.4), [0, 0, 0], 40); face.rotation.x = PI / 2; g.add(face);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.03, 10, 40), M(0xd8262a, 0.4)); g.add(rim);
  for (let i = 0; i < 12; i++) { const tk = bx(0.015, 0.05, 0.01, 0x202020, [Math.sin(i * PI / 6) * 0.27, Math.cos(i * PI / 6) * 0.27, 0.025]); tk.rotation.z = -i * PI / 6; g.add(tk); }
  const hand = (len, wd) => { const p = new THREE.Group(); p.position.z = 0.03; const h = bx(wd, len, 0.01, 0x101010, [0, len / 2, 0]); p.add(h); g.add(p); return p; };
  const hh = hand(0.17, 0.025), mh = hand(0.25, 0.016); g.set = hrs => { hh.rotation.z = -hrs * PI / 6; mh.rotation.z = -hrs * 2 * PI; }; return shadowAll(g); }
function rock(s = 1, seed = 1) { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5, 1), W.surface('rocky_terrain_02', { w: 1, h: 1, size: 0.6, tint: 0xb8a890 })); m.scale.set(s * 1.3, s * 0.7, s); m.rotation.y = seed; m.castShadow = m.receiveShadow = true; return m; }
function tree(seed = 1) { const g = new THREE.Group(), r = RND(seed); g.add(cy(0.08, 0.12, 1.6, 0x6a4a2e, [0, 0.8, 0]));
  for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.5 + r() * 0.3, 16, 10), M(0x3f8a3a, 0.85)); s.position.set((r() - 0.5) * 0.8, 1.9 + r() * 0.7, (r() - 0.5) * 0.8); g.add(s); } return shadowAll(g); }

// ---- boards ----
const HAND = '#1a2a6a';
const HOOKBOARD = [{ t: '∮ F·dA = ∭ ∇·F dV', y: 80, s: 60 }, { t: 'e^(iπ) + 1 = 0', y: 175, s: 64, c: '#b01818' }, { t: 'P = NP  ✓', y: 290, s: 96, c: '#0a7a2a', b: 1 },
  { t: 'x = (-b ± √(b²-4ac)) / 2a', y: 400, s: 52 }, { t: 'E = mc²   (too easy)', y: 500, s: 60 }, { t: 'IQ 200', y: 590, s: 70, c: '#b01818', b: 1, x: 640 }];
const MATHBOARD = [{ t: 'MATH 101', y: 90, s: 90, c: '#b01818', b: 1 }, { t: '2 + 2 = ?', y: 330, s: 190, a: 'center', x: 512, b: 1 }, { t: 'Welcome, monkeys!', y: 560, s: 60, c: '#0a7a2a' }];
const ENGBOARD = [{ t: 'ENGINEERING', y: 90, s: 90, c: '#b01818', b: 1 }, { t: 'THRUST > WEIGHT', y: 250, s: 80 }, { t: 'F = m · a', y: 380, s: 90 }, { t: '→ MOON 🍌', y: 520, s: 80, c: '#0a7a2a' }];
const FLIPBOARD = [{ t: 'HUMANS 101', y: 80, s: 88, c: '#b01818', b: 1 }, { t: 'Lesson 1: quantum gravity', y: 190, s: 58 }, { t: 'Gμν + Λgμν = 8πG Tμν', y: 300, s: 64 },
  { t: 'ψ(x,t) = Σ cₙ φₙ e^(-iEₙt/ħ)', y: 410, s: 54 }, { t: 'please keep up', y: 545, s: 66, c: '#0a7a2a', b: 1 }];
const MONKEYBOARD = [{ t: 'MONKEY 101', y: 85, s: 90, c: '#b01818', b: 1 }, { t: 'OOH = hello', y: 220, s: 76 }, { t: 'OOH AAH = thank you', y: 340, s: 76 }, { t: 'EEK EEK = Wi-Fi?', y: 460, s: 76 }, { t: 'repeat after me', y: 570, s: 56, c: '#0a7a2a' }];
const EQBOARD = [{ t: 'FINAL EXAM', y: 90, s: 90, c: '#b01818', b: 1 }, { t: '2 + 2 = ', y: 340, s: 190, x: 120, b: 1 }, { t: '4', y: 340, s: 210, x: 790, c: '#0a7a2a', b: 1 }];

// ---- places ----
function lab(makeStage, board, { dark = false } = {}) {
  const scene = stage(makeStage, 8); depthSun(scene, { at: [0, 0.8, -0.4], size: 4 });
  floorWall(scene, { tint: 0xdfe8ec });
  let B = null; if (board) { B = whiteboard(board); B.position.set(0, 0, -1.0); scene.add(B); }
  const sh = bookshelf({ w: 1.2, h: 2.0, seed: 2 }); sh.position.set(-1.75, 0, -1.4); scene.add(sh);
  const bench = new THREE.Group(); bench.add(bx(1.4, 0.86, 0.56, 0x8a949e, [0, 0.43, 0])); bench.add(bx(1.44, 0.05, 0.6, 0xf2f2f0, [0, 0.885, 0]));
  [0x48c0ff, 0x7aff6a, 0xff5a8a, 0xffd23a].forEach((c, i) => bench.add(cy(0.045, 0.05, 0.16, new THREE.MeshStandardMaterial({ color: c, roughness: 0.1, transparent: true, opacity: 0.75 }), [-0.45 + i * 0.3, 0.99, (i % 2) * 0.1])));
  bench.position.set(1.8, 0, -1.25); scene.add(bench);
  const pl = plant({ seed: 4 }); pl.position.set(-1.0, 0, -1.35); scene.add(pl);
  useSky(scene, W.sky.lebombo, { sunAt: PI - 0.5, strength: dark ? 0.12 : 0.6 });
  if (!dark) windowLight(scene, { from: [2.8, 2.6, 0.8], to: [0, 0.8, -0.6], power: 0.4 });
  return { scene, B };
}
function office(makeStage, { night = false } = {}) {
  const scene = stage(makeStage, 8); depthSun(scene, { at: [0, 0.8, -0.4], size: 4 });
  floorWall(scene, { floor: 'wood_floor_deck', wall: 'plastered_wall_02', tint: 0xd5dbe2, wz: -1.8, fsize: 1.0 });
  // a window with the monkey skyline
  const sky = screenCanvas(1024, 512, (x, w, h) => { const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, night ? '#0b1430' : '#7fb6ff'); gr.addColorStop(1, night ? '#263a6a' : '#ffe2b0'); x.fillStyle = gr; x.fillRect(0, 0, w, h);
    const r = RND(4); for (let i = 0; i < 26; i++) { const bw = 30 + r() * 50, bh = 120 + r() * 300, bx_ = r() * w; x.fillStyle = night ? '#141c34' : '#8a7a6a'; x.fillRect(bx_, h - bh, bw, bh); x.fillStyle = '#ffd88a'; for (let k = 0; k < 20; k++) if (r() > 0.5) x.fillRect(bx_ + 5 + (k % 3) * 9, h - bh + 10 + Math.floor(k / 3) * 22, 5, 9); }
    x.fillStyle = '#f5d33a'; x.beginPath(); x.ellipse(620, 300, 40, 230, 0.25, 0, 7); x.fill(); });
  sky.draw(1); const win = plane(new THREE.MeshBasicMaterial({ map: sky.tex, toneMapped: false }), 3.2, 1.6); win.position.set(0.2, 1.7, -1.79); scene.add(win);
  for (const x of [-1.4, 0.2, 1.8]) scene.add(bx(0.06, 1.7, 0.05, 0x303438, [x, 1.7, -1.77])); scene.add(bx(3.3, 0.06, 0.05, 0x303438, [0.2, 2.52, -1.77])); scene.add(bx(3.3, 0.06, 0.05, 0x303438, [0.2, 0.88, -1.77]));
  const sh = bookshelf({ w: 1.0, h: 2.0, seed: 6 }); sh.position.set(-2.2, 0, -1.55); scene.add(sh); const pl = plant({ seed: 7 }); pl.position.set(2.1, 0, -1.4); scene.add(pl);
  useSky(scene, W.sky.potsdamer_platz, { sunAt: PI - 0.4, strength: night ? 0.15 : 0.6 });
  if (!night) windowLight(scene, { from: [0.4, 2.2, -2.2], to: [0, 0.6, 0.3], power: 0.5 });
  return scene;
}
function zoo(makeStage, { bars = true, signLines = ['HOMO SAPIENS', 'please do not feed after 6 PM'] } = {}) {
  const scene = stage(makeStage, 10); depthSun(scene, { at: [0, 0.8, -0.5], size: 6 });
  const gr = plane(W.surface('aerial_beach_01', { w: 40, h: 40, size: 2.5, tint: 0x8ab070 }), 40, 40); gr.rotation.x = -PI / 2; gr.receiveShadow = true; scene.add(gr);
  const path = plane(W.surface('concrete_floor_02', { w: 14, h: 2.4, size: 1.2 }), 14, 2.4); path.rotation.x = -PI / 2; path.position.set(0, 0.005, 1.1); path.receiveShadow = true; scene.add(path);
  const pen = plane(W.surface('rocky_terrain_02', { w: 8, h: 4, size: 1.5, tint: 0xc8b8a0 }), 8, 4); pen.rotation.x = -PI / 2; pen.position.set(0, 0.006, -2.0); pen.receiveShadow = true; scene.add(pen);
  let S = null; if (bars) { scene.add(barsWall({ w: 6.4, h: 2.7 })); S = sign(signLines, { w: 1.1, h: 0.42, bg: '#2f6a3a', post: 0 }); S.position.set(-1.35, 1.75, 0.05); scene.add(S); }
  const back = rock(2.2, 1); back.position.set(-1.2, 0.3, -3.6); scene.add(back); const b2 = rock(1.6, 2); b2.position.set(1.6, 0.2, -3.3); scene.add(b2);
  [[-3.2, -4.5, 1], [3.4, -4.2, 2], [-4.5, 3.5, 3], [4.2, 3.2, 4], [0.5, -5.5, 5]].forEach(([x, z, s]) => { const t = tree(s); t.position.set(x, 0, z); scene.add(t); });
  useSky(scene, W.sky.kloofendal_48d_partly_cloudy_puresky, { sunAt: 2.3, show: true, blur: 0.02 });
  return { scene, S };
}
function chamber(makeStage) {
  const scene = stage(makeStage, 8); depthSun(scene, { at: [0, 0.8, -0.4], size: 5 });
  floorWall(scene, { floor: 'wood_floor_deck', wall: 'painted_plaster_wall', tint: 0xe8d8b8, wz: -2.4, back: 2.8 });
  const fl = plane(new THREE.MeshStandardMaterial({ map: flagTex(), roughness: 0.8 }), 1.8, 1.2); fl.position.set(0, 2.2, -2.38); scene.add(fl);
  for (const x of [-1.6, 1.6]) scene.add(cy(0.16, 0.18, 3.2, 0xf2ead8, [x, 1.6, -2.2]));
  useSky(scene, W.sky.lebombo, { sunAt: PI - 0.5, strength: 0.5 }); lampLight(scene, { at: [0, 2.8, -1.2], power: 1.2, color: 0xfff0d8 });
  return scene;
}
function whiteRoom(makeStage) {
  const scene = stage(makeStage, 8); depthSun(scene, { at: [0, 0.8, 0], size: 4 });
  floorWall(scene, { floor: 'concrete_floor_02', wall: 'plastered_wall_02', tint: 0xf4f6f8, wz: -1.2 });
  useSky(scene, W.sky.lebombo, { sunAt: PI - 0.5, strength: 0.6 }); lampLight(scene, { at: [0, 2.7, 0.2], power: 1.0, color: 0xf4f8ff });
  return scene;
}
// laptop screens
function drawCode(x, w, h, n) { x.fillStyle = '#10141c'; x.fillRect(0, 0, w, h); x.font = '600 30px Consolas, monospace'; const cols = ['#7ad0ff', '#ffd27a', '#9aff8a', '#ff8ab0', '#e0e0e0'];
  const L = ['def solve(universe):', '  for star in universe:', '    star.fix()', '  return 42', 'class Banana(Fruit):', '  peel = lambda: True', 'while humans.confused:', '  explain(slowly=True)', 'import rocket, moon', 'rocket.launch(to=moon)'];
  for (let i = 0; i < 13; i++) { x.fillStyle = cols[(i + n) % cols.length]; x.fillText(L[(i + n) % L.length], 24, 40 + i * 36); } }
function drawSheet(x, w, h, n) { x.fillStyle = '#f4f6f8'; x.fillRect(0, 0, w, h); x.fillStyle = '#2a7a3a'; x.fillRect(0, 0, w, 50); x.fillStyle = '#fff'; x.font = '900 32px Arial'; x.fillText('Q4 REPORT ✓', 20, 36);
  x.font = '600 26px Arial'; for (let i = 0; i < 12; i++) { x.fillStyle = (i + n) % 3 ? '#203040' : '#d02a2a'; x.fillText(`${(i * 37 + n * 13) % 1000}   ${(i * 91 + n * 7) % 977}   ✓`, 30, 90 + i * 32); } }
function drawUpload(x, w, h, a) {
  x.fillStyle = '#16181d'; x.fillRect(0, 0, w, h); x.fillStyle = '#f5c518'; x.font = '900 34px Arial Black, Arial'; x.textAlign = 'left'; x.fillText('APE VIDEO', 24, 46);
  if (a.mode === 'up') {
    x.fillStyle = '#fff'; x.font = '900 40px Arial'; x.fillText('UPLOADING DOCUMENTARY', 60, 190); x.fillStyle = '#3a3e48'; x.fillRect(60, 240, w - 120, 50); x.fillStyle = '#5ad06a'; x.fillRect(60, 240, (w - 120) * a.p / 100, 50);
    x.fillStyle = '#fff'; x.font = '900 60px Arial'; x.fillText(a.p >= 100 ? 'DONE ✓' : a.p + '%', 60, 380); return; }
  // the published page: thumbnail, title, views
  x.fillStyle = '#e8b890'; x.fillRect(40, 70, w - 80, 230); x.fillStyle = '#d6dde6'; x.fillRect(40, 70, w - 80, 230);
  x.fillStyle = '#f0c8a0'; x.beginPath(); x.arc(250, 185, 70, 0, 7); x.fill(); x.fillStyle = '#4a3020'; x.beginPath(); x.arc(250, 160, 72, PI, 0); x.fill();
  x.fillStyle = '#111'; x.beginPath(); x.arc(225, 190, 8, 0, 7); x.arc(275, 190, 8, 0, 7); x.fill(); x.fillStyle = '#1a1a1a'; x.fillRect(300, 210, 50, 80); x.fillStyle = '#7ad0ff'; x.fillRect(305, 215, 40, 70);
  x.fillStyle = '#d02a2a'; x.font = '900 64px Arial Black, Arial'; x.fillText('SMART??', 420, 210);
  x.fillStyle = '#fff'; x.font = '900 40px Arial'; x.fillText('How Humans Are Surprisingly', 40, 360); x.fillText('Intelligent Animals', 40, 408);
  x.fillStyle = '#aab'; x.font = '700 32px Arial'; x.fillText(a.v.toLocaleString('en-US') + ' views  ·  🍌 ' + Math.round(a.v / 37).toLocaleString('en-US'), 40, 462);
}

// ============ 1a: HOOK. What would happen if monkeys suddenly (the chimp at the whiteboard, writing genius maths, the scientist gaping) ============
function s1a({ makeStage }) {
  const { scene, B } = lab(makeStage, HOOKBOARD);
  const P = CH(scene, 'prof', [-0.5, 0, -0.74], 2.04, { seed: 1 });
  const D = person(scene, 'doc', 2, [0.55, 0, 0.12], -1.2); take(D, 'r', 'pen');
  const pf = cface(P, [{ at: 0, do: 'write', look: HOOKCAM }]), df = faceAt(D, 'Idle_Loop');
  const c = camN(34);
  return { scene, camera: c, update(t, T) {
    B.write(0.3 + 0.7 * clamp(t / 2.1));
    P.play(t, [{ at: 0, do: 'write', mood: 'smug', look: HOOKCAM }, { at: 1.3, do: 'write', mood: 'grin', look: HOOKCAM }]);
    D.play(t, [{ at: 0, do: 'disbelief', face: 'shock', look: P.face }, { at: 0.9, do: 'handsOnHead', face: 'disbelief', look: B.face }], { mood: 'awe', T });
    D.M.pose('Idle_Loop', t);
    const m = moves.reframe(t, { target: pf, every: 0.7, angles: [
      { dir: [1, 0.12, 0.35], dist: 0.9 }, { dir: [0.45, 0.1, 1], dist: 2.2, target: [-0.25, 1.22, -0.75] }, { dir: [-0.6, 0.05, 0.8], dist: 0.85, target: df }] });
    move(c, m); return { dof: m.dof };
  } };
}
// ============ 1b: had a higher IQ than humans? (IQ counters: the chimp's shoots to 200, the human's stays at 100) ============
function s1b({ makeStage }) {
  const { scene, B } = lab(makeStage, HOOKBOARD);
  const P = CH(scene, 'prof', [-0.38, 0, -0.35], 0.3, { seed: 1 });
  const D = person(scene, 'doc', 2, [0.45, 0, -0.3], -0.35); take(D, 'r', 'pen');
  const pf = cface(P, [{ at: 0, do: 'cross' }]), df = faceAt(D, 'Idle_Loop');
  const cP = counter(n => 'IQ ' + n, { w: 0.7, h: 0.22, fg: '#7dff8a' }); cP.position.set(pf[0], pf[1] + 0.4, pf[2] + 0.1); scene.add(cP);
  const cD = counter(n => 'IQ ' + n, { w: 0.7, h: 0.22, fg: '#ffb0a0' }); cD.position.set(df[0], df[1] + 0.33, df[2] + 0.1); scene.add(cD);
  const c = camN(38);
  return { scene, camera: c, update(t, T) {
    B.write(1);
    const k = easeOut(range(t, 0.15, 1.5)); cP.set(Math.round(100 + 100 * k)); cD.set(t < 1.7 ? 100 : 100 - Math.min(3, Math.floor((t - 1.7) * 5)));
    cP.scale.setScalar(1 + 0.18 * Math.sin(range(t, 1.45, 1.85) * PI));
    P.play(t, [{ at: 0, do: 'idle', mood: 'proud', look: CAMPOS }, { at: 0.6, do: 'cross', mood: 'smug', look: CAMPOS }, { at: 1.7, do: 'point', mood: 'grin', look: D.face }]);
    D.play(t, [{ at: 0, do: 'rubNeck', face: 'confused', look: cP }, { at: 1.2, do: 'deflate', face: 'sad', look: cD }], { mood: 'sad', T });
    D.M.pose('Idle_Loop', t);
    seg(c, t, [[0, u => ({ pos: [0.05, 1.45, 2.9 - 0.15 * u], look: [0.03, 1.45, -0.3], fov: 38 })],
      [0.95, u => ({ pos: add(pf, [0.25, 0.0, 1.45 - 0.1 * u]), look: add(pf, [0, 0.09, 0]), fov: 36 })],
      [1.75, u => ({ pos: [0.3, 1.5, 2.2 - 0.1 * u], look: [0.15, 1.45, -0.3], fov: 38 })]]);
    return {};
  } };
}
// ============ 2: At first, humans would probably be excited. ============
function s2({ makeStage }) {
  const { scene } = lab(makeStage, MATHBOARD);
  const P = CH(scene, 'prof', [0, 0, -0.45], 0, { seed: 1 });
  const A = person(scene, 'anna', 3, [-0.62, 0, -0.2], 0.55), K = person(scene, 'ken', 4, [0.62, 0, -0.15], -0.5);
  const cf = confetti(scene, { at: [0, 2.5, -0.3], spread: [1.8, 1.0], seed: 5 });
  const c = camN(38);
  return { scene, camera: c, update(t, T) {
    cf.update(t);
    P.play(t, [{ at: 0, do: 'wave', mood: 'happy', look: CAMPOS }, { at: 1.3, do: 'shrug', mood: 'grin', look: K.face }]);
    A.play(t, [{ at: 0, do: 'cheer', face: 'glee', look: P.face }, { at: 1.2, do: 'clap', face: 'laugh', look: K.face }], { mood: 'joy', T }); A.M.pose('Idle_Loop', t);
    K.play(t, [{ at: 0, do: 'pump', face: 'grin', look: P.face }, { at: 1.0, do: 'laughBend', face: 'laugh', look: A.face }], { mood: 'joy', T }); K.M.pose('Idle_Loop', t + 1);
    follow(c, t, tt => ({ pos: [0.35 - 0.12 * tt, 1.5, 3.2 - 0.15 * tt], look: [0, 1.32, -0.35] }), { rig: 'handheld' });
    return {};
  } };
}
// ============ 3a: Scientists would teach monkeys mathematics, ============
function s3a({ makeStage }) {
  const { scene, B } = lab(makeStage, MATHBOARD);
  const dk = schoolDesk(); dk.position.set(0, 0, 0.1); scene.add(dk);
  const P = CH(scene, 'prof', [0, 0.01, 0.68], PI, { seed: 1 });
  const D = person(scene, 'doc', 2, [0.58, 0, -0.7], -0.3); take(D, 'r', 'pen');
  const pf = cface(P, [{ at: 0, do: 'idle', legs: 'sit' }]);
  const c = camN(36);
  return { scene, camera: c, update(t, T) {
    P.play(t, [{ at: 0, do: 'idle', legs: 'sit', mood: 'confused', look: B.face }, { at: 1.0, do: 'lift', legs: 'sit', mood: 'excited', look: D.face }]);
    D.play(t, [{ at: 0, do: 'pointAt', opt: { to: V(-0.2, 1.4, -1) }, face: 'happy', look: P.face }, { at: 1.3, do: 'explain', face: 'proud', look: P.face }], { mood: 'joy', T });
    D.M.pose('Idle_Talking_Loop', t);
    seg(c, t, [[0, u => ({ pos: [0.5, 1.5, 2.1 - 0.12 * u], look: [0.12, 1.3, -0.8], fov: 36 })],
      [1.25, u => ({ pos: add(pf, [-0.3, 0.05, -0.95 + 0.08 * u]), look: add(pf, [0, 0.03, 0]), fov: 36 })]]);
    return {};
  } };
}
// ============ 3b: programming, ============
function s3b({ makeStage }) {
  const { scene } = lab(makeStage, MATHBOARD);
  const dk = schoolDesk(); dk.position.set(0, 0, 0.1); scene.add(dk);
  const L = laptop(drawCode); L.position.set(0, 0.637, 0.12); scene.add(L);
  const P = CH(scene, 'prof', [0, 0.01, 0.68], PI, { seed: 1 });
  const c = camN(34);
  return { scene, camera: c, update(t) {
    L.show(Math.floor(t * 14));
    P.play(t, [{ at: 0, do: 'type', legs: 'sit', mood: 'excited', look: [0, 0.8, 0.05] }]);
    follow(c, t, tt => ({ pos: [0.5 - 0.08 * tt, 1.5, 1.4 - 0.12 * tt], look: [0.0, 0.82, 0.1] }), { rig: 'handheld' });
    return {};
  } };
}
// ============ 3c: and engineering. ============
function s3c({ makeStage }) {
  const { scene, B } = lab(makeStage, ENGBOARD);
  const P = CH(scene, 'prof', [-0.15, 0, -0.35], 0.15, { seed: 1 });
  const rk = rocket(); P.hold('r', rk, [0, -0.06, 0.03], [PI, 0, 0]);
  const A = person(scene, 'anna', 3, [0.62, 0, -0.15], -0.6);
  const c = camN(36);
  return { scene, camera: c, update(t, T) {
    P.play(t, [{ at: 0, do: 'lift', mood: 'grin', look: rk }, { at: 0.75, do: 'lift', mood: 'proud', look: CAMPOS }]);
    A.play(t, [{ at: 0, do: 'clap', face: 'happy', look: rk }], { mood: 'joy', T }); A.M.pose('Idle_Loop', t);
    follow(c, t, tt => ({ pos: [0.25, 0.85 + 0.1 * tt, 2.3 - 0.25 * tt], look: [0.12, 1.4, -0.35] }), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 4a: But within months, (calendar flips, the chimp keeps writing) ============
function s4a({ makeStage }) {
  const { scene, B } = lab(makeStage, HOOKBOARD);
  const cal = calendarFlip([1, 2, 3, 4, 5, 6].map(i => `${i}\nMONTH${i > 1 ? 'S' : ''}`)); cal.position.set(1.25, 1.85, -1.57); scene.add(cal);
  const P = CH(scene, 'prof', [-0.4, 0, -0.5], PI - 0.8, { seed: 1 });
  const c = camN(36);
  return { scene, camera: c, update(t) {
    cal.at(t / 0.28); B.write(clamp(t / 1.8));
    P.play(t, [{ at: 0, do: 'write', mood: 'smug', look: B.face }, { at: 1.2, do: 'write', mood: 'grin', look: CAMPOS }]);
    follow(c, t, tt => { const k = easeInOut(range(tt, 0.8, 1.6)); return { pos: [0.95 - 0.25 * k, 1.75 - 0.1 * k, 0.2 + 1.1 * k], look: [0.9 - 1.0 * k, 1.75 - 0.4 * k, -1.4 + 0.3 * k] }; }, { rig: 'steadicam' });
    return {};
  } };
}
// ============ 4b: the monkeys would start teaching the scientists. (roles flipped: chimp at the board, scientists at school desks) ============
function s4b({ makeStage }) {
  const { scene, B } = lab(makeStage, FLIPBOARD);
  const P = CH(scene, 'prof', [-0.6, 0, -0.55], 0.6, { seed: 1 });
  const d1 = schoolDesk(); d1.position.set(-0.1, 0, 0.3); scene.add(d1); const d2 = schoolDesk(); d2.position.set(0.8, 0, 0.3); scene.add(d2);
  const D = person(scene, 'doc', 2, [-0.1, 0, 0.88], PI), A = person(scene, 'anna', 3, [0.8, 0, 0.88], PI); take(D, 'r', 'pen');
  const c = camN(36);
  return { scene, camera: c, update(t, T) {
    P.play(t, [{ at: 0, do: 'point', mood: 'smug', look: B.face, talk: true }, { at: 1.0, do: 'explain', mood: 'proud', look: D.face, talk: true }]);
    D.play(t, [{ at: 0, do: 'think', face: 'confused', look: B.face }, { at: 1.1, do: 'faceRub', face: 'worried', look: P.face }], { mood: 'tired', T }); D.M.pose('Sitting_Idle_Loop', t);
    A.play(t, [{ at: 0, do: 'rubNeck', face: 'worried', look: B.face }, { at: 1.2, do: 'sitSlump', face: 'disbelief', look: P.face }], { mood: 'sad', T }); A.M.pose('Sitting_Idle_Loop', t + 1);
    seg(c, t, [[0, u => ({ pos: [1.35, 1.65, 2.3 - 0.1 * u], look: [-0.3, 1.25, -0.6], fov: 38 })],
      [1.0, u => ({ pos: [0.35 - 0.05 * u, 1.45, -0.9], look: [0.35, 0.95, 0.9], fov: 44 })]]);
    return {};
  } };
}
// ============ 5a: They would develop advanced technology, ============
function s5a({ makeStage }) {
  const { scene } = lab(makeStage, null, { dark: true });
  const H = hologram(); H.position.set(0.25, 0.78, -0.35); scene.add(H); scene.add(cy(0.3, 0.34, 0.78, M(0x30343c, 0.3, { metalness: 0.7 }), [0.25, 0.39, -0.35], 32));
  const gl = new THREE.PointLight(0x48e0ff, 2.2, 3, 1.5); gl.position.set(0.25, 1.3, -0.2); scene.add(gl);
  const P = CH(scene, 'prof', [-0.4, 0, 0.0], 1.0, { seed: 1 });
  const S2 = CH(scene, 'scientist', [0.95, 0, -0.75], -0.9, { seed: 4 });
  const c = camN(36);
  return { scene, camera: c, update(t) {
    H.update(t);
    P.play(t, [{ at: 0, do: 'present', mood: 'proud', look: [0.25, 1.25, -0.35] }, { at: 1.1, do: 'explain', mood: 'grin', look: CAMPOS }]);
    S2.play(t, [{ at: 0, do: 'think', mood: 'happy', look: [0.25, 1.25, -0.35] }]);
    follow(c, t, tt => { const a = 0.35 - 0.12 * tt; return { pos: [0.1 + 2.2 * Math.sin(a), 1.5, -0.15 + 2.2 * Math.cos(a)], look: [-0.15, 1.15, -0.2] }; }, { rig: 'steadicam' });
    return {};
  } };
}
// ============ 5b: build their own cities, ============
function s5b({ makeStage }) {
  const scene = stage(makeStage, 12); depthSun(scene, { at: [0.8, 0.5, 3.6], size: 4 });
  const gr = plane(W.surface('concrete_floor_02', { w: 80, h: 80, size: 2.5 }), 80, 80); gr.rotation.x = -PI / 2; gr.receiveShadow = true; scene.add(gr);
  const city = monkeyCity({ seed: 5 }); scene.add(city);
  const rail = bx(3, 0.06, 0.06, M(0xb0b4bc, 0.3, { metalness: 0.8 }), [0.6, 1.0, 3.1]); scene.add(rail); for (let i = 0; i < 6; i++) scene.add(cy(0.02, 0.02, 1.0, 0xb0b4bc, [-0.8 + i * 0.55, 0.5, 3.1]));
  const P = CH(scene, 'prof', [0.75, 0, 3.55], 2.6, { seed: 1 });
  useSky(scene, W.sky.venice_sunset, { sunAt: 0.4, show: true, blur: 0.0 });
  const c = camN(40);
  return { scene, camera: c, update(t) {
    city.update(t);
    P.play(t, [{ at: 0, do: 'cross', mood: 'proud', look: [0, 6, -9] }]);
    follow(c, t, tt => ({ pos: [1.4 - 0.2 * tt, 1.0 + 0.6 * tt, 6.0 + 0.4 * tt], look: [0.2, 2.6 + 1.2 * tt, -6] }), { rig: 'heavy' });
    return {};
  } };
}
// ============ 5c: and establish their own government. (the monkey senate votes) ============
function s5c({ makeStage }) {
  const scene = chamber(makeStage);
  const pod = podium('MONKEY SENATE'); pod.position.set(0, 0, -1.55); scene.add(pod);
  const Pr = CH(scene, 'president', [0, 0.25, -1.95], 0, { seed: 7 }); scene.add(bx(0.6, 0.25, 0.5, 0x5a3420, [0, 0.125, -1.95]));
  const S = []; for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) S.push(CH(scene, 'suit', [-1.05 + i * 0.7 + r * 0.3, 0, 0.3 + r * 0.95], PI + (i - 1.5) * 0.08, { seed: 20 + r * 4 + i }));
  const votes = counter(n => `YES: ${n}`, { w: 0.9, h: 0.25, fg: '#7dff8a' }); votes.position.set(0, 2.45, -1.6); scene.add(votes);
  const c = camN(38);
  return { scene, camera: c, update(t) {
    Pr.play(t, [{ at: 0, do: 'explain', mood: 'proud', look: [0, 1.2, 1], talk: true }, { at: 1.1, do: 'point', mood: 'grin', look: [0, 1.2, 1] }]);
    S.forEach((s, i) => s.play(t, [{ at: 0, do: 'idle', mood: 'neutral', look: Pr.face }, { at: 0.9 + i * 0.07, do: 'lift', mood: i % 2 ? 'happy' : 'proud', look: Pr.face }]));
    votes.set(Math.min(8, Math.max(0, Math.floor((t - 0.9) / 0.07) + 1)));
    seg(c, t, [[0, u => ({ pos: [0.5, 1.6, 3.6 - 0.15 * u], look: [0, 1.4, -1.6], fov: 38 })],
      [1.15, u => ({ pos: [-0.9, 1.65, -1.0], look: [0.3 + 0.1 * u, 1.15, 0.8], fov: 40 })]]);
    return {};
  } };
}
// ============ 6a: Eventually, monkeys would become CEOs, ============
function s6a({ makeStage }) {
  const scene = office(makeStage);
  const dk = desk({ w: 1.6, d: 0.8, h: 0.75 }); dk.position.set(0, 0, -0.55); scene.add(dk);
  const ch = chair({ color: 0x1a1a1a }); ch.position.set(0, 0, -1.08); scene.add(ch);
  const P = CH(scene, 'suit', [0, 0.02, -1.02], 0, { seed: 3 });
  const np = textPlane('CEO', { w: 0.34, h: 0.1, bg: '#2a2010', fg: '#f5d070', font: '900 120px Georgia', px: 384 }); np.position.set(0.25, 0.85, -0.19); np.rotation.x = -0.25; scene.add(np);
  const bb = bananaBunch(5, 1.2); bb.position.set(-0.45, 0.83, -0.45); scene.add(bb);
  const Ma = person(scene, 'maya', 5, [0.75, 0, 0.05], -0.9); take(Ma, 'r', 'mug');
  const c = camN(38);
  return { scene, camera: c, update(t, T) {
    P.play(t, [{ at: 0, do: 'cross', legs: 'sit', mood: 'smug', look: CAMPOS }, { at: 1.4, do: 'present', legs: 'sit', mood: 'proud', look: Ma.face }]);
    Ma.play(t, [{ at: 0, do: 'bow', face: 'worried', look: P.face }, { at: 1.5, do: 'stand', face: 'scared', look: 'down' }], { mood: 'fear', T }); Ma.M.pose('Idle_Loop', t);
    follow(c, t, tt => ({ pos: [0.2, 1.4, 2.4 - 0.25 * tt], look: [0.1, 1.1, -0.8] }), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 6b: doctors, ============
function s6b({ makeStage }) {
  const scene = whiteRoom(makeStage);
  scene.add(bx(1.8, 0.7, 0.7, 0xd8e8e6, [0.6, 0.35, -0.75])); scene.add(bx(1.8, 0.08, 0.7, 0x3aa6a0, [0.6, 0.74, -0.75]));
  const K = person(scene, 'ken', 4, [0.35, 0, -0.1], -0.55);
  scene.add(bx(0.5, 0.28, 0.4, 0x8a949e, [-0.32, 0.14, 0.15]));
  const P = CH(scene, 'doctor', [-0.32, 0.28, 0.15], 1.6, { seed: 8 });
  const c = camN(36);
  return { scene, camera: c, update(t, T) {
    P.play(t, [{ at: 0, do: 'present', mood: 'confused', look: K.face }]);
    K.play(t, [{ at: 0, do: 'wring', face: 'worried', look: P.face }], { mood: 'fear', T }); K.M.pose('Idle_Loop', t);
    follow(c, t, tt => ({ pos: [0.1, 1.45, 2.0 - 0.1 * tt], look: [0.0, 1.35, -0.2] }), { rig: 'handheld' });
    return {};
  } };
}
// ============ 6c: and presidents. ============
function s6c({ makeStage }) {
  const scene = stage(makeStage, 12); depthSun(scene, { at: [0, 0.8, -0.5], size: 4 });
  const gr = plane(W.surface('concrete_floor_02', { w: 80, h: 80, size: 2.5 }), 80, 80); gr.rotation.x = -PI / 2; gr.receiveShadow = true; scene.add(gr);
  const city = monkeyCity({ seed: 9, n: 30 }); city.position.z = -4; scene.add(city);
  const pod = podium('PRESIDENT'); pod.position.set(0, 0, -0.3); scene.add(pod);
  const P = CH(scene, 'president', [0, 0.25, -0.75], 0, { seed: 7 }); scene.add(bx(0.6, 0.25, 0.5, 0x5a3420, [0, 0.125, -0.75]));
  for (const x of [-0.9, 0.9]) { scene.add(cy(0.02, 0.02, 2.4, 0xd0d0d0, [x, 1.2, -0.9])); const f = plane(new THREE.MeshStandardMaterial({ map: flagTex(), side: THREE.DoubleSide }), 0.6, 0.4); f.position.set(x + 0.3, 2.2, -0.9); scene.add(f); }
  useSky(scene, W.sky.kloofendal_48d_partly_cloudy_puresky, { sunAt: 2.6, show: true, blur: 0.02 });
  const c = camN(36);
  return { scene, camera: c, update(t) {
    city.update(t);
    P.play(t, [{ at: 0, do: 'wave', mood: 'grin', look: CAMPOS }, { at: 0.8, do: 'cheer', mood: 'excited', look: [0, 1.6, 3] }]);
    follow(c, t, tt => ({ pos: [0.3, 0.95 + 0.1 * tt, 2.1 - 0.25 * tt], look: [0, 1.5, -0.8] }), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 7a: Humans would start losing their jobs (carrying their boxes out; the CEO waves bye) ============
function s7a({ makeStage }) {
  const scene = office(makeStage);
  const K = person(scene, 'ken', 4, [-0.4, 0, 0], 0), Ma = person(scene, 'maya', 5, [0.4, 0, 0], 0);
  const bK = box3('MY STUFF', { s: 0.42 }), bM = box3('', { s: 0.42 }); scene.add(bK, bM);
  const P = CH(scene, 'suit', [0.1, 0, -1.3], 0, { seed: 3 });
  const z = tt => -0.9 + 0.9 * tt;
  const c = camN(38);
  return { scene, camera: c, update(t, T) {
    K.root.position.z = z(t); Ma.root.position.z = z(t) - 0.25;
    bK.position.set(-0.4, 0.92, z(t) + 0.3); bM.position.set(0.4, 0.92, z(t) + 0.05);
    K.play(t, [{ at: 0, do: 'stand', face: 'sad', look: 'down', armL: { to: { obj: bK, off: [0.21, 0.16, 0] } }, armR: { to: { obj: bK, off: [-0.21, 0.16, 0] } } }], { mood: 'sad', T }); K.M.pose('Walk_Loop', t);
    Ma.play(t, [{ at: 0, do: 'stand', face: 'grief', look: 'down', armL: { to: { obj: bM, off: [0.21, 0.16, 0] } }, armR: { to: { obj: bM, off: [-0.21, 0.16, 0] } } }], { mood: 'sad', T }); Ma.M.pose('Walk_Loop', t + 0.4);
    P.play(t, [{ at: 0, do: 'wave', mood: 'smug', look: [0, 1.4, z(t)] }]);
    follow(c, t, tt => ({ pos: [0.15, 1.6, z(tt) + 2.4], look: [0, 1.3, z(tt) - 0.4] }), { rig: 'handheld' });
    return {};
  } };
}
// ============ 7b: because monkeys could work faster (three laptops at once; the human can't keep up) ============
function s7b({ makeStage }) {
  const scene = office(makeStage);
  const dk = desk({ w: 1.9, d: 0.7, h: 0.75 }); dk.position.set(0, 0, -0.45); scene.add(dk);
  const Ls = [-0.42, 0, 0.42].map((x, i) => { const l = laptop(i === 1 ? drawCode : drawSheet); l.position.set(x * 1.05, 0.79, -0.35); l.rotation.y = PI - x * 0.6; scene.add(l); return l; });
  const ch = chair({ color: 0x1a1a1a }); ch.position.set(0, 0, -1.0); scene.add(ch);
  const P = CH(scene, 'suit', [0, 0.02, -0.95], 0, { seed: 3 });
  const J = person(scene, 'joe', 6, [1.15, 0, -0.55], -0.5); scene.add(chair({ color: 0x3a3a3a })); scene.children[scene.children.length - 1].position.set(1.15, 0, -0.55);
  const done = counter(n => `TASKS DONE: ${n.toLocaleString('en-US')}`, { w: 0.5, h: 0.08, fg: '#7dff8a' }); done.position.set(0.2, 1.8, -0.5); scene.add(done);
  const c = camN(38);
  return { scene, camera: c, update(t, T) {
    Ls.forEach((l, i) => l.show(Math.floor(t * 20) + i * 3)); done.set(Math.round(9999 * easeOut(range(t, 0.1, 1.9))));
    P.play(t, [{ at: 0, do: (u, tt) => ({ ...{ ch: [0.15, 0.4 * Math.sin(tt * 6), 0], hd: [0.15, 0.5 * Math.sin(tt * 6), 0], lSh: [-0.95, 0.3 * Math.sin(tt * 6), -0.15], lEl: -0.85 + 0.15 * Math.sin(tt * 37), rSh: [-0.95, 0.3 * Math.sin(tt * 6), 0.15], rEl: -0.85 + 0.15 * Math.sin(tt * 33), lH: 0.4, rH: 0.4 } }), legs: 'sit', mood: 'excited' }]);
    J.play(t, [{ at: 0, do: 'sitHeadInHands', face: 'grief', look: 'down' }], { mood: 'sad', T }); J.M.pose('Sitting_Idle_Loop', t);
    follow(c, t, tt => ({ pos: [0.35, 1.5, 1.9 - 0.2 * tt], look: [0.2, 1.2, -0.6] }), { rig: 'handheld' });
    return {};
  } };
}
// ============ 7c: and were willing to accept bananas as payment. ============
function s7c({ makeStage }) {
  const scene = office(makeStage);
  const dk = desk({ w: 1.4, d: 0.7, h: 0.75 }); dk.position.set(0, 0, -0.6); scene.add(dk);
  const sg = sign(['PAYROLL'], { w: 1.0, h: 0.28, bg: '#1f2a44', fg: '#f5d070', post: 0 }); sg.position.set(-0.9, 2.2, -1.75); scene.add(sg);
  const HR = CH(scene, 'suit', [0, 0, -1.15], 0, { seed: 11 });
  const pile = bananaPile(26, 3); scene.add(pile);
  const Wk = CH(scene, 'worker', [0.05, 0, 0.1], PI, { seed: 12 });
  const sal = counter(() => 'SALARY: 3 BANANAS', { w: 1.2, h: 0.18, fg: '#ffe14d' }); sal.position.set(0, 1.85, -0.6); scene.add(sal);
  const J = person(scene, 'joe', 6, [-0.95, 0, -0.1], 0.7);
  const c = camN(38);
  return { scene, camera: c, update(t, T) {
    const k = easeOut(range(t, 0.3, 1.0)); pile.position.set(0, 0.79, -0.75 + 0.45 * k);
    sal.visible = t > 1.0; sal.scale.setScalar(1 + 0.2 * Math.sin(range(t, 1.0, 1.3) * PI));
    HR.play(t, [{ at: 0, do: 'present', mood: 'happy', look: Wk.face }]);
    Wk.play(t, [{ at: 0, do: 'idle', mood: 'neutral', look: pile }, { at: 1.0, do: 'hoot', mood: 'excited', look: pile }]);
    J.play(t, [{ at: 0, do: 'stand', face: 'confused', look: pile }, { at: 1.2, do: 'disbelief', face: 'disbelief', look: Wk.face }], { mood: 'sad', T }); J.M.pose('Idle_Loop', t);
    seg(c, t, [[0, u => ({ pos: [1.1, 1.55, 1.6 - 0.1 * u], look: [-0.1, 1.05, -0.6], fov: 38 })],
      [1.3, u => ({ pos: [1.2, 1.4, 0.75 - 0.08 * u], look: [-0.05, 1.05, -0.35], fov: 38 })]]);
    return {};
  } };
}
// ============ 8: Soon, monkeys would start studying human behavior. (one-way glass) ============
function s8({ makeStage }) {
  const scene = whiteRoom(makeStage);
  const glass = plane(new THREE.MeshStandardMaterial({ color: 0xa8c8e0, transparent: true, opacity: 0.12, roughness: 0.05, side: THREE.DoubleSide }), 4, 2.2); glass.position.set(0, 1.25, 0.15); glass.userData.noShadow = true; scene.add(glass);
  scene.add(bx(4, 0.15, 0.12, 0x5a6068, [0, 0.07, 0.15])); scene.add(bx(4, 0.1, 0.12, 0x5a6068, [0, 2.38, 0.15]));
  const J = person(scene, 'joe', 6, [0.1, 0, -0.65], 0); const jc = chair({ color: 0xc0c4ca }); jc.position.set(0.1, 0, -0.65); scene.add(jc);
  const ph = take(J, 'r', 'phone');
  const P = CH(scene, 'prof', [-0.35, 0, 0.75], PI + 0.15, { seed: 1 }), S2 = CH(scene, 'scientist', [0.4, 0, 0.7], PI - 0.15, { seed: 4 });
  const cb = clipboard(['SUBJECT #1', 'HUMAN', 'stares at', 'rectangle']); S2.hold('l', cb, [0, -0.08, 0.06], [-PI / 2 + 0.4, 0, PI]);
  const jf = faceAt(J, 'Sitting_Idle_Loop');
  const c = camN(36);
  return { scene, camera: c, update(t, T) {
    J.play(t, [{ at: 0, do: 'relaxed', face: 'dreamy', look: 'down', armR: { tip: V(jf[0] + 0.03, jf[1] - 0.36, jf[2] + 0.16) } }, { at: 1.7, do: 'relaxed', face: 'laugh', look: 'down', armR: { tip: V(jf[0] + 0.03, jf[1] - 0.35, jf[2] + 0.16) } }], { mood: 'calm', T });
    J.M.pose('Sitting_Idle_Loop', t);
    P.play(t, [{ at: 0, do: 'think', mood: 'confused', look: J.face }, { at: 1.8, do: 'point', mood: 'shock', look: J.face }]);
    S2.play(t, [{ at: 0, do: 'write', mood: 'neutral', look: J.face }, { at: 1.6, do: 'write', mood: 'confused', look: cb }]);
    seg(c, t, [[0, u => ({ pos: [0.05, 1.55, 2.0 - 0.1 * u], look: [0.05, 1.05, -0.9], fov: 38 })],
      [1.6, u => ({ pos: [0.05, 1.25, -0.35 + 0.05 * u], look: [0.0, 1.15, 0.8], fov: 38 })]]);
    return {};
  } };
}
// three humans on chairs, staring at phones (used by 9a, 9b)
function phoneRow(scene) {
  const H = [['anna', 3, -0.75], ['ken', 4, 0], ['joe', 6, 0.75]].map(([w, s, x]) => { const p = person(scene, w, s, [x, 0, -0.5], 0); const ch = chair({ color: 0xc0c4ca }); ch.position.set(x, 0, -0.5); scene.add(ch); take(p, 'r', 'phone'); p.f = faceAt(p, 'Sitting_Idle_Loop'); return p; });
  const glow = H.map(p => { const l = new THREE.PointLight(0x7ab8ff, 0.6, 0.8, 2); l.position.set(p.f[0], p.f[1] - 0.15, p.f[2] + 0.25); scene.add(l); return l; });
  return { H, play: (t, T, faces = ['dreamy', 'neutral', 'sleepy']) => H.forEach((p, i) => { p.play(t, [{ at: 0, do: 'relaxed', face: faces[i], look: 'down', armR: { tip: V(p.f[0] + 0.03, p.f[1] - 0.36, p.f[2] + 0.16) } }], { mood: 'tired', T }); p.M.pose('Sitting_Idle_Loop', t + i); }) };
}
// ============ 9a: They would conduct experiments to understand why humans spend ============
function s9a({ makeStage }) {
  const scene = whiteRoom(makeStage);
  const R_ = phoneRow(scene);
  const P = CH(scene, 'prof', [0.05, 0, 0.45], PI, { seed: 1 });
  const S2 = CH(scene, 'scientist', [1.45, 0, 0.1], -1.2, { seed: 4 }); const cb = clipboard(['TEST #12', 'wave hand', 'in face:', 'NO REACTION']); S2.hold('l', cb, [0, -0.08, 0.06], [-PI / 2 + 0.4, 0, PI]);
  const c = camN(38);
  return { scene, camera: c, update(t, T) {
    R_.play(t, T);
    P.play(t, [{ at: 0, do: 'wave', mood: 'confused', look: R_.H[1].face }, { at: 1.7, do: 'shrug', mood: 'confused', look: CAMPOS }]);
    S2.play(t, [{ at: 0, do: 'write', mood: 'neutral', look: R_.H[2].face }]);
    follow(c, t, tt => ({ pos: [1.7 - 0.2 * tt, 1.55, 2.8 - 0.15 * tt], look: [-0.1, 1.0, -0.3] }), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 9b: eight hours a day (clock spins to 8 HOURS over a face lit by the phone) ============
function s9b({ makeStage }) {
  const scene = whiteRoom(makeStage);
  const R_ = phoneRow(scene); const f = R_.H[0].f;
  const ck = clockProp(); ck.scale.setScalar(0.4); ck.position.set(f[0] + 0.3, f[1] + 0.17, f[2] + 0.05); scene.add(ck);
  const hrs = counter(n => `${n} HOURS`, { w: 0.3, h: 0.085, fg: '#ffffff' }); hrs.position.set(f[0] + 0.19, f[1] - 0.04, f[2] + 0.06); scene.add(hrs);
  const c = camN(34);
  return { scene, camera: c, update(t, T) {
    R_.play(t, T, ['sleepy', 'neutral', 'dreamy']);
    const h = 8 * easeInOut(range(t, 0.1, 1.5)); ck.set(h); hrs.set(Math.floor(h + 0.001));
    follow(c, t, tt => ({ pos: add(f, [0.3, 0.02, 1.3 - 0.12 * tt]), look: add(f, [0.15, 0.03, 0]) }), { rig: 'handheld' });
    return {};
  } };
}
// ============ 9c: staring at rectangular screens. (the chimp scientist turns a phone over, baffled) ============
function s9c({ makeStage }) {
  const scene = whiteRoom(makeStage);
  const R_ = phoneRow(scene);
  const P = CH(scene, 'prof', [0.3, 0, 0.7], 0.1, { seed: 1 });
  const ph = phoneBox(); P.hold('r', ph, [0, -0.08, 0.03], [PI, 0, 0]);
  const pf = cface(P, [{ at: 0, do: 'phone' }]);
  const c = camN(34);
  return { scene, camera: c, update(t, T) {
    R_.play(t, T);
    ph.rotation.set(PI, t * 2.4, 0);
    P.play(t, [{ at: 0, do: 'phone', mood: 'confused', look: ph }, { at: 1.2, do: 'phone', mood: 'shock', look: ph }]);
    follow(c, t, tt => ({ pos: add(pf, [0.2, -0.05, 1.3 - 0.12 * tt]), look: add(pf, [0.05, -0.15, 0]) }), { rig: 'handheld' });
    return {};
  } };
}
// ============ 10a: Eventually, monkeys would build zoos (the gate: HUMAN ZOO, families of chimps walk in) ============
function s10a({ makeStage }) {
  const { scene } = zoo(makeStage, { bars: false });
  const arch = new THREE.Group(); for (const x of [-1.0, 1.0]) arch.add(bx(0.3, 3.0, 0.3, 0x8a6a4a, [x, 1.5, 0])); arch.add(bx(2.3, 0.55, 0.3, 0x5a3a22, [0, 3.2, 0]));
  const tx = textPlane('HUMAN ZOO', { w: 1.9, h: 0.42, bg: '#5a3a22', fg: '#f5d33a', px: 1024 }); tx.position.set(0, 3.2, 0.16); arch.add(tx);
  const tx2 = tx.clone(); tx2.position.z = -0.16; tx2.rotation.y = PI; arch.add(tx2); arch.position.z = -1.5; scene.add(shadowAll(arch)); tx.castShadow = tx2.castShadow = false;
  const kinds = ['tourist', 'mom', 'kid', 'plain', 'suit'], xs = [-0.7, -0.2, 0.15, 0.55, 0.95];
  const Cs = kinds.map((k, i) => CH(scene, k, [xs[i], 0, -3], 0, { seed: 30 + i, scale: k === 'kid' ? 0.62 : 1 }));
  const c = camN(40);
  return { scene, camera: c, update(t) {
    Cs.forEach((ch, i) => { ch.position.z = -3.4 + i * 0.15 + 0.85 * t; ch.play(t + i * 0.13, [{ at: 0, legs: 'walk', mood: i % 2 ? 'excited' : 'happy', look: [0, 2.2, 1] }]); });
    follow(c, t, tt => { const k = easeInOut(range(tt, 0, 1.6)); return { pos: [0.3, 3.6 - 2.2 * k, 3.2 - 0.6 * k], look: [0, 3.1 - 1.9 * k, -1.5] }; }, { rig: 'heavy' });
    return {};
  } };
}
// ============ 10b: where humans became the main attraction. ============
function s10b({ makeStage }) {
  const { scene, S } = zoo(makeStage);
  const sr = rock(0.8, 3); sr.position.set(0.35, 0.15, -1.3); scene.add(sr);
  const K = person(scene, 'ken', 4, [0.35, 0.25, -1.25], 0.2); const A = person(scene, 'anna', 3, [-0.55, 0, -1.0], 0.3); take(A, 'r', 'phone');
  const af = faceAt(A, 'Idle_Loop');
  const Cs = [['tourist', -0.6, 31], ['kid', -0.1, 32], ['tourist', 0.45, 33], ['mom', 1.0, 34]].map(([k, x, s], i) => CH(scene, k, [x, 0, 0.55], PI + (i - 1.5) * 0.12, { seed: s, scale: k === 'kid' ? 0.62 : 1 }));
  const c = camN(38);
  return { scene, camera: c, update(t, T) {
    K.play(t, [{ at: 0, do: 'sitSlump', face: 'sleepy', look: 'down' }, { at: 1.3, do: 'sitSlump', face: 'annoyed', look: Cs[0].face }], { mood: 'tired', T }); K.M.pose('Sitting_Idle_Loop', t);
    A.play(t, [{ at: 0, do: 'relaxed', face: 'neutral', look: 'down', armR: { tip: V(af[0] + 0.03, af[1] - 0.36, af[2] + 0.16) } }], { mood: 'calm', T }); A.M.pose('Idle_Loop', t);
    Cs.forEach((ch, i) => ch.play(t, [{ at: 0, do: ['point', 'hoot', 'clap', 'point'][i], mood: ['excited', 'grin', 'happy', 'excited'][i], look: i % 2 ? K.face : A.face }]));
    seg(c, t, [[0, u => ({ pos: [0.5, 1.45, 3.0 - 0.15 * u], look: [0.0, 1.0, -0.9], fov: 38 })],
      [1.1, u => ({ pos: [-0.1, 1.6, -2.3 + 0.05 * u], look: [0.15, 1.1, 0.6], fov: 40 })]]);
    return {};
  } };
}
// ============ 11a: Monkey families would visit on weekends, ============
function s11a({ makeStage }) {
  const { scene } = zoo(makeStage);
  const sg = sign(['WEEKEND', 'family day'], { w: 0.9, h: 0.5, bg: '#d8262a', post: 1.3 }); sg.position.set(1.3, 0, 1.6); sg.rotation.y = -0.4; scene.add(sg);
  const Dd = CH(scene, 'tourist', [-0.5, 0, 0], 0, { seed: 41 }), Mm = CH(scene, 'mom', [0.05, 0, 0], 0, { seed: 42 }), Kd = CH(scene, 'kid', [0.45, 0, 0], 0, { seed: 43, scale: 0.62 });
  const fr = fries(); Kd.hold('l', fr, [0, -0.09, 0.03], [PI, 0, 0]);
  const bal = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 14), M(0xff3a5a, 0.25)); bal.scale.y = 1.15; scene.add(bal); const str = cy(0.003, 0.003, 0.8, 0xffffff); scene.add(str);
  const z = tt => 0.5 + 0.75 * tt;
  const c = camN(38);
  return { scene, camera: c, update(t) {
    const zz = z(t); Dd.position.set(-0.55, 0, zz); Mm.position.set(0.0, 0, zz - 0.15); Kd.position.set(0.45, 0, zz + 0.1); [Dd, Mm, Kd].forEach(x => x.rotation.y = -0.15);
    Dd.play(t, [{ at: 0, legs: 'walk', do: 'point', mood: 'excited', look: [0, 1.2, -1.2] }]);
    Mm.play(t + 0.2, [{ at: 0, legs: 'walk', mood: 'happy', look: Kd.face }]);
    Kd.play(t + 0.4, [{ at: 0, legs: 'walk', do: 'cheer', mood: 'excited', look: [0, 1.2, -1.2] }]);
    Kd.updateMatrixWorld(true); const hp = Kd.hands.r.getWorldPosition(W3()); bal.position.set(hp.x + 0.05 * Math.sin(t * 2), hp.y + 0.75, hp.z); str.position.set(hp.x, hp.y + 0.37, hp.z);
    follow(c, t, tt => ({ pos: [0.6, 1.25, z(tt) + 2.3], look: [-0.05, 0.95, z(tt) - 0.3] }), { rig: 'handheld' });
    return {};
  } };
}
// ============ 11b: throwing french fries at humans (fries arc through the bars; the human catches them) ============
function s11b({ makeStage }) {
  const { scene } = zoo(makeStage);
  const Kd = CH(scene, 'kid', [0.15, 0, 0.45], PI, { seed: 43, scale: 0.62 }), Dd = CH(scene, 'tourist', [-0.55, 0, 0.75], PI + 0.2, { seed: 41 });
  const J = person(scene, 'joe', 6, [0.05, 0, -1.3], 0);
  const jf = faceAt(J, 'Idle_Loop');
  const P = 1.1, rel = [0, 1].map(i => i * P + 0.6 * P);
  const starts = rel.map(tr => { Kd.play(tr, [{ at: 0, do: 'throw', opt: { p: P } }]); Kd.updateMatrixWorld(true); return Kd.hands.r.getWorldPosition(W3()); });
  const G = -5.5, FT = 0.75, FR = [];
  rel.forEach((tr, i) => { for (let k = 0; k < 3; k++) { const f = fry(); scene.add(f); const s = starts[i], tg = V(jf[0] - 0.15 + k * 0.15, jf[1] - 0.3 + k * 0.1, jf[2] + 0.15);
    const v = tg.clone().sub(s).multiplyScalar(1 / FT); v.y -= 0.5 * G * FT; FR.push({ f, tr: tr + k * 0.04, s, v, spin: 7 + k * 3 }); } });
  const c = camN(38);
  return { scene, camera: c, update(t, T) {
    Kd.play(t, [{ at: 0, do: 'throw', mood: 'excited', look: J.face, opt: { p: P } }]);
    Dd.play(t, [{ at: 0, do: 'clap', mood: 'grin', look: J.face }]);
    FR.forEach(o => { const u = t - o.tr; o.f.visible = u > 0; if (u <= 0) return; const uu = Math.min(u, FT * 1.25); o.f.position.set(o.s.x + o.v.x * uu, Math.max(0.02, o.s.y + o.v.y * uu + 0.5 * G * uu * uu), o.s.z + o.v.z * uu); o.f.rotation.set(uu * o.spin, uu * 4, 0); });
    J.play(t, [{ at: 0, do: 'stand', face: 'confused', look: Kd.face }, { at: 1.0, do: 'awe', face: 'surprised', look: [jf[0], jf[1] + 0.3, jf[2] + 0.5] }, { at: 1.6, do: 'cheer', face: 'glee', look: Kd.face }], { mood: 'joy', T });
    J.M.pose('Idle_Loop', t);
    seg(c, t, [[0, u => ({ pos: [0.5, 1.15, 1.9 - 0.1 * u], look: [0.0, 0.85, -1.0], fov: 38 })],
      [1.35, u => ({ pos: add(jf, [0.25, 0.0, 1.0 - 0.1 * u]), look: add(jf, [0, -0.08, 0]), fov: 36 })]]);
    return {};
  } };
}
// ============ 11c: and watching them fight over Wi-Fi passwords. ============
function s11c({ makeStage }) {
  const { scene } = zoo(makeStage);
  const K = person(scene, 'ken', 4, [-0.78, 0, -0.85], PI / 2), Wt = person(scene, 'walt', 7, [0.78, 0, -0.85], -PI / 2);
  const sg = sign(['FREE WI-FI', 'password: ????'], { w: 0.75, h: 0.4, bg: '#1f4a8a', post: 0 }); scene.add(sg);
  const Mm = CH(scene, 'mom', [-0.95, 0, 0.5], PI - 0.3, { seed: 42 }), Dd = CH(scene, 'tourist', [-0.25, 0, 0.7], PI + 0.3, { seed: 41 });
  const tug = tt => 0.12 * Math.sin(tt * 5.5);
  const c = camN(38);
  return { scene, camera: c, update(t, T) {
    sg.position.set(tug(t), 1.0, -0.85); sg.rotation.z = 0.08 * Math.sin(t * 4.1);
    K.play(t, [{ at: 0, do: 'pull', opt: { k: tt => 0.5 + 0.5 * Math.sin(tt * 5.5 + PI) }, face: 'angry', look: Wt.face, armL: { to: { obj: sg, off: [-0.36, 0.12, 0.0] } }, armR: { to: { obj: sg, off: [-0.36, 0.28, 0.0] } } }], { mood: 'angry', T }); K.M.pose('Idle_Loop', t);
    Wt.play(t, [{ at: 0, do: 'pull', opt: { k: tt => 0.5 + 0.5 * Math.sin(tt * 5.5) }, face: 'shout', look: K.face, armL: { to: { obj: sg, off: [0.36, 0.28, 0.0] } }, armR: { to: { obj: sg, off: [0.36, 0.12, 0.0] } } }], { mood: 'angry', T }); Wt.M.pose('Idle_Loop', t + 0.5);
    Mm.play(t, [{ at: 0, do: 'point', mood: 'grin', look: sg }]); Dd.play(t, [{ at: 0, do: 'hoot', mood: 'excited', look: K.face }]);
    follow(c, t, tt => ({ pos: [1.55 - 0.15 * tt, 1.55, 1.7 - 0.15 * tt], look: [0.0, 1.3, -0.85] }), { rig: 'handheld' });
    return {};
  } };
}
// ============ 12a: Scientists would even attempt to teach humans basic monkey language. ============
function s12a({ makeStage }) {
  const { scene, B } = lab(makeStage, MONKEYBOARD);
  const P = CH(scene, 'prof', [-0.6, 0, -0.55], 0.6, { seed: 1 });
  const d1 = schoolDesk(); d1.position.set(-0.1, 0, 0.3); scene.add(d1); const d2 = schoolDesk(); d2.position.set(0.8, 0, 0.3); scene.add(d2);
  const K = person(scene, 'ken', 4, [-0.1, 0, 0.88], PI), Ma = person(scene, 'maya', 5, [0.8, 0, 0.88], PI);
  const c = camN(38);
  return { scene, camera: c, update(t, T) {
    P.play(t, [{ at: 0, do: 'point', mood: 'happy', look: B.face, talk: true }, { at: 1.2, do: 'explain', mood: 'grin', look: K.face, talk: true }]);
    K.play(t, [{ at: 0, do: 'think', face: 'confused', look: B.face }], { mood: 'tired', T }); K.M.pose('Sitting_Idle_Loop', t);
    Ma.play(t, [{ at: 0, do: 'faceRub', face: 'worried', look: B.face }], { mood: 'tired', T }); Ma.M.pose('Sitting_Idle_Loop', t + 1);
    follow(c, t, tt => ({ pos: [1.0 - 0.1 * tt, 1.6, 1.9 - 0.1 * tt], look: [-0.25, 1.35, -0.8] }), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 12b: (the human tries: "OOH... AAH?"; the professor facepalms) ============
function s12b({ makeStage }) {
  const { scene, B } = lab(makeStage, MONKEYBOARD);
  const d1 = schoolDesk(); d1.position.set(-0.1, 0, 0.3); scene.add(d1);
  const K = person(scene, 'ken', 4, [-0.1, 0, 0.88], PI); const kf_ = faceAt(K, 'Sitting_Idle_Loop');
  const P = CH(scene, 'prof', [-0.75, 0, 0.0], 2.4, { seed: 1 });
  const bub = textPlane('OOH... AAH?', { w: 0.5, h: 0.16, bg: '#ffffff', fg: '#1a1a1a', font: '900 90px Arial Black, Arial', px: 640 }); bub.position.set(kf_[0] + 0.12, kf_[1] + 0.07, kf_[2] - 0.2); bub.rotation.y = PI; scene.add(bub);
  const c = camN(36);
  return { scene, camera: c, update(t, T) {
    bub.visible = t > 0.4; bub.scale.setScalar(t > 0.4 ? Math.min(1, (t - 0.4) * 6) : 0.01);
    K.play(t, [{ at: 0, do: 'stand', face: 'surprised', look: P.face }, { at: 0.9, do: 'eureka', face: 'shout*.7+glee*.4', look: P.face }], { mood: 'joy', T }); K.M.pose('Sitting_Idle_Loop', t);
    P.play(t, [{ at: 0, do: 'idle', mood: 'neutral', look: K.face }, { at: 1.0, do: 'facepalm', mood: 'sad' }]);
    follow(c, t, tt => ({ pos: add(kf_, [0.25, 0.04, -1.05 + 0.1 * tt]), look: add(kf_, [-0.15, -0.05, 0]) }), { rig: 'handheld' });
    return {};
  } };
}
// ============ 13a: And whenever a human successfully completed a simple mathematical equation, ============
function s13a({ makeStage }) {
  const { scene, B } = lab(makeStage, EQBOARD);
  const J = person(scene, 'joe', 6, [0.2, 0, -0.55], PI - 0.25); take(J, 'r', 'pen');
  const Cs = [['prof', -0.75, 1], ['scientist', -0.1, 4], ['student', 0.6, 5]].map(([k, x, s]) => CH(scene, k, [x, 0, 0.75], PI + x * 0.15, { seed: s }));
  const jf = faceAt(J, 'Idle_Loop');
  const total = EQBOARD.reduce((a, l) => a + l.t.length, 0);
  const c = camN(36);
  return { scene, camera: c, update(t, T) {
    B.write((total - 1 + (t > 1.6 ? 1 : 0)) / total);
    const w = range(t, 0.5, 1.6), tip = V(0.37 + 0.04 * Math.sin(w * 9), 1.4 + 0.08 * Math.cos(w * 7), -0.97);
    J.play(t, [{ at: 0, do: 'stand', face: 'effort', look: tip, armR: { tip } }, { at: 1.7, do: 'wipeBrow', face: 'relief', look: Cs[1].face }], { mood: 'tense', T }); J.M.pose('Idle_Loop', t);
    Cs.forEach((ch, i) => ch.play(t, [{ at: 0, do: i === 1 ? 'hold' : 'idle', mood: 'scared', look: J.face }, { at: 1.6 + i * 0.1, do: 'shock', mood: 'shock', look: B.face }]));
    seg(c, t, [[0, u => ({ pos: [1.0, 1.6, 0.6 - 0.05 * u], look: [0.15, 1.45, -0.95], fov: 36 })],
      [1.75, u => ({ pos: [0.1, 1.3, -0.65 + 0.05 * u], look: [-0.05, 1.1, 0.8], fov: 40 })]]);
    return {};
  } };
}
// ============ 13b: the monkeys would clap in excitement. ============
function s13b({ makeStage }) {
  const { scene, B } = lab(makeStage, EQBOARD);
  const J = person(scene, 'joe', 6, [0.25, 0, -0.55], 0.4); take(J, 'r', 'pen');
  const Cs = [['prof', -0.75, 1], ['scientist', -0.15, 4], ['student', 0.5, 5], ['plain', 1.1, 9]].map(([k, x, s]) => CH(scene, k, [x, 0, 0.6 + Math.abs(x) * 0.1], PI - 0.35, { seed: s }));
  const cf = confetti(scene, { at: [0.1, 2.6, 0.2], spread: [2.2, 1.4], seed: 8, t0: 0.2 });
  const c = camN(38);
  return { scene, camera: c, update(t, T) {
    B.write(1); cf.update(t);
    J.play(t, [{ at: 0, do: 'hipsProud', face: 'proud', look: Cs[1].face }, { at: 1.6, do: 'bow', face: 'grin', look: Cs[0].face }], { mood: 'joy', T }); J.M.pose('Idle_Loop', t);
    Cs.forEach((ch, i) => ch.play(t + i * 0.05, [{ at: 0, do: 'clap', mood: 'excited', look: J.face }, { at: 1.3 + i * 0.2, do: i % 2 ? 'hoot' : 'cheer', mood: 'grin', look: J.face }, { at: 2.3 + i * 0.1, do: 'clap', mood: 'happy', look: J.face }]));
    follow(c, t, tt => ({ pos: [1.75 - 0.15 * tt, 1.45, -0.25 + 0.2 * tt], look: [-0.05, 1.15, 0.35] }), { rig: 'handheld' });
    return {};
  } };
}
// ============ 14: But the most humiliating part? (the professor leans into the camera) ============
function s14({ makeStage }) {
  const { scene } = lab(makeStage, HOOKBOARD, { dark: true });
  lampLight(scene, { at: [0.3, 2.3, 0.4], power: 1.2, color: 0xffd8a8 });
  const P = CH(scene, 'prof', [0, 0, 0], 0.15, { seed: 1 });
  const pf = cface(P, [{ at: 0, do: 'explain', look: CAMPOS }]);
  const c = camN(34);
  return { scene, camera: c, update(t) {
    P.play(t, [{ at: 0, do: 'explain', mood: 'smug', look: add(pf, [0.1, 0, 1]), talk: true }, { at: 1.1, do: 'cross', mood: 'grin', look: add(pf, [0.1, 0, 1]), talk: true }]);
    follow(c, t, tt => ({ pos: add(pf, [0.1, 0.02, 1.1 - 0.35 * easeInOut(clamp(tt / 1.8))]), look: add(pf, [0, -0.06, 0]) }), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 15a: A monkey would upload a documentary titled, (night, laptop, UPLOADING 100%) ============
function upPage(t0) { return t => ({ mode: 'up', p: Math.round(100 * easeInOut(range(t, t0, t0 + 1.2))) }); }
function s15a({ makeStage }) {
  const scene = office(makeStage, { night: true });
  const dk = desk({ w: 1.4, d: 0.7, h: 0.75 }); dk.position.set(0, 0, -0.6); scene.add(dk);
  const ch = chair({ color: 0x1a1a1a }); ch.position.set(0, 0, -1.08); scene.add(ch);
  const L = laptop(drawUpload); L.position.set(0, 0.79, -0.5); L.rotation.y = PI; scene.add(L);
  const P = CH(scene, 'prof', [0, 0.02, -1.02], 0, { seed: 1 });
  const gl = new THREE.PointLight(0xaad0ff, 1.6, 2.2, 1.6); gl.position.set(0, 1.05, -0.62); scene.add(gl); lampLight(scene, { at: [-0.65, 1.5, -0.65], power: 0.6 });
  const pf = cface(P, [{ at: 0, do: 'type', legs: 'sit' }]), page = upPage(0.6);
  const c = camN(36);
  return { scene, camera: c, update(t) {
    L.show(page(t));
    P.play(t, [{ at: 0, do: 'type', legs: 'sit', mood: 'smug', look: [0, 0.95, -0.55] }, { at: 0.5, do: 'point', legs: 'sit', mood: 'grin', look: [0, 0.95, -0.55] }, { at: 1.9, do: 'cheer', legs: 'sit', mood: 'excited', look: [0, 0.95, -0.55] }]);
    seg(c, t, [[0, u => ({ pos: add(pf, [0.3, -0.05, 1.15 - 0.1 * u]), look: add(pf, [0, -0.15, 0]), fov: 36 })],
      [1.35, u => ({ pos: [0.55, 1.45, -1.5 + 0.05 * u], look: [0, 0.92, -0.45], fov: 34 })]]);
    return {};
  } };
}
// ============ 15b: "How Humans Are Surprisingly Intelligent Animals." (the published page, views counting up) ============
function s15b({ makeStage }) {
  const scene = office(makeStage, { night: true });
  const dk = desk({ w: 1.4, d: 0.7, h: 0.75 }); dk.position.set(0, 0, -0.6); scene.add(dk);
  const L = laptop(drawUpload, { w: 0.5 }); L.position.set(0, 0.79, -0.5); L.rotation.y = PI; scene.add(L);
  const P = CH(scene, 'prof', [-0.5, 0.02, -1.05], 0.4, { seed: 1 });
  const c = camN(32);
  return { scene, camera: c, update(t) {
    L.show({ mode: 'page', v: Math.round(1_204_883_000 * easeOut(range(t, 0.2, 2.6)) / 1000) * 1000 + 7 });
    P.play(t, [{ at: 0, do: 'cross', legs: 'sit', mood: 'smug', look: [0, 0.95, -0.55] }]);
    follow(c, t, tt => ({ pos: [0.0, 1.25 - 0.05 * tt, -1.55 + 0.15 * tt], look: [0, 0.98, -0.4] }), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 15c: LOOP. back at the whiteboard, framed like the hook's first frame ============
function s15c({ makeStage }) {
  const { scene, B } = lab(makeStage, HOOKBOARD);
  const P = CH(scene, 'prof', [-0.5, 0, -0.74], 2.04, { seed: 1 });
  const D = person(scene, 'doc', 2, [0.55, 0, 0.12], -1.2); take(D, 'r', 'pen');
  const pf = cface(P, [{ at: 0, do: 'write', look: HOOKCAM }]);
  const c = camN(34);
  return { scene, camera: c, update(t, T) {
    B.write(0.3 * clamp(t / 2.2));
    P.play(t, [{ at: 0, do: 'write', mood: 'smug', look: B.face }, { at: 1.2, do: 'write', mood: 'smug', look: HOOKCAM }]);
    D.play(t, [{ at: 0, do: 'stand', face: 'neutral', look: B.face }, { at: 1.4, do: 'disbelief', face: 'shock', look: P.face }], { mood: 'awe', T }); D.M.pose('Idle_Loop', t);
    const m = moves.reframe(t, { target: pf, every: 9, push: 0.27, angles: [{ dir: [1, 0.12, 0.35], dist: 1.5 }] });
    move(c, m); return { dof: m.dof };
  } };
}

// qaIgnore (intended, checked on the contact sheet): close-ups cut the board text and side characters at the frame edge;
// the whiteboard is a white surface; phones rest in laps (hands short of the tip target); OTS/insert shots on screens have no face
export const SHOTS = [
  { start: 0.00, end: 2.00, build: lit(s1a, 'office'), hook: true, qaIgnore: ['text', 'light', 'person1', 'person2'] },
  { start: 2.00, end: 4.28, build: lit(s1b, 'office'), qaIgnore: ['text', 'person1'] },
  { start: 4.28, end: 6.68, build: lit(s2, 'office'), qaIgnore: ['text', 'person2'] },
  { start: 6.68, end: 9.00, build: lit(s3a, 'office'), qaIgnore: ['text', 'person1'] },
  { start: 9.00, end: 9.84, build: lit(s3b, 'office'), qaIgnore: ['faces', 'person1'] },
  { start: 9.84, end: 11.24, build: lit(s3c, 'office'), qaIgnore: ['text', 'person2'] },
  { start: 11.24, end: 13.10, build: lit(s4a, 'office'), in: 'whip', qaIgnore: ['text', 'no', 'person1'] },
  { start: 13.10, end: 15.16, build: lit(s4b, 'office'), qaIgnore: ['text', 'person2', 'person3'] },
  { start: 15.16, end: 17.30, build: lit(s5a, 'nightRoom') },
  { start: 17.30, end: 18.60, build: lit(s5b, 'sunset'), in: 'whip', qaIgnore: ['faces', 'person1'] },
  { start: 18.60, end: 20.76, build: lit(s5c, 'warmRoom'), qaIgnore: ['text', 'person3', 'person4', 'person5', 'person7', 'person8', 'person9'] },
  { start: 20.76, end: 23.50, build: lit(s6a, 'office'), qaIgnore: ['text', 'person2'] },
  { start: 23.50, end: 24.30, build: lit(s6b, 'hospital') },
  { start: 24.30, end: 25.64, build: lit(s6c, 'sunny') },
  { start: 25.64, end: 27.40, build: lit(s7a, 'office'), qaIgnore: ['text', 'person1', 'person2'] },
  { start: 27.40, end: 29.40, build: lit(s7b, 'office'), qaIgnore: ['text', 'person2'] },
  { start: 29.40, end: 31.88, build: lit(s7c, 'office'), qaIgnore: ['text', 'person1', 'person2', 'person3'] },
  { start: 31.88, end: 35.00, build: lit(s8, 'office'), qaIgnore: ['person1', 'person2', 'person3'] },
  { start: 35.00, end: 38.00, build: lit(s9a, 'office'), qaIgnore: ['person1', 'person2', 'person3', 'person5'] },
  { start: 38.00, end: 39.80, build: lit(s9b, 'office'), qaIgnore: ['text', 'person1'] },
  { start: 39.80, end: 41.72, build: lit(s9c, 'office'), qaIgnore: ['person2', 'person3', 'person4'] },
  { start: 41.72, end: 43.90, build: lit(s10a, 'sunny'), in: 'whip', qaIgnore: ['text', 'person3', 'person5'] },
  { start: 43.90, end: 46.12, build: lit(s10b, 'sunny'), qaIgnore: ['person1', 'person2', 'person3', 'person6'] },
  { start: 46.12, end: 48.20, build: lit(s11a, 'sunny'), qaIgnore: ['text', 'person1'] },
  { start: 48.20, end: 50.40, build: lit(s11b, 'sunny'), ramp: [[0.55, 0.9, 0.4]], qaIgnore: ['person1'] },
  { start: 50.40, end: 52.76, build: lit(s11c, 'sunny'), qaIgnore: ['person1', 'person2', 'person4'] },
  { start: 52.76, end: 54.70, build: lit(s12a, 'office'), qaIgnore: ['text', 'person1', 'person2', 'person3'] },
  { start: 54.70, end: 56.60, build: lit(s12b, 'office'), qaIgnore: ['text', 'person1'] },
  { start: 56.60, end: 59.90, build: lit(s13a, 'office'), qaIgnore: ['text', 'person1', 'person2', 'person4'] },
  { start: 59.90, end: 63.08, build: lit(s13b, 'warmRoom'), ramp: [[0.1, 1.0, 0.45]], impacts: [[0.15, 0.7]], qaIgnore: ['person2', 'person3', 'person4', 'person5'] },
  { start: 63.08, end: 64.92, build: lit(s14, 'nightRoom'), qaIgnore: ['text', 'person1'] },
  { start: 64.92, end: 67.60, build: lit(s15a, 'nightRoom'), qaIgnore: ['text', 'no', 'person1'] },
  { start: 67.60, end: 70.40, build: lit(s15b, 'nightRoom'), qaIgnore: ['faces', 'text', 'no'] },
  { start: 70.40, end: DURATION + 1, build: lit(s15c, 'office'), loop: true },
];
