import * as THREE from 'three';
import { V, cam, place, shake, kf, range, easeOut, easeInOut, clamp, moves, move, frameOn, HOOK_ANGLES } from './anim.js';
import { LOOKS, lit, stage, studioFloor, hill } from './lib.js';
import { makeStick, POSES, walkPose } from './stick.js';
import { makeHand } from './hands.js';
import { accessorize } from './accessories.js';
import { dressRoom, dressDesk, dressOutdoor, extras, dust, embers, smoke, birds } from './dressing.js';
import { WORDS } from './words.js';
import { oldTown, villager, dancePose, danceStage, drum, pipe, feltHat } from './medieval.js';
import { labelTex, paper, desk, glasses } from './things.js';

// In 1518, people in a European city started dancing — and some reportedly danced until they died.
export const CAPTIONS = [
  [0.16, 'In 1518'],
  [1.52, 'people in a European'],
  [2.56, 'city started dancing'],
  [3.64, '— and some'],
  [4.64, 'reportedly danced until'],
  [5.92, 'they died'],
  [6.88, 'It happened in Strasbourg'],
  [8.40, 'in modern-day France'],
  [9.92, 'According to historical'],
  [11.04, 'accounts'],
  [11.52, 'a woman suddenly'],
  [12.40, 'began dancing uncontrollably'],
  [14.00, 'in the street'],
  [14.96, 'Soon'],
  [15.36, 'dozens of others'],
  [16.16, 'joined her'],
  [17.12, 'Eventually'],
  [17.76, 'reports suggest hundreds'],
  [19.20, 'were affected'],
  [20.16, 'Some kept dancing'],
  [21.20, 'for days'],
  [21.92, 'apparently unable to stop'],
  [23.92, 'Officials even arranged'],
  [25.04, 'music and dancing'],
  [26.08, 'spaces'],
  [26.56, 'hoping the strange'],
  [27.44, 'episode would end'],
  [28.80, 'But it only'],
  [29.36, 'made the situation'],
  [30.16, 'more bizarre'],
  [31.52, 'Historians still debate'],
  [32.96, 'exactly what caused'],
  [34.08, 'it'],
  [34.56, 'One leading explanation'],
  [35.68, 'is mass psychogenic'],
  [36.96, 'illness triggered by extreme'],
  [38.48, 'stress'],
  [39.36, 'Imagine a whole'],
  [40.32, 'city caught in a'],
  [41.28, 'dancing epidemic —'],
  [42.64, 'with nobody knowing'],
  [43.60, 'why', 44.46],
];
export const DURATION = 44.66;
export const FADES = [];

// ---------- shared helpers ----------
const W3 = () => new THREE.Vector3();
const headPos = s => { s.root.updateMatrixWorld(true); return s.j.head.getWorldPosition(W3()).toArray(); };
const DFACES = ['grin', 'scared', 'laugh', 'worried', 'shock', 'grin', 'confused', 'scared'];
// a crowd of dancing villagers on a jittered grid inside area [x0, z0, x1, z1], leaving keep circles empty
function crowd(scene, n, { area = [-9, -12, 9, 4], seed = 5, keep = [], wild = 1, idx0 = 2 } = {}) {
  let a = seed * 7919 + 13; const r = () => ((a = (a * 16807) % 2147483647) - 1) / 2147483646;
  const out = []; let tries = 0;
  while (out.length < n && tries++ < n * 30) {
    const x = area[0] + r() * (area[2] - area[0]), z = area[1] + r() * (area[3] - area[1]);
    if (keep.some(([kx, kz, kr]) => Math.hypot(x - kx, z - kz) < kr)) continue;
    if (out.some(o => Math.hypot(o.x - x, o.z - z) < 1.25)) continue;
    const i = idx0 + out.length, v = villager(i, DFACES[i % DFACES.length]);
    v.root.position.set(x, 0, z); v.root.rotation.y = (r() - 0.5) * 2.4; scene.add(v.root);
    out.push({ v, x, z, sd: r() * 10, face: DFACES[i % DFACES.length], wild: wild * (0.75 + r() * 0.5), rate: 0.85 + r() * 0.3, ry: v.root.rotation.y });
  }
  return out;
}
const danceAll = (C, t, k = 1) => C.forEach((o, i) => { o.v.act(t, [[0, o.face, u => dancePose(u, o.sd, k, o.wild, o.rate)]], { seed: i, idle: false }); o.v.root.rotation.y = o.ry + Math.sin(t * 1.3 + o.sd) * 0.4; });
const WOMAN = () => villager(0, 'neutral');   // the first dancer: the same woman every time she appears

