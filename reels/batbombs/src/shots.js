import * as THREE from 'three';
import { V, cam, place, shake, kf, range, easeOut, easeInOut, clamp, moves, move, frameOn } from './anim.js';
import { clouds } from './props.js';
import { LOOKS, lit, stage, hill, studioFloor } from './lib.js';
import { makeHand } from './hands.js';
import { accessorize } from './accessories.js';
import { dressRoom, dressDesk, dressOutdoor, extras, dust, embers, smoke, birds } from './dressing.js';
import { makeStick, POSES, walkPose } from './stick.js';
import { hat } from './city.js';
import { WORDS } from './words.js';
import { bat, batFlock, bomber, canister, house, hangar, staffCar, cage, crate, fire, moneyRain, desk, paper, stamp, room, glasses, shadowAll } from './things.js';

// "The U.S. military once tried to turn thousands of bats into flying bombs." Project X-Ray, in 19 shots.
export const CAPTIONS = [
  [0.16, 'The U.S.'],
  [0.72, 'military once tried'],
  [1.68, 'to turn thousands'],
  [2.72, 'of bats into'],
  [3.76, 'flying bombs'],
  [5.36, 'Yes'],
  [5.84, 'actual bats'],
  [7.20, 'During World War'],
  [8.00, 'Two'],
  [8.24, 'an American dentist'],
  [9.28, 'suggested an unbelievable'],
  [10.72, 'weapon'],
  [11.36, 'Attach tiny incendiary'],
  [13.12, 'bombs to bats'],
  [14.00, 'and release them'],
  [14.72, 'over Japanese cities'],
  [16.32, 'The idea was'],
  [16.96, 'that bats would'],
  [17.76, 'naturally hide inside'],
  [19.04, 'buildings before the bombs'],
  [20.24, 'ignited'],
  [21.20, 'The military actually'],
  [22.24, 'tested this plan'],
  [23.36, 'It was called'],
  [23.84, 'Project X-Ray'],
  [25.36, 'But things got'],
  [26.08, 'out of control'],
  [26.80, 'during testing'],
  [27.52, 'with escaped bats'],
  [28.56, 'starting fires at a'],
  [29.44, 'military installation'],
  [31.12, 'Millions of dollars'],
  [32.08, 'went into developing'],
  [32.96, 'the idea'],
  [33.92, 'And after all'],
  [34.80, 'that?'],
  [35.44, 'The project was'],
  [36.24, 'canceled before it was'],
  [37.44, 'ever used in combat'],
  [38.88, 'History is sometimes'],
  [40.00, 'stranger than fiction', 41.54],
];
export const DURATION = 41.74;
export const FADES = [];

LOOKS.office = { stage: { sunDir: [-7, 9, 3], sun: 2.3, sunColor: 0xfff0d8, hemi: 0.65, hemiSky: 0xf0e6d6, hemiGround: 0x6a5a48, rim: 0.6, rimColor: 0xffe2c0, env: 0.6 },
  post: { grade: { tint: [1.05, 1.0, 0.93], sat: 1.05, contrast: 1.06, vignette: 0.35 }, ao: 1.2 } };
LOOKS.desert = { stage: { sunDir: [-6, 10, 5], sun: 2.8, sunColor: 0xfff0d6, hemi: 0.6, hemiSky: 0xbcd4ec, hemiGround: 0x9a7a58,
  sky: { top: 0x3d78c4, mid: 0x8fb8e0, horizon: 0xf1dcc0, floorC: 0xe6cfa8 }, fog: [0xe9d8bc, 60, 220] },
  post: { grade: { tint: [1.05, 1.0, 0.93], sat: 1.05, contrast: 1.06 }, ao: 1.0 } };
LOOKS.dusk = { stage: { sunDir: [-10, 3, -6], sun: 1.6, sunColor: 0xff9a5a, hemi: 0.45, hemiSky: 0x6a6aa8, hemiGround: 0x2a2030, rim: 1.4, rimColor: 0xffb080, env: 0.5,
  sky: { top: 0x1c2250, mid: 0x6a4a78, horizon: 0xf09a5a, floorC: 0x3a2a3a }, fog: [0x6a5070, 60, 240] },
  post: { grade: { tint: [1.05, 0.97, 1.0], sat: 1.1, contrast: 1.1, vignette: 0.4 }, ao: 0.9 } };

// ---------- the cast ----------
const officer = (i = 0) => { const s = makeStick({ outfit: 'jacket', outfitColor: 0x5a6440, outfit2: 0x3e4530, hair: 'short', hairColor: [0x2a1e14, 0x5a4030, 0x161210][i % 3], seed: i });
  s.j.head.add(hat('cap', 0x4a5236));
  accessorize(s, ['belt', 'epaulettes', { name: 'medals', n: 2 + (i % 2) }, ...(i === 1 ? [{ name: 'mustache', color: 0x5a4030 }] : []), ...(i === 2 ? ['watch'] : [])]); return s; };
