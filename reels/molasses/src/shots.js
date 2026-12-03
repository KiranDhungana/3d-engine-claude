import * as THREE from 'three';
import { V, cam, place, shake, kf, range, easeOut, easeInOut, smooth, clamp, moves, move, frameOn } from './anim.js';
import { sparks } from './props.js';
import { LOOKS, lit, stage } from './lib.js';
import { walkPose, POSES, talkAt, blinkAt } from './stick.js';
import { cityStreet, cityMats, tank, syrupWave, syrupPool, syrupBlobs, syrupStrand, townsfolk, horse, wagon, barrel, shed, building, shadowAll } from './city.js';

// "A giant wave of sugar syrup once killed 21 people..." The Boston molasses flood, 15 January 1919, in 16 shots.
export const CAPTIONS = [
  [0.00, 'A giant wave'],
  [0.80, 'of sugar syrup'],
  [1.92, 'once killed 21'],
  [3.20, 'people'],
  [3.76, 'And this actually'],
  [4.56, 'happened'],
  [5.20, 'On January 15'],
  [6.80, '1919'],
  [8.48, 'a massive storage'],
  [9.68, 'tank exploded in Boston'],
  [11.52, 'America'],
  [12.24, 'Inside were 2.3'],
  [13.60, 'million gallons of molasses'],
  [15.68, 'a thick'],
  [17.52, 'sticky syrup'],
  [18.48, 'Suddenly'],
  [19.04, 'an enormous wave'],
  [20.16, 'rushed through the streets'],
  [21.60, 'reportedly reaching'],
  [22.64, 'speeds of 35'],
  [24.00, 'miles per hour'],
  [25.12, 'Buildings were destroyed'],
  [26.56, 'Horses and people'],
  [27.60, 'became trapped in the'],
  [28.72, 'sticky liquid'],
  [29.60, 'By the time'],
  [30.08, 'it ended'],
  [30.80, '21 people were'],
  [32.00, 'dead and around'],
  [32.96, '150 were injured'],
  [34.88, 'And the craziest'],
  [35.76, 'part?'],
  [36.32, 'This wasn\'t a natural'],
  [37.60, 'disaster'],
  [38.32, 'It was a preventable'],
  [39.52, 'industrial catastrophe'],
  [41.28, 'Imagine going outside'],
  [42.72, 'and seeing an entire'],
  [43.84, 'street flooded with syrup', 45.60],
];
export const DURATION = 45.80;
export const FADES = [[34.66, 34.76, 34.84, 34.96]];

// a clear, cold January day, and the grey afterwards
LOOKS.boston = { stage: { sunDir: [-9, 11, 7], sun: 2.5, sunColor: 0xfff0dc, hemi: 0.55, hemiSky: 0xc6d6ea, hemiGround: 0x6a6258,
  sky: { top: 0x4a7cb8, mid: 0x9cbbd8, horizon: 0xe9e4da, floorC: 0xd8d2c8 }, fog: [0xd9dde0, 45, 190] },
  post: { grade: { tint: [1.0, 1.0, 1.02], sat: 1.0, contrast: 1.07 }, ao: 1.0 } };
LOOKS.after = { stage: { sunDir: [-4, 12, 3], sun: 1.3, sunColor: 0xe6e8ec, hemi: 0.85, hemiSky: 0xc0c6cc, hemiGround: 0x5a554e, rim: 0.6,
  sky: { top: 0x7d858d, mid: 0xa9aeb2, horizon: 0xc9c9c6, floorC: 0xb0aca6 }, fog: [0xb9bcbd, 40, 170] },
  post: { grade: { tint: [1.0, 1.0, 1.03], sat: 0.72, contrast: 1.05, vignette: 0.45 }, ao: 1.1 } };

