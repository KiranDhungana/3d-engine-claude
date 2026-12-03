import * as THREE from 'three';
import { V, cam, place, kf, range, easeOut, easeInOut, clamp, moves, move } from './anim.js';
import { lit, stage, studioFloor } from './lib.js';
import { loadPeople, makePerson } from './person.js';
import { actor } from './perform.js';
import { follow } from './operator.js';
import { loadWorld, useSky } from './world.js';
import { loadMotions, mocap } from './mocap.js';
import { take } from './grips.js';
import { depthSun } from './soft.js';
import { lampLight, windowLight, haze } from './light.js';
import { plant, lamp as floorLamp, fence } from './dressing.js';
import { WORDS } from './words.js';
import { mosquito, bedroom } from './mozzie.js';
import { chimp } from './chimp.js';
import { beast, pigeon, fish, reviewCard, phoneProp, bowl, kibbleBag, milkCarton, treatBag, biscuit, carModern, hookLine, ratingBadge, digitalClock, clockFace } from './animals.js';

const CAST = await loadPeople('ken', 'doc', 'anna', 'kid', 'walt', 'maya', 'joe');
const MO = await loadMotions();
const W = await loadWorld({ skies: ['lebombo', 'potsdamer_platz', 'kloofendal_48d_partly_cloudy_puresky', 'venice_sunset'], surfaces: ['wood_floor_deck', 'painted_plaster_wall', 'plastered_wall_02', 'concrete_floor_02', 'asphalt_02', 'red_brick_03', 'aerial_beach_01', 'rocky_terrain_02'] });
const W3 = () => new THREE.Vector3(), PI = Math.PI;
const give = (p, seed, o = {}) => { p.A = actor(p, { seed, ...o }); p.root.updateMatrixWorld(true); p.play = (t, b, op) => p.A.play(t, b, op); p.M = mocap(p, MO); return p; };
const faceAt = (p, clip, t = 0, o) => { p.play(0, [{ at: 0, do: 'stand', face: 'neutral' }], {}); p.M.pose(clip, t, o); p.root.updateMatrixWorld(true); return p.face.getWorldPosition(W3()).toArray(); };
const add = (a, b) => a.map((x, i) => x + b[i]);
const camN = (f = 36) => { const c = cam(f); c.near = 0.01; c.updateProjectionMatrix(); return c; };
// a creature's face position after its first pose
const fw = (o, beats) => { o.play(0, beats); o.updateMatrixWorld(true); return o.face.getWorldPosition(W3()).toArray(); };
// a camera off a face that keeps the face low in frame (the review card sits on top): lift 0.3 puts it 30% below the centre
const lowA = (f, off, lift = 0.32) => low(f, off.map(v => v * 1.9), Math.min(lift, 0.18));
const low = (f, off, lift = 0.32, fov = 36) => { const d = Math.hypot(...off); return { pos: add(f, off), look: add(f, [0, d * Math.tan(fov * PI / 360) * lift, 0]) }; };
// a segmented camera: SEG = [[t0, u => ({ pos, look, fov })], ...]; each segment reads as a cut
function seg(c, t, SEG) { let i = SEG.length - 1; while (i > 0 && t < SEG[i][0]) i--; const f = SEG[i][1](t - SEG[i][0], t); if (f.fov && c.fov !== f.fov) { c.fov = f.fov; c.updateProjectionMatrix(); } place(c, f.pos, f.look); }
// typing span: c0 chars at t0 and c1 chars at t1 -> the [a, b] range over the full text
const span = (len, c0, t0, c1, t1) => { const r = (c1 - c0) / (t1 - t0); return [t0 - c0 / r, t0 + (len - c0) / r]; };
const pet = (scene, kind, pos, ry = 0, o = {}) => { const b = beast({ kind, seed: o.seed ?? 3, cone: o.cone, collar: o.collar ?? (kind === 'dog' ? 0xd02a3a : null), scale: o.scale ?? 1 }); b.position.set(...pos); b.rotation.y = ry; scene.add(b); return b; };
const ground = (scene, name, w, h, size, tint = 0xffffff, y = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), W.surface(name, { w, h, size, tint })); m.rotation.x = -PI / 2; m.position.y = y; m.receiveShadow = true; scene.add(m); return m; };
const wall = (scene, name, w, h, size, tint, pos, ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), W.surface(name, { w, h, size, tint })); m.position.set(...pos); m.rotation.y = ry; m.receiveShadow = true; scene.add(m); return m; };
const std = (color, roughness = 0.7, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const box = (w, h, d, m, p = [0, 0, 0]) => { const x = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); x.position.set(...p); x.castShadow = x.receiveShadow = true; return x; };
const DOGTEXT = 'I went there for a free biscuit, fell asleep, and woke up missing two important body parts.';
const dogCard = () => reviewCard({ who: 'dog', name: 'Buddy', stars: 1, text: DOGTEXT, badge: 'Verified patient', lines: 4 });

