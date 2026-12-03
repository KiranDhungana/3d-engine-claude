import * as THREE from 'three';
import { makeHuman } from './human.js';
import { arrow, glowSprite, sparks, streak, lightShaft } from './props.js';
import { materials } from './materials.js';
import { rng } from './textures.js';
import { kf, lerp, smooth, easeOut, easeIn, easeInOut, range, clamp, V, cam, place, shake } from './anim.js';

import { CHEER, GRID, HX, HY, FACE_Z, LOOKS, STAND, army, banner, box, cyl, ground, hill, holeWorld, hwacha, idle, joseon, joseonHelmet, lit, mats, pose, rocketArrow, shadowAll, smokePuff, stage, stoneWall, storehouse, volley } from './lib.js';
// "In 1593, thirty thousand soldiers marched on a hilltop fort..." The hwacha at Haengju, told in 12 shots.
export const DURATION = 30.74;

// [start, text, end?]  (from captions.py on audio/vo.words.json)
export const CAPTIONS = [
  [0.16, 'In 1593'], [1.25, 'thirty thousand soldiers'], [3.84, 'marched on a hilltop'], [5.20, 'fort held by about'],
  [6.46, 'two thousand three'], [7.38, 'hundred men'], [8.24, 'Most people would'], [9.04, 'bet on the army'],
  [10.16, 'But the defenders'], [10.96, 'had a secret'], [11.92, 'a wooden cart'], [12.88, 'Its front was'],
  [13.52, 'drilled with a hundred'], [14.64, 'holes'], [15.20, 'Into each one'], [16.00, 'went a long'],
  [16.64, 'arrow'], [17.44, 'wrapped in a paper'], [18.24, 'tube of gunpowder'], [19.44, 'One spark'],
  [20.16, 'and a hundred'], [20.80, 'rockets screamed out'], [21.92, 'at once'], [22.56, 'It was called'],
  [22.96, 'the hwacha'], [24.16, 'That day the fort'], [24.96, 'held'], [25.44, 'and the army'],
  [26.16, 'fell back'], [26.88, 'Sometimes the scariest'], [28.08, 'weapon on the battlefield'], [29.36, 'is a cart', 30.54],
];
// [fadeInStart, fullStart, fullEnd, fadeOutEnd] to black: one dip on the "But" turn
export const FADES = [[10.0, 10.12, 10.18, 10.32]];