const RUN = (t, k = 0) => walkPose(t + k, 3.4, 1.6);
const WALK = (t, k = 0) => walkPose(t + k, 1.7, 1);
const add = (scene, ...o) => { o.forEach(x => scene.add(x.root || x)); return o[0]; };
const trotHorse = (h, t, sp = 3) => h.userData.legs.forEach((l, i) => { l.rotation.x = Math.sin(t * sp * Math.PI + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.45; });

// ============ 1: A giant wave of sugar syrup once killed 21 people ============
function s1({ makeStage }) {
  const scene = stage(makeStage, 45); cityStreet(scene, { seed: 3 });
  const W = syrupWave({ w: 15.4 }); scene.add(W);
  const a = add(scene, townsfolk(0, 'shock')), b = add(scene, townsfolk(1, 'shock'));
  const blobs = syrupBlobs(36, { seed: 3, spread: 13, speed: 5, up: 6, size: 0.3 }); scene.add(blobs);
  const c = cam(40);
  return { scene, camera: c, update(t) {
    const front = -27 + t * 6.4; W.update(front, 8, t);
    blobs.position.set(0, 6.5, front - 1.5); blobs.update(0.15 + (t * 0.8) % 1.4);
    a.setPose(RUN(t)); a.root.position.set(-1.3, 0, -1 + t * 3.2); a.setBlink(0);
    b.setPose(RUN(t, 0.4)); b.root.position.set(1.7, 0, -3 + t * 3.4);
    const s = shake(t, 6);
    place(c, [0.3 + s[0], 1.25 + s[1], 13.5 + t * 0.5], [0, 3.6, -12]);
    return { dof: { focus: 11, aperture: 0.0012, maxblur: 0.006 }, bloom: 0.25 };
  } };
}
// ============ 2: And this actually happened. (a calm street) ============
function s2({ makeStage }) {
  const scene = stage(makeStage, 45); cityStreet(scene, { seed: 3 });
  const P = [[-6.2, 8, 1], [-6.0, -2, -1], [6.3, 4, -1], [6.1, 14, 1], [-6.3, -12, 1], [6.2, -9, -1]].map(([x, z, dir], i) => {
    const s = add(scene, townsfolk(i + 2, i % 2 ? 'happy' : 'neutral')); s.root.position.set(x, 0.18, z); s.root.rotation.y = dir > 0 ? 0 : Math.PI; return { s, z, dir };
  });
  const h = horse(); scene.add(h); const wg = wagon(); scene.add(wg);
  const c = cam(36);
  return { scene, camera: c, update(t) {
    P.forEach((p, i) => { p.s.setPose(WALK(t, i * 0.37)); p.s.root.position.z = p.z + p.dir * t * 1.1; p.s.setBlink(blinkAt(t, 2.7, i)); });
    const hz = -6 + t * 1.6; h.position.set(2.2, 0, hz); wg.position.set(2.2, 0, hz - 3.4); trotHorse(h, t, 1.6);
    place(c, [-1.2, 3.4 - t * 0.12, 27 - t * 1.6], [0, 3.6, -40]);
    return { dof: { focus: 22, aperture: 0.0006, maxblur: 0.004 } };
  } };
}
// ============ 3: On January 15, 1919 (the tank looms) ============
function s3({ makeStage }) {
  const scene = stage(makeStage, 30); cityStreet(scene, { seed: 3 });
  const w = add(scene, townsfolk(2)); w.root.position.set(-1.0, 0, -62); w.root.rotation.y = Math.PI;
  const c = cam(40);
  return { scene, camera: c, update(t) {
    w.setPose({ head: [-0.55, 0, 0], lSh: [0, 0, 0.15], rSh: [0, 0, -0.15] });
    const k = easeInOut(range(t, 0, 2.4));
    place(c, [0.6, 1.0 + k * 0.4, -55 - k * 2], [-3, 3 + k * 7, -92]);
    return { dof: { focus: 11, aperture: 0.0008, maxblur: 0.005 }, bloom: 0.2 };
  } };
}
// ============ 4: a massive storage tank exploded in Boston, America ============
function s4({ makeStage }) {
  const scene = stage(makeStage, 70); const C = cityStreet(scene, { seed: 3 });
  const W = syrupWave({ w: 15.4, len: 60 }); scene.add(W);
  const pool = syrupPool({ w: 44, len: 34, level: 0.01 }); pool.position.set(-3, 0.01, -92); scene.add(pool);
  const sp = sparks(140, { speed: 10, spread: 14, gravity: -7, life: 1.4, color: [1, 0.8, 0.5], size: 0.07, seed: 4 }); sp.position.set(-3, 5, -80); scene.add(sp);
  const blobs = syrupBlobs(50, { seed: 5, spread: 22, speed: 9, up: 10, size: 0.6 }); blobs.position.set(-3, 2, -82); scene.add(blobs);
  const c = cam(40), B = 1.55;
  return { scene, camera: c, update(t) {
    const k = range(t, B, B + 2.0), u = Math.max(0, t - B);
    C.tank.burst(k * k * (3 - 2 * k), 0.15);
    sp.visible = t > B && t < B + 1.4; sp.update(u);
    blobs.visible = t > B; blobs.update(u);
    pool.position.y = Math.min(1.4, u * 0.9); pool.update(t, 0.1);
    W.position.z = 0; W.update(-80 + u * 10, Math.min(8, u * 7), t);
    W.visible = t > B;
    const s = shake(t, 1 + 30 * range(t, B, B + 0.15) * (1 - range(t, B + 0.6, 3.6)));
    place(c, [1.6 + s[0] * 3, 3.6 + s[1] * 3, -40 - t * 0.6], [-3, 7, -88]);
    return { dof: { focus: 45, aperture: 0.0004, maxblur: 0.004 }, bloom: 0.35 };
  } };
}
// ============ 5: Inside were 2.3 million gallons of molasses (cutaway) ============
function s5({ makeStage }) {
  const scene = stage(makeStage, 45); const C = cityMats();
  const g = new THREE.Mesh(new THREE.BoxGeometry(400, 0.2, 400), C.dirt); g.position.y = -0.1; g.receiveShadow = true; scene.add(g);
  const T = tank(); scene.add(T.group); T.cutaway(0.35, 2.4);
  for (const [x, z, h] of [[-26, -18, 16], [20, -22, 12], [32, -6, 10]]) { const b = building({ w: 10, h, d: 10, seed: x & 7 }); b.position.set(x, 0, z); scene.add(b); }
  const P = [[6, 16], [7.4, 15.4]].map(([x, z], i) => { const s = add(scene, townsfolk(i + 1, 'shock')); s.root.position.set(x, 0, z); s.root.rotation.y = Math.PI + 0.3; return s; });
  const c = cam(40);
  return { scene, camera: c, update(t) {
    T.setFill(kf(t, [[0, 0.12], [2.8, 0.9]], easeOut));
    P.forEach((s, i) => s.setPose({ head: [-0.45, 0, 0], ...POSES.shockHands }));
    const a = 0.55 + t * 0.07;
    place(c, [Math.sin(a) * 64, 25 - t * 0.6, Math.cos(a) * 64], [0, 4.5, 0]);
    return { dof: { focus: 40, aperture: 0.0003, maxblur: 0.003 } };
  } };
}
// ============ 6: a thick, sticky syrup (a spoon lifted out of a barrel) ============
function s6({ makeStage }) {
  const scene = stage(makeStage, 6); const C = cityMats();
  const g = new THREE.Mesh(new THREE.BoxGeometry(60, 0.2, 60), C.side); g.position.y = -0.1; g.receiveShadow = true; scene.add(g);
  const wall = building({ w: 14, h: 10, d: 4, color: '#7a4630', shop: false }); wall.position.set(0, 0, -4); scene.add(wall);
  const br = barrel(C.syrupFlat); scene.add(br);
  for (const [x, z] of [[-1.1, -0.6], [1.15, -0.9]]) { const b = barrel(C.syrupFlat); b.position.set(x, 0, z); scene.add(b); }
  const spoon = new THREE.Group(); scene.add(spoon);
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), C.wood); bowl.material.side = THREE.DoubleSide; spoon.add(bowl);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.3, 10), C.wood); handle.position.set(0.3, 0.6, 0); handle.rotation.z = -0.45; spoon.add(handle);
  const coat = new THREE.Mesh(new THREE.SphereGeometry(0.135, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), C.syrup); spoon.add(coat);
  const strand = syrupStrand(); scene.add(strand);
  const foot = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 10), C.syrup); foot.scale.set(1, 0.3, 1); scene.add(foot);
  shadowAll(spoon);
  const c = cam(32);
  return { scene, camera: c, update(t) {
    const y = 1.0 + 1.25 * easeInOut(range(t, 0.1, 2.6));
    spoon.position.set(0, y, 0); spoon.rotation.z = Math.sin(t * 1.3) * 0.05;
    strand.set(V(0, y - 0.1, 0), V(0, 1.0, 0), range(t, 0.4, 2.7)); foot.position.set(0, 1.01, 0); foot.scale.set(1 + t * 0.1, 0.3, 1 + t * 0.1);
    place(c, [0.75 - t * 0.06, 1.7 + t * 0.12, 2.3 - t * 0.12], [0, 1.45 + t * 0.12, 0]);
    return { dof: { focus: 2.35, aperture: 0.004, maxblur: 0.012 }, bloom: 0.2 };
  } };
}
// ============ 7: Suddenly, an enormous wave rushed through the streets ============
function s7({ makeStage }) {
  const scene = stage(makeStage, 50); cityStreet(scene, { seed: 3 });
  const W = syrupWave({ w: 15.4 }); scene.add(W);
  const R = [[-2, -12], [1.5, -15], [3.2, -11], [-3.5, -17]].map(([x, z], i) => { const s = add(scene, townsfolk(i, 'shock')); s.root.position.set(x, 0, z); return { s, x, z }; });
  const blobs = syrupBlobs(30, { seed: 9, spread: 13, speed: 6, up: 6, size: 0.3 }); scene.add(blobs);
  const c = cam(38);
  return { scene, camera: c, update(t) {
    const front = -44 + t * 13; W.update(front, 8.5, t);
    blobs.position.set(0, 6.5, front - 1.5); blobs.update(0.15 + (t * 0.9) % 1.3);
    R.forEach((r, i) => { r.s.setPose(RUN(t, i * 0.3)); r.s.root.position.z = r.z + t * 5.2; });
    const s = shake(t, 4);
    place(c, [-5.8 + s[0], 1.9 + s[1], 6], [1.5, 3.2, Math.max(front + 6, -26) - 2]);
    return { dof: { focus: 16, aperture: 0.0006, maxblur: 0.004 }, bloom: 0.25 };
  } };
}
// ============ 8: reportedly reaching speeds of 35 miles per hour ============
function s8({ makeStage }) {
  const scene = stage(makeStage, 45); cityStreet(scene, { seed: 7 });
  const W = syrupWave({ w: 15.4 }); scene.add(W);
  const r = add(scene, townsfolk(3, 'shock'));
  const blobs = syrupBlobs(30, { seed: 4, spread: 13, speed: 8, up: 6, size: 0.28 }); scene.add(blobs);
  const c = cam(42);
  return { scene, camera: c, update(t) {
    const cz = -26 + t * 9.5, front = cz - 13 + t * 1.6;
    W.update(front, 7.5, t);
    blobs.position.set(0, 6, front - 1.5); blobs.update(0.15 + (t * 0.9) % 1.3);
    r.setPose(RUN(t)); r.root.position.set(-0.6, 0, cz - 5.2 - t * 1.0);
    const s = shake(t, 9);
    place(c, [1.4 + s[0], 2.0 + s[1], cz], [-0.4, 2.6, cz - 14], 0.03 * Math.sin(t * 2));
    return { dof: { focus: 5.5, aperture: 0.0015, maxblur: 0.006 }, bloom: 0.25 };
  } };
}
// ============ 9: Buildings were destroyed. ============
function s9({ makeStage }) {
  const scene = stage(makeStage, 35); const C = cityStreet(scene, { seed: 11 });
  const sh = shed({ w: 5, h: 3.6, d: 4 }); sh.position.set(-1.8, 0, -9); scene.add(sh);
  const W = syrupWave({ w: 15.4 }); scene.add(W);
  const post = C.elevated.userData.posts.reduce((a, p) => Math.abs(p.position.z + 6) < Math.abs(a.position.z + 6) ? p : a);
  const c = cam(40), HIT = 0.4;
  return { scene, camera: c, update(t) {
    const front = -13 + t * 10; W.update(front, 7, t);
    sh.smash(Math.max(0, t - HIT) * 0.75);
    post.rotation.x = -0.5 * easeOut(range(t, 0.55, 1.4)); post.rotation.z = 0.15 * easeOut(range(t, 0.55, 1.4));
    const s = shake(t, 2 + 18 * range(t, HIT, HIT + 0.1));
    place(c, [-3.8 + s[0], 4.2 + s[1], 13], [-0.5, 2.2, -8]);
    return { dof: { focus: 17, aperture: 0.0006, maxblur: 0.004 }, bloom: 0.2 };
  } };
}
// ============ 10: Horses and people became trapped in the sticky liquid. ============
function s10({ makeStage }) {
  const scene = stage(makeStage, 20); cityStreet(scene, { seed: 3, tank: false });
  const pool = syrupPool({ w: 15.4, len: 80, level: 1.1 }); scene.add(pool);
  const h = horse(); h.position.set(1.3, -0.75, -3.2); h.rotation.y = -0.5; scene.add(h);
  const wg = wagon(); wg.position.set(-2.8, -0.55, -5); wg.rotation.set(0.1, 0.4, 0.22); scene.add(wg);
  const P = [[-0.4, -1.0, 0.4, 'shock', POSES.shockHands], [2.7, -5.8, -0.3, 'worried', POSES.fists], [-1.7, -4.4, 0.6, 'shock', { lSh: [-2.6, 0, 0.3], rSh: [-2.4, 0, -0.4] }]]
    .map(([x, z, ry, f, p], i) => { const s = add(scene, townsfolk(i + 4, f)); s.root.position.set(x, -0.1, z); s.root.rotation.y = ry; return { s, p }; });
  const c = cam(38);
  return { scene, camera: c, update(t) {
    pool.update(t, 0.05);
    h.userData.neck.rotation.x = -0.35 + Math.sin(t * 2.6) * 0.15; h.userData.head.rotation.x = -0.2 + Math.sin(t * 2.6 + 1) * 0.15; h.rotation.z = Math.sin(t * 1.9) * 0.06;
    P.forEach(({ s, p }, i) => { s.setPose({ ...p, spine: [0, 0, Math.sin(t * 2.2 + i) * 0.12], chest: [0, Math.sin(t * 1.7 + i) * 0.2, 0] }); s.setBlink(blinkAt(t, 2.2, i)); });
    place(c, [2.6 - t * 0.2, 2.5, 5.0 - t * 0.15], [-0.4, 1.3, -3.0]);
    return { dof: { focus: 8, aperture: 0.0012, maxblur: 0.006 } };
  } };
}
// ============ 11: By the time it ended, 21 people were dead (aftermath) ============
function s11({ makeStage }) {
  const scene = stage(makeStage, 60); const C = cityStreet(scene, { seed: 3 }); C.tank.burst(1, 0.15);
  const pool = syrupPool({ w: 15.4, len: 140, level: 0.55 }); pool.position.z = -30; scene.add(pool);
  const tp = syrupPool({ w: 44, len: 34, level: 0.9 }); tp.position.set(-3, 0, -92); scene.add(tp);
  const M = cityMats(), junk = [];
  for (let i = 0; i < 14; i++) { const b = i % 3 ? new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 1.6 + (i % 4) * 0.4), M.wood) : barrel(); b.position.set(((i * 37) % 13) - 6.5, 0.55, -4 - i * 3.3); b.rotation.set(i % 3 ? 0 : 1.4, i * 1.3, i % 3 ? 0 : 0.3); scene.add(shadowAll(b)); junk.push(b); }
  const c = cam(40);
  return { scene, camera: c, update(t) {
    pool.update(t, 0.03);
    junk.forEach((b, i) => { b.position.y = 0.55 + Math.sin(t * 1.2 + i) * 0.03; });
    const k = easeInOut(range(t, 0, 2.5));
    place(c, [0.5, 2.6 + k * 9, 12 + k * 8], [0, 1.5 - k * 0.5, -32]);
    return { dof: { focus: 30, aperture: 0.0003, maxblur: 0.003 } };
  } };
}
// ============ 12: and around 150 were injured (rescuers wade in) ============
function s12({ makeStage }) {
  const scene = stage(makeStage, 20); cityStreet(scene, { seed: 5, tank: false });
  const pool = syrupPool({ w: 15.4, len: 80, level: 0.75 }); scene.add(pool);
  const stuck = add(scene, townsfolk(5, 'worried')); stuck.root.position.set(-0.6, -0.75, -1.2); stuck.root.rotation.y = 0.5;
  const A = add(scene, townsfolk(1, 'worried')), B = add(scene, townsfolk(3, 'worried')), D = add(scene, townsfolk(6, 'worried'));
  const c = cam(36);
  return { scene, camera: c, update(t) {
    pool.update(t, 0.04);
    stuck.setPose({ rSh: [-2.5, 0, -0.5], rEl: [-0.2, 0, 0], lSh: [-0.6, 0, 0.6], spine: [0.1, 0, Math.sin(t * 2) * 0.1] });
    A.root.position.set(0.9, -0.3, -2.3 + t * 0.15); A.root.rotation.y = -2.4; A.setPose({ ...WALK(t * 0.5), rSh: [-1.7, 0, -0.1], rEl: [-0.1, 0, 0], spine: [0.25, 0, 0] });
    B.root.position.set(2.8, -0.3, -6 + t * 0.5); B.setPose(WALK(t * 0.6, 0.5));
    D.root.position.set(-3.2, -0.3, -7.5 + t * 0.45); D.setPose(WALK(t * 0.6, 1.1));
    [stuck, A, B, D].forEach((s, i) => s.setBlink(blinkAt(t, 2.6, i)));
    place(c, [2.4 - t * 0.2, 1.75, 4.6 - t * 0.3], [0, 1.3, -2]);
    return { dof: { focus: 5.6, aperture: 0.0015, maxblur: 0.006 } };
  } };
}
// ============ 13: And the craziest part? ============
function s13({ makeStage }) {
  const scene = stage(makeStage, 12); cityStreet(scene, { seed: 13 });
  const n = add(scene, townsfolk(1, 'worried')); n.root.position.set(0, 0, 4);
  const c = cam(32);
  return { scene, camera: c, update(t) {
    n.setPose({ ...POSES.think, chest: [0, 0, Math.sin(t * 1.5) * 0.03] }); n.setLook(kf(t, [[0, 0.4], [0.6, 0]]), 0.15); n.setBlink(blinkAt(t, 1.1));
    if (t > 0.7) n.blendFace('worried', 'smug', range(t, 0.7, 1.2));
    move(c, frameOn([n.j.head, n.j.chest], { dir: [0.12, 0.05, 1], pad: 1.4 - t * 0.2, fov: 32, raise: 0.13 }));
    return { dof: { focus: 2.3, aperture: 0.004, maxblur: 0.012 } };
  } };
}
// ============ 14: This wasn't a natural disaster. ============
function s14({ makeStage }) {
  const scene = stage(makeStage, 12); cityStreet(scene, { seed: 13 });
  const n = add(scene, townsfolk(1, 'neutral')); n.root.position.set(0, 0, 4);
  const c = cam(40);
  return { scene, camera: c, update(t) {
    const no = Math.sin(t * 9) * 0.32 * range(t, 0.1, 0.4) * (1 - range(t, 1.2, 1.6));
    n.setPose({ ...POSES.shrug, head: [-0.1, no, 0] }); n.setFace(t < 1.3 ? 'angry' : 'smug'); n.setBlink(blinkAt(t, 1.9));
    move(c, moves.dollyZoom(t, { target: [0, 1.75, 4], dir: [0.12, -0.08, 1], d0: 6.5, d1: 2.0, width: 1.5, T: 2.0 }));
    return { dof: { focus: 3.1, aperture: 0.002, maxblur: 0.01 } };
  } };
}
// ============ 15: It was a preventable industrial catastrophe. (leaks, painted over) ============
function s15({ makeStage }) {
  const scene = stage(makeStage, 20); const C = cityStreet(scene, { seed: 3 }); const T = C.tank, M = cityMats();
  const leaks = [0.12, 0.22, 0.3, 0.52, 0.6].map((a, i) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1, 0.08), M.syrup); const top = [3.75, 5.6, 3.75, 6.2, 4.5][i];
    m.position.set((T.r + 0.04) * Math.sin(a), top, (T.r + 0.04) * Math.cos(a)); m.rotation.y = a; T.group.add(m); return { m, top, d: i * 0.25 };
  });
  const paint = new THREE.Mesh(new THREE.BoxGeometry(1, 1.4, 0.05), new THREE.MeshStandardMaterial({ color: 0x4a2a14, roughness: 0.5 }));
  paint.position.set((T.r + 0.06) * Math.sin(0.42), 2.4, (T.r + 0.06) * Math.cos(0.42)); paint.rotation.y = 0.42; T.group.add(paint);
  const w = add(scene, townsfolk(4, 'neutral')); w.root.position.set(2.3, 0, -78.9); w.root.rotation.y = Math.PI + 0.42;
  const brush = new THREE.Group(); brush.add(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.35, 8), M.wood)); brush.children[0].position.y = -0.18;
  brush.add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.05), new THREE.MeshStandardMaterial({ color: 0x4a2a14 }))); brush.children[1].position.y = -0.38; w.j.rWr.add(brush);
  const can = barrel(new THREE.MeshStandardMaterial({ color: 0x4a2a14, roughness: 0.4 })); can.scale.setScalar(0.4); can.position.set(3.0, 0, -78.3); scene.add(can);
  const c = cam(46);
  return { scene, camera: c, update(t) {
    leaks.forEach(L => { const len = 0.2 + 2.6 * easeOut(range(t, L.d, L.d + 2.4)); L.m.scale.y = len; L.m.position.y = L.top - len / 2; });
    w.setPose({ rSh: [-2.0 + Math.sin(t * 6) * 0.35, 0, -0.2], rEl: [-0.5, 0, 0], lSh: [0, 0, 0.15], head: [-0.15, 0, 0] });
    paint.scale.x = 0.3 + 1.6 * range(t, 0, 2.6);
    const k = easeInOut(range(t, 0, 2.8));
    place(c, [3.3 - k * 0.6, 2.4 + k * 0.5, -68.5 - k * 3.5], [0.9, 2.1, -80]);
    return { dof: { focus: 9, aperture: 0.0008, maxblur: 0.005 } };
  } };
}
// ============ 16: Imagine going outside and seeing an entire street flooded with syrup. ============
function s16({ makeStage }) {
  const scene = stage(makeStage, 40); const C = cityStreet(scene, { seed: 3, doorAt: [-1, 2] });
  const b = C.buildings.find(o => o.g.userData.door) || C.buildings[0]; const door = b.g.userData.door;
  const dz = b.z + b.w / 2 - 1.4;                                      // the door's z on the street
  const pool = syrupPool({ w: 15.4, len: 120, level: 0.62 }); pool.position.z = -20; scene.add(pool);
  const p = add(scene, townsfolk(0, 'neutral')); p.root.rotation.y = Math.PI / 2;
  const c = cam(38);
  return { scene, camera: c, update(t) {
    pool.update(t, 0.04);
    if (door) door.rotation.y = -1.5 * easeOut(range(t, 0.2, 0.9));
    const step = easeInOut(range(t, 0.55, 1.7));
    p.root.position.set(-8.3 + step * 1.25, 0.3, dz);
    p.setPose(t < 1.75 ? WALK(t) : { ...POSES.shockHands });
    p.setFace(t < 1.8 ? 'neutral' : 'shock'); p.setLook(t < 1.8 ? 0 : 0.5, 0); p.setBlink(t < 1.8 ? blinkAt(t, 1.2) : 0);
    const k = easeInOut(range(t, 2.1, 4.6));
    place(c, [-2.6 + k * 5.5, 1.7 + k * 6.7, dz + 2.4 + k * 11], [-7.4 + k * 3.5, 1.6 - k * 0.9, dz - k * 10]);
    return { dof: { focus: 4.2 + k * 12, aperture: 0.0015 * (1 - k) + 0.0003, maxblur: 0.006 } };
  } };
}