// ---------- places ----------
// the living room: a sofa against the back wall (seat top 0.45 m, front edge z -0.5), a window, a lamp and a plant
const KEN_SEAT = [-0.32, 0, -0.62], DOG_SEAT = [0.42, 0.45, -0.86];
function home(makeStage, { night = false } = {}) {
  const scene = stage(makeStage, 6); depthSun(scene, { at: [0, 0.6, -0.6], size: 3.5 });
  ground(scene, 'wood_floor_deck', 8, 8, 1.6);
  wall(scene, 'painted_plaster_wall', 8, 3, 2.5, 0xe8d2b0, [0, 1.5, -1.6]);
  wall(scene, 'painted_plaster_wall', 8, 3, 2.5, 0xe0c8a6, [-2.4, 1.5, 0], PI / 2);
  const sofa = new THREE.Group(), so = std(0x3f6c8a, 0.9), cu = std(0x4a7a9a, 0.95); scene.add(sofa);
  sofa.add(box(2.1, 0.3, 0.8, so, [0, 0.15, -0.9]), box(2.1, 0.55, 0.22, so, [0, 0.58, -1.32]), box(0.2, 0.62, 0.8, so, [-1.12, 0.31, -0.9]), box(0.2, 0.62, 0.8, so, [1.12, 0.31, -0.9]));
  for (const x of [-0.5, 0.5]) sofa.add(box(0.98, 0.15, 0.7, cu, [x, 0.375, -0.86]));
  const rug = new THREE.Mesh(new THREE.CircleGeometry(1.3, 40), std(0xb85a3a, 1)); rug.rotation.x = -PI / 2; rug.position.set(0, 0.005, 0.3); rug.scale.y = 0.7; rug.receiveShadow = true; scene.add(rug);
  const table = new THREE.Group(); table.add(box(0.9, 0.05, 0.5, std(0x6a4630, 0.5), [0, 0.4, 0]), box(0.05, 0.4, 0.05, std(0x4a3020), [-0.4, 0.2, -0.2]), box(0.05, 0.4, 0.05, std(0x4a3020), [0.4, 0.2, -0.2]), box(0.05, 0.4, 0.05, std(0x4a3020), [-0.4, 0.2, 0.2]), box(0.05, 0.4, 0.05, std(0x4a3020), [0.4, 0.2, 0.2])); table.position.set(0.2, 0, 0.35); scene.add(table);
  const win = new THREE.Group(); win.position.set(1.4, 1.55, -1.59); scene.add(win);
  win.add(new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.0), new THREE.MeshBasicMaterial({ color: night ? 0x18264a : 0xbfe0ff, toneMapped: false })));
  for (const [w, h, x, y] of [[1.18, 0.05, 0, 0.5], [1.18, 0.05, 0, -0.5], [0.05, 1.0, 0.57, 0], [0.05, 1.0, -0.57, 0], [0.04, 1.0, 0, 0]]) win.add(box(w, h, 0.04, std(0xf2f2f2, 0.5), [x, y, 0.02]));
  const art = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.5), std(0xd8a040, 0.8)); art.position.set(-0.8, 1.55, -1.585); scene.add(art); art.add(box(0.76, 0.56, 0.02, std(0x2a2a2a), [0, 0, -0.012]));
  const pl = plant(); pl.position.set(-1.6, 0, -1.2); scene.add(pl);
  const fl = floorLamp(); fl.position.set(1.5, 0, -1.25); scene.add(fl);
  useSky(scene, W.sky.lebombo, { sunAt: PI - 0.7, strength: night ? 0.25 : 0.7 });
  windowLight(scene, { from: [1.4, 1.8, -2.4], to: [0, 0.6, -0.6], color: night ? 0x8fb0ff : 0xfff0d8, power: night ? 0.5 : 1.0 });
  lampLight(scene, { at: [1.5, 1.5, -1.1], power: 1.1 });
  return scene;
}
// the hero on the sofa with his phone, and the dog in its cone beside him (hook and payoff share this)
function sofaScene(makeStage) {
  const scene = home(makeStage);
  const H = give(makePerson(CAST.ken), 1); H.root.position.set(...KEN_SEAT); H.root.rotation.y = 0.18; scene.add(H.root); take(H, 'r', 'phone');
  const f = faceAt(H, 'Sitting_Idle_Loop');
  const D = pet(scene, 'dog', DOG_SEAT, -0.35, { cone: true }); const ph = phoneProp(); ph.rotation.set(-1.2, 0, 0); ph.position.set(0, -0.02, 0.06); D.paw.add(ph);
  const fd = fw(D, [{ at: 0, legs: 'sit' }]);
  return { scene, H, f, D, fd };
}
const HOOK_CAM = (f, fd) => [
  [0, u => ({ ...low(add(f, [0.06, -0.02, 0]), [0.28 + 0.04 * u, 0.04, 0.95 - 0.12 * u], 0.3), fov: 34 })],
  [0.85, u => ({ ...lowA(fd, [-0.32 - 0.04 * u, 0.06, 0.95 - 0.1 * u], 0.3), fov: 34 })],
  [1.7, u => ({ ...low(add(f, [0.35, -0.1, 0]), [0.15, 0.25, 2.3 - 0.15 * u], 0.25), fov: 36 })],
];
function hallway(makeStage) {
  const scene = stage(makeStage, 6); depthSun(scene, { at: [0, 0.4, -0.4], size: 3 });
  ground(scene, 'wood_floor_deck', 6, 6, 1.6);
  wall(scene, 'painted_plaster_wall', 6, 3, 2.5, 0xd8e0d0, [0, 1.5, -1.0]);
  const door = new THREE.Group(); door.position.set(-0.2, 0, -0.98); scene.add(door);
  door.add(box(0.9, 2.05, 0.05, std(0xcfc4b0, 0.6), [0, 1.025, 0.02])); for (const [w, h, x, y] of [[0.08, 2.15, -0.49, 1.07], [0.08, 2.15, 0.49, 1.07], [1.06, 0.08, 0, 2.12]]) door.add(box(w, h, 0.07, std(0xffffff, 0.5), [x, y, 0.03]));
  door.add(box(0.12, 0.03, 0.04, std(0xc8c8c8, 0.2, { metalness: 0.9 }), [0.33, 1.0, 0.07]));
  const gap = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.02), new THREE.MeshBasicMaterial({ color: 0xfff2c0, toneMapped: false })); gap.position.set(0, 0.012, 0.05); gap.rotation.x = -PI / 2; door.add(gap);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.12), new THREE.MeshBasicMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = 340; c.height = 120; const x = c.getContext('2d'); x.fillStyle = '#c8202e'; x.fillRect(0, 0, 340, 120); x.fillStyle = '#fff'; x.font = '900 52px Arial Black, Arial'; x.textAlign = 'center'; x.fillText('BUSY', 170, 80); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })(), toneMapped: false }));
  sign.position.set(0, 1.55, 0.06); door.add(sign);
  const clk = clockFace(0.18); clk.position.set(0.75, 1.75, -0.96); scene.add(clk);
  const pl = plant(); pl.position.set(1.1, 0, -0.75); scene.add(pl);
  useSky(scene, W.sky.lebombo, { sunAt: PI - 0.4, strength: 0.45 }); lampLight(scene, { at: [0.3, 2.2, 0.3], power: 0.7 });
  return { scene, clk };
}
function yard(makeStage) {
  const scene = stage(makeStage, 8); depthSun(scene, { at: [0, 0.8, 0], size: 4 });
  ground(scene, 'aerial_beach_01', 40, 40, 2.5, 0x6a8a52);
  wall(scene, 'red_brick_03', 12, 4, 1.5, 0xffffff, [0, 2, -3]);
  const f = fence(10); f.position.set(-5, 0, -2.2); scene.add(f);
  for (const [x, z] of [[-1.6, -1.6], [1.8, -1.9]]) { const p = plant(); p.position.set(x, 0, z); p.scale.setScalar(1.4); scene.add(p); }
  useSky(scene, W.sky.venice_sunset, { sunAt: -1.0, strength: 0.9, show: true, blur: 0.05 });
  return scene;
}
function farm(makeStage) {
  const scene = stage(makeStage, 10); depthSun(scene, { at: [0, 0.8, -0.6], size: 5 });
  ground(scene, 'aerial_beach_01', 60, 60, 3, 0x7aa05a);
  const barn = new THREE.Group(); barn.position.set(-2.8, 0, -6); barn.rotation.y = 0.4; scene.add(barn);
  barn.add(box(3.2, 2.4, 2.6, std(0xb0302a, 0.8), [0, 1.2, 0])); const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 2.0, 1.2, 4, 1), std(0x5a3a2a, 0.8)); roof.rotation.y = PI / 4; roof.position.y = 3.0; roof.scale.set(1.15, 1, 0.95); barn.add(roof);
  barn.add(box(1.0, 1.5, 0.05, std(0xf2f2f2, 0.6), [0, 0.75, 1.31]));
  { const f = fence(12); f.position.set(-6, 0, -0.55); scene.add(f); }
  useSky(scene, W.sky.kloofendal_48d_partly_cloudy_puresky, { sunAt: 2.3, show: true, blur: 0.02 });
  return scene;
}
function street(makeStage) {
  const scene = stage(makeStage, 10); depthSun(scene, { at: [0, 0.8, 0], size: 6 });
  ground(scene, 'asphalt_02', 40, 40, 3);
  const walk = new THREE.Mesh(new THREE.BoxGeometry(40, 0.15, 3), W.surface('concrete_floor_02', { w: 40, h: 3, size: 2 })); walk.position.set(0, 0.075, -2.6); walk.receiveShadow = true; scene.add(walk);
  wall(scene, 'red_brick_03', 40, 8, 1.5, 0xffffff, [0, 4, -4.1]);
  for (let i = -4; i <= 4; i++) { const w = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.4), std(0x2a3a4a, 0.1, { metalness: 0.6 })); w.position.set(i * 2.4, 3.6, -4.09); scene.add(w); const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.2), std(0x30404a, 0.2, { metalness: 0.5 })); sh.position.set(i * 2.4 + 1.2, 1.25, -4.09); scene.add(sh); }
  // a lamp post with an arm over the kerb: the pigeon's seat
  const post = new THREE.Group(); post.position.set(0.8, 0.15, -1.4); scene.add(post); const pm = std(0x2a3a34, 0.5, { metalness: 0.5 });
  post.add(box(0.1, 3.0, 0.1, pm, [0, 1.5, 0]), box(0.06, 0.06, 1.3, pm, [0, 2.95, 0.6])); post.add(box(0.3, 0.12, 0.3, pm, [0, 2.9, 1.2]));
  useSky(scene, W.sky.potsdamer_platz, { sunAt: 0.9, show: true, blur: 0.1 });
  return scene;
}
function sea(makeStage) {
  const scene = stage(makeStage, 8); depthSun(scene, { at: [0, 0.4, 0], size: 4 });
  ground(scene, 'aerial_beach_01', 40, 40, 2, 0xd8c890);
  const col = 0x1a6a8a; scene.fog = new THREE.FogExp2(col, 0.28); { const dome = new THREE.Mesh(new THREE.SphereGeometry(30, 24, 12), new THREE.MeshBasicMaterial({ color: col, side: THREE.BackSide, fog: false })); dome.userData.noShadow = true; scene.add(dome); const top = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: 0x7fd0e8, side: THREE.DoubleSide, transparent: true, opacity: 0.5 })); top.rotation.x = PI / 2; top.position.y = 4; scene.add(top); }
  const weed = []; const wm = std(0x2a8a4a, 0.8);
  for (let i = 0; i < 26; i++) { const g = new THREE.Group(); g.position.set(Math.sin(i * 7.1) * 3, 0, -0.8 - Math.abs(Math.cos(i * 3.3)) * 3); scene.add(g); for (let k = 0; k < 5; k++) { const s = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.16, 4, 8), wm); s.position.y = 0.1 + k * 0.17; g.add(s); } g.castShadow = true; weed.push(g); }
  for (let i = 0; i < 8; i++) { const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2 + (i % 3) * 0.12), std(0x6a6a72, 0.9)); r.position.set(Math.sin(i * 4.1) * 2.5, 0.05, -1 - Math.abs(Math.cos(i * 2.7)) * 2); r.castShadow = r.receiveShadow = true; scene.add(r); }
  const bub = []; const bm = new THREE.MeshStandardMaterial({ color: 0xdff4ff, roughness: 0.1, transparent: true, opacity: 0.6 });
  for (let i = 0; i < 30; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.01 + (i % 4) * 0.006, 8, 6), bm); b.userData.noShadow = true; scene.add(b); bub.push({ b, x: Math.sin(i * 5.3) * 1.6, z: -0.2 - Math.abs(Math.cos(i * 2.1)) * 1.8, p: i * 0.37 }); }
  useSky(scene, W.sky.kloofendal_48d_partly_cloudy_puresky, { sunAt: 0.5, strength: 0.5 });
  const sun = new THREE.DirectionalLight(0xbfefff, 1.2); sun.position.set(0.5, 6, 1); scene.add(sun);
  scene.tick = t => { weed.forEach((g, i) => g.children.forEach((s, k) => { s.position.x = 0.04 * k * Math.sin(t * 1.3 + i); })); bub.forEach(o => { o.b.position.set(o.x + 0.03 * Math.sin(t * 3 + o.p), ((t * 0.35 + o.p) % 2.4), o.z); }); };
  return scene;
}
function zoo(makeStage) {
  const scene = stage(makeStage, 10); depthSun(scene, { at: [0, 0.6, 0], size: 5 });
  ground(scene, 'rocky_terrain_02', 30, 30, 2.5, 0xb0a080);
  const rail = new THREE.Group(); rail.position.set(0, 0, 1.6); scene.add(rail); const rm = std(0x4a5048, 0.4, { metalness: 0.6 });
  rail.add(box(8, 0.7, 0.3, std(0x8a8478, 0.9), [0, 0.35, 0])); rail.add(box(8, 0.05, 0.05, rm, [0, 1.05, 0])); for (let i = -4; i <= 4; i++) rail.add(box(0.04, 0.35, 0.04, rm, [i, 0.88, 0]));
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.6), W.surface('rocky_terrain_02', { w: 1.2, h: 1.2, size: 1, tint: 0x9a8a70 })); rock.scale.set(1.3, 0.55, 1); rock.position.set(0, 0.15, -0.2); rock.castShadow = rock.receiveShadow = true; scene.add(rock);
  const tree = new THREE.Group(); tree.position.set(-1.6, 0, -1.4); scene.add(tree); tree.add(box(0.2, 2.4, 0.2, std(0x6a4a2a, 0.9), [0, 1.2, 0])); for (const [x, y, z] of [[0, 2.6, 0], [0.4, 2.3, 0.2], [-0.4, 2.4, -0.1]]) { const l = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 1), std(0x3a7a3a, 0.9)); l.position.set(x, y, z); l.castShadow = true; tree.add(l); }
  const tyre = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.1, 10, 24), std(0x1a1a1a, 0.9)); tyre.position.set(1.4, 1.2, -1.2); scene.add(tyre);
  wall(scene, 'painted_plaster_wall', 20, 5, 3, 0xc8d8c0, [0, 2.5, -2.6]);
  useSky(scene, W.sky.kloofendal_48d_partly_cloudy_puresky, { sunAt: 2.0, show: true, blur: 0.03 });
  return scene;
}
function clinic(makeStage) {
  const scene = stage(makeStage, 8); depthSun(scene, { at: [0, 0.8, -0.4], size: 4 });
  ground(scene, 'concrete_floor_02', 8, 8, 2, 0xe8ecef);
  wall(scene, 'plastered_wall_02', 8, 3, 2, 0xcfe8e4, [0, 1.5, -1.6]);
  wall(scene, 'plastered_wall_02', 8, 3, 2, 0xc4e0dc, [-2.4, 1.5, 0], PI / 2);
  const tm = std(0xc8ccd2, 0.25, { metalness: 0.8 });
  const table = new THREE.Group(); table.position.set(0.3, 0, -0.45); scene.add(table); table.add(box(1.1, 0.06, 0.6, tm, [0, 0.85, 0]), box(0.12, 0.82, 0.12, tm, [0, 0.41, 0]), box(0.6, 0.04, 0.4, tm, [0, 0.02, 0]));
  const cab = new THREE.Group(); cab.position.set(-1.5, 0, -1.35); scene.add(cab); cab.add(box(1.2, 0.9, 0.45, std(0xf4f4f4, 0.4), [0, 0.45, 0]), box(1.24, 0.04, 0.5, std(0x8aa8b0, 0.3), [0, 0.92, 0]));
  for (const [x, c] of [[-0.3, 0xe85a5a], [0, 0x5ab0e8], [0.3, 0xe8c85a]]) cab.add(box(0.12, 0.2, 0.12, std(c, 0.4), [x, 1.04, 0]));
  const poster = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.8), new THREE.MeshBasicMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = 300; c.height = 400; const x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, 300, 400); x.fillStyle = '#2aa89a'; x.fillRect(0, 0, 300, 90); x.fillStyle = '#fff'; x.font = '900 60px Arial Black, Arial'; x.textAlign = 'center'; x.fillText('VET', 150, 68); x.fillStyle = '#2aa89a'; x.beginPath(); x.arc(150, 230, 80, 0, 7); x.fill(); x.fillStyle = '#fff'; x.fillRect(135, 170, 30, 120); x.fillRect(90, 215, 120, 30); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })() }));
  poster.position.set(1.4, 1.6, -1.59); scene.add(poster);
  const pl = plant(); pl.position.set(2.0, 0, -1.2); scene.add(pl);
  useSky(scene, W.sky.lebombo, { sunAt: PI - 0.3, strength: 0.6 }); lampLight(scene, { at: [0, 2.6, 0], power: 1.3, color: 0xf4fbff });
  return { scene, table };
}