const dentist = () => { const s = makeStick({ outfit: 'jacket', outfitColor: 0xf0efea, outfit2: 0xd0d0ca, hair: 'short', hairColor: 0x9a968e }); s.j.head.add(glasses());
  accessorize(s, ['headMirror', { name: 'bowtie', color: 0x2c4a8a }, 'pocketPens', { name: 'nametag', text: 'DR. ADAMS' }, 'watch']); return s; };
const ground = (scene, color = 0xc8a878) => { const g = new THREE.Mesh(new THREE.BoxGeometry(600, 0.2, 600), new THREE.MeshStandardMaterial({ color, roughness: 1 })); g.position.y = -0.1; g.receiveShadow = true; scene.add(g); return g; };
function town(scene, { lit: L = true, n = 7, seed = 2 } = {}) {
  ground(scene, 0x2e3328); const H = [];
  for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) { const h = house({ lit: L, seed: i * 7 + k, wall: [0xd9cbb0, 0xc9b89a, 0xe2d6c0][(i + k) % 3] }); h.position.set((i - n / 2) * 11, 0, (k - n / 2) * 12); h.rotation.y = ((i * 3 + k) % 4) * Math.PI / 2 * 0; scene.add(h); H.push(h); }
  return H;
}
function office(scene) { const r = room({ w: 9, d: 8 }); scene.add(r); const d = desk(); d.position.set(0.6, 0, -1.6); scene.add(d);
  dressRoom(scene, { w: 9, d: 8, h: 3.2, kind: 'office', seed: 3, keep: [[0.6, -1.6, 1.4], [0, 0.3, 1.6]], posters: [['KEEP', 'IT SECRET'], ['BUY', 'WAR BONDS'], ['LOOSE LIPS', 'SINK SHIPS']] });
  dressDesk(scene, { x: 0.6, z: -1.6, h: 0.85 }); dust(scene, { box: [-4.3, 0.4, -3.8, 4.3, 3.0, 3.5] });
  return { r, d }; }
function base(scene, calm = true) {
  ground(scene); [[-60, -150, 40, 18], [30, -170, 50, 22], [110, -140, 35, 14]].forEach(([x, z, r, h]) => hill(scene, x, z, r, h, new THREE.MeshStandardMaterial({ color: 0xb08a66, roughness: 1 })));
  const rw = new THREE.Mesh(new THREE.BoxGeometry(14, 0.04, 200), new THREE.MeshStandardMaterial({ color: 0x8a847a, roughness: 0.95 })); rw.position.set(-22, 0.02, -40); rw.receiveShadow = true; scene.add(rw);
  const hg = hangar(); hg.position.set(6, 0, -18); scene.add(hg);
  const car = staffCar(); car.position.set(-4, 0, -6); car.rotation.y = 0.6; scene.add(car);
  dressOutdoor(scene, { kind: 'base', area: [-13, -48, 32, 9], seed: 5, keep: [[6, -18, 12], [-4, -6, 3.5], [0, 1.5, 4.5]] });
  dressOutdoor(scene, { kind: 'desert', area: [-60, -120, 60, -50], seed: 6, density: 0.5 });
  birds(scene, { area: [-50, 24, -80, 50, -40] });
  if (calm) extras(scene, [{ pos: [12, 0, -5], action: 'carry', dir: [-1, 0, 0.15], loop: 10 }, { pos: [15, 0, -3.5], action: 'clipboard', rot: -0.7 }, { pos: [-9, 0, -16], action: 'walk', dir: [0, 0, 1], loop: 12 },
    { pos: [3, 0, -8.5], action: 'talk', rot: 0.9 }, { pos: [4.1, 0, -8.1], action: 'talk', rot: -2.2 }, { pos: [17, 0, -11], action: 'salute', rot: -1.3 }], { make: i => officer(i) });
  return { hg, car };
}