export const SHOTS = [
  { start: 0.0, end: 3.66, build: lit(s1, 'boston') },
  { start: 3.66, end: 6.0, build: lit(s2, 'boston') , in: 'whip' },
  { start: 6.0, end: 8.42, build: lit(s3, 'boston') , in: 'whipUp' },
  { start: 8.42, end: 12.12, build: lit(s4, 'boston') , in: 'zoom', ramp: [[1.4, 1.2, 0.3]], impacts: [[1.66, 1]] },
  { start: 12.12, end: 15.6, build: lit(s5, 'boston') , in: 'zoom' },
  { start: 15.6, end: 18.37, build: lit(s6, 'store') , in: 'whipRight' },
  { start: 18.37, end: 21.5, build: lit(s7, 'boston') , in: 'flash' },
  { start: 21.5, end: 25.03, build: lit(s8, 'boston') , in: 'whip' },
  { start: 25.03, end: 26.52, build: lit(s9, 'boston') , in: 'zoom', ramp: [[0.3, 0.9, 0.35]], impacts: [[0.42, 1]] },
  { start: 26.52, end: 29.5, build: lit(s10, 'boston') , in: 'whipDown' },
  { start: 29.5, end: 32.0, build: lit(s11, 'after') },
  { start: 32.0, end: 34.82, build: lit(s12, 'after') },
  { start: 34.82, end: 36.25, build: lit(s13, 'boston') },
  { start: 36.25, end: 38.28, build: lit(s14, 'boston') , in: 'whipUp' },
  { start: 38.28, end: 41.15, build: lit(s15, 'boston') , in: 'glitch' },
  { start: 41.15, end: DURATION + 1, build: lit(s16, 'boston') , in: 'whip' },
];