// Your dog just left you a one-star review.
export const CAPTIONS = [
  [0.00, 'Your dog just'],
  [0.72, 'left you a one-star'],
  [1.76, 'review'],
  [2.48, 'Your dog would'],
  [3.12, 'give you five'],
  [3.84, 'stars for providing'],
  [4.96, 'food'],
  [5.44, 'but complain that'],
  [6.40, 'you take too'],
  [7.12, 'long in the bathroom'],
  [8.40, 'Your cat would'],
  [9.20, 'give you one'],
  [9.84, 'star'],
  [10.56, '"Staff is extremely'],
  [11.76, 'disrespectful'],
  [12.64, 'Refused to serve'],
  [13.44, 'breakfast at 4'],
  [14.32, 'AM." A mosquito'],
  [15.84, 'would write'],
  [16.56, '"Excellent food'],
  [17.60, 'Terrible customer service'],
  [19.12, 'Barely escaped alive."'],
  [20.80, 'Cows would complain'],
  [21.92, 'that humans keep'],
  [22.72, 'stealing their milk'],
  [23.60, 'without permission'],
  [24.80, 'Pigeons would give'],
  [25.76, 'your car five'],
  [26.72, 'stars for having'],
  [27.60, 'an excellent public'],
  [28.56, 'toilet'],
  [29.44, 'Meanwhile'],
  [30.08, 'a fish would'],
  [30.64, 'leave a review'],
  [31.52, 'saying'],
  [32.00, '"The food looked'],
  [32.64, 'delicious'],
  [33.28, 'but there was'],
  [33.68, 'a hook inside'],
  [34.72, 'Would not recommend."'],
  [36.16, 'Zoo animals would'],
  [37.20, 'complain about humans'],
  [38.16, 'staring at them'],
  [38.88, 'all day without'],
  [39.60, 'doing anything interesting'],
  [41.36, 'Eventually'],
  [42.16, 'humans would start'],
  [42.96, 'carrying treats everywhere'],
  [44.56, 'to improve their'],
  [45.20, 'ratings'],
  [46.08, 'But the lowest-rated'],
  [47.12, 'humans would be'],
  [47.76, 'veterinarians'],
  [49.12, 'One dog would'],
  [49.84, 'write'],
  [50.48, '"I went there'],
  [50.96, 'for a free'],
  [51.44, 'biscuit'],
  [52.00, 'fell asleep'],
  [52.64, 'and woke up'],
  [53.28, 'missing two important'],
  [54.32, 'body parts." One'],
  [55.68, 'star'],
  [56.32, 'Never going back', 57.63],
];
export const DURATION = 57.83;
export const FADES = [];