// ---------- materials for this story ----------
// ============ 1: 1593. Thirty thousand soldiers march ============
function s1({ makeStage }) {
  const X = mats(); const scene = stage(makeStage, 25);
  ground(scene, X.grass);
  hill(scene, 0, -95, 40, 12, X.grassDark);
  const A = army(22, 16, 1.25, { z0: -6, seed: 3, banners: 7 }); scene.add(A);
  const c = cam(40);
  return { scene, camera: c, update(t) {
    A.update(t, { vz: 0.7 });
    const s = shake(t, 1.2);
    place(c, [s[0], 0.85 + s[1], 6.5 - t * 0.6], [0, 1.6, -12]);
    return { dof: { focus: 8, aperture: 0.0025, maxblur: 0.008 }, bloom: 0.3 };
  } };
}
// ============ 2: ...marched on a hilltop fort ============
function s2({ makeStage }) {
  const X = mats(); const scene = stage(makeStage, 40);
  ground(scene, X.grass);
  hill(scene, 0, -34, 26, 9, X.grassDark);
  const wall = stoneWall(26, 3.4, 1.6, 7); wall.position.set(0, 8.6, -30); scene.add(wall);
  for (const x of [-9, 0, 9]) { const b = banner(X.flagBlue, 3); b.position.set(x, 12.2, -30); scene.add(b); b.userData.flag = true; }
  const A = army(30, 10, 1.3, { z0: 6, seed: 9, banners: 6 }); scene.add(A);
  const c = cam(40);
  return { scene, camera: c, update(t) {
    A.update(t, { vz: -0.0 + 0.6 * 0, turn: 1 });
    scene.children.forEach(o => o.userData.flag && o.wave(t));
    const k = easeInOut(range(t, 0, 2.6));
    const s = shake(t, 0.8);
    place(c, [s[0], lerp(1.6, 6, k) + s[1], lerp(14, 10, k)], [0, lerp(6, 10, k), -30]);
    return { dof: { focus: 30, aperture: 0.0008, maxblur: 0.004 }, bloom: 0.3 };
  } };
}
// ============ 3: held by about two thousand three hundred men (defenders on the wall) ============
function s3({ makeStage }) {
  const X = mats(); const scene = stage(makeStage, 6);
  ground(scene, X.grassDark);
  const wall = stoneWall(10, 0.9, 0.8, 11); wall.position.set(0, 0, -0.75); scene.add(wall);
  const men = [[-1.1, 'navy', false, 0.3], [0.05, 'red', true, 0], [1.15, 'navy', false, -0.3]].map(([x, robe, cmd, yaw], i) => {
    const h = joseon(cmd ? 'vest' : 'archer', { robe, commander: cmd }); h.root.position.set(x, 0, 0); h.root.rotation.y = Math.PI + yaw; scene.add(h.root); return h;
  });
  for (const x of [-2.3, 2.4]) { const b = banner(X.flagBlue, 3.2); b.position.set(x, 0, -0.6); scene.add(b); b.userData.flag = true; }
  const c = cam(34);
  return { scene, camera: c, update(t) {
    men.forEach((h, i) => { pose(h, t + i * 2, { neck: [0.12, 0, 0], head: [0.08, Math.sin(t * 0.9 + i) * 0.15, 0] }); h.setMouth(i === 1 ? 0 : 0.25); });
    scene.children.forEach(o => o.userData.flag && o.wave(t));
    const s = shake(t, 0.6);
    place(c, [lerp(-0.3, 0.2, range(t, 0, 1.8)) + s[0], 1.55 + s[1], -3.7], [0, 1.4, 0]);
    return { dof: { focus: 3.7, aperture: 0.003, maxblur: 0.009 }, bloom: 0.3 };
  } };
}
// ============ 4: most people would bet on the army (looking down from the wall) ============
function s4({ makeStage }) {
  const X = mats(); const scene = stage(makeStage, 40);
  ground(scene, X.grass);
  const A = army(36, 22, 1.3, { z0: -6, seed: 21, banners: 12 }); scene.add(A);
  const c = cam(44);
  return { scene, camera: c, update(t) {
    A.update(t, { vz: 0.55 });
    const s = shake(t, 0.6);
    place(c, [s[0], 9.5 + s[1] - t * 0.12, 4.5], [0, 0, -14]);
    return { dof: { focus: 18, aperture: 0.0008, maxblur: 0.004 }, bloom: 0.25 };
  } };
}
// ============ 5: But the defenders had a secret: a wooden cart (the tarp comes off) ============
function s5({ makeStage }) {
  const X = mats(); const scene = stage(makeStage, 6);
  ground(scene, X.courtyard); const room = storehouse(scene);
  const cart = hwacha({ loaded: 0 }); cart.rotation.y = -0.5; scene.add(cart);
  const tarpGeo = new THREE.PlaneGeometry(2.4, 2.6, 12, 12); const tarp = new THREE.Mesh(tarpGeo, X.tarp); tarp.castShadow = true; scene.add(tarp);
  const cmd = joseon('vest', { commander: true }); cmd.root.position.set(0.95, 0, 0.75); cmd.root.rotation.y = -0.8; scene.add(cmd.root);
  const c = cam(36);
  const OFF = 1.6; // tarp pulled at "a wooden cart" (11.92 - 10.16 = 1.76)
  return { scene, camera: c, update(t) {
    room(t);
    const k = easeIn(range(t, OFF, OFF + 0.55));
    tarp.position.set(lerp(-0.1, -3.2, k), lerp(1.25, 0.7, k), lerp(0.05, 0.4, k) - 0.35); tarp.rotation.set(-Math.PI / 2 + 0.25 + k * 0.6, 0, -0.5 + k * 0.8);
    tarp.visible = k < 0.98;
    const a = tarpGeo.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i); a.setZ(i, -0.35 * Math.max(0, 1 - (x * x + y * y) / 1.6) + Math.sin(x * 4 + t * 3) * 0.02 * k); } a.needsUpdate = true; tarpGeo.computeVertexNormals();
    pose(cmd, t, { neck: [0.05, -0.35, 0], head: [0, -0.25, 0], rSh: [-0.2, 0, -0.9 * range(t, OFF - 0.2, OFF + 0.2)] });
    cmd.setMouth(t > OFF + 0.4 ? 0.15 : 0);
    const s = shake(t, 0.5);
    place(c, [lerp(-1.2, -0.8, range(t, 0, 2.7)) + s[0], 1.25 + s[1], lerp(4.6, 4.0, range(t, 0, 2.7))], [0.45, 0.85, 0]);
    return { dof: { focus: 4.2, aperture: 0.004, maxblur: 0.01 }, bloom: 0.3 };
  } };
}
// ============ 6: Its front was drilled with a hundred holes (macro across the face) ============
function s6({ makeStage }) {
  const X = mats(); const scene = stage(makeStage, 6);
  ground(scene, X.courtyard); const room = storehouse(scene);
  const cart = hwacha({ tilt: 0 }); scene.add(cart);
  const c = cam(30);
  return { scene, camera: c, update(t) {
    room(t);
    // holes pop in, row by row, from "drilled" (13.52) to "holes" (14.64)
    cart.holes.forEach((h, i) => { const k = easeOut(range(t, 0.55 + (i / 100) * 1.15, 0.65 + (i / 100) * 1.15)); h.scale.setScalar(Math.max(0.001, k)); });
    cart.updateMatrixWorld(true);
    const L = cart.launcher; const f = L.localToWorld(V(0, 0, FACE_Z));
    const k = easeInOut(range(t, 0, 2.3));
    const s = shake(t, 0.25);
    place(c, [f.x + lerp(-0.42, 0.3, k) + s[0] * 0.2, f.y + lerp(0.12, -0.05, k) + s[1] * 0.2, f.z + lerp(0.62, 0.75, k)], [f.x + lerp(-0.2, 0.15, k), f.y, f.z]);
    return { dof: { focus: c.position.distanceTo(f), aperture: 0.03, maxblur: 0.014 }, bloom: 0.25 };
  } };
}
// ============ 7: Into each one went a long arrow ============
function s7({ makeStage }) {
  const X = mats(); const scene = stage(makeStage, 6);
  ground(scene, X.courtyard); const room = storehouse(scene);
  const cart = hwacha({ tilt: 0, loaded: 44 }); scene.add(cart);
  cart.load(46); const a = cart.arrows[45]; const home = a.position.clone();
  const c = cam(30);
  return { scene, camera: c, update(t) {
    room(t);
    // the arrow slides in, landing on "arrow" (16.64 - 15.2 = 1.44)
    const k = easeOut(range(t, 0.2, 1.45));
    a.position.set(home.x, home.y, home.z + lerp(1.1, 0, k));
    cart.updateMatrixWorld(true);
    const p = cart.launcher.localToWorld(home.clone());
    const s = shake(t, 0.3);
    place(c, [p.x + 0.55 + s[0] * 0.2, p.y + 0.22 + s[1] * 0.2, p.z + 0.55], [p.x, p.y - 0.02, p.z - 0.1]);
    return { dof: { focus: c.position.distanceTo(a.getWorldPosition(V(0, 0, 0))), aperture: 0.025, maxblur: 0.012 }, bloom: 0.25 };
  } };
}
// ============ 8: wrapped in a paper tube of gunpowder, then the whole face fills ============
function s8({ makeStage }) {
  const X = mats(); const scene = stage(makeStage, 6);
  ground(scene, X.courtyard); const room = storehouse(scene);
  const cart = hwacha({ tilt: 0, loaded: 46 }); scene.add(cart);
  cart.load(100);
  const c = cam(28);
  return { scene, camera: c, update(t) {
    room(t);
    cart.arrows.forEach((a, i) => { if (i < 46) return; const k = easeOut(range(t, 1.1 + (i - 46) * 0.012, 1.3 + (i - 46) * 0.012)); a.visible = k > 0.01; a.position.z = FACE_Z + 0.28 + (1 - k) * 0.9; });
    cart.updateMatrixWorld(true);
    const tube = cart.arrows[45].children.find(o => o.geometry && o.geometry.type === 'CylinderGeometry' && o.material === X.paper);
    const p = tube.getWorldPosition(V(0, 0, 0));
    const k = easeInOut(range(t, 0, 2.0));
    const s = shake(t, 0.3);
    // orbit the paper tube, then pull back to see every hole loaded
    const back = easeInOut(range(t, 1.1, 2.0));
    place(c, [p.x + lerp(0.16, 0.5, back) * Math.cos(lerp(0.4, 1.1, k)) + s[0] * 0.1, p.y + lerp(0.06, 0.25, back), p.z + lerp(0.16, 1.1, back) * Math.sin(lerp(0.4, 1.1, k)) + 0.08], [p.x - back * 0.1, p.y - back * 0.05, p.z]);
    return { dof: { focus: c.position.distanceTo(p) , aperture: lerp(0.05, 0.01, back), maxblur: 0.014 }, bloom: 0.25 };
  } };
}
// ============ 9: One spark, and a hundred rockets screamed out at once ============
function s9({ makeStage }) {
  const X = mats(); const scene = stage(makeStage, 6);
  ground(scene, X.grassDark);
  const cart = hwacha({ loaded: 100 }); scene.add(cart);
  const spark = glowSprite(0xffd070, 0.08); scene.add(spark);
  const sp = sparks(80, { speed: 0.9, spread: 1.8, gravity: -3, life: 0.4, size: 0.015, seed: 4, color: [1, 0.7, 0.25], dir: V(0, 1, 0) }); scene.add(sp);
  const fire = volley(scene, cart, { speed: 30 });
  const puffs = [0, 1, 2, 3].map(i => { const p = smokePuff(i + 3, 6); scene.add(p); return p; });
  const flash = new THREE.PointLight(0xffa050, 0, 12); flash.position.set(0, 1.4, 0.8); scene.add(flash);
  const LAUNCH = 1.36; // "rockets" at 20.80 - 19.44
  const c = cam(36);
  return { scene, camera: c, update(t) {
    // the spark runs along the fuse at the back
    cart.updateMatrixWorld(true);
    const a0 = cart.launcher.localToWorld(V(-0.5, -0.25, -0.3)), a1 = cart.launcher.localToWorld(V(0.0, -0.1, -0.24));
    const fk = range(t, 0, LAUNCH);
    spark.position.lerpVectors(a0, a1, fk); spark.visible = t < LAUNCH; spark.scale.setScalar(0.1 + 0.04 * Math.sin(t * 50));
    sp.position.copy(spark.position); sp.update(t < LAUNCH ? (t * 4) % 0.4 : -1);
    fire(t - LAUNCH);
    puffs.forEach((p, i) => { p.position.copy(cart.launcher.localToWorld(V((i - 1.5) * 0.3, 0, -0.2))); p.update(t - LAUNCH - i * 0.08, 0.28); });
    flash.intensity = t > LAUNCH ? 30 * Math.exp(-(t - LAUNCH) * 2.5) : 0;
    const shk = t > LAUNCH ? shake(t * 4, 3 * Math.exp(-(t - LAUNCH) * 1.5)) : [0, 0, 0];
    const k = easeInOut(range(t, LAUNCH - 0.2, 3.1));
    const s = shake(t, 0.5);
    place(c, [lerp(-1.9, -2.4, k) + s[0] + shk[0], lerp(1.0, 1.4, k) + s[1] + shk[1], lerp(-1.6, -2.6, k)], [lerp(0, 1.5, k), lerp(1.0, 3.5, k), lerp(0.5, 8, k)]);
    return { dof: { focus: lerp(2.3, 6, k), aperture: 0.002, maxblur: 0.006 }, bloom: t > LAUNCH ? 0.9 : 0.5, exposure: t > LAUNCH ? 1 + 0.25 * Math.exp(-(t - LAUNCH) * 2) : 1 };
  } };
}
// ============ 10: It was called the hwacha (hero shot in the smoke) ============
function s10({ makeStage }) {
  const X = mats(); const scene = stage(makeStage, 5);
  ground(scene, X.grassDark);
  const cart = hwacha({ loaded: 0 }); cart.rotation.y = 0.35; scene.add(cart);
  cart.holes.forEach(h => { h.material = new THREE.MeshBasicMaterial({ color: 0xff7a30 }); });
  const puffs = [0, 1, 2, 3, 4].map(i => { const p = smokePuff(i + 11, 6); p.position.set((i - 2) * 0.8, 0.9 + (i % 2) * 0.4, -1.2 - i * 0.3); scene.add(p); return p; });
  const trails = []; const R = rng(8);
  for (let i = 0; i < 24; i++) { const s = streak(0xffd9a0); scene.add(s); trails.push([s, V((R() - 0.5) * 10, 6 + R() * 6, 14 + R() * 10), R()]); }
  const beams = [lightShaft(V(-6, 9, -6), V(0.5, 0, 0.4), 0.6, 1.6, 0xffe2b0, 0.22), lightShaft(V(-5, 9, -7.5), V(-1.2, 0, -0.8), 0.5, 1.3, 0xffe8c4, 0.14)]; beams.forEach(b => scene.add(b));
  const c = cam(34);
  return { scene, camera: c, update(t) {
    beams.forEach(b => b.tick(t));
    puffs.forEach((p, i) => p.update(1.0 + t * 0.5 + i * 0.2, 0.5));
    trails.forEach(([s, p, ph]) => { const q = p.clone().add(V(0, -t * 2, t * 4)); s.set(q.clone().add(V(0, 1.5, -6)), q, 0.03, 0.5 + 0.3 * ph); });
    const s = shake(t, 0.5);
    place(c, [lerp(1.6, 2.0, range(t, 0, 1.6)) + s[0], 0.5 + s[1], lerp(3.4, 3.0, range(t, 0, 1.6))], [0, 1.0, 0]);
    return { dof: { focus: 3.4, aperture: 0.003, maxblur: 0.008 }, bloom: 0.6 };
  } };
}
// ============ 11: That day the fort held, and the army fell back (over the defenders' shoulders) ============
function s11({ makeStage }) {
  const X = mats(); const scene = stage(makeStage, 40);
  ground(scene, X.grass);
  const wall = stoneWall(10, 0.9, 0.8, 17); wall.position.set(0, 0, 0); scene.add(wall);
  const men = [-0.9, 0.9].map((x, i) => { const h = joseon('archer', { robe: 'navy' }); h.root.position.set(x, 0, 0.75); h.root.rotation.y = Math.PI; scene.add(h.root); return h; });
  const A = army(30, 14, 1.4, { z0: -16, seed: 31, banners: 8 }); scene.add(A);
  const R = rng(12); const booms = [];
  for (let i = 0; i < 16; i++) { const g = glowSprite(0xffa040, 2.2); const sp = sparks(40, { speed: 4, spread: 1.4, gravity: -6, life: 0.6, size: 0.12, seed: 20 + i, color: [1, 0.6, 0.2], dir: V(0, 1, 0) }); const p = V((R() - 0.5) * 28, 0.6, -18 - R() * 16); g.position.copy(p); sp.position.copy(p); scene.add(g, sp); booms.push([g, sp, R() * 1.4]); }
  const c = cam(40);
  return { scene, camera: c, update(t) {
    const turn = range(t, 0.9, 1.4);
    A.update(t, { vz: lerp(0.4, -2.2, turn), turn: turn > 0.5 ? 1 : 0, run: turn });
    booms.forEach(([g, sp, d]) => { const tt = t - d; const a = tt > 0 ? Math.exp(-tt * 3) : 0; g.material.opacity = a; g.scale.setScalar(2.5 + tt * 3); sp.update(tt); });
    men.forEach((h, i) => { const ch = range(t, 1.3 + i * 0.15, 1.6 + i * 0.15); pose(h, t + i, { lSh: [0, 0, lerp(0.16, 2.5, ch)], rSh: [0, 0, lerp(-0.16, -2.5, ch)], lEl: [-0.25, 0, 0], rEl: [-0.25, 0, 0] }); h.setMouth(ch * 0.8); });
    const s = shake(t, 0.7);
    place(c, [0.2 + s[0], 2.9 + s[1], 4.6 - t * 0.15], [0, 0.8, -18]);
    return { dof: { focus: 3.0, aperture: 0.0025, maxblur: 0.006 }, bloom: 0.7 };
  } };
}
// ============ 12: Sometimes the scariest weapon on the battlefield is a cart ============
function s12({ makeStage }) {
  const X = mats(); const scene = stage(makeStage, 6);
  ground(scene, X.grassDark);
  const wall = stoneWall(12, 1.25, 1.0, 19); wall.position.set(0, 0, -2.2); scene.add(wall);
  for (const x of [-3.2, 3.4]) { const b = banner(X.flagBlue, 3.4); b.position.set(x, 0, -1.8); scene.add(b); b.userData.flag = true; }
  const cart = hwacha({ loaded: 0 }); cart.rotation.y = 0.6; scene.add(cart);
  const cmd = joseon('vest', { commander: true }); cmd.root.position.set(-1.05, 0, 0.35); cmd.root.rotation.y = 0.9; scene.add(cmd.root);
  const puffs = [0, 1, 2].map(i => { const p = smokePuff(i + 31, 5); p.position.set((i - 1) * 0.8, 1.2, 0.8); scene.add(p); return p; });
  const c = cam(36);
  return { scene, camera: c, update(t) {
    scene.children.forEach(o => o.userData.flag && o.wave(t));
    puffs.forEach((p, i) => p.update(2 + t * 0.4 + i * 0.3, 0.45));
    pose(cmd, t, { neck: [0, 0.35, 0], head: [-0.05, 0.25, 0], lSh: [-0.6, 0, 0.5], lEl: [-0.6, 0, 0] });
    cmd.setMouth(t > 1.3 ? 0.12 : 0);
    const k = easeInOut(range(t, 0, 3.8));
    const ang = lerp(-0.35, 0.25, k), r = lerp(4.4, 5.6, k);
    const s = shake(t, 0.5);
    place(c, [Math.sin(ang) * r + s[0], lerp(1.3, 1.8, k) + s[1], Math.cos(ang) * r], [-0.45, 1.0, 0]);
    return { dof: { focus: r, aperture: 0.003, maxblur: 0.008 }, bloom: 0.4 };
  } };
}

export const SHOTS = [
  { start: 0.0, end: 3.84, build: lit(s1, 'field') },
  { start: 3.84, end: 6.46, build: lit(s2, 'field') },
  { start: 6.46, end: 8.24, build: lit(s3, 'wall') },
  { start: 8.24, end: 10.16, build: lit(s4, 'field') },
  { start: 10.16, end: 12.88, build: lit(s5, 'store') },
  { start: 12.88, end: 15.2, build: lit(s6, 'store') },
  { start: 15.2, end: 17.44, build: lit(s7, 'store') },
  { start: 17.44, end: 19.44, build: lit(s8, 'store') },
  { start: 19.44, end: 22.56, build: lit(s9, 'fire') },
  { start: 22.56, end: 24.16, build: lit(s10, 'fire') },
  { start: 24.16, end: 26.88, build: lit(s11, 'wall') },
  { start: 26.88, end: DURATION + 1, build: lit(s12, 'gold') },
];