// ============ 1: The U.S. military once tried to turn thousands of bats ============
function b1({ makeStage }) {
  const scene = stage(makeStage, 60); town(scene); scene.add(clouds({ y: 70, n: 30, color: 0xb8a8c8 }));
  const F = batFlock(60, { spread: [26, 10, 30], seed: 3 }); scene.add(F);
  const c = cam(44);
  return { scene, camera: c, update(t) {
    const z = 40 - t * 9; F.update(t, [0, 46 - t * 4, z - 4], { heading: [0, -0.15, -1] });
    place(c, [1.5, 50 - t * 4.5, z + 14], [0, 40 - t * 5, z - 30]);
    return { bloom: 0.3 };
  } };
}
// ============ 2: ...into flying bombs (one bat, slow motion) ============
function b2({ makeStage }) {
  const scene = stage(makeStage, 30); town(scene); const b = bat({ bomb: true, scale: 3 }); scene.add(b);
  const F = batFlock(30, { spread: [14, 6, 20], seed: 8 }); scene.add(F);
  const c = cam(38);
  return { scene, camera: c, update(t) {
    const z = 8 - t * 4.5; b.position.set(Math.sin(t * 1.3) * 0.3, 30 + Math.sin(t * 2) * 0.2, z); b.rotation.set(0.15, 0, Math.sin(t * 1.3) * 0.15); b.update(t, { rate: 7 }); b.blink(0); b.mood(t > 1.6 ? 'angry' : 'happy');
    F.update(t, [0, 31, z - 12], { heading: [0, 0, 1] });
    place(c, [0.6, 30.4, z + 3.2 - t * 0.3], [0, 30.1, z]);
    return { dof: { focus: 3, aperture: 0.003, maxblur: 0.01 }, bloom: 0.35 };
  } };
}
// ============ 3: Yes, actual bats. ============
function b3({ makeStage }) {
  const scene = stage(makeStage, 8); office(scene);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(3, 0.12, 0.12), new THREE.MeshStandardMaterial({ color: 0x5a3d26 })); beam.position.set(0, 2.1, 0); scene.add(shadowAll(beam));
  const b = bat({ bomb: true, scale: 2.2 }); b.fold(1); b.rotation.z = Math.PI; b.position.set(0, 1.62, 0); scene.add(b);
  const o = officer(1); o.root.position.set(0.32, 0, -1.1); o.root.rotation.y = -0.3; scene.add(o.root);
  const c = cam(34);
  return { scene, camera: c, update(t) {
    b.rotation.z = Math.PI + Math.sin(t * 2.2) * 0.12; b.blink(t > 0.55 && t < 0.7 ? 1 : 0); b.mood('happy');
    o.act(t, [[0, 'confused', POSES.stand], [0.6, 'surprised', POSES.stand]], { lookAt: b });
    place(c, [0.3, 1.35, 2.7 - t * 0.3], [0.12, 1.45, -0.3]);
    return { dof: { focus: 1.6, aperture: 0.004, maxblur: 0.012 } };
  } };
}
// ============ 4: During World War Two, an American dentist ============
function b4({ makeStage }) {
  const scene = stage(makeStage, 10); office(scene);
  const d = dentist(); d.root.position.set(-0.4, 0, 0); d.root.rotation.y = 0.45; scene.add(d.root);
  const o = officer(0); o.root.position.set(1.4, 0, 0.7); o.root.rotation.y = -2.0; scene.add(o.root);
  const c = cam(34);
  return { scene, camera: c, update(t, T) {
    d.act(t, [[0, 'smug', POSES.explain, { speak: true }], [1.3, 'grin', POSES.point, { speak: true }]], { T, words: WORDS, lookAt: o.j.head });
    o.act(t, [[0, 'neutral', POSES.armsCrossed]], { lookAt: d.j.head, seed: 3 });
    move(c, moves.talk(t, { head: d.j.head, body: d.root, side: 1, dist: 1.9 }));
    return { dof: { focus: 1.8, aperture: 0.004, maxblur: 0.012 } };
  } };
}
// ============ 5: ...suggested an unbelievable weapon (over the shoulder) ============
function b5({ makeStage }) {
  const scene = stage(makeStage, 10); office(scene);
  const d = dentist(); d.root.position.set(-0.4, 0, 0); d.root.rotation.y = 0.45; scene.add(d.root);
  const b = bat({ scale: 1.4 }); d.j.rWr.add(b); b.position.set(0, -0.12, 0.08);
  const o = officer(0); o.root.position.set(1.4, 0, 0.7); o.root.rotation.y = -2.0; scene.add(o.root);
  const o2 = officer(2); o2.root.position.set(2.1, 0, -0.3); o2.root.rotation.y = -1.6; scene.add(o2.root);
  const c = cam(36);
  return { scene, camera: c, update(t, T) {
    d.act(t, [[0, 'grin', { rSh: [-2.4, 0, -0.3], rEl: [-0.4, 0, 0] }, { speak: true }], [1.4, 'laugh', { rSh: [-2.6, 0, -0.3], rEl: [-0.2, 0, 0] }, { speak: true }]], { T, words: WORDS, lookAt: o.j.head });
    b.update(t, { rate: 10 }); b.mood('happy');
    o.act(t, [[0, 'confused', POSES.stand], [0.7, 'shock', POSES.shockHands]], { lookAt: b, seed: 2 });
    o2.act(t, [[0, 'annoyed', POSES.armsCrossed], [1.1, 'scared', POSES.cower]], { lookAt: b, seed: 5 });
    move(c, moves.ots(t, { speaker: d.j.head, listener: o.j.head, side: -1 }));
    return { dof: { focus: 2, aperture: 0.003, maxblur: 0.01 } };
  } };
}
// ============ 6: Attach tiny incendiary bombs to bats ============
function b6({ makeStage }) {
  const scene = stage(makeStage, 4); office(scene);
  const b = bat({ bomb: true, scale: 2.4 }); b.fold(0.6); b.position.set(0.6, 1.25, -1.5); b.rotation.y = 0.5; scene.add(b);
  const bomb = b.userData.bomb, c = cam(30);
  return { scene, camera: c, update(t) {
    const k = easeOut(range(t, 0.3, 1.0)); bomb.position.y = -0.15 - (1 - k) * 0.5; bomb.position.z = (1 - k) * 0.25;
    b.mood(t > 1.05 ? 'shock' : 'happy'); b.blink(0); b.update(t, { amp: 0.15 });
    move(c, frameOn([b], { dir: [0.45, 0.3, 1], pad: 1.25 - t * 0.1, fov: 32 }));
    return { dof: { focus: 1.3, aperture: 0.006, maxblur: 0.014 } };
  } };
}
// ============ 7: ...and release them over Japanese cities (a bomber at night) ============
function b7({ makeStage }) {
  const scene = stage(makeStage, 60); town(scene); scene.add(clouds({ y: 64, n: 24, color: 0x9a92b8 }));
  const p = bomber(); scene.add(p); const cans = [0, 1, 2].map(() => { const k = canister(); scene.add(k); return k; });
  const F = batFlock(40, { spread: [10, 6, 10], seed: 11 }); scene.add(F);
  const c = cam(40);
  return { scene, camera: c, update(t) {
    const z = -t * 14; p.position.set(0, 40, z); p.update(t); p.bay(easeOut(range(t, 0.3, 0.9)));
    cans.forEach((k, i) => { const u = Math.max(0, t - 0.9 - i * 0.3); k.visible = t > 0.9 + i * 0.3; k.position.set((i - 1) * 0.6, 39.3 - u * u * 5, z + 0.5 - u * 3 + t * 0); k.open(range(u, 0.5, 1.1)); });
    F.update(t, [0, 37 - Math.max(0, t - 1.6) * 3, z - 4], { heading: [0, -0.4, -1] }); F.visible = t > 1.6; F.scale.setScalar(Math.min(1, (t - 1.6) * 1.5 + 0.01));
    place(c, [12 - t * 0.6, 42, z + 12], [0, 38.5, z - 1]);
    return { bloom: 0.3 };
  } };
}
// ============ 8: The idea was that bats would naturally hide inside buildings ============
function b8({ makeStage }) {
  const scene = stage(makeStage, 30); const H = town(scene, { n: 5 });
  const tgt = H[12]; tgt.updateWorldMatrix(true, true); const vent = tgt.userData.vent.getWorldPosition(new THREE.Vector3());
  const F = batFlock(18, { spread: [4, 2, 4], seed: 2 }); scene.add(F);
  const c = cam(38);
  return { scene, camera: c, update(t) {
    const k = easeInOut(range(t, 0, 2.4)), ctr = [vent.x, vent.y + 6 * (1 - k) + 0.2, vent.z + 9 * (1 - k) + 0.6];
    F.update(t, ctr, { heading: [0, -0.3, -1], wander: 1 - k * 0.8 }); F.scale.setScalar(1 - k * 0.55);
    F.bats.forEach((b, i) => { b.visible = !(k > 0.75 + (i % 6) * 0.04); });
    place(c, [vent.x + 5, vent.y + 2.2, vent.z + 8 - t * 0.6], [vent.x, vent.y, vent.z]);
    return { dof: { focus: 9, aperture: 0.001, maxblur: 0.005 } };
  } };
}
// ============ 9: ...before the bombs ignited (the attic) ============
function b9({ makeStage }) {
  const scene = stage(makeStage, 6); const r = room({ w: 6, d: 5, h: 2.4, wall: 0x6a5a48, floor: 0x4a3a2a, windowSide: 0 }); dressRoom(scene, { w: 6, d: 5, h: 2.4, kind: 'attic', seed: 9, keep: [[0, 0, 2.2]] }); dust(scene, { box: [-2.8, 0.3, -2.3, 2.8, 2.2, 2.3], color: 0xc8d8ff }); r.children.filter(m => m.material && m.material.emissiveIntensity > 1).forEach(m => { m.visible = false; }); scene.add(r);
  for (let x = -2.4; x <= 2.4; x += 1.2) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 5), new THREE.MeshStandardMaterial({ color: 0x4a3420 })); b.position.set(x, 2.2, 0); scene.add(shadowAll(b)); }
  const B = []; for (let i = 0; i < 9; i++) { const b = bat({ bomb: true, scale: 1.3, seed: i }); b.fold(1); b.rotation.z = Math.PI; b.position.set(-2.4 + (i % 5) * 1.2, 1.9, -1.5 + Math.floor(i / 5) * 1.4 + (i % 2) * 0.3); scene.add(b); B.push(b); }
  const glow = new THREE.PointLight(0xff6a20, 0, 12, 1.5); glow.position.set(0, 1.5, 0); scene.add(glow);
  const moon = new THREE.PointLight(0x9ab0ff, 14, 9, 1.2); moon.position.set(1.5, 1.6, 2.5); scene.add(moon); const lamp = new THREE.PointLight(0xffb060, 6, 6, 1.5); lamp.position.set(-2, 1.0, 0.5); scene.add(lamp);
  const c = cam(36);
  return { scene, camera: c, update(t) {
    B.forEach((b, i) => { b.update(t + i, { amp: 0 }); b.rotation.z = Math.PI + Math.sin(t * 1.5 + i) * 0.08; b.blink(t > 1.6 ? 0 : (Math.sin(t * 3 + i) > 0.97 ? 1 : 0)); b.mood(t > 1.7 ? 'shock' : 'happy'); });
    glow.intensity = t > 2.0 ? 40 * range(t, 2.0, 2.3) : 0;
    place(c, [0.4, 1.35, 3.2 - t * 0.35], [0, 1.8, -0.6]);
    return { dof: { focus: 3, aperture: 0.002, maxblur: 0.008 }, bloom: 0.5, fx: t > 2.02 ? { flash: range(t, 2.02, 2.2) * 0.9 } : undefined };
  } };
}
// ============ 10: The military actually tested this plan. ============
function b10({ makeStage }) {
  const scene = stage(makeStage, 40); base(scene); scene.add(clouds({ y: 75, n: 20 }));
  const O = [0, 1, 2].map(i => { const o = officer(i); o.root.position.set(-1.6 + i * 1.3, 0, 2); scene.add(o.root); return o; });
  const cg = cage(); cg.position.set(0, 0, 0.6); scene.add(cg);
  const c = cam(42);
  return { scene, camera: c, update(t) {
    O.forEach((o, i) => o.act(t, [[0, ['neutral', 'proud', 'smug'][i], POSES.stand]], { seed: i, lookAt: cg }));
    move(c, moves.descent(t, { target: [0, 0, 26], T: 2.4, top: 90, air: 18, low: 4, glide: 22, focus: [0, 1, 1.4] }));
    return { bloom: 0.2 };
  } };
}
// ============ 11: It was called Project X-Ray. ============
function b11({ makeStage }) {
  const scene = stage(makeStage, 10); base(scene);
  const cr = crate('PROJECT X-RAY', { sub: 'TOP SECRET  -  BATS', s: 1.1 }); cr.position.set(0, 0, 2); scene.add(cr);
  const o = officer(1); o.root.position.set(1.3, 0, 1.8); o.root.rotation.y = -0.4; scene.add(o.root);
  const c = cam(36);
  return { scene, camera: c, update(t) {
    o.act(t, [[0, 'proud', POSES.hipsHands], [0.8, 'smug', POSES.point]], { seed: 2 });
    move(c, moves.crash(t, { from: [0.6, 1.4, 8], to: [0.0, 0.75, 6.9], look: [0.0, 0.62, 2], at: 0.15, dur: 0.3 }));
    return { dof: { focus: 1.9, aperture: 0.002, maxblur: 0.008 } };
  } };
}
// ============ 12: But things got out of control during testing ============
function b12({ makeStage }) {
  const scene = stage(makeStage, 12); base(scene, false);
  const cg = cage(); cg.position.set(0, 0, 0.6); scene.add(cg);
  const F = batFlock(36, { spread: [5, 3, 5], seed: 4 }); scene.add(F);
  const O = [0, 1].map(i => { const o = officer(i); o.root.position.set(-0.7 + i * 1.4, 0, 2.4); o.root.rotation.y = Math.PI; scene.add(o.root); return o; });
  const c = cam(38);
  return { scene, camera: c, update(t) {
    const k = easeOut(range(t, 0.25, 0.5)); cg.door(k);
    const u = Math.max(0, t - 0.3); F.update(t, [0, 0.5 + u * 2.2, 1.2 + u * 3], { heading: [0, 0.4, 1], wander: Math.min(1, u * 1.2) }); F.scale.setScalar(Math.min(1, 0.2 + u * 1.2)); F.visible = t > 0.3;
    O.forEach((o, i) => o.act(t, [[0, 'neutral', POSES.stand], [0.5, 'shock', POSES.shockHands], [1.4, 'scared', POSES.cower]], { seed: i }));
    place(c, [0.3, 1.7, 8.2 - t * 0.4], [0, 1.2, 1]);
    return { dof: { focus: 5, aperture: 0.0012, maxblur: 0.006 } };
  } };
}
// ============ 13: ...with escaped bats starting fires (the hangar burns) ============
function b13({ makeStage }) {
  const scene = stage(makeStage, 40); const { hg } = base(scene, false);
  const fires = [[3, 7.6, -14], [8, 6.8, -20], [10.5, 4.5, -24], [1.5, 5.0, -24]].map(([x, y, z], i) => { const f = fire(9, { spread: 3, h: 3.2, seed: i }); f.position.set(x, y, z); scene.add(f); return f; });
  const F = batFlock(30, { spread: [16, 6, 12], seed: 7 }); scene.add(F);
  embers(scene, { at: [6, 6.5, -18], spread: 8, height: 9 }); smoke(scene, { at: [3, 8, -14], size: 1.6, height: 14 }); smoke(scene, { at: [9, 7, -21], size: 1.8, height: 14, seed: 4 });
  const c = cam(40);
  return { scene, camera: c, update(t) {
    fires.forEach((f, i) => { f.grow(easeOut(range(t, i * 0.25, i * 0.25 + 0.8))); f.update(t + i); });
    F.update(t, [5, 10, -16], { heading: [1, 0.2, 0.3] });
    const s = shake(t, 3); place(c, [-9 + s[0] + t * 0.6, 3.2 + s[1], 12], [5, 5.5, -18]);
    return { bloom: 0.55, exposure: 1.05 };
  } };
}
// ============ 14: ...at a military installation (a burning car, a running officer) ============
function b14({ makeStage }) {
  const scene = stage(makeStage, 20); const { car } = base(scene, false);
  const f = fire(8, { spread: 1.8, h: 2.2, seed: 9 }); f.position.set(-4, 1.4, -6); scene.add(f); embers(scene, { at: [-4, 1.6, -6], spread: 2, height: 5 }); smoke(scene, { at: [-4, 2.4, -6], size: 0.9, height: 8 });
  const o = officer(2); scene.add(o.root);
  const c = cam(38);
  return { scene, camera: c, update(t) {
    f.grow(easeOut(range(t, 0, 0.5))); f.update(t);
    o.root.position.set(-1.5 + t * 0.4, 0, -3 + t * 4.2); o.root.rotation.y = 0.1; o.act(t, [[0, 'scared', walkPose(t, 3.4, 1.6)]], { seed: 4, idle: false }); o.setPose(walkPose(t, 3.4, 1.6));
    const s = shake(t, 4); place(c, [1.8 + s[0], 1.6 + s[1], 6.5 + t * 0.6], [-2.5, 1.4, -3.5]);
    return { bloom: 0.5, dof: { focus: 6, aperture: 0.0012, maxblur: 0.006 } };
  } };
}
// ============ 15: Millions of dollars went into developing the idea. ============
function b15({ makeStage }) {
  const scene = stage(makeStage, 8); const { d } = office(scene);
  const M = moneyRain(80, { area: 1.6, rate: 30 }); M.position.set(0.6, 0.89, -1.6); scene.add(M);
  const O = [0, 2].map((i, n) => { const o = officer(i); o.root.position.set(0.05 + n * 1.1, 0, -2.6); o.root.rotation.y = n ? -0.25 : 0.25; scene.add(o.root); return o; });
  const c = cam(36);
  return { scene, camera: c, update(t) {
    M.update(t);
    O.forEach((o, i) => o.act(t, [[0, 'surprised', POSES.stand], [1.0, i ? 'worried' : 'shock', i ? POSES.facepalm : POSES.shockHands]], { seed: i, lookAt: M }));
    place(c, [0.9, 2.1 - t * 0.1, 2.4 - t * 0.25], [0.6, 1.1, -1.6]);
    return { dof: { focus: 4, aperture: 0.0015, maxblur: 0.006 } };
  } };
}
// ============ 16: And after all that? ============
function b16({ makeStage }) {
  const scene = stage(makeStage, 8); studioFloor(scene, 'yellow');
  const d = dentist(); d.root.position.set(-0.3, 0, 0.4); d.root.rotation.y = 0.2; scene.add(d.root);
  const c = cam(32);
  return { scene, camera: c, update(t, T) {
    d.act(t, [[0, 'confused', POSES.think], [0.6, 'worried', POSES.think, { speak: true }]], { T, words: WORDS, idle: true });
    move(c, moves.talk(t, { head: d.j.head, body: d.root, side: -1, dist: 1.75, push: 0.15 }));
    return { dof: { focus: 1.4, aperture: 0.005, maxblur: 0.012 } };
  } };
}
// ============ 17: The project was canceled ============
function b17({ makeStage }) {
  const scene = stage(makeStage, 4); const { d } = office(scene);
  const pp = paper(['PROJECT X-RAY', 'INCENDIARY BATS', 'TOP SECRET']); pp.position.set(0.6, 0.895, -1.5); pp.rotation.y = 0.08; scene.add(pp);
  const st = stamp('CANCELED'); st.position.set(0.6, 0.9, -1.45); scene.add(st);
  const hs = makeHand({ side: 'r', sleeve: 0x5a6440, scale: 0.85 }); hs.pose('grip'); hs.rotation.set(Math.PI, 0.3, 0); hs.position.set(0, 0.7, 0); st.children[0].add(hs);
  const c = cam(30);
  return { scene, camera: c, update(t) {
    st.press(clamp((t - 0.6) / 0.8));
    place(c, [0.62, 2.7 - t * 0.05, -0.55], [0.6, 0.9, -1.5]);
    return { dof: { focus: 1.3, aperture: 0.003, maxblur: 0.01 } };
  } };
}
// ============ 18: ...before it was ever used in combat (sad bats) ============
function b18({ makeStage }) {
  const scene = stage(makeStage, 8); base(scene);
  const cg = cage(); scene.add(cg);
  const B = [0, 1, 2, 3].map(i => { const b = bat({ bomb: true, scale: 1.6, seed: i }); b.fold(0.8); b.position.set(-0.45 + i * 0.3, 0.25, -0.1 + (i % 2) * 0.2); scene.add(b); return b; });
  const c = cam(34);
  return { scene, camera: c, update(t) {
    B.forEach((b, i) => { b.mood('sad'); b.blink(Math.sin(t * 2 + i * 2) > 0.96 ? 1 : 0); b.update(t, { amp: 0 }); b.rotation.z = Math.sin(t * 1.2 + i) * 0.05; });
    place(c, [0.2, 0.85, 2.3 - t * 0.2], [0, 0.4, 0]);
    return { dof: { focus: 2.1, aperture: 0.003, maxblur: 0.01 } };
  } };
}
// ============ 19: History is sometimes stranger than fiction. ============
function b19({ makeStage }) {
  const scene = stage(makeStage, 8); office(scene);
  const d = dentist(); d.root.position.set(0, 0, 0.4); scene.add(d.root);
  const b = bat({ bomb: true, scale: 1.3 }); b.fold(1); b.rotation.z = Math.PI; d.j.rWr.add(b); b.position.set(0, -0.2, 0.05);
  const c = cam(34);
  return { scene, camera: c, update(t, T) {
    d.act(t, [[0, 'smirk', { rSh: [-0.7, 0, -1.0], rEl: [-0.9, 0, 0] }, { speak: true }], [1.5, 'grin', { ...POSES.shrug, rSh: [-0.7, 0, -1.0], rEl: [-0.9, 0, 0] }]], { T, words: WORDS, idle: true });
    b.blink(t > 1.8 && t < 2.0 ? 1 : 0); b.mood('happy'); b.rotation.z = Math.PI + Math.sin(t * 2) * 0.1;
    const f = frameOn([d.j.head, b], { dir: [0.15, 0.05, 1], pad: 0.95 - t * 0.06, fov: 34 }); move(c, f);
    return { dof: { focus: 2.2, aperture: 0.003, maxblur: 0.01 } };
  } };
}