// ============ 1: HOOK. Your dog just left you a one-star review. (the hero on the sofa reads it; the dog in its cone glares) ============
function s1({ makeStage }) {
  const { scene, H, f, D, fd } = sofaScene(makeStage);
  const c = camN(34), card = dogCard().attach(scene, c, { y: 0.5, w: 0.8 }), SEG = HOOK_CAM(f, fd);
  return { scene, camera: c, update(t, T) {
    H.play(t, [{ at: 0, do: 'startle', face: 'shock', look: 'down', e: 1.3 }, { at: 0.85, do: 'disbelief', face: 'disbelief', look: D.face }, { at: 1.7, do: 'handsOnHead', face: 'panic', look: c }], { mood: 'tense', T });
    H.M.pose('Sitting_Idle_Loop', t);
    D.play(t, [{ at: 0, legs: 'sit', do: 'type', mood: 'angry' }, { at: 0.85, legs: 'sit', do: 'idle', mood: 'smug', look: H.face }, { at: 1.7, legs: 'sit', do: 'tilt', mood: 'annoyed', look: c }]);
    card.set(t + 10, { in: 0, n: 1, stars: [0, 0], type: [0, 0.01], stamp: 0 });
    seg(c, t, SEG); return {};
  } };
}
// ============ 2a: Your dog would give you five stars for providing food, ============
const T2 = 'Provides food. Excellent service! But takes WAY too long in the bathroom.', C2 = T2.indexOf('But');
function s2a({ makeStage }) {
  const scene = home(makeStage);
  const H = give(makePerson(CAST.ken), 2); H.root.position.set(0.05, 0, 0.15); H.root.rotation.y = 0.55; scene.add(H.root);
  const bag = kibbleBag(); H.grab('r', bag, 'bar'); const f = faceAt(H, 'Idle_Loop');
  const bw = bowl(); bw.position.set(0.5, 0, 0.62); scene.add(bw);
  const D = pet(scene, 'dog', [0.95, 0, 0.95], -2.2); const fd = fw(D, [{ at: 0 }]);
  const kib = []; const km = std(0x8a5a2a, 0.8); for (let i = 0; i < 14; i++) { const k = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 6), km); scene.add(k); kib.push(k); }
  const c = camN(36), card = reviewCard({ who: 'dog', name: 'Buddy', stars: 5, text: T2, badge: 'Verified pet', lines: 3 }).attach(scene, c, { y: 0.52, w: 0.8 });
  const tipAt = V(0.38, 0.85, 0.5), mouth = W3(), down = V(0.5, 0.08, 0.62);
  return { scene, camera: c, update(t, T) {
    H.play(t, [{ at: 0, do: 'stand', face: 'happy', look: bw, armR: { tip: tipAt, dir: [0.3, -1, 0.2] } }, { at: 1.4, do: 'stand', face: 'proud', look: D.face, armR: { tip: tipAt, dir: [0.3, -1, 0.2] } }], { mood: 'joy', T });
    H.M.pose('Idle_Loop', t);
    D.play(t, [{ at: 0, do: 'excited', mood: 'excited', look: bw }, { at: 1.2, do: 'wag', mood: 'grin', look: H.face }, { at: 2.1, do: 'excited', mood: 'happy', look: c }]);
    bag.localToWorld(mouth.set(0, 0.16, 0));
    kib.forEach((k, i) => { const u = (t * 1.6 + i / kib.length) % 1; k.position.lerpVectors(mouth, down, u); k.position.y = mouth.y + (down.y - mouth.y) * u * u; k.visible = t < 2.4; });
    bw.food.scale.setScalar(0.4 + 0.6 * clamp(t / 2)); bw.food.position.y = -0.02 * (1 - clamp(t / 2));
    card.set(t, { in: 0.3, n: 5, stars: [1.2, 2.2], type: span(T2.length, 0, 0.5, C2, 2.6) });
    follow(c, t, tt => lowA(fd, [-0.55 + 0.1 * tt, 0.25, 1.35 - 0.12 * tt], 0.32), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 2b: but complain that you take too long in the bathroom. (outside the bathroom door; the clock races) ============
function s2b({ makeStage }) {
  const { scene, clk } = hallway(makeStage);
  const D = pet(scene, 'dog', [0.4, 0, -0.35], -0.5); const fd = fw(D, [{ at: 0, legs: 'sit' }]);
  const door = V(-0.2, 0.9, -0.95);
  const c = camN(36), card = reviewCard({ who: 'dog', name: 'Buddy', stars: 5, text: T2, badge: 'Verified pet', lines: 3 }).attach(scene, c, { y: 0.52, w: 0.8 });
  return { scene, camera: c, update(t) {
    D.play(t, [{ at: 0, legs: 'sit', do: 'idle', mood: 'annoyed', look: door }, { at: 1.0, legs: 'sit', do: 'paw', mood: 'sad', look: door }, { at: 2.0, legs: 'sit', do: 'tilt', mood: 'annoyed', look: c }]);
    clk.setTime(14 * 60 + 5 + t * 900);
    card.set(t + 5, { in: 0, n: 5, stars: [0, 0], drop: [5.25, 4], type: span(T2.length, C2, 5.1, T2.length, 7.6) });
    seg(c, t, [[0, u => ({ ...lowA(fd, [0.5 + 0.06 * u, 0.15, 1.3 - 0.1 * u], 0.3), fov: 36 })], [1.55, u => ({ pos: [0.9 - 0.05 * u, 1.2, 1.9], look: [0.15, 1.35, -0.6], fov: 38 })]]);
    return {};
  } };
}
// ============ 3: Your cat would give you one star. (night, the cat at the foot of the bed) ============
const T4 = 'Staff is extremely disrespectful. Refused to serve breakfast at 4 AM.', C4 = T4.indexOf('Refused');
function bedNight(makeStage) {
  const scene = stage(makeStage, 6); depthSun(scene, { at: [0, 0.6, -0.3], size: 3 });
  const R = bedroom(scene, W, { on: false }); R.racket.visible = false; R.can.visible = false;
  useSky(scene, W.sky.lebombo, { sunAt: -PI / 2, strength: 0.1 }); windowLight(scene, { from: [2.6, 2.2, -0.2], to: [0, 0.6, -0.3], color: 0x8fb0ff, power: 1.0 });
  const clock = digitalClock('4:00 AM'); clock.position.set(-0.92, 0.53, -0.8); clock.rotation.y = 0.5; scene.add(clock);
  lampLight(scene, { at: [-0.9, 0.75, -0.6], color: 0xff4030, power: 0.25, shadow: false });
  const H = give(makePerson(CAST.ken), 1); H.root.rotation.x = -PI / 2; H.root.position.set(0, 0.64, 0.98); scene.add(H.root);
  const f = faceAt(H, 'Idle_Loop');
  return { scene, H, f, clock };
}
const SLEEP = 'sleepy*1.5';
function s3({ makeStage }) {
  const { scene, H, f } = bedNight(makeStage);
  const C = pet(scene, 'cat', [0.25, 0.62, 0.62], -0.25, { seed: 4 }); const fc = fw(C, [{ at: 0, legs: 'sit' }]);
  const c = camN(36), card = reviewCard({ who: 'cat', name: 'Duchess', stars: 1, text: T4, badge: 'Head of household', lines: 3 }).attach(scene, c, { y: 0.52, w: 0.8 });
  return { scene, camera: c, update(t, T) {
    H.play(t, [{ at: 0, do: 'stand', face: SLEEP, look: 'away' }], { mood: 'tired', T }); H.M.pose('Idle_Loop', t);
    C.play(t, [{ at: 0, legs: 'sit', do: 'idle', mood: 'smug', look: c }, { at: 1.0, legs: 'sit', do: 'tilt', mood: 'annoyed', look: H.face }]);
    card.set(t, { in: 0.6, n: 1, stars: [1.0, 1.35], type: [9, 10] });
    follow(c, t, tt => lowA(fc, [0.12, 0.12, 0.85 - 0.12 * tt], 0.3), { rig: 'tripod' });
    return {};
  } };
}
// ============ 4a: "Staff is extremely disrespectful. (the cat on the pillow yells at the sleeping face; 4:00 AM glows) ============
function s4a({ makeStage }) {
  const { scene, H, f } = bedNight(makeStage);
  const C = pet(scene, 'cat', [-0.36, 0.6, -0.6], 1.6, { seed: 4 }); const fc = fw(C, [{ at: 0, legs: 'sit' }]);
  const c = camN(36), card = reviewCard({ who: 'cat', name: 'Duchess', stars: 1, text: T4, badge: 'Head of household', lines: 3 }).attach(scene, c, { y: 0.52, w: 0.8 });
  return { scene, camera: c, update(t, T) {
    H.play(t, [{ at: 0, do: 'stand', face: SLEEP, look: 'away' }, { at: 1.3, do: 'stand', face: 'sleepy*1.2+annoyed*.4', look: 'away' }], { mood: 'tired', T }); H.M.pose('Idle_Loop', t);
    C.play(t, [{ at: 0, legs: 'sit', do: 'bark', mood: 'angry', look: H.face, talk: true }, { at: 1.0, legs: 'sit', do: 'paw', mood: 'angry', look: H.face }, { at: 1.6, legs: 'sit', do: 'bark', mood: 'angry', look: c, talk: true }]);
    card.set(t, { in: 0, n: 1, stars: [0, 0], type: span(T4.length, 0, 0.1, C4, 1.95) });
    follow(c, t, tt => low(add(f, [-0.12, 0.05, 0.05]), [0.85 - 0.1 * tt, 0.6, 0.95], 0.18), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 4b: Refused to serve breakfast at 4 AM." (the clock close, then the groggy face) ============
function s4b({ makeStage }) {
  const { scene, H, f, clock } = bedNight(makeStage);
  const C = pet(scene, 'cat', [-0.36, 0.6, -0.6], 1.6, { seed: 4 }); const fc = fw(C, [{ at: 0, legs: 'sit' }]);
  const ck = clock.getWorldPosition(W3()).toArray();
  const c = camN(36), card = reviewCard({ who: 'cat', name: 'Duchess', stars: 1, text: T4, badge: 'Head of household', lines: 3 }).attach(scene, c, { y: 0.52, w: 0.8 });
  return { scene, camera: c, update(t, T) {
    H.play(t, [{ at: 0, do: 'stand', face: SLEEP, look: 'away' }, { at: 1.1, do: 'stand', face: 'sleepy*.7+wince*.6', look: C.face }], { mood: 'tired', T }); H.M.pose('Idle_Loop', t);
    C.play(t, [{ at: 0, legs: 'sit', do: 'bark', mood: 'angry', look: H.face, talk: true }, { at: 1.1, legs: 'sit', do: 'paw', mood: 'annoyed', look: H.face }]);
    card.set(t + 5, { in: 0, n: 1, stars: [0, 0], type: span(T4.length, C4, 5, T4.length, 7.1) });
    seg(c, t, [[0, u => ({ ...low(add(ck, [0, 0.07, 0]), [0.25, 0.08, 0.45 - 0.05 * u], 0.28), fov: 36 })], [1.05, u => ({ ...low(add(f, [0.12, 0, -0.02]), [0.35, 0.6 - 0.05 * u, 0.35], 0.3), fov: 36 })]]);
    return {};
  } };
}
// ============ 5a: A mosquito would write, (dusk in the yard: a slap, and it gets away) ============
function s5a({ makeStage }) {
  const scene = yard(makeStage);
  const H = give(makePerson(CAST.ken), 5); H.root.position.set(0, 0, 0); H.root.rotation.y = 0.2; scene.add(H.root);
  const f = faceAt(H, 'Idle_Loop'); const ch = add(f, [0.085, -0.035, 0.03]);
  const m = mosquito({ kind: 'plain', seed: 2, scale: 0.14 }); m.mood('happy'); scene.add(m);
  const SL = 1.15, mp = t => t < SL ? add(ch, [0.02, 0.01 * Math.sin(t * 6), 0.035]) : add(ch, [0.35 * (t - SL) * 2.2, 0.5 * (t - SL) * 1.6, 0.6 * (t - SL)]);
  const c = camN(36);
  return { scene, camera: c, update(t, T) {
    H.play(t, [{ at: 0, do: 'stand', face: 'neutral', look: 'away' }, { at: 0.75, do: 'stand', face: 'determined', look: 'away', armL: { to: { on: 'cheekL', off: [0.05, 0, 0.09] } } }, { at: SL - 0.08, do: 'stand', face: 'wince', look: 'away', armL: { to: { on: 'cheekL', off: [0.01, 0, 0.02] } } }, { at: SL + 0.55, do: 'faceRub', face: 'angry', look: m }], { mood: 'tense', T });
    H.M.pose('Idle_Loop', t);
    m.position.set(...mp(t)); m.lookAt(...(t < SL ? add(ch, [0.3, 0.1, 0.6]) : add(mp(t + 0.1), [0, 0, 0.05]))); m.mood(t < 0.9 ? 'happy' : 'scared'); m.update(t, t < SL - 0.3 ? { legs: 0, amp: 0.3, bob: 0.2 } : { rate: 90, amp: 1.2 });
    seg(c, t, [[0, u => ({ pos: add(ch, [0.18, 0.05, 0.32 - 0.03 * u]), look: add(ch, [-0.02, 0.02, 0]), fov: 36 })], [0.85, u => ({ pos: add(f, [0.45, -0.02, 0.95 - 0.05 * u]), look: add(f, [0.12, -0.06, 0]), fov: 36 })]]);
    return {};
  } };
}
// ============ 5b: "Excellent food. Terrible customer service. Barely escaped alive." (it flies off, panting) ============
const T5 = 'Excellent food. Terrible customer service. Barely escaped alive.';
function s5b({ makeStage }) {
  const scene = yard(makeStage);
  const H = give(makePerson(CAST.ken), 6); H.root.position.set(-0.4, 0, -0.6); H.root.rotation.y = 0.5; scene.add(H.root);
  const m = mosquito({ kind: 'plain', seed: 2, scale: 0.3 }); scene.add(m);
  const mp = tt => [0.1 + 0.18 * tt, 1.45 + 0.04 * Math.sin(tt * 3), 0.5 + 0.12 * tt];
  const c = camN(36), card = reviewCard({ who: 'mosquito', name: 'Mo', stars: 2, text: T5, badge: 'Night customer', lines: 3 }).attach(scene, c, { y: 0.52, w: 0.8 });
  return { scene, camera: c, update(t, T) {
    H.play(t, [{ at: 0, do: 'faceRub', face: 'annoyed', look: m }, { at: 1.6, do: 'swat', face: 'angry', look: m, e: 1.2 }], { mood: 'angry', T }); H.M.pose('Idle_Loop', t);
    const p = mp(t); m.position.set(...p); m.lookAt(...add(p, [0.35, -0.05, 1])); m.mood(t < 1.2 ? 'scared' : 'sad'); m.talk(0.4 + 0.4 * Math.abs(Math.sin(t * 9))); m.update(t, { rate: 80, amp: 1 });
    card.set(t, { in: 0.1, n: 2, stars: [0.3, 0.6], type: span(T5.length, 0, 0.2, T5.length, 3.0) });
    follow(c, t, tt => lowA(mp(tt), [0.2, 0.04, 0.55], 0.3), { rig: 'handheld' });
    return {};
  } };
}
// ============ 6a: Cows would complain that humans keep (the hero drinks from the carton; the cow stares) ============
const T6 = 'They keep taking our milk. Nobody ever asked us. Not once.';
function s6a({ makeStage }) {
  const scene = farm(makeStage);
  const H = give(makePerson(CAST.ken), 7); H.root.position.set(0.55, 0, 0.35); H.root.rotation.y = -0.35; scene.add(H.root);
  const mk = milkCarton(); H.grab('r', mk, 'mug'); const f = faceAt(H, 'Idle_Loop');
  const K = pet(scene, 'cow', [-0.55, 0, -1.25], 0.45, { seed: 5 }); const fk = fw(K, [{ at: 0 }]);
  const c = camN(36);
  return { scene, camera: c, update(t, T) {
    H.play(t, [{ at: 0, do: 'stand', face: 'happy', look: 'away', armR: { tip: { on: 'mouth', off: [0, -0.005, 0.012] } } }, { at: 1.2, do: 'stand', face: 'smug', look: K.face, armR: { to: V(f[0] - 0.05, f[1] - 0.45, f[2] + 0.25) } }], { mood: 'joy', T });
    H.M.pose('Idle_Loop', t);
    K.play(t, [{ at: 0, do: 'idle', mood: 'confused', look: mk }, { at: 0.9, do: 'shock', mood: 'shock', look: mk }, { at: 1.5, do: 'idle', mood: 'angry', look: H.face }]);
    follow(c, t, tt => ({ pos: [0.35 + 0.1 * tt, 1.45, 3.1 - 0.25 * tt], look: [0.0, 1.35, -0.4] }), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 6b: stealing their milk without permission. (the offended cow, the carton in front) ============
function s6b({ makeStage }) {
  const scene = farm(makeStage);
  const H = give(makePerson(CAST.ken), 7); H.root.position.set(0.55, 0, 0.35); H.root.rotation.y = -0.35; scene.add(H.root);
  const mk = milkCarton(); H.grab('r', mk, 'mug'); const f = faceAt(H, 'Idle_Loop');
  const K = pet(scene, 'cow', [-0.55, 0, -1.25], 0.45, { seed: 5 }); const fk = fw(K, [{ at: 0 }]);
  const c = camN(36), card = reviewCard({ who: 'cow', name: 'Daisy', stars: 1, text: T6, badge: 'Supplier', lines: 3 }).attach(scene, c, { y: 0.52, w: 0.8 });
  return { scene, camera: c, update(t, T) {
    H.play(t, [{ at: 0, do: 'stand', face: 'smug', look: K.face, armR: { to: V(f[0] - 0.05, f[1] - 0.45, f[2] + 0.25) } }, { at: 1.2, do: 'stand', face: 'worried', look: K.face, armR: { to: V(f[0] - 0.05, f[1] - 0.45, f[2] + 0.25) } }], { mood: 'calm', T }); H.M.pose('Idle_Loop', t);
    K.play(t, [{ at: 0, do: 'idle', mood: 'disgust', look: mk, talk: true }, { at: 1.1, do: 'tilt', mood: 'angry', look: c }]);
    card.set(t, { in: 0.1, n: 1, stars: [0.3, 0.5], type: span(T6.length, 0, 0.2, T6.length, 1.9) });
    follow(c, t, tt => lowA(fk, [0.45 + 0.05 * tt, 0.05, 1.5 - 0.15 * tt], 0.3), { rig: 'tripod' });
    return {};
  } };
}
// ============ 7a: Pigeons would give your car five stars (the shiny car, the pigeon on the lamp above) ============
const PIG = [0.8, 3.11, -0.2];
function carScene(makeStage) {
  const scene = street(makeStage);
  const car = carModern(0xd8262a); car.scale.setScalar(0.85); car.rotation.y = PI / 2; car.position.set(0.1, 0, -0.2); scene.add(car);
  const P = pigeon({ seed: 3, scale: 1.3 }); P.position.set(...PIG); scene.add(P); const fp = fw(P, [{ at: 0 }]);
  const H = give(makePerson(CAST.ken), 8); H.root.position.set(-2.4, 0, 0.75); H.root.rotation.y = 0.9; scene.add(H.root);
  const f = faceAt(H, 'Idle_Loop');
  return { scene, car, P, fp, H, f };
}
const T7 = 'Excellent public toilet. Always clean. Will come again!';
function s7a({ makeStage }) {
  const { scene, car, P, fp, H, f } = carScene(makeStage);
  const c = camN(36);
  return { scene, camera: c, update(t, T) {
    H.play(t, [{ at: 0, do: 'hipsProud', face: 'proud', look: car }, { at: 1.4, do: 'stand', face: 'grin', look: c }], { mood: 'joy', T }); H.M.pose('Idle_Loop', t);
    P.play(t, [{ at: 0, do: 'bob', mood: 'happy', look: [0.8, 0.9, -0.2] }, { at: 1.3, do: 'peck', mood: 'smug', look: [0.8, 0.9, -0.2] }, { at: 2.0, do: 'idle', mood: 'grin', look: c }]);
    seg(c, t, [[0, u => ({ pos: [-0.6 + 0.2 * u, 1.3, 4.6 - 0.2 * u], look: [-0.2, 1.75, -0.3], fov: 38 })], [1.3, u => ({ ...lowA(fp, [0.12, -0.12, 0.75 - 0.08 * u], 0.12), fov: 36 })]]);
    return {};
  } };
}
// ============ 7b: for having an excellent public toilet. (splat on the windscreen; the owner's face) ============
function s7b({ makeStage }) {
  const { scene, car, P, fp, H, f } = carScene(makeStage);
  const blob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), std(0xf4f4ee, 0.3)); scene.add(blob);
  const splat = new THREE.Mesh(new THREE.CircleGeometry(0.16, 20), std(0xf4f4ee, 0.3)); splat.rotation.x = -PI / 2 + 0.55; splat.rotation.order = 'YXZ'; splat.rotation.y = PI / 2; splat.position.set(0.8, 0.96, -0.2); scene.add(splat);
  const DROP = 0.15, LAND = 0.6;
  const c = camN(36), card = reviewCard({ who: 'pigeon', name: 'Gary', stars: 5, text: T7, badge: 'Local guide', lines: 3 }).attach(scene, c, { y: 0.52, w: 0.8 });
  return { scene, camera: c, update(t, T) {
    H.play(t, [{ at: 0, do: 'stand', face: 'proud', look: car }, { at: LAND + 0.05, do: 'startle', face: 'shock', look: car, e: 1.3 }, { at: 1.4, do: 'handsOnHead', face: 'disbelief', look: P }], { mood: 'tense', T }); H.M.pose('Idle_Loop', t);
    P.play(t, [{ at: 0, do: 'squat', mood: 'smug', look: [0.8, 0.9, -0.2] }, { at: LAND, do: 'bob', mood: 'grin', look: c }]);
    const k = range(t, DROP, LAND); blob.visible = t > DROP && t < LAND; blob.position.set(0.8, 3.0 - 2.05 * k * k, -0.2); blob.scale.set(1, 1.4, 1);
    splat.visible = t >= LAND; splat.scale.setScalar(0.3 + 0.7 * clamp((t - LAND) / 0.12));
    card.set(t, { in: 0.75, n: 5, stars: [0.9, 1.5], type: span(T7.length, 0, 1.0, T7.length, 1.9) });
    seg(c, t, [[0, u => ({ pos: [2.9, 1.35, 2.9], look: [0.8, 1.95, -0.2], fov: 38 })], [0.95, u => ({ ...low(add(f, [0.05, 0, 0]), [0.55, 0.05, 1.05 - 0.08 * u], 0.3), fov: 36 })]]);
    return {};
  } };
}
// ============ 8a: Meanwhile, a fish would leave a review saying, (it swims up to the worm on the hook) ============
const HOOK = [0, 0.95, 0], T8 = 'The food looked delicious, but there was a hook inside. Would not recommend.', C8 = T8.indexOf('Would');
function fishScene(makeStage) { const scene = sea(makeStage); const L = hookLine({ len: 3 }); L.position.set(...HOOK); scene.add(L); const F = fish({ seed: 2 }); scene.add(F); return { scene, L, F }; }
function s8a({ makeStage }) {
  const { scene, L, F } = fishScene(makeStage);
  const fx = tt => -1.3 + 1.05 * easeOut(clamp(tt / 2.4));
  const c = camN(36);
  return { scene, camera: c, update(t) {
    scene.tick(t); L.rotation.z = 0.03 * Math.sin(t * 1.2);
    F.position.set(fx(t), 0.93 + 0.03 * Math.sin(t * 2), 0.02); F.rotation.y = PI / 2;
    F.play(t, [{ at: 0, do: 'swim', mood: 'excited', look: L.worm }, { at: 1.6, do: 'idle', mood: 'happy', look: L.worm, talk: true }]);
    follow(c, t, tt => ({ pos: [fx(tt) + 0.55, 1.02, 1.05], look: [fx(tt) + 0.3, 1.0, 0] }), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 8b: "The food looked delicious, but there was a hook inside. (it eyes the hook) ============
function s8b({ makeStage }) {
  const { scene, L, F } = fishScene(makeStage);
  F.position.set(-0.26, 0.93, 0.02); F.rotation.y = PI / 2 - 0.5; const ff = fw(F, [{ at: 0 }]);
  const c = camN(36), card = reviewCard({ who: 'fish', name: 'Finn', stars: 1, text: T8, badge: 'Lives nearby', lines: 3 }).attach(scene, c, { y: 0.52, w: 0.8 });
  return { scene, camera: c, update(t) {
    scene.tick(t); L.rotation.z = 0.03 * Math.sin(t * 1.2); F.position.y = 0.93 + 0.02 * Math.sin(t * 2);
    F.play(t, [{ at: 0, do: 'idle', mood: 'happy', look: L.worm }, { at: 0.9, do: 'idle', mood: 'suspicious', look: L }, { at: 1.9, do: 'idle', mood: 'shock', look: L }]);
    card.set(t, { in: 0, n: 1, stars: [0.2, 0.4], type: span(T8.length, 0, 0.1, C8, 2.6) });
    follow(c, t, tt => lowA(add(ff, [0.12, 0, 0]), [0.55, 0.05, 0.75 - 0.1 * tt], 0.3), { rig: 'tripod' });
    return {};
  } };
}
// ============ 8c: Would not recommend." (it turns its back and swims off) ============
function s8c({ makeStage }) {
  const { scene, L, F } = fishScene(makeStage);
  const c = camN(36), card = reviewCard({ who: 'fish', name: 'Finn', stars: 1, text: T8, badge: 'Lives nearby', lines: 3 }).attach(scene, c, { y: 0.52, w: 0.8 });
  const ry = tt => tt < 0.8 ? PI / 2 - 0.5 - 0.9 * easeInOut(clamp(tt / 0.35)) : 0.17 - (PI / 2 + 0.17) * easeInOut(clamp((tt - 0.8) / 0.25)), fxx = tt => -0.26 - 1.6 * Math.max(0, tt - 0.9) ** 1.4;
  return { scene, camera: c, update(t) {
    scene.tick(t); L.rotation.z = 0.03 * Math.sin(t * 1.2);
    F.position.set(fxx(t), 0.93, 0.02); F.rotation.y = ry(t);
    F.play(t, [{ at: 0, do: 'idle', mood: 'disgust', look: c, talk: true }, { at: 0.85, do: 'dart', mood: 'annoyed' }]);
    card.set(t + 5, { in: 0, n: 1, stars: [0, 0], type: span(T8.length, C8, 5, T8.length, 6.0) });
    follow(c, t, tt => ({ pos: [fxx(tt) + 0.1, 1.05, 1.75], look: [fxx(tt) - 0.05, 1.08, 0] }), { rig: 'handheld' });
    return {};
  } };
}
// ============ 9a: Zoo animals would complain about humans staring at them (over the chimp's shoulder at the gawkers) ============
const T9 = 'They stare at us all day. They never do anything interesting.';
function zooScene(makeStage) {
  const scene = zoo(makeStage);
  const ch = chimp({ kind: 'plain', seed: 4 }); ch.position.set(0, 0.05, -0.2); scene.add(ch);
  const A = give(makePerson(CAST.anna), 11), K = give(makePerson(CAST.kid), 12), Wt = give(makePerson(CAST.walt), 13, { mirror: true });
  [[A, -0.75], [K, 0.05], [Wt, 0.8]].forEach(([p, x], i) => { p.root.position.set(x, 0, 2.05 + (i % 2) * 0.12); p.root.rotation.y = PI - x * 0.25; scene.add(p.root); });
  const ph = take(A, 'r', 'phone'); const fa = faceAt(A, 'Idle_Loop'), fk = faceAt(K, 'Idle_Loop'), fwt = faceAt(Wt, 'Idle_Loop');
  return { scene, ch, A, K, Wt, fa, fk, fwt };
}
function s9a({ makeStage }) {
  const { scene, ch, A, K, Wt, fa } = zooScene(makeStage);
  const c = camN(36);
  return { scene, camera: c, update(t, T) {
    ch.play(t, [{ at: 0, do: 'idle', legs: 'sit', mood: 'sleepy', look: K.face }]);
    A.play(t, [{ at: 0, do: 'stand', face: 'awe', look: ch.face, armR: { tip: V(fa[0] + 0.05, fa[1] - 0.05, fa[2] - 0.35) } }], { mood: 'calm', T }); A.M.pose('Idle_Loop', t);
    K.play(t, [{ at: 0, do: 'stand', face: 'surprised', look: ch.face }, { at: 1.2, do: 'pointAt', opt: { to: ch.face }, face: 'glee', look: ch.face }], { mood: 'joy', T }); K.M.pose('Idle_Loop', t + 1);
    Wt.play(t, [{ at: 0, do: 'stand', face: 'neutral', look: ch.face }], { mood: 'calm', T }); Wt.M.pose('Idle_Loop', t + 2.3);
    follow(c, t, tt => ({ pos: [0.6 - 0.08 * tt, 1.6, -1.7 + 0.1 * tt], look: [-0.3, 1.2, 2.0] }), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 9b: all day without doing anything interesting. (the bored chimp, chin on hand, yawns) ============
function s9b({ makeStage }) {
  const { scene, ch, A, K, Wt } = zooScene(makeStage);
  ch.play(0, [{ at: 0, do: 'think', legs: 'sit' }]); ch.updateMatrixWorld(true); const fc = ch.face.getWorldPosition(W3()).toArray();
  const c = camN(36), card = reviewCard({ who: 'chimp', name: 'Kofi', stars: 2, text: T9, badge: 'Resident', lines: 3 }).attach(scene, c, { y: 0.52, w: 0.8 });
  return { scene, camera: c, update(t, T) {
    ch.play(t, [{ at: 0, do: 'think', legs: 'sit', mood: 'sleepy', look: K.face }, { at: 1.0, do: 'think', legs: 'sit', mood: 'shock', talk: true, look: c }, { at: 1.7, do: 'shrug', legs: 'sit', mood: 'confused', look: c }]);
    A.play(t, [{ at: 0, do: 'stand', face: 'awe', look: ch.face }], { mood: 'calm', T }); A.M.pose('Idle_Loop', t);
    K.play(t, [{ at: 0, do: 'stand', face: 'happy', look: ch.face }], { mood: 'joy', T }); K.M.pose('Idle_Loop', t + 1);
    Wt.play(t, [{ at: 0, do: 'stand', face: 'neutral', look: ch.face }], { mood: 'calm', T }); Wt.M.pose('Idle_Loop', t + 2.3);
    card.set(t, { in: 0.1, n: 2, stars: [0.3, 0.6], type: span(T9.length, 0, 0.2, T9.length, 2.3) });
    follow(c, t, tt => lowA(fc, [0.25, 0.02, 1.05 - 0.12 * tt], 0.3), { rig: 'tripod' });
    return {};
  } };
}
// ============ 10a: Eventually, humans would start carrying treats everywhere (the hero walks with a treat bag; his rating climbs) ============
function s10a({ makeStage }) {
  const scene = street(makeStage);
  const H = give(makePerson(CAST.ken), 9); H.root.rotation.y = PI / 2; scene.add(H.root);
  const bag = treatBag(0x2a9ad8); H.grab('l', bag, 'bar');
  const D = pet(scene, 'dog', [0, 0, 0], PI / 2, { seed: 3 });
  const B = ratingBadge(); scene.add(B);
  const x = tt => -1.8 + 1.3 * tt;
  const c = camN(36);
  return { scene, camera: c, update(t, T) {
    H.root.position.set(x(t), 0, 0.55);
    H.play(t, [{ at: 0, do: 'stand', face: 'happy', look: D.face }, { at: 1.3, do: 'stand', face: 'proud', look: c }], { mood: 'joy', T }); H.M.pose('Walk_Loop', t);
    D.position.set(x(t) + 0.75, 0, 1.0); D.play(t, [{ at: 0, legs: 'trot', do: 'excited', mood: 'excited', look: bag }]);
    B.position.set(x(t), 2.2, 0.55); B.set((2.1 + 2.8 * clamp((t - 0.5) / 1.6)).toFixed(1), t > 1.9 ? '#3ad06a' : '#ffb400');
    follow(c, t, tt => ({ pos: [x(tt) + 2.3, 1.35, 3.0], look: [x(tt) + 0.25, 1.45, 0.55] }), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 10b: to improve their ratings. (a woman crouches with a treat for a cat; a man with a bag and pigeons behind) ============
function s10b({ makeStage }) {
  const scene = street(makeStage);
  const M = give(makePerson(CAST.maya), 14); M.root.position.set(-0.2, 0, 0.6); M.root.rotation.y = PI / 2 - 0.3; scene.add(M.root);
  const bs = biscuit(); M.grab('r', bs, 'ball'); const bag = treatBag(0xd8402a); M.grab('l', bag, 'bar'); const fm = faceAt(M, 'Crouch_Idle_Loop');
  const C = pet(scene, 'cat', [0.55, 0, 0.75], -PI / 2 + 0.3, { seed: 6 }); const fc = fw(C, [{ at: 0, legs: 'sit' }]);
  const J = give(makePerson(CAST.joe), 15); J.root.rotation.y = -PI / 2; scene.add(J.root); const jb = treatBag(0x3aa84a); J.grab('r', jb, 'bar');
  const pg = [0, 1, 2].map(i => { const p = pigeon({ seed: 7 + i, scale: 1.1 }); p.rotation.y = -PI / 2; scene.add(p); return p; });
  const B = ratingBadge(); B.position.set(-0.2, 1.75, 0.6); scene.add(B);
  const jx = tt => 1.6 - 1.2 * tt;
  const c = camN(36);
  return { scene, camera: c, update(t, T) {
    M.play(t, [{ at: 0, do: 'stand', face: 'happy', look: c, armR: { tip: V(fc[0] - 0.08, fc[1] - 0.02, fc[2] + 0.02) } }, { at: 1.2, do: 'stand', face: 'glee', look: c, armR: { tip: V(fc[0] - 0.06, fc[1] - 0.03, fc[2] + 0.02) } }], { mood: 'joy', T }); M.M.pose('Crouch_Idle_Loop', t);
    C.play(t, [{ at: 0, legs: 'sit', do: 'idle', mood: 'suspicious', look: bs }, { at: 0.9, legs: 'sit', do: 'idle', mood: 'happy', look: bs, talk: true }]);
    J.root.position.set(jx(t), 0.15, -2.5); J.play(t, [{ at: 0, do: 'stand', face: 'happy', look: 'down' }], { mood: 'joy', T }); J.M.pose('Walk_Loop', t);
    pg.forEach((p, i) => { p.position.set(jx(t) - 0.45 - i * 0.3, 0.15, -2.2 + (i % 2) * 0.25); p.play(t + i, [{ at: 0, do: 'bob', mood: 'excited', look: jb }]); });
    B.set((3.2 + 1.8 * clamp((t - 0.3) / 1.4)).toFixed(1), t > 1.7 ? '#3ad06a' : '#ffb400');
    follow(c, t, tt => ({ pos: [1.55 - 0.1 * tt, 0.6, 1.95 - 0.1 * tt], look: [0.1, 0.85, 0.5] }), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 11: But the lowest-rated humans would be veterinarians. (the vet smiles; the rating crashes; patients glare) ============
function s11({ makeStage }) {
  const { scene } = clinic(makeStage);
  const V0 = give(makePerson(CAST.doc), 16); V0.root.position.set(0.3, 0, -1.0); V0.root.rotation.y = 0.1; scene.add(V0.root);
  const cb = take(V0, 'l', 'paper'); const fv = faceAt(V0, 'Idle_Talking_Loop');
  scene.add(box(1.1, 0.42, 0.4, std(0x7a8a9a, 0.6), [-0.25, 0.21, 0.2])); const D = pet(scene, 'dog', [-0.47, 0.42, 0.2], 0.4, { seed: 3 }), C = pet(scene, 'cat', [0.0, 0.42, 0.25], 0.2, { seed: 4 });
  const B = ratingBadge({ w: 0.9, h: 0.4 }); B.position.set(0.3, 2.3, -0.95); scene.add(B);
  const c = camN(38);
  return { scene, camera: c, update(t, T) {
    V0.play(t, [{ at: 0, do: 'explain', face: 'grin', look: c, speak: false }, { at: 1.8, do: 'stand', face: 'happy', look: D.face }], { mood: 'joy', T }); V0.M.pose('Idle_Talking_Loop', t);
    D.play(t, [{ at: 0, legs: 'sit', do: 'idle', mood: 'angry', look: V0.face }, { at: 1.8, legs: 'sit', do: 'bark', mood: 'angry', look: V0.face, talk: true }]);
    C.play(t, [{ at: 0, legs: 'sit', do: 'idle', mood: 'suspicious', look: V0.face }, { at: 2.0, legs: 'sit', do: 'tilt', mood: 'annoyed', look: c }]);
    const k = clamp((t - 1.4) / 0.9); B.set((4.8 - 4.7 * easeInOut(k)).toFixed(1), k > 0.5 ? '#ff3a3a' : '#ffb400'); B.position.y = 2.3 - 0.05 * Math.sin(k * PI * 6) * (1 - k);
    seg(c, t, [[0, u => ({ pos: [0.1 + 0.1 * u, 1.2, 4.2 - 0.2 * u], look: [-0.05, 1.32, -0.4], fov: 38 })], [1.5, u => ({ pos: [0.55, 1.75, 2.0 - 0.15 * u], look: [0.3, 1.95, -0.9], fov: 36 })]]);
    return {};
  } };
}
// ============ 12: One dog would write... (the dog in its cone, typing on the sofa) ============
function s12({ makeStage }) {
  const scene = home(makeStage);
  const D = pet(scene, 'dog', DOG_SEAT, -0.35, { cone: true }); const ph = phoneProp(); ph.rotation.set(-1.2, 0, 0); ph.position.set(0, -0.02, 0.06); D.paw.add(ph);
  const fd = fw(D, [{ at: 0, legs: 'sit' }]);
  const c = camN(36), card = dogCard().attach(scene, c, { y: 0.5, w: 0.8 });
  return { scene, camera: c, update(t) {
    D.play(t, [{ at: 0, legs: 'sit', do: 'idle', mood: 'groggy', look: ph }, { at: 0.45, legs: 'sit', do: 'type', mood: 'angry' }]);
    card.set(t, { in: 0.5, n: 1, stars: [0.7, 0.95], type: [9, 10] });
    follow(c, t, tt => lowA(fd, [0.35, 0.12, 0.95 - 0.15 * tt], 0.3), { rig: 'tripod' });
    return {};
  } };
}
// ============ 13a: "I went there for a free biscuit, fell asleep, (on the exam table: the biscuit, then sleep) ============
const C13 = DOGTEXT.indexOf('and woke');
function s13a({ makeStage }) {
  const { scene } = clinic(makeStage);
  const D = pet(scene, 'dog', [0.1, 0.88, -0.4], PI / 2 - 0.75, { seed: 3 }); const fd = fw(D, [{ at: 0 }]);
  const V0 = give(makePerson(CAST.doc), 16); V0.root.position.set(0.82, 0, -0.62); V0.root.rotation.y = -PI / 2 + 0.55; scene.add(V0.root);
  const bs = biscuit(); V0.grab('r', bs, 'ball'); const fv = faceAt(V0, 'Idle_Loop');
  const EAT = 0.75, NAP = 1.45;
  const c = camN(36), card = dogCard().attach(scene, c, { y: 0.5, w: 0.8 });
  return { scene, camera: c, update(t, T) {
    bs.visible = t < EAT;
    V0.play(t, [{ at: 0, do: 'stand', face: 'grin', look: D.face, armR: { tip: V(fd[0] + 0.1, fd[1] - 0.05, fd[2] + 0.02) } }, { at: EAT + 0.1, do: 'stand', face: 'mischief', look: c }], { mood: 'joy', T }); V0.M.pose('Idle_Loop', t);
    D.play(t, [{ at: 0, do: 'excited', mood: 'excited', look: bs }, { at: EAT, do: 'wag', mood: 'happy', talk: true, look: V0.face }, { at: NAP, legs: 'lie', do: 'sleep', mood: 'sleepy' }]);
    card.set(t + 5, { in: 0, n: 1, stars: [0, 0], type: span(DOGTEXT.length, 0, 5.05, C13, 7.0) });
    follow(c, t, tt => ({ pos: [0.5, 1.75, 2.75 - 0.2 * tt], look: [0.5, 1.55, -0.5] }), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 13b: and woke up missing two important body parts." (recovery: groggy in the cone, a look back, shock) ============
function s13b({ makeStage }) {
  const { scene } = clinic(makeStage);
  const mat = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.06, 0.9), std(0x5a8ad8, 0.95)); mat.position.set(0, 0.03, 0.2); mat.receiveShadow = true; scene.add(mat);
  const D = pet(scene, 'dog', [0.05, 0.06, 0.2], 0.55, { cone: true, seed: 3 }); const fd = fw(D, [{ at: 0, legs: 'lie' }]);
  const rear = V(-0.25, 0.25, -0.2);
  const c = camN(36), card = dogCard().attach(scene, c, { y: 0.5, w: 0.8 });
  return { scene, camera: c, update(t) {
    D.play(t, [{ at: 0, legs: 'lie', do: 'sleep', mood: 'sleepy' }, { at: 0.5, legs: 'lie', do: 'idle', mood: 'groggy', derp: true }, { at: 1.3, legs: 'lie', do: 'idle', mood: 'confused', look: rear }, { at: 2.0, legs: 'lie', do: 'shock', mood: 'shock', look: c }]);
    card.set(t + 5, { in: 0, n: 1, stars: [0, 0], type: span(DOGTEXT.length, C13, 5.0, DOGTEXT.length, 7.5) });
    follow(c, t, tt => lowA(fd, [0.3, 0.22, 0.95 - 0.12 * tt], 0.3), { rig: 'handheld' });
    return {};
  } };
}
// ============ 14: One star. Never going back. (the stamp lands; back to the sofa and the hero's face: the loop) ============
function s14({ makeStage }) {
  const { scene, H, f, D, fd } = sofaScene(makeStage);
  const c = camN(34), card = dogCard().attach(scene, c, { y: 0.5, w: 0.8 }), SEG = HOOK_CAM(f, fd), CUT = 1.3;
  return { scene, camera: c, update(t, T) {
    H.play(t, [{ at: 0, do: 'stand', face: 'confused', look: 'down' }, { at: CUT, do: 'startle', face: 'shock', look: 'down', e: 1.3 }], { mood: 'tense', T }); H.M.pose('Sitting_Idle_Loop', t);
    D.play(t, [{ at: 0, legs: 'sit', do: 'type', mood: 'angry' }]);
    card.set(t + 10, { in: 0, n: 1, stars: [0, 0], type: [0, 0.01], stamp: 10.35 });
    seg(c, t, [[0, u => ({ ...lowA(fd, [0.3, 0.1, 0.85 - 0.08 * u], 0.3), fov: 34 })], [CUT, u => SEG[0][1](Math.max(0, u - 0.6) * 0)]]);
    return {};
  } };
}

export const SHOTS = [
  { start: 0.00, end: 2.40, build: lit(s1, 'warmRoom'), hook: true, qaIgnore: ['person1'] },
  { start: 2.40, end: 5.36, build: lit(s2a, 'warmRoom'), in: 'whip', qaIgnore: ['person1', 'person2'] },
  { start: 5.36, end: 8.32, build: lit(s2b, 'warmRoom'), qaIgnore: ['person1'] },
  { start: 8.32, end: 10.48, build: lit(s3, 'nightRoom'), in: 'whip', qaIgnore: ['person1'] },
  { start: 10.48, end: 12.56, build: lit(s4a, 'nightRoom'), qaIgnore: ['person1', 'text'] },
  { start: 12.56, end: 14.84, build: lit(s4b, 'nightRoom'), qaIgnore: ['no', 'person1', 'person2', 'text'] },
  { start: 14.84, end: 17.50, build: lit(s5a, 'sunset'), qaIgnore: ['person1'], ramp: [[1.0, 0.5, 0.4]], impacts: [[15.99, 1]] },
  { start: 17.50, end: 20.72, build: lit(s5b, 'sunset'), qaIgnore: ['person1'] },
  { start: 20.72, end: 22.64, build: lit(s6a, 'sunny'), in: 'whip', qaIgnore: ['person1', 'person2'] },
  { start: 22.64, end: 24.72, build: lit(s6b, 'sunny'), qaIgnore: ['person1', 'person2'] },
  { start: 24.72, end: 27.40, build: lit(s7a, 'sunny'), in: 'whip', qaIgnore: ['person1'] },
  { start: 27.40, end: 29.36, build: lit(s7b, 'sunny'), impacts: [[28.0, 0.6]] },
  { start: 29.36, end: 31.90, build: lit(s8a, 'coldRoom'), in: 'whip', qaIgnore: ['person1'] },
  { start: 31.90, end: 34.60, build: lit(s8b, 'coldRoom') },
  { start: 34.60, end: 36.08, build: lit(s8c, 'coldRoom') },
  { start: 36.08, end: 38.70, build: lit(s9a, 'sunny'), in: 'whip', qaIgnore: ['person1', 'person2'] },
  { start: 38.70, end: 41.28, build: lit(s9b, 'sunny') },
  { start: 41.28, end: 43.80, build: lit(s10a, 'sunny'), in: 'whip', qaIgnore: ['person2'] },
  { start: 43.80, end: 46.00, build: lit(s10b, 'sunny'), qaIgnore: ['person2', 'person4', 'person5', 'person6', 'text'] },
  { start: 46.00, end: 49.04, build: lit(s11, 'hospital'), qaIgnore: ['person1'], in: 'glitch', impacts: [[47.76, 0.7]] },
  { start: 49.04, end: 50.40, build: lit(s12, 'warmRoom'), in: 'whip' },
  { start: 50.40, end: 52.56, build: lit(s13a, 'hospital'), qaIgnore: ['person1'] },
  { start: 52.56, end: 55.28, build: lit(s13b, 'hospital') },
  { start: 55.28, end: DURATION + 1, build: lit(s14, 'warmRoom'), loop: true, impacts: [[55.68, 0.8]], qaIgnore: ['person1'] },
];