// ============ 1: In 1518 (the hook: macro on the dancing woman, a new angle every 0.85 s) ============
function s1({ makeStage }) {
  const scene = stage(makeStage, 14); oldTown(scene, { seed: 3 });
  const w = WOMAN(); scene.add(w.root);
  const C = crowd(scene, 8, { area: [-6, -10, 6, -3], seed: 2 });
  const c = cam(30);
  return { scene, camera: c, update(t) {
    w.act(t, [[0, 'grin', u => dancePose(u, 0, 1, 1.2)], [0.85, 'scared', u => dancePose(u, 0, 1, 1.2)], [1.7, 'laugh', u => dancePose(u, 0, 1, 1.3)]], { idle: false });
    danceAll(C, t);
    const hp = headPos(w);
    const m = moves.reframe(t, { target: [0, 0.3, 0], every: 0.85, angles: [
      { dir: [0.7, 0.2, 1], dist: 1.6, target: [0, 0.35, 0] },
      { dir: [-0.35, 0.05, 1], dist: 1.7, target: [hp[0], hp[1] - 0.1, hp[2]] },
      { dir: [0.3, 0.35, 1], dist: 3.4, target: [0, 1.2, 0] }] });
    move(c, m); return { dof: m.dof };
  } };
}
// ============ 2: people in a European city started dancing — and some ============
function s2({ makeStage }) {
  const scene = stage(makeStage, 18); oldTown(scene, { seed: 3 });
  const w = WOMAN(); scene.add(w.root);
  const C = crowd(scene, 14, { area: [-7, -9, 7, 3], seed: 4, keep: [[0, 0, 1.4]] });
  const c = cam(38);
  return { scene, camera: c, update(t) {
    w.act(t, [[0, 'laugh', u => dancePose(u, 0, 1, 1.2)]], { idle: false }); danceAll(C, t);
    move(c, moves.orbit(t, { target: [0, 1.3, -2], r: 9, r2: 7.5, h: 2.2, h2: 3.2, a0: -0.5, a1: 0.15, T: 2.1 }));
    return {};
  } };
}
// ============ 3: reportedly danced until they died (a man slows and falls; the others keep going) ============
function s3({ makeStage }) {
  const scene = stage(makeStage, 14); oldTown(scene, { seed: 3 });
  const m = villager(5, 'worried'); scene.add(m.root);
  const C = crowd(scene, 9, { area: [-6, -9, 6, -2.5], seed: 6 });
  const c = cam(34);
  return { scene, camera: c, update(t) {
    const fall = easeInOut(range(t, 0.85, 1.5));
    const mp = u => dancePose(u, 3, 1 - range(u, 0.5, 0.9) * 0.7, 0.8);
    m.act(t, [[0, 'worried', mp], [0.75, 'sad', mp], [1.3, 'sleepy', { lSh: [0, 0, 1.4], rSh: [0, 0, -1.6], lEl: [-0.2, 0, 0], rEl: [-0.3, 0, 0] }]], { idle: false });
    m.root.rotation.set(-fall * 1.5, 0.3, fall * 0.15);
    danceAll(C, t);
    move(c, moves.drift(t, { pos: [3.4, 0.9, 3.6], look: [0, 0.7 - fall * 0.4, -0.6], push: 0.15 }));
    return { grade: { sat: 1 - fall * 0.35, vignette: 0.3 + fall * 0.25 } };
  } };
}
// ============ 4: It happened in Strasbourg, in modern-day France. (down from the spire over the roofs into the square) ============
function s4({ makeStage }) {
  const scene = stage(makeStage, 30); oldTown(scene, { seed: 3 }); birds(scene, { n: 9, area: [-30, 30, -60, 30, -10] });
  const C = crowd(scene, 12, { area: [-8, -10, 8, 3], seed: 8 });
  const c = cam(42);
  return { scene, camera: c, update(t) {
    danceAll(C, t, 0.6);
    move(c, moves.dolly(t, { from: [26, 52, 30], to: [5, 7, 15], look: [6, 58, -50], lookTo: [0, 1.5, -4], T: 3.04, ease: easeInOut }));
    return {};
  } };
}
// ============ 5: According to historical accounts (an old chronicle, a quill, ink, a seal) ============
function s5({ makeStage }) {
  const scene = stage(makeStage, 4); studioFloor(scene, 'yellow');
  const pg = paper(['ANNO 1518', 'STRASBOURG', '~ ~ ~ ~ ~', '~ ~ ~ ~'], { w: 0.6, h: 0.8 }); pg.scale.setScalar(2.2); pg.position.set(0, 0.03, 0); pg.rotation.y = 0.12; pg.userData.tag = 'page'; scene.add(pg);
  const q = new THREE.Group(); const qm = new THREE.MeshStandardMaterial({ color: 0xf6f2e8, roughness: 0.8 });
  q.add(new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 1.0, 8), new THREE.MeshStandardMaterial({ color: 0x2a2420 })));
  const fe = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 8), qm); fe.scale.set(0.12, 0.8, 0.02); fe.position.y = 0.2; q.add(fe);
  q.position.set(0.55, 0.06, 0.1); q.rotation.set(Math.PI / 2, 0, 0.7); scene.add(q);
  const ink = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.16, 16), new THREE.MeshStandardMaterial({ color: 0x1a1a22, roughness: 0.2 })); ink.position.set(0.85, 0.08, -0.55); scene.add(ink);
  const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 20), new THREE.MeshStandardMaterial({ color: 0xa8201a, roughness: 0.4 })); seal.position.set(-0.45, 0.05, 0.75); scene.add(seal);
  scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const c = cam(30);
  return { scene, camera: c, update(t) {
    const m = moves.macro(t, { target: [0, 0.05, -0.1], dir: [0.1, 1, 0.5 - t * 0.1], dist: 3.0 - t * 0.3, fov: 34 }); move(c, m);
    return { dof: m.dof };
  } };
}
// ============ 6: a woman suddenly began dancing uncontrollably in the street ============
function s6({ makeStage }) {
  const scene = stage(makeStage, 14); oldTown(scene, { seed: 3 });
  const w = WOMAN(); scene.add(w.root); w.root.rotation.y = 0.35;
  const a = villager(3, 'neutral'), b = villager(6, 'neutral'); a.root.position.set(-1.6, 0, -1.4); a.root.rotation.y = 0.8; b.root.position.set(1.7, 0, -1.2); b.root.rotation.y = -0.7; scene.add(a.root, b.root);
  const c = cam(34);
  return { scene, camera: c, update(t) {
    const k = easeOut(range(t, 0.45, 1.3));
    w.act(t, [[0, 'neutral', POSES.stand], [0.4, 'shock', u => dancePose(u, 0, k, 0.6 + k * 0.7)], [1.4, 'scared', u => dancePose(u, 0, 1, 1.3)], [2.4, 'grin', u => dancePose(u, 0, 1, 1.4)]], { idle: false });
    a.act(t, [[0, 'neutral', POSES.stand], [0.7, 'shock', POSES.shockHands], [1.8, 'confused', POSES.shrug]], { lookAt: w.j.head, seed: 2 });
    b.act(t, [[0, 'happy', POSES.stand], [0.9, 'surprised', POSES.stand], [1.9, 'worried', POSES.facepalm]], { lookAt: w.j.head, seed: 5 });
    move(c, frameOn([w.root, a.root, b.root], { dir: [0.25 + t * 0.05, 0.22, 1], pad: 1.25 - t * 0.04, fov: 34 }));
    return {};
  } };
}
// ============ 7: Soon, dozens of others joined her. (people walk in and catch the dance on arrival) ============
function s7({ makeStage }) {
  const scene = stage(makeStage, 18); oldTown(scene, { seed: 3 });
  const w = WOMAN(); scene.add(w.root);
  const J = []; for (let i = 0; i < 10; i++) { const v = villager(i + 2, DFACES[i % 8]); scene.add(v.root); J.push({ v, ang: i / 10 * Math.PI * 2 + 0.3, arr: 0.35 + (i % 5) * 0.28, r1: 2.2 + (i % 3) * 1.1 }); }
  const c = cam(40);
  return { scene, camera: c, update(t) {
    w.act(t, [[0, 'laugh', u => dancePose(u, 0, 1, 1.3)]], { idle: false });
    J.forEach((o, i) => {
      const k = clamp(t / o.arr), r = 7.5 + (o.r1 - 7.5) * easeOut(k), x = Math.sin(o.ang) * r, z = Math.cos(o.ang) * r;
      o.v.root.position.set(x, 0, z); o.v.root.rotation.y = Math.atan2(-x, -z) + (k >= 1 ? Math.sin(t * 1.4 + i) * 0.5 : 0);
      const dk = easeOut(range(t, o.arr, o.arr + 0.35));
      const jp = u => (dk > 0 ? dancePose(u, i, dk, 1) : walkPose(u, 3, 1.3));
      o.v.act(t, [[0, 'confused', jp], [o.arr, DFACES[(i + 2) % 8], jp]], { seed: i, idle: false });
    });
    move(c, moves.orbit(t, { target: [0, 0.8, 0], r: 11, r2: 9.5, h: 6.5, h2: 5, a0: 0.4, a1: -0.15, T: 2.16 }));
    return {};
  } };
}
// ============ 8: Eventually, reports suggest hundreds were affected. (crane up over a packed square) ============
function s8({ makeStage }) {
  const scene = stage(makeStage, 26); oldTown(scene, { seed: 3, stalls: false });
  const C = crowd(scene, 52, { area: [-12, -15, 12, 7], seed: 11 });
  const c = cam(40);
  return { scene, camera: c, update(t) {
    danceAll(C, t);
    move(c, moves.crane(t, { target: [0, 0, -4], from: [1, 2.6, 9], to: [3, 21, 22], T: 3.04, ease: easeInOut }));
    return {};
  } };
}
// ============ 9: Some kept dancing for days (a day counter flips behind a tiring dancer) ============
function s9({ makeStage }) {
  const scene = stage(makeStage, 6); studioFloor(scene, 'orange');
  const w = WOMAN(); scene.add(w.root);
  const mats = [1, 2, 3, 4, 5, 6].map(d => new THREE.MeshStandardMaterial({ map: labelTex('DAY ' + d, { bg: '#e8d2a0', fg: '#5a1a0a', w: 512, h: 256 }), roughness: 0.8 }));
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.8, 0.06), mats[0]); board.position.set(0.8, 2.45, -0.5); board.rotation.y = -0.25; board.userData.tag = 'board'; scene.add(board);
  const rope = new THREE.MeshStandardMaterial({ color: 0x4a3420 }); for (const x of [-0.6, 0.6]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 3, 6), rope); r.position.set(x, 1.9, 0); board.add(r); }
  const c = cam(34);
  return { scene, camera: c, update(t) {
    const d = Math.min(5, Math.floor(t / 0.3)); board.material = mats[d]; board.rotation.z = Math.sin(t * 9) * 0.04 * (1 - (t / 0.3 % 1));
    w.act(t, [[0, 'grin', u => dancePose(u, 0, 1, 1.1)], [0.6, 'worried', u => dancePose(u, 0, 1, 0.9, 0.9)], [1.2, 'sad', u => dancePose(u, 0, 1, 0.7, 0.8)]], { idle: false });
    move(c, moves.drift(t, { pos: [-1.3, 1.55, 4.8], look: [0.25, 1.55, -0.4], push: 0.35, sway: 0.1 }));
    return {};
  } };
}
// ============ 10: apparently unable to stop (close on the exhausted face, the body still going) ============
function s10({ makeStage }) {
  const scene = stage(makeStage, 6); studioFloor(scene, 'orange');
  const w = WOMAN(); scene.add(w.root);
  const c = cam(34);
  return { scene, camera: c, update(t) {
    w.act(t, [[0, 'sleepy', u => dancePose(u, 0, 1, 0.75, 0.85)], [0.8, 'scared', u => dancePose(u, 0, 1, 0.8, 0.9)], [1.4, 'sad', u => dancePose(u, 0, 1, 0.7, 0.85)]], { idle: false });
    move(c, moves.talk(t, { head: w.j.head, body: w.root, side: -1, dist: 2.6, push: 0.15, h: 0.2 }));
    return {};
  } };
}
// ============ 11: Officials even arranged music and dancing spaces ============
function official(face = 'proud') { const o = makeStick({ outfit: 'cape', outfitColor: 0x7a1a24, outfit2: 0xd8b040, hair: 'short', hairColor: 0x6a6a6a, face }); o.j.head.add(feltHat(0x1e1a1a)); accessorize(o, ['mustache', 'necklace', 'belt']); return o; }
function musicians(scene) {
  const d = villager(7, 'grin'), p = villager(9, 'happy'); d.root.position.set(-4.6, 0, -2.6); d.root.rotation.y = 0.6; p.root.position.set(-3.2, 0, -3.6); p.root.rotation.y = 0.4; scene.add(d.root, p.root);
  const dr = drum(); dr.position.set(0, -0.05, 0.27); d.j.chest.add(dr);
  const pp = pipe(); pp.position.set(0, 0.12, 0.24); pp.rotation.x = -1.0; p.j.head.add(pp);
  return { update(t) {
    const hit = Math.abs(Math.sin(t * 7));
    d.act(t, [[0, 'grin', { lSh: [-0.7, 0, 0.35], rSh: [-0.7, 0, -0.35], lEl: [-1.1 - hit * 0.5, 0, 0], rEl: [-1.1 - (1 - hit) * 0.5, 0, 0] }]], { seed: 7 });
    p.act(t, [[0, 'happy', { lSh: [-1.2, 0, 0.25], rSh: [-1.0, 0, -0.25], lEl: [-1.7, 0, -0.3], rEl: [-1.8, 0, 0.3], head: [0.15 + Math.sin(t * 3) * 0.05, 0, 0] }]], { seed: 9 });
  } };
}
function s11({ makeStage }) {
  const scene = stage(makeStage, 16); oldTown(scene, { seed: 3 });
  const o = official(); o.root.position.set(1.2, 0, 1); o.root.rotation.y = -0.5; scene.add(o.root);
  const M = musicians(scene);
  const C = crowd(scene, 7, { area: [-2, -11, 8, -5], seed: 13 });
  const look = new THREE.Vector3(-4, 1.7, -3), c = cam(34);
  return { scene, camera: c, update(t, T) {
    o.act(t, [[0, 'proud', POSES.explain, { speak: true }], [1.3, 'smug', { rSh: [-1.5, 0, 0.6], rEl: [-0.05, 0, 0], lSh: [0.05, 0, 0.16] }, { speak: true }]], { T, words: WORDS, lookAt: look });
    M.update(t); danceAll(C, t);
    move(c, frameOn([o.root, o.j.head], { dir: [0.55 - t * 0.06, 0.16, 1], pad: 1.2, fov: 34 }));
    return {};
  } };
}
// ============ 12: hoping the strange episode would end (a dance stage, music playing) ============
function s12({ makeStage }) {
  const scene = stage(makeStage, 16); oldTown(scene, { seed: 3 });
  const st = danceStage(); st.position.set(0, 0, -5); scene.add(st);
  const D = []; for (let i = 0; i < 6; i++) { const v = villager(i + 10, DFACES[i]); v.root.position.set(-2.4 + (i % 3) * 2.4, 0.7, -5.9 + Math.floor(i / 3) * 1.8); scene.add(v.root); D.push({ v, sd: i * 2, face: DFACES[i], wild: 1, rate: 1, ry: (i - 2.5) * 0.15 }); }
  const M = musicians(scene);
  const o = official('happy'); o.root.position.set(4.6, 0, -0.8); o.root.rotation.y = -0.9; scene.add(o.root);
  const look = new THREE.Vector3(0, 2.4, -5), c = cam(36);
  return { scene, camera: c, update(t) {
    danceAll(D, t); M.update(t);
    o.act(t, [[0, 'happy', POSES.hipsHands], [1.2, 'smug', POSES.armsCrossed]], { lookAt: look, seed: 4 });
    move(c, moves.orbit(t, { target: [0, 1.6, -4], r: 11, r2: 10, h: 3.2, h2: 2.6, a0: 0.55, a1: 0.25, T: 2.12 }));
    return {};
  } };
}
// ============ 13: But it only made the situation more bizarre. (the stage overflows, wilder; the official despairs) ============
function s13({ makeStage }) {
  const scene = stage(makeStage, 16); oldTown(scene, { seed: 3 });
  const st = danceStage(); st.position.set(0, 0, -5); scene.add(st);
  const D = []; for (let i = 0; i < 10; i++) { const v = villager(i + 10, DFACES[(i + 3) % 8]); v.root.position.set(-3 + (i % 5) * 1.5, 0.7, -6.2 + Math.floor(i / 5) * 1.9); scene.add(v.root); D.push({ v, sd: i * 2.3, face: DFACES[(i + 3) % 8], wild: 1.55, rate: 1.25, ry: (i - 4.5) * 0.2 }); }
  const C = crowd(scene, 12, { area: [-8, -11, 7, 1], seed: 21, keep: [[0, -5, 4.4], [4.6, -0.8, 1.6]], wild: 1.5 });
  const o = official('shock'); o.root.position.set(4.6, 0, -0.8); o.root.rotation.y = -0.9; scene.add(o.root);
  const look = new THREE.Vector3(0, 2.4, -5), c = cam(36);
  return { scene, camera: c, update(t) {
    danceAll(D, t); danceAll(C, t);
    o.act(t, [[0, 'shock', POSES.shockHands], [1.3, 'annoyed', POSES.facepalm]], { lookAt: look, seed: 4 });
    move(c, moves.drift(t, { pos: [8.5, 2.2, 5.5], look: [1.4, 1.5, -3.6], push: 0.3, sway: 0.25 }), { roll: 0.12 + Math.sin(t * 2) * 0.04 });
    return { grade: { sat: 1.18, contrast: 1.12 } };
  } };
}
// ============ 14: Historians still debate exactly what caused it. (two historians argue over a desk of books) ============
function scholars(scene) {
  studioFloor(scene, 'purple');
  const dk = desk({ w: 2.6, d: 1.1 }); scene.add(dk);
  const bm = [0x8a2a24, 0x2a4a6a, 0x4a6a2a, 0xc8a040, 0x5a3a6a];
  for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 0.32), new THREE.MeshStandardMaterial({ color: bm[i % 5], roughness: 0.8 })); b.position.set(i < 5 ? -0.8 : 0.85, 0.93 + (i < 5 ? i : i - 5) * 0.09, 0); b.rotation.y = (i * 0.37) % 0.4 - 0.2; b.castShadow = true; scene.add(b); }
  const A = makeStick({ outfit: 'jacket', outfitColor: 0x3a3a4a, outfit2: 0xf2efe8, hair: 'curly', hairColor: 0x9a9a9a, face: 'smug' }); A.j.head.add(glasses()); accessorize(A, ['tie', 'beard']);
  const B = makeStick({ outfit: 'shirt', outfitColor: 0x2a6a5a, hair: 'bob', hairColor: 0x3a2618, face: 'annoyed' }); accessorize(B, ['scarf', 'earrings']);
  A.root.position.set(-0.7, 0, 1.25); A.root.rotation.y = 1.3; B.root.position.set(0.8, 0, 1.25); B.root.rotation.y = -1.3; scene.add(A.root, B.root);
  return { A, B };
}
function s14({ makeStage }) {
  const scene = stage(makeStage, 6); const { A, B } = scholars(scene);
  const c = cam(36);
  return { scene, camera: c, update(t, T) {
    A.act(t, [[0, 'smug', POSES.explain, { speak: true }], [0.8, 'grin', POSES.point, { speak: true }]], { T, words: WORDS, lookAt: B.j.head });
    B.act(t, [[0, 'annoyed', POSES.armsCrossed], [0.9, 'confused', POSES.shrug]], { lookAt: A.j.head, seed: 3 });
    move(c, moves.ots(t, { speaker: A.j.head, listener: B.j.head, side: 1 }));
    return {};
  } };
}
function s14b({ makeStage }) {
  const scene = stage(makeStage, 6); const { A, B } = scholars(scene);
  const c = cam(36);
  return { scene, camera: c, update(t, T) {
    B.act(t, [[0, 'angry', POSES.fists, { speak: true }], [0.8, 'smirk', POSES.hipsHands, { speak: true }]], { T, words: WORDS, lookAt: A.j.head, seed: 3 });
    A.act(t, [[0, 'surprised', POSES.stand], [0.9, 'annoyed', POSES.think]], { lookAt: B.j.head });
    move(c, frameOn([A.root, B.root, A.j.head, B.j.head], { dir: [0.15, 0.25, 1], pad: 1.15 - t * 0.05, fov: 36 }));
    return {};
  } };
}
// ============ 15: One leading explanation is mass psychogenic illness (a stressed villager under a storm cloud) ============
function s15({ makeStage }) {
  const scene = stage(makeStage, 6); studioFloor(scene, 'teal');
  const v = villager(4, 'worried'); scene.add(v.root);
  const cloud = new THREE.Group(), cm = new THREE.MeshStandardMaterial({ color: 0x4a4e5a, roughness: 1 });
  for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.28 + (i % 3) * 0.08, 16, 12), cm); b.position.set((i - 4) * 0.2, Math.sin(i * 2.1) * 0.12, Math.cos(i * 1.7) * 0.15); b.castShadow = true; cloud.add(b); }
  cloud.position.set(0, 2.55, 0); scene.add(cloud);
  const rm = new THREE.MeshBasicMaterial({ color: 0x9ac8f0, transparent: true, opacity: 0.7 }), drops = [];
  for (let i = 0; i < 26; i++) { const d = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.16, 0.012), rm); d.userData.o = [(((i * 37) % 17) / 17 - 0.5) * 1.6, (i * 0.13) % 1, (((i * 23) % 13) / 13 - 0.5) * 0.6]; scene.add(d); drops.push(d); }
  const c = cam(32);
  return { scene, camera: c, update(t) {
    v.act(t, [[0, 'worried', POSES.think], [0.9, 'scared', POSES.cower], [1.8, 'sad', POSES.shockHands]], { seed: 4 });
    cloud.position.x = Math.sin(t * 1.2) * 0.08;
    drops.forEach(d => { const [x, o, z] = d.userData.o; d.position.set(x, 2.35 - ((o + t * 2.6) % 1) * 2.0, z); });
    move(c, moves.talk(t, { head: v.j.head, body: v.root, side: 1, dist: 3.0 - t * 0.25, h: 0.45 }));
    const pulse = 0.5 + 0.5 * Math.sin(t * 7);
    return { grade: { tint: [1.02 + pulse * 0.08, 0.98, 0.97], vignette: 0.35 + pulse * 0.1 } };
  } };
}
// ============ 16: triggered by extreme stress (a red wave runs down a line of people; each catches the dance) ============
function s16({ makeStage }) {
  const scene = stage(makeStage, 8); studioFloor(scene, 'teal');
  const L = []; for (let i = 0; i < 6; i++) { const v = villager(i + 1, 'neutral'); v.root.position.set(-0.6 + i * 0.25, 0, 1.5 - i * 1.5); v.root.rotation.y = 0.5; scene.add(v.root); L.push(v); }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 8, 64), new THREE.MeshBasicMaterial({ color: 0xff3a3a, transparent: true, toneMapped: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(-0.6, 0.06, 3.2); ring.userData.noShadow = true; scene.add(ring);
  const c = cam(36);
  return { scene, camera: c, update(t) {
    const R = Math.max(0.01, (t - 0.1) * 4.6); ring.scale.setScalar(R); ring.material.opacity = clamp(1.4 - R / 9);
    L.forEach((v, i) => { const at = 0.1 + (1.45 + i * 1.5) / 4.6, k = easeOut(range(t, at, at + 0.3));
      const lp = u => (k > 0 ? dancePose(u, i * 1.3, k, 1.1) : POSES.stand);
      v.act(t, [[0, 'worried', lp], [at, ['shock', 'scared', 'grin'][i % 3], lp]], { seed: i }); });
    move(c, frameOn(L.map(v => v.root), { dir: [0.6, 0.3, 1], pad: 1.0 - t * 0.04, fov: 36 }));
    return { bloom: 0.4 };
  } };
}
// ============ 17: Imagine a whole city caught in a (golden hour, the square full) ============
function s17({ makeStage }) {
  const scene = stage(makeStage, 30); oldTown(scene, { seed: 3, stalls: false }); birds(scene, { n: 8, area: [-30, 24, -40, 30, 0] });
  const C = crowd(scene, 56, { area: [-13, -16, 13, 8], seed: 31 });
  const c = cam(40);
  return { scene, camera: c, update(t) {
    danceAll(C, t);
    move(c, moves.orbit(t, { target: [0, 0, -4], r: 30, r2: 27, h: 22, h2: 19, a0: -0.25, a1: 0.05, T: 2.04 }));
    return {};
  } };
}
// ============ 18: dancing epidemic — with nobody knowing why (an onlooker shrugs; the dance goes on behind) ============
function s18({ makeStage }) {
  const scene = stage(makeStage, 14); oldTown(scene, { seed: 3 });
  const a = villager(3, 'worried'); a.root.position.set(0, 0, 3); a.root.rotation.y = 0.25; scene.add(a.root);
  const w = WOMAN(); w.root.position.set(-1.2, 0, -2.5); scene.add(w.root);
  const C = crowd(scene, 14, { area: [-7, -10, 7, -1], seed: 41, keep: [[-1.2, -2.5, 1.2]] });
  const look = new THREE.Vector3(), c = cam(34);
  return { scene, camera: c, update(t) {
    look.set(Math.sin(t) * 2, 1.6, -4);
    a.act(t, [[0, 'worried', POSES.stand], [1.0, 'confused', POSES.shrug], [2.3, 'scared', POSES.shrug]], { lookAt: look, seed: 3 });
    w.act(t, [[0, 'grin', u => dancePose(u, 0, 1, 1.3)]], { idle: false }); danceAll(C, t);
    move(c, moves.talk(t, { head: a.j.head, body: a.root, side: 1, dist: 3.2 - t * 0.35, push: 0.1, h: 0.25 }));
    return {};
  } };
}

export const SHOTS = [
  { start: 0.00, end: 2.56, build: lit(s1, 'field'), hook: true },
  { start: 2.56, end: 4.64, build: lit(s2, 'field') },
  { start: 4.64, end: 6.76, build: lit(s3, 'field'), ramp: [[0.8, 0.8, 0.4]], impacts: [[1.6, 0.6]] },
  { start: 6.76, end: 9.80, build: lit(s4, 'field'), in: 'whip' },
  { start: 9.80, end: 11.52, build: lit(s5, 'yellow') },
  { start: 11.52, end: 14.84, build: lit(s6, 'field'), in: 'flash', impacts: [[0.45, 0.5]] },
  { start: 14.84, end: 17.00, build: lit(s7, 'field') },
  { start: 17.00, end: 20.04, build: lit(s8, 'field') },
  { start: 20.04, end: 21.92, build: lit(s9, 'orange') },
  { start: 21.92, end: 23.80, build: lit(s10, 'orange') },
  { start: 23.80, end: 26.56, build: lit(s11, 'field'), in: 'whip' },
  { start: 26.56, end: 28.68, build: lit(s12, 'field') },
  { start: 28.68, end: 31.40, build: lit(s13, 'field'), in: 'glitch', impacts: [[0.3, 0.7]] },
  { start: 31.40, end: 32.96, build: lit(s14, 'purple'), qaIgnore: ['person2'] },
  { start: 32.96, end: 34.44, build: lit(s14b, 'purple') },
  { start: 34.44, end: 36.96, build: lit(s15, 'teal'), in: 'zoom' },
  { start: 36.96, end: 39.24, build: lit(s16, 'teal') },
  { start: 39.24, end: 41.28, build: lit(s17, 'gold') },
  { start: 41.28, end: DURATION + 1, build: lit(s18, 'gold') },
];