// ============ hook: a macro on one bat and its bomb, three angles in the first 3 s ============
function h1({ makeStage }) {
  const scene = stage(makeStage, 6); town(scene); scene.add(clouds({ y: 70, n: 30, color: 0xb8a8c8 }));
  const b = bat({ bomb: true, scale: 2.2 }); b.position.set(0, 30, 0); scene.add(b);
  const F = batFlock(30, { spread: [16, 6, 20], seed: 9 }); scene.add(F);
  const key = new THREE.PointLight(0xffe6d0, 4.5, 8, 1.4); scene.add(key);   // a warm light on the hero bat, against the sunset
  const c = cam(30);
  return { scene, camera: c, update(t) {
    b.update(t, { rate: 8 }); b.mood('angry'); b.blink(0); b.rotation.set(0.1, Math.sin(t) * 0.2, Math.sin(t * 1.3) * 0.1); b.position.y = 30 + Math.sin(t * 2) * 0.05;
    F.update(t, [0, 30, -14], { heading: [0, 0, 1] });
    const m = moves.reframe(t, { target: [0, 29.85, 0.05], every: 0.95, angles: [{ dir: [0.5, 0.05, 0.85], dist: 2.6, target: [0, 29.98, 0] }, { dir: [0.95, 0.15, 0.3], dist: 1.1, target: [0, 29.68, 0.05] }, { dir: [0.3, -0.05, 0.95], dist: 0.6, target: [0, 29.69, 0.2] }] });
    key.position.set(m.pos[0] * 0.5, m.pos[1] + 0.6, m.pos[2] * 0.5 + 0.4); move(c, m); return { dof: m.dof, bloom: 0.35 };
  } };
}
// ============ Yes, actual bats. (studio: a hanging bat, a pointing hand) ============
function h3({ makeStage }) {
  const scene = stage(makeStage, 4); studioFloor(scene, 'teal');
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2, 12), new THREE.MeshStandardMaterial({ color: 0x6b4a2e })); rod.rotation.z = Math.PI / 2; rod.position.set(0, 1.86, 0); scene.add(shadowAll(rod));
  const b = bat({ bomb: true, scale: 1.5 }); b.fold(1); b.position.set(0, 1.65, 0); scene.add(b);
  const h = makeHand({ side: 'r', sleeve: 0x5a6440 }); h.pose('point'); scene.add(h);
  const c = cam(32);
  return { scene, camera: c, update(t) {
    b.rotation.set(0, 0, Math.PI + Math.sin(t * 2.2) * 0.1); b.blink(t > 0.75 && t < 0.9 ? 1 : 0); b.mood(t > 1.1 ? 'happy' : 'shock'); b.update(t, { amp: 0 });
    const k = easeOut(range(t, 0.15, 0.75)); h.position.set(0.7 - k * 0.38, 1.47, 0.16); h.rotation.set(0, -0.25, Math.PI / 2 + 0.12);
    const m = moves.macro(t, { target: [0.12, 1.5, 0], dir: [0.12, 0.05, 1], dist: 1.6 }); move(c, m); return { dof: m.dof };
  } };
}
// ============ Attach tiny incendiary bombs to bats (studio: two hands clip the bomb on) ============
function h6({ makeStage }) {
  const scene = stage(makeStage, 3); studioFloor(scene, 'orange');
  const b = bat({ bomb: true, scale: 1.4 }); b.fold(0.55); b.position.set(0, 1.0, 0); b.rotation.y = 0.35; scene.add(b); const bomb = b.userData.bomb;
  const hL = makeHand({ side: 'l', sleeve: 0xf0efea }); hL.pose('grip'); hL.position.set(-0.27, 0.98, -0.09); hL.rotation.set(0.2, 0.3, -1.35); scene.add(hL);
  const hR = makeHand({ side: 'r', sleeve: 0xf0efea }); hR.pose('pinch'); scene.add(hR);
  const w = new THREE.Vector3(), c = cam(32);
  return { scene, camera: c, update(t) {
    const k = easeOut(range(t, 0.25, 1.0)); bomb.position.set(0, -0.15 - (1 - k) * 0.45, (1 - k) * 0.2);
    b.mood(t > 1.05 ? 'shock' : 'happy'); b.blink(0); b.update(t, { amp: 0.12 });
    b.updateWorldMatrix(true, true); bomb.getWorldPosition(w);
    hR.position.set(w.x + 0.11, w.y - 0.15 - (t > 1.1 ? (t - 1.1) * 0.4 : 0), w.z + 0.06); hR.rotation.set(-0.2, -0.4, 0.55); hR.pose('pinch', 'open', range(t, 1.05, 1.3));
    const m = moves.reframe(t, { target: [0, 0.88, 0.05], every: 1.2, angles: [{ dir: [0.35, 0.1, 1], dist: 1.3 }, { dir: [-0.5, -0.1, 0.85], dist: 0.95 }] });
    move(c, m); return { dof: m.dof };
  } };
}

export const SHOTS = [
  { start: 0.00, end: 2.79, build: lit(h1, 'dusk'), hook: true },
  { start: 2.79, end: 5.36, build: lit(b1, 'dusk'), ramp: [[1.5,  1.0,  0.35]], impacts: [[1.96,  0.8]] },
  { start: 5.36, end: 7.20, build: lit(h3, 'teal') },
  { start: 7.20, end: 9.26, build: lit(b4, 'office') },
  { start: 9.26, end: 11.36, build: lit(b5, 'office'), qaIgnore: ['person2'] },
  { start: 11.36, end: 13.66, build: lit(h6, 'orange'), impacts: [[1.0,  0.7]] },
  { start: 13.66, end: 16.32, build: lit(b7, 'night'), in: 'whip' },
  { start: 16.32, end: 18.77, build: lit(b8, 'night') },
  { start: 18.77, end: 21.20, build: lit(b9, 'night'), in: 'zoom', impacts: [[1.89,  1]] },
  { start: 21.20, end: 23.36, build: lit(b10, 'desert'), qaIgnore: ['no tagged'] },
  { start: 23.36, end: 25.36, build: lit(b11, 'desert'), impacts: [[0.5,  0.6]], qaIgnore: ['person1', 'no tagged'] },
  { start: 25.36, end: 27.72, build: lit(b12, 'desert'), in: 'glitch', ramp: [[0.28,  0.73,  0.4]], impacts: [[0.37,  0.8]] },
  { start: 27.72, end: 29.51, build: lit(b13, 'desert') },
  { start: 29.51, end: 31.12, build: lit(b14, 'desert'), qaIgnore: ['person1'] },
  { start: 31.12, end: 33.92, build: lit(b15, 'office'), in: 'whip' },
  { start: 33.92, end: 35.44, build: lit(b16, 'yellow') },
  { start: 35.44, end: 37.44, build: lit(b17, 'office'), qaIgnore: ['no tagged'], impacts: [[0.93,  1]], shake: 1.5 },
  { start: 37.44, end: 38.88, build: lit(b18, 'desert') },
  { start: 38.88, end: DURATION + 1, build: lit(b19, 'office') },
];
